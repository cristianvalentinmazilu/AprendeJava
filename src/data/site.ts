// Datos generales de la web. Cambia aquí el nombre, el repositorio o los créditos.

export interface Credit {
  name: string;
  instagram: string;
}

export const SITE = {
  name: 'Aprende Java',
  title: 'Aprende Java gratis, desde cero y en castellano',
  description:
    'Curso gratuito de Java en castellano: lecciones cortas con ejemplos que ejecutas en el navegador, ejercicios corregidos al momento y un examen al final de cada bloque.',
  // URL del repositorio para el enlace «Informar de un problema». Déjalo vacío para ocultarlo.
  repoUrl: '',
  // Créditos del pie: «Web hecha por …». Añade aquí a quien haya participado.
  credits: [
    { name: 'Cristian Mazilu', instagram: 'https://www.instagram.com/_criis_.08/' },
  ] satisfies Credit[],
};
