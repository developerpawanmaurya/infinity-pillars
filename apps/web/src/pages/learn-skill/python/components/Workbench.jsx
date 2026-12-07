import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play, Pause, RotateCcw, Lightbulb, BookOpen, ScrollText, Copy, Loader2, Eye, SkipBack, SkipForward, StepBack, StepForward, Hourglass as HourglassIcon, HandCoins, Scale,
} from 'lucide-react';
import PyEditor from './PyEditor.jsx';
import { Quill, Typed, Fleuron } from './Bits.jsx';
import { Shelf, Ledger } from './Apparatus.jsx';
import Counter from './Counter.jsx';
import { trialXp } from '../data/floors.js';
import { python } from '../engine/client.js';
import { explainError, withSourceLine } from '../engine/explain.js';
import { countReagents } from '../engine/reagents.js';
import { sfx } from '../audio.js';

export function usePythonStatus() {
  const [s, setS] = useState(python.status);
  useEffect(() => python.subscribe(setS), []);
  return s;
}

// The error part of a run, written as a blot in the ledger.
export function ErrorNote({ result, src }) {
  if (!result) return null;
  if (result.fatal) return <div className="at-blot"><div className="at-blot-title">The Python engine failed</div><p>{result.fatal}</p></div>;
  if (result.timeout) {
    return (
      <div className="at-blot">
        <div className="at-blot-title">Still bubbling after {result.limit / 1000} seconds, so the tower stopped it</div>
        <p>A loop that never ends? Check that a while loop's condition eventually turns False, and that a recursive function has a base case.</p>
      </div>
    );
  }
  const err = withSourceLine(result.error, src);
  if (!err) return null;
  const note = explainError(err);
  return (
    <div className="at-blot">
      <div className="at-blot-title">{err.line ? `Line ${err.line}: ` : ''}{err.type}</div>
      <p className="at-blot-msg">{err.message}</p>
      {err.text && <pre>{err.text.trim()}</pre>}
      {note && <p className="at-blot-note">{note}</p>}
    </div>
  );
}

// Kept for the scratch cauldron: plain output plus any error.
export function Output({ result, running, src, placeholder }) {
  if (running) return <div className="at-ledger"><div className="at-ledger-empty"><Loader2 size={14} className="at-spin" /> The spell is bubbling…</div></div>;
  return <Ledger text={result?.out} error={<ErrorNote result={result} src={src} />} placeholder={result ? '(The spell ran and printed nothing.)' : placeholder || 'Run your spell to see what it writes.'} />;
}

function Hourglass({ steps, index, playing, onSeek, onToggle, cut }) {
  const n = steps.length;
  const step = steps[Math.min(index, n - 1)];
  const where = step?.stack?.[0]?.name;
  return (
    <div className="at-hourglass">
      <span className={`at-hourglass-icon${playing ? ' is-on' : ''}`}><HourglassIcon size={16} /></span>
      <div className="at-hourglass-ctrls">
        <button onClick={() => onSeek(0)} aria-label="First step" title="First step"><SkipBack size={14} /></button>
        <button onClick={() => onSeek(Math.max(0, index - 1))} aria-label="Step back" title="Step back"><StepBack size={14} /></button>
        <button className="is-main" onClick={onToggle} aria-label={playing ? 'Pause' : 'Play'} title={playing ? 'Pause' : 'Replay the spell step by step'}>{playing ? <Pause size={14} /> : <Play size={14} />}</button>
        <button onClick={() => onSeek(Math.min(n - 1, index + 1))} aria-label="Step forward" title="Step forward"><StepForward size={14} /></button>
        <button onClick={() => onSeek(n - 1)} aria-label="Last step" title="Last step"><SkipForward size={14} /></button>
      </div>
      <input
        type="range"
        min={0}
        max={Math.max(0, n - 1)}
        value={Math.min(index, n - 1)}
        onChange={(e) => onSeek(Number(e.target.value))}
        aria-label="Scrub through the spell"
        className="at-scrub"
        style={{ '--p': `${n > 1 ? (index / (n - 1)) * 100 : 100}%` }}
      />
      <span className="at-hourglass-where">
        step {Math.min(index, n - 1) + 1}/{n}{cut ? '+' : ''} · line {step?.line ?? '–'}{where && where !== '<module>' ? ` in ${where}()` : ''}
      </span>
    </div>
  );
}

