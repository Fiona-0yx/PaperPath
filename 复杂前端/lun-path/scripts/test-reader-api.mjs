import test from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import { join } from "node:path";
import { tmpdir } from "node:os";

process.env.LUNJING_DATA_DIR = ":memory:";
const { handleRequest } = await import("../server/index.mjs");
const cookie = "lj_reader=" + randomUUID();
process.env.QUESTIONNAIRE_MODEL_PROVIDER = 'none';
process.env.LUNJING_PAPER_SEARCH = 'off';
const { paperCatalog } = await import('../../../论径后端/recommendation/paper-catalog.mjs');
const { paperStudyInput, preparedMaterial, selectedPaper } = await import('../server/selected-papers.mjs');
const { applyRerank } = await import('../../../论径后端/recommendation/paper-rank.mjs');
const { rankCurrentPapers } = await import('../src/current-profile.js');
const { groveCategories } = await import('../shared/grove-categories.js');
const studyPaper = selectedPaper('hinton-distillation');

function usePretestFixture(t) {
  const rows = [
    ['软目标', '哪一项可以用作分类蒸馏的软目标？', '教师预测的类别概率', '数据集名称', '训练步数', 'A'],
    ['温度缩放', '提高 softmax 温度通常会怎样改变分布？', '总概率变大', '各类别概率更均匀', '类别数量变多', 'B'],
    ['硬标签', '独热编码中哪一项对应真实类别？', '值为 1 的位置', '值为 0 的所有位置', '任意一个位置', 'A'],
    ['学生模型', '蒸馏完成后可以单独运行哪个模型？', '学生模型', '训练样本集合', '损失函数', 'A'],
    ['模型集成', '将多个模型的预测组合起来属于什么方法？', '模型集成', '标签编码', '梯度截断', 'A'],
  ];
  const items = rows.map(([concept, stem, A, B, C, answer], index) => ({
    concept: {concept, steps:[1], focus:[], why_needed:'理解教师与学生之间的知识传递',
      evidence:'教师类别分布', priority:4, standalone:true},
    question: {id:'q' + (index + 1), stem, options:{A,B,C}, answer, explanation:'根据分类蒸馏的基本概念判断。'},
  }));
  const payload = {choices:[{message:{content:JSON.stringify({items})}}]};
  // The standard Python URL handler reads this fixture without opening a socket.
  const settings = { LUNJING_MODEL_PROVIDER:'http', PLAN_LLM_MODEL:'test-fixture', PLAN_LLM_API_KEY:'',
    PLAN_LLM_URL:'data:application/json;base64,' + Buffer.from(JSON.stringify(payload)).toString('base64') };
  for (const [key, value] of Object.entries(settings)) {
    const previous = process.env[key];
    t.after(() => {
      if (previous === undefined) delete process.env[key];
      else process.env[key] = previous;
    });
    process.env[key] = value;
  }
}

async function call(path, method = "GET", body, owner = cookie, setupResponse) {
  const req = Readable.from(body ? [Buffer.from(JSON.stringify(body))] : []);
  Object.assign(req, {
    method,
    url: "/api/reader/" + path,
    headers: { host: "localhost", cookie: owner },
  });
  const res = Object.assign(new EventEmitter(), {
    setHeader() {},
    writeHead(status) {
      this.status = status;
    },
    end(text) {
      this.data = text ? JSON.parse(text) : null;
    },
  });
  setupResponse?.(res, req);
  await handleRequest(req, res);
  return res;
}

