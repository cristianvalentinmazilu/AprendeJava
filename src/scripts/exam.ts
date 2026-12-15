// Examen de bloque: corrige, muestra explicaciones, guarda el mejor resultado y desbloquea el logro.

import { md } from '../lib/explain';
import { scrollBehavior } from '../lib/motion';
import { mokaSvg } from '../lib/moka-svg';
import { loadProgress, recordAnswers, recordExam } from '../lib/progress';

const form = document.querySelector<HTMLFormElement>('form.exam');

if (form) {
  const block = form.dataset.exam!;
  const pick = Number(form.dataset.pick);
  const needed = Number(form.dataset.needed);
  const achievement = JSON.parse(form.dataset.achievement!) as { title: string; text: string };
  const result = form.querySelector<HTMLElement>('.exam-result')!;
  const missing = form.querySelector<HTMLElement>('.exam-missing')!;
  const submitBtn = form.querySelector<HTMLButtonElement>('[data-submit]')!;
  const retryBtn = form.querySelector<HTMLButtonElement>('[data-retry]')!;
  const list = form.querySelector<HTMLElement>('.questions')!;
  const all = [...form.querySelectorAll<HTMLElement>('.q')];
  let questions: HTMLElement[] = [];

  function shuffle<T>(items: T[]): T[] {
    const a = [...items];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /** Elige preguntas al azar y mezcla las opciones (cada una conserva su `value`, así que se corrige por valor). */
  function deal() {
    questions = shuffle(all).slice(0, pick);
    all.forEach((q) => (q.hidden = true));
    questions.forEach((q, i) => {
      q.hidden = false;
      q.querySelector('.q-num')!.textContent = `Pregunta ${i + 1}`;
      q.querySelector('.q-options')!.append(...shuffle([...q.querySelectorAll('.q-option')]));
      list.append(q);
    });
  }
  deal();
  const best = document.querySelector<HTMLElement>('[data-best]');

  function showBest() {
    const r = loadProgress().exams[block];
    if (!best || !r) return;
    best.hidden = false;
    best.textContent = r.passed ? `Aprobado (${r.score}/${r.total})` : `Tu mejor nota: ${r.score}/${r.total}`;
    best.classList.toggle('chip-done', r.passed);
  }
  showBest();

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const chosen = questions.map((q) => {
      const input = q.querySelector<HTMLInputElement>('input:checked');
      return input ? Number(input.value) : null;
    });

    const unanswered = chosen.findIndex((c) => c === null);
    if (unanswered !== -1) {
      const count = chosen.filter((c) => c === null).length;
      missing.textContent = count === 1 ? 'Te falta 1 pregunta por contestar.' : `Te faltan ${count} preguntas por contestar.`;
      questions[unanswered].querySelector<HTMLInputElement>('input')?.focus();
      return;
    }
    missing.textContent = '';

    let score = 0;
    const results: Record<string, boolean> = {};
    questions.forEach((q, i) => {
      const answer = Number(q.dataset.answer);
      const ok = chosen[i] === answer;
      results[q.dataset.q!] = ok;
      if (ok) score++;
      q.dataset.result = ok ? 'ok' : 'ko';
      q.querySelectorAll<HTMLLabelElement>('.q-option').forEach((label) => {
        const input = label.querySelector('input')!;
        const value = Number(input.value);
        input.disabled = true;
        if (value === answer) label.dataset.state = 'correct';
        else if (value === chosen[i]) label.dataset.state = 'wrong';
      });
      const fb = q.querySelector<HTMLElement>('.q-feedback')!;
      fb.hidden = false;
      fb.querySelector('.q-verdict')!.textContent = ok ? 'Correcto.' : 'No es correcto.';
    });

    const total = questions.length;
    const passed = score >= needed;
    const { firstPass } = recordExam(block, score, total, passed);
    recordAnswers(block, results);
    const nextUrl = form.dataset.nextUrl;
    const nextTitle = form.dataset.nextTitle;

    const mood = passed ? 'feliz' : 'pensando';
    const message = passed
      ? score === total
        ? '¡Pleno! No has fallado ni una.'
        : `¡Aprobado! Repasa ${total - score === 1 ? 'la explicación de la pregunta' : 'las explicaciones de las preguntas'} que has fallado antes de seguir.`
      : `Te faltan ${needed - score} ${needed - score === 1 ? 'acierto' : 'aciertos'} para aprobar. Lee las explicaciones de abajo, repasa la lección correspondiente y vuelve a intentarlo.`;

    result.hidden = false;
    result.innerHTML = `
      <div class="er-top">
        <p class="er-score">${score}<small> de ${total} aciertos</small></p>
        ${passed ? '<span class="stamp">APROBADO</span>' : ''}
      </div>
      <div class="moka-row">${mokaSvg(mood)}
        <div class="moka-bubble" data-mood="${mood}">
          <p class="moka-title">${passed ? '¡Bien hecho!' : 'Casi lo tienes'}</p>
          <p>${md(message)}</p>
        </div>
      </div>
      ${
        passed && firstPass
          ? `<div class="achievement">${form.dataset.badge}
              <div><h2>Logro desbloqueado: ${md(achievement.title)}</h2><p>${md(achievement.text)}</p></div></div>`
          : ''
      }
      <div class="er-actions">
        ${passed && nextUrl ? `<a class="btn btn-primary" href="${nextUrl}">Seguir: ${md(nextTitle ?? '')}</a>` : ''}
        <button class="btn btn-secondary" type="button" data-retry-top>Repetir el examen</button>
      </div>`;
    result.querySelector('[data-retry-top]')?.addEventListener('click', retry);
    result.focus();
    result.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });

    submitBtn.hidden = true;
    retryBtn.hidden = false;
    showBest();
  });

  function retry() {
    form!.reset();
    questions.forEach((q) => {
      delete q.dataset.result;
      q.querySelectorAll<HTMLLabelElement>('.q-option').forEach((label) => {
        delete label.dataset.state;
        label.querySelector('input')!.disabled = false;
      });
      q.querySelector<HTMLElement>('.q-feedback')!.hidden = true;
    });
    deal();
    result.hidden = true;
    result.innerHTML = '';
    submitBtn.hidden = false;
    retryBtn.hidden = true;
    form!.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
    questions[0]?.querySelector('input')?.focus({ preventScroll: true });
  }

  retryBtn.addEventListener('click', retry);
}
