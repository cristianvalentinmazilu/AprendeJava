// Utilidades de servidor (solo se ejecutan al construir la web).
import { getCollection, type CollectionEntry } from 'astro:content';
import { BLOCKS, type BlockInfo } from '../data/blocks';

export type LessonEntry = CollectionEntry<'lessons'>;

export interface LessonSummary {
  id: string;
  slug: string;
  block: string;
  title: string;
  description: string;
  minutes: number;
  ready: boolean;
  exerciseIds: string[];
  /** Posición global en el curso (1, 2, 3…). */
  index: number;
  /** Posición dentro de su bloque (1, 2, 3…). */
  indexInBlock: number;
}

export interface BlockWithLessons extends BlockInfo {
  lessons: LessonSummary[];
  examReady: boolean;
  examQuestions: number;
}

/** Une la base de la web con una ruta interna. Siempre termina en «/» salvo ficheros. */
export function url(path = '/'): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  let clean = path.startsWith('/') ? path : `/${path}`;
  const [pathname, hash = ''] = clean.split('#');
  clean = pathname;
  if (!clean.endsWith('/') && !/\.[a-z0-9]+$/i.test(clean)) clean += '/';
  return `${base}${clean}${hash ? `#${hash}` : ''}`;
}

export const lessonSlug = (id: string) => id.split('/').pop()!;
export const lessonBlock = (id: string) => id.split('/')[0];
export const lessonUrl = (id: string) => url(`/${lessonSlug(id)}/`);
export const examUrl = (blockId: string) => url(`/examen/${blockId}/`);

let cache: { blocks: BlockWithLessons[]; lessons: LessonSummary[] } | undefined;

export async function getCourse() {
  if (cache) return cache;
  const entries = await getCollection('lessons');
  const exams = await getCollection('exams');
  const lessons: LessonSummary[] = [];

  const blocks = BLOCKS.map((block) => {
    const own = entries
      .filter((e) => lessonBlock(e.id) === block.id)
      .sort((a, b) => a.data.order - b.data.order)
      .map((e, i) => {
        const summary: LessonSummary = {
          id: e.id,
          slug: lessonSlug(e.id),
          block: block.id,
          title: e.data.title,
          description: e.data.description,
          minutes: e.data.minutes,
          ready: e.data.status === 'lista',
          exerciseIds: e.data.exercises.map((x) => x.id),
          index: lessons.length + 1,
          indexInBlock: i + 1,
        };
        lessons.push(summary);
        return summary;
      });
    const exam = exams.find((x) => x.data.block === block.id);
    return {
      ...block,
      lessons: own,
      examReady: exam?.data.status === 'lista' && exam.data.questions.length > 0,
      examQuestions: Math.min(10, exam?.data.questions.length ?? 0),
    };
  });

  // Comprobación de seguridad: los slugs deben ser únicos porque forman la URL.
  const seen = new Set<string>();
  for (const l of lessons) {
    if (seen.has(l.slug)) throw new Error(`Slug de lección repetido: ${l.slug}`);
    seen.add(l.slug);
  }

  cache = { blocks, lessons };
  return cache;
}

export interface SequenceItem {
  kind: 'leccion' | 'examen';
  key: string;
  title: string;
  href: string;
}

/** Orden de lectura completo: lecciones de cada bloque seguidas de su examen. */
export async function getSequence(): Promise<SequenceItem[]> {
  const { blocks } = await getCourse();
  return blocks.flatMap((b) => [
    ...b.lessons.map((l) => ({ kind: 'leccion' as const, key: l.slug, title: l.title, href: lessonUrl(l.id) })),
    { kind: 'examen' as const, key: `examen-${b.id}`, title: `Examen: ${b.title}`, href: examUrl(b.id) },
  ]);
}

export async function neighbours(key: string) {
  const seq = await getSequence();
  const i = seq.findIndex((s) => s.key === key);
  return { prev: i > 0 ? seq[i - 1] : undefined, next: i >= 0 && i < seq.length - 1 ? seq[i + 1] : undefined };
}

/** Datos mínimos del curso que necesita el JavaScript del navegador (barra lateral, progreso, logros). */
export async function getClientCourse() {
  const { blocks } = await getCourse();
  return blocks.map((b) => ({
    id: b.id,
    title: b.title,
    examReady: b.examReady,
    achievement: b.achievement,
    lessons: b.lessons.filter((l) => l.ready).map((l) => ({ slug: l.slug, title: l.title, exercises: l.exerciseIds })),
  }));
}

export type ClientCourse = Awaited<ReturnType<typeof getClientCourse>>;
