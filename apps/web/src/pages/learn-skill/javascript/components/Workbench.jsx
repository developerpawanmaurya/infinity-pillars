import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, Rocket, RotateCcw, Lightbulb, BookOpen, ClipboardList, Copy, Loader2, Check, X as XIcon, Eye, Terminal, ListChecks, Lock, RefreshCw } from 'lucide-react';
import JsEditor from './JsEditor.jsx';
import { Patch, Typed } from './Bits.jsx';
import { levelXp, pageFor } from '../data/shops.js';
import { runInFrame } from '../engine/runner.js';
import { explainError } from '../engine/explain.js';
import { sfx } from '../audio.js';

// The fake browser the shop site lives in.
export function Browser({ domain, frameRef, state = 'broken', busy, onReload, children }) {
  return (
    <div className={`bs-browser is-${state}`}>
      <div className="bs-browser-bar">
        <span className="bs-dots"><i /><i /><i /></span>
        <span className="bs-url"><Lock size={11} /> https://{domain}</span>
        <span className={`bs-site-state is-${state}`}>{state === 'fixed' ? 'Live' : state === 'testing' ? 'Testing…' : state === 'playground' ? 'Sandbox' : 'Glitched'}</span>
        {onReload && <button className="bs-icon-btn bs-icon-btn--sm" onClick={onReload} title="Reload the page" aria-label="Reload the page" disabled={busy}><RefreshCw size={14} /></button>}
      </div>
      <div className="bs-frame-wrap">
        <iframe ref={frameRef} title={`${domain} preview`} sandbox="allow-scripts allow-forms" className="bs-frame" />
        <div className="bs-glitch" aria-hidden="true"><span /><span /></div>
        {children}
      </div>
    </div>
  );
}

export function ConsoleView({ lines, error, placeholder }) {
  const end = useRef(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [lines.length]);
  const note = explainError(error);
  return (
    <div className="bs-console">
      {lines.length === 0 && !error && <div className="bs-dim bs-console-empty">{placeholder || 'console.log output shows up here.'}</div>}
      {lines.map((l, i) => (
        <div key={i} className={`bs-line is-${l.kind}`}><span className="bs-line-mark">{l.kind === 'error' ? '✖' : l.kind === 'warn' ? '⚠' : '›'}</span><pre>{l.text}</pre></div>
      ))}
      {error && error.type === 'SyntaxError' && (
        <div className="bs-line is-error"><span className="bs-line-mark">✖</span><pre>{`SyntaxError: ${error.message}${error.line ? ` (line ${error.line}${error.col ? `, column ${error.col}` : ''})` : ''}`}</pre></div>
      )}
      {note && <div className="bs-err-note">💡 {note}</div>}
      <div ref={end} />
    </div>
  );
}

