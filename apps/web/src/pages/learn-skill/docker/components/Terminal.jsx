import React, { useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import { sfx } from '../audio.js';

const COMMON = {
  docker: ['run', 'ps', 'logs', 'stop', 'start', 'restart', 'rm', 'exec', 'images', 'pull', 'build', 'tag', 'push', 'login', 'network', 'volume', 'inspect', 'history', 'rmi', 'system', 'container', 'compose', 'update', 'top'],
  kubectl: ['apply', 'get', 'describe', 'delete', 'logs', 'exec', 'scale', 'rollout', 'set', 'expose', 'create', 'port-forward', 'autoscale', 'auth', 'config', 'label', 'top', 'run'],
  compose: ['up', 'down', 'ps', 'logs', 'exec', 'restart', 'build', 'config'],
  rollout: ['status', 'history', 'undo', 'restart'],
  get: ['pods', 'deployments', 'services', 'endpoints', 'replicasets', 'nodes', 'namespaces', 'configmaps', 'secrets', 'ingress', 'hpa', 'pvc', 'statefulsets', 'jobs', 'cronjobs', 'events', 'all'],
  harbor: ['storm', 'surge', 'calm'],
};

// The dock terminal: scrollback, a prompt with history (↑/↓) and Tab completion.
const Terminal = forwardRef(function Terminal({ lines, onRun, sound, completions = [], busy, banner }, ref) {
  const [input, setInput] = useState('');
  const [hIdx, setHIdx] = useState(-1);
  const [past, setPast] = useState([]);
  const scroller = useRef(null);
  const inputRef = useRef(null);

  useImperativeHandle(ref, () => ({
    focus() { inputRef.current?.focus(); },
    type(text) { setInput(text); inputRef.current?.focus(); },
  }));

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines]);

  const submit = () => {
    const text = input;
    if (!text.trim()) { onRun(''); return; }
    setPast((p) => [...p.filter((x) => x !== text), text].slice(-60));
    setHIdx(-1);
    setInput('');
    onRun(text);
  };

  const complete = () => {
    const parts = input.split(/\s+/);
    const last = parts[parts.length - 1];
    const prev = parts[parts.length - 2];
    let pool = [];
    if (parts.length === 1) pool = ['docker', 'kubectl', 'curl', 'harbor', 'cat', 'ls', 'touch', 'clear', 'help', 'history'];
    else if (prev === 'docker') pool = COMMON.docker;
    else if (prev === 'kubectl' || prev === 'k') pool = COMMON.kubectl;
    else if (prev === 'compose') pool = COMMON.compose;
    else if (prev === 'rollout') pool = COMMON.rollout;
    else if (prev === 'get' || prev === 'describe') pool = COMMON.get;
    else if (prev === 'harbor') pool = COMMON.harbor;
    pool = [...pool, ...completions];
    const hits = [...new Set(pool)].filter((x) => x.startsWith(last));
    if (hits.length === 1) { parts[parts.length - 1] = hits[0]; setInput(`${parts.join(' ')} `); return; }
    if (hits.length > 1) {
      let common = hits[0];
      for (const h of hits) while (!h.startsWith(common)) common = common.slice(0, -1);
      if (common.length > last.length) { parts[parts.length - 1] = common; setInput(parts.join(' ')); }
    }
  };

  const onKey = (e) => {
    if (e.key === 'Enter') { e.preventDefault(); if (sound) sfx.enter(); submit(); return; }
    if (e.key === 'Tab') { e.preventDefault(); complete(); return; }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!past.length) return;
      const i = hIdx < 0 ? past.length - 1 : Math.max(0, hIdx - 1);
      setHIdx(i); setInput(past[i]);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (hIdx < 0) return;
      const i = hIdx + 1;
      if (i >= past.length) { setHIdx(-1); setInput(''); } else { setHIdx(i); setInput(past[i]); }
      return;
    }
    if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); onRun('clear'); return; }
    if (sound && e.key.length === 1) sfx.key();
  };

  return (
    <div className="hb-term" onClick={() => { if (!window.getSelection()?.toString()) inputRef.current?.focus(); }}>
      <div className="hb-term-bar">
        <span className="hb-term-dots"><i /><i /><i /></span>
        <span>deckhand@meridian: ~/harbor</span>
        <span className="hb-term-help">Tab completes · ↑ history</span>
      </div>
      <div className="hb-term-out" ref={scroller} role="log" aria-live="polite">
        {banner && <div className="hb-l hb-l--dim">{banner}</div>}
        {lines.map((l, i) => (
          // eslint-disable-next-line react/no-array-index-key
          <div key={i} className={`hb-l${l.c ? ` hb-l--${l.c}` : ''}`}>{l.c === 'cmd' ? <><span className="hb-prompt">$ </span>{l.s}</> : l.s || ' '}</div>
        ))}
        <div className="hb-term-in">
          <span className="hb-prompt">$</span>
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKey}
            disabled={busy}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            aria-label="Terminal command"
            placeholder={lines.length ? '' : 'type a command, e.g. docker ps'}
          />
        </div>
      </div>
    </div>
  );
});

export default Terminal;
