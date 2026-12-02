import { readFileSync } from 'node:fs';
import { interestText, interestTopics, introInferences } from './journal-intro-rules.mjs';
import { groveCategories } from '../../复杂前端/lun-path/shared/grove-categories.js';
import { mapReadingProfile } from '../../复杂前端/lun-path/src/profile-input.js';

const questions = JSON.parse(readFileSync(new URL('../../复杂前端/lun-path/shared/journal-questions.json', import.meta.url), 'utf8'));
const byId = new Map(questions.map(question => [question.id, question]));
const readingTopics = {
  'machine-learning': [
    ['训练集、验证集与过拟合', 'Training sets, validation sets, and overfitting'],
    ['训练误差和验证误差的变化如何帮助判断过拟合？', 'How do changes in training and validation error help identify overfitting?']
  ],
  'neural-networks': [
    ['损失函数与梯度下降', 'Loss functions and gradient descent'],
    ['作者怎样把预测误差转成一次参数更新？', 'How do the authors turn prediction error into a parameter update?']
  ],
  'deep-learning': [
    ['深层模型的表征与训练', 'Representations and training in deep models'],
    ['论文中的网络怎样提取表征，或解决了深层模型训练中的什么问题？', 'How does the model learn representations, or what difficulty in training deep models does it address?']
  ],
  'computer-vision': [
    ['图像分类与数据增强', 'Image classification and data augmentation'],
    ['论文如何比较数据增强前后的分类表现，实验中固定了哪些条件？', 'How does the paper compare classification performance with and without augmentation, and what stays fixed?']
  ],
  'natural-language': [
    ['词向量与上下文表征', 'Word embeddings and contextual representations'],
    ['同一个词出现在不同句子里时，方法如何表示它，作者又如何验证这种区别？', 'How does the method represent the same word in different sentences, and how do the authors test that distinction?']
  ]
};
const reproductionTopics = {
  'machine-learning': [
    ['逻辑回归的基线复现', 'Reproducing a logistic regression baseline'],
    ['固定数据划分与评价指标后，能否复现论文中的逻辑回归基线？', 'Can you reproduce the logistic regression baseline using the same data split and evaluation metric?']
  ],
  'computer-vision': [
    ['图像分类的数据增强消融', 'Data augmentation ablation in image classification'],
    ['沿用同一数据划分和训练设置，启用一项增强后，验证集指标如何变化？', 'How does adding one augmentation affect the validation metric with the data split and training settings held fixed?']
  ],
  'natural-language': [
    ['词袋分类与文本预处理', 'Bag-of-words classification and text preprocessing'],
    ['只改一项分词或词频特征设置时，基线分类指标如何变化？', 'How does changing one tokenization or word-frequency feature setting affect the baseline metric?']
  ]
};

function requireValid(condition, field) {
  if (!condition) {
    throw Object.assign(new Error('Invalid questionnaire field: ' + field), {
      status: 400,
      code: 'INVALID_QUESTIONNAIRE'
    });
  }
}

function isRecord(value) {
  return value !== null && typeof value === 'object' &&
    [Object.prototype, null].includes(Object.getPrototypeOf(value));
}

function hasOnly(record, keys) {
  return Object.keys(record).every(key => keys.includes(key));
}

function isText(text, maxLength) {
  return typeof text === 'string' && text.length <= maxLength && Boolean(text.trim());
}

