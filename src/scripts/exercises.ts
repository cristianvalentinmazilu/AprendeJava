// Ejercicios: editor, ejecución, comprobación (salida esperada o tests), pistas de Moka y progreso.

import type { EditorHandle } from '../lib/editor';
import { normalizeOutput, requirementMet, type Requirement } from '../lib/check';
import { NoBackendError, runJava, type RunResult, type TestCase } from '../lib/runner';
import { getLink } from '../lib/sync';
import { SYNC_URL } from '../lib/sync-config';
import {
  clearCode,
  exerciseKey,
  isExerciseSolved,
  loadCode,
  loadProgress,
  markExerciseSolved,
  markReviewed,
  saveCode,
} from '../lib/progress';
import {
  consoleIdle,
  consoleNetworkError,
  consoleResult,
  consoleRunning,
  createConsole,
  createMoka,
  explainResult,
  explainUnavailable,
  md,
  showMoka,
} from './run-ui';

interface ExerciseConfig {
  id: string;
  starter: string;
  expectedOutput?: string;
  tests?: TestCase[];
  stdin?: string;
  mustContain: Requirement[];
  mustNotContain: Requirement[];
  hints: string[];
}

// Desde la página de repaso se llega con ?repaso=id: el reto se abre vacío, sin tocar tu solución guardada.
const reviewId = new URLSearchParams(location.search).get('repaso');

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function requirementMessage(r: Requirement, must: boolean) {
  if (typeof r === 'string') return must ? `El enunciado pide usar \`${r}\`.` : `El enunciado pide no usar \`${r}\`.`;
  return r.message;
}

/** Explica en qué se diferencia la salida obtenida de la esperada. */
function outputMismatch(expected: string, actual: string): { title: string; text: string; badLine: number } {
  const exp = expected.split('\n');
  const act = actual === '' ? [] : actual.split('\n');
  if (act.length === 0) {
    return {
      title: 'Tu programa no muestra nada',
      text: 'No ha salido nada por pantalla. ¿Falta algún `System.out.println(…)`?',
      badLine: 0,
    };
  }
  if (expected.toLowerCase() === actual.toLowerCase()) {
    return { title: '¡Casi!', text: 'Solo cambian mayúsculas o minúsculas. Revisa letra por letra.', badLine: -1 };
  }
  if (expected.replace(/\s+/g, '') === actual.replace(/\s+/g, '')) {
    return {
      title: '¡Casi!',
      text: 'El contenido es correcto, pero sobran o faltan espacios o saltos de línea. Recuerda: `println` salta de línea y `print` no.',
      badLine: -1,
    };
  }
  const i = exp.findIndex((line, n) => line !== act[n]);
  if (i === -1) {
    return {
      title: 'Sobran líneas',
      text: `Tu programa muestra ${act.length} líneas y se esperaban ${exp.length}. Lo que sobra empieza en la línea ${exp.length + 1}.`,
      badLine: exp.length,
    };
  }
  if (act[i] === undefined) {
    return {
      title: 'Faltan líneas',
      text: `Se esperaban ${exp.length} líneas y tu programa muestra ${act.length}. Falta: «${exp[i]}».`,
      badLine: i,
    };
  }
  return {
    title: 'La salida no coincide',
    text: `La línea ${i + 1} debería ser «${exp[i]}» y tu programa muestra «${act[i]}».`,
    badLine: i,
  };
}

function diffHtml(expected: string, actual: string, badLine: number): string {
  const lines = (s: string, mark: boolean) =>
    s
      .split('\n')
      .map((l, i) => (mark && i === badLine ? `<span class="bad-line">${escapeHtml(l) || ' '}</span>` : escapeHtml(l)))
      .join('\n');
  return `<div class="diff"><div><p>Esperada</p><pre>${lines(expected, false)}</pre></div><div><p>La tuya</p><pre>${
    actual ? lines(actual, true) : '<span class="bad-line">(nada)</span>'
  }</pre></div></div>`;
}

