// Convierte los bloques ```java run de las lecciones en ejemplos ejecutables con un clic.

import { icon } from '../lib/icons';
import { isFragment, NoBackendError, runJava } from '../lib/runner';
import type { EditorHandle } from '../lib/editor';
import {
  consoleNetworkError,
  consoleResult,
  consoleRunning,
  createConsole,
  createMoka,
  explainResult,
  explainUnavailable,
  hideMoka,
  md,
  showMoka,
} from './run-ui';

const LANG_NAMES: Record<string, string> = {
  java: 'JAVA',
  bash: 'TERMINAL',
  sh: 'TERMINAL',
  shell: 'TERMINAL',
  text: 'TEXTO',
  txt: 'TEXTO',
  json: 'JSON',
};

function setupBlock(pre: HTMLPreElement) {
  if (pre.closest('.diagram')) return;
  const runnable = pre.hasAttribute('data-run');
  const title = pre.dataset.title;
  const langName = LANG_NAMES[pre.dataset.language ?? ''] ?? (pre.dataset.language ?? '').toUpperCase();
  if (!runnable && !title) {
    // Bloque simple: solo una etiqueta discreta con el lenguaje.
    if (!langName || langName === 'PLAINTEXT') return;
    const box = document.createElement('div');
    box.className = 'code-plain';
    pre.replaceWith(box);
    box.append(pre);
    box.insertAdjacentHTML('beforeend', `<span class="code-lang">${langName}</span>`);
    return;
  }

  const original = (pre.textContent ?? '').replace(/\n$/, '');
  const wrapper = document.createElement('div');
  wrapper.className = 'code-block' + (runnable ? ' runnable' : '');
  pre.replaceWith(wrapper);

  const bar = document.createElement('div');
  bar.className = 'code-bar';
  const fragment = runnable && isFragment(original);
  bar.innerHTML = `<span class="code-title">${title ?? (fragment ? 'Fragmento' : 'Main.java')}</span>${
    fragment ? '<span class="code-note">se ejecuta dentro de main</span>' : ''
  }${langName && langName.toLowerCase() !== (title ?? '').toLowerCase() ? `<span class="code-lang code-lang-bar">${langName}</span>` : ''}`;
  wrapper.append(bar, pre);
  if (!runnable) return;

  const actions = document.createElement('div');
  actions.className = 'code-actions';
  actions.innerHTML = `
    <button class="btn btn-ghost btn-small" type="button" data-act="edit">${icon('edit')}<span>Editar</span></button>
    <button class="btn btn-primary btn-small" type="button" data-act="run">${icon('play')}<span>Ejecutar</span></button>`;
  bar.append(actions);

  const con = createConsole();
  con.hidden = true;
  const moka = createMoka();
  wrapper.append(con, moka);

  const runBtn = actions.querySelector<HTMLButtonElement>('[data-act="run"]')!;
  const editBtn = actions.querySelector<HTMLButtonElement>('[data-act="edit"]')!;
  let editor: EditorHandle | null = null;
  let editorHost: HTMLElement | null = null;
  let busy = false;

  async function run() {
    if (busy) return;
    busy = true;
    runBtn.disabled = true;
    hideMoka(moka);
    editor?.markLine(null);
    const code = editor ? editor.getValue() : original;
    consoleRunning(con);
    try {
      const result = await runJava(code, { stdin: pre.dataset.stdin ?? '' });
      consoleResult(con, result);
      const explanation = explainResult(result);
      if (explanation) {
        if (pre.hasAttribute('data-expect-error') && !editor) {
          explanation.title = `Error esperado: ${explanation.title.charAt(0).toLowerCase()}${explanation.title.slice(1)}`;
        }
        showMoka(moka, explanation);
        if (explanation.line) editor?.markLine(explanation.line);
      }
    } catch (err) {
      consoleNetworkError(con);
      if (err instanceof NoBackendError) showMoka(moka, explainUnavailable());
      else showMoka(moka, { mood: 'preocupada', title: 'Algo ha fallado', html: md(String(err)), line: null });
    } finally {
      busy = false;
      runBtn.disabled = false;
    }
  }

  async function toggleEdit() {
    if (editor) {
      // Volver al ejemplo original.
      editor.destroy();
      editor = null;
      editorHost?.replaceWith(pre);
      editorHost = null;
      editBtn.querySelector('span')!.textContent = 'Editar';
      editBtn.setAttribute('aria-pressed', 'false');
      return;
    }
    editBtn.disabled = true;
    try {
      const { createEditor } = await import('../lib/editor');
      editorHost = document.createElement('div');
      pre.replaceWith(editorHost);
      editor = createEditor(editorHost, { doc: original, label: 'Editor del ejemplo', onRun: run });
      editor.focus();
      editBtn.querySelector('span')!.textContent = 'Restaurar';
      editBtn.setAttribute('aria-pressed', 'true');
    } finally {
      editBtn.disabled = false;
    }
  }

  runBtn.addEventListener('click', run);
  editBtn.addEventListener('click', toggleEdit);
}

document.querySelectorAll<HTMLPreElement>('.prose pre.astro-code').forEach(setupBlock);
