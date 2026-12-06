import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { EditorView, basicSetup } from 'codemirror';
import { keymap } from '@codemirror/view';
import { EditorState, Prec } from '@codemirror/state';
import { indentWithTab } from '@codemirror/commands';
import { javascript } from '@codemirror/lang-javascript';
import { HighlightStyle, indentUnit, syntaxHighlighting } from '@codemirror/language';
import { tags as t } from '@lezer/highlight';
import { sfx } from '../audio.js';

const neonTheme = EditorView.theme({
  '&': { color: '#E6E8FF', backgroundColor: 'transparent', fontSize: '14.5px', height: '100%' },
  '.cm-scroller': { fontFamily: '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace', lineHeight: '1.65' },
  '.cm-content': { caretColor: '#7DF9FF', padding: '12px 0' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: '#7DF9FF', borderLeftWidth: '2px' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': { backgroundColor: 'rgba(125, 249, 255, 0.2) !important' },
  '.cm-gutters': { backgroundColor: 'transparent', color: '#4c5080', border: 'none' },
  '.cm-activeLine': { backgroundColor: 'rgba(125, 249, 255, 0.05)' },
  '.cm-activeLineGutter': { backgroundColor: 'transparent', color: '#7DF9FF' },
  '.cm-tooltip': { backgroundColor: '#14162e', border: '1px solid #2c2f5c', color: '#E6E8FF' },
  '.cm-tooltip-autocomplete > ul > li[aria-selected]': { backgroundColor: '#FF4FD8', color: '#fff' },
  '.cm-matchingBracket': { backgroundColor: 'rgba(255, 225, 79, 0.18)', outline: 'none' },
  '&.cm-focused': { outline: 'none' },
  '.cm-line.bs-error-line': { backgroundColor: 'rgba(255, 92, 122, 0.14)', boxShadow: 'inset 3px 0 0 #FF5C7A' },
}, { dark: true });

const neonHighlight = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.definitionKeyword, t.moduleKeyword, t.modifier], color: '#FF7AE0', fontWeight: '600' },
  { tag: [t.operatorKeyword, t.operator], color: '#9AA4FF' },
  { tag: [t.string, t.special(t.string)], color: '#B4F98A' },
  { tag: [t.number, t.bool, t.null, t.atom], color: '#FFB86B' },
  { tag: [t.lineComment, t.blockComment], color: '#5f648f', fontStyle: 'italic' },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: '#7DF9FF' },
  { tag: [t.definition(t.variableName), t.definition(t.propertyName)], color: '#FFE14F' },
  { tag: [t.className, t.typeName], color: '#FFA8E8' },
  { tag: [t.self], color: '#FF7AE0', fontStyle: 'italic' },
  { tag: [t.propertyName], color: '#C8D0FF' },
  { tag: [t.name, t.variableName], color: '#E6E8FF' },
  { tag: [t.punctuation, t.bracket], color: '#8d92c4' },
]);

const JsEditor = forwardRef(function JsEditor({ value, onChange, onRun, onShip, sound, label = 'JavaScript editor' }, ref) {
  const host = useRef(null);
  const view = useRef(null);
  const handlers = useRef({ onChange, onRun, onShip, sound });
  handlers.current = { onChange, onRun, onShip, sound };

  useImperativeHandle(ref, () => ({
    focus() { view.current?.focus(); },
    getValue() { return view.current?.state.doc.toString() ?? ''; },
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
