// Progreso del alumno guardado en localStorage (solo en el navegador).
// Todas las operaciones van con try/catch: si el navegador bloquea el
// almacenamiento (modo privado, cookies desactivadas…), la web sigue
// funcionando y el progreso se guarda solo en memoria mientras dure la visita.

import type { ClientCourse } from './course';
import { emptyProgress as empty, type Progress } from './progress-data.ts';

export type { ExamResult, Progress } from './progress-data.ts';

export const STORAGE_KEY = 'aprende-java:progreso:v1';
export const CODE_PREFIX = 'aprende-java:codigo:';
export const CERT_KEY = 'aprende-java:certificado';
export const CHANGE_EVENT = 'aprende-java:progreso';

/** De dónde viene un cambio: el alumno, otra pestaña o el servidor del código personal. */
export type ChangeSource = 'local' | 'tab' | 'sync';

const notify = (source: ChangeSource) => window.dispatchEvent(new CustomEvent<ChangeSource>(CHANGE_EVENT, { detail: source }));

let memory: Progress | null = null;
let storageOk: boolean | null = null;

export function storageAvailable(): boolean {
  if (storageOk !== null) return storageOk;
  try {
    const probe = '__aprende-java__';
    localStorage.setItem(probe, '1');
    localStorage.removeItem(probe);
    storageOk = true;
  } catch {
    storageOk = false;
  }
  return storageOk;
}

export function loadProgress(): Progress {
  if (memory) return memory;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.v === 1) {
        memory = { ...empty(), ...parsed };
        return memory!;
      }
    }
  } catch {
    /* almacenamiento no disponible o JSON dañado: empezamos de cero */
  }
  memory = empty();
  return memory;
}

function persist(p: Progress, source: ChangeSource = 'local') {
  memory = p;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    /* sin almacenamiento: se queda en memoria */
  }
  notify(source);
}

// Si el progreso cambia en otra pestaña, recargamos la copia en memoria.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) {
      memory = null;
      notify('tab');
    }
  });
}

/** Ahora, pero nunca antes del último «Empezar de cero» (por si el reloj va atrasado respecto a otro dispositivo). */
const now = (p: Progress) => Math.max(Date.now(), p.reset + 1);

export const exerciseKey = (lesson: string, exercise: string) => `${lesson}/${exercise}`;

export function isExerciseSolved(lesson: string, exercise: string): boolean {
  return Boolean(loadProgress().exercises[exerciseKey(lesson, exercise)]);
}

export function markExerciseSolved(lesson: string, exercise: string) {
  const p = loadProgress();
  const key = exerciseKey(lesson, exercise);
  if (p.exercises[key]) return;
  persist({ ...p, exercises: { ...p.exercises, [key]: now(p) } });
}

// ---------- Repaso espaciado ----------

/** Días que se esperan antes del primer, segundo y tercer repaso. */
export const REVIEW_DAYS = [3, 7, 21];
const DAY = 86_400_000;

export function nextReview(p: Progress, key: string): number | null {
  const solved = p.exercises[key];
  if (!solved) return null;
  const { n, at } = p.reviews[key] ?? { n: 0, at: solved };
  return n < REVIEW_DAYS.length ? at + REVIEW_DAYS[n] * DAY : null;
}

/** Retos que toca repasar, primero los más atrasados. */
export function dueReviews(p: Progress, now = Date.now()): string[] {
  return Object.keys(p.exercises)
    .map((key) => ({ key, at: nextReview(p, key) }))
    .filter((r): r is { key: string; at: number } => r.at !== null && r.at <= now)
    .sort((a, b) => a.at - b.at)
    .map((r) => r.key);
}

export function markReviewed(key: string) {
  const p = loadProgress();
  const due = nextReview(p, key);
  if (due === null || due > Date.now()) return;
  persist({ ...p, reviews: { ...p.reviews, [key]: { n: (p.reviews[key]?.n ?? 0) + 1, at: now(p) } } });
}

/** Sustituye todo el progreso (al importar una copia o al recibirlo del servidor). */
export function replaceProgress(p: Progress, source: ChangeSource = 'local') {
  persist(p, source);
}

export function isLessonRead(lesson: string): boolean {
  return Boolean(loadProgress().read[lesson]);
}

export function markLessonRead(lesson: string) {
  const p = loadProgress();
  if (p.read[lesson]) return;
  persist({ ...p, read: { ...p.read, [lesson]: now(p) } });
}

