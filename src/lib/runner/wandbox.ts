// Motor Wandbox (https://wandbox.org): API pública y gratuita, sin clave, con CORS abierto.
// Comprobado el 23/11/2026: OpenJDK 22 y 21, ~4 s por ejecución, mata el proceso a los ~30 s.
//
// Wandbox compila siempre `javac prog.java` y luego ejecuta la primera clase (por orden
// alfabético) que tenga `main`. Por eso mandamos el código del alumno como fichero extra
// con su nombre real (Main.java) y un `prog.java` mínimo que lo referencia para que javac
// lo compile también.

import { BackendUnavailableError, type JavaBackend, type RawRun } from './types';

const API = 'https://wandbox.org/api';
const PREFERRED = ['openjdk-jdk-22+36', 'openjdk-jdk-21+35'];
const CACHE_KEY = 'aprende-java:wandbox-compiler';

// Sin esto la salida sale en ASCII y «ñ» o «á» se convierten en «?».
const RUNTIME_OPTIONS = '-Dstdout.encoding=UTF-8\n-Dstderr.encoding=UTF-8';

async function pickCompiler(signal: AbortSignal, refresh = false): Promise<string> {
  if (!refresh) {
    try {
      const cached = sessionStorage.getItem(CACHE_KEY);
      if (cached) return cached;
    } catch {
      /* sin sessionStorage */
    }
    return PREFERRED[0];
  }
  const res = await fetch(`${API}/list.json`, { signal });
  if (!res.ok) throw new BackendUnavailableError('wandbox', `list.json respondió ${res.status}`);
  const list = (await res.json()) as { name: string; language: string }[];
  const java = list.filter((c) => c.language === 'Java').map((c) => c.name);
  const chosen = PREFERRED.find((p) => java.includes(p)) ?? java.sort().reverse()[0];
  if (!chosen) throw new BackendUnavailableError('wandbox', 'Wandbox ya no ofrece Java');
  try {
    sessionStorage.setItem(CACHE_KEY, chosen);
  } catch {
    /* sin sessionStorage */
  }
  return chosen;
}

interface WandboxResponse {
  status?: string;
  signal?: string;
  compiler_error?: string;
  compiler_output?: string;
  program_output?: string;
  program_error?: string;
}

async function call(compiler: string, program: Parameters<JavaBackend['run']>[0], stdin: string, signal: AbortSignal) {
  return fetch(`${API}/compile.json`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      compiler,
      code: `class prog { ${program.mainClass} aj; }`,
      codes: [{ file: program.fileName, code: program.source }],
      stdin,
      'runtime-option-raw': RUNTIME_OPTIONS,
    }),
  });
}

export const wandbox: JavaBackend = {
  id: 'wandbox',
  label: 'Wandbox (OpenJDK 22)',
  timeoutMs: 40_000, // medido el 13/12/2026: entre 11 y 25 s o más
  async run(program, stdin, signal) {
    let compiler = await pickCompiler(signal);
    let res: Response;
    try {
      res = await call(compiler, program, stdin, signal);
      if (!res.ok && res.status < 500 && res.status !== 429) {
        // Probablemente el compilador ya no existe: refrescamos la lista y reintentamos una vez.
        compiler = await pickCompiler(signal, true);
        res = await call(compiler, program, stdin, signal);
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') throw err;
      throw new BackendUnavailableError('wandbox', (err as Error).message);
    }
    if (!res.ok) throw new BackendUnavailableError('wandbox', `HTTP ${res.status}`);

    const data = (await res.json()) as WandboxResponse;
    const compileOutput = (data.compiler_error ?? '') + (data.compiler_output ?? '');
    const code = data.status !== undefined && data.status !== '' ? Number(data.status) : null;
    const stderr = (data.program_error ?? '').replace(/^.*run-java\.sh.*Killed.*$/gm, '').trim();

    let status: RawRun['status'] = 'ok';
    if (/\berror:/.test(compileOutput) && !data.program_output && !data.program_error) status = 'compile-error';
    else if (code === 137 || /killed/i.test(data.signal ?? '') || /Killed/.test(data.program_error ?? '')) status = 'timeout';
    else if (code !== 0) status = 'runtime-error';

    return {
      status,
      stdout: data.program_output ?? '',
      stderr: status === 'timeout' ? '' : stderr,
      compileOutput: compileOutput.trim(),
      exitCode: code,
    };
  },
};
