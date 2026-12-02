import { paperCatalog } from './paper-catalog.mjs';
import { groveCategories } from '../../复杂前端/lun-path/shared/grove-categories.js';
import { paperGuide } from './paper-guide.mjs';

// 规则先按「兴趣方向」筛出候选类目的全部论文，再由模型按完整画像重排。
export function candidatePapers(categories) {
  const set = new Set(categories);
  return paperCatalog.filter(paper => set.has(paper.category));
}

// 把 analysis.fields 压成模型可读的画像（中文或英文文案）。
export function rankProfile(fields, locale) {
  const index = locale === 'en' ? 1 : 0;
  return fields
    .filter(field => field.status !== 'unknown' && field.value?.[index])
    .map(field => ({
      id: field.id,
      label: field.label?.[index],
      value: String(field.value[index]).slice(0, 500),
    }));
}

// 用模型返回的顺序重建 directions 与主推，失败返回 null 以回退规则推荐。
export function applyRerank(analysis, readingPlan, rerank, locale) {
  if (!Array.isArray(rerank?.order) || !rerank.order.length) return null;
  const fields = Object.fromEntries(analysis.fields.map(field => [field.id, field]));
  const categories = readingPlan.directions.map(direction => direction.category);
  const preferred = analysis.paperDirections.find(direction => direction.preferred)?.category;
  const byId = new Map(candidatePapers(categories).map(paper => [paper.id, paper]));
  const ordered = [...new Set(rerank.order)].map(id => byId.get(id)).filter(Boolean).slice(0, 6);
  if (!ordered.length || (preferred && ordered[0].category !== preferred)) return null;
  const directions = ordered.map(paper => {
    const category = groveCategories.find(c => c.id === paper.category);
    return {
      category: paper.category,
      title: category?.title?.[locale] ?? paper.category,
      paper: {
        id: paper.id,
        title: paper.title,
        year: paper.year,
        url: paper.url,
        sampleUrl: '/papers/' + paper.id,
      },
      guide: paperGuide(paper, fields, locale),
    };
  });
  const primaryRecommendation = {
    paperId: ordered[0].id,
    reason: rerank.reason?.trim() || '',
  };
  return { ...readingPlan, directions, primaryRecommendation, rankedByModel: true };
}
