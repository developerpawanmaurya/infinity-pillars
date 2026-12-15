import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Ansi, Dymo, Lamp } from './Bits.jsx';
import { normalize } from '../engine/vfs.js';
import { COMMANDS } from '../engine/commands.js';
import { BUILTINS } from '../engine/shell.js';
import { sfx } from '../audio.js';

let uid = 0;
const nid = () => { uid += 1; return uid; };
const MAX_LINES = 1200;

function Prompt({ p }) {
  if (!p) return <span className="t-ps2">&gt; </span>;
  return (
    <span className="t-ps1">
      <span className={p.sigil === '#' ? 't-user-root' : 't-user'}>{p.user}@{p.host}</span>
      <span className="t-colon">:</span>
      <span className="t-path">{p.path}</span>
      <span className="t-sigil">{p.sigil}</span>{' '}
    </span>
  );
}

// Complete the word before the cursor: commands for the first word, paths otherwise.
function complete(sh, before) {
  const m = /(^|[\s|;&<>])([^\s|;&<>]*)$/.exec(before);
  const word = m ? m[2] : '';
  const head = before.slice(0, before.length - word.length);
  const seg = head.replace(/^.*(\|\||&&|[|;&])/, '').trim();
  const isCmd = (seg === '' || seg === 'sudo' || seg === 'which' || seg === 'man') && !word.includes('/') && !word.startsWith('.') && !word.startsWith('~');
  let options;
  let base = word;
  let prefix = '';
  if (isCmd) {
    options = [...new Set([...Object.keys(COMMANDS), ...BUILTINS, ...Object.keys(sh.aliases)])].filter((c) => c.startsWith(word) && /^[a-z]/.test(c)).sort().map((c) => ({ name: c, dir: false }));
  } else {
    const slash = word.lastIndexOf('/');
    prefix = slash >= 0 ? word.slice(0, slash + 1) : '';
    base = slash >= 0 ? word.slice(slash + 1) : word;
    let dirPath = prefix || '.';
    if (dirPath.startsWith('~')) dirPath = sh.vars.HOME + dirPath.slice(1);
    const dir = sh.vfs.get(normalize(dirPath, sh.cwd));
    if (!dir || dir.t !== 'd') return null;
    options = Object.keys(dir.ch).filter((n) => n.startsWith(base) && (base.startsWith('.') || !n.startsWith('.'))).sort().map((n) => {
      const node = sh.vfs.get(normalize(`${dirPath}/${n}`, sh.cwd));
      return { name: n, dir: node?.t === 'd' };
    });
  }
  if (!options.length) return null;
  if (options.length === 1) {
    const o = options[0];
    return { text: head + prefix + o.name + (o.dir ? '/' : ' '), list: null };
  }
  let common = options[0].name;
  for (const o of options) { while (!o.name.startsWith(common)) common = common.slice(0, -1); }
  return { text: head + prefix + common, list: common.length > base.length ? null : options.map((o) => o.name + (o.dir ? '/' : '')) };
}

