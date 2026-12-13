// Tipos compartidos por la capa de ejecución de Java.

export interface TestCase {
  /** Expresión Java que se evalúa, p. ej. `Main.doble(21)`. */
  call: string;
  /** Expresión Java con el valor esperado, p. ej. `42`. */
  expected: string;
  /** Texto que ve el alumno. Por defecto, `call`. */
  label?: string;
}

/** Programa listo para compilar, con la información necesaria para traducir los errores. */
export interface PreparedProgram {
  source: string;
  fileName: string;
  mainClass: string;
  /** Líneas añadidas antes del código del alumno (solo en fragmentos). */
  lineOffset: number;
  /** Número de líneas del código original del alumno. */
  userLines: number;
  /** true si el código era un fragmento y se envolvió en `class Main` + `main`. */
  wrapped: boolean;
  hasTests: boolean;
}

export type RunStatus = 'ok' | 'compile-error' | 'runtime-error' | 'timeout';

/** Respuesta normalizada de cualquier motor. */
export interface RawRun {
  status: RunStatus;
  stdout: string;
  stderr: string;
  compileOutput: string;
  exitCode: number | null;
}

export interface TestOutcome {
  label: string;
  passed: boolean;
  expected?: string;
  actual?: string;
  error?: string;
}

export interface RunResult extends RawRun {
  backend: string;
  durationMs: number;
  program: PreparedProgram;
  /** Solo si el programa tenía tests. */
  tests?: TestOutcome[];
  /** true si el comprobador de tests no llegó a terminar (excepción, System.exit…). */
  testsIncomplete?: boolean;
}

/** Un motor de ejecución (Wandbox, Judge0, Piston, CheerpJ…). */
export interface JavaBackend {
  id: string;
  label: string;
  /** Espera máxima antes de probar con el siguiente motor. */
  timeoutMs?: number;
  run(program: PreparedProgram, stdin: string, signal: AbortSignal): Promise<RawRun>;
}

/** El motor no responde o rechaza la petición: se prueba con el siguiente. */
export class BackendUnavailableError extends Error {
  constructor(
    public backend: string,
    message: string,
    /** true si el motor funciona pero no admite este programa concreto. */
    public unsupported = false,
  ) {
    super(message);
    this.name = 'BackendUnavailableError';
  }
}

/** Ningún motor ha podido ejecutar el código. */
export class NoBackendError extends Error {
  constructor(public attempts: { backend: string; reason: string }[]) {
    super('No se ha podido conectar con ningún servicio de ejecución de Java.');
    this.name = 'NoBackendError';
  }
}
