// Comportamiento común a todas las páginas: tema, menú móvil, progreso de la barra lateral y buscador.

import {
  blockStats,
  certificatePercent,
  courseStats,
  lessonStats,
  loadProgress,
  onProgressChange,
  readCourse,
  readPublished,
  storageAvailable,
} from '../lib/progress';
import { reducedMotion } from '../lib/motion';
import { startSync } from '../lib/sync';
import './moka-hover';
import { initSearch } from './search';

// ---------- Tema claro / oscuro ----------
const THEME_KEY = 'aprende-java:tema';
const toggle = document.querySelector<HTMLButtonElement>('[data-theme-toggle]');
let theme = document.documentElement.dataset.theme;

function syncThemeButton() {
  const dark = theme === 'dark';
  toggle?.setAttribute('aria-label', dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
}

/** Aplica el tema abriendo un círculo desde el botón, si el navegador sabe hacerlo. */
function applyTheme() {
  const root = document.documentElement;
  const apply = () => {
    root.dataset.theme = theme;
  };
  // Nunca dos transiciones a la vez: al encadenarlas (clics seguidos), Chrome bloquea la página.
  if (!toggle || !document.startViewTransition || reducedMotion() || 'themeSwap' in root.dataset) return apply();
  const box = toggle.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  root.dataset.themeSwap = '';
  const transition = document.startViewTransition(apply);
  transition.ready
    .then(() =>
      root.animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 420, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' },
      ),
    )
    .catch(() => {
      /* transición omitida (por ejemplo, con la pestaña oculta): el tema se aplica igual */
    });
  transition.finished.finally(() => {
    delete root.dataset.themeSwap;
  });
}

toggle?.addEventListener('click', () => {
  const next = theme === 'dark' ? 'light' : 'dark';
  theme = next;
  applyTheme();
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    /* sin almacenamiento: el cambio dura hasta recargar */
  }
  syncThemeButton();
});
syncThemeButton();

// Al imprimir (o guardar en PDF) siempre en claro: el papel es blanco y el texto del modo oscuro no se leería.
let themeBeforePrint: string | undefined;
window.addEventListener('beforeprint', () => {
  themeBeforePrint = document.documentElement.dataset.theme;
  document.documentElement.dataset.theme = 'light';
});
window.addEventListener('afterprint', () => {
  if (themeBeforePrint) document.documentElement.dataset.theme = themeBeforePrint;
});

// ---------- Menú lateral en móvil ----------
const sidebar = document.getElementById('sidebar');
const backdrop = document.querySelector<HTMLElement>('.sidebar-backdrop');
const openBtn = document.querySelector<HTMLButtonElement>('[data-open-menu]');

function setMenu(open: boolean) {
  if (!sidebar) return;
  sidebar.dataset.open = String(open);
  if (backdrop) backdrop.dataset.open = String(open);
  openBtn?.setAttribute('aria-expanded', String(open));
  if (open) sidebar.querySelector<HTMLElement>('[data-close-menu], a')?.focus();
  else if (window.matchMedia('(max-width: 1023px)').matches) openBtn?.focus();
}

openBtn?.addEventListener('click', () => setMenu(true));
document.querySelectorAll('[data-close-menu]').forEach((el) => el.addEventListener('click', () => setMenu(false)));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && sidebar?.dataset.open === 'true') setMenu(false);
});

// La lección actual, visible en la barra lateral (desplazando solo la barra, no la página).
const current = sidebar?.querySelector<HTMLElement>('[aria-current="page"]');
if (sidebar && current) {
  const top = current.getBoundingClientRect().top - sidebar.getBoundingClientRect().top;
  sidebar.scrollTop += top - sidebar.clientHeight / 2;
}

// ---------- Progreso en la barra lateral ----------
function renderProgress() {
  const p = loadProgress();
  const course = readCourse();

  document.querySelectorAll<HTMLAnchorElement>('.side-link[data-lesson]').forEach((a) => {
    const slug = a.dataset.lesson!;
    const ids = (a.dataset.exercises ?? '').split(',').filter(Boolean);
    const s = lessonStats(p, slug, ids);
    a.dataset.complete = String(s.complete);
    const count = a.querySelector('[data-lesson-count]');
    if (count) count.textContent = ids.length ? `${s.solved}/${s.total}` : s.complete ? 'leída' : 'leer';
    const box = document.querySelector<HTMLElement>(`[data-box="${CSS.escape(slug)}"]`);
    if (box) box.dataset.done = String(s.complete);
  });

  for (const block of course) {
    const stats = blockStats(p, block);
    const section = document.querySelector<HTMLElement>(`.side-block[data-block="${block.id}"]`);
    if (!section) continue;
    const count = stats.lessonsTotal > 0 ? section.querySelector('[data-block-count]') : null;
    if (count) count.textContent = `${stats.lessonsComplete}/${stats.lessonsTotal}`;
    section.dataset.complete = String(stats.lessonsTotal > 0 && stats.lessonsComplete === stats.lessonsTotal);
    const exam = section.querySelector<HTMLElement>('.side-link[data-exam]');
    if (exam) {
      exam.dataset.complete = String(stats.examPassed);
      const state = exam.querySelector('[data-exam-state]');
      const result = p.exams[block.id];
      if (state && result) state.textContent = result.passed ? 'aprobado' : `${result.score}/${result.total}`;
    }
  }

  const total = courseStats(p, course);
  const summary = document.querySelector('[data-course-summary]');
  const bar = document.querySelector<HTMLElement>('[data-course-bar]');
  if (summary) {
    summary.textContent = `${total.exercisesSolved}/${total.exercisesTotal} retos, ${total.examsPassed}/${total.examsTotal} exámenes`;
  }
  if (bar) {
    const pct = certificatePercent(total, readPublished());
    bar.style.width = `${pct}%`;
    const pctEl = document.querySelector('[data-course-percent]');
    if (pctEl) pctEl.textContent = `${pct} %`;
  }
}

renderProgress();
onProgressChange(renderProgress);

if (!storageAvailable()) {
  document.querySelector<HTMLElement>('[data-storage-warning]')?.removeAttribute('hidden');
}

startSync();
initSearch();
