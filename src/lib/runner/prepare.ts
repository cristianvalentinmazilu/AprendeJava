// Prepara el código del alumno para compilarlo:
//  - si es un fragmento (sin `class`), lo envuelve en `public class Main { main(...) { … } }`;
//  - detecta la clase que tiene `main` para nombrar bien el fichero;
//  - si el ejercicio tiene tests, inyecta un comprobador sin mover los números de línea.

import type { PreparedProgram, TestCase, TestOutcome } from './types';

export const HARNESS_CLASS = 'AJComprobador';
const MARK = '@@AJ';

/**
 * Devuelve el código con comentarios y contenido de literales sustituidos por espacios
 * (misma longitud y mismos saltos de línea), para poder buscar llaves y palabras clave sin falsos positivos.
 */
export function maskJava(code: string): string {
  let out = '';
  let i = 0;
  const n = code.length;
  const blank = (ch: string) => (ch === '\n' ? '\n' : ' ');
  while (i < n) {
    const c = code[i];
    const d = code[i + 1];
    if (c === '/' && d === '/') {
      while (i < n && code[i] !== '\n') {
        out += ' ';
        i++;
      }
      continue;
    }
    if (c === '/' && d === '*') {
      out += '  ';
      i += 2;
      while (i < n && !(code[i] === '*' && code[i + 1] === '/')) out += blank(code[i++]);
      if (i < n) {
        out += '  ';
        i += 2;
      }
      continue;
    }
    if (code.startsWith('"""', i)) {
      out += '"""';
      i += 3;
      while (i < n && !code.startsWith('"""', i)) {
        if (code[i] === '\\' && i + 1 < n) {
          out += ' ' + blank(code[i + 1]);
          i += 2;
        } else out += blank(code[i++]);
      }
      if (i < n) {
        out += '"""';
        i += 3;
      }
      continue;
    }
    if (c === '"' || c === "'") {
      out += c;
      i++;
      while (i < n && code[i] !== c && code[i] !== '\n') {
        if (code[i] === '\\' && i + 1 < n) {
          out += '  ';
          i += 2;
        } else {
          out += ' ';
          i++;
        }
      }
      if (i < n && code[i] === c) {
        out += c;
        i++;
      }
      continue;
    }
    out += c;
    i++;
  }
  return out;
}

function matchBrace(masked: string, open: number): number {
  let depth = 0;
  for (let i = open; i < masked.length; i++) {
    if (masked[i] === '{') depth++;
    else if (masked[i] === '}') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

export interface TopLevelType {
  kind: string;
  name: string;
  start: number;
  open: number;
  close: number;
  isPublic: boolean;
  hasMain: boolean;
}

/** Tipos de primer nivel (class, interface, enum, record) declarados en el código. */
export function findTopLevelTypes(code: string): TopLevelType[] {
  const masked = maskJava(code);
  const types: TopLevelType[] = [];
  const re = /\b(class|interface|enum|record)\s+([A-Za-z_$][\w$]*)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(masked))) {
    const open = masked.indexOf('{', m.index);
    if (open === -1) break;
    const close = matchBrace(masked, open);
    // Modificadores entre el final de la declaración anterior y esta.
    const before = masked.slice(Math.max(masked.lastIndexOf(';', m.index), masked.lastIndexOf('}', m.index), 0), m.index);
    const body = close === -1 ? masked.slice(open) : masked.slice(open, close);
    types.push({
      kind: m[1],
      name: m[2],
      start: m.index,
      open,
      close,
      isPublic: /\bpublic\b/.test(before),
      hasMain: /\bstatic\b[^;{}=]*\bvoid\s+main\s*\(/.test(body),
    });
    if (close === -1) break;
    re.lastIndex = close + 1;
  }
  return types;
}

/**
 * Un fragmento es código con instrucciones sueltas (fuera de cualquier clase). Puede declarar
 * clases o records locales, que en Java 16+ son válidos dentro de main.
 */
export function isFragment(code: string): boolean {
  const types = findTopLevelTypes(code);
  if (types.length === 0) return true;
  let rest = maskJava(code);
  for (const t of [...types].reverse()) {
    if (t.close === -1) return false;
    // Quitamos la declaración completa, con sus modificadores y anotaciones delante.
    const start = Math.max(rest.lastIndexOf(';', t.start), rest.lastIndexOf('}', t.start)) + 1;
    rest = rest.slice(0, start) + rest.slice(t.close + 1);
  }
  rest = rest.replace(/^\s*(?:package|import)\s+[\w.*\s]+;/gm, '');
  return rest.replace(/@\w+(?:\([^)]*\))?/g, '').trim().length > 0;
}

const javaString = (s: string) =>
  '"' + s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\r/g, '') + '"';

