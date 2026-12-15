import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, Zap, RotateCcw, Lightbulb, BookOpen, ClipboardList, Copy, Loader2, Check, Lock, RefreshCw, Crosshair, Radio, X as XIcon } from 'lucide-react';
import JsEditor from './JsEditor.jsx';
import { Typed } from './Bits.jsx';
import { Patch, GlitchBug, Splat, OwnerStamp, inkOf } from './art.jsx';
import { levelXp, pageFor } from '../data/shops.js';
import { runInFrame } from '../engine/runner.js';
import { explainError } from '../engine/explain.js';
import { sfx } from '../audio.js';

// Every check in a level is a Glitch bug loose on the shop's page. Your code
// is the bug spray: zap, and each bug your code satisfies gets squashed.
const BUG_NAMES = ['Typo Mite', 'Null Beetle', 'Off-by-One Weevil', 'NaN Gnat', 'Undefined Moth', 'Scope Creeper', 'Race Roach', 'Stale Cache Tick', 'Loop Louse', 'Shadow Wasp', 'Hoist Hopper', 'Async Aphid'];
const bugName = (level, i) => BUG_NAMES[(i + level.index * 3 + level.shopN * 5) % BUG_NAMES.length];
// Where each bug sits on the shop window, in percent. Spread out, never on the edges.
const SPOTS = [[16, 20], [64, 16], [40, 44], [80, 50], [18, 66], [56, 72], [84, 24], [34, 84], [70, 86], [8, 42]];
const bugSpot = (i) => ({ left: `${SPOTS[i % SPOTS.length][0]}%`, top: `${SPOTS[i % SPOTS.length][1]}%` });

// The shop's website, seen through its own shop window.
export function Browser({ domain, frameRef, state = 'broken', busy, onReload, children, tint, glitch = 0, tools }) {
  return (
    <div className={`bs-browser is-${state}`} style={{ '--sc': tint, '--glitch': glitch }}>
      <div className="bs-browser-awning" aria-hidden="true" />
      <div className="bs-browser-bar">
        <span className="bs-url"><Lock size={11} /> {domain}</span>
        <span className={`bs-site-state is-${state}`}>{state === 'fixed' ? 'Open' : state === 'testing' ? 'Zapping…' : state === 'playground' ? 'Sandbox' : 'Glitched'}</span>
        {tools}
        {onReload && <button className="bs-icon-btn bs-icon-btn--sm" onClick={onReload} title="Reload the page" aria-label="Reload the page" disabled={busy}><RefreshCw size={14} /></button>}
      </div>
      <div className="bs-frame-wrap">
        <iframe ref={frameRef} title={`${domain} preview`} sandbox="allow-scripts allow-forms" className="bs-frame" />
        <div className="bs-glitch" aria-hidden="true"><span /><span /><span /></div>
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
      {lines.length === 0 && !error && <div className="bs-console-empty">{placeholder || 'console.log output prints here.'}</div>}
      {lines.map((l, i) => (
        <div key={i} className={`bs-line is-${l.kind}`}><span className="bs-line-mark">{l.kind === 'error' ? '✖' : l.kind === 'warn' ? '!' : '›'}</span><pre>{l.text}</pre></div>
      ))}
      {error && error.type === 'SyntaxError' && (
        <div className="bs-line is-error"><span className="bs-line-mark">✖</span><pre>{`SyntaxError: ${error.message}${error.line ? ` (line ${error.line}${error.col ? `, column ${error.col}` : ''})` : ''}`}</pre></div>
      )}
      {note && <div className="bs-err-note">Patch: {note}</div>}
      <div ref={end} />
    </div>
  );
}

