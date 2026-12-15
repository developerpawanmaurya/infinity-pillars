import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { sfx } from '../audio.js';

const GIT_CMDS = ['add', 'bisect', 'blame', 'branch', 'checkout', 'cherry-pick', 'clean', 'commit', 'config', 'diff', 'fetch', 'init', 'log', 'merge', 'mv', 'pull', 'push', 'rebase', 'reflog', 'remote', 'reset', 'restore', 'rev-parse', 'revert', 'rm', 'show', 'stash', 'status', 'switch', 'tag'];
const SHELL_CMDS = ['git', 'ls', 'cat', 'echo', 'touch', 'rm', 'clear', 'help', 'hint'];

export function promptFor(repo) {
  const s = repo.s;
  if (!s.initialized) return { where: '~', state: '' };
  const where = s.head.branch || `(${(s.head.detached || '').slice(0, 7)}…)`;
  let state = '';
  if (s.op?.kind === 'merge') state = 'MERGING';
  else if (s.op?.kind === 'rebase') state = `REBASE ${s.op.done + 1}/${s.op.total}`;
  else if (s.op?.kind === 'cherry-pick') state = 'CHERRY-PICKING';
  else if (s.op?.kind === 'revert') state = 'REVERTING';
  else if (s.bisect) state = 'BISECTING';
  return { where, state };
}

function completions(repo, before) {
  const toks = before.split(/\s+/);
  const cur = toks[toks.length - 1];
  let pool;
  if (toks.length === 1) pool = SHELL_CMDS;
  else if (toks[0] === 'git' && toks.length === 2) pool = GIT_CMDS;
  else {
    const s = repo.s;
    pool = [...Object.keys(s.branches), ...Object.keys(s.remoteRefs), ...Object.keys(s.tags), ...Object.keys(s.work), 'HEAD', 'origin'];
  }
  return { cur, hits: [...new Set(pool)].filter((p) => p.startsWith(cur) && p !== cur).sort() };
}

const Terminal = forwardRef(function Terminal({ repo, version, lines, onRun, sound, disabled, placeholder, chips = [] }, ref) {
  const [value, setValue] = useState('');
  const [hIdx, setHIdx] = useState(-1);
  const [suggest, setSuggest] = useState([]);
  const input = useRef(null);
  const scroller = useRef(null);
  const history = useMemo(() => lines.filter((l) => l.cmd).map((l) => l.text), [lines]);
  const { where, state } = promptFor(repo);

  useImperativeHandle(ref, () => ({
    insert(text) {
      setValue((v) => (v && !v.endsWith(' ') ? `${v} ${text}` : `${v}${text}`));
      setTimeout(() => input.current?.focus(), 0);
    },
    focus() { input.current?.focus(); },
  }));

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines.length, version]);

  const submit = () => {
    const line = value.trim();
    setSuggest([]);
    if (!line) return;
    if (sound) sfx.enter();
    setValue('');
    setHIdx(-1);
    onRun(line);
  };

  const onKey = (e) => {
    if (e.key === 'Enter') { e.preventDefault(); submit(); return; }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!history.length) return;
      const i = hIdx === -1 ? history.length - 1 : Math.max(0, hIdx - 1);
      setHIdx(i); setValue(history[i]);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (hIdx === -1) return;
      const i = hIdx + 1;
      if (i >= history.length) { setHIdx(-1); setValue(''); } else { setHIdx(i); setValue(history[i]); }
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const { cur, hits } = completions(repo, value);
      if (hits.length === 1) { setValue(value.slice(0, value.length - cur.length) + hits[0] + ' '); setSuggest([]); } else setSuggest(hits.slice(0, 12));
      return;
    }
    if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); onRun('clear'); return; }
    if (sound && e.key.length === 1) sfx.key();
  };

  return (
    <div className="tm-term" onClick={(e) => { if (!window.getSelection()?.toString() && e.target.tagName !== 'BUTTON') input.current?.focus(); }}>
      <div className="tm-term-bar">
        <span className="tm-term-dots"><i /><i /><i /></span>
        <span className="tm-term-title">dispatch · /prime-timeline</span>
        {state && <span className="tm-term-state">{state}</span>}
      </div>
      <div className="tm-term-out" ref={scroller} aria-live="polite">
        {lines.map((l, i) => (l.cmd ? (
          <div key={i} className="tm-term-line is-cmd"><span className="tm-term-ps">{l.where || '~'}{l.state ? <em> {l.state}</em> : null} $</span> {l.text}{l.via === 'map' && <span className="tm-via">via map</span>}</div>
        ) : (
          <div key={i} className={`tm-term-line tone-${l.tone || 'plain'}`}>{l.text || ' '}</div>
        )))}
      </div>
      {suggest.length > 0 && (
        <div className="tm-term-suggest">{suggest.map((s) => <button key={s} onClick={() => { const { cur } = completions(repo, value); setValue(value.slice(0, value.length - cur.length) + s + ' '); setSuggest([]); input.current?.focus(); }}>{s}</button>)}</div>
      )}
      <div className="tm-term-in">
        <label htmlFor="tm-term-input" className="tm-term-ps">{where}{state ? <em> {state}</em> : null} $</label>
        <input
          id="tm-term-input"
          ref={input}
          value={value}
          disabled={disabled}
          placeholder={placeholder || 'type a command, e.g. git status'}
          onChange={(e) => { setValue(e.target.value); setSuggest([]); }}
          onKeyDown={onKey}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck="false"
          aria-label="Terminal input"
        />
        <button className="tm-term-run" onClick={submit} disabled={disabled} aria-label="Run command">⏎</button>
      </div>
      {chips.length > 0 && (
        <div className="tm-term-chips">
          {chips.map((c) => (
            <button key={c} onClick={() => { setValue(c.replace(/<[^>]+>/g, '').replace(/\s+$/, '') + (/<[^>]+>/.test(c) ? ' ' : '')); input.current?.focus(); }} title="Put this in the terminal">{c}</button>
          ))}
        </div>
      )}
    </div>
  );
});

export default Terminal;
