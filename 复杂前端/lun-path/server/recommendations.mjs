import { analyzeQuestionnaire } from '../../../论径后端/recommendation/questionnaire-report.mjs';
import { enrichQuestionnaire } from '../../../论径后端/recommendation/questionnaire-model.mjs';
import { recommendPapers } from '../../../论径后端/recommendation/recommend-papers.mjs';
import { papers } from '../shared/papers.js';
import { preparedMaterial } from './selected-papers.mjs';

export function recommendedMaterials(readingPlan, locale, fallbackDirections = []) {
  const categories = [...new Set([...readingPlan.directions, ...fallbackDirections].map(direction => direction.category))];
  const primary = readingPlan.primaryRecommendation;
  return categories.flatMap(category => papers.filter(p => p.categoryId === category && p.sections?.length).map(p => ({
    id: p.id, categoryId: p.categoryId, title: p.title,
    abstract: locale === 'en' && p.language === '英文' ? p.abstract : preparedMaterial(p.id)?.summary ?? p.abstract,
    contentVersion: p.version || 'v1',
    materialKind: p.materialKind,
    reason: (primary?.paperId === p.id && primary.reason) || (locale === 'en'
      ? 'This in-site reading material matches your selected field.' : '与你选择的方向相关，可在站内开始阅读。'),
  })));
}

export async function recommendations(snapshot, locale = 'zh') {
  const analysis = analyzeQuestionnaire(snapshot, { locale });
  // Only use a model when the deployment explicitly configures one.
  const env = { ...process.env };
  env.QUESTIONNAIRE_MODEL_PROVIDER ||= env.LUNJING_MODEL_PROVIDER?.trim() === 'codex' ? 'codex' :
    env.QUESTIONNAIRE_MODEL_BASE_URL ? 'http' : 'none';
  const model = await enrichQuestionnaire(analysis, { locale, env });
  const readingPlan = recommendPapers(analysis, model, locale);
  const localPapers = recommendedMaterials(readingPlan, locale);
  const paperSearch = { provider: 'Crossref', status: 'disabled', papers: [] };
  return { locale, modelStatus: model.status, readingPlan, localPapers, paperSearch, analysis,
    generatedAt: new Date().toISOString() };
}
