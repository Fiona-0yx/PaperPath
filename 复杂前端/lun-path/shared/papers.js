import { arxivPapers } from './arxiv-papers.js';
import { openPaper } from './open-paper.js';

// 书架收录精选论文，另可通过检索打开已收录的开放获取论文。
export const papers = arxivPapers;
export const findPaper = id => (id === openPaper.id ? openPaper : papers.find(p => p.id === id) || null);
export const papersInCategory = categoryId => papers.filter(p => p.categoryId === categoryId);
