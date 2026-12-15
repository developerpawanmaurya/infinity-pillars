import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { EditorView, basicSetup } from 'codemirror';
import { keymap } from '@codemirror/view';
import { EditorState, Prec } from '@codemirror/state';
import { indentWithTab } from '@codemirror/commands';
import { javascript } from '@codemirror/lang-javascript';
import { HighlightStyle, indentUnit, syntaxHighlighting } from '@codemirror/language';
import { tags as t } from '@lezer/highlight';
import { sfx } from '../audio.js';

// A printed notepad: cream paper, navy ink, riso spot colours for syntax.
const neonTheme = EditorView.theme({
  '&': { color: '#1d1a2b', backgroundColor: 'transparent', fontSize: '14.5px', height: '100%' },
  '.cm-scroller': { fontFamily: '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace', lineHeight: '1.75' },
  '.cm-content': { caretColor: '#ff48b0', padding: '12px 0' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: '#ff48b0', borderLeftWidth: '3px' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': { backgroundColor: 'rgba(255, 232, 0, 0.55) !important' },
  '.cm-gutters': { backgroundColor: 'transparent', color: '#b3a88f', border: 'none', borderRight: '2px solid rgba(241, 80, 96, 0.45)' },
  '.cm-lineNumbers .cm-gutterElement': { padding: '0 10px 0 12px' },
  '.cm-activeLine': { backgroundColor: 'rgba(0, 120, 191, 0.07)' },
  '.cm-activeLineGutter': { backgroundColor: 'transparent', color: '#1d1a2b' },
  '.cm-tooltip': { backgroundColor: '#fffaf0', border: '2px solid #1d1a2b', color: '#1d1a2b', boxShadow: '4px 4px 0 #1d1a2b' },
  '.cm-tooltip-autocomplete > ul > li[aria-selected]': { backgroundColor: '#ff48b0', color: '#fff' },
  '.cm-matchingBracket': { backgroundColor: 'rgba(255, 232, 0, 0.6)', outline: 'none' },
  '&.cm-focused': { outline: 'none' },
  '.cm-line.bs-error-line': { backgroundColor: 'rgba(241, 80, 96, 0.16)', boxShadow: 'inset 4px 0 0 #f15060' },
}, { dark: false });

const neonHighlight = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.definitionKeyword, t.moduleKeyword, t.modifier], color: '#d6247f', fontWeight: '700' },
  { tag: [t.operatorKeyword, t.operator], color: '#5a5470' },
  { tag: [t.string, t.special(t.string)], color: '#00804a' },
  { tag: [t.number, t.bool, t.null, t.atom], color: '#d9480f' },
  { tag: [t.lineComment, t.blockComment], color: '#9c917a', fontStyle: 'italic' },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: '#0062a3', fontWeight: '600' },
  { tag: [t.definition(t.variableName), t.definition(t.propertyName)], color: '#6a3fb5' },
  { tag: [t.className, t.typeName], color: '#b8336a', fontWeight: '600' },
  { tag: [t.self], color: '#d6247f', fontStyle: 'italic' },
  { tag: [t.propertyName], color: '#2f4f8f' },
  { tag: [t.name, t.variableName], color: '#1d1a2b' },
  { tag: [t.punctuation, t.bracket], color: '#6d6580' },
]);

const JsEditor = forwardRef(function JsEditor({ value, onChange, onRun, onShip, sound, label = 'JavaScript editor' }, ref) {
  const host = useRef(null);
  const view = useRef(null);
  const handlers = useRef({ onChange, onRun, onShip, sound });
  handlers.current = { onChange, onRun, onShip, sound };

  useImperativeHandle(ref, () => ({
    focus() { view.current?.focus(); },
    getValue() { return view.current?.state.doc.toString() ?? ''; },
    // Put text at the cursor (or over the selection) and keep typing after it.
    insert(text) {
      const v = view.current;
      if (!v) return;
      const { from, to } = v.state.selection.main;
      v.dispatch({ changes: { from, to, insert: text }, selection: { anchor: from + text.length }, scrollIntoView: true });
      v.focus();
    },
    markLine(n) {
      const v = view.current;
      if (!v) return;
      v.dom.querySelectorAll('.bs-error-line').forEach((el) => el.classList.remove('bs-error-line'));
      if (!n || n < 1 || n > v.state.doc.lines) return;
      const line = v.state.doc.line(n);
      const dom = v.domAtPos(line.from).node;
      const el = dom.nodeType === 1 ? dom.closest('.cm-line') : dom.parentElement?.closest('.cm-line');
      el?.classList.add('bs-error-line');
    },
  }));

  useEffect(() => {
    const runKeys = Prec.highest(keymap.of([
      { key: 'Mod-Shift-Enter', run: () => { handlers.current.onShip?.(); return true; } },
      { key: 'Mod-Enter', run: () => { handlers.current.onRun?.(); return true; } },
    ]));
    const state = EditorState.create({
      doc: value,
      extensions: [
        runKeys,
        basicSetup,
        keymap.of([indentWithTab]),
        indentUnit.of('  '),
        EditorState.tabSize.of(2),
        javascript(),
        neonTheme,
        syntaxHighlighting(neonHighlight),
        EditorView.updateListener.of((u) => {
          if (u.docChanged) {
            u.view.dom.querySelectorAll('.bs-error-line').forEach((el) => el.classList.remove('bs-error-line'));
            handlers.current.onChange?.(u.state.doc.toString());
            if (handlers.current.sound) sfx.key();
          }
        }),
        EditorView.contentAttributes.of({ 'aria-label': label, spellcheck: 'false', autocapitalize: 'off', autocorrect: 'off' }),
      ],
    });
    view.current = new EditorView({ state, parent: host.current });
    return () => { view.current?.destroy(); view.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const v = view.current;
    if (!v) return;
    const cur = v.state.doc.toString();
    if (cur !== value) v.dispatch({ changes: { from: 0, to: cur.length, insert: value } });
  }, [value]);

  return <div className="bs-editor" ref={host} />;
});

export default JsEditor;