// One bug crawling on the shop window.
function WindowBug({ i, level, res, phase, open, onToggle, tint }) {
  const spot = useMemo(() => bugSpot(i), [i]);
  const squashed = res?.ok;
  const angry = res && !res.ok;
  const mood = angry ? 'angry' : phase === 'testing' && !res ? 'scared' : 'idle';
  return (
    <div className={`bs-wbug${squashed ? ' is-squashed' : ''}${angry ? ' is-angry' : ''}${open ? ' is-open' : ''}`} style={{ ...spot, '--d': `${(i * 0.37) % 1.6}s`, '--r': `${(i * 47) % 360}deg` }}>
      <AnimatePresence mode="wait">
        {squashed ? (
          <motion.div key="splat" className="bs-wbug-splat" initial={{ scale: 0.2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 16 }}>
            <Splat color={tint} size={64} />
            <motion.span className="bs-wbug-pop" initial={{ y: 0, opacity: 1 }} animate={{ y: -34, opacity: 0 }} transition={{ duration: 1.1, delay: 0.1 }}>SQUASHED!</motion.span>
          </motion.div>
        ) : (
          <motion.button key="bug" type="button" className="bs-wbug-btn" onClick={onToggle} aria-label={`${bugName(level, i)}: ${level.checks[i].label}`} exit={{ scale: 1.6, opacity: 0 }}>
            <span className="bs-wbug-walk"><GlitchBug size={44} mood={mood} color={angry ? '#f15060' : '#ff48b0'} /></span>
          </motion.button>
        )}
      </AnimatePresence>
      {!squashed && open && (
        <motion.div className="bs-wbug-bubble" initial={{ opacity: 0, y: 6, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }}>
          <b>{bugName(level, i)}</b>
          <span>{angry ? (res.msg || 'Still here.') : `Chewing on: ${level.checks[i].label}`}</span>
        </motion.div>
      )}
    </div>
  );
}

