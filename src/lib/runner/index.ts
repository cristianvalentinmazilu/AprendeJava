// Punto de entrada único para ejecutar Java desde cualquier parte de la web.
// El resto del código solo conoce `runJava`; los motores concretos se eligen aquí.
//
// Configuración (variables de entorno en tiempo de build):
//   PUBLIC_JAVA_BACKENDS  orden de motores, separados por comas. Por defecto: "judge0,wandbox".
//   PUBLIC_PISTON_URL     URL de una instancia propia de Piston (se prueba la primera).
//
// Por qué este orden (pruebas del 23/11/2026): Judge0 CE responde en ~1,3 s y no limitó
// las peticiones; Wandbox tarda 2-8 s y devuelve HTTP 429 si se le llama muy seguido.
// Judge0 usa JDK 17, así que el contenido del curso no debe usar novedades de Java 18+.

import { cheerpj } from './cheerpj';
import { judge0 } from './judge0';
import { createPiston } from './piston';
import { cleanStackTrace, mapLines, parseTestOutput, prepareProgram } from './prepare';
import {
  BackendUnavailableError,
  NoBackendError,
  type JavaBackend,
  type RunResult,
  type TestCase,
} from './types';
import { wandbox } from './wandbox';

export * from './types';
export { prepareProgram, firstErrorLine, isFragment } from './prepare';

const TIMEOUT_MS = 25_000;
const LAST_OK_KEY = 'aprende-java:motor';

function configuredBackends(): JavaBackend[] {
  const available: Record<string, JavaBackend> = { wandbox, judge0, cheerpj };
  const pistonUrl = import.meta.env.PUBLIC_PISTON_URL as string | undefined;
  if (pistonUrl) available.piston = createPiston(pistonUrl);

  const order = ((import.meta.env.PUBLIC_JAVA_BACKENDS as string | undefined) || 'judge0,wandbox')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (pistonUrl && !order.includes('piston')) order.unshift('piston');

  const list = order.map((id) => available[id]).filter(Boolean);

  // Primero el último motor que funcionó en esta visita (ahorra esperas si otro está caído).
  try {
    const last = sessionStorage.getItem(LAST_OK_KEY);
    const idx = list.findIndex((b) => b.id === last);
    if (idx > 0) list.unshift(...list.splice(idx, 1));
  } catch {
    /* sin sessionStorage */
  }
  return list;
}

export interface RunOptions {
  stdin?: string;
  tests?: TestCase[];
  signal?: AbortSignal;
}

export async function runJava(code: string, options: RunOptions = {}): Promise<RunResult> {
  const program = prepareProgram(code, options.tests);
  const attempts: { backend: string; reason: string }[] = [];

  for (const backend of configuredBackends()) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new DOMException('timeout', 'TimeoutError')), TIMEOUT_MS);
    const onUserAbort = () => controller.abort(options.signal?.reason);
    options.signal?.addEventListener('abort', onUserAbort);
    const started = performance.now();

    try {
      const raw = await backend.run(program, options.stdin ?? '', controller.signal);
      try {
        sessionStorage.setItem(LAST_OK_KEY, backend.id);
      } catch {
        /* sin sessionStorage */
      }

      const result: RunResult = {
        ...raw,
        compileOutput: mapLines(raw.compileOutput, program),
        stderr: cleanStackTrace(mapLines(raw.stderr, program)).trim(),
        backend: backend.label,
        durationMs: Math.round(performance.now() - started),
        program,
      };

      if (program.hasTests && raw.status !== 'compile-error') {
        const parsed = parseTestOutput(raw.stdout);
        result.stdout = parsed.stdout;
        result.tests = parsed.tests;
        result.testsIncomplete = !parsed.finished;
        // El comprobador termina con System.exit(0); si no llegó, algo lo interrumpió.
        if (parsed.finished && result.status === 'runtime-error') result.status = 'ok';
      }
      return result;
    } catch (err) {
      const e = err as Error;
      if (options.signal?.aborted) throw err;
      if (controller.signal.aborted) {
        // Se acabó el tiempo: casi siempre es un bucle infinito, no tiene sentido probar otro motor.
        return {
          status: 'timeout',
          stdout: '',
          stderr: '',
          compileOutput: '',
          exitCode: null,
          backend: backend.label,
          durationMs: Math.round(performance.now() - started),
          program,
        };
      }
      attempts.push({ backend: backend.label, reason: e instanceof BackendUnavailableError ? e.message : String(e) });
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener('abort', onUserAbort);
    }
  }
  throw new NoBackendError(attempts);
}
