import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence, LayoutGroup } from 'framer-motion';
import { BookOpen, ChevronDown, Keyboard, Hand, RotateCcw, Check, X } from 'lucide-react';
import { runRegex } from '../engine/client.js';
import { judge } from '../engine/judge.js';
import { splitReplacement } from '../engine/tiles.js';
import { MODE_LABEL } from '../data/ops.js';
import { kitFor, solutionTiles, cutPattern } from '../data/kits.js';
import { sfx } from '../audio.js';
import { Highlighted, Oriole, Riso, Seal, Slug, SlugLine, Typed, visible, RegMark } from './Bits.jsx';

let uid = 0;
const mk = (text) => ({ id: `s${(uid += 1)}`, text });
const join = (tiles) => tiles.map((t) => t.text).join('');
const collectLabel = (c) => (!c ? 'the whole match' : typeof c === 'number' ? `group ${c}` : `the group named “${c}”`);
const KIND_ORDER = ['lit', 'esc', 'dot', 'class', 'set', 'range', 'plate', 'quant', 'anchor', 'alt', 'group', 'look', 'backref'];
const COMPARTMENT = {
  lit: 'Letters', esc: 'Escapes', dot: 'Wildcard', class: 'Shorthands', set: 'Brackets', range: 'Ranges', plate: 'Cast plates',
  quant: 'Repeats', anchor: 'Positions', alt: 'Or', group: 'Groups', look: 'Lookarounds', backref: 'Back-refs',
};

// The last note is the answer: the pattern as slugs, then any words after it.
function AnswerNote({ text }) {
  const cut = text.indexOf('  ');
  const pat = cut > 0 ? text.slice(0, cut) : text;
  const rest = cut > 0 ? text.slice(cut).trim() : '';
  return <span className="cr-note-answer"><SlugLine pattern={pat} />{rest && <span className="cr-note-rest">{rest}</span>}</span>;
}

// ── Match: paper tapes slide between two trays as the pattern changes ──
function Trays({ result, started }) {
  const rows = result?.rows || [];
  const caught = rows.filter((r) => r.matched);
  const passed = rows.filter((r) => !r.matched);
  const targets = rows.filter((r) => r.kind === 'target');
  const decoys = rows.filter((r) => r.kind === 'decoy');
  const Tape = ({ r, i }) => (
    <motion.li
      layout
      layoutId={`tape-${r.text}`}
      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
      className={`cr-tape ${r.kind}${started ? (r.ok ? ' ok' : ' bad') : ''}`}
      style={{ '--tilt': `${((i * 37) % 7) - 3}` }}
    >
      <span className="cr-tape-tag">{r.kind === 'target' ? 'HALCYON' : 'civilian'}</span>
      <span className="cr-tape-text"><Highlighted text={r.text} spans={r.spans} /></span>
      {started && <span className="cr-tape-mark" aria-label={r.ok ? 'filed right' : 'filed wrong'}>{r.ok ? <Check size={14} /> : <X size={14} />}</span>}
    </motion.li>
  );
  return (
    <LayoutGroup>
      <div className="cr-trays">
        <section className="cr-tray catch">
          <header>
            <span className="cr-tray-name">Intercept</span>
            <span className="cr-tray-sub">lines your pattern matches</span>
            <span className="cr-tray-count">{targets.filter((r) => r.matched).length}/{targets.length} HALCYON</span>
          </header>
          <ul>{caught.map((r, i) => <Tape key={r.text} r={r} i={i} />)}</ul>
          {!caught.length && <p className="cr-tray-empty">Nothing caught yet. Set some type.</p>}
        </section>
        <section className="cr-tray pass">
          <header>
            <span className="cr-tray-name">Let through</span>
            <span className="cr-tray-sub">lines it ignores</span>
            <span className="cr-tray-count">{decoys.filter((r) => !r.matched).length}/{decoys.length} civilian</span>
          </header>
          <ul>{passed.map((r, i) => <Tape key={r.text} r={r} i={i} />)}</ul>
          {!passed.length && <p className="cr-tray-empty">Every line is caught. Too greedy?</p>}
        </section>
      </div>
    </LayoutGroup>
  );
}

