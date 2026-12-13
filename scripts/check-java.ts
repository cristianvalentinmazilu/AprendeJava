// Comprueba con el JDK local que todo el código Java del curso funciona:
//  - la solución de cada ejercicio compila, pasa sus tests o produce la salida esperada y cumple los requisitos;
//  - los ejemplos ```java run compilan y se ejecutan (o fallan, si llevan la marca `error`).
// Compila con `--release 17` para no usar nada que el motor principal (Judge0, JDK 17) no soporte.
//
// Uso: npm run check:java            (todas las lecciones)
//      npm run check:java -- bucles  (solo las lecciones cuyo id contenga «bucles»)

import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { parse } from 'yaml';
import { normalizeOutput as normalize, requirementMet } from '../src/lib/check.ts';
import { parseTestOutput, prepareProgram } from '../src/lib/runner/prepare.ts';
import { PLAYGROUND_EXAMPLES } from '../src/data/playground-examples.ts';

const ROOT = new URL('..', import.meta.url).pathname;
const CONTENT = join(ROOT, 'src/content');
const filter = process.argv[2];

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith('.mdx') ? [p] : [];
  });
}

interface RunOut {
  compiled: boolean;
  compileOutput: string;
  stdout: string;
  stderr: string;
  code: number | null;
}

function runJava(code: string, stdin = '', tests: { call: string; expected: string }[] = []): RunOut {
  const program = prepareProgram(code, tests);
  const dir = mkdtempSync(join(tmpdir(), 'aj-'));
  try {
    writeFileSync(join(dir, program.fileName), program.source);
    const c = spawnSync('javac', ['--release', '17', '-encoding', 'UTF-8', '-nowarn', program.fileName], { cwd: dir, encoding: 'utf8' });
    if (c.status !== 0) return { compiled: false, compileOutput: c.stderr + c.stdout, stdout: '', stderr: '', code: c.status };
    const r = spawnSync('java', ['-Dstdout.encoding=UTF-8', '-cp', '.', program.mainClass], {
      cwd: dir,
      input: stdin,
      encoding: 'utf8',
      timeout: 10_000,
    });
    return { compiled: true, compileOutput: '', stdout: r.stdout, stderr: r.stderr, code: r.status };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

let failures = 0;
let checks = 0;
const fail = (where: string, msg: string) => {
  failures++;
  console.log(`  ✗ ${where}\n    ${msg.replace(/\n/g, '\n    ')}`);
};

try {
  execFileSync('javac', ['-version'], { stdio: 'ignore' });
} catch {
  console.error('No se encuentra javac. Instala un JDK (17 o superior) para ejecutar esta comprobación.');
  process.exit(2);
}

for (const file of [...walk(join(CONTENT, 'lecciones')), ...walk(join(CONTENT, 'proyectos'))].sort()) {
  const id = relative(CONTENT, file).replace('lecciones/', '').replace(/\.mdx$/, '');
  if (filter && !id.includes(filter)) continue;
  const text = readFileSync(file, 'utf8');
  const fm = /^---\n([\s\S]*?)\n---\n/.exec(text);
  if (!fm) continue;
  const data = parse(fm[1]);
  if (data.status === 'borrador') continue;
  console.log(`\n${id}`);
  const body = text.slice(fm[0].length);

  // Ejemplos ejecutables del cuerpo de la lección
  const blockRe = /```java([^\n]*)\n([\s\S]*?)```/g;
  let m: RegExpExecArray | null;
  let n = 0;
  while ((m = blockRe.exec(body))) {
    const meta = m[1];
    if (!/\brun\b/.test(meta)) continue;
    n++;
    checks++;
    const stdin = /stdin="([^"]*)"/.exec(meta)?.[1]?.replace(/\\n/g, '\n') ?? '';
    const expectError = /\berror\b/.test(meta);
    const r = runJava(m[2], stdin);
    const ok = r.compiled && r.code === 0;
    const where = `ejemplo ${n} (línea ${body.slice(0, m.index).split('\n').length + fm[0].split('\n').length - 1})`;
    if (expectError && ok) fail(where, 'Debería fallar (marca `error`) y funciona.');
    if (!expectError && !ok) fail(where, r.compileOutput || r.stderr || `código de salida ${r.code}`);
  }

  // Ejercicios
  for (const ex of data.exercises ?? []) {
    checks++;
    const where = `reto «${ex.id}»`;
    const r = runJava(ex.solution, ex.stdin ?? '', ex.tests ?? []);
    if (!r.compiled) {
      fail(where, `La solución no compila:\n${r.compileOutput}`);
      continue;
    }
    if (ex.tests?.length) {
      const parsed = parseTestOutput(r.stdout);
      const bad = parsed.tests.filter((t) => !t.passed);
      if (!parsed.finished || parsed.tests.length !== ex.tests.length) fail(where, `Los tests no terminaron.\n${r.stderr}`);
      for (const t of bad) fail(where, `Test ${t.label}: esperado ${t.expected}, obtenido ${t.actual ?? t.error}`);
    } else if (r.code !== 0) {
      fail(where, `La solución termina con error:\n${r.stderr}`);
    }
    if (ex.expectedOutput !== undefined && normalize(r.stdout) !== normalize(ex.expectedOutput)) {
      fail(where, `Salida distinta.\n--- esperada\n${normalize(ex.expectedOutput)}\n--- obtenida\n${normalize(r.stdout)}`);
    }
    for (const req of ex.mustContain ?? []) if (!requirementMet(ex.solution, req)) fail(where, `La solución no cumple: ${JSON.stringify(req)}`);
    for (const req of ex.mustNotContain ?? []) if (requirementMet(ex.solution, req)) fail(where, `La solución incumple: ${JSON.stringify(req)}`);
    // El código inicial no debe resolver ya el reto.
    const s = runJava(ex.starter, ex.stdin ?? '', ex.tests ?? []);
    const starterMeetsReqs =
      (ex.mustContain ?? []).every((req: any) => requirementMet(ex.starter, req)) &&
      !(ex.mustNotContain ?? []).some((req: any) => requirementMet(ex.starter, req));
    if (
      s.compiled &&
      s.code === 0 &&
      starterMeetsReqs &&
      ex.expectedOutput !== undefined &&
      normalize(s.stdout) === normalize(ex.expectedOutput)
    ) {
      fail(where, 'El código inicial ya produce la salida esperada.');
    }
  }
  console.log(`  ${n} ejemplos y ${(data.exercises ?? []).length} retos revisados`);
}

