import { categoryTerms, groveCategories } from './grove-categories.js';

const clauseBoundary = /[，,。.!！?？；;\n]/;
export function interestText({direction, intro}, includeIntro = false) {
  if (direction?.text || direction?.other) return direction.text ?? direction.other;
  if (direction?.source === 'self' && !intro?.edited && !includeIntro) return '';
  return (intro?.text || '').split(clauseBoundary)
    .filter(clause => clause.trim() !== direction?.quote).join('。');
}

export function interestTopics(text) {
  return text.toLowerCase().split(clauseBoundary)
    .filter(clause => !/(?:不想|不做|不学|不研究|不考虑|不涉及|不用|不是|没打算|无需|排除|\b(?:not|never|avoid|exclude|without|neither|nor)\b|n['’]t\b)/.test(clause))
    .flatMap(clause => clause.split('、'))
    .map(clause => clause.trim()
      .replace(/^(?:而是\s*|(?:but|instead)\s+)/, '')
      .replace(/^(?:这学期的?|我的|本学期的?)?(?:课程作业|课程项目|研究项目|项目|课题|目标|任务)(?:的主题)?是(?:想|要)?(?:做|研究|复现|了解)?/, '')
      .replace(/^(?:我)?\s*(?:目前|现在|最近|这学期)?\s*(?:正在|在)?\s*(?:(?:更想|主要想|想要|想|希望|打算|计划|准备)\s*(?:学习|自学|学|了解|试读|读|做|研究|复现|入门)?|学习|自学|学|了解|试读|读|做|研究|复现|入门)/, '')
      .replace(/^my (?:course project|course assignment|project|assignment|research topic|goal|task) (?:is|focuses on)\s+/, '')
      .replace(/^i(?: (?:want to|would like to|plan to|am)|['’]m) (?:currently )?(?:learn about|learn(?:ing)?|study(?:ing)?|read about|read|reproduce|work on|do|build)\s+/, '')
      .replace(/^(?:一个\s*|an?\s+|to (?:do|study|work on)\s+)/, '')
      .replace(/(?:的?(?:课程)?项目|入门|方向|课题|\s+(?:course )?project)$/, '')
      .trim())
    .filter(Boolean);
}

export function selectInterests(answers) {
  const terms = interestTopics(interestText(answers));
  const written = terms.flatMap(term => groveCategories.filter(category => categoryTerms(category).includes(term)));
  const checked = groveCategories.filter((_, index) => answers.direction?.values?.includes(index));
  const categories = [...new Set([...written, ...(written.length && answers.direction?.source === 'intro' ? [] : checked)])];
  return { written: [...new Set(written)], categories };
}