export default function Workbench({ level, shop, api, sound, motionOn, onSolved, onPlayground }) {
  const { progress } = api;
  const starter = level.starter;
  const [code, setCode] = useState(() => progress.drafts[level.id] ?? starter);
  const [lines, setLines] = useState([]);
  const [error, setError] = useState(null);
  const [checks, setChecks] = useState(() => level.checks.map(() => null));
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState('idle'); // idle | running | testing | pass | fail
  const [tab, setTab] = useState('task');
  const [out, setOut] = useState('console');
  const editor = useRef(null);
  const frame = useRef(null);
  const session = api.session(level.id);
  const hintsShown = session.hints;
  const solvedBefore = !!progress.levels[level.id]?.solved;
  const page = useMemo(() => pageFor(level), [level]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { api.startLevel(level.id); }, [level.id]);

  // Show the broken site as soon as the level opens.
  useEffect(() => {
    if (frame.current) runInFrame(frame.current, '', { ...page, mode: 'run' });
  }, [page]);

  const onChange = useCallback((v) => { setCode(v); api.saveDraft(level.id, v); }, [api, level.id]);

  const run = useCallback(async () => {
    if (busy || !frame.current) return;
    const src = editor.current?.getValue() ?? code;
    setBusy(true);
    setPhase('running');
    setLines([]);
    setError(null);
    setOut('console');
    if (sound) sfx.run();
    const r = await runInFrame(frame.current, src, { ...page, mode: 'run' }, { onLog: (l) => setLines((x) => (x.length < 500 ? [...x, l] : x)) });
    setBusy(false);
    setPhase('idle');
    setError(r.syntax || r.error);
    api.recordRun(r);
    editor.current?.markLine((r.syntax || r.error)?.line);
    if ((r.syntax || r.error) && sound) sfx.error();
  }, [busy, code, page, sound, api]);

  const ship = useCallback(async () => {
    if (busy || !frame.current) return;
    const src = editor.current?.getValue() ?? code;
    setBusy(true);
    setPhase('testing');
    setLines([]);
    setError(null);
    setChecks(level.checks.map(() => null));
    setOut('tests');
    if (sound) sfx.run();
    const step = motionOn ? 140 : 0;
    const got = [];
    const r = await runInFrame(frame.current, src, { ...page, mode: 'test', checks: level.checks }, {
      onLog: (l) => setLines((x) => (x.length < 500 ? [...x, l] : x)),
      onCheck: (i, ok, msg) => {
        got[i] = { ok, msg };
        setTimeout(() => {
          setChecks((c) => { const n = [...c]; n[i] = { ok, msg }; return n; });
          if (sound) (ok ? sfx.rune(i) : sfx.error());
        }, step * i);
      },
    });
    api.recordRun(r);
    setError(r.syntax || r.error);
    editor.current?.markLine((r.syntax || r.error)?.line);
    const results = r.checks || got;
    const allOk = !r.syntax && !r.timeout && results.length === level.checks.length && results.every((c) => c && c.ok);
    setTimeout(() => {
      setBusy(false);
      if (r.syntax || r.timeout) {
        setOut('console');
        setChecks(level.checks.map(() => ({ ok: false, msg: r.syntax ? 'Your code has a syntax error, so it never ran. See the console.' : 'The page stopped answering.' })));
      }
      if (allOk) {
        setPhase('pass');
        if (sound) sfx.brew();
        const reward = api.solveLevel(level.id);
        setTimeout(() => onSolved(reward), motionOn ? 900 : 0);
      } else {
        setPhase('fail');
        api.failedShip(level.id);
        if (sound) sfx.fizzle();
      }
    }, step * level.checks.length + 120);
  }, [busy, code, level, page, sound, api, motionOn, onSolved]);

  const reload = () => { if (frame.current && !busy) { setLines([]); setError(null); runInFrame(frame.current, '', { ...page, mode: 'run' }); setPhase('idle'); } };
  const resetCode = () => { setCode(starter); api.saveDraft(level.id, starter); setLines([]); setError(null); setChecks(level.checks.map(() => null)); setPhase('idle'); reload(); };
  const askHint = () => { if (hintsShown < level.hints.length) { api.useHint(level.id); if (sound) sfx.page(); } };
  const useSolution = () => { setCode(level.solution); api.saveDraft(level.id, level.solution); };

  const passed = checks.filter((c) => c && c.ok).length;
  const done = checks.filter(Boolean).length;
  const mood = phase === 'pass' ? 'happy' : phase === 'fail' || error ? 'worried' : 'calm';
  const patchLine = useMemo(() => {
    if (phase === 'pass') return 'All green! Deploying to Byte Street…';
    if (phase === 'testing') return 'Running the tests on the live page. Watch it!';
    if (error && error.type === 'SyntaxError') return 'The browser couldn\'t even read that. The console says which line confused it.';
    if (phase === 'fail') return `${passed} of ${checks.length} tests pass. Open the red ones: each says what the shop expected.`;
    return null;
  }, [phase, passed, checks.length, error]);
  const siteState = phase === 'pass' || (solvedBefore && phase !== 'testing' && phase !== 'fail') ? 'fixed' : phase === 'testing' ? 'testing' : 'broken';
  const errCount = lines.filter((l) => l.kind === 'error').length + (error && error.type === 'SyntaxError' ? 1 : 0);

  return (
    <div className="bs-bench" style={{ '--sc': shop.color }}>
      <section className="bs-brief">
        <div className="bs-kicker">{shop.emoji} {shop.name} · {level.big ? 'Grand Reopening' : `Repair ${shop.n}-${level.index + 1}`}</div>
        <h1 className="bs-level-title">{level.title}{solvedBefore && <span className="bs-solved-tag">Fixed</span>}</h1>

        <div className="bs-bubble-row">
          <div className="bs-owner" aria-hidden="true">{shop.emoji}</div>
          <div className="bs-bubble">
            <div className="bs-speaker">{shop.owner} <span className="bs-dim">{shop.role}</span></div>
            <p><Typed key={level.id} text={level.story} instant={!motionOn} /></p>
          </div>
        </div>
        <AnimatePresence>
          {patchLine && (
            <motion.div className="bs-bubble-row bs-bubble-row--patch" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} key={patchLine}>
              <Patch size={46} mood={mood} />
              <div className="bs-bubble bs-bubble--patch"><div className="bs-speaker">Patch</div><p>{patchLine}</p></div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="bs-tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'task'} className={tab === 'task' ? 'is-on' : ''} onClick={() => setTab('task')}><ClipboardList size={14} /> The ticket</button>
          <button role="tab" aria-selected={tab === 'guide'} className={tab === 'guide' ? 'is-on' : ''} onClick={() => { setTab('guide'); if (sound) sfx.page(); }}><BookOpen size={14} /> Field guide: {level.lesson.title}</button>
        </div>

        <AnimatePresence mode="wait">
          {tab === 'task' ? (
            <motion.div key="task" className="bs-ticket" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <p className="bs-ticket-text">{level.task}</p>
              <div className="bs-ticket-foot">
                <span>{levelXp(level)} XP</span>
                <span>3★: no hints, ship within 2 tries</span>
              </div>
              <button className="bs-link-btn" onClick={() => setTab('guide')}><BookOpen size={14} /> New to {level.lesson.title}? Read the field guide first.</button>
            </motion.div>
          ) : (
            <motion.div key="guide" className="bs-guide-page" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <h3>{level.lesson.title}</h3>
              <p>{level.lesson.body}</p>
              <pre className="bs-example">{level.lesson.example}</pre>
              <button className="bs-btn bs-btn--ghost bs-btn--small" onClick={() => onPlayground(level.lesson.example)}><Play size={13} /> Try it in the Playground</button>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="bs-hints">
          {level.hints.slice(0, hintsShown).map((h, i) => (
            <motion.div key={i} className={`bs-hint${i === 2 ? ' is-answer' : ''}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
              <div className="bs-hint-label"><Lightbulb size={13} /> Hint {i + 1}{i === 2 ? ' (the whole fix)' : ''}</div>
              {i === 2 ? <pre>{h}</pre> : <p>{h}</p>}
              {i === 2 && <button className="bs-btn bs-btn--ghost bs-btn--small" onClick={useSolution}><Copy size={13} /> Put it in the editor</button>}
            </motion.div>
          ))}
          {hintsShown < level.hints.length && (
            <button className="bs-btn bs-btn--ghost" onClick={askHint}><Lightbulb size={15} /> Ask Patch for a hint {hintsShown === 0 ? '(costs a star)' : hintsShown === 1 ? '(another star)' : '(shows the answer)'}</button>
          )}
        </div>
      </section>

      <section className="bs-desk">
        <div className="bs-editor-card">
          <div className="bs-editor-bar">
            <span className="bs-file-tab">shop.js</span>
            <span className="bs-grow" />
            <span className="bs-kbd-hint">Ctrl+Enter runs · Ctrl+Shift+Enter ships</span>
            <button className="bs-icon-btn" onClick={resetCode} title="Start over from the starter code" aria-label="Reset code"><RotateCcw size={16} /></button>
          </div>
          {page.setup && (
            <details className="bs-given">
              <summary>Already on the page (given to you)</summary>
              <pre>{page.setup}</pre>
            </details>
          )}
          <JsEditor ref={editor} value={code} onChange={onChange} onRun={run} onShip={ship} sound={sound} />
          <div className="bs-actions">
            <button className="bs-btn" onClick={run} disabled={busy}><Play size={15} /> Run</button>
            <button className={`bs-btn bs-btn--ship${phase === 'pass' ? ' is-pass' : ''}`} onClick={ship} disabled={busy}>
              {phase === 'testing' ? <Loader2 size={16} className="bs-spin" /> : phase === 'pass' ? <Check size={16} /> : <Rocket size={16} />} Ship the fix
            </button>
          </div>
        </div>

        <Browser domain={shop.domain} frameRef={frame} state={siteState} busy={busy} onReload={reload}>
          <AnimatePresence>
            {phase === 'pass' && (
              <motion.div className="bs-repaired" initial={{ opacity: 0, scale: 1.3 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
                <span>REPAIRED</span>
              </motion.div>
            )}
          </AnimatePresence>
        </Browser>

        <div className="bs-out">
          <div className="bs-out-tabs" role="tablist">
            <button role="tab" aria-selected={out === 'console'} className={out === 'console' ? 'is-on' : ''} onClick={() => setOut('console')}>
              <Terminal size={14} /> Console {errCount > 0 && <span className="bs-count is-bad">{errCount}</span>}{errCount === 0 && lines.length > 0 && <span className="bs-count">{lines.length}</span>}
            </button>
            <button role="tab" aria-selected={out === 'tests'} className={out === 'tests' ? 'is-on' : ''} onClick={() => setOut('tests')}>
              <ListChecks size={14} /> Tests <span className={`bs-count${done && passed === checks.length ? ' is-good' : done ? ' is-bad' : ''}`}>{done ? `${passed}/${checks.length}` : checks.length}</span>
            </button>
          </div>
          {out === 'console' ? (
            <ConsoleView lines={lines} error={error} placeholder="Press Run to try your code on the page. console.log output shows up here." />
          ) : (
            <ul className="bs-tests">
              {level.checks.map((c, i) => {
                const res = checks[i];
                return (
                  <li key={i} className={res ? (res.ok ? 'is-ok' : 'is-bad') : phase === 'testing' ? 'is-wait' : ''}>
                    <span className="bs-test-dot">{res ? (res.ok ? <Check size={12} /> : <XIcon size={12} />) : phase === 'testing' ? <Loader2 size={12} className="bs-spin" /> : ''}</span>
                    <span className="bs-test-text">
                      {c.label}
                      {res && !res.ok && res.msg && <span className="bs-test-msg">{res.msg}</span>}
                    </span>
                  </li>
                );
              })}
              {!done && phase !== 'testing' && <li className="bs-dim bs-tests-note"><Eye size={13} /> Press Ship the fix: these tests run on the live page while you watch.</li>}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