// ── Extract: ink the telegram, tear off evidence tickets ──
function Tickets({ level, result }) {
  const collected = result?.collected || [];
  const want = level.want;
  const n = Math.max(want.length, collected.length);
  const right = collected.filter((c, i) => c === want[i]).length;
  return (
    <div className="cr-extract">
      <div className="cr-sheet telegram">
        <div className="cr-sheet-head"><span>Telegram</span><span>{result?.spans?.length || 0} inked</span></div>
        <pre className="cr-msg"><Highlighted text={level.text} spans={result?.spans || []} /></pre>
      </div>
      <div className="cr-tickets-head">
        <span>Evidence tickets · collecting {collectLabel(level.collect)}</span>
        <span>{right}/{want.length} right</span>
      </div>
      <ol className="cr-tickets">
        <AnimatePresence initial={false}>
          {Array.from({ length: n }, (_, i) => {
            const got = collected[i];
            const has = i < collected.length;
            const extra = i >= want.length;
            const ok = has && got === want[i];
            return (
              <motion.li
                key={i}
                layout
                initial={{ opacity: 0, y: -14, rotate: -4 }}
                animate={{ opacity: 1, y: 0, rotate: 0 }}
                exit={{ opacity: 0, scale: 0.8 }}
                className={`cr-ticket ${ok ? 'ok' : extra ? 'extra' : has ? 'bad' : 'empty'}`}
              >
                <span className="cr-ticket-n">No. {String(i + 1).padStart(2, '0')}</span>
                <span className="cr-ticket-want">{extra ? 'not wanted' : visible(want[i])}</span>
                <span className="cr-ticket-got">{has ? visible(got) : '—'}</span>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ol>
    </div>
  );
}

// ── Replace: ciphertext in, printed proof out, against the carbon copy ──
function Proof({ level, result }) {
  const out = result?.output ?? level.text;
  const outLines = out.split('\n');
  const wantLines = level.want.split('\n');
  return (
    <div className="cr-proofs">
      <div className="cr-sheet telegram">
        <div className="cr-sheet-head"><span>Ciphertext</span><span>{result?.spans?.length || 0} matched</span></div>
        <pre className="cr-msg"><Highlighted text={level.text} spans={result?.spans || []} /></pre>
      </div>
      <div className="cr-proof-arrow" aria-hidden="true">→</div>
      <div className="cr-sheet proof">
        <div className="cr-sheet-head"><span>Your proof</span><span>{Math.round((result?.score || 0) * 100)}% clean</span></div>
        <pre className="cr-msg">
          {outLines.map((ln, i) => (
            <span key={i} className={ln === wantLines[i] ? 'ok' : 'bad'}>{ln}{i < outLines.length - 1 ? '\n' : ''}</span>
          ))}
        </pre>
        <div className="cr-carbon">
          <div className="cr-sheet-head"><span>Carbon copy: what it must say</span></div>
          <pre className="cr-msg">{level.want}</pre>
        </div>
      </div>
    </div>
  );
}

// ── The composing stick: slugs in a brass rail, with a caret ──
function Stick({ label, tiles, caret, active, onActivate, onCaret, onRemove, onKey, replacement, children, empty }) {
  const ref = useRef(null);
  return (
    <div
      ref={ref}
      className={`cr-stick${active ? ' active' : ''}${replacement ? ' rep' : ''}`}
      tabIndex={0}
      role="group"
      aria-label={`${label}: ${join(tiles) || 'empty'}. Arrow keys move the caret, Backspace removes a slug, Enter pulls the press.`}
      onFocus={onActivate}
      onClick={onActivate}
      onKeyDown={onKey}
    >
      <span className="cr-stick-label">{label}</span>
      <div className="cr-stick-rail">
        <span className="cr-stick-end">{replacement ? '“' : '/'}</span>
        <div className="cr-stick-bed">
          {tiles.map((t, i) => (
            <React.Fragment key={t.id}>
              <button type="button" tabIndex={-1} className={`cr-gap${active && caret === i ? ' on' : ''}`} aria-label={`Move caret before slug ${i + 1}`} onClick={(e) => { e.stopPropagation(); onActivate(); onCaret(i); }} />
              <motion.span
                layout
                initial={{ y: -36, opacity: 0, rotate: -8, scale: 1.15 }}
                animate={{ y: 0, opacity: 1, rotate: 0, scale: 1 }}
                exit={{ y: 30, opacity: 0, scale: 0.8 }}
                transition={{ type: 'spring', stiffness: 520, damping: 26 }}
                className="cr-stick-slot"
              >
                <Slug text={t.text} replacement={replacement} tabIndex={-1} onClick={(e) => { e.stopPropagation(); onActivate(); onRemove(i); }} className="in-stick" />
              </motion.span>
            </React.Fragment>
          ))}
          <button type="button" tabIndex={-1} className={`cr-gap end${active && caret === tiles.length ? ' on' : ''}`} aria-label="Move caret to the end" onClick={(e) => { e.stopPropagation(); onActivate(); onCaret(tiles.length); }} />
          {!tiles.length && <span className="cr-stick-empty">{empty}</span>}
        </div>
        <span className="cr-stick-end">{replacement ? '”' : '/'}</span>
        {children}
      </div>
    </div>
  );
}

// ── The type case: a drawer of counted slugs, sorted into compartments ──
function TypeCase({ kit, used, onPick, replacement }) {
  const groups = useMemo(() => {
    const g = {};
    for (const s of kit) (g[s.kind] = g[s.kind] || []).push(s);
    return KIND_ORDER.filter((k) => g[k]).map((k) => [k, g[k]]);
  }, [kit]);
  return (
    <div className={`cr-case${replacement ? ' rep' : ''}`}>
      {groups.map(([k, list]) => (
        <div key={k} className={`cr-compartment k-${k}`}>
          <span className="cr-compartment-name">{replacement && k === 'lit' ? 'Text' : COMPARTMENT[k]}</span>
          <div className="cr-compartment-slugs">
            {list.map((s) => {
              const left = s.n - (used[s.text] || 0);
              return <Slug key={s.text} text={s.text} kind={s.kind} replacement={replacement} n={Math.max(0, left)} disabled={left <= 0} onClick={() => onPick(s.text)} />;
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

const countUsed = (tiles) => tiles.reduce((m, t) => { m[t.text] = (m[t.text] || 0) + 1; return m; }, {});

export default function Desk({ level, op, api, sound, motionOn, onSolved }) {
  const { progress } = api;
  const kit = kitFor(level);
  const draft = progress.drafts[level.id];
  const [tiles, setTiles] = useState(() => (draft?.tiles || cutPattern(draft?.pattern || '', level)).map(mk));
  const [rtiles, setRtiles] = useState(() => (draft?.rtiles || splitReplacement(draft?.replace || '')).map(mk));
  const [flags, setFlags] = useState(draft?.flags ?? '');
  const [caret, setCaret] = useState(() => (draft?.tiles || cutPattern(draft?.pattern || '', level)).length);
  const [rcaret, setRcaret] = useState(() => (draft?.rtiles || splitReplacement(draft?.replace || '')).length);
  const [activeStick, setActiveStick] = useState('p');
  const [keys, setKeys] = useState(false);
  const [result, setResult] = useState(null);
  const [meltdown, setMeltdown] = useState(false);
  const [verdict, setVerdict] = useState(null);
  const [pressing, setPressing] = useState(false);
  const [showLesson, setShowLesson] = useState(level.index === 0 || !progress.levels[level.id]);
  const session = api.session(level.id);
  const hintsShown = session.hints;
  const prev = progress.levels[level.id];
  const lastOk = useRef(false);

  const pattern = join(tiles);
  const replace = join(rtiles);
  const isRep = level.mode === 'replace';
  const forcedG = level.mode === 'extract';

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { api.startLevel(level.id); }, [level.id]);

  const attempt = useMemo(() => ({ pattern, flags, replace: isRep ? replace : undefined }), [pattern, flags, replace, isRep]);

  // Live proofing as type is set.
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
    }, 90);
    return () => { alive = false; clearTimeout(id); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt, level]);

  useEffect(() => {
    api.saveDraft(level.id, { pattern, flags, replace: isRep ? replace : undefined, tiles: tiles.map((t) => t.text), rtiles: isRep ? rtiles.map((t) => t.text) : undefined });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  const used = useMemo(() => countUsed(tiles), [tiles]);
  const rused = useMemo(() => countUsed(rtiles), [rtiles]);

  const place = (text) => {
    setVerdict(null);
    if (sound) sfx.clack();
    if (activeStick === 'r' && isRep) {
      setRtiles((t) => [...t.slice(0, rcaret), mk(text), ...t.slice(rcaret)]);
      setRcaret((c) => c + 1);
    } else {
      setTiles((t) => [...t.slice(0, caret), mk(text), ...t.slice(caret)]);
      setCaret((c) => c + 1);
    }
  };
  const remove = (which, i) => {
    setVerdict(null);
    if (sound) sfx.pop();
    if (which === 'r') { setRtiles((t) => t.filter((_, k) => k !== i)); setRcaret(i); } else { setTiles((t) => t.filter((_, k) => k !== i)); setCaret(i); }
  };
  const clearAll = () => {
    if (sound) sfx.pop();
    setTiles([]); setCaret(0); setRtiles([]); setRcaret(0); setVerdict(null);
  };

  const press = useCallback(async () => {
    if (pressing) return;
    if (!pattern) { setVerdict({ ok: false, msg: 'The stick is empty. Set some type from the case first.' }); return; }
    setPressing(true);
    if (sound) sfx.press();
    const [r] = await Promise.all([runRegex(level, attempt), new Promise((res) => setTimeout(res, motionOn ? 650 : 0))]);
    setPressing(false);
    if (r.timeout) { setMeltdown(true); api.meltdown(); if (sound) sfx.meltdown(); return; }
    if (r.ok) {
      if (sound) sfx.decrypt();
      onSolved(api.crack(level.id, pattern));
      return;
    }
    api.rejected(level.id);
    if (sound) sfx.denied();
    let msg = 'Misprint.';
    if (r.error) msg = `The press can't read that: ${r.error}`;
    else if (r.mode === 'match') {
      const missed = r.rows.filter((x) => x.kind === 'target' && !x.ok).length;
      const caught = r.rows.filter((x) => x.kind === 'decoy' && !x.ok).length;
      msg = [missed && `${missed} HALCYON line${missed > 1 ? 's' : ''} slipped through`, caught && `${caught} civilian line${caught > 1 ? 's' : ''} caught by mistake`].filter(Boolean).join(', ') || msg;
      if (!missed && !caught && r.requireFails.length) msg = `Right result, but this card is about ${r.requireFails.join(' and ')}. Use it.`;
    } else if (r.mode === 'extract') {
      if (r.collected.length !== r.want.length) msg = `${r.collected.length} ticket${r.collected.length === 1 ? '' : 's'} torn off, ${r.want.length} wanted.`;
      else if (r.requireFails.length && r.score === 1) msg = `Right result, but this card is about ${r.requireFails.join(' and ')}. Use it.`;
      else msg = 'Some tickets carry the wrong text.';
    } else if (r.mode === 'replace') {
      msg = r.output === r.want && r.requireFails.length ? `Right result, but this card is about ${r.requireFails.join(' and ')}. Use it.` : `The proof doesn't match the carbon copy yet (${Math.round(r.score * 100)}% clean).`;
      if (r.output !== r.want && r.spans.length === 1 && !flags.includes('g')) msg += ' Only the first match was replaced: is the g key down?';
    }
    setVerdict({ ok: false, msg, n: Date.now() });
  }, [pressing, pattern, sound, level, attempt, api, onSolved, flags, motionOn]);

  const keyNav = (which) => (e) => {
    const list = which === 'r' ? rtiles : tiles;
    const c = which === 'r' ? rcaret : caret;
    const set = which === 'r' ? setRcaret : setCaret;
    if (e.key === 'ArrowLeft') { e.preventDefault(); set(Math.max(0, c - 1)); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); set(Math.min(list.length, c + 1)); }
    else if (e.key === 'Home') { e.preventDefault(); set(0); }
    else if (e.key === 'End') { e.preventDefault(); set(list.length); }
    else if (e.key === 'Backspace' && c > 0) { e.preventDefault(); remove(which, c - 1); }
    else if (e.key === 'Delete' && c < list.length) { e.preventDefault(); remove(which, c); }
    else if (e.key === 'Enter') { e.preventDefault(); press(); }
  };

  const hint = () => { if (sound) sfx.static(); api.useHint(level.id); };
  const reveal = () => {
    api.reveal(level.id);
    const t = solutionTiles(level).map(mk);
    setTiles(t); setCaret(t.length);
    setFlags(level.solution.flags);
    if (isRep) { const r = splitReplacement(level.solution.replace).map(mk); setRtiles(r); setRcaret(r.length); }
    if (sound) sfx.clack();
  };

  const toggleFlag = (f) => {
    if (f === 'g' && forcedG) return;
    if (sound) sfx.clack();
    setFlags((s) => (s.includes(f) ? s.replace(f, '') : s + f));
    setVerdict(null);
  };

  const score = meltdown ? 0 : result?.score || 0;
  const ok = !!result?.ok && !meltdown;
  const len = pattern.length;
  const started = !!pattern;
  const objectives = [
    { label: 'Crack it', on: !!prev?.solved },
    { label: 'No notes from Oriole', on: hintsShown === 0 && !session.revealed, lost: hintsShown > 0 || session.revealed },
    { label: `Pattern ≤ ${level.par} chars`, on: !!len && len <= level.par },
  ];

  return (
    <div className={`cr-desk mode-${level.mode}`}>
      {/* ── Docket: the work order ── */}
      <aside className="cr-docket">
        <div className="cr-docket-card">
          <div className="cr-docket-crumb">
            <span>Drawer {op.n} · {op.city}</span>
            <span>Card {level.index + 1}/{op.levels.length}{level.big ? ' · final' : ''}</span>
          </div>
          <h1 className="cr-docket-title">{level.title}</h1>
          <div className="cr-note">
            <Oriole size={44} />
            <p><Typed text={level.brief} instant={!motionOn || !!prev} /></p>
          </div>
          <div className="cr-order">
            <div className="cr-order-kind">{MODE_LABEL[level.mode]} order</div>
            <p>{level.task}</p>
            {level.requires?.length ? <p className="cr-order-must">Must use {level.requires.map((q) => q.label).join(' and ')}.</p> : null}
          </div>
          <ul className="cr-objectives">
            {objectives.map((o) => <li key={o.label} className={o.on ? 'on' : o.lost ? 'lost' : ''}><Seal on={o.on} size={20} label="" /> {o.label}</li>)}
          </ul>
        </div>

        <div className="cr-specimen">
          <button type="button" className="cr-specimen-toggle" onClick={() => setShowLesson((v) => !v)} aria-expanded={showLesson}>
            <span><BookOpen size={15} /> Specimen: {level.lesson.title}</span>
            <ChevronDown size={16} className={showLesson ? 'rot' : ''} />
          </button>
          <AnimatePresence initial={false}>
            {showLesson && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="cr-specimen-body">
                <p>{level.lesson.body}</p>
                <LessonExample example={level.lesson.example} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="cr-notes">
          <div className="cr-notes-head"><span>Notes from Oriole</span><span>{hintsShown}/3 opened</span></div>
          {level.hints.slice(0, hintsShown).map((h, i) => (
            <motion.div key={i} initial={{ opacity: 0, rotate: -3, y: 8 }} animate={{ opacity: 1, rotate: i % 2 ? 0.6 : -0.8, y: 0 }} className="cr-note-slip">
              <span className="cr-note-n">{i + 1}</span>
              {i === 2 ? <AnswerNote text={h} /> : <span>{h}</span>}
            </motion.div>
          ))}
          {hintsShown < 3 ? (
            <button type="button" className="cr-btn ghost sm" onClick={hint}>Unfold a note <span className="cr-muted">(costs a seal)</span></button>
          ) : !session.revealed ? (
            <button type="button" className="cr-btn ghost sm" onClick={reveal}>Have Oriole set the type <span className="cr-muted">(1 seal only)</span></button>
          ) : <p className="cr-muted cr-small">Type set by Oriole. Study it, then pull the press.</p>}
        </div>
      </aside>

      {/* ── The bench ── */}
      <section className="cr-bench">
        <div className={`cr-impression${pressing ? ' pressing' : ''}`}>
          <div className="cr-bench-head">
            <Riso off={ok ? 0 : !started ? 0.35 : 1 - score * 0.85} className="cr-bench-title">{ok ? 'Ready to print' : meltdown ? 'Press jammed' : !started ? 'Set the type' : `${Math.round(score * 100)}% in register`}</Riso>
            <span className="cr-bench-hint">{meltdown
              ? 'The pattern took so long the press had to be stopped. Nested repeats like (\\w+)* can run forever on a failing line.'
              : result?.error ? `Can't read: ${result.error}`
                : result?.requireFails?.length && !result.empty ? `Still needed: ${result.requireFails.join(', ')}`
                  : ok ? 'Every line is right. Pull the lever.'
                    : level.mode === 'match' ? 'Set type until every HALCYON line is in Intercept and every civilian line is let through.'
                      : level.mode === 'extract' ? 'Set type until the tickets read exactly what is wanted.'
                        : 'Set type until your proof matches the carbon copy.'}</span>
          </div>
          <div className="cr-board">
            {level.mode === 'match' && <Trays result={result} started={started} />}
            {level.mode === 'extract' && <Tickets level={level} result={result} />}
            {level.mode === 'replace' && <Proof level={level} result={result} />}
            <AnimatePresence>
              {pressing && motionOn && <motion.div key="platen" className="cr-platen" initial={{ y: '-100%' }} animate={{ y: ['-100%', '0%', '0%', '-100%'] }} transition={{ duration: 0.65, times: [0, 0.35, 0.6, 1], ease: 'easeInOut' }} />}
            </AnimatePresence>
            <AnimatePresence>
              {verdict && !verdict.ok && (
                <motion.div key={verdict.n} className="cr-misprint" initial={{ scale: 2.2, opacity: 0, rotate: -14 }} animate={{ scale: 1, opacity: 1, rotate: -8 }} exit={{ opacity: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 22 }}>
                  Misprint
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        <motion.div className="cr-press" animate={verdict && !verdict.ok ? { x: [0, -8, 8, -5, 5, 0] } : {}} transition={{ duration: 0.35 }} key={verdict?.n || 'press'}>
          <div className="cr-press-top">
            <div className="cr-press-mode" role="group" aria-label="How to set type">
              <button type="button" className={!keys ? 'on' : ''} onClick={() => setKeys(false)}><Hand size={14} /> By hand</button>
              <button type="button" className={keys ? 'on' : ''} onClick={() => setKeys(true)}><Keyboard size={14} /> Keyboard</button>
            </div>
            <div className="cr-ruler" title={`${len} characters, par ${level.par}`}>
              <div className="cr-ruler-track">
                <div className={`cr-ruler-fill${len > level.par ? ' over' : ''}`} style={{ width: `${Math.min(100, (len / Math.max(level.par * 1.6, len, 1)) * 100)}%` }} />
                <div className="cr-ruler-par" style={{ left: `${(level.par / Math.max(level.par * 1.6, len, 1)) * 100}%` }}><span>par {level.par}</span></div>
              </div>
              <span className="cr-ruler-n">{len} ch</span>
            </div>
            <button type="button" className="cr-btn ghost sm" onClick={clearAll} disabled={!tiles.length && !rtiles.length}><RotateCcw size={13} /> Clear</button>
          </div>

          {keys ? (
            <div className="cr-keys">
              <label>
                <span className="cr-stick-label">Search pattern</span>
                <span className="cr-keys-row">/<input value={pattern} spellCheck={false} autoCapitalize="off" autoCorrect="off" autoFocus onChange={(e) => { const t = cutPattern(e.target.value, level).map(mk); setTiles(t); setCaret(t.length); setVerdict(null); }} onKeyDown={(e) => { if (e.key === 'Enter') press(); }} aria-label="Pattern" />/</span>
              </label>
              {isRep && (
                <label>
                  <span className="cr-stick-label">Print as</span>
                  <span className="cr-keys-row">“<input value={replace} spellCheck={false} onChange={(e) => { const t = splitReplacement(e.target.value).map(mk); setRtiles(t); setRcaret(t.length); setVerdict(null); }} onKeyDown={(e) => { if (e.key === 'Enter') press(); }} aria-label="Replacement" />”</span>
                </label>
              )}
              <p className="cr-muted cr-small">Typing ignores the case limits. Stars still count.</p>
            </div>
          ) : (
            <>
              <Stick
                label={isRep ? 'Search for' : 'Pattern'}
                tiles={tiles}
                caret={caret}
                active={activeStick === 'p' || !isRep}
                onActivate={() => setActiveStick('p')}
                onCaret={setCaret}
                onRemove={(i) => remove('p', i)}
                onKey={keyNav('p')}
                empty="Tap slugs in the case below to set them here"
              />
              {isRep && (
                <Stick
                  label="Print as"
                  replacement
                  tiles={rtiles}
                  caret={rcaret}
                  active={activeStick === 'r'}
                  onActivate={() => setActiveStick('r')}
                  onCaret={setRcaret}
                  onRemove={(i) => remove('r', i)}
                  onKey={keyNav('r')}
                  empty={level.solution.replace === '' ? 'Empty: matches print as nothing' : 'Tap here, then pick print slugs'}
                />
              )}
            </>
          )}

          <div className="cr-press-bottom">
            <div className="cr-flagkeys" role="group" aria-label="Flags">
              {['g', 'i', 'm', 's', 'u'].map((f) => {
                const on = flags.includes(f) || (f === 'g' && forcedG);
                return (
                  <button key={f} type="button" className={`cr-flagkey${on ? ' on' : ''}`} onClick={() => toggleFlag(f)} aria-pressed={on} title={{ g: 'global: every match', i: 'ignore case', m: 'multiline: ^ and $ per line', s: 'dotAll: . matches line breaks', u: 'unicode' }[f]}>
                    {f}
                  </button>
                );
              })}
              <span className="cr-flagkeys-label">flag keys</span>
            </div>
            <AnimatePresence>
              {verdict && <motion.p className="cr-verdict" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>{verdict.msg}</motion.p>}
            </AnimatePresence>
            <button type="button" className={`cr-lever${ok ? ' ready' : ''}${pressing ? ' pulled' : ''}`} onClick={press} disabled={pressing}>
              <span className="cr-lever-arm" aria-hidden="true"><span className="cr-lever-knob" /></span>
              <span className="cr-lever-text">Pull the press</span>
            </button>
          </div>
        </motion.div>

        {!keys && (
          <div className="cr-drawer">
            <div className="cr-drawer-head">
              <span>{isRep && activeStick === 'r' ? 'Print case' : 'Type case'}</span>
              <span className="cr-muted">{isRep ? 'Tap a stick to choose which one you are setting. ' : ''}Tap a slug to set it at the caret · tap a set slug to return it</span>
            </div>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={isRep ? activeStick : 'p'} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.16 }}>
                {isRep && activeStick === 'r'
                  ? <TypeCase kit={kit.replace} used={rused} onPick={place} replacement />
                  : <TypeCase kit={kit.pattern} used={used} onPick={place} />}
              </motion.div>
            </AnimatePresence>
          </div>
        )}
        <RegMark className="cr-bench-reg" />
      </section>
    </div>
  );
}

// Specimen examples are written by us and known to be fast, so they run on
// the main thread and don't compete with the live press worker.
export function LessonExample({ example }) {
  const r = useMemo(() => judge({ mode: 'lab', text: example.text }, { pattern: example.pattern, flags: example.flags }), [example]);
  return (
    <div className="cr-example">
      <div className="cr-example-pat"><SlugLine pattern={example.pattern} />{example.flags && <span className="cr-example-flags">{example.flags}</span>}</div>
      <pre className="cr-msg sm"><Highlighted text={example.text} spans={r?.spans || []} /></pre>
    </div>
  );
}