/** Una sola vez, tras los primeros retos: que el alumno sepa que puede no perder el progreso. */
function saveReminder(): string {
  const KEY = 'aprende-java:nube-aviso';
  if (!SYNC_URL || getLink()) return '';
  const solved = Object.keys(loadProgress().exercises).length;
  try {
    if (solved < 3 || localStorage.getItem(KEY)) return '';
    localStorage.setItem(KEY, '1');
  } catch {
    return '';
  }
  const page = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/progreso/#guardar`;
  return `</p><p>Por cierto, ya llevas ${solved} retos y solo están en este navegador. <a href="${page}">Guárdalos con un código</a> para no perderlos: es gratis y sin cuenta.`;
}

function setupPanel(section: HTMLElement, panel: HTMLElement, onSolved: () => void) {
  const lesson = section.dataset.lesson!;
  const cfg = JSON.parse(panel.dataset.config!) as ExerciseConfig;
  const key = exerciseKey(lesson, cfg.id);
  const reviewing = reviewId === cfg.id && isExerciseSolved(lesson, cfg.id);
  const draftKey = reviewing ? `repaso/${key}` : key;
  if (reviewing) clearCode(draftKey);
  const editorBox = panel.querySelector<HTMLElement>('.ex-editor')!;
  const feedback = panel.querySelector<HTMLElement>('.ex-feedback')!;
  const runBtn = panel.querySelector<HTMLButtonElement>('[data-act="run"]')!;
  const hintBtn = panel.querySelector<HTMLButtonElement>('[data-act="hint"]')!;
  const resetBtn = panel.querySelector<HTMLButtonElement>('[data-act="reset"]')!;
  const solBtn = panel.querySelector<HTMLButtonElement>('[data-act="solution"]')!;
  const solution = panel.querySelector<HTMLElement>('.solution')!;
  const stdinBox = panel.querySelector<HTMLTextAreaElement>('.ex-stdin textarea');

  const con = createConsole();
  const tests = document.createElement('div');
  const moka = createMoka();
  feedback.append(con, tests, moka);
  consoleIdle(con);
  feedback.hidden = false;

  let editor: EditorHandle | null = null;
  let editorLoading: Promise<EditorHandle> | null = null;
  let hintIndex = 0;
  let busy = false;
  let saveTimer: number | undefined;

  if (isExerciseSolved(lesson, cfg.id)) panel.dataset.solved = 'true';

  function ensureEditor(): Promise<EditorHandle> {
    if (editor) return Promise.resolve(editor);
    if (!editorLoading) {
      editorLoading = import('../lib/editor').then(({ createEditor }) => {
        editorBox.innerHTML = '';
        editor = createEditor(editorBox, {
          doc: loadCode(draftKey) ?? cfg.starter,
          label: 'Editor del reto',
          onRun: run,
          onChange(code) {
            clearTimeout(saveTimer);
            saveTimer = window.setTimeout(() => saveCode(draftKey, code), 400);
          },
        });
        return editor;
      });
    }
    return editorLoading;
  }

  /** Marca el reto recién superado para animarlo (no al volver a abrir la página). */
  function celebrate(on: boolean) {
    panel.classList.toggle('just-solved', on);
    section.querySelector(`.ex-tab[data-ex="${CSS.escape(cfg.id)}"]`)?.classList.toggle('just-solved', on);
  }

  function solved() {
    panel.dataset.solved = 'true';
    if (reviewing) {
      markReviewed(key);
      clearTimeout(saveTimer);
      clearCode(draftKey);
    }
    markExerciseSolved(lesson, cfg.id);
    onSolved();
    celebrate(true);
  }

  function evaluate(code: string, r: RunResult) {
    tests.innerHTML = '';
    const explanation = explainResult(r);
    if (explanation) {
      showMoka(moka, explanation);
      if (explanation.line) editor?.markLine(explanation.line);
      return;
    }

    // Tests
    if (cfg.tests?.length) {
      const list = r.tests ?? [];
      const items = list
        .map((t, n) => {
          const why = t.passed
            ? ''
            : t.error
              ? `Ha lanzado ${escapeHtml(t.error)}`
              : `Se esperaba <code>${escapeHtml(t.expected ?? '')}</code> y ha dado <code>${escapeHtml(t.actual ?? '')}</code>`;
          return `<li class="${t.passed ? 'pass' : 'fail'}" style="--i:${n}"><span class="mark" aria-hidden="true">${t.passed ? '✓' : '✗'}</span><span><span class="visually-hidden">${t.passed ? 'Correcto: ' : 'Falla: '}</span><code>${escapeHtml(t.label)}</code>${why ? `<span class="why">${why}</span>` : ''}</span></li>`;
        })
        .join('');
      tests.innerHTML = items ? `<ul class="test-list">${items}</ul>` : '';
      const failed = list.filter((t) => !t.passed);
      if (r.testsIncomplete || list.length < cfg.tests.length) {
        showMoka(moka, {
          mood: 'preocupada',
          title: 'Los tests no han terminado',
          html: md(
            'Algo ha detenido la comprobación antes de tiempo. ¿Tu código llama a `System.exit` o lee datos con un Scanner fuera de `main`?',
          ),
        });
        return;
      }
      if (failed.length) {
        showMoka(moka, {
          mood: 'pensando',
          title: failed.length === 1 ? 'Falla un test' : `Fallan ${failed.length} tests`,
          html: md(
            `Tu código compila y se ejecuta, pero no da el resultado esperado en \`${failed[0].label}\`. Revisa la lógica con ese caso concreto.`,
          ),
        });
        return;
      }
    }

    // Salida esperada
    if (cfg.expectedOutput !== undefined) {
      const expected = normalizeOutput(cfg.expectedOutput);
      const actual = normalizeOutput(r.stdout);
      if (expected !== actual) {
        const m = outputMismatch(expected, actual);
        tests.innerHTML = diffHtml(expected, actual, m.badLine);
        showMoka(moka, { mood: 'pensando', title: m.title, html: md(m.text) });
        return;
      }
    }

    // Requisitos sobre el código
    const missing = [
      ...cfg.mustContain.filter((req) => !requirementMet(code, req)).map((req) => requirementMessage(req, true)),
      ...cfg.mustNotContain.filter((req) => requirementMet(code, req)).map((req) => requirementMessage(req, false)),
    ];
    if (missing.length) {
      showMoka(moka, { mood: 'pensando', title: 'Funciona, pero…', html: md(missing.join(' ')) });
      return;
    }

    solved();
    showMoka(moka, {
      mood: 'feliz',
      title: reviewing ? '¡Sigues en forma!' : `¡${section.dataset.word} superado!`,
      html: md(cfg.tests?.length ? 'Todos los tests pasan. Buen trabajo.' : 'La salida es exactamente la esperada. Buen trabajo.') + saveReminder(),
    });
  }

  async function run() {
    if (busy) return;
    busy = true;
    runBtn.disabled = true;
    celebrate(false);
    const ed = await ensureEditor();
    const code = ed.getValue();
    saveCode(draftKey, code);
    ed.markLine(null);
    feedback.hidden = false;
    moka.hidden = true;
    tests.innerHTML = '';
    consoleRunning(con);
    try {
      const result = await runJava(code, {
        stdin: stdinBox?.value ?? cfg.stdin ?? '',
        tests: cfg.tests,
      });
      consoleResult(con, result);
      evaluate(code, result);
    } catch (err) {
      consoleNetworkError(con);
      showMoka(
        moka,
        err instanceof NoBackendError
          ? explainUnavailable()
          : { mood: 'preocupada', title: 'Algo ha fallado', html: md(String(err)), line: null },
      );
    } finally {
      busy = false;
      runBtn.disabled = false;
    }
  }

  function hint() {
    feedback.hidden = false;
    if (!cfg.hints.length) {
      showMoka(moka, {
        mood: 'normal',
        title: 'Una pista',
        html: md('Vuelve a leer el enunciado frase a frase y compáralo con tu código. Si algo falla, pulsa Ejecutar: te explicaré el error.'),
      });
      return;
    }
    const i = hintIndex % cfg.hints.length;
    hintIndex++;
    // Las pistas vienen ya convertidas a HTML desde el servidor (Markdown en línea).
    showMoka(moka, {
      mood: 'normal',
      title: `Pista ${i + 1} de ${cfg.hints.length}`,
      html: cfg.hints[i],
    });
  }

  let resetArmed = false;
  let resetTimer: number | undefined;
  async function reset() {
    const label = resetBtn.querySelector('span')!;
    if (!resetArmed) {
      resetArmed = true;
      label.textContent = '¿Borrar tu código? Pulsa otra vez';
      resetTimer = window.setTimeout(() => {
        resetArmed = false;
        label.textContent = 'Reiniciar';
      }, 3500);
      return;
    }
    clearTimeout(resetTimer);
    resetArmed = false;
    label.textContent = 'Reiniciar';
    const ed = await ensureEditor();
    ed.setValue(cfg.starter);
    clearCode(draftKey);
    ed.markLine(null);
    tests.innerHTML = '';
    moka.hidden = true;
    consoleIdle(con);
    ed.focus();
  }

  function toggleSolution() {
    const open = solution.hidden;
    solution.hidden = !open;
    solBtn.setAttribute('aria-expanded', String(open));
    solBtn.querySelector('span')!.textContent = open ? 'Ocultar solución' : 'Ver solución';
  }

  runBtn.addEventListener('click', run);
  hintBtn.addEventListener('click', hint);
  resetBtn.addEventListener('click', reset);
  solBtn.addEventListener('click', toggleSolution);

  return { ensureEditor };
}