test('portrait recommendations persist per browser and link only to available local texts', async () => {
  const other = 'lj_reader=' + randomUUID();
  assert.equal((await call('recommendations', 'GET', null, other)).status, 404);
  const snapshot = {answers:{direction:{source:'self',values:[0]},outcome:{source:'self',values:[0]}},evidence:{}};
  const saved = await call('recommendations', 'POST', snapshot);
  assert.equal(saved.status, 201);
  assert.equal(saved.data.report.modelStatus, 'disabled');
  assert.equal(saved.data.report.paperSearch.status, 'disabled');
  assert.ok(saved.data.report.readingPlan.directions.length);
  assert.equal(saved.data.report.localPapers.length, 5);
  assert.ok(saved.data.report.localPapers.every(p => p.categoryId === 'machine-learning'));
  assert.deepEqual((await call('recommendations')).data, saved.data);
  assert.equal((await call('recommendations', 'GET', null, other)).status, 404);
  const bad = await call('recommendations', 'POST', {answers:{direction:{source:'self',values:[999]}}});
  assert.equal(bad.status, 400);
  assert.deepEqual((await call('recommendations')).data, saved.data);
  const external = await call('recommendations', 'POST', {answers:{direction:{source:'self',values:[3]}},locale:'en'});
  assert.equal(external.status, 201);
  assert.equal(external.data.report.localPapers.length, 5);
  assert.equal(external.data.report.readingPlan.directions[0].category, 'computer-vision');
  assert.equal((await call('recommendations', 'DELETE')).status, 405);
});

test('the curated catalogue has a local reading brief for each of its 25 papers', () => {
  assert.equal(new Set(paperCatalog.map(paper => paper.id)).size, 25);
  const languages = {};
  for (const item of paperCatalog) {
    const paper = selectedPaper(item.id);
    assert.equal(paper?.categoryId, item.category);
    const input = paperStudyInput(paper);
    assert.ok(input.abstract.length > 30);
    assert.equal(input.section_titles[0], '摘要');
    assert.ok(input.section_titles.length >= 5);
    assert.equal(input.key_concepts.length, 5);
    const counts = languages[item.category] ??= {'中文':0, '英文':0};
    counts[input.language]++;
    if (paper.keywords) {
      assert.deepEqual(paper.keywords, item.keywords);
      assert.deepEqual(preparedMaterial(item.id).keywords, item.keywords);
      assert.equal(preparedMaterial(item.id).source, item.url);
      assert.match(paper.original, /^https?:\/\//);
      if (paper.materialKind === 'reading-note') {
        assert.deepEqual(input.section_titles.slice(1), paper.sections.map(section => section.heading));
      }
    }
  }
  assert.equal(Object.keys(languages).length, 5);
  for (const counts of Object.values(languages)) assert.deepEqual(counts, {'中文':3, '英文':2});
});

test('the written distillation priority survives home ranking, rule fallback and model reranking', async () => {
  const intro = {source:'self', text:'想入门神经网络。我现在正在学深度学习。'};
  const owner = 'lj_reader=' + randomUUID();
  for (const direction of [
    {source:'intro', values:[1], quote:'想入门神经网络'},
    {source:'self', edited:true, text:'我想学知识蒸馏'},
    {source:'self', values:[1], other:'我想学知识蒸馏'},
  ]) {
    const saved = await call('recommendations', 'POST', {answers:{intro, direction}}, owner);
    assert.equal(saved.status, 201);
    const {analysis, readingPlan, localPapers} = saved.data.report;
    const primary = readingPlan.primaryRecommendation;
    assert.equal(readingPlan.directions[0].category, 'deep-learning');
    assert.match(primary.reason, /知识蒸馏/);
    assert.equal(localPapers.find(p => p.id === primary.paperId).reason, primary.reason);
    assert.equal(applyRerank(analysis, readingPlan, {order:['graph-attention-networks']}, 'zh'), null);
    assert.equal(applyRerank(analysis, readingPlan, {order:['fitnets']}, 'zh').primaryRecommendation.paperId, 'fitnets');
    assert.equal(rankCurrentPapers([], {intro, direction}, []).recommendations[0].categoryId, 'deep-learning');
  }
  const negated = await call('recommendations', 'POST', {
    answers:{intro, direction:{source:'self', text:'我不想学知识蒸馏'}},
  }, owner);
  assert.equal(negated.data.report.readingPlan.primaryRecommendation, null);
});

test('both ranking surfaces use the three focused topics and the new paper IDs', async () => {
  const labels = ['半监督学习', '图神经网络', '知识蒸馏'];
  assert.deepEqual(groveCategories.slice(0, 3).map(category => category.title.zh), labels);
  for (const [index, label] of labels.entries()) {
    const direction = {source:'self', text:'我想学' + label};
    const result = await call('recommendations', 'POST', {answers:{direction}}, 'lj_reader=' + randomUUID());
    assert.equal(result.status, 201);
    const { readingPlan, localPapers } = result.data.report;
    assert.equal(readingPlan.directions[0].title, label);
    assert.equal(localPapers.length, 5);
    assert.equal(rankCurrentPapers([], {direction}, []).recommendations[0].categoryId, groveCategories[index].id);
  }
  for (const id of ['random-forest','dropout','autoencoder-survey']) assert.ok(!paperCatalog.some(p => p.id === id));
});

test('a reading plan uses the saved portrait and the prepared outline', async () => {
  const owner = 'lj_reader=' + randomUUID();
  const saved = await call('recommendations', 'POST', {
    answers:{direction:{source:'self', text:'我想学知识蒸馏'}, outcome:{source:'self', values:[1]}},
  }, owner);
  assert.equal(saved.status, 201);
  const response = await call('plans', 'POST', {paperId:studyPaper.id, input:{}}, owner);
  assert.equal(response.status, 201);
  assert.equal(response.data.plan.depth, '能讲清楚');
  assert.ok(response.data.plan.route.some(step => step.section.includes('Soft targets and temperature')));
});

test('Crossref is used for manual search while recommendations stay in the selected catalogue', async t => {
  process.env.LUNJING_PAPER_SEARCH = 'on';
  t.after(() => { process.env.LUNJING_PAPER_SEARCH = 'off'; });
  const queries = [];
  t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(url.origin, 'https://api.crossref.org');
    assert.equal(url.searchParams.get('rows'), '8');
    const query = url.searchParams.get('query.bibliographic');
    queries.push(query);
    const items = query === 'machine learning'
      ? [
        { DOI: '10.9999/ml', title: ['Machine Learning Methods'], URL: 'https://example.com', abstract: 'Untrusted' },
        { DOI: '10.9999/other', title: ['Marine Biology'] },
      ]
      : [{ DOI: '10.9999/cn', title: ['特定论文题目'], published: {'date-parts': [[2024]]} }];
    return Response.json({message: {items}});
  });
  const snapshot = {answers:{direction:{source:'self',values:[0]},intro:{source:'self',text:'PRIVATE'}},evidence:{}};
  const recommendation = await call('recommendations', 'POST', snapshot);
  assert.equal(recommendation.status, 201);
  assert.equal(recommendation.data.report.paperSearch.status, 'disabled');
  assert.deepEqual(queries, []);
  const search = (await call('paper-search', 'POST', {query:'机器学习'})).data;
  assert.equal(search.status, 'online');
  assert.deepEqual(search.papers.map(p => p.url), ['https://doi.org/10.9999/ml']);
  assert.equal(search.papers[0].abstract, undefined);
  assert.equal((await call('materials/' + encodeURIComponent(search.papers[0].id))).status, 404);
  assert.deepEqual(queries, ['machine learning']);
  await new Promise(resolve => setTimeout(resolve, 1000));
  const manual = await call('paper-search', 'POST', {query:'特定论文题目'});
  assert.equal(manual.data.papers[0].title, '特定论文题目');
  assert.deepEqual(queries, ['machine learning', '特定论文题目']);
  assert.equal((await call('paper-search', 'POST', {query:'a'.repeat(121)})).status, 400);
});