function readAnswer(question, answer, intro, path) {
  requireValid(isRecord(answer), path);
  const { source, text, edited, quote, values, other = '' } = answer;
  if (source === 'unknown') {
    requireValid(hasOnly(answer, ['source']), path);
    return { source };
  }
  if (source === 'self' && Object.hasOwn(answer, 'text')) {
    requireValid(hasOnly(answer, ['source', 'text', 'edited']) && isText(text, 1500) &&
      (edited === undefined || edited === true), path);
    return { source, text, ...(edited && { edited }) };
  }
  if (source === 'intro') {
    requireValid(hasOnly(answer, ['source', 'values', 'quote']) && typeof quote === 'string' && quote.length <= 1500 &&
      Array.isArray(values) && values.length === 1 && introInferences(quote).some(rule =>
        rule.quote === quote && rule.id === question.id && rule.option === values[0]) &&
      intro?.source === 'self' && intro.text.includes(quote), path);
    const supported = introInferences(intro.text).some(rule => rule.quote === quote);
    // Some older closing-page edits retained quotes inside a longer, changed clause.
    if (intro.edited && !supported) return { source: 'unknown' };
    requireValid(supported, path);
    return { source, values: [...values], quote };
  }
  requireValid(question.type !== 'text' && source === (question.type === 'check' ? 'check' : 'self') &&
    hasOnly(answer, ['source', 'values', 'other']) && Array.isArray(values) &&
    typeof other === 'string' && other.length <= 180, path);
  if (question.groups) {
    requireValid(values.length === question.groups.length && question.groups.every(({ options }, index) =>
      values[index] === null || (Number.isInteger(values[index]) &&
        values[index] >= 0 && values[index] < options.length)), path + '.values');
  } else {
    const maxChoices = question.type === 'multi' ? question.options.length : 1;
    requireValid(values.length <= maxChoices && new Set(values).size === values.length &&
      [...values].every(value => Number.isInteger(value) && value >= 0 && value < question.options.length),
    path + '.values');
  }
  requireValid(values.some(value => value !== null) || other.trim(), path);
  return { source, values: [...values], other: other.trim() };
}

function readSnapshot(snapshot) {
  requireValid(isRecord(snapshot) && hasOnly(snapshot, ['answers', 'evidence']), 'snapshot');
  const { answers, evidence = {} } = snapshot;
  requireValid(isRecord(answers) && Object.keys(answers).every(id => byId.has(id)), 'answers');
  requireValid(isRecord(evidence) && Object.keys(evidence).every(id => byId.get(id)?.type === 'check'), 'evidence');
  const intro = Object.hasOwn(answers, 'intro') ? readAnswer(byId.get('intro'), answers.intro, null, 'answers.intro') : null;
  return {
    answers: Object.fromEntries(Object.entries(answers).map(([id, answer]) => [
      id, readAnswer(byId.get(id), answer, intro, 'answers.' + id)
    ])),
    evidence: Object.fromEntries(Object.entries(evidence).map(([id, attempts]) => {
      const path = 'evidence.' + id;
      requireValid(Array.isArray(attempts), path);
      return [id, [...attempts].map((attempt, index) => {
        const result = readAnswer(byId.get(id), attempt, intro, path + '[' + index + ']');
        requireValid(result.source === 'check', path);
        return result;
      })];
    }))
  };
}

function describe(question, answer) {
  if (!answer || answer.source === 'unknown') return ['未知', 'Unknown'];
  if (answer.text !== undefined) return [answer.text, answer.text];
  return ['、', ', '].map((separator, language) => {
    const options = answer.values.map((value, index) => {
      const group = question.groups?.[index];
      const option = (group?.options ?? question.options)[value]?.[language];
      if (group) return group.label[language] + (language ? ' – ' : '：') +
        (option ?? ['未知', 'Unknown'][language]);
      return option;
    });
    return [...options, answer.other].filter(Boolean).join(separator);
  });
}

function answerStatus(question, answer) {
  if (!answer || answer.source === 'unknown') return 'unknown';
  if (answer.source === 'self') return 'self_reported';
  if (answer.source === 'intro') return 'inferred';
  if (answer.other) return 'unconfirmed';
  return answer.values[0] === question.correct ? 'correct' : 'incorrect';
}

function fieldReport(question, answer, history = []) {
  const attempts = [...history];
  if (answer?.source === 'check' && JSON.stringify(attempts.at(-1)) !== JSON.stringify(answer)) {
    attempts.push(answer);
  }
  const source = answer?.source ?? 'unknown';
  const edited = Boolean(answer?.edited || (question.type !== 'text' && answer?.text !== undefined));
  return {
    id: question.id,
    page: question.page,
    label: question.label,
    question: question.title,
    source,
    sourcePage: source === 'intro' ? 1 : edited || source === 'unknown' ? null : question.page,
    edited,
    status: answerStatus(question, answer),
    value: describe(question, answer),
    answer: answer ?? null,
    attempts: attempts.map(attempt => ({
      answer: attempt,
      value: describe(question, attempt),
      status: answerStatus(question, attempt)
    }))
  };
}

