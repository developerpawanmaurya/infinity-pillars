import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { EditorView, basicSetup } from 'codemirror';
import { keymap } from '@codemirror/view';
import { EditorState, Compartment } from '@codemirror/state';
import { indentWithTab } from '@codemirror/commands';
import { HighlightStyle, StreamLanguage, indentUnit, syntaxHighlighting } from '@codemirror/language';
import { tags as t } from '@lezer/highlight';
import { INSTRUCTIONS } from '../engine/dockerfile.js';
import { sfx } from '../audio.js';

// Minimal stream modes: enough colour to read Dockerfiles and YAML at a glance.
const dockerfileMode = StreamLanguage.define({
  startState: () => ({ start: true }),
  token(stream, state) {
    if (stream.sol()) state.start = true;
    if (stream.eatSpace()) return null;
    if (stream.peek() === '#' && state.start) { stream.skipToEnd(); return 'comment'; }
    if (state.start) {
      state.start = false;
      const m = stream.match(/^[A-Za-z]+/);
      if (m && INSTRUCTIONS.includes(m[0].toUpperCase())) return 'keyword';
      if (m) return 'invalid';
    }
    if (stream.match(/^--[\w-]+(=\S*)?/)) return 'attributeName';
    if (stream.match(/^"(?:[^"\\]|\\.)*"?/)) return 'string';
    if (stream.match(/^'[^']*'?/)) return 'string';
    if (stream.match(/^\$\{?\w+\}?/)) return 'variableName';
    if (stream.match(/^\b(AS|as)\b/)) return 'keyword';
    if (stream.match(/^\d+(\.\d+)?\b/)) return 'number';
    if (stream.match(/^(&&|\|\||\\)/)) return 'operator';
    stream.next();
    return null;
  },
});

const yamlMode = StreamLanguage.define({
  startState: () => ({ afterKey: false }),
  token(stream, state) {
    if (stream.sol()) state.afterKey = false;
    if (stream.eatSpace()) return null;
    if (stream.peek() === '#') { stream.skipToEnd(); return 'comment'; }
    if (stream.sol() || !state.afterKey) {
      if (stream.match(/^---/)) return 'meta';
      if (stream.match(/^-(?=\s|$)/)) return 'punctuation';
      if (stream.match(/^[\w./-]+(?=\s*:(\s|$))/)) { state.afterKey = true; return 'propertyName'; }
    }
    if (stream.match(/^:(?=\s|$)/)) { state.afterKey = true; return 'punctuation'; }
    if (stream.match(/^"(?:[^"\\]|\\.)*"?/) || stream.match(/^'[^']*'?/)) return 'string';
    if (stream.match(/^(true|false|null|~)\b/)) return 'atom';
    if (stream.match(/^-?\d+(\.\d+)?(m|Mi|Gi|Ki|s)?\b/)) return 'number';
    if (stream.match(/^[[\]{},|>]/)) return 'punctuation';
    stream.match(/^[^\s#,\]}]+/) || stream.next();
    return 'string';
  },
});

const theme = EditorView.theme({
  '&': { color: '#E9E2CC', backgroundColor: 'transparent', fontSize: '14px', height: '100%' },
  '.cm-scroller': { fontFamily: '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace', lineHeight: '1.65' },
  '.cm-content': { caretColor: '#F5C062', padding: '12px 0' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: '#F5C062', borderLeftWidth: '2px' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': { backgroundColor: 'rgba(255, 181, 71, 0.22) !important' },
  '.cm-gutters': { backgroundColor: 'transparent', color: '#4E6478', border: 'none' },
  '.cm-activeLine': { backgroundColor: 'rgba(94, 200, 242, 0.06)' },
  '.cm-activeLineGutter': { backgroundColor: 'transparent', color: '#F5C062' },
  '.cm-tooltip': { backgroundColor: '#0F1E2C', border: '1px solid #24405A', color: '#E6EEF5' },
  '.cm-tooltip-autocomplete > ul > li[aria-selected]': { backgroundColor: '#1D63ED', color: '#fff' },
  '.cm-matchingBracket': { backgroundColor: 'rgba(94, 200, 242, 0.22)', outline: 'none' },
  '&.cm-focused': { outline: 'none' },
  '.cm-line.hb-error-line': { backgroundColor: 'rgba(229, 83, 75, 0.16)', boxShadow: 'inset 3px 0 0 #E5534B' },
}, { dark: true });

const highlight = HighlightStyle.define([
  { tag: t.keyword, color: '#F5C062', fontWeight: '700' },
  { tag: t.propertyName, color: '#8CC7D6' },
  { tag: t.attributeName, color: '#C3A6FF' },
  { tag: t.string, color: '#9BD3A3' },
  { tag: t.number, color: '#FF9E64' },
  { tag: t.atom, color: '#FF9E64' },
  { tag: t.comment, color: '#5A7389', fontStyle: 'italic' },
  { tag: t.variableName, color: '#F28FAD' },
  { tag: t.operator, color: '#F28FAD' },
  { tag: t.punctuation, color: '#7F98AD' },
  { tag: t.meta, color: '#F28FAD', fontWeight: '700' },
  { tag: t.invalid, color: '#FF8A73', textDecoration: 'underline wavy #E5534B' },
]);

export const modeFor = (name) => (/dockerfile/i.test(name) ? 'dockerfile' : /\.ya?ml$/.test(name) ? 'yaml' : 'text');

const FileEditor = forwardRef(function FileEditor({ value, onChange, name, readOnly, sound, onSubmit }, ref) {
  const host = useRef(null);
  const view = useRef(null);
  const ro = useRef(new Compartment());
  const lang = useRef(new Compartment());
  const handlers = useRef({ onChange, sound, onSubmit });
  handlers.current = { onChange, sound, onSubmit };

  useImperativeHandle(ref, () => ({
    focus() { view.current?.focus(); },
    markLine(n) {
      const v = view.current;
      if (!v) return;
      v.dom.querySelectorAll('.hb-error-line').forEach((el) => el.classList.remove('hb-error-line'));
      if (!n || n < 1 || n > v.state.doc.lines) return;
      const pos = v.state.doc.line(n).from;
      const dom = v.domAtPos(pos).node;
      const el = dom.nodeType === 1 ? dom.closest('.cm-line') : dom.parentElement?.closest('.cm-line');
      el?.classList.add('hb-error-line');
    },
  }));

  const langExt = (n) => { const m = modeFor(n); return m === 'dockerfile' ? dockerfileMode : m === 'yaml' ? yamlMode : []; };

  useEffect(() => {
    const state = EditorState.create({
      doc: value,
      extensions: [
        keymap.of([{ key: 'Mod-Enter', run: () => { handlers.current.onSubmit?.(); return true; } }]),
        basicSetup,
        keymap.of([indentWithTab]),
        indentUnit.of('  '),
        EditorState.tabSize.of(2),
        lang.current.of(langExt(name)),
        ro.current.of([EditorState.readOnly.of(!!readOnly), EditorView.editable.of(!readOnly)]),
        theme,
        syntaxHighlighting(highlight),
        EditorView.updateListener.of((u) => {
          if (u.docChanged) {
            u.view.dom.querySelectorAll('.hb-error-line').forEach((el) => el.classList.remove('hb-error-line'));
            handlers.current.onChange?.(u.state.doc.toString());
            if (handlers.current.sound) sfx.key();
          }
        }),
        EditorView.contentAttributes.of({ 'aria-label': `${name} editor`, spellcheck: 'false', autocapitalize: 'off', autocorrect: 'off' }),
      ],
    });
    view.current = new EditorView({ state, parent: host.current });
    return () => { view.current?.destroy(); view.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const v = view.current;
    if (!v) return;
    v.dispatch({ effects: [lang.current.reconfigure(langExt(name)), ro.current.reconfigure([EditorState.readOnly.of(!!readOnly), EditorView.editable.of(!readOnly)])] });
  }, [name, readOnly]);

  useEffect(() => {
    const v = view.current;
    if (!v) return;
    const cur = v.state.doc.toString();
    if (cur !== value) v.dispatch({ changes: { from: 0, to: cur.length, insert: value } });
  }, [value]);

  return <div className="hb-editor" ref={host} />;
});

export default FileEditor;