export default function Workbench({ trial, floor, api, sound, motionOn, onSolved }) {
  const { progress } = api;
  const status = usePythonStatus();
  const starter = trial.starter;
  const [code, setCode] = useState(() => progress.drafts[trial.id] ?? starter);
  const [result, setResult] = useState(null);
  const [checks, setChecks] = useState(null);
  const [running, setRunning] = useState(false);
  const [cast, setCast] = useState('idle'); // idle | serving | pass | fail | error
  const [served, setServed] = useState(-1);
  const [tab, setTab] = useState('task');
  const [stepIdx, setStepIdx] = useState(null); // null = the finished state
  const [playing, setPlaying] = useState(false);
  const editor = useRef(null);
  const timers = useRef([]);
  const session = api.session(trial.id);
  const hintsShown = session.hints;
  const rec = progress.trials[trial.id];
  const solvedBefore = !!rec?.solved;
  const par = useMemo(() => countReagents(trial.solution), [trial.solution]);
  const reagents = useMemo(() => countReagents(code), [code]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { api.startTrial(trial.id); python.boot(); }, [trial.id]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const onChange = useCallback((v) => { setCode(v); api.saveDraft(trial.id, v); }, [api, trial.id]);

  const steps = result?.trace || null;
  // Play the hourglass: walk through the recorded steps.
  useEffect(() => {
    if (!playing || !steps) return undefined;
    const delay = Math.max(70, Math.min(320, 2600 / steps.length));
    const id = setTimeout(() => {
      const nxt = (stepIdx ?? -1) + 1;
      if (nxt >= steps.length - 1) { setPlaying(false); setStepIdx(null); return; }
      if (sound && nxt % 2 === 0) sfx.key();
      setStepIdx(nxt);
    }, delay);
    return () => clearTimeout(id);
  }, [playing, stepIdx, steps, sound]);

  useEffect(() => {
    const line = stepIdx !== null && steps ? steps[stepIdx]?.line : null;
    editor.current?.markStep(line);
  }, [stepIdx, steps]);

  const run = useCallback(async () => {
    if (running) return;
    const src = editor.current?.getValue() ?? code;
    setRunning(true);
    setPlaying(false);
    setStepIdx(null);
    if (sound) sfx.run();
    const r = await python.run(src, { mode: 'run', given: trial.given, trace: true });
    setRunning(false);
    setResult(r);
    api.recordRun(r);
    editor.current?.markLine(r.error?.line);
    if ((r.error || r.timeout) && sound) sfx.error();
    if (r.trace?.length > 1 && motionOn) { setStepIdx(0); setPlaying(true); }
  }, [running, code, trial.given, sound, api, motionOn]);

  const serve = useCallback(async () => {
    if (running) return;
    const src = editor.current?.getValue() ?? code;
    timers.current.forEach(clearTimeout);
    setRunning(true);
    setPlaying(false);
    setStepIdx(null);
    setCast('serving');
    setChecks(null);
    setServed(-1);
    if (sound) sfx.run();
    const r = await python.run(src, { mode: 'test', given: trial.given, checks: trial.checks, limit: 9000 });
    setRunning(false);
    setResult(r);
    api.recordRun(r);
    editor.current?.markLine(r.error?.line);
    if (r.fatal || r.timeout || r.error) {
      setCast('error');
      api.failedCast(trial.id);
      if (sound) sfx.fizzle();
      return;
    }
    setChecks(r.checks);
    const step = motionOn ? 420 : 0;
    r.checks.forEach((c, i) => timers.current.push(setTimeout(() => { setServed(i); if (sound) (c.ok ? sfx.rune(i) : sfx.error()); }, step * (i + 0.5))));
    const allOk = r.checks.every((c) => c.ok);
    timers.current.push(setTimeout(() => {
      if (allOk) {
        setCast('pass');
        if (sound) sfx.brew();
        const reward = api.solveTrial(trial.id, { reagents: countReagents(src), par });
        timers.current.push(setTimeout(() => onSolved(reward), motionOn ? 700 : 0));
      } else {
        setCast('fail');
        api.failedCast(trial.id);
        if (sound) sfx.fizzle();
      }
    }, step * (r.checks.length + 0.5) + 120));
  }, [running, code, trial, sound, api, motionOn, onSolved, par]);

  const resetCode = () => {
    setCode(starter); api.saveDraft(trial.id, starter);
    setResult(null); setChecks(null); setCast('idle'); setServed(-1); setStepIdx(null); setPlaying(false);
    editor.current?.markStep(null);
  };
  const askHint = () => { if (hintsShown < trial.hints.length) { api.useHint(trial.id); if (sound) sfx.page(); } };
  const reveal = () => { api.reveal(trial.id); };
  const useSolution = () => { setCode(trial.solution); api.saveDraft(trial.id, trial.solution); };

  const passed = checks ? checks.filter((c) => c.ok).length : 0;
  const quillMood = cast === 'pass' ? 'happy' : cast === 'fail' || cast === 'error' ? 'worried' : 'calm';
  const quillLine = useMemo(() => {
    if (cast === 'pass') return 'Every customer paid! Bottling it now…';
    if (cast === 'error') return 'The spell broke before anyone could taste it. The ledger shows the line.';
    if (cast === 'fail') return `${passed} of ${checks?.length} paid. Read the note the customer left: it says what they wanted.`;
    return trial.story;
  }, [cast, passed, checks, trial.story]);

  // What the shelf and ledger show: a step of the hourglass, or the end.
  const atStep = stepIdx !== null && steps ? steps[stepIdx] : null;
  const prevStep = stepIdx !== null && steps && stepIdx > 0 ? steps[stepIdx - 1] : null;
  const stack = atStep ? [...atStep.stack].reverse() : result?.vars ? [{ name: '<module>', vars: result.vars }] : null;
  const prevStack = prevStep ? [...prevStep.stack].reverse() : null;
  const ledgerText = atStep ? (result?.out || '').slice(0, atStep.o) : result?.out;
  const givenEntries = Object.entries(trial.given || {});
  const underPar = reagents > 0 && reagents <= par;

  return (
    <div className="at-bench" style={{ '--fc': floor.color }}>
      <section className="at-order">
        <div className="at-kicker">Floor {floor.n} · {floor.name} · {trial.big ? 'Grand Work' : `Commission ${floor.n}-${trial.index + 1}`}</div>
        <h1 className="at-trial-title">{trial.title}</h1>
        {solvedBefore && (
          <div className="at-done-row">
            <span className="at-done-tag">Brewed before</span>
            {rec.gilded && <span className="at-done-tag is-gold">Gilded</span>}
            {rec.bestReagents != null && <span className="at-dim at-small">best: {rec.bestReagents} reagents</span>}
          </div>
        )}

        <div className="at-margin-note">
          <Quill size={54} mood={quillMood} />
          <p><Typed key={quillLine} text={quillLine} instant={!motionOn} /></p>
        </div>

        <div className="at-tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'task'} className={tab === 'task' ? 'is-on' : ''} onClick={() => setTab('task')}><ScrollText size={14} /> The commission</button>
          <button role="tab" aria-selected={tab === 'grimoire'} className={tab === 'grimoire' ? 'is-on' : ''} onClick={() => { setTab('grimoire'); if (sound) sfx.page(); }}><BookOpen size={14} /> {trial.lesson.title}</button>
        </div>

        <AnimatePresence mode="wait">
          {tab === 'task' ? (
            <motion.div key="task" className="at-commission" initial={{ opacity: 0, rotateX: -8 }} animate={{ opacity: 1, rotateX: 0 }} exit={{ opacity: 0 }}>
              <p className="at-commission-text">{trial.task}</p>
              <Fleuron />
              <div className="at-commission-foot">
                <span><strong>{trialXp(trial)}</strong> XP</span>
                <span>3★ no hints, served within 2 tries</span>
                <span className={underPar ? 'is-gold' : ''}><Scale size={12} /> gild it in ≤ {par} reagents</span>
              </div>
              <button className="at-link-btn" onClick={() => setTab('grimoire')}><BookOpen size={14} /> New to {trial.lesson.title}? Read the grimoire page.</button>
            </motion.div>
          ) : (
            <motion.div key="grim" className="at-commission at-commission--grim" initial={{ opacity: 0, rotateX: -8 }} animate={{ opacity: 1, rotateX: 0 }} exit={{ opacity: 0 }}>
              <h3>{trial.lesson.title}</h3>
              <p>{trial.lesson.body}</p>
              <pre className="at-example">{trial.lesson.example}</pre>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="at-hints">
          {trial.hints.slice(0, hintsShown).map((h, i) => (
            <motion.div key={i} className={`at-hint${i === 2 ? ' is-answer' : ''}`} initial={{ opacity: 0, y: -10, rotate: i % 2 ? 1.2 : -1.2 }} animate={{ opacity: 1, y: 0, rotate: i % 2 ? 0.8 : -0.8 }}>
              <div className="at-hint-label">Quill's note {i + 1}{i === 2 ? ' · the whole spell' : ''}</div>
              {i === 2 ? <pre>{h}</pre> : <p>{h}</p>}
            </motion.div>
          ))}
          {session.revealed && (
            <div className="at-hint is-answer">
              <div className="at-hint-label"><Eye size={13} /> The Archmage's own spell</div>
              <pre>{trial.solution}</pre>
              <button className="at-btn at-btn--ghost at-btn--small" onClick={useSolution}><Copy size={14} /> Copy it onto your page</button>
            </div>
          )}
          {hintsShown < trial.hints.length ? (
            <button className="at-btn at-btn--ghost" onClick={askHint}><Lightbulb size={15} /> Ask Quill for a note {hintsShown === 0 ? '(costs a star)' : ''}</button>
          ) : !session.revealed && (
            <button className="at-btn at-btn--ghost" onClick={reveal}><Eye size={15} /> Read the Archmage's spell (1★, quarter XP)</button>
          )}
        </div>
      </section>

      <section className="at-manuscript">
        <div className="at-page">
          <div className="at-page-bar">
            <span className="at-file-tab">spell.py</span>
            <span className={`at-py-status is-${status}`}>{status === 'ready' ? 'Python 3.14 ready' : status === 'error' ? 'Python failed to load' : 'Waking Python…'}</span>
            <span className="at-grow" />
            <span className={`at-reagents${underPar ? ' is-under' : ''}`} title="Reagents: every name, number, string and operator in your spell. Pass with no more than the Archmage used and the trial is gilded.">
              <Scale size={13} /> {reagents}<span className="at-dim"> / par {par}</span>
            </span>
            <button className="at-icon-btn" onClick={resetCode} title="Start over from the starter code" aria-label="Reset code"><RotateCcw size={15} /></button>
          </div>
          {givenEntries.length > 0 && (
            <div className="at-given" title="The tower sets these before your spell runs. Customers bring other values too.">
              <span className="at-given-label">On the bench:</span>
              {givenEntries.map(([k, v]) => <span key={k} className="at-given-chip"><b>{k}</b> = {v}</span>)}
            </div>
          )}
          <PyEditor ref={editor} value={code} onChange={onChange} onRun={run} onCast={serve} sound={sound} />
          {steps && steps.length > 1 && (
            <Hourglass
              steps={steps}
              index={stepIdx ?? steps.length - 1}
              playing={playing}
              cut={result?.traceCut}
              onSeek={(i) => { setPlaying(false); setStepIdx(i >= steps.length - 1 ? null : i); }}
              onToggle={() => { if (playing) setPlaying(false); else { if (stepIdx === null) setStepIdx(0); setPlaying(true); } }}
            />
          )}
          <div className="at-actions">
            <span className="at-kbd-hint">Ctrl+Enter test brew · Ctrl+Shift+Enter serve</span>
            <span className="at-grow" />
            <button className="at-btn" onClick={run} disabled={running}>
              {running && cast !== 'serving' ? <Loader2 size={15} className="at-spin" /> : <Play size={15} />} Test brew
            </button>
            <button className="at-btn at-btn--serve" onClick={serve} disabled={running}>
              {cast === 'serving' && running ? <Loader2 size={16} className="at-spin" /> : <HandCoins size={16} />} Serve the customers
            </button>
          </div>
        </div>
      </section>

      <section className="at-apparatus">
        <div className="at-label-row">
          <span className="at-label">The shelf</span>
          <span className="at-dim at-small">{atStep ? 'as it was at this step' : result ? 'after the spell ran' : 'your variables live here'}</span>
        </div>
        <Shelf stack={stack} prevStack={prevStack} />
        <div className="at-label-row">
          <span className="at-label">The ledger</span>
          <span className="at-dim at-small">what the spell printed</span>
        </div>
        <Ledger
          text={ledgerText}
          error={stepIdx === null ? <ErrorNote result={result} src={code} /> : null}
          placeholder={result ? '(nothing printed yet)' : 'Press Test brew to watch your spell run, line by line.'}
        />
      </section>

      <section className="at-counter-wrap">
        <Counter checks={trial.checks} results={checks} served={served} state={cast} trialId={trial.id} />
      </section>
    </div>
  );
}
