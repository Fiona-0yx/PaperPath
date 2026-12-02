import { papers } from '../shared/papers.js';
import { categoryTerms, groveCategories } from '../shared/grove-categories.js';
import { interestText, interestTopics, selectInterests } from '../shared/interest-topics.js';
import { historyEvents } from './learning-history.js';
import { portraitFields } from './portrait-page.js';
import { api, readLocal } from './reader-api.js';

const day = 86400000;
const byPaper = new Map(papers.map(paper => [paper.id, paper]));
const labels = new Map(groveCategories.map(category => [category.id, category.title]));
const normalize = text => String(text || '').normalize('NFKC').toLowerCase().trim();
const topicNames = new Set(groveCategories.flatMap(categoryTerms));
const catalogText = new Map(papers.map(paper => [paper.id, normalize(
  [paper.title, paper.zhTitle, paper.abstract, ...(paper.keywords ?? []), ...paper.sections.map(section => section.heading)].join(' '),
)]));

function mentions(text, concept) {
  if (concept.length < 2) return false;
  if (/^[a-z\d -]+$/i.test(concept))
    return new RegExp('(?:^|[^a-z0-9])' + concept + '(?:$|[^a-z0-9])').test(text);
  return text.includes(concept);
}

function readingEvidence(events, now) {
  const reading = new Map();
  const concepts = new Map();
  let hasReading = false;
  let latestReview;
  for (const event of events) {
    const paper = byPaper.get(event.paperId);
    const time = Date.parse(event.time);
    if (!paper || !Number.isFinite(time)) continue;
    const validSection = paper.sections.some(section => section.id === event.section);
    const seconds = Math.max(0, (Number(event.durationMs) || 0) / 1000);
    const readingSection = event.type === 'view_section' && validSection && seconds >= 3;
    const reviewed = event.type === 'finish_review' && typeof event.text === 'string' && Boolean(event.text.trim());
    const engaged = ['open_paper', 'highlight', 'bookmark', 'ask_ai', 'note_question'].includes(event.type);
    const tested = event.type === 'finish_test' && event.status !== 'skipped';
    if (!readingSection && !reviewed && !engaged && !tested) continue;
    hasReading ||= readingSection || reviewed || engaged;
    if (reviewed && (!latestReview || time > latestReview.time))
      latestReview = { title: paper.title, text: event.text.trim().slice(0, 160), time };

    const record = reading.get(paper.id) || { paper, latest: time, sections: new Map(), actions: new Set(), reviewed: false };
    record.latest = Math.max(record.latest, time);
    if (readingSection) record.sections.set(event.section, Math.min(90, (record.sections.get(event.section) || 0) + seconds));
    if (engaged || tested) record.actions.add(event.type);
    record.reviewed ||= reviewed;
    reading.set(paper.id, record);

    if (!tested || !Array.isArray(event.concepts)) continue;
    for (const item of event.concepts) {
      const key = normalize(item?.concept);
      if (!key || !['mastered', 'gap', 'unsure'].includes(item.status)) continue;
      if (!concepts.has(key) || time > concepts.get(key).time)
        concepts.set(key, { name: item.concept, status: item.status, paperId: paper.id, time });
    }
  }
  const focus = new Map();
  if (!hasReading) return { reading: new Map(), concepts: new Map(), focus };
  for (const record of reading.values()) {
    const { paper, latest, sections, actions, reviewed } = record;
    const weight = Math.min(6, [...sections.values()].reduce((sum, seconds) => sum + seconds / 30, 0)) +
      (actions.has('open_paper') ? .35 : 0) + (actions.has('finish_test') ? .5 : 0) +
      ['highlight', 'bookmark', 'ask_ai', 'note_question'].filter(type => actions.has(type)).length + (reviewed ? 3 : 0);
    const age = Math.max(0, now - latest);
    if (age <= 60 * day) {
      const recency = Math.exp(-age / (21 * day));
      focus.set(paper.categoryId, (focus.get(paper.categoryId) || 0) + weight * recency);
    }
    record.complete = reviewed || (paper.sections.length > 0 && sections.size === paper.sections.length);
  }
  return { reading, concepts, focus, latestReview };
}