// Preguntas «¿Qué muestra…?»: la opción correcta debe ser justo lo que sale al ejecutar el código.
for (const f of readdirSync(join(ROOT, 'src/content/examenes'))) {
  const name = `examen-${f.replace('.yaml', '')}`;
  if (filter && !name.includes(filter)) continue;
  const { questions = [] } = parse(readFileSync(join(ROOT, 'src/content/examenes', f), 'utf8'));
  const runnable = questions.filter((q: any) => q.code && /^¿Qué muestra/.test(q.question));
  console.log(`\n${name}`);
  for (const q of runnable) {
    checks++;
    const want = normalize(String(q.options[q.answer]));
    const r = runJava(q.code);
    const got = !r.compiled ? 'No compila' : r.code !== 0 ? `Error: ${r.stderr.split('\n')[0]}` : normalize(r.stdout).replace(/\n/g, ' ');
    if (got !== want) fail(`pregunta «${q.id}»`, `La respuesta dice «${want}» y sale «${got}».`);
  }
  console.log(`  ${runnable.length} de ${questions.length} preguntas ejecutadas`);
}

if (!filter || 'playground'.includes(filter)) {
  console.log('\nplayground');
  for (const ex of PLAYGROUND_EXAMPLES) {
    checks++;
    const r = runJava(ex.code, ex.stdin ?? '');
    if (!r.compiled || r.code !== 0) fail(`ejemplo «${ex.id}»`, r.compileOutput || r.stderr);
  }
  console.log(`  ${PLAYGROUND_EXAMPLES.length} ejemplos revisados`);
}

console.log(`\n${checks} comprobaciones, ${failures} fallos.`);
process.exit(failures ? 1 : 0);