function findUnknowns(fields) {
  return fields.flatMap(({ id, status, answer }) => {
    const unknowns = [];
    if (status === 'unknown') unknowns.push({ id, reason: ['本项未填写或已跳过。', 'This item was left blank or skipped.'] });
    if (status === 'inferred') unknowns.push({ id, reason: ['来自自述的线索，有待确认。', 'This inference from the introduction still needs confirmation.'] });
    if (answer?.values?.includes(null)) {
      unknowns.push({ id, reason: ['本项部分信息缺失。', 'Part of this answer is missing.'] });
    }
    return unknowns;
  });
}

function recommend(fields) {
  const field = Object.fromEntries(fields.map(item => [item.id, item]));
  const recommendations = [];
  const add = (basedOn, zh, en) => recommendations.push({ basedOn, message: [zh, en] });
  const selection = (id, value) => field[id]?.source === 'self' && field[id].answer?.values?.includes(value);
  const formulaSelection = (value) => field.formula?.source === 'self' && field.formula.answer?.values?.includes(value);
  if (['unknown', 'inferred'].includes(field.direction.status)) {
    add(['direction'], '在选文前确认本次最想了解的主题。', 'Confirm the topic of interest before choosing a paper.');
  } else {
    add(['direction'], '围绕已填写的方向，先挑一段摘要或引言试读。', 'Choose a short abstract or introduction in the stated area for a trial reading.');
  }
  if (selection('difficulty', 2)) {
    add(['difficulty'], '试读时先用一句话说出论文研究的问题，再看作者用了什么方法。', 'Start by stating the research question in one sentence, then identify the method.');
  }
  if (selection('english', 0) || selection('english', 1)) {
    add(['english'], '试读英文摘要时附上关键词释义，并用一句话核对大意。', 'Pair the English abstract with key-term glosses and check the main idea in one sentence.');
  }
  if (formulaSelection(0) || formulaSelection(1) || formulaSelection(2)) {
    add(['formula'], '遇到第一个关键公式时，先讲符号含义或推导，再联系公式要解决的问题。', 'At the first key equation, explain its symbols or derivation, then connect it to the problem it addresses.');
  }
  if (selection('difficulty', 0) || selection('difficulty', 1)) {
    add(['difficulty'], '在试读段落中标出难懂的术语或结构，并用一句话概括这段在论文中的作用。', 'Mark unfamiliar terms or the section structure, and summarize the passage’s role in one sentence.');
  }
  if (selection('outcome', 2)) {
    const wantsCode = formulaSelection(3);
    add(wantsCode ? ['outcome', 'formula'] : ['outcome'],
      wantsCode ? '复现时先用最小可运行示例跑通一个步骤，附上对应代码。' : '试着复现方法中的一个关键步骤，记录输入、运行条件和预期输出。',
      wantsCode ? 'Reproduce one step with a minimal runnable example and the corresponding code.' : 'Reproduce one key step and record the inputs, run conditions, and expected output.');
  } else if (selection('outcome', 1)) {
    add(['outcome'], '读完用自己的话说明研究问题、方法和一条结果。', 'After reading, explain the research question, method, and one result in your own words.');
  }
  return recommendations;
}