function harnessSource(tests: TestCase[]): string {
  const checks = tests
    .map((t) => `    check(${javaString(t.label ?? t.call)}, () -> ${t.call}, ${t.expected});`)
    .join('\n');
  // Todo en una sola clase al final del fichero: no altera las líneas del alumno.
  return `
class ${HARNESS_CLASS} {
  static void run() {
${checks}
    System.out.println("${MARK}-FIN@@");
    System.out.flush();
    System.exit(0);
  }
  static void check(String label, java.util.concurrent.Callable<Object> call, Object expected) {
    try {
      Object got = call.call();
      if (same(got, expected)) System.out.println("${MARK}-OK@@" + label);
      else System.out.println("${MARK}-FALLO@@" + label + "@@" + show(expected) + "@@" + show(got));
    } catch (Throwable t) {
      Throwable c = (t instanceof ExceptionInInitializerError && t.getCause() != null) ? t.getCause() : t;
      System.out.println("${MARK}-EXC@@" + label + "@@" + c.getClass().getSimpleName() + (c.getMessage() != null ? ": " + c.getMessage() : ""));
    }
  }
  static boolean same(Object a, Object b) {
    if (a instanceof Number && b instanceof Number) {
      if (a instanceof Double || a instanceof Float || b instanceof Double || b instanceof Float)
        return Math.abs(((Number) a).doubleValue() - ((Number) b).doubleValue()) < 1e-6;
      return ((Number) a).longValue() == ((Number) b).longValue();
    }
    return java.util.Arrays.deepEquals(new Object[] { a }, new Object[] { b });
  }
  static String show(Object o) {
    if (o == null) return "null";
    if (o instanceof String) return "\\"" + o + "\\"";
    if (o instanceof Character) return "'" + o + "'";
    if (o.getClass().isArray()) {
      String s = java.util.Arrays.deepToString(new Object[] { o });
      return s.substring(1, s.length() - 1);
    }
    return String.valueOf(o);
  }
}
`;
}

export function prepareProgram(code: string, tests: TestCase[] = []): PreparedProgram {
  const normalized = code.replace(/\r\n?/g, '\n').replace(/\t/g, '    ');
  const userLines = normalized.split('\n').length;
  let types = findTopLevelTypes(normalized);
  let source = normalized;
  let lineOffset = 0;
  let wrapped = false;

  if (isFragment(normalized)) {
    // Fragmento: subimos los import a la primera línea y metemos el resto dentro de main.
    const imports: string[] = [];
    const body = normalized
      .split('\n')
      .map((line) => {
        if (/^\s*import\s+[\w.*\s]+;\s*$/.test(line)) {
          imports.push(line.trim());
          return '';
        }
        return line;
      })
      .join('\n');
    const header = `${imports.join(' ')} public class Main { public static void main(String[] args) throws Exception {`.trim();
    source = `${header}\n${body}\n}}`;
    lineOffset = 1;
    wrapped = true;
    types = findTopLevelTypes(source);
  }

  const main =
    types.find((t) => t.hasMain && t.isPublic) ??
    types.find((t) => t.hasMain) ??
    types.find((t) => t.name === 'Main') ??
    types.find((t) => t.isPublic) ??
    types[0];
  const mainClass = main?.name ?? 'Main';

  if (tests.length > 0 && main && main.close !== -1) {
    // Bloque estático al final de la clase principal: se ejecuta después de inicializar
    // sus campos static y antes de main. Va en la misma línea que la llave de cierre.
    source =
      source.slice(0, main.close) + ` static { ${HARNESS_CLASS}.run(); } ` + source.slice(main.close) + harnessSource(tests);
  }

  return {
    source,
    fileName: `${mainClass}.java`,
    mainClass,
    lineOffset,
    userLines,
    wrapped,
    hasTests: tests.length > 0,
  };
}

/** Separa la salida normal de los resultados de los tests. */
export function parseTestOutput(stdout: string): { stdout: string; tests: TestOutcome[]; finished: boolean } {
  const tests: TestOutcome[] = [];
  const rest: string[] = [];
  let finished = false;
  for (const line of stdout.split('\n')) {
    if (!line.startsWith(MARK)) {
      rest.push(line);
      continue;
    }
    const [tag, label = '', a = '', b = ''] = line.split('@@').filter((_, i) => i > 0);
    if (tag === 'AJ-FIN') finished = true;
    else if (tag === 'AJ-OK') tests.push({ label, passed: true });
    else if (tag === 'AJ-FALLO') tests.push({ label, passed: false, expected: a, actual: b });
    else if (tag === 'AJ-EXC') tests.push({ label, passed: false, error: a });
  }
  return { stdout: rest.join('\n'), tests, finished };
}

/** Traduce números de línea del programa compilado a las líneas que ve el alumno. */
export function mapLines(text: string, program: PreparedProgram): string {
  if (!text) return text;
  const file = program.fileName.replace('.', '\\.');
  return text.replace(/\.\/(?=[\w$]+\.java:)/g, '').replace(new RegExp(`${file}:(\\d+)`, 'g'), (_, n) => {
    const line = Number(n) - program.lineOffset;
    if (program.hasTests && line > program.userLines) return `${program.fileName}:(comprobador)`;
    return `${program.fileName}:${Math.min(Math.max(line, 1), program.userLines)}`;
  });
}

/** Línea (del alumno) del primer error de compilación o de la excepción, si se puede saber. */
export function firstErrorLine(text: string, program: PreparedProgram): number | null {
  const m = new RegExp(`${program.fileName.replace('.', '\\.')}:(\\d+)`).exec(text);
  if (!m) return null;
  const line = Number(m[1]) - program.lineOffset;
  if (line < 1 || line > program.userLines) return null;
  return line;
}

/** Quita de una traza las líneas internas del comprobador y del envoltorio. */
export function cleanStackTrace(text: string): string {
  return text
    .split('\n')
    .filter((l) => !/AJComprobador|<clinit>|\$\$Lambda|java\.base\/|jdk\.internal/.test(l))
    .join('\n');
}
