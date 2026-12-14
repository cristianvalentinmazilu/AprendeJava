// Forma del progreso, validación y unión. Sin navegador ni almacenamiento:
// lo usan la web, las pruebas y el servidor del código personal (servidor/).

export interface ExamResult {
  score: number;
  total: number;
  passed: boolean;
  at: number;
}

export interface Progress {
  v: 1;
  /** «leccion/ejercicio» -> fecha en la que se resolvió. */
  exercises: Record<string, number>;
  /** Lecciones sin ejercicios marcadas como leídas. */
  read: Record<string, number>;
  /** Mejor resultado de cada examen, por id de bloque. */
  exams: Record<string, ExamResult>;
  /** «bloque/pregunta» -> fecha del último fallo. Desaparece al acertarla. */
  missed: Record<string, number>;
  /** Preguntas falladas que ya se han acertado y cuándo: evita que vuelvan a salir al unir con otro dispositivo. */
  fixed: Record<string, number>;
  /** Repasos hechos de cada reto: cuántos y cuándo fue el último. */
  reviews: Record<string, { n: number; at: number }>;
  /** Fecha del último «Empezar de cero» en todos los dispositivos: lo anterior no cuenta. 0 = nunca. */
  reset: number;
}

export const emptyProgress = (): Progress => ({
  v: 1,
  exercises: {},
  read: {},
  exams: {},
  missed: {},
  fixed: {},
  reviews: {},
  reset: 0,
});

export const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

const KEY = /^[\w-]{1,80}(?:\/[\w-]{1,80})?$/;
// Último instante que admite Date: descarta números absurdos.
const isTime = (v: unknown): v is number => typeof v === 'number' && v > 0 && v <= 8.64e15;
const isCount = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 1000;

function pick<T>(source: unknown, read: (v: unknown) => T | null): Record<string, T> {
  const out: Record<string, T> = {};
  if (!isObject(source)) return out;
  for (const [k, v] of Object.entries(source)) {
    const value = KEY.test(k) && k !== '__proto__' ? read(v) : null;
    if (value !== null) out[k] = value;
  }
  return out;
}

const time = (v: unknown) => (isTime(v) ? v : null);
const exam = (v: unknown): ExamResult | null =>
  isObject(v) && isTime(v.at) && isCount(v.score) && isCount(v.total) && v.total > 0 && typeof v.passed === 'boolean'
    ? { score: v.score, total: v.total, passed: v.passed, at: v.at }
    : null;
const review = (v: unknown) => (isObject(v) && isTime(v.at) && isCount(v.n) ? { n: v.n, at: v.at } : null);

/** Se queda solo con los datos válidos. Lo que falta o está mal se ignora. */
export function cleanProgress(raw: unknown): Progress {
  const p = isObject(raw) ? raw : {};
  return {
    v: 1,
    exercises: pick(p.exercises, time),
    read: pick(p.read, time),
    exams: pick(p.exams, exam),
    missed: pick(p.missed, time),
    fixed: pick(p.fixed, time),
    reviews: pick(p.reviews, review),
    reset: isTime(p.reset) ? p.reset : 0,
  };
}

function join<T>(a: Record<string, T>, b: Record<string, T>, choose: (x: T, y: T) => T): Record<string, T> {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = k in out ? choose(out[k], v) : v;
  return out;
}

function bestExam(x: ExamResult, y: ExamResult): ExamResult {
  const diff = x.score / x.total - y.score / y.total;
  const best = diff > 0 || (diff === 0 && x.at <= y.at) ? x : y;
  return { ...best, passed: x.passed || y.passed };
}

/**
 * Une dos progresos sin perder nada: retos de ambos, la mejor nota de cada examen y el repaso más avanzado.
 * Da igual el orden, y repetir la unión no cambia nada: así todos los dispositivos acaban con lo mismo.
 */
export function mergeProgress(a: Progress, b: Progress): Progress {
  const reset = Math.max(a.reset, b.reset);
  const fresh = (r: Record<string, number>) => Object.fromEntries(Object.entries(r).filter(([, at]) => at > reset));
  const freshAt = <T extends { at: number }>(r: Record<string, T>) =>
    Object.fromEntries(Object.entries(r).filter(([, v]) => v.at > reset)) as Record<string, T>;

  // Entre fallar y acertar una pregunta, vale lo último que pasó.
  const lastMiss = join(fresh(a.missed), fresh(b.missed), Math.max);
  const lastFix = join(fresh(a.fixed), fresh(b.fixed), Math.max);
  return {
    v: 1,
    exercises: join(fresh(a.exercises), fresh(b.exercises), Math.min),
    read: join(fresh(a.read), fresh(b.read), Math.min),
    exams: join(freshAt(a.exams), freshAt(b.exams), bestExam),
    missed: Object.fromEntries(Object.entries(lastMiss).filter(([k, at]) => at > (lastFix[k] ?? 0))),
    fixed: Object.fromEntries(Object.entries(lastFix).filter(([k, at]) => at >= (lastMiss[k] ?? 0))),
    reviews: join(freshAt(a.reviews), freshAt(b.reviews), (x, y) => (x.n !== y.n ? (x.n > y.n ? x : y) : x.at >= y.at ? x : y)),
    reset,
  };
}

/**
 * Prepara un progreso para sumarlo aunque sea anterior a un «Empezar de cero»: es lo que se quiere
 * al importar una copia o al conectar un dispositivo, donde el alumno pide expresamente recuperarlo.
 */
export function reviveProgress(p: Progress, reset: number): Progress {
  const at = (t: number) => Math.max(t, reset + 1);
  const all = <T>(r: Record<string, T>, f: (v: T) => T) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, f(v)]));
  return {
    ...p,
    exercises: all(p.exercises, at),
    read: all(p.read, at),
    exams: all(p.exams, (e) => ({ ...e, at: at(e.at) })),
    missed: all(p.missed, at),
    fixed: all(p.fixed, at),
    reviews: all(p.reviews, (r) => ({ ...r, at: at(r.at) })),
    reset: 0,
  };
}

/** ¿Tienen lo mismo? No importa el orden de las claves. */
export function sameProgress(a: Progress, b: Progress): boolean {
  const flat = (p: Progress) =>
    JSON.stringify(
      Object.entries(p)
        .sort(([x], [y]) => (x < y ? -1 : 1))
        .map(([k, v]) => [k, isObject(v) ? Object.entries(v).sort(([x], [y]) => (x < y ? -1 : 1)).map(([i, e]) => [i, isObject(e) ? Object.entries(e).sort(([x], [y]) => (x < y ? -1 : 1)) : e]) : v]),
    );
  return flat(a) === flat(b);
}
