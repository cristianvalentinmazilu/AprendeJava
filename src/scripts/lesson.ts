// Página de lección: estado «Completada», marcar como leída e índice con la sección activa.

import { lessonStats, loadProgress, markLessonRead, onProgressChange } from '../lib/progress';

const article = document.querySelector<HTMLElement>('[data-lesson-page]');

if (article) {
  const slug = article.dataset.lessonPage!;
  const ids = (article.dataset.exercises ?? '').split(',').filter(Boolean);
  const chip = document.querySelector<HTMLElement>('[data-lesson-complete]');
  const markBtn = document.querySelector<HTMLButtonElement>('[data-mark-read]');

  const refresh = () => {
    const s = lessonStats(loadProgress(), slug, ids);
    if (chip) chip.hidden = !s.complete;
    if (markBtn && s.complete) {
      markBtn.textContent = 'Leída';
      markBtn.disabled = true;
    }
  };
  markBtn?.addEventListener('click', () => markLessonRead(slug));
  refresh();
  onProgressChange(refresh);
}

// Índice lateral: resalta la sección que se está leyendo.
const tocLinks = [...document.querySelectorAll<HTMLAnchorElement>('.toc a[data-toc]')];
if (tocLinks.length) {
  const targets = tocLinks
    .map((a) => document.getElementById(a.dataset.toc!))
    .filter((el): el is HTMLElement => Boolean(el));
  const setActive = () => {
    const y = window.scrollY + window.innerHeight * 0.3;
    let current = targets[0]?.id;
    for (const t of targets) if (t.offsetTop <= y) current = t.id;
    tocLinks.forEach((a) => (a.dataset.active = String(a.dataset.toc === current)));
  };
  let ticking = false;
  window.addEventListener(
    'scroll',
    () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        setActive();
        ticking = false;
      });
    },
    { passive: true },
  );
  setActive();
}

// Barra de progreso de lectura: avanza según lo que has bajado por la lección.
const bar = document.querySelector<HTMLElement>('.read-progress span');
if (bar) {
  let pending = false;
  const update = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = max > 0 ? Math.min(1, window.scrollY / max) : 1;
    bar.style.transform = `scaleX(${ratio})`;
    pending = false;
  };
  const onScroll = () => {
    if (!pending) {
      pending = true;
      requestAnimationFrame(update);
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update();
}
