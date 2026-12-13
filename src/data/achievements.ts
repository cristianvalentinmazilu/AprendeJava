// Logros. Se calculan en el navegador a partir del progreso guardado.
import type { ClientCourse } from '../lib/course';
import { blockStats, courseStats, type Progress } from '../lib/progress';

// Los logros de examen usan números romanos para no confundirse con los de retos.
export const ROMAN = ['I', 'II', 'III', 'IV', 'V'];

export interface Achievement {
  id: string;
  label: string;
  title: string;
  text: string;
  unlocked: (p: Progress, course: ClientCourse) => boolean;
}

export interface ProjectRef {
  slug: string;
  title: string;
  ids: string[];
}

export function achievementsFor(course: ClientCourse, projects: ProjectRef[] = []): Achievement[] {
  const list: Achievement[] = [
    {
      id: 'primer-reto',
      label: '1',
      title: 'Primer sorbo',
      text: 'Resuelve tu primer reto.',
      unlocked: (p, c) => courseStats(p, c).exercisesSolved >= 1,
    },
    {
      id: 'diez-retos',
      label: '10',
      title: 'Diez retos',
      text: 'Resuelve diez retos.',
      unlocked: (p, c) => courseStats(p, c).exercisesSolved >= 10,
    },
  ];
  course.forEach((b, i) => {
    const total = b.lessons.reduce((n, l) => n + l.exercises.length, 0);
    if (total > 0) {
      list.push({
        id: `retos-${b.id}`,
        label: `${total}`,
        title: `Retos ${b.title}`,
        text: `Resuelve todos los retos del bloque ${b.title} (${total}).`,
        unlocked: (p) => {
          const s = blockStats(p, b);
          return s.exercisesTotal > 0 && s.exercisesSolved === s.exercisesTotal;
        },
      });
    }
    list.push({
      id: `examen-${b.id}`,
      label: ROMAN[i] ?? `${i + 1}`,
      title: b.achievement.title,
      text: b.examReady ? `Aprueba el examen del bloque ${b.title}.` : `Aprueba el examen del bloque ${b.title} (en preparación).`,
      unlocked: (p) => Boolean(p.exams[b.id]?.passed),
    });
  });
  projects.forEach((x, i) => {
    list.push({
      id: `proyecto-${x.slug}`,
      label: `P${i + 1}`,
      title: x.title,
      text: 'Termina todos los pasos del proyecto.',
      unlocked: (p) => x.ids.every((id) => p.exercises[`${x.slug}/${id}`]),
    });
  });
  return list;
}
