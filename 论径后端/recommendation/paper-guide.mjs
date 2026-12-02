const tasks = {};

const outcomeText = [
  /(?:看懂|读懂|理解|了解)(?:论文的?)?(?:核心问题|大意)|\b(?:main idea|gist|big picture)\b/i,
  /讲(?:给|清楚|解|明白)|汇报|\b(?:explain|present|teach)\b/i,
  /复现|重现|\b(?:reproduc\w*|replicat\w*|implement\w*)\b/i,
];
const difficultyText = [
  /生词|术语|\b(?:vocabulary|terminology|unfamiliar terms?)\b/i,
  /文章结构|论文结构|章节|\b(?:paper structure|structure of the paper)\b/i,
  /不知道从哪篇|不知道从哪里|从哪(?:篇|儿)?开始|\b(?:choosing a first paper|where to start)\b/i,
];

function answerText(answer) {
  return (answer?.text ?? answer?.other ?? '').trim();
}

export function outcomeChoice(answer) {
  const choice = answer?.values?.[0];
  if (choice !== undefined) return choice;
  const affirmative = answerText(answer).split(/[，,。；;\n]/)
    .filter(clause => !/不(?:想|需要|打算)|无需|\b(?:no need|do not|don't|not trying)\b/i.test(clause));
  const matches = outcomeText.flatMap((pattern, index) =>
    affirmative.some(clause => pattern.test(clause)) ? [index] : []);
  return matches.length === 1 ? matches[0] : undefined;
}

function difficultyChoices(answer) {
  const affirmative = answerText(answer).split(/[、，,。；;\n]/)
    .filter(clause => !/不(?:是问题|构成困难|难|会卡|困扰|怕|用查)|没(?:有)?(?:问题|困难)|看得懂|\b(?:no (?:problem|trouble|difficulty)|not (?:a problem|an issue|difficult|hard)|(?:are|is)n't (?:a problem|an issue|difficult|hard))\b/i.test(clause));
  return new Set([
    ...(answer?.values ?? []),
    ...difficultyText.flatMap((pattern, index) => affirmative.some(clause => pattern.test(clause)) ? [index] : []),
  ]);
}

export function canCode(answer) {
  // 公式帮助里的「给对应代码」是是否需要代码对照的明确信号。
  return answer?.values?.includes(3) ||
    /给对应代码|corresponding code/i.test(answerText(answer));
}

export function paperGuide(paper, fields = {}, locale = 'zh') {
  const language = locale === 'en' ? 1 : 0;
  const fallback = paper.guide[language];
  const task = tasks[paper.id];
  if (!task) return fallback;

  const outcome = outcomeChoice(fields.outcome?.answer);
  const difficulties = difficultyChoices(fields.difficulty?.answer);
  const wantsFormulaPrep = fields.formula?.answer?.values?.some(v => [0, 1, 2].includes(v));
  const needsStructure = difficulties.has(1);
  const preparation = wantsFormulaPrep ? task.math : difficulties.has(0) ? task.term :
    needsStructure ? task.section : null;
  const exercise = [task.main, task.explain, task.practice][outcome] ?? (preparation ? task.main : null);
  const codeCheck = outcome === 2 && canCode(fields.formula?.answer) ? task.code?.[language] : null;

  return [preparation?.[language], exercise?.[language], codeCheck].filter(Boolean).join(language ? ' ' : '') || fallback;
}
