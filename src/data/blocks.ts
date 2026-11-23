// Bloques del curso, en orden. Las lecciones de cada bloque viven en
// src/content/lecciones/<id>/ y el examen en src/content/examenes/<id>.yaml.

export interface BlockInfo {
  id: string;
  number: number;
  title: string;
  summary: string;
  keywords: string[];
  achievement: { title: string; text: string };
}

export const BLOCKS: BlockInfo[] = [
  {
    id: 'basico',
    number: 1,
    title: 'Básico',
    summary: 'Tu primer programa, variables, operadores, decisiones, bucles y arrays.',
    keywords: ['int', 'String', 'if', 'for', 'while', 'array'],
    achievement: {
      title: 'Primer café',
      text: 'Has aprobado el examen del bloque Básico. Ya escribes programas que deciden y repiten.',
    },
  },
  {
    id: 'intermedio',
    number: 2,
    title: 'Intermedio',
    summary: 'Organiza tu código en métodos y clases: objetos, herencia, interfaces y encapsulación.',
    keywords: ['método', 'class', 'new', 'extends', 'interface', 'private'],
    achievement: {
      title: 'Doble espresso',
      text: 'Has aprobado el examen del bloque Intermedio. Ya piensas en objetos.',
    },
  },
  {
    id: 'avanzado',
    number: 3,
    title: 'Avanzado',
    summary: 'Colecciones, excepciones, genéricos, lambdas, streams y ficheros.',
    keywords: ['ArrayList', 'HashMap', 'try', '<T>', '->', 'stream'],
    achievement: {
      title: 'Cafetera completa',
      text: 'Has aprobado el examen del bloque Avanzado. Dominas el Java del día a día.',
    },
  },
];

export const blockById = (id: string) => BLOCKS.find((b) => b.id === id);
