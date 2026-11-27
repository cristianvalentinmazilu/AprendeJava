// MDX quita 2 espacios (la sangría del atributo) a las líneas sangradas de un template literal
// escrito en un componente, así que `    x` llega como `  x`. Los devolvemos aquí.
export function fixMdxIndent(code: string): string {
  return code
    .trim()
    .split('\n')
    .map((line) => (/^ +\S/.test(line) ? `  ${line}` : line))
    .join('\n');
}
