// Motor Judge0 CE (https://ce.judge0.com): instancia pública con CORS abierto.
// Comprobado el 23/11/2026: Java (JDK 17.0.6, id 91), ~1,5 s por ejecución,
// límites por defecto: 5 s de CPU, 10 s de reloj y 256 MB de memoria.
// Judge0 compila siempre un fichero llamado Main.java, así que la clase pública debe llamarse Main.

import { BackendUnavailableError, type JavaBackend, type RawRun } from './types';

const API = 'https://ce.judge0.com';
const LANGUAGE_ID = 91; // Java (JDK 17.0.6)

const encode = (text: string) => {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
};

const decode = (b64: string | null | undefined) => {
  if (!b64) return '';
  const bin = atob(b64.replace(/\s/g, ''));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
};

interface Judge0Response {
  stdout?: string | null;
  stderr?: string | null;
  compile_output?: string | null;
  message?: string | null;
  status?: { id: number; description: string };
}

export const judge0: JavaBackend = {
  id: 'judge0',
  label: 'Judge0 CE (JDK 17)',
  timeoutMs: 15_000, // corta los bucles infinitos a los ~9 s; si tarda más, el servicio está colgado
  async run(program, stdin, signal) {
    if (program.mainClass !== 'Main') {
      throw new BackendUnavailableError('judge0', 'Judge0 solo ejecuta una clase llamada Main', true);
    }
    let res: Response;
    try {
      res = await fetch(`${API}/submissions?base64_encoded=true&wait=true`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal,
        body: JSON.stringify({
          language_id: LANGUAGE_ID,
          source_code: encode(program.source),
          stdin: encode(stdin),
        }),
      });
    } catch (err) {
      if ((err as Error).name === 'AbortError') throw err;
      throw new BackendUnavailableError('judge0', (err as Error).message);
    }
    if (!res.ok) throw new BackendUnavailableError('judge0', `HTTP ${res.status}`);

    const data = (await res.json()) as Judge0Response;
    const id = data.status?.id ?? 0;
    // 1-2 = en cola/procesando (no debería pasar con wait=true), 13-14 = error interno.
    if (id <= 2 || id >= 13) {
      throw new BackendUnavailableError('judge0', data.status?.description ?? 'estado desconocido');
    }

    let status: RawRun['status'] = 'ok';
    if (id === 6) status = 'compile-error';
    else if (id === 5) status = 'timeout';
    else if (id >= 7) status = 'runtime-error';
    else if (id === 4) status = 'ok'; // «Wrong Answer» no aplica: no mandamos salida esperada

    return {
      status,
      stdout: decode(data.stdout),
      stderr: decode(data.stderr),
      compileOutput: decode(data.compile_output).trim(),
      exitCode: status === 'ok' ? 0 : 1,
    };
  },
};
