/** Dirección del servidor del código personal. Si está vacía, la web funciona sin él y no muestra nada de esto. */
export const SYNC_URL: string = (import.meta.env.PUBLIC_SYNC_URL ?? '').replace(/\/$/, '');
