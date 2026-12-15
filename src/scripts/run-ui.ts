// Piezas de interfaz compartidas por los ejemplos ejecutables, los ejercicios y el playground:
// consola de salida y burbuja de Moka.

import {
  explainCompileError,
  explainRuntimeError,
  explainTimeout,
  explainUnavailable,
  md,
  type Explanation,
  type Mood,
} from '../lib/explain';
import { printOut } from '../lib/motion';
import { mokaSvg } from '../lib/moka-svg';
import type { RunResult } from '../lib/runner/types';

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function createConsole(): HTMLElement {
  const el = document.createElement('div');
  el.className = 'console';
  el.setAttribute('role', 'region');
  el.setAttribute('aria-label', 'Salida del programa');
  el.innerHTML = `<div class="console-head"><span class="console-cmd"></span><span class="console-status" role="status"></span></div>
    <pre class="console-body"></pre><div class="console-foot"></div>`;
  return el;
}

/** Estado inicial: la consola espera a que pulses Ejecutar. */
export function consoleIdle(con: HTMLElement, fileName = 'Main.java') {
  con.hidden = false;
  con.querySelector('.console-cmd')!.textContent = `$ javac ${fileName} && java ${fileName.replace('.java', '')}`;
  const status = con.querySelector<HTMLElement>('.console-status')!;
  status.dataset.state = 'idle';
  status.textContent = 'Listo';
  con.querySelector('.console-body')!.innerHTML =
    '<span class="dim">Pulsa Ejecutar para compilar y ver aquí la salida de tu programa.</span>';
  con.querySelector('.console-foot')!.textContent = '';
}

export function consoleRunning(con: HTMLElement, fileName = 'Main.java') {
  con.hidden = false;
  con.querySelector('.console-cmd')!.textContent = `$ javac ${fileName} && java ${fileName.replace('.java', '')}`;
  const status = con.querySelector<HTMLElement>('.console-status')!;
  status.dataset.state = 'running';
  status.innerHTML = '<span class="spinner" aria-hidden="true"></span> <span>Compilando y ejecutando…</span>';
  const label = status.lastElementChild!;
  window.setTimeout(() => {
    // Si ya hay resultado (u otra ejecución), esta etiqueta no está en la página.
    if (label.isConnected) label.textContent = 'Está tardando más de lo normal…';
  }, 5000);
  con.querySelector('.console-body')!.innerHTML = '';
  con.querySelector('.console-foot')!.textContent = '';
}

export function consoleResult(con: HTMLElement, r: RunResult) {
  const status = con.querySelector<HTMLElement>('.console-status')!;
  const body = con.querySelector<HTMLElement>('.console-body')!;
  const foot = con.querySelector<HTMLElement>('.console-foot')!;
  con.querySelector('.console-cmd')!.textContent = `$ javac ${r.program.fileName} && java ${r.program.mainClass}`;

  const labels: Record<RunResult['status'], [string, string]> = {
    ok: ['Terminado', 'ok'],
    'compile-error': ['Error de compilación', 'error'],
    'runtime-error': ['Error al ejecutar', 'error'],
    timeout: ['Tiempo agotado', 'error'],
  };
  const [text, state] = labels[r.status];
  status.textContent = text;
  status.dataset.state = state;

  let html = '';
  if (r.status === 'compile-error') {
    html = `<span class="err">${escapeHtml(r.compileOutput || 'No compila.')}</span>`;
  } else {
    if (r.stdout) html += escapeHtml(r.stdout.replace(/\n$/, ''));
    if (r.stderr) html += `${html ? '\n' : ''}<span class="err">${escapeHtml(r.stderr)}</span>`;
    if (r.status === 'timeout') html += `${html ? '\n' : ''}<span class="err">El programa no terminó a tiempo y se ha detenido.</span>`;
    if (!html) {
      html = r.tests
        ? `<span class="dim">Se han ejecutado ${r.tests.length} tests: tienes el resultado debajo.</span>`
        : '<span class="dim">(el programa no ha mostrado nada)</span>';
    }
  }
  body.innerHTML = html;
  printOut(body);
  foot.textContent = `Ejecutado con ${r.backend} en ${(r.durationMs / 1000).toLocaleString('es-ES', { maximumFractionDigits: 1 })} s`;
}

export function consoleNetworkError(con: HTMLElement) {
  const status = con.querySelector<HTMLElement>('.console-status')!;
  status.textContent = 'Sin conexión';
  status.dataset.state = 'error';
  con.querySelector('.console-body')!.innerHTML =
    '<span class="err">No se ha podido contactar con el servicio que ejecuta Java.</span>';
  con.querySelector('.console-foot')!.textContent = '';
}

/** Explicación de Moka para un resultado (null si todo fue bien). */
export function explainResult(r: RunResult): Explanation | null {
  if (r.status === 'compile-error') return explainCompileError(r.compileOutput);
  if (r.status === 'timeout') return explainTimeout();
  if (r.status === 'runtime-error') return explainRuntimeError(r.stderr);
  return null;
}

export { explainUnavailable, md };

export function createMoka(): HTMLElement {
  const row = document.createElement('div');
  row.className = 'moka-row moka-live';
  row.hidden = true;
  row.innerHTML = `${mokaSvg('normal')}<div class="moka-bubble" data-mood="normal" aria-live="polite"></div>`;
  return row;
}

export function showMoka(row: HTMLElement, e: { mood: Mood; title: string; html: string; line?: number | null }) {
  row.hidden = false;
  row.querySelector('svg')?.setAttribute('data-mood', e.mood);
  const bubble = row.querySelector<HTMLElement>('.moka-bubble')!;
  bubble.dataset.mood = e.mood;
  bubble.innerHTML = `<p class="moka-title">${escapeHtml(e.title)}${
    e.line ? `<span class="moka-line">línea ${e.line}</span>` : ''
  }</p><p>${e.html}</p>`;
}

export function hideMoka(row: HTMLElement) {
  row.hidden = true;
}
