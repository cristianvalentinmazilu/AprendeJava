// Código personal: guarda el progreso en el servidor (servidor/) para no perderlo al borrar el navegador
// y para seguir en otro dispositivo. Es opcional; sin código, todo se queda en este navegador.
//
// El navegador siempre manda: se guarda primero aquí y después se sube. Si el servidor no responde,
// queda pendiente y se sube más tarde. Los cambios de varios dispositivos se unen con mergeProgress.

import { formatCode, readCode } from './personal-code';
import { loadProgress, onProgressChange, replaceProgress, storageAvailable } from './progress';
import { cleanProgress, mergeProgress, reviveProgress, sameProgress, type Progress } from './progress-data';
import { SYNC_URL } from './sync-config';

const LINK_KEY = 'aprende-java:nube';
const STATUS_EVENT = 'aprende-java:nube';

interface Link {
  code: string;
  /** Versión del servidor que conocemos. */
  rev: number;
  /** Cambios hechos aquí y cuántos de ellos están ya guardados en el servidor. */
  changes: number;
  saved: number;
  /** Última vez que todo quedó guardado. */
  at: number;
}

export type SyncStatus = 'saving' | 'saved' | 'offline' | 'gone';

/** Error con un mensaje que se puede enseñar al alumno. */
export class SyncError extends Error {}

const OFFLINE = 'No se puede conectar con el servidor. Comprueba tu conexión y prueba otra vez.';

export function getLink(): Link | null {
  if (!SYNC_URL) return null;
  try {
    const link = JSON.parse(localStorage.getItem(LINK_KEY) ?? 'null');
    return link && typeof link.code === 'string' && Number.isInteger(link.rev) ? link : null;
  } catch {
    return null;
  }
}

function setLink(link: Link | null) {
  try {
    if (link) localStorage.setItem(LINK_KEY, JSON.stringify(link));
    else localStorage.removeItem(LINK_KEY);
  } catch {
    /* sin almacenamiento no se puede llegar aquí con un código */
  }
}

/** Cambia el enlace solo si sigue siendo el mismo código (puede haber otra pestaña abierta). */
function patchLink(code: string, patch: (l: Link) => Partial<Link>): Link | null {
  const link = getLink();
  if (!link || link.code !== code) return null;
  const next = { ...link, ...patch(link) };
  setLink(next);
  return next;
}

const tell = (status: SyncStatus) => window.dispatchEvent(new CustomEvent<SyncStatus>(STATUS_EVENT, { detail: status }));

export function onSyncStatus(cb: (status: SyncStatus) => void) {
  window.addEventListener(STATUS_EVENT, (e) => cb((e as CustomEvent<SyncStatus>).detail));
}

// ---------- Peticiones ----------

