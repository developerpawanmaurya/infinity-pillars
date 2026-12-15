import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { EditorView, basicSetup } from 'codemirror';
import { keymap, Decoration } from '@codemirror/view';
import { EditorState, Prec, StateEffect, StateField } from '@codemirror/state';
import { indentWithTab } from '@codemirror/commands';
import { python } from '@codemirror/lang-python';
import { HighlightStyle, indentUnit, syntaxHighlighting } from '@codemirror/language';
import { tags as t } from '@lezer/highlight';
import { sfx } from '../audio.js';

// Iron-gall ink on vellum: keywords in vermilion, strings in verdigris,
// numbers in lapis, definitions in gold, comments in faded sepia.
const inkTheme = EditorView.theme({
  '&': { color: '#2B1D12', backgroundColor: 'transparent', fontSize: '15px', height: '100%' },
  '.cm-scroller': { fontFamily: '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace', lineHeight: '1.75' },
  '.cm-content': { caretColor: '#C2412D', padding: '12px 0' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: '#C2412D', borderLeftWidth: '2px' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': { backgroundColor: 'rgba(201, 150, 46, 0.28) !important' },
  '.cm-gutters': { backgroundColor: 'transparent', color: '#A8916D', border: 'none', fontFamily: '"IM Fell English", Georgia, serif', fontStyle: 'italic' },
  '.cm-lineNumbers .cm-gutterElement': { padding: '0 10px 0 12px' },
  '.cm-activeLine': { backgroundColor: 'rgba(201, 150, 46, 0.08)' },
  '.cm-activeLineGutter': { backgroundColor: 'transparent', color: '#C2412D' },
  '.cm-foldGutter .cm-gutterElement': { color: '#C9B48E' },
  '.cm-tooltip': { backgroundColor: '#F4EAD3', border: '1px solid #2B1D12', color: '#2B1D12', borderRadius: '3px', boxShadow: '3px 4px 0 rgba(43,29,18,0.15)' },
  '.cm-tooltip-autocomplete > ul > li[aria-selected]': { backgroundColor: '#2B1D12', color: '#F4EAD3' },
  '.cm-matchingBracket': { backgroundColor: 'rgba(63, 138, 122, 0.2)', outline: 'none' },
  '&.cm-focused': { outline: 'none' },
  '.cm-line.at-error-line': { backgroundColor: 'rgba(194, 65, 45, 0.12)', boxShadow: 'inset 3px 0 0 #C2412D' },
  '.cm-line.at-step-line': { backgroundColor: 'rgba(201, 150, 46, 0.22)', boxShadow: 'inset 3px 0 0 #B8862B' },
}, { dark: false });

const inkHighlight = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.definitionKeyword, t.moduleKeyword], color: '#B3361F', fontWeight: '600' },
  { tag: [t.operatorKeyword, t.operator], color: '#7B3F6E' },
  { tag: [t.string, t.special(t.string)], color: '#2E7566' },
  { tag: [t.number, t.bool, t.null], color: '#2E4F8F', fontWeight: '600' },
  { tag: [t.lineComment, t.blockComment], color: '#9C8663', fontStyle: 'italic' },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: '#6E4A1E' },
  { tag: [t.definition(t.variableName), t.definition(t.propertyName)], color: '#9A6A12', fontWeight: '600' },
  { tag: [t.className, t.typeName], color: '#7B3F6E', fontWeight: '600' },
  { tag: [t.self], color: '#7B3F6E', fontStyle: 'italic' },
  { tag: [t.name, t.variableName, t.propertyName], color: '#2B1D12' },
  { tag: t.punctuation, color: '#6B5640' },
]);

// Line highlights (the error line, and the line the hourglass is on) kept as
// CodeMirror decorations so they survive re-rendering.
const setMarks = StateEffect.define();
const marksField = StateField.define({
  create: () => Decoration.none,
  update(deco, tr) {
    let d = deco.map(tr.changes);
    for (const e of tr.effects) if (e.is(setMarks)) d = e.value;
    if (tr.docChanged) d = Decoration.none;
    return d;
  },
  provide: (f) => EditorView.decorations.from(f),
});

const PyEditor = forwardRef(function PyEditor({ value, onChange, onRun, onCast, sound, label = 'Python editor' }, ref) {
  const host = useRef(null);
  const view = useRef(null);
  const handlers = useRef({ onChange, onRun, onCast, sound });
  handlers.current = { onChange, onRun, onCast, sound };

  const marks = useRef({ error: null, step: null });
  const applyMarks = () => {
    const v = view.current;
    if (!v) return;
    const ranges = [];
    const { error, step } = marks.current;
    const add = (n, cls) => { if (n && n >= 1 && n <= v.state.doc.lines) ranges.push(Decoration.line({ class: cls }).range(v.state.doc.line(n).from)); };
    add(step, 'at-step-line');
    if (error !== step) add(error, 'at-error-line');
    ranges.sort((a, b) => a.from - b.from);
    v.dispatch({ effects: setMarks.of(Decoration.set(ranges)) });
  };

  useImperativeHandle(ref, () => ({
    focus() { view.current?.focus(); },
    getValue() { return view.current?.state.doc.toString() ?? ''; },
    markLine(n) { marks.current.error = n || null; applyMarks(); },
    markStep(n) { marks.current.step = n || null; applyMarks(); },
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
        inkTheme,
        syntaxHighlighting(inkHighlight),
        marksField,
        EditorView.updateListener.of((u) => {
          if (u.docChanged) {
            marks.current = { error: null, step: null };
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
