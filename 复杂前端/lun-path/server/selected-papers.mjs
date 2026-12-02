import { readFileSync } from 'node:fs';
import { findPaper } from '../shared/papers.js';

const materials = JSON.parse(readFileSync(
  new URL('../../../论径后端/recommendation/paper-materials.json', import.meta.url), 'utf8'
));

export function preparedMaterial(id) {
  return Object.hasOwn(materials, id) ? materials[id] : null;
}

export function paperStudyInput(paper) {
  const prepared = preparedMaterial(paper.id);
  return {
    title: paper.title,
    abstract: prepared?.summary ?? paper.abstract,
    language: paper.language || '英文',
    section_titles: prepared ? ['摘要', ...prepared.outline] : paper.sections.map(section => section.heading),
    ...(prepared && { key_concepts: prepared.concepts }),
  };
}

// Only full-text papers (shared/papers.js) are readable in this build.
export function selectedPaper(id) {
  return findPaper(id) || null;
}