export function recordExam(block: string, score: number, total: number, passed: boolean): { firstPass: boolean } {
  const p = loadProgress();
  const prev = p.exams[block];
  const firstPass = passed && !prev?.passed;
  // Guardamos el mejor intento y no se pierde un aprobado anterior.
  const best = !prev || score / total > prev.score / prev.total ? { score, total, passed, at: now(p) } : prev;
  persist({ ...p, exams: { ...p.exams, [block]: { ...best, passed: best.passed || Boolean(prev?.passed) } } });
  return { firstPass };
}

export function recordAnswers(block: string, results: Record<string, boolean>) {
  const p = loadProgress();
  const missed = { ...p.missed };
  const fixed = { ...p.fixed };
  for (const [id, ok] of Object.entries(results)) {
    const key = `${block}/${id}`;
    if (!ok) {
      missed[key] = now(p);
      delete fixed[key];
    } else if (key in missed) {
      fixed[key] = now(p);
      delete missed[key];
    }
  }
  persist({ ...p, missed, fixed });
}

/** `everywhere`: con código personal, deja la marca para que los demás dispositivos también empiecen de cero. */
export function resetProgress(everywhere = false) {
  const reset = everywhere ? now(loadProgress()) : 0;
  try {
    const remove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (k === STORAGE_KEY || k === CERT_KEY || k.startsWith(CODE_PREFIX))) remove.push(k);
    }
    remove.forEach((k) => localStorage.removeItem(k));
  } catch {
    /* nada que borrar */
  }
  persist({ ...empty(), reset });
}

// ---------- Código guardado de los ejercicios ----------

export function loadCode(key: string): string | null {
  try {
    return localStorage.getItem(CODE_PREFIX + key);
  } catch {
    return null;
  }
}

export function saveCode(key: string, code: string) {
  try {
    localStorage.setItem(CODE_PREFIX + key, code);
  } catch {
    /* sin almacenamiento */
  }
}

export function clearCode(key: string) {
  try {
    localStorage.removeItem(CODE_PREFIX + key);
  } catch {
    /* sin almacenamiento */
  }
}

// ---------- Estadísticas a partir del temario ----------

export function readCourse(): ClientCourse {
  const el = document.getElementById('datos-curso');
  try {
    return el ? JSON.parse(el.textContent || '[]') : [];
  } catch {
    return [];
  }
}

export interface LessonStats {
  solved: number;
  total: number;
  complete: boolean;
}

export function lessonStats(p: Progress, slug: string, exercises: string[]): LessonStats {
  if (exercises.length === 0) {
    const read = Boolean(p.read[slug]);
    return { solved: read ? 1 : 0, total: 1, complete: read };
  }
  const solved = exercises.filter((id) => p.exercises[exerciseKey(slug, id)]).length;
  return { solved, total: exercises.length, complete: solved === exercises.length };
}

export function blockStats(p: Progress, block: ClientCourse[number]) {
  const lessons = block.lessons.map((l) => lessonStats(p, l.slug, l.exercises));
  const exercisesTotal = block.lessons.reduce((n, l) => n + l.exercises.length, 0);
  const exercisesSolved = block.lessons.reduce(
    (n, l) => n + l.exercises.filter((id) => p.exercises[exerciseKey(l.slug, id)]).length,
    0,
  );
  return {
    lessonsComplete: lessons.filter((l) => l.complete).length,
    lessonsTotal: lessons.length,
    exercisesSolved,
    exercisesTotal,
    examPassed: Boolean(p.exams[block.id]?.passed),
  };
}

export function courseStats(p: Progress, course: ClientCourse) {
  const blocks = course.map((b) => blockStats(p, b));
  return {
    exercisesSolved: blocks.reduce((n, b) => n + b.exercisesSolved, 0),
    exercisesTotal: blocks.reduce((n, b) => n + b.exercisesTotal, 0),
    lessonsComplete: blocks.reduce((n, b) => n + b.lessonsComplete, 0),
    lessonsTotal: blocks.reduce((n, b) => n + b.lessonsTotal, 0),
    examsPassed: course.filter((b, i) => b.examReady && blocks[i].examPassed).length,
    examsTotal: course.filter((b) => b.examReady).length,
  };
}

/**
 * Porcentaje hacia el certificado. `published` es la parte del curso ya publicada (0-1):
 * sin ella, con medio curso escrito se llegaría al 100 %.
 */
export function certificatePercent(s: ReturnType<typeof courseStats>, published: number): number {
  const all = s.exercisesTotal + s.examsTotal;
  return all ? Math.floor(((s.exercisesSolved + s.examsPassed) / all) * published * 100) : 0;
}

export function readPublished(): number {
  return Number(document.getElementById('datos-curso')?.dataset.published ?? 1);
}

export function onProgressChange(cb: (source: ChangeSource) => void) {
  window.addEventListener(CHANGE_EVENT, (e) => cb((e as CustomEvent<ChangeSource>).detail));
}