export function rankCurrentPapers(fields, answers, events, locale = 'zh', now = Date.now()) {
  const L = (zh, en) => locale === 'en' ? en : zh;
  const { reading, concepts, focus, latestReview } = readingEvidence(events, now);
  const { written, categories } = selectInterests(answers);
  const interests = new Set(categories.map(category => category.id));
  const priority = written[0]?.id;
  const named = interestTopics(interestText(answers, true)).filter(term => !topicNames.has(term));
  const gaps = [...concepts.values()].filter(item => item.status === 'gap');
  const uncertain = [...concepts.values()].filter(item => item.status === 'unsure');
  const statedGoal = fields.find(field => field.id === 'outcome')?.value;
  const wantsReproduction = answers.outcome?.source === 'self' && (
    answers.outcome.text === undefined ? answers.outcome.values?.[0] === 2 :
      /^(能(?:动手)?复现(?:主要方法)?|reproduce(?: the main method)?)$/i.test(statedGoal || '')
  );
  const targetLevel = wantsReproduction && !gaps.length && !uncertain.length ? 3 : 1;
  const resume = [...reading.values()].filter(record => !record.complete && record.sections.size)
    .sort((a, b) => b.latest - a.latest)[0]?.paper.id;

  const ranked = papers.map(paper => {
    const text = catalogText.get(paper.id);
    const method = named.find(term => (paper.keywords ?? []).some(keyword => normalize(keyword) === term));
    const gap = gaps.find(item => mentions(text, normalize(item.name)));
    const unsure = uncertain.find(item => mentions(text, normalize(item.name)));
    const interest = interests.has(paper.categoryId);
    const recent = focus.get(paper.categoryId) || 0;
    const difficulty = Math.abs((Number(paper.difficulty) || 1) - targetLevel);
    const previous = reading.get(paper.id);
    const continuing = paper.id === resume;
    const score = (interest ? 5 : 0) + (method ? 6 : 0) + Math.min(8, recent) + (gap ? 7 : unsure ? 2 : 0) +
      (4 - difficulty) * .75 + (previous?.complete ? -18 : previous ? -2 : 0);
    const reason = continuing ? L('继续阅读：接着上次的进度读。', 'Continue from where you left off.') :
      method ? L(`这篇涉及你提到的「${method}」。`, `This paper covers “${method},” a topic you mentioned.`) :
      paper.categoryId === priority ? L(`对应你当前想学的「${labels.get(priority).zh}」。`, `Matches your current interest in ${labels.get(priority).en}.`) :
      gap ? L(`读前测试显示「${gap.name}」还需巩固，这篇涉及该概念。`, `Your test identified “${gap.name}” as a gap covered by this paper.`) :
      unsure ? L(`可以用这篇进一步确认对「${unsure.name}」的理解。`, `Use this paper to check your understanding of “${unsure.name}.”`) :
      recent >= 1 ? L('与你最近阅读的主题相关。', 'Related to your recent reading.') :
      interest ? L('符合你在初始画像中选择的方向。', 'Matches a direction from your starting portrait.') :
      L('按你的学习目标和阅读难度推荐。', 'Selected for your reading goal and difficulty.');
    return { paper, score, reason, continuing };
  }).sort((a, b) => Number(b.continuing) - Number(a.continuing) ||
    Number(b.paper.categoryId === priority) - Number(a.paper.categoryId === priority) || b.score - a.score || a.paper.id.localeCompare(b.paper.id));
  const rows = [...focus].sort((a, b) => b[1] - a[1]).slice(0, 3);
  const topFocus = rows.map(([id]) => labels.get(id)[locale]);
  const conceptList = status => [...concepts.values()].filter(item => item.status === status)
    .sort((a, b) => b.time - a.time).slice(0, 6).map(item => item.name);
  return {
    fields,
    activity: reading.size ? {
      paperCount: reading.size, focus: topFocus, mastered: conceptList('mastered'),
      gaps: conceptList('gap'), unsure: conceptList('unsure'),
      latestReview,
    } : null,
    recommendations: ranked.slice(0, 6).map(({paper, reason, continuing}) => ({
      id: paper.id, categoryId: paper.categoryId, title: paper.title, abstract: paper.abstract,
      materialKind: paper.materialKind || 'open-text', original: paper.original, reason, continuing,
    })),
  };
}

export function currentProfileInput() {
  const snapshot = readLocal('lunjing-intake-v1', {})?.submitted;
  return { snapshot, events: snapshot?.answers ? historyEvents(true) : [] };
}

const knownTests = new Map();
async function restoreTestEvidence(events) {
  const eligible = events.filter(event => event.type === 'finish_test' && event.status !== 'skipped' &&
    !event.concepts && typeof event.testId === 'string' && /^[a-z\d-]{1,100}$/i.test(event.testId));
  const concepts = await Promise.all(eligible.slice(0, 6).map(async event => {
    if (knownTests.has(event.testId)) return [event.testId, knownTests.get(event.testId)];
    try {
      const result = await api('pretests/' + event.testId + '/paper-profile', 'GET', undefined, AbortSignal.timeout(3000));
      const rows = result?.concept_evidence || [];
      knownTests.set(event.testId, rows);
      return [event.testId, rows];
    } catch (error) {
      if (error.status === 404 || error.status === 409) knownTests.set(event.testId, []);
      return [event.testId, []];
    }
  }));
  const restored = new Map(concepts);
  return events.map(event => restored.has(event.testId) ? { ...event, concepts: restored.get(event.testId) } : event);
}

export async function loadCurrentProfile({ snapshot, events }, locale = 'zh') {
  if (!snapshot?.answers) return null;
  const [fields, recorded] = await Promise.all([
    portraitFields(snapshot.answers, (zh, en) => locale === 'en' ? en : zh),
    restoreTestEvidence(events),
  ]);
  return rankCurrentPapers(fields, snapshot.answers, recorded, locale);
}