async function request(method: string, code: string | null, body?: object, keepalive = false): Promise<Response> {
  const headers: Record<string, string> = {};
  if (code) headers.Authorization = `Bearer ${code}`;
  if (body) headers['Content-Type'] = 'application/json';
  try {
    return await fetch(`${SYNC_URL}/progreso`, {
      method,
      headers,
      body: body && JSON.stringify(body),
      keepalive,
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new SyncError(OFFLINE);
  }
}

async function readRemote(r: Response): Promise<{ rev: number; progress: Progress }> {
  const data = await r.json();
  return { rev: Number(data.rev), progress: cleanProgress(data.progress) };
}

const unexpected = (r: Response) =>
  new SyncError(r.status === 429 ? 'Hay demasiadas peticiones ahora mismo. Espera un minuto y prueba otra vez.' : 'El servidor no responde bien. Prueba otra vez en un rato.');

// ---------- Sincronizar ----------

async function run(keepalive: boolean) {
  const start = getLink();
  if (!start) return;
  const { code } = start;
  tell('saving');
  // Con cambios propios se intenta guardar directamente; sin ellos basta con mirar si hay algo nuevo.
  let pending = start.changes !== start.saved;

  for (let attempt = 0; attempt < 5; attempt++) {
    const link = getLink();
    if (!link || link.code !== code) return;
    const r = pending
      ? await request('PUT', code, { rev: link.rev, progress: loadProgress() }, keepalive)
      : await request('GET', code);

    if (r.status === 404 || r.status === 401) {
      // Lo han borrado desde otro dispositivo, o ha caducado. El progreso de aquí no se toca.
      if (getLink()?.code === code) setLink(null);
      return tell('gone');
    }
    if (pending && r.ok) {
      const { rev } = await r.json();
      const now = patchLink(code, () => ({ rev, saved: link.changes, at: Date.now() }));
      if (!now || now.saved === now.changes) return tell('saved');
      continue; // Ha cambiado algo mientras se guardaba.
    }
    if (!r.ok && r.status !== 409) throw unexpected(r);

    // Llega lo que hay en el servidor: se une con lo de aquí.
    const remote = await readRemote(r);
    const mine = loadProgress();
    const merged = mergeProgress(mine, remote.progress);
    if (!sameProgress(merged, mine)) replaceProgress(merged, 'sync');
    if (sameProgress(merged, remote.progress)) {
      patchLink(code, (l) => ({ rev: remote.rev, saved: l.changes, at: Date.now() }));
      return tell('saved');
    }
    patchLink(code, (l) => ({ rev: remote.rev, changes: l.changes + 1 }));
    pending = true;
  }
  throw new SyncError(OFFLINE);
}

let running: Promise<void> | null = null;
let timer: number | undefined;

function later(ms: number) {
  clearTimeout(timer);
  timer = window.setTimeout(() => sync(), ms);
}

/** Guarda lo pendiente y trae lo de otros dispositivos. Nunca falla: si no puede, queda pendiente. */
export function sync(keepalive = false): Promise<void> {
  if (!getLink()) return Promise.resolve();
  clearTimeout(timer);
  running ??= (async () => {
    try {
      // Una pestaña cada vez, si el navegador lo permite. Si no, el número de versión evita pisarse.
      if (navigator.locks) await navigator.locks.request(LINK_KEY, () => run(keepalive));
      else await run(keepalive);
      const link = getLink();
      if (link && link.changes !== link.saved) later(2500);
    } catch {
      tell('offline');
      later(60_000);
    } finally {
      running = null;
    }
  })();
  return running;
}

/** Se llama una vez por página. Sin código personal no hace ninguna petición. */
export function startSync() {
  if (!SYNC_URL) return;
  onProgressChange((source) => {
    const link = source === 'local' ? getLink() : null;
    if (!link) return;
    patchLink(link.code, (l) => ({ changes: l.changes + 1 }));
    // Espera un poco para juntar varios cambios seguidos en un solo guardado.
    later(2500);
  });
  window.addEventListener('online', () => sync());
  // Al salir de la página no da tiempo a esperar: se sube ya lo pendiente.
  document.addEventListener('visibilitychange', () => {
    const link = getLink();
    if (!link) return;
    if (document.visibilityState === 'hidden') {
      if (link.changes !== link.saved) sync(true);
    } else if (Date.now() - link.at > 60_000) sync();
  });
  const link = getLink();
  // Al pasar de una página a otra no hace falta preguntar cada vez.
  if (link && (link.changes !== link.saved || Date.now() - link.at > 60_000)) sync();
}

// ---------- Acciones del alumno ----------

export async function createLink(): Promise<string> {
  if (!storageAvailable()) throw new SyncError('Tu navegador no deja guardar datos de esta web, así que no puede recordar el código.');
  const r = await request('POST', null, { progress: loadProgress() });
  if (!r.ok) throw unexpected(r);
  const { code, rev } = await r.json();
  setLink({ code, rev, changes: 0, saved: 0, at: Date.now() });
  tell('saved');
  return code;
}

/** Conecta este navegador a un código que ya existe. Lo que hubiera aquí se suma. Devuelve los retos que se han añadido. */
export async function connectLink(text: string): Promise<number> {
  const chars = readCode(text);
  if (!chars) throw new SyncError('Ese código no está completo. Son 16 letras y números después de MOKA.');
  if (!storageAvailable()) throw new SyncError('Tu navegador no deja guardar datos de esta web, así que no puede recordar el código.');
  const code = formatCode(chars);
  const r = await request('GET', code);
  if (r.status === 404) throw new SyncError('Ese código no existe. Revisa que esté bien escrito.');
  if (!r.ok) throw unexpected(r);
  const remote = await readRemote(r);
  const mine = loadProgress();
  const merged = mergeProgress(reviveProgress(mine, remote.progress.reset), remote.progress);
  replaceProgress(merged, 'sync');
  const upToDate = sameProgress(merged, remote.progress);
  setLink({ code, rev: remote.rev, changes: upToDate ? 0 : 1, saved: 0, at: Date.now() });
  tell('saved');
  if (!upToDate) await sync();
  return Object.keys(merged.exercises).length - Object.keys(mine.exercises).length;
}

/** Olvida el código en este navegador. Ni el servidor ni el progreso de aquí cambian. */
export function disconnect() {
  setLink(null);
}

/** Borra el progreso del servidor. El de este navegador se queda. */
export async function deleteRemote() {
  const link = getLink();
  if (!link) return;
  const r = await request('DELETE', link.code);
  if (!r.ok) throw unexpected(r);
  setLink(null);
}