test('the collected PLOS paper opens by DOI and supplies reader citations offline', async () => {
  const doi = '10.1371/journal.pone.0316019';
  const search = await call('paper-search', 'POST', {query: doi});
  assert.equal(search.status, 200);
  assert.equal(search.data.status, 'local');
  const [result] = search.data.papers;
  assert.equal(result.doi, doi);
  assert.equal(result.readerId, 'plos-roc-auc');
  assert.equal(result.url, 'https://doi.org/' + doi);
  const material = await call('materials/' + result.readerId);
  assert.equal(material.status, 200);
  assert.equal(material.data.licenseUrl, 'https://creativecommons.org/licenses/by/4.0/');
  assert.ok(material.data.sections.length > 5);
  const section = material.data.sections[1];
  const paragraphId = section.id + '-p1';
  const response = await call('analyze', 'POST', {
    paperId: result.readerId, contentVersion: material.data.version, question: 'ROC?',
    text: section.paragraphs[0], range: {start: {paragraphId}},
  });
  assert.equal(response.status, 200);
  assert.equal(response.data.citations[0].range.start.paragraphId, paragraphId);
});

test('Codex unavailability and cancellation leave the reading plan usable', async t => {
  const previousProvider = process.env.LUNJING_MODEL_PROVIDER;
  const previousBin = process.env.QUESTIONNAIRE_CODEX_BIN;
  process.env.LUNJING_MODEL_PROVIDER = 'codex';
  process.env.QUESTIONNAIRE_CODEX_BIN = join(tmpdir(), randomUUID(), 'codex.exe');
  t.after(() => {
    if (previousProvider === undefined) delete process.env.LUNJING_MODEL_PROVIDER;
    else process.env.LUNJING_MODEL_PROVIDER = previousProvider;
    if (previousBin === undefined) delete process.env.QUESTIONNAIRE_CODEX_BIN;
    else process.env.QUESTIONNAIRE_CODEX_BIN = previousBin;
  });
  assert.equal((await call('session')).data.pretestTimeoutSeconds, 60);
  const plan = await call('plans', 'POST', {
    paperId: 'kipf-gcn',
    input: {profile: {default_depth: '能讲清楚'}},
  });
  assert.equal(plan.status, 201);
  const testInput = {planId:plan.data.planId, revision:1, count:1, mode:'quick'};
  const failed = await call('pretests', 'POST', testInput);
  assert.equal(failed.status, 503);
  assert.match(failed.data.error.message, /Codex 模型暂时不可用/);
  const events = [];
  const streamed = await call('pretests', 'POST', testInput, cookie, (res, req) => {
    req.headers.accept = 'application/x-ndjson';
    res.write = line => events.push(JSON.parse(line));
  });
  assert.equal(streamed.status, 200);
  assert.deepEqual(events, [
    { progress: { stage: 'preparing' } },
    { progress: { stage: 'generating', attempt: 1 } },
    { error: { status: 503, message: failed.data.error.message } },
  ]);
  const cancelled = await call('pretests', 'POST', testInput, cookie, res => {
    res.once('newListener', event => {
      if (event === 'close') setImmediate(() => {
        res.destroyed = true;
        res.emit('close');
      });
    });
  });
  assert.equal(cancelled.destroyed, true);
  assert.equal(cancelled.status, undefined);
  assert.equal((await call('pretests', 'POST', {...testInput, mode:'skip'})).status, 201);
});

