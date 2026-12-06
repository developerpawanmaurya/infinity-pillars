import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BookOpen, Check, ChevronDown, Lightbulb, Radio, ScanLine, Send, ShieldAlert, X, Eye } from 'lucide-react';
import { runRegex } from '../engine/client.js';
import { judge } from '../engine/judge.js';
import { MODE_LABEL } from '../data/ops.js';
import { sfx } from '../audio.js';
import { Highlighted, Oriole, PatternTokens, SignalWave, Typed, visible } from './Bits.jsx';
import { PatternInput, ReplaceInput, XRay } from './PatternInput.jsx';

const collectLabel = (c) => (!c ? 'the whole match' : typeof c === 'number' ? `capture group ${c}` : `the group named “${c}”`);

function MatchBoard({ result }) {
  const rows = result?.rows || [];
  const targets = rows.filter((r) => r.kind === 'target');
  const decoys = rows.filter((r) => r.kind === 'decoy');
  const Col = ({ title, sub, items, kind }) => (
    <div className={`cr-col cr-col--${kind}`}>
      <div className="cr-col-head"><span>{title}</span><span className="cr-dim">{sub}</span></div>
      <ul>
        {items.map((r) => (
          <li key={r.text} className={`cr-line ${r.ok ? 'ok' : 'bad'}${r.matched ? ' hit' : ''}`}>
            <span className="cr-line-icon" aria-label={r.ok ? 'correct' : 'wrong'}>{r.ok ? <Check size={14} /> : <X size={14} />}</span>
            <Highlighted text={r.text} spans={r.spans} />
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <div className="cr-board cr-board--match">
      <Col title="Must catch" sub={`${targets.filter((r) => r.ok).length}/${targets.length} caught`} items={targets} kind="target" />
      <Col title="Must ignore" sub={`${decoys.filter((r) => r.ok).length}/${decoys.length} ignored`} items={decoys} kind="decoy" />
    </div>
  );
}

function ExtractBoard({ level, result }) {
  const collected = result?.collected || [];
  const want = level.want;
  const n = Math.max(want.length, collected.length);
  return (
    <div className="cr-board cr-board--extract">
      <div className="cr-intercept">
        <div className="cr-col-head"><span>Intercepted message</span><span className="cr-dim">{result?.spans?.length || 0} matches</span></div>
        <pre className="cr-msg"><Highlighted text={level.text} spans={result?.spans || []} /></pre>
      </div>
      <div className="cr-collect">
        <div className="cr-col-head"><span>Collecting {collectLabel(level.collect)}</span><span className="cr-dim">{collected.filter((c, i) => c === want[i]).length}/{want.length} right</span></div>
        <div className="cr-chips">
          {Array.from({ length: n }, (_, i) => {
            const got = collected[i];
            const w = want[i];
            const ok = i < collected.length && got === w;
            const extra = i >= want.length;
            return (
              <div key={i} className={`cr-chip ${ok ? 'ok' : extra ? 'extra' : i < collected.length ? 'bad' : 'missing'}`}>
                <span className="cr-chip-n">{i + 1}</span>
                <span className="cr-chip-want">{extra ? 'not wanted' : visible(w)}</span>
                <span className="cr-chip-got">{i < collected.length ? visible(got) : '—'}</span>
              </div>
            );
          })}
        </div>
        <div className="cr-chip-legend cr-dim"><span>top: wanted</span><span>bottom: your pattern collected</span></div>
      </div>
    </div>
  );
}

function ReplaceBoard({ level, result }) {
  const out = result?.output ?? level.text;
  const outLines = out.split('\n');
  const wantLines = level.want.split('\n');
  return (
    <div className="cr-board cr-board--replace">
      <div className="cr-intercept">
        <div className="cr-col-head"><span>Ciphertext</span><span className="cr-dim">{result?.spans?.length || 0} matches replaced</span></div>
        <pre className="cr-msg"><Highlighted text={level.text} spans={result?.spans || []} /></pre>
      </div>
      <div className="cr-intercept">
        <div className="cr-col-head"><span>Your output</span><span className="cr-dim">{Math.round((result?.score || 0) * 100)}% decoded</span></div>
        <pre className="cr-msg cr-out">
          {outLines.map((ln, i) => (
            <span key={i} className={ln === wantLines[i] ? 'ok' : 'bad'}>{ln}{i < outLines.length - 1 ? '\n' : ''}</span>
          ))}
        </pre>
      </div>
      <div className="cr-intercept cr-target">
        <div className="cr-col-head"><span>Expected plaintext</span></div>
        <pre className="cr-msg">{level.want}</pre>
      </div>
    </div>
  );
}

export default function Console({ level, op, api, sound, motionOn, onSolved }) {
  const { progress } = api;
  const draft = progress.drafts[level.id];
  const [pattern, setPattern] = useState(draft?.pattern ?? '');
  const [flags, setFlags] = useState(draft?.flags ?? '');
  const [replace, setReplace] = useState(draft?.replace ?? '');
  const [result, setResult] = useState(null);
  const [meltdown, setMeltdown] = useState(false);
  const [verdict, setVerdict] = useState(null);
  const [shake, setShake] = useState(0);
  const [showLesson, setShowLesson] = useState(level.index === 0 || !progress.levels[level.id]);
  const [showXray, setShowXray] = useState(true);
  const [busy, setBusy] = useState(false);
  const session = api.session(level.id);
  const hintsShown = session.hints;
  const prev = progress.levels[level.id];
  const lastOk = useRef(false);

  useEffect(() => { api.startLevel(level.id); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [level.id]);

  const attempt = useMemo(() => ({ pattern, flags, replace: level.mode === 'replace' ? replace : undefined }), [pattern, flags, replace, level.mode]);

  // Live judging as the learner types.
  useEffect(() => {
    let alive = true;
    const id = setTimeout(async () => {
      const r = await runRegex(level, attempt);
      if (!alive || r.stale) return;
      if (r.timeout) {
        setMeltdown(true);
        if (sound) sfx.meltdown();
        api.meltdown();
        return;
      }
      setMeltdown(false);
      setResult(r);
      if (r.ok && !lastOk.current && sound) sfx.lock();
      lastOk.current = !!r.ok;
    }, 110);
    return () => { alive = false; clearTimeout(id); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt, level]);

  useEffect(() => { api.saveDraft(level.id, attempt); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [attempt]);

  const transmit = useCallback(async () => {
    if (busy) return;
    if (!pattern) { setVerdict({ ok: false, msg: 'Nothing to transmit yet. Type a pattern first.' }); return; }
    setBusy(true);
    if (sound) sfx.transmit();
    const r = await runRegex(level, attempt);
    setBusy(false);
    if (r.timeout) { setMeltdown(true); api.meltdown(); if (sound) sfx.meltdown(); return; }
    if (r.ok) {
      if (sound) sfx.decrypt();
      const reward = api.crack(level.id, pattern);
      onSolved(reward);
      return;
    }
    api.rejected(level.id);
    if (sound) sfx.denied();
    setShake((n) => n + 1);
    let msg = 'Transmission rejected.';
    if (r.error) msg = `The decoder can't read that pattern: ${r.error}`;
    else if (r.mode === 'match') {
      const missed = r.rows.filter((x) => x.kind === 'target' && !x.ok).length;
      const caught = r.rows.filter((x) => x.kind === 'decoy' && !x.ok).length;
      msg = [missed && `${missed} target${missed > 1 ? 's' : ''} missed`, caught && `${caught} decoy${caught > 1 ? 's' : ''} caught`].filter(Boolean).join(', ') || msg;
      if (!missed && !caught && r.requireFails.length) msg = `Right result, but this intercept is about ${r.requireFails.join(' and ')}. Use it.`;
    } else if (r.mode === 'extract') {
      if (r.collected.length !== r.want.length) msg = `Collected ${r.collected.length} item${r.collected.length === 1 ? '' : 's'}, expected ${r.want.length}.`;
      else if (r.requireFails.length && r.score === 1) msg = `Right result, but this intercept is about ${r.requireFails.join(' and ')}. Use it.`;
      else msg = 'Some collected items are wrong.';
    } else if (r.mode === 'replace') {
      msg = r.output === r.want && r.requireFails.length ? `Right result, but this intercept is about ${r.requireFails.join(' and ')}. Use it.` : `The output doesn't match the plaintext yet (${Math.round(r.score * 100)}% there).`;
      if (r.output !== r.want && r.spans.length === 1 && !flags.includes('g')) msg += ' Only the first match was replaced: is the g flag on?';
    }
    setVerdict({ ok: false, msg });
  }, [busy, pattern, sound, level, attempt, api, onSolved, flags]);

  const hint = () => {
    if (sound) sfx.static();
    api.useHint(level.id);
  };
  const reveal = () => {
    api.reveal(level.id);
    setPattern(level.solution.pattern);
    setFlags(level.solution.flags);
    if (level.mode === 'replace') setReplace(level.solution.replace);
  };

  const score = meltdown ? 0 : result?.score || 0;
  const ok = !!result?.ok && !meltdown;
  const len = pattern.length;

  return (
    <div className="cr-console">
      <aside className="cr-side">
        <div className="cr-crumb">
          <span style={{ color: op.color }}>OP {op.n} · {op.city.toUpperCase()}</span>
          <span className="cr-dim">Intercept {level.index + 1}/{op.levels.length}{level.big ? ' · FINAL' : ''}</span>
        </div>
        <h1 className="cr-level-title">{level.title}</h1>
        <div className="cr-brief">
          <Oriole size={46} />
          <div>
            <div className="cr-kicker">Oriole · handler</div>
            <p><Typed text={level.brief} instant={!motionOn || !!prev} /></p>
          </div>
        </div>
        <div className="cr-task">
          <div className="cr-kicker"><Radio size={12} /> {MODE_LABEL[level.mode]} mission</div>
          <p>{level.task}</p>
          {level.requires?.length ? <p className="cr-small cr-dim">Must use {level.requires.map((q) => q.label).join(' and ')}.</p> : null}
        </div>

        <div className="cr-card">
          <button type="button" className="cr-card-toggle" onClick={() => setShowLesson((v) => !v)} aria-expanded={showLesson}>
            <span><BookOpen size={14} /> Field manual: {level.lesson.title}</span>
            <ChevronDown size={16} className={showLesson ? 'rot' : ''} />
          </button>
          <AnimatePresence initial={false}>
            {showLesson && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="cr-card-body">
                <p>{level.lesson.body}</p>
                <LessonExample example={level.lesson.example} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="cr-card cr-hints">
          <div className="cr-card-toggle static"><span><Lightbulb size={14} /> Ask Oriole</span><span className="cr-dim cr-small">{hintsShown}/3 used</span></div>
          <div className="cr-card-body">
            {level.hints.slice(0, hintsShown).map((h, i) => (
              <motion.p key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="cr-hint"><span>{i + 1}</span>{i === 2 ? <code>{h}</code> : h}</motion.p>
            ))}
            {hintsShown < 3 ? (
              <button type="button" className="cr-btn ghost sm" onClick={hint}>{hintsShown ? 'Another hint' : 'Get a hint'} <span className="cr-dim">(costs the no-hints star)</span></button>
            ) : !session.revealed ? (
              <button type="button" className="cr-btn ghost sm" onClick={reveal}><Eye size={14} /> Fill in the answer <span className="cr-dim">(1 star only)</span></button>
            ) : <p className="cr-small cr-dim">Answer filled in. Study it, then transmit.</p>}
          </div>
        </div>
      </aside>

      <section className="cr-main-col">
        <motion.div key={shake} className="cr-panel cr-pattern-panel" animate={shake ? { x: [0, -10, 10, -6, 6, 0] } : {}} transition={{ duration: 0.35 }}>
          <div className="cr-panel-head">
            <span className="cr-kicker"><ScanLine size={12} /> Pattern</span>
            <span className={`cr-par ${len && len <= level.par ? 'under' : ''}`}>length {len} · par {level.par}</span>
          </div>
          <PatternInput
            value={pattern}
            onChange={(v) => { setPattern(v); setVerdict(null); }}
            flags={flags}
            onFlags={(f) => { setFlags(f); setVerdict(null); }}
            onSubmit={transmit}
            sound={sound}
            autoFocus
            forcedG={level.mode === 'extract'}
          />
          {level.mode === 'replace' && <ReplaceInput value={replace} onChange={(v) => { setReplace(v); setVerdict(null); }} onSubmit={transmit} sound={sound} />}
          <div className="cr-status">
            {meltdown ? (
              <span className="cr-err"><ShieldAlert size={14} /> MELTDOWN: the decoder froze on this pattern and had to be restarted. Nested repeats like (\w+)* can take forever on a failing line.</span>
            ) : result?.error ? (
              <span className="cr-err"><ShieldAlert size={14} /> {result.error}</span>
            ) : result?.requireFails?.length && !result.empty ? (
              <span className="cr-warn">Still needed: {result.requireFails.join(', ')}</span>
            ) : ok ? (
              <span className="cr-good"><Check size={14} /> Signal locked. Press Transmit or Enter.</span>
            ) : (
              <span className="cr-dim">{pattern ? 'Adjust until every line is green.' : 'Start typing. Every line updates as you type.'}</span>
            )}
          </div>
          <div className="cr-xray-wrap">
            <button type="button" className="cr-link" onClick={() => setShowXray((v) => !v)}>{showXray ? 'Hide' : 'Show'} pattern X-ray</button>
            {showXray && <XRay pattern={pattern} compact />}
          </div>
        </motion.div>

        <div className={`cr-panel cr-signal${ok ? ' locked' : ''}`}>
          <div className="cr-signal-top">
            <span className="cr-kicker">Signal clarity</span>
            <span className="cr-signal-pct">{Math.round(score * 100)}%</span>
          </div>
          <SignalWave score={score} ok={ok} error={meltdown || !!result?.error} on={motionOn} />
          <div className="cr-meter"><div style={{ width: `${score * 100}%` }} /></div>
        </div>

        <div className="cr-panel">
          {level.mode === 'match' && <MatchBoard result={result} />}
          {level.mode === 'extract' && <ExtractBoard level={level} result={result} />}
          {level.mode === 'replace' && <ReplaceBoard level={level} result={result} />}
        </div>

        <div className="cr-transmit-row">
          <AnimatePresence>
            {verdict && (
              <motion.div className="cr-verdict" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <ShieldAlert size={14} /> {verdict.msg}
              </motion.div>
            )}
          </AnimatePresence>
          <div className="cr-objectives cr-small">
            <span className={prev?.solved ? 'done' : ''}>★ Crack it</span>
            <span className={hintsShown === 0 && !session.revealed ? '' : 'lost'}>★ No hints</span>
            <span className={len && len <= level.par ? 'done' : ''}>★ Pattern ≤ {level.par} chars</span>
          </div>
          <button type="button" className={`cr-btn primary big${ok ? ' ready' : ''}`} onClick={transmit} disabled={busy}>
            <Send size={16} /> Transmit
          </button>
        </div>
      </section>
    </div>
  );
}

// Field-manual examples are written by us and known to be fast, so they run
// on the main thread (and don't compete with the live decoder worker).
export function LessonExample({ example }) {
  const r = useMemo(() => judge({ mode: 'lab', text: example.text }, { pattern: example.pattern, flags: example.flags }), [example]);
  return (
    <div className="cr-example">
      <div className="cr-example-pat">/<PatternTokens pattern={example.pattern} />/<span className="cr-dim">{example.flags}</span></div>
      <pre className="cr-msg sm"><Highlighted text={example.text} spans={r?.spans || []} /></pre>
    </div>
  );
}
