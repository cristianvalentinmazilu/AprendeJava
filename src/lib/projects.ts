// Proyectos guiados: cada paso usa el mismo formato que los retos de las lecciones.
import { getCollection } from 'astro:content';
import { blockById } from '../data/blocks';

export async function getProjects() {
  const entries = await getCollection('projects');
  return entries
    .sort((a, b) => a.data.order - b.data.order)
    .map((entry) => ({
      entry,
      slug: entry.id,
      title: entry.data.title,
      description: entry.data.description,
      minutes: entry.data.minutes,
      block: blockById(entry.data.block)!,
      steps: entry.data.exercises,
    }));
}
