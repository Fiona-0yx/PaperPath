import { findPaper } from '../shared/papers.js';

// Only full-text papers (shared/papers.js) are readable in this build.
export function selectedPaper(id) {
  return findPaper(id) || null;
}