test('a selected paper allows an explicit skip and stores an evidence-free initial portrait', async () => {
  const material = await call('materials/' + studyPaper.id);
  assert.equal(material.status, 200);
  assert.ok(material.data.sections.length);
  const plan = await call('plans', 'POST', {
    paperId: material.data.id, contentVersion: material.data.version,
    input: {profile: {default_depth: '能讲清楚'}}
  });
  assert.equal(plan.status, 201);
  const skipped = await call('pretests', 'POST', {planId: plan.data.planId, revision: 1, mode: 'skip'});
  assert.equal(skipped.status, 201);
  assert.equal(skipped.data.paper_profile.completion_status, 'skipped');
  assert.deepEqual(skipped.data.paper_profile.concept_evidence, []);
  assert.equal(skipped.data.paper_profile.reading_plan.depth, '能讲清楚');
  assert.deepEqual((await call('pretests/' + skipped.data.test_id + '/paper-profile')).data, skipped.data.paper_profile);
});

test('a generated pretest exposes student questions and grades the answers on the server', async t => {
  usePretestFixture(t);
  const plan = await call('plans', 'POST', {paperId:studyPaper.id, input:{profile:{}}});
  assert.equal(plan.status, 201);
  const request = {planId:plan.data.planId, revision:plan.data.revision, mode:'quick'};
  const test = await call('pretests', 'POST', {...request, count:3});
  assert.equal(test.status, 201);
  assert.equal(test.data.questions.length, 3);
  for (const question of test.data.questions) {
    assert.deepEqual(Object.keys(question).sort(), ['id', 'options', 'stem']);
    assert.equal(question.options.UNSURE, '不确定');
  }
  assert.deepEqual((await call('pretests/' + test.data.test_id)).data, test.data);
  const grade = await call('pretests/' + test.data.test_id + '/grade', 'POST', {
    answers:{q1:'A', q2:'A', q3:'UNSURE'},
  });
  assert.equal(grade.status, 200);
  assert.deepEqual(grade.data.results.map(result => result.status), ['mastered', 'gap', 'unsure']);
  assert.ok(grade.data.paper_profile);
});

