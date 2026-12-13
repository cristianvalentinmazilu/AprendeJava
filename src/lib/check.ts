// Comprobación de retos: la usan la web (src/scripts/exercises.ts) y scripts/check-java.ts.
import { maskJava } from './runner/prepare.ts';

export type Requirement = string | { pattern: string; message: string; regex?: boolean };

/** Normaliza la salida para comparar: sin \r, sin espacios al final de línea ni líneas vacías al final. */
export const normalizeOutput = (s: string) =>
  s
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => l.replace(/\s+$/, ''))
    .join('\n')
    .replace(/\n+$/, '');

/** Busca en el código sin comentarios ni textos, para que no cuente `// for`. */
export function requirementMet(code: string, r: Requirement): boolean {
  const masked = maskJava(code);
  if (typeof r !== 'string') return r.regex ? new RegExp(r.pattern).test(masked) : masked.includes(r.pattern);
  // Palabras completas para identificadores (`for` no cuenta dentro de `format`); literal para operadores.
  const before = /^\w/.test(r) ? '(^|[^\\w])' : '';
  const after = /\w$/.test(r) ? '(?![\\w])' : '';
  const literal = r.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  return new RegExp(`${before}${literal}${after}`).test(masked);
}