function setupSection(section: HTMLElement) {
  const tabs = [...section.querySelectorAll<HTMLButtonElement>('.ex-tab')];
  const panels = [...section.querySelectorAll<HTMLElement>('.ex-panel')];
  const counter = section.querySelector('[data-ex-solved]');
  const done = section.querySelector<HTMLElement>('[data-lesson-done]');
  const lesson = section.dataset.lesson!;

  function refresh() {
    let solvedCount = 0;
    tabs.forEach((tab) => {
      const solved = isExerciseSolved(lesson, tab.dataset.ex!);
      tab.dataset.solved = String(solved);
      tab.setAttribute('aria-label', `${section.dataset.word} ${tab.textContent?.trim()}${solved ? ', resuelto' : ''}`);
      if (solved) solvedCount++;
    });
    if (counter) counter.textContent = String(solvedCount);
    if (done) done.hidden = solvedCount < tabs.length;
  }

  const controllers = panels.map((p) => setupPanel(section, p, refresh));

  function select(i: number, focus = false) {
    tabs.forEach((t, n) => {
      t.setAttribute('aria-selected', String(n === i));
      t.tabIndex = n === i ? 0 : -1;
    });
    panels.forEach((p, n) => (p.hidden = n !== i));
    controllers[i].ensureEditor();
    if (focus) tabs[i].focus();
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(i));
    tab.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        select((i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length, true);
      } else if (e.key === 'Home') {
        e.preventDefault();
        select(0, true);
      } else if (e.key === 'End') {
        e.preventDefault();
        select(tabs.length - 1, true);
      }
    });
  });

  refresh();

  const reviewTab = tabs.findIndex((t) => t.dataset.ex === reviewId);
  if (reviewTab !== -1) {
    select(reviewTab);
    requestAnimationFrame(() => section.scrollIntoView());
  }

  // El editor del primer reto se carga cuando la sección se acerca a la pantalla.
  const io = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        const current = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
        controllers[Math.max(0, current)].ensureEditor();
        io.disconnect();
      }
    },
    { rootMargin: '400px' },
  );
  io.observe(section);
}

document.querySelectorAll<HTMLElement>('section.exercises').forEach(setupSection);
