import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, Sparkles, RotateCcw, Lightbulb, BookOpen, ScrollText, Copy, Loader2, Check, X as XIcon, Eye } from 'lucide-react';
import PyEditor from './PyEditor.jsx';
import { Quill, Typed, Cauldron } from './Bits.jsx';
import { givenLines, trialXp } from '../data/floors.js';
import { python } from '../engine/client.js';
import { explainError, withSourceLine } from '../engine/explain.js';
import { sfx } from '../audio.js';

export function usePythonStatus() {
  const [s, setS] = useState(python.status);
  useEffect(() => python.subscribe(setS), []);
  return s;
}

export function Output({ result, running, src, placeholder }) {
  if (running) return <div className="at-out-body at-dim"><Loader2 size={14} className="at-spin" /> The spell is running…</div>;
  if (!result) return <div className="at-out-body at-dim">{placeholder || 'Run your spell to see what it prints.'}</div>;
  if (result.fatal) return <div className="at-out-body at-out-error">The Python engine failed: {result.fatal}</div>;
  if (result.timeout) {
    return (
      <div className="at-out-body">
        <div className="at-out-error">The spell was still running after {result.limit / 1000} seconds, so the tower stopped it.</div>
        <div className="at-err-note">A loop that never ends? Check that a while loop's condition eventually turns False, and that a recursive function has a base case.</div>
      </div>
    );
  }
  const err = withSourceLine(result.error, src);
  const note = explainError(err);
  return (
    <div className="at-out-body">
      {result.out ? <pre className="at-out-text">{result.out}</pre> : !err && <div className="at-dim">(The spell ran and printed nothing.)</div>}
      {err && (
        <div className="at-err">
          <div className="at-out-error">{err.line ? `Line ${err.line}: ` : ''}{err.type}: {err.message}</div>
          {err.text && <pre className="at-err-code">{err.text.trim()}</pre>}
          {note && <div className="at-err-note">{note}</div>}
        </div>
      )}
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
  const [cast, setCast] = useState('idle'); // idle | casting | pass | fail | error
  const [lit, setLit] = useState(-1);
  const [tab, setTab] = useState('task');
  const editor = useRef(null);
  const session = api.session(trial.id);
  const hintsShown = session.hints;
  const solvedBefore = !!progress.trials[trial.id]?.solved;
  const given = givenLines(trial);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { api.startTrial(trial.id); python.boot(); }, [trial.id]);

  const onChange = useCallback((v) => { setCode(v); api.saveDraft(trial.id, v); }, [api, trial.id]);

  const run = useCallback(async () => {
    if (running) return;
    const src = editor.current?.getValue() ?? code;
    setRunning(true);
    if (sound) sfx.run();
    const r = await python.run(src, { mode: 'run', given: trial.given });
    setRunning(false);
    setResult(r);
    api.recordRun(r);
    editor.current?.markLine(r.error?.line);
    if ((r.error || r.timeout) && sound) sfx.error();
  }, [running, code, trial.given, sound, api]);

  const castSpell = useCallback(async () => {
    if (running) return;
    const src = editor.current?.getValue() ?? code;
    setRunning(true);
    setCast('casting');
    setChecks(null);
    setLit(-1);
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
    // Light the runes one by one.
    const step = motionOn ? 170 : 0;
    r.checks.forEach((c, i) => setTimeout(() => { setLit(i); if (sound) (c.ok ? sfx.rune(i) : sfx.error()); }, step * (i + 1)));
    const allOk = r.checks.every((c) => c.ok);
    setTimeout(() => {
      if (allOk) {
        setCast('pass');
        if (sound) sfx.brew();
        const reward = api.solveTrial(trial.id);
        setTimeout(() => onSolved(reward), motionOn ? 500 : 0);
      } else {
        setCast('fail');
        api.failedCast(trial.id);
        if (sound) sfx.fizzle();
      }
    }, step * (r.checks.length + 1) + 100);
  }, [running, code, trial, sound, api, motionOn, onSolved]);

  const resetCode = () => { setCode(starter); api.saveDraft(trial.id, starter); setResult(null); setChecks(null); setCast('idle'); };
  const askHint = () => { if (hintsShown < trial.hints.length) { api.useHint(trial.id); if (sound) sfx.page(); } };
  const reveal = () => { api.reveal(trial.id); };
  const useSolution = () => { setCode(trial.solution); api.saveDraft(trial.id, trial.solution); };

  const passed = checks ? checks.filter((c) => c.ok).length : 0;
  const quillMood = cast === 'pass' ? 'happy' : cast === 'fail' || cast === 'error' ? 'worried' : 'calm';
  const quillLine = useMemo(() => {
    if (cast === 'pass') return 'The runes are lit! Brewing…';
    if (cast === 'error') return 'The spell broke before the runes could read it. The scrying glass shows where.';
    if (cast === 'fail') return `${passed} of ${checks?.length} runes lit. Read the dark ones: they say what the tower expected.`;
    return trial.story;
  }, [cast, passed, checks, trial.story]);

  return (
    <div className="at-bench" style={{ '--fc': floor.color }}>
      <section className="at-scroll">
        <div className="at-kicker">Floor {floor.n} · {floor.name} · {trial.big ? 'Grand Work' : `Trial ${floor.n}-${trial.index + 1}`}</div>
        <h1 className="at-trial-title">{trial.title}{solvedBefore && <span className="at-solved-tag">Brewed</span>}</h1>

        <div className="at-bubble-row">
          <Quill size={58} mood={quillMood} />
          <div className="at-bubble">
            <div className="at-speaker">Quill</div>
            <p><Typed key={quillLine} text={quillLine} instant={!motionOn} /></p>
          </div>
        </div>

        <div className="at-tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'task'} className={tab === 'task' ? 'is-on' : ''} onClick={() => setTab('task')}><ScrollText size={14} /> The task</button>
          <button role="tab" aria-selected={tab === 'grimoire'} className={tab === 'grimoire' ? 'is-on' : ''} onClick={() => { setTab('grimoire'); if (sound) sfx.page(); }}><BookOpen size={14} /> Grimoire: {trial.lesson.title}</button>
        </div>

        <AnimatePresence mode="wait">
          {tab === 'task' ? (
            <motion.div key="task" className="at-task" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <p className="at-task-text">{trial.task}</p>
              <div className="at-task-foot">
                <span>{trialXp(trial)} XP</span>
                <span>3★: no hints, pass within 2 casts</span>
              </div>
              <button className="at-link-btn" onClick={() => setTab('grimoire')}><BookOpen size={14} /> New to {trial.lesson.title}? Read the grimoire page first.</button>
            </motion.div>
          ) : (
            <motion.div key="grim" className="at-grimoire-page" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <h3>{trial.lesson.title}</h3>
              <p>{trial.lesson.body}</p>
              <pre className="at-example">{trial.lesson.example}</pre>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="at-hints">
          {trial.hints.slice(0, hintsShown).map((h, i) => (
            <motion.div key={i} className={`at-hint${i === 2 ? ' is-answer' : ''}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
              <div className="at-hint-label"><Lightbulb size={13} /> Hint {i + 1}{i === 2 ? ' (the whole spell)' : ''}</div>
              {i === 2 ? <pre>{h}</pre> : <p>{h}</p>}
            </motion.div>
          ))}
          {session.revealed && (
            <div className="at-hint is-answer">
              <div className="at-hint-label"><Eye size={13} /> The Archmage's own spell</div>
              <pre>{trial.solution}</pre>
              <button className="at-btn at-btn--ghost" onClick={useSolution}><Copy size={14} /> Put it in the editor</button>
            </div>
          )}
          {hintsShown < trial.hints.length ? (
            <button className="at-btn at-btn--ghost" onClick={askHint}><Lightbulb size={15} /> Ask Quill for a hint {hintsShown === 0 ? '(costs a star)' : ''}</button>
          ) : !session.revealed && (
            <button className="at-btn at-btn--ghost" onClick={reveal}><Eye size={15} /> Show the Archmage's spell (1★, quarter XP)</button>
          )}
        </div>
      </section>

      <section className="at-desk">
        <div className="at-editor-card">
          <div className="at-editor-bar">
            <span className="at-file-tab">spell.py</span>
            <span className={`at-py-status is-${status}`}>{status === 'ready' ? 'Python 3.14' : status === 'error' ? 'Python failed to load' : 'Waking Python…'}</span>
            <span className="at-grow" />
            <button className="at-icon-btn" onClick={resetCode} title="Start over from the starter code" aria-label="Reset code"><RotateCcw size={16} /></button>
          </div>
          {given.length > 0 && (
            <div className="at-given" title="The tower sets these before your spell runs. The checks try other values too.">
              <div className="at-given-label">The tower gives you</div>
              <pre>{given.join('\n')}</pre>
            </div>
          )}
          <PyEditor ref={editor} value={code} onChange={onChange} onRun={run} onCast={castSpell} sound={sound} />
          <div className="at-actions">
            <span className="at-kbd-hint">Ctrl+Enter runs · Ctrl+Shift+Enter casts</span>
            <span className="at-grow" />
            <button className="at-btn at-btn--ghost" onClick={run} disabled={running}><Play size={15} /> Run</button>
            <button className="at-btn at-btn--cast" onClick={castSpell} disabled={running}>
              {cast === 'casting' ? <Loader2 size={16} className="at-spin" /> : <Sparkles size={16} />} Cast the spell
            </button>
          </div>
        </div>

        <div className="at-bottom">
          <div className="at-panel at-output">
            <div className="at-panel-label">Scrying glass <span className="at-dim">output</span></div>
            <Output result={result} running={running && cast !== 'casting'} src={code} />
          </div>
          <div className={`at-panel at-runes is-${cast}`}>
            <div className="at-panel-label">
              Runes <span className="at-dim">{checks ? `${passed}/${checks.length} lit` : `${trial.checks.length} check${trial.checks.length === 1 ? '' : 's'}`}</span>
            </div>
            <div className="at-runes-body">
              <Cauldron state={cast === 'pass' ? 'pass' : cast === 'fail' ? 'fail' : cast === 'error' ? 'error' : 'idle'} color={floor.color} />
              <ul className="at-rune-list">
                {trial.checks.map((c, i) => {
                  const res = checks?.[i];
                  const shown = res && lit >= i;
                  return (
                    <li key={i} className={shown ? (res.ok ? 'is-ok' : 'is-bad') : ''}>
                      <span className="at-rune-dot">{shown ? (res.ok ? <Check size={12} /> : <XIcon size={12} />) : '◇'}</span>
                      <span className="at-rune-text">
                        {c.label}
                        {shown && !res.ok && res.msg && <span className="at-rune-msg">{res.msg}</span>}
                        {shown && !res.ok && res.want !== undefined && (
                          <span className="at-diff">
                            <span><em>expected</em><pre>{res.want || '(nothing)'}</pre></span>
                            <span><em>yours</em><pre>{res.got || '(nothing)'}</pre></span>
                          </span>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