test("plan revisions, owner isolation and exactly-once grading", async t => {
  usePretestFixture(t);
  const creation = await call("plans", "POST", {
    paperId: studyPaper.id,
    contentVersion: studyPaper.version,
    input: { profile: { default_depth: "能讲清楚" } },
  });
  assert.equal(creation.status, 201);
  const id = creation.data.planId;
  assert.equal(
    (await call("plans/" + id, "GET", null, "lj_reader=" + randomUUID()))
      .status,
    404,
  );
  const edits = await Promise.all(
    ["能复现", "看懂大意"].map((depth) =>
      call("plans/" + id, "PATCH", { revision: 1, changes: { depth } }),
    ),
  );
  assert.deepEqual(edits.map((x) => x.status).sort(), [200, 409]);
  const created = await call("pretests", "POST", {
    planId: id,
    revision: 2,
    mode: "quick",
  });
  assert.equal(created.status, 201);
  const { test_id, questions } = created.data;
  assert.equal(questions.length, 5);
  assert.deepEqual(Object.keys(questions[0]).sort(), ["id", "options", "stem"]);
  const path = "pretests/" + test_id,
    answers = Object.fromEntries(questions.map((q) => [q.id, "UNSURE"]));
  assert.equal((await call(path + "/paper-profile")).status, 409);
  assert.equal(
    (await call(path + "/grade", "POST", { answers: { q1: "A" } })).status,
    422,
  );
  const graded = await call(path + "/grade", "POST", { answers });
  assert.equal(graded.status, 200);
  assert.equal(graded.data.paper_profile.completion_status, "submitted");
  assert.deepEqual(
    (await call(path + "/grade", "POST", { answers })).data,
    graded.data,
  );
  assert.equal(
    (await call(path + "/grade", "POST", { skip: true })).status,
    409,
  );
  assert.deepEqual(
    (await call(path + "/paper-profile")).data,
    graded.data.paper_profile,
  );
});
test("deduplicated visible time per subject and paper, with resolvable citations", async () => {
  const [first, second] = studyPaper.sections;
  const event = {
    schemaVersion: 2,
    eventId: "one",
    sessionId: "visit",
    paperId: studyPaper.id,
    contentVersion: studyPaper.version,
    at: 10000,
    kind: "paragraph-visible",
    sectionId: first.id,
    paragraphId: first.id + "-p1",
    startedAt: 5000,
    endedAt: 10000,
    durationMs: 5000,
  };
  for (const e of [
    event,
    event,
    {
      ...event,
      eventId: "two",
      sectionId: second.id,
      paragraphId: second.id + "-p1",
      startedAt: 8000,
      durationMs: 2000,
    },
  ]) {
    assert.equal((await call("events", "POST", e)).status, 204);
  }
  const summary = "me/summary?paperId=" + studyPaper.id;
  const { data } = await call(summary);
  assert.equal(data.visibleMs, 5000);
  assert.equal(data.paragraphs.length, 2);
  assert.equal((await call("me/summary?paperId=transformer")).data.visibleMs, 0);
  assert.equal(
    (
      await call(
        summary,
        "GET",
        null,
        "lj_reader=" + randomUUID(),
      )
    ).data.visibleMs,
    0,
  );
  const text = first.paragraphs[0].slice(0, 60);
  const r = await call("analyze", "POST", {paperId:studyPaper.id, text,
    range:{start:{paragraphId:event.paragraphId}}});
  assert.equal(r.status, 200);
  assert.equal(r.data.citations[0].range.start.paragraphId, event.paragraphId);
  assert.ok(r.data.explanation.includes(text));
  assert.match(r.data.explanation, /^导读摘录/);
});