export default function Workbench({ level, shop, api, sound, motionOn, onSolved, onPlayground }) {
  const { progress } = api;
  const starter = level.starter;
  const tint = inkOf(shop);
  const [code, setCode] = useState(() => progress.drafts[level.id] ?? starter);
  const [lines, setLines] = useState([]);
  const [error, setError] = useState(null);
  const [checks, setChecks] = useState(() => level.checks.map(() => null));
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState('idle'); // idle | running | testing | pass | fail
  const [tab, setTab] = useState('task');
  const [openBug, setOpenBug] = useState(null);
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState(null);
  const [previewing, setPreviewing] = useState(false);
  const live = progress.settings.live !== false;
  const editor = useRef(null);
  const frame = useRef(null);
  const liveTimer = useRef(null);
  const busyRef = useRef(false);
  const pickRef = useRef(false);
  pickRef.current = picking;
  const session = api.session(level.id);
  const hintsShown = session.hints;
  const solvedBefore = !!progress.levels[level.id]?.solved;
  const page = useMemo(() => pageFor(level), [level]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { api.startLevel(level.id); }, [level.id]);

  // A quiet run that only refreshes the shop window (and the console).
  const preview = useCallback(async (src) => {
    if (!frame.current || busyRef.current) return;
    setPreviewing(true);
    const got = [];
    const r = await runInFrame(frame.current, src, { ...page, mode: 'run', pick: pickRef.current }, { onLog: (l) => { if (got.length < 500) got.push(l); } });
    if (r.superseded) return;
    setPreviewing(false);
    setLines(got);
    setError(r.syntax || r.error);
    editor.current?.markLine((r.syntax || r.error)?.line);
  }, [page]);

  // Show the shop (with whatever code is in the editor) as soon as the level opens.
  useEffect(() => {
    if (!frame.current) return;
    if (live && code.trim() && code !== starter) preview(code);
    else runInFrame(frame.current, '', { ...page, mode: 'run' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  useEffect(() => () => clearTimeout(liveTimer.current), []);

  const onChange = useCallback((v) => {
    setCode(v);
    api.saveDraft(level.id, v);
    if (live) {
      clearTimeout(liveTimer.current);
      liveTimer.current = setTimeout(() => preview(v), 750);
    }
  }, [api, level.id, live, preview]);

  // The element picker: click anything on the shop page to get its selector.
  useEffect(() => {
    const onMsg = (e) => {
      if (!frame.current || e.source !== frame.current.contentWindow) return;
      const d = e.data && e.data.__bsPicked;
      if (!d) return;
      const text = `"${d.selector}"`;
      editor.current?.insert(text);
      setPicked({ ...d, at: Date.now() });
      setPicking(false);
      frame.current.contentWindow?.postMessage({ __bsPick: false }, '*');
      if (sound) sfx.rune(2);
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [sound]);
  useEffect(() => {
    if (!picked) return undefined;
    const id = setTimeout(() => setPicked(null), 4200);
    return () => clearTimeout(id);
  }, [picked]);
  const togglePick = () => {
    const next = !picking;
    setPicking(next);
    frame.current?.contentWindow?.postMessage({ __bsPick: next }, '*');
    if (sound) sfx.page();
  };

  const run = useCallback(async () => {
    if (busyRef.current || !frame.current) return;
    clearTimeout(liveTimer.current);
    const src = editor.current?.getValue() ?? code;
    busyRef.current = true;
    setBusy(true);
    setPhase('running');
    setLines([]);
    setError(null);
    if (sound) sfx.run();
    const r = await runInFrame(frame.current, src, { ...page, mode: 'run', pick: pickRef.current }, { onLog: (l) => setLines((x) => (x.length < 500 ? [...x, l] : x)) });
    busyRef.current = false;
    setBusy(false);
    setPreviewing(false);
    setPhase('idle');
    setError(r.syntax || r.error);
    api.recordRun(r);
    editor.current?.markLine((r.syntax || r.error)?.line);
    if ((r.syntax || r.error) && sound) sfx.error();
  }, [code, page, sound, api]);

  const ship = useCallback(async () => {
    if (busyRef.current || !frame.current) return;
    clearTimeout(liveTimer.current);
    const src = editor.current?.getValue() ?? code;
    busyRef.current = true;
    setBusy(true);
    setPicking(false);
    setOpenBug(null);
    setPhase('testing');
    setLines([]);
    setError(null);
    setChecks(level.checks.map(() => null));
    if (sound) sfx.run();
    const step = motionOn ? 320 : 0;
    const got = [];
    const r = await runInFrame(frame.current, src, { ...page, mode: 'test', checks: level.checks }, {
      onLog: (l) => setLines((x) => (x.length < 500 ? [...x, l] : x)),
      onCheck: (i, ok, msg) => {
        got[i] = { ok, msg };
        setTimeout(() => {
          setChecks((c) => { const n = [...c]; n[i] = { ok, msg }; return n; });
          if (sound) (ok ? sfx.rune(i) : sfx.error());
        }, 380 + step * i);
      },
    });
    api.recordRun(r);
    setError(r.syntax || r.error);
    editor.current?.markLine((r.syntax || r.error)?.line);
    const results = r.checks || got;
    const allOk = !r.syntax && !r.timeout && results.length === level.checks.length && results.every((c) => c && c.ok);
    setTimeout(() => {
      busyRef.current = false;
      setBusy(false);
      if (r.syntax || r.timeout) {
        setChecks(level.checks.map(() => ({ ok: false, msg: r.syntax ? 'Your code has a syntax error, so it never ran. Look at the console tape.' : 'The page stopped answering.' })));
      }
      if (allOk) {
        setPhase('pass');
        if (sound) sfx.brew();
        const reward = api.solveLevel(level.id);
        setTimeout(() => onSolved(reward), motionOn ? 1300 : 0);
      } else {
        setPhase('fail');
        api.failedShip(level.id);
        const first = results.findIndex((c) => !c || !c.ok);
        setOpenBug(first >= 0 ? first : null);
        if (sound) sfx.fizzle();
      }
    }, 420 + step * level.checks.length + 120);
  }, [code, level, page, sound, api, motionOn, onSolved]);

  const reload = () => { if (frame.current && !busy) { setLines([]); setError(null); runInFrame(frame.current, '', { ...page, mode: 'run', pick: picking }); setPhase('idle'); } };
  const resetCode = () => { setCode(starter); api.saveDraft(level.id, starter); setLines([]); setError(null); setChecks(level.checks.map(() => null)); setPhase('idle'); setOpenBug(null); reload(); };
  const askHint = () => { if (hintsShown < level.hints.length) { api.useHint(level.id); if (sound) sfx.page(); } };
  const useSolution = () => { setCode(level.solution); api.saveDraft(level.id, level.solution); if (live) preview(level.solution); };

  const total = level.checks.length;
  const squashed = checks.filter((c) => c && c.ok).length;
  const loose = total - squashed;
  const tested = checks.some(Boolean);
  const mood = phase === 'pass' ? 'happy' : phase === 'fail' || error ? 'worried' : 'calm';
  const patchLine = useMemo(() => {
    if (phase === 'pass') return 'Every bug squashed! Flipping the sign to OPEN…';
    if (phase === 'testing') return 'Zapping! Watch the shop window.';
    if (error && error.type === 'SyntaxError') return 'The browser couldn\'t read that. The red line in your notepad is where it got confused.';
    if (phase === 'fail') return `${squashed} squashed, ${loose} still loose. Tap a red bug: it tells you what it's still chewing on.`;
    if (picking) return 'Picker on: click anything on the shop page and I\'ll write its selector into your code.';
    return null;
  }, [phase, squashed, loose, error, picking]);
  const siteState = phase === 'pass' ? 'fixed' : phase === 'testing' ? 'testing' : 'broken';
  const glitch = phase === 'pass' ? 0 : tested ? loose / total : 1;
  const errCount = lines.filter((l) => l.kind === 'error').length + (error && error.type === 'SyntaxError' ? 1 : 0);

  return (
    <div className={`bs-bench${phase === 'testing' ? ' is-zapping' : ''}${phase === 'pass' ? ' is-pass' : ''}`} style={{ '--sc': tint }}>
      <section className="bs-brief">
        <div className="bs-order">
          <div className="bs-order-top">
            <span className="bs-kicker">Work order · {shop.name} · {level.big ? 'Grand Reopening' : `Repair ${shop.n}-${level.index + 1}`}</span>
            {solvedBefore && <span className="bs-solved-tag">Fixed before</span>}
          </div>
          <h1 className="bs-level-title">{level.title}</h1>

          <div className="bs-bubble-row">
            <OwnerStamp shop={shop} size={58} />
            <div className="bs-bubble">
              <div className="bs-speaker">{shop.owner}, <span>{shop.role}</span></div>
              <p><Typed key={level.id} text={level.story} instant={!motionOn} /></p>
            </div>
          </div>

          <div className="bs-tabs" role="tablist">
            <button role="tab" aria-selected={tab === 'task'} className={tab === 'task' ? 'is-on' : ''} onClick={() => setTab('task')}><ClipboardList size={14} /> The job</button>
            <button role="tab" aria-selected={tab === 'guide'} className={tab === 'guide' ? 'is-on' : ''} onClick={() => { setTab('guide'); if (sound) sfx.page(); }}><BookOpen size={14} /> Field guide</button>
          </div>

          <AnimatePresence mode="wait">
            {tab === 'task' ? (
              <motion.div key="task" className="bs-ticket" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <p className="bs-ticket-text">{level.task}</p>
                <div className="bs-ticket-foot">
                  <span>{levelXp(level)} XP</span>
                  <span>★★★ no hints, zap within 2 tries</span>
                </div>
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
        </div>

        <div className="bs-buglist">
          <div className="bs-buglist-head">
            <span>Bugs loose on {shop.domain}</span>
            <b className={loose === 0 ? 'is-clear' : ''}>{tested ? `${squashed}/${total} squashed` : `${total} loose`}</b>
          </div>
          <ul>
            {level.checks.map((c, i) => {
              const res = checks[i];
              return (
                <li key={i} className={res ? (res.ok ? 'is-ok' : 'is-bad') : phase === 'testing' ? 'is-wait' : ''}>
                  <button type="button" onClick={() => setOpenBug(openBug === i ? null : i)}>
                    <span className="bs-buglist-icon">{res?.ok ? <Check size={14} strokeWidth={3} /> : <GlitchBug size={26} mood={res ? 'angry' : 'idle'} color={res ? '#f15060' : '#ff48b0'} />}</span>
                    <span className="bs-buglist-text">
                      <small>{bugName(level, i)}</small>
                      {c.label}
                      {res && !res.ok && res.msg && <em>{res.msg}</em>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <AnimatePresence>
          {patchLine && (
            <motion.div className="bs-bubble-row bs-bubble-row--patch" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} key={patchLine}>
              <Patch size={48} mood={mood} />
              <div className="bs-bubble bs-bubble--patch"><p>{patchLine}</p></div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="bs-hints">
          {level.hints.slice(0, hintsShown).map((h, i) => (
            <motion.div key={i} className={`bs-hint${i === 2 ? ' is-answer' : ''}`} initial={{ opacity: 0, y: 6, rotate: -1 }} animate={{ opacity: 1, y: 0, rotate: i % 2 ? 0.6 : -0.6 }}>
              <div className="bs-hint-label"><Lightbulb size={13} /> Hint {i + 1}{i === 2 ? ': the whole fix' : ''}</div>
              {i === 2 ? <pre>{h}</pre> : <p>{h}</p>}
              {i === 2 && <button className="bs-btn bs-btn--ghost bs-btn--small" onClick={useSolution}><Copy size={13} /> Put it in my notepad</button>}
            </motion.div>
          ))}
          {hintsShown < level.hints.length && (
            <button className="bs-btn bs-btn--ghost" onClick={askHint}><Lightbulb size={15} /> Ask Patch for a hint {hintsShown === 0 ? '(costs a star)' : hintsShown === 1 ? '(another star)' : '(shows the answer)'}</button>
          )}
        </div>
      </section>

      <section className="bs-desk">
        <div className="bs-editor-card">
          <div className="bs-spiral" aria-hidden="true" />
          <div className="bs-editor-bar">
            <span className="bs-file-tab">shop.js</span>
            <span className="bs-grow" />
            <button className={`bs-chip${live ? ' is-on' : ''}`} onClick={() => api.setSetting('live', !live)} title="Live: the shop window updates as you type">
              <Radio size={13} /> Live {live ? 'on' : 'off'}{live && previewing && <span className="bs-live-dot" />}
            </button>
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
            <span className="bs-kbd-hint">Ctrl+Enter try · Ctrl+Shift+Enter zap</span>
            <span className="bs-grow" />
            <button className="bs-btn" onClick={run} disabled={busy}><Play size={15} /> Try it</button>
            <button className={`bs-btn bs-btn--ship${phase === 'pass' ? ' is-pass' : ''}`} onClick={ship} disabled={busy}>
              {phase === 'testing' ? <Loader2 size={16} className="bs-spin" /> : phase === 'pass' ? <Check size={16} /> : <Zap size={16} />} {phase === 'pass' ? 'All squashed' : `Zap ${loose === 1 || total === 1 ? 'the bug' : `${tested ? loose : total} bugs`}`}
            </button>
          </div>
        </div>

        <div className="bs-window-col">
          <Browser
            domain={shop.domain}
            frameRef={frame}
            state={siteState}
            busy={busy}
            onReload={reload}
            tint={tint}
            glitch={glitch}
            tools={(
              <button className={`bs-chip${picking ? ' is-on' : ''}`} onClick={togglePick} disabled={busy} title="Click an element on the page to put its CSS selector in your code">
                <Crosshair size={13} /> {picking ? 'Picking…' : 'Pick'}
              </button>
            )}
          >
            {phase === 'testing' && motionOn && <div className="bs-zap-beam" aria-hidden="true" />}
            {!picking && phase !== 'pass' && (
              <div className="bs-bugs">
                {level.checks.map((c, i) => (
                  <WindowBug key={i} i={i} level={level} res={checks[i]} phase={phase} tint={tint} open={openBug === i} onToggle={() => setOpenBug(openBug === i ? null : i)} />
                ))}
              </div>
            )}
            <AnimatePresence>
              {picked && (
                <motion.div className="bs-picked" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  Picked <code>&lt;{picked.tag}&gt;</code> and wrote <code>"{picked.selector}"</code> into your code
                  <button className="bs-icon-btn bs-icon-btn--sm" onClick={() => setPicked(null)} aria-label="Dismiss"><XIcon size={12} /></button>
                </motion.div>
              )}
            </AnimatePresence>
            <AnimatePresence>
              {phase === 'pass' && (
                <motion.div className="bs-repaired" initial={{ opacity: 0, scale: 2.2, rotate: -24 }} animate={{ opacity: 1, scale: 1, rotate: -10 }} transition={{ type: 'spring', stiffness: 400, damping: 15 }}>
                  <span>Bug free</span>
                </motion.div>
              )}
            </AnimatePresence>
          </Browser>

          <div className="bs-out">
            <div className="bs-out-head">
              <span>Console tape</span>
              {errCount > 0 ? <b className="is-bad">{errCount} error{errCount > 1 ? 's' : ''}</b> : lines.length > 0 ? <b>{lines.length} line{lines.length > 1 ? 's' : ''}</b> : null}
            </div>
            <ConsoleView lines={lines} error={error} placeholder={live ? 'Type in the notepad: the shop and this tape update as you go.' : 'Press Try it to run your code on the page.'} />
          </div>
        </div>
      </section>
    </div>
  );
}
