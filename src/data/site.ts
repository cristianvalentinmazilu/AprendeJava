// Datos generales de la web. Cambia aquí el nombre, el repositorio o los créditos.

export interface Credit {
  name: string;
  instagram: string;
}

/** Enlace para abrir una incidencia en GitHub con título y texto ya rellenos. */
export function issueUrl(title: string, body: string): string {
  const p = new URLSearchParams({ title, body });
  return `${SITE.repoUrl}/issues/new?${p.toString()}`;
}

export const SITE = {
  name: 'Aprende Java',
  title: 'Aprende Java gratis, desde cero y en castellano',
  description:
    'Curso gratuito de Java en castellano: lecciones cortas con ejemplos que ejecutas en el navegador, ejercicios corregidos al momento y un examen al final de cada bloque.',
  // URL del repositorio para el enlace «Informar de un problema». Déjalo vacío para ocultarlo.
  repoUrl: 'https://github.com/cristianvalentinmazilu/aprende-java',
  // Créditos del pie: «Web hecha por …». Añade aquí a quien haya participado.
  credits: [
    { name: 'Cristian Mazilu', instagram: 'https://www.instagram.com/_criis_.08/' },
  ] satisfies Credit[],
};
