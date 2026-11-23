// Índice del buscador, generado al construir la web.
import type { APIRoute } from 'astro';
import { getCollection, render } from 'astro:content';
import { blockById } from '../data/blocks';
import { examUrl, getCourse, lessonBlock, lessonUrl, url } from '../lib/course';

function plainText(mdx: string): string {
  return mdx
    .replace(/^import .*$/gm, '')
    .replace(/```[^\n]*\n/g, '')
    .replace(/```/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\{[^}]*\}/g, ' ')
    .replace(/[#*_>`|-]+/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

export const GET: APIRoute = async () => {
  const entries: { kind: string; title: string; url: string; text: string }[] = [];
  const lessons = await getCollection('lessons');
  const { blocks } = await getCourse();

  for (const lesson of lessons) {
    const block = blockById(lessonBlock(lesson.id));
    const href = lessonUrl(lesson.id);
    const text = plainText(lesson.body ?? '');
    const ready = lesson.data.status === 'lista';
    entries.push({
      kind: `Lección del bloque ${block?.title ?? ''}${ready ? '' : ' (en preparación)'}`,
      title: lesson.data.title,
      url: href,
      text: `${lesson.data.description} ${text}`.slice(0, 4000),
    });
    if (!ready) continue;
    const { headings } = await render(lesson);
    for (const h of headings.filter((h) => h.depth === 2)) {
      entries.push({ kind: `Sección de «${lesson.data.title}»`, title: h.text, url: `${href}#${h.slug}`, text: lesson.data.description });
    }
  }

  for (const block of blocks.filter((b) => b.examReady)) {
    entries.push({
      kind: 'Examen',
      title: `Examen: ${block.title}`,
      url: examUrl(block.id),
      text: block.summary,
    });
  }

  const glossary = await getCollection('glossary');
  for (const term of glossary) {
    entries.push({
      kind: 'Glosario',
      title: term.data.term,
      url: url(`/glosario/#${term.id}`),
      text: `${term.data.definition} ${term.data.aka.join(' ')}`,
    });
  }

  entries.push(
    { kind: 'Herramienta', title: 'Playground de Java', url: url('/playground/'), text: 'Escribe y ejecuta código Java libremente en el navegador.' },
    { kind: 'Herramienta', title: 'Tu progreso y logros', url: url('/progreso/'), text: 'Ejercicios resueltos, exámenes aprobados, logros y borrar el progreso.' },
  );

  return new Response(JSON.stringify(entries), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
};
