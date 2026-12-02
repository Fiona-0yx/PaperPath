import { arxivPapers } from './arxiv-papers.js';
// 站内可读的全文论文（从 arXiv HTML 抓取）。书目级论文由 paper-catalog.mjs 提供。
export const papers = arxivPapers;
export const findPaper = id => papers.find(p => p.id === id) || null;
export const papersInCategory = categoryId => papers.filter(p => p.categoryId === categoryId);
