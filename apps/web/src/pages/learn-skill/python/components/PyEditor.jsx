import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { EditorView, basicSetup } from 'codemirror';
import { keymap } from '@codemirror/view';
import { EditorState, Prec } from '@codemirror/state';
import { indentWithTab } from '@codemirror/commands';
import { python } from '@codemirror/lang-python';
import { HighlightStyle, indentUnit, syntaxHighlighting } from '@codemirror/language';
import { tags as t } from '@lezer/highlight';
import { sfx } from '../audio.js';

const arcaneTheme = EditorView.theme({
  '&': { color: '#EDE7FF', backgroundColor: 'transparent', fontSize: '15px', height: '100%' },
  '.cm-scroller': { fontFamily: '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace', lineHeight: '1.7' },
  '.cm-content': { caretColor: '#F5C76B', padding: '14px 0' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: '#F5C76B', borderLeftWidth: '2px' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': { backgroundColor: 'rgba(245, 199, 107, 0.25) !important' },
  '.cm-gutters': { backgroundColor: 'transparent', color: '#5d5680', border: 'none' },
  '.cm-activeLine': { backgroundColor: 'rgba(167, 139, 250, 0.07)' },
  '.cm-activeLineGutter': { backgroundColor: 'transparent', color: '#F5C76B' },
  '.cm-tooltip': { backgroundColor: '#1a1530', border: '1px solid #3b3355', color: '#EDE7FF' },
  '.cm-tooltip-autocomplete > ul > li[aria-selected]': { backgroundColor: '#7C3AED', color: '#fff' },
  '.cm-matchingBracket': { backgroundColor: 'rgba(94, 234, 212, 0.2)', outline: 'none' },
  '&.cm-focused': { outline: 'none' },
  '.cm-line.at-error-line': { backgroundColor: 'rgba(248, 113, 113, 0.13)', boxShadow: 'inset 3px 0 0 #F87171' },
}, { dark: true });

const arcaneHighlight = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.definitionKeyword, t.moduleKeyword], color: '#C4B5FD', fontWeight: '600' },
  { tag: [t.operatorKeyword, t.operator], color: '#F0ABFC' },
  { tag: [t.string, t.special(t.string)], color: '#86EFAC' },
  { tag: [t.number, t.bool, t.null], color: '#FDBA74' },
  { tag: [t.lineComment, t.blockComment], color: '#6E6896', fontStyle: 'italic' },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: '#7DD3FC' },
  { tag: [t.definition(t.variableName), t.definition(t.propertyName)], color: '#F5C76B' },
  { tag: [t.className, t.typeName], color: '#F9A8D4' },
  { tag: [t.self], color: '#F0ABFC', fontStyle: 'italic' },
  { tag: [t.name, t.variableName, t.propertyName], color: '#EDE7FF' },
  { tag: t.punctuation, color: '#9d96c4' },
]);

const PyEditor = forwardRef(function PyEditor({ value, onChange, onRun, onCast, sound, label = 'Python editor' }, ref) {
  const host = useRef(null);
  const view = useRef(null);
  const handlers = useRef({ onChange, onRun, onCast, sound });
  handlers.current = { onChange, onRun, onCast, sound };

  useImperativeHandle(ref, () => ({
    focus() { view.current?.focus(); },
    getValue() { return view.current?.state.doc.toString() ?? ''; },
    markLine(n) {
      const v = view.current;
      if (!v) return;
      v.dom.querySelectorAll('.at-error-line').forEach((el) => el.classList.remove('at-error-line'));
      if (!n || n < 1 || n > v.state.doc.lines) return;
      const line = v.state.doc.line(n);
      const dom = v.domAtPos(line.from).node;
      const el = dom.nodeType === 1 ? dom.closest('.cm-line') : dom.parentElement?.closest('.cm-line');
      el?.classList.add('at-error-line');
    },
  }));

  useEffect(() => {
    const runKeys = Prec.highest(keymap.of([
      { key: 'Mod-Shift-Enter', run: () => { handlers.current.onCast?.(); return true; } },
      { key: 'Mod-Enter', run: () => { handlers.current.onRun?.(); return true; } },
    ]));
    const state = EditorState.create({
      doc: value,
      extensions: [
        runKeys,
        basicSetup,
        keymap.of([indentWithTab]),
        indentUnit.of('    '),
        EditorState.tabSize.of(4),
        python(),
        arcaneTheme,
        syntaxHighlighting(arcaneHighlight),
        EditorView.updateListener.of((u) => {
          if (u.docChanged) {
            u.view.dom.querySelectorAll('.at-error-line').forEach((el) => el.classList.remove('at-error-line'));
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

  return <div className="at-editor" ref={host} />;
});

export default PyEditor;
