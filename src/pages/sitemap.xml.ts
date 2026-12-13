import type { APIRoute } from 'astro';
import { examUrl, getCourse, lessonUrl, url } from '../lib/course';
import { getProjects } from '../lib/projects';

export const GET: APIRoute = async ({ site }) => {
  const { blocks, lessons } = await getCourse();
  const paths = [
    ...['/', '/glosario/', '/playground/', '/repaso/', '/proyectos/', '/certificado/', '/progreso/'].map((p) => url(p)),
    ...lessons.filter((l) => l.ready).map((l) => lessonUrl(l.id)),
    ...(await getProjects()).map((x) => url(`/proyectos/${x.slug}/`)),
    ...blocks.filter((b) => b.examReady).map((b) => examUrl(b.id)),
  ];
  const body = paths.map((p) => `  <url><loc>${new URL(p, site).href}</loc></url>`).join('\n');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
};
