// Índice del buscador, generado al construir la web.
import type { APIRoute } from 'astro';
import { getCollection, render } from 'astro:content';
import { getProjects } from '../lib/projects';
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
    // Cada sección (##) con su propio texto, para encontrar el punto exacto de la lección.
    const { headings } = await render(lesson);
    const h2 = headings.filter((h) => h.depth === 2);
    const parts = (lesson.body ?? '').split(/^## .*$/m).slice(1);
    h2.forEach((h, i) => {
      if (h.text.toLowerCase() === lesson.data.title.toLowerCase()) return;
      entries.push({
        kind: `Sección de «${lesson.data.title}»`,
        title: h.text,
        url: `${href}#${h.slug}`,
        text: plainText(parts[i] ?? lesson.data.description).slice(0, 1500),
      });
    });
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
      text: plainText(`${term.data.definition} ${term.data.aka.join(' ')}`),
    });
  }

  entries.push(
    { kind: 'Herramienta', title: 'Playground de Java', url: url('/playground/'), text: 'Escribe y ejecuta código Java libremente en el navegador.' },
    ...(await getProjects()).map((x) => ({ kind: 'Proyecto guiado', title: x.title, url: url(`/proyectos/${x.slug}/`), text: x.description })),
    { kind: 'Herramienta', title: 'Repaso', url: url('/repaso/'), text: 'Repite los retos de hace días y las preguntas de examen que fallaste.' },
    { kind: 'Herramienta', title: 'Certificado', url: url('/certificado/'), text: 'Consigue un certificado con tu nombre en PDF, compártelo y añádelo a LinkedIn.' },
    { kind: 'Herramienta', title: 'Tu progreso y logros', url: url('/progreso/'), text: 'Ejercicios resueltos, exámenes aprobados, logros y borrar el progreso.' },
  );

  return new Response(JSON.stringify(entries), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
};
