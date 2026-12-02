import { escape as esc } from './components.js';
import { answerText, provenance } from './portrait.js';

// Resolve relative to this module in both the shell and the blog bundle.
let questionRequest;
function loadQuestions() {
  questionRequest ??= fetch(new URL('../shared/journal-questions.json', import.meta.url)).then(async response => {
    if (!response.ok) throw Error('Question data unavailable');
    return response.json();
  }).catch(error => { questionRequest = null; throw error; });
  return questionRequest;
}

export async function portraitFields(answers, L) {
  const questions = await loadQuestions();
  return questions.filter(q => {
    const a = answers[q.id];
    if (!a || a.source === 'unknown') return false;
    return a.text !== undefined || (Array.isArray(a.values) && a.values.some(v => v !== null)) || a.other;
  }).map(q => ({
    id: q.id, label: L(...q.label), value: answerText(q, answers[q.id], L),
    basis: provenance(q, answers[q.id], L),
  }));
}

export async function renderInitialPortrait(intake, L) {
  const fields = await portraitFields(intake.submitted?.answers || intake.answers, L);
  const rows = fields.map(field => '<div class="portrait-tag-row">' +
    '<span class="portrait-tag-label">' + esc(field.label) + '</span>' +
    '<span class="portrait-tag-value">' + esc(field.value) + '</span>' +
    '<small class="portrait-tag-basis">' + esc(field.basis) + '</small>' +
    '</div>').join('');
  return '<article class="portrait-paper portrait-tags-card">' +
    '<h1>' + L('我的初始画像', 'My starting portrait') + '</h1>' +
    '<p class="portrait-intro">' + L('来自你的读前问卷与读前测试；把鼠标放到标签上可查看依据。', 'From your intake and pre-reading test. Hover a tag to see its source.') + '</p>' +
    (rows || '<p class="portrait-empty">' + L('还没有可展示的画像内容。', 'Nothing to show yet.') + '</p>') +
    '<div class="portrait-detail-actions"><a href="#/journal">' + L('修改画像', 'Edit portrait') + '</a><a href="#/profile">' + L('返回画像', 'Back to profile') + '</a></div>' +
    '</article>';
}
