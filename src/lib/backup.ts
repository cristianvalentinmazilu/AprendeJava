// Copia de seguridad del progreso en un archivo JSON, para cambiar de navegador u ordenador.
import { CERT_KEY, CODE_PREFIX, loadProgress, replaceProgress, type ExamResult, type Progress } from './progress.ts';

export interface Backup {
  app: 'aprende-java';
  version: 1;
  date: string;
  progress: Progress;
  code: Record<string, string>;
  certificate: string | null;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const KEY = /^[\w-]+(?:\/[\w-]+)?$/;
const isTime = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;

function pick<T>(source: unknown, valid: (v: unknown) => v is T): Record<string, T> {
  const out: Record<string, T> = {};
  if (isObject(source)) for (const [k, v] of Object.entries(source)) if (KEY.test(k) && k !== '__proto__' && valid(v)) out[k] = v;
  return out;
}

const isExam = (v: unknown): v is ExamResult =>
  isObject(v) && isTime(v.at) && typeof v.score === 'number' && typeof v.total === 'number' && v.total > 0 && typeof v.passed === 'boolean';
const isReview = (v: unknown): v is { n: number; at: number } => isObject(v) && isTime(v.at) && Number.isInteger(v.n);

/** Lee el archivo y se queda solo con datos válidos. Lanza un error con un mensaje para el alumno si no es una copia. */
export function parseBackup(text: string): Backup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('Ese archivo no es una copia de Aprende Java o está dañado.');
  }
  if (!isObject(raw) || raw.app !== 'aprende-java' || !isObject(raw.progress)) {
    throw new Error('Ese archivo no es una copia de Aprende Java.');
  }
  if (raw.version !== 1) throw new Error('Esa copia es de una versión más nueva de la web. Recarga la página y prueba otra vez.');
  const p = raw.progress;
  const code: Record<string, string> = {};
  if (isObject(raw.code)) {
    for (const [k, v] of Object.entries(raw.code)) if (typeof v === 'string' && v.length < 100_000 && /^[\w:/-]+$/.test(k)) code[k] = v;
  }
  return {
    app: 'aprende-java',
    version: 1,
    date: String(raw.date ?? ''),
    progress: {
      v: 1,
      exercises: pick(p.exercises, isTime),
      read: pick(p.read, isTime),
      exams: pick(p.exams, isExam),
      missed: pick(p.missed, isTime),
      reviews: pick(p.reviews, isReview),
    },
    code,
    certificate: typeof raw.certificate === 'string' ? raw.certificate : null,
  };
}

/** Une dos progresos sin perder nada: retos de ambos, la mejor nota de cada examen y el repaso más avanzado. */
export function mergeProgress(a: Progress, b: Progress): Progress {
  const exams = { ...a.exams };
  for (const [k, e] of Object.entries(b.exams)) {
    const mine = exams[k];
    const best = !mine || e.score / e.total > mine.score / mine.total ? e : mine;
    exams[k] = { ...best, passed: Boolean(mine?.passed) || e.passed };
  }
  const reviews = { ...a.reviews };
  for (const [k, r] of Object.entries(b.reviews)) if (!reviews[k] || r.n > reviews[k].n) reviews[k] = r;
  return {
    v: 1,
    exercises: { ...b.exercises, ...a.exercises },
    read: { ...b.read, ...a.read },
    exams,
    missed: { ...b.missed, ...a.missed },
    reviews,
  };
}

export function createBackup(): Backup {
  const code: Record<string, string> = {};
  let certificate: string | null = null;
  try {
    certificate = localStorage.getItem(CERT_KEY);
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(CODE_PREFIX)) code[k.slice(CODE_PREFIX.length)] = localStorage.getItem(k) ?? '';
    }
  } catch {
    /* sin almacenamiento: la copia lleva lo que hay en memoria */
  }
  return { app: 'aprende-java', version: 1, date: new Date().toISOString(), progress: loadProgress(), code, certificate };
}

/** Combina la copia con lo que hay. El código y el certificado que ya tengas aquí no se tocan. */
export function restoreBackup(b: Backup) {
  try {
    for (const [k, v] of Object.entries(b.code)) if (localStorage.getItem(CODE_PREFIX + k) === null) localStorage.setItem(CODE_PREFIX + k, v);
    if (b.certificate && localStorage.getItem(CERT_KEY) === null) localStorage.setItem(CERT_KEY, b.certificate);
  } catch {
    /* sin almacenamiento */
  }
  replaceProgress(mergeProgress(loadProgress(), b.progress));
}
