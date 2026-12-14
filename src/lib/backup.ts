// Copia de seguridad del progreso en un archivo JSON, para cambiar de navegador u ordenador.
import { cleanProgress, isObject, mergeProgress, reviveProgress, type Progress } from './progress-data.ts';
import { CERT_KEY, CODE_PREFIX, loadProgress, replaceProgress } from './progress.ts';

export interface Backup {
  app: 'aprende-java';
  version: 1;
  date: string;
  progress: Progress;
  code: Record<string, string>;
  certificate: string | null;
}

/** Lee el archivo y se queda solo con datos válidos. Lanza un error con un mensaje para el alumno si no es una copia. */
export function parseBackup(text: string): Backup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('Ese archivo no es una copia de Aprende Java o está dañado.');
  }
  if (!isObject(raw) || raw.app !== 'aprende-java' || !isObject(raw.progress)) {
    throw new Error('Ese archivo no es una copia de Aprende Java.');
  }
  if (raw.version !== 1) throw new Error('Esa copia es de una versión más nueva de la web. Recarga la página y prueba otra vez.');
  const code: Record<string, string> = {};
  if (isObject(raw.code)) {
    for (const [k, v] of Object.entries(raw.code)) if (typeof v === 'string' && v.length < 100_000 && /^[\w:/-]+$/.test(k)) code[k] = v;
  }
  return {
    app: 'aprende-java',
    version: 1,
    date: String(raw.date ?? ''),
    progress: cleanProgress(raw.progress),
    code,
    certificate: typeof raw.certificate === 'string' ? raw.certificate : null,
  };
}

export function createBackup(): Backup {
  const code: Record<string, string> = {};
  let certificate: string | null = null;
  try {
    certificate = localStorage.getItem(CERT_KEY);
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(CODE_PREFIX)) code[k.slice(CODE_PREFIX.length)] = localStorage.getItem(k) ?? '';
    }
  } catch {
    /* sin almacenamiento: la copia lleva lo que hay en memoria */
  }
  return { app: 'aprende-java', version: 1, date: new Date().toISOString(), progress: loadProgress(), code, certificate };
}

/** Combina la copia con lo que hay. El código y el certificado que ya tengas aquí no se tocan. */
export function restoreBackup(b: Backup) {
  try {
    for (const [k, v] of Object.entries(b.code)) if (localStorage.getItem(CODE_PREFIX + k) === null) localStorage.setItem(CODE_PREFIX + k, v);
    if (b.certificate && localStorage.getItem(CERT_KEY) === null) localStorage.setItem(CERT_KEY, b.certificate);
  } catch {
    /* sin almacenamiento */
  }
  const mine = loadProgress();
  replaceProgress(mergeProgress(mine, reviveProgress(b.progress, mine.reset)));
}
