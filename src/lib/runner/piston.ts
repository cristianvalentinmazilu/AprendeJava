// Motor Piston (https://github.com/engineer-man/piston).
// La API pública (emkc.org) solo admite una lista blanca desde el 15/02/2026, así que
// este motor solo se activa si defines PUBLIC_PISTON_URL apuntando a una instancia propia,
// por ejemplo: PUBLIC_PISTON_URL=https://piston.midominio.com

import { BackendUnavailableError, type JavaBackend, type RawRun } from './types';

export function createPiston(baseUrl: string): JavaBackend {
  const api = baseUrl.replace(/\/$/, '');
  return {
    id: 'piston',
    label: 'Piston',
    async run(program, stdin, signal) {
      let res: Response;
      try {
        res = await fetch(`${api}/api/v2/execute`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal,
          body: JSON.stringify({
            language: 'java',
            version: '*',
            files: [{ name: program.fileName, content: program.source }],
            stdin,
            run_timeout: 10000,
          }),
        });
      } catch (err) {
        if ((err as Error).name === 'AbortError') throw err;
        throw new BackendUnavailableError('piston', (err as Error).message);
      }
      if (!res.ok) throw new BackendUnavailableError('piston', `HTTP ${res.status}`);

      const data = (await res.json()) as {
        compile?: { stdout: string; stderr: string; code: number | null };
        run?: { stdout: string; stderr: string; code: number | null; signal: string | null };
      };
      const run = data.run ?? { stdout: '', stderr: '', code: null, signal: null };
      const compileOutput = (data.compile?.stderr ?? '') + (data.compile?.stdout ?? '');
      // El paquete de Java de Piston usa el lanzador de un solo fichero: los errores de
      // compilación llegan por run.stderr con «error: compilation failed».
      const compileFailed = (data.compile && data.compile.code !== 0) || /error: compilation failed/.test(run.stderr);

      let status: RawRun['status'] = 'ok';
      if (compileFailed) status = 'compile-error';
      else if (run.signal === 'SIGKILL') status = 'timeout';
      else if (run.code !== 0) status = 'runtime-error';

      return {
        status,
        stdout: run.stdout,
        stderr: status === 'compile-error' ? '' : run.stderr,
        compileOutput: (status === 'compile-error' ? compileOutput + run.stderr : compileOutput)
          .replace(/error: compilation failed\s*$/, '')
          .trim(),
        exitCode: run.code,
      };
    },
  };
}
