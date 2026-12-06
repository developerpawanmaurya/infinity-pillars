import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { tokenize, groupHue } from '../engine/explain.js';
import { PatternTokens } from './Bits.jsx';
import { sfx } from '../audio.js';

const FLAG_INFO = {
  g: 'global: find every match',
  i: 'ignore case',
  m: 'multiline: ^ and $ work per line',
  s: 'dotAll: . also matches line breaks',
  u: 'unicode: enables \\p{…}',
};

// A textarea with a coloured copy of the pattern drawn underneath it, so the
// learner types into real syntax highlighting. Enter transmits.
export function PatternInput({ value, onChange, onSubmit, flags, onFlags, sound, autoFocus, placeholder = 'type a pattern', label = 'Pattern', forcedG = false }) {
  const ta = useRef(null);
  const under = useRef(null);
  useLayoutEffect(() => {
    const el = ta.current;
    if (!el) return;
    el.style.height = '0px';
    el.style.height = `${el.scrollHeight}px`;
    if (under.current) under.current.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return (
    <div className="cr-pattern">
      <div className="cr-pattern-row">
        <span className="cr-slash" aria-hidden="true">/</span>
        <div className="cr-pattern-box">
          <pre ref={under} className="cr-pattern-under" aria-hidden="true"><PatternTokens pattern={value} />{'​'}</pre>
          <textarea
            ref={ta}
            className="cr-pattern-ta"
            value={value}
            rows={1}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            aria-label={label}
            placeholder={placeholder}
            autoFocus={autoFocus}
            onChange={(e) => { onChange(e.target.value.replace(/\n/g, '')); if (sound) sfx.key(); }}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onSubmit?.(); } }}
          />
        </div>
        <span className="cr-slash" aria-hidden="true">/</span>
        <div className="cr-flags" role="group" aria-label="Flags">
          {Object.keys(FLAG_INFO).map((f) => {
            const on = flags.includes(f) || (f === 'g' && forcedG);
            return (
              <button
                key={f}
                type="button"
                className={`cr-flag${on ? ' on' : ''}${f === 'g' && forcedG ? ' forced' : ''}`}
                title={f === 'g' && forcedG ? 'Extract mode always scans for every match' : FLAG_INFO[f]}
                aria-pressed={on}
                onClick={() => {
                  if (f === 'g' && forcedG) return;
                  if (sound) sfx.blip(on ? 0 : 2);
                  onFlags(on ? flags.replace(f, '') : flags + f);
                }}
              >{f}</button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function ReplaceInput({ value, onChange, onSubmit, sound }) {
  return (
    <div className="cr-replace-row">
      <span className="cr-arrow" aria-hidden="true">→</span>
      <input
        className="cr-replace"
        value={value}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        aria-label="Replacement"
        placeholder="replacement (empty deletes)  ·  $1  $&  $<name>"
        onChange={(e) => { onChange(e.target.value); if (sound) sfx.key(); }}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onSubmit?.(); } }}
      />
    </div>
  );
}

// The X-ray: every token of the pattern, explained.
export function XRay({ pattern, compact }) {
  const toks = useMemo(() => tokenize(pattern), [pattern]);
  if (!pattern) return <div className="cr-xray cr-dim">Type a pattern and its parts are explained here.</div>;
  return (
    <ol className={`cr-xray${compact ? ' compact' : ''}`}>
      {toks.map((t, i) => (
        <li key={i} style={{ paddingLeft: `${t.depth * 14}px` }} className={t.kind === 'error' ? 'err' : ''}>
          <code className={`cr-tk cr-tk--${t.kind}${t.kind === 'group' || t.kind === 'look' ? ` cr-gh${groupHue(t.group)}` : ''}`}>{t.text || '∅'}</code>
          <span>{t.desc}</span>
        </li>
      ))}
    </ol>
  );
}
