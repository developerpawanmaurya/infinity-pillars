import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { EditorView, basicSetup } from 'codemirror';
import { keymap } from '@codemirror/view';
import { Compartment, EditorState, Prec } from '@codemirror/state';
import { sql, MySQL } from '@codemirror/lang-sql';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags as t } from '@lezer/highlight';
import { sfx } from '../audio.js';

const noirTheme = EditorView.theme({
  '&': { color: '#EDE6D6', backgroundColor: 'transparent', fontSize: '15px', height: '100%' },
  '.cm-scroller': { fontFamily: '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace', lineHeight: '1.65' },
  '.cm-content': { caretColor: '#C1272D', padding: '14px 0' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: '#C1272D', borderLeftWidth: '2px' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': { backgroundColor: 'rgba(193, 39, 45, 0.35) !important' },
  '.cm-gutters': { backgroundColor: 'transparent', color: '#5b5750', border: 'none' },
  '.cm-activeLine': { backgroundColor: 'rgba(237, 230, 214, 0.04)' },
  '.cm-activeLineGutter': { backgroundColor: 'transparent', color: '#EDE6D6' },
  '.cm-tooltip': { backgroundColor: '#17161a', border: '1px solid #3a3530', color: '#EDE6D6' },
  '.cm-tooltip-autocomplete > ul > li[aria-selected]': { backgroundColor: '#C1272D', color: '#fff' },
  '.cm-matchingBracket': { backgroundColor: 'rgba(242, 193, 78, 0.25)', outline: 'none' },
  '&.cm-focused': { outline: 'none' },
  '.cm-placeholder': { color: '#6c665c' },
}, { dark: true });

const noirHighlight = HighlightStyle.define([
  { tag: t.keyword, color: '#F2C14E', fontWeight: '600' },
  { tag: [t.operatorKeyword, t.operator], color: '#F2C14E' },
  { tag: [t.string, t.special(t.string)], color: '#9FE2BF' },
  { tag: [t.number, t.bool, t.null], color: '#FF9E64' },
  { tag: [t.lineComment, t.blockComment], color: '#6c665c', fontStyle: 'italic' },
  { tag: [t.function(t.variableName), t.standard(t.name)], color: '#7FB2FF' },
  { tag: [t.typeName], color: '#FF8FB1' },
  { tag: [t.name, t.variableName, t.propertyName], color: '#EDE6D6' },
  { tag: t.punctuation, color: '#a39d90' },
]);

const SqlEditor = forwardRef(function SqlEditor({ value, onChange, onRun, onSubmit, schema, sound }, ref) {
  const host = useRef(null);
  const view = useRef(null);
  const handlers = useRef({ onChange, onRun, onSubmit, sound });
  handlers.current = { onChange, onRun, onSubmit, sound };

  useImperativeHandle(ref, () => ({
    insert(text) {
      const v = view.current;
      if (!v) return;
      const { from, to } = v.state.selection.main;
      const before = v.state.doc.sliceString(Math.max(0, from - 1), from);
      const pad = before && !/[\s(,.]/.test(before) ? ' ' : '';
      v.dispatch({ changes: { from, to, insert: pad + text }, selection: { anchor: from + pad.length + text.length } });
      v.focus();
    },
    focus() { view.current?.focus(); },
    getValue() { return view.current?.state.doc.toString() ?? ''; },
  }));

  const language = useRef(new Compartment());
  const sqlFor = (sch) => {
    const schemaMap = {};
    (sch || []).forEach((tbl) => { schemaMap[tbl.name] = tbl.columns.map((c) => c.name); });
    return sql({ dialect: MySQL, schema: schemaMap, upperCaseKeywords: true });
  };

  // Build the editor once; the schema (for autocomplete) is swapped in when it arrives.
  useEffect(() => {
    const runKeys = Prec.highest(keymap.of([
      { key: 'Mod-Shift-Enter', run: () => { handlers.current.onSubmit?.(); return true; } },
      { key: 'Mod-Enter', run: () => { handlers.current.onRun?.(); return true; } },
    ]));
    const state = EditorState.create({
      doc: value,
      extensions: [
        runKeys,
        basicSetup,
        language.current.of(sqlFor(schema)),
        noirTheme,
        syntaxHighlighting(noirHighlight),
        EditorView.lineWrapping,
        EditorView.updateListener.of((u) => {
          if (u.docChanged) {
            handlers.current.onChange?.(u.state.doc.toString());
            if (handlers.current.sound) sfx.key();
          }
        }),
        EditorView.contentAttributes.of({ 'aria-label': 'SQL editor', spellcheck: 'false' }),
      ],
    });
    view.current = new EditorView({ state, parent: host.current });
    return () => { view.current?.destroy(); view.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    view.current?.dispatch({ effects: language.current.reconfigure(sqlFor(schema)) });
  }, [schema]);

  // Replace the document when the parent swaps in new text (new case, reset, hint).
  useEffect(() => {
    const v = view.current;
    if (!v) return;
    const cur = v.state.doc.toString();
    if (cur !== value) v.dispatch({ changes: { from: 0, to: cur.length, insert: value } });
  }, [value]);

  return <div className="dn-editor" ref={host} />;
});

export default SqlEditor;
