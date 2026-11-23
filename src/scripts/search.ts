// Buscador de lecciones, secciones y términos del glosario (índice estático en /buscar.json).

interface Entry {
  kind: string;
  title: string;
  url: string;
  text: string;
}

const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function highlight(text: string, tokens: string[]): string {
  // Marca las coincidencias respetando tildes: comparamos sobre la versión normalizada.
  const norm = normalize(text);
  const marks: [number, number][] = [];
  for (const t of tokens) {
    let i = norm.indexOf(t);
    while (i !== -1 && t) {
      marks.push([i, i + t.length]);
      i = norm.indexOf(t, i + t.length);
    }
  }
  marks.sort((a, b) => a[0] - b[0]);
  let out = '';
  let pos = 0;
  for (const [a, b] of marks) {
    if (a < pos) continue;
    out += escapeHtml(text.slice(pos, a)) + '<mark>' + escapeHtml(text.slice(a, b)) + '</mark>';
    pos = b;
  }
  return out + escapeHtml(text.slice(pos));
}

function snippet(text: string, tokens: string[]): string {
  const norm = normalize(text);
  const first = Math.min(...tokens.map((t) => norm.indexOf(t)).filter((i) => i >= 0));
  if (!isFinite(first)) return text.slice(0, 110);
  const start = Math.max(0, first - 40);
  return (start > 0 ? '…' : '') + text.slice(start, start + 120);
}

export function initSearch() {
  const dialog = document.getElementById('search-dialog') as HTMLDialogElement | null;
  const input = document.getElementById('search-input') as HTMLInputElement | null;
  const list = document.getElementById('search-results') as HTMLUListElement | null;
  const empty = document.querySelector<HTMLElement>('[data-search-empty]');
  if (!dialog || !input || !list || !empty) return;

  let index: (Entry & { n: string; nt: string })[] | null = null;
  let selected = 0;
  let results: Entry[] = [];

  async function loadIndex() {
    if (index) return index;
    try {
      const res = await fetch(dialog!.dataset.index!);
      const data = (await res.json()) as Entry[];
      index = data.map((e) => ({ ...e, n: normalize(e.title), nt: normalize(e.text) }));
    } catch {
      index = [];
      empty!.textContent = 'No se ha podido cargar el índice de búsqueda. Comprueba tu conexión.';
      empty!.hidden = false;
    }
    return index;
  }

  function render(tokens: string[]) {
    list!.innerHTML = '';
    results.forEach((r, i) => {
      const li = document.createElement('li');
      li.setAttribute('role', 'presentation');
      li.innerHTML = `<a href="${r.url}" role="option" id="sr-${i}" aria-selected="${i === selected}">
        <span class="r-kind">${escapeHtml(r.kind)}</span>
        <span class="r-title">${highlight(r.title, tokens)}</span>
        <span class="r-text">${highlight(snippet(r.text, tokens), tokens)}</span></a>`;
      list!.appendChild(li);
    });
    input!.setAttribute('aria-activedescendant', results.length ? `sr-${selected}` : '');
  }

  async function search() {
    const q = normalize(input!.value.trim());
    const data = await loadIndex();
    const tokens = q.split(/\s+/).filter(Boolean);
    if (!tokens.length) {
      results = [];
      empty!.hidden = true;
      render(tokens);
      return;
    }
    results = data
      .map((e) => {
        let score = 0;
        for (const t of tokens) {
          if (e.n.includes(t)) score += e.n.startsWith(t) ? 30 : 20;
          else if (e.nt.includes(t)) score += 3;
          else return null;
        }
        if (e.n === q) score += 100;
        else if (e.n.includes(q)) score += 40;
        if (e.kind.startsWith('Lección')) score += 2;
        return { e, score };
      })
      .filter((x): x is { e: (typeof data)[number]; score: number } => x !== null)
      .sort((a, b) => b.score - a.score)
      .slice(0, 12)
      .map((x) => x.e);
    selected = 0;
    empty!.hidden = results.length > 0;
    if (!results.length) empty!.textContent = `No hay resultados para «${input!.value.trim()}». Prueba con otra palabra.`;
    render(tokens);
  }

  function open() {
    if (dialog!.open) return;
    dialog!.showModal();
    input!.select();
    loadIndex();
  }

  document.querySelectorAll('[data-open-search]').forEach((b) => b.addEventListener('click', open));
  document.addEventListener('keydown', (e) => {
    const target = e.target as HTMLElement;
    const typing = target.closest('input, textarea, [contenteditable="true"], .cm-editor');
    if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) {
      e.preventDefault();
      open();
    }
  });

  input.addEventListener('input', search);
  input.addEventListener('keydown', (e) => {
    if (!results.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      selected = (selected + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length;
      list.querySelectorAll('a').forEach((a, i) => a.setAttribute('aria-selected', String(i === selected)));
      list.querySelector(`#sr-${selected}`)?.scrollIntoView({ block: 'nearest' });
      input.setAttribute('aria-activedescendant', `sr-${selected}`);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      window.location.href = results[selected].url;
    }
  });
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
}
