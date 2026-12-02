import { escape as esc } from './components.js';
import { intake, persistIntake, submitPortrait } from './journal-state.js';

async function loadQuestions() {
  const response = await fetch('shared/journal-questions.json');
  if (!response.ok) throw Error('Question data unavailable');
  return response.json();
}

function label(o, L) {
  return Array.isArray(o) ? L(o[0], o[1]) : o;
}

function fieldHtml(q, a, L) {
  const d = a || {};
  const qid = q.id;
  if (q.type === 'text') {
    const examples = (q.options || []).map((o, i) =>
      '<button type="button" class="q-example" data-example="' + i + '">' + esc(label(o, L)) + '</button>').join('');
    return '<textarea name="free-' + qid + '" maxlength="1500" placeholder="' + esc(L('可留空', 'Optional')) + '">' + esc(d.text || '') + '</textarea>' +
      (examples ? '<div class="q-examples">' + examples + '</div>' : '');
  }
  if (q.groups) {
    return q.groups.map((g, gi) => {
      const opts = g.options.map((o, oi) => {
        const sel = d.values?.[gi] === oi ? 'selected' : '';
        return '<option value="' + oi + '" ' + sel + '>' + esc(label(o, L)) + '</option>';
      }).join('');
      return '<label class="q-group"><span>' + esc(label(g.label, L)) + '</span>' +
        '<select name="group-' + qid + '-' + gi + '"><option value="">' + esc(L('暂未选择', 'Not selected')) + '</option>' + opts + '</select></label>';
    }).join('');
  }
  const type = q.type === 'multi' ? 'checkbox' : 'radio';
  return q.options.map((o, oi) => {
    const checked = q.type === 'multi'
      ? (d.values?.includes(oi) ? 'checked' : '')
      : (d.values?.[0] === oi ? 'checked' : '');
    return '<label class="q-choice"><input type="' + type + '" name="choice-' + qid + '" value="' + oi + '" ' + checked + '> ' + esc(label(o, L)) + '</label>';
  }).join('');
}

export async function renderJournalForm(L) {
  const questions = await loadQuestions();
  const html = '<form class="journal-form" id="journal-form" novalidate>' +
    '<h1>' + L('学习画像', 'Your reading profile') + '</h1>' +
    '<p class="journal-form-hint">' + L('回答这些问题，我会为你生成学习画像和论文推荐；拿不准就选「不确定」。', 'Answer these questions and I will build your profile and paper recommendations. Choose "Not sure" when unsure.') + '</p>' +
    questions.map((q, i) => {
      const a = intake.answers[q.id];
      return '<section class="journal-q" data-q="' + q.id + '">' +
        '<h2><span class="q-no">' + String(i + 1).padStart(2, '0') + '</span>' + esc(label(q.title, L)) + '</h2>' +
        '<p class="q-hint">' + esc(label(q.hint, L)) + '</p>' +
        '<div class="q-field">' + fieldHtml(q, a, L) + '</div>' +
        '</section>';
    }).join('') +
    '<button type="submit" class="journal-submit">' + L('提交画像', 'Submit profile') + '</button>' +
    '</form>';
  return {
    html,
    bind(container) {
      const form = container.querySelector('#journal-form');
      const byId = Object.fromEntries(questions.map(q => [q.id, q]));
      function read(q) {
        const fd = new FormData(form);
        if (q.type === 'text') return String(fd.get('free-' + q.id) || '');
        if (q.groups) return q.groups.map((_, gi) => {
          const v = fd.get('group-' + q.id + '-' + gi);
          return v === '' || v === null ? null : Number(v);
        });
        return fd.getAll('choice-' + q.id).map(Number);
      }
      function save(q, value) {
        if (q.type === 'text') {
          if (String(value).trim()) intake.answers[q.id] = { source: 'self', text: String(value) };
          else delete intake.answers[q.id];
        } else {
          const values = Array.isArray(value) ? value : [value];
          const has = q.groups ? values.some(v => v !== null) : values.length > 0;
          if (has) intake.answers[q.id] = { source: 'self', values };
          else delete intake.answers[q.id];
        }
        persistIntake();
      }
      function persistCurrent() {
        for (const q of questions) save(q, read(q));
      }
      form.addEventListener('input', e => {
        const section = e.target.closest('.journal-q');
        if (!section) return;
        save(byId[section.dataset.q], read(byId[section.dataset.q]));
      });
      form.addEventListener('change', e => {
        const section = e.target.closest('.journal-q');
        if (!section) return;
        save(byId[section.dataset.q], read(byId[section.dataset.q]));
      });
      form.addEventListener('click', e => {
        const b = e.target.closest('[data-example]');
        if (!b) return;
        const section = b.closest('.journal-q');
        const q = byId[section.dataset.q];
        const ta = section.querySelector('textarea');
        if (ta) {
          ta.value = label(q.options[Number(b.dataset.example)], L);
          ta.dispatchEvent(new Event('input', { bubbles: true }));
          ta.focus();
        }
      });
      form.addEventListener('submit', e => {
        e.preventDefault();
        persistCurrent();
        intake.started = true;
        intake.portraitReady = true;
        if (submitPortrait()) location.hash = '#/recommendations';
        else {
          let status = form.querySelector('.journal-status');
          if (!status) {
            status = document.createElement('p');
            status.className = 'journal-status';
            form.append(status);
          }
          status.textContent = L('画像未能保存，请重试。', 'Could not save. Please try again.');
        }
      });
    }
  };
}