function paperDirections(fields, locale) {
  const english = locale === 'en';
  const L = (zh, en) => english ? en : zh;
  const { direction, intro, outcome } = Object.fromEntries(fields.map(field => [field.id, field]));
  const answer = direction.answer;
  const categoryAnswers = byId.get('direction').options;
  const topics = interestTopics(interestText({direction: answer, intro: intro.answer}));
  const written = topics.flatMap(topic => groveCategories.filter(category => {
    const labels = categoryAnswers.find(option => option[0] === category.title.zh) || [];
    return (topic === '机器学习' && category.id === 'machine-learning') ||
      [...labels, ...Object.values(category.title)].some(label => label.toLowerCase() === topic);
  }));
  const checked = groveCategories.filter(category => answer?.values?.some(index =>
    categoryAnswers[index][0] === category.title.zh));
  const selected = [...new Set([...written, ...(written.length && answer?.source === 'intro' ? [] : checked)])];
  if (!selected.length) {
    return [{
      topic: L('确认一个优先选文方向', 'Choose a topic to read about first'),
      reason: L('问卷尚未提供可对应到主题分类的明确选项。', 'The questionnaire has no clear match for a reading category yet.'),
      readingQuestion: L(
        '这次最想先读机器学习基础、神经网络、深度学习、计算机视觉或自然语言处理中哪个方向？也可以写下具体问题。',
        'Would you like to start with machine learning foundations, neural networks, deep learning, computer vision, or natural language processing? You can also share a specific question.'
      ),
      evidenceIds: ['direction']
    }];
  }

  const target = outcome.answer?.values?.[0];
  return selected.map(category => {
    const [subtopic, question] = (target === 2 && reproductionTopics[category.id]) || readingTopics[category.id];
    const inferred = direction.source !== 'self' || (written.includes(category) && !answer?.text && !answer?.other);
    const evidenceIds = [inferred ? 'intro' : 'direction'];
    const notes = [inferred
      ? L('首句提供了这一兴趣线索，确认后再选文。', 'Your introduction suggests this topic. Confirm it before choosing a paper.')
      : L('问卷记录了对这一方向的兴趣。', 'You indicated an interest in this topic.')];
    let readingQuestion = L(...question);
    if (target !== undefined) {
      evidenceIds.push('outcome');
      notes.push([
        L('先用摘要和一张关键图理解问题与主要发现。', 'Use the abstract and one key figure to identify the research question and main finding.'),
        L('读摘要、方法概览和一条结果，再用自己的话解释三者的关系。', 'Read the abstract, methods overview, and one result, then explain how they connect in your own words.'),
        L('选有方法细节和实验设置的论文，先尝试复现一个步骤。', 'Choose a paper that documents its methods and experimental setup, then try reproducing one step.')
      ][target]);
    }
    return {
      category: category.id,
      ...(category === written[0] && { preferred: true }),
      topic: L(category.title.zh, category.title.en) + ' · ' + L(...subtopic),
      reason: notes.join(L('', ' ')),
      readingQuestion,
      evidenceIds
    };
  });
}

export function analyzeQuestionnaire(snapshot, { locale = 'zh' } = {}) {
  const { answers, evidence } = readSnapshot(snapshot);
  const fields = questions.map(question => fieldReport(
    question, answers[question.id], evidence[question.id]
  ));
  return {
    version: 1,
    fields,
    unknowns: findUnknowns(fields),
    recommendations: recommend(fields),
    paperDirections: paperDirections(fields, locale),
    limitations: [
      ['年级、专业、英文阅读和各项阅读偏好来自你的问卷自述。', 'Year of study, major, reading in English, and reading preferences are self-reported.'],
      ['公式帮助、讲解详细度、卡住偏好、阅读习惯和时间节点按你的选择用于个性化讲解。', 'Formula help, detail level, stuck preference, reading habit, and deadline personalize explanations as you chose.'],
      ['开放作答与系统推测仍需通过试读进一步核对。', 'Open responses and system inferences still need confirmation through reading.']
    ]
  };
}

export function readingProfile(analysis, readingPlan) {
  const answers = Object.fromEntries(analysis.fields.map(field => [field.id, field.answer]));
  const profile = mapReadingProfile(answers, questions);
  const categories = analysis.paperDirections.map(direction => direction.category).filter(Boolean);
  const interests = [...new Set(categories.length ? categories : readingPlan?.directions?.map(direction => direction.category))]
    .map(id => groveCategories.find(category => category.id === id)?.title.zh).filter(Boolean);
  return interests.length ? {...profile, interests} : profile;
}