const Terminal = forwardRef(function Terminal({ sh, onCommand, onTab, onNano, sound, banner = [], className = '', locked = false, title }, ref) {
  const [lines, setLines] = useState(() => banner.map((t) => ({ id: nid(), kind: 'sys', text: t })));
  const [input, setInput] = useState('');
  const [buffer, setBuffer] = useState('');
  const [, force] = useState(0);
  const histIdx = useRef(null);
  const draft = useRef('');
  const inputRef = useRef(null);
  const scrollRef = useRef(null);
  const lastTab = useRef(0);
  const [alarm, setAlarm] = useState(false);

  const push = useCallback((items) => {
    setLines((ls) => {
      const next = [...ls, ...items];
      return next.length > MAX_LINES ? next.slice(next.length - MAX_LINES) : next;
    });
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines, input]);

  const exec = useCallback((typed) => {
    const full = buffer ? `${buffer}\n${typed}` : typed;
    const promptNow = buffer ? null : sh.prompt;
    const echo = { id: nid(), kind: 'cmd', prompt: promptNow, text: typed };
    const res = sh.run(full);
    if (res.incomplete) {
      push([echo]);
      setBuffer(full);
      return;
    }
    setBuffer('');
    const out = res.chunks.map((c) => ({ id: nid(), kind: c.stream, text: c.text }));
    if (res.clear) setLines(out); else push([echo, ...out]);
    if (sound) (res.code && res.code !== 0 && res.err ? sfx.error : sfx.enter)();
    if (res.code && res.err) { setAlarm(true); setTimeout(() => setAlarm(false), 520); }
    if (res.interactive && onNano) onNano(res.interactive);
    onCommand?.(full, res);
    force((n) => n + 1);
  }, [buffer, sh, push, onCommand, onNano, sound]);

  useImperativeHandle(ref, () => ({
    type: (text) => { setInput(text); setTimeout(() => { inputRef.current?.focus(); const l = text.length; inputRef.current?.setSelectionRange(l, l); }, 0); },
    run: (text) => exec(text),
    print: (text, kind = 'sys') => push([{ id: nid(), kind, text }]),
    focus: () => inputRef.current?.focus(),
    clear: () => setLines([]),
    refresh: () => force((n) => n + 1),
  }), [exec, push]);

  const onKey = (e) => {
    if (locked) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      const v = input;
      setInput('');
      histIdx.current = null;
      exec(v);
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const pos = e.currentTarget.selectionStart ?? input.length;
      const before = input.slice(0, pos);
      const r = complete(sh, before);
      onTab?.();
      if (!r) { if (sound) sfx.error(); return; }
      if (r.list) {
        const now = Date.now();
        if (now - lastTab.current < 900 || r.text === before) {
          push([{ id: nid(), kind: 'cmd', prompt: sh.prompt, text: input }, { id: nid(), kind: 'out', text: `${r.list.join('   ')}\n` }]);
        }
        lastTab.current = now;
      }
      const next = r.text + input.slice(pos);
      setInput(next);
      setTimeout(() => inputRef.current?.setSelectionRange(r.text.length, r.text.length), 0);
      return;
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const h = sh.history;
      if (!h.length) return;
      if (histIdx.current === null) { draft.current = input; histIdx.current = h.length; }
      histIdx.current = Math.max(0, Math.min(h.length, histIdx.current + (e.key === 'ArrowUp' ? -1 : 1)));
      setInput(histIdx.current === h.length ? draft.current : h[histIdx.current]);
      return;
    }
    if (e.ctrlKey && (e.key === 'l' || e.key === 'L')) { e.preventDefault(); setLines([]); return; }
    if (e.ctrlKey && (e.key === 'c' || e.key === 'C')) {
      if (window.getSelection()?.toString()) return;
      e.preventDefault();
      push([{ id: nid(), kind: 'cmd', prompt: buffer ? null : sh.prompt, text: `${input}^C` }]);
      setInput(''); setBuffer('');
      return;
    }
    if (e.ctrlKey && (e.key === 'u' || e.key === 'U')) { e.preventDefault(); setInput(''); return; }
    if (sound && e.key.length === 1) sfx.key();
  };

  return (
    <div className={`gh-term gh-hw gh-term-frame${alarm ? ' is-alarm' : ''} ${className}`} onMouseUp={() => { if (!window.getSelection()?.toString()) inputRef.current?.focus(); }}>
      <div className="gh-term-bar">
        <Dymo>{title || 'Main terminal · tty1'}</Dymo>
        <span className="gh-term-title" />
        <span className="gh-term-hint">Tab completes · ↑↓ history · Ctrl+L clears</span>
        <Lamp state={alarm ? 'red' : locked ? 'green' : 'amber'} />
      </div>
      <div className="gh-term-glass gh-crt">
        <div className="gh-term-scroll" ref={scrollRef}>
          {lines.map((l) => (
            <div key={l.id} className={`t-line t-${l.kind}`}>
              {l.kind === 'cmd' ? <><Prompt p={l.prompt} /><span className="t-typed">{l.text}</span></> : <Ansi text={l.text} />}
            </div>
          ))}
          <label className="t-line t-input-row">
            {!locked && <Prompt p={buffer ? null : sh.prompt} />}
            <input
              ref={inputRef}
              className="t-input"
              value={input}
              onChange={(e) => { setInput(e.target.value); histIdx.current = null; }}
              onKeyDown={onKey}
              disabled={locked}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              autoComplete="off"
              aria-label="Terminal input"
            />
          </label>
        </div>
      </div>
    </div>
  );
});

export default Terminal;
