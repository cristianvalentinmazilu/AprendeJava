// Editor de código basado en CodeMirror 6. Se carga solo cuando hace falta (import dinámico).

import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap } from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { java } from '@codemirror/lang-java';
import {
  bracketMatching,
  HighlightStyle,
  indentOnInput,
  indentUnit,
  syntaxHighlighting,
} from '@codemirror/language';
import { highlightSelectionMatches } from '@codemirror/search';
import { EditorState, StateEffect, StateField, type Extension } from '@codemirror/state';
import {
  Decoration,
  drawSelection,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
  type DecorationSet,
} from '@codemirror/view';
import { tags as t } from '@lezer/highlight';

// Los mismos colores que los bloques de código estáticos (variables de src/styles/code.css).
const highlight = HighlightStyle.define([
  { tag: [t.keyword, t.modifier, t.controlKeyword, t.operatorKeyword, t.definitionKeyword], color: 'var(--astro-code-token-keyword)' },
  { tag: [t.string, t.special(t.string), t.character], color: 'var(--astro-code-token-string)' },
  { tag: [t.number, t.bool, t.null, t.atom], color: 'var(--astro-code-token-constant)' },
  { tag: [t.lineComment, t.blockComment, t.docComment], color: 'var(--astro-code-token-comment)', fontStyle: 'italic' },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: 'var(--astro-code-token-function)' },
  { tag: [t.typeName, t.className, t.namespace], color: 'var(--astro-code-token-parameter)' },
  { tag: [t.punctuation, t.bracket, t.operator], color: 'var(--astro-code-token-punctuation)' },
  { tag: [t.annotation, t.meta], color: 'var(--astro-code-token-function)' },
]);

const theme = EditorView.theme({
  '&': {
    color: 'var(--astro-code-foreground)',
    backgroundColor: 'var(--code-bg)',
    fontSize: 'var(--code-size)',
  },
  '.cm-content': { fontFamily: 'var(--font-mono)', padding: '12px 0', caretColor: 'var(--ink)' },
  '.cm-scroller': { fontFamily: 'var(--font-mono)', lineHeight: '1.6' },
  '.cm-gutters': {
    backgroundColor: 'var(--code-bg)',
    color: 'var(--code-gutter)',
    border: 'none',
    paddingLeft: '4px',
  },
  '.cm-activeLine': { backgroundColor: 'var(--code-active-line)' },
  '.cm-activeLineGutter': { backgroundColor: 'var(--code-active-line)', color: 'var(--ink-2)' },
  '&.cm-focused': { outline: 'none' },
  '.cm-cursor': { borderLeftColor: 'var(--ink)', borderLeftWidth: '2px' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': {
    backgroundColor: 'var(--code-selection) !important',
  },
  '.cm-matchingBracket': { backgroundColor: 'var(--code-bracket)', outline: '1px solid var(--line-strong)' },
  '.cm-error-line': { backgroundColor: 'var(--red-soft)', boxShadow: 'inset 3px 0 0 var(--red)' },
  '.cm-tooltip': { backgroundColor: 'var(--surface)', border: '1px solid var(--line)', color: 'var(--ink)' },
  '.cm-tooltip-autocomplete ul li[aria-selected]': { backgroundColor: 'var(--blue)', color: 'var(--on-blue)' },
});

// ----- Marca de la línea con error -----
const setErrorLine = StateEffect.define<number | null>();
const errorLineField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(deco, tr) {
    deco = deco.map(tr.changes);
    for (const e of tr.effects) {
      if (e.is(setErrorLine)) {
        if (e.value === null || e.value < 1 || e.value > tr.state.doc.lines) return Decoration.none;
        const line = tr.state.doc.line(e.value);
        return Decoration.set([Decoration.line({ class: 'cm-error-line' }).range(line.from)]);
      }
    }
    // Al escribir, la marca desaparece: el error ya puede no existir.
    return tr.docChanged ? Decoration.none : deco;
  },
  provide: (f) => EditorView.decorations.from(f),
});

// Palabras habituales para el autocompletado básico (además de las del propio código).
const JAVA_WORDS = [
  'System.out.println', 'System.out.print', 'System.out.printf', 'String', 'int', 'double', 'boolean', 'char',
  'long', 'public', 'private', 'static', 'void', 'class', 'return', 'final', 'new', 'if', 'else', 'for', 'while',
  'switch', 'case', 'break', 'continue', 'Scanner', 'Math', 'Integer', 'Double', 'length', 'true', 'false', 'null',
];

function wordCompletions(context: import('@codemirror/autocomplete').CompletionContext) {
  const word = context.matchBefore(/[\w.]+/);
  if (!word || (word.from === word.to && !context.explicit)) return null;
  const docWords = new Set(context.state.doc.toString().match(/[A-Za-z_]\w{2,}/g) ?? []);
  const options = [...new Set([...JAVA_WORDS, ...docWords])].map((label) => ({
    label,
    type: JAVA_WORDS.includes(label) ? 'keyword' : 'variable',
  }));
  return { from: word.from, options, validFor: /^[\w.]*$/ };
}

export interface EditorHandle {
  view: EditorView;
  getValue(): string;
  setValue(code: string): void;
  focus(): void;
  markLine(line: number | null): void;
  destroy(): void;
}

export interface EditorOptions {
  doc: string;
  label: string;
  readOnly?: boolean;
  onChange?: (code: string) => void;
  onRun?: () => void;
}

export function createEditor(parent: HTMLElement, opts: EditorOptions): EditorHandle {
  const extensions: Extension[] = [
    lineNumbers(),
    highlightActiveLineGutter(),
    history(),
    drawSelection(),
    indentOnInput(),
    indentUnit.of('    '),
    EditorState.tabSize.of(4),
    bracketMatching(),
    closeBrackets(),
    highlightActiveLine(),
    highlightSelectionMatches(),
    java(),
    syntaxHighlighting(highlight),
    autocompletion({ override: [wordCompletions], activateOnTyping: true }),
    errorLineField,
    theme,
    EditorView.contentAttributes.of({ 'aria-label': opts.label, spellcheck: 'false', autocapitalize: 'off' }),
    keymap.of([
      {
        key: 'Mod-Enter',
        run: () => {
          opts.onRun?.();
          return true;
        },
      },
      ...closeBracketsKeymap,
      ...defaultKeymap,
      ...historyKeymap,
      ...completionKeymap,
      // Tab indenta; para salir del editor con el teclado: Esc y después Tab.
      indentWithTab,
    ]),
  ];
  if (opts.readOnly) extensions.push(EditorState.readOnly.of(true), EditorView.editable.of(false));
  if (opts.onChange) {
    extensions.push(
      EditorView.updateListener.of((u) => {
        if (u.docChanged) opts.onChange!(u.state.doc.toString());
      }),
    );
  }

  const view = new EditorView({ parent, state: EditorState.create({ doc: opts.doc, extensions }) });

  return {
    view,
    getValue: () => view.state.doc.toString(),
    setValue(code) {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: code } });
    },
    focus: () => view.focus(),
    markLine(line) {
      view.dispatch({ effects: setErrorLine.of(line) });
      if (line && line <= view.state.doc.lines) {
        view.dispatch({ effects: EditorView.scrollIntoView(view.state.doc.line(line).from, { y: 'center' }) });
      }
    },
    destroy: () => view.destroy(),
  };
}
