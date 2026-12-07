import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Lightbulb, Eye, ScrollText, ArrowRight } from 'lucide-react';
import Foe from './Foe.jsx';
import StageView from './Stages.jsx';
import { Candle } from './Glyphs.jsx';
import { initStage, tryMove, oracle as oracleMove } from '../engine/mechanics.js';
import { roomHp } from '../data/depths.js';
import { sfx } from '../audio.js';

const cls = (...xs) => xs.filter(Boolean).join(' ');
const HIT_WORDS = ['Struck!', 'Slashed!', 'Cleft!', 'Wounded!', 'Pierced!', 'Smitten!'];
export const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

// Ink splatter for a landed blow: a few blots flung outwards.
function Splat({ seed }) {
  const blots = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 9) * Math.PI * 2 + seed;
    const d = 26 + ((i * 37 + seed * 11) % 30);
    return { x: Math.cos(a) * d, y: Math.sin(a) * d, r: 2 + ((i * 7) % 5) };
  });
  return (
    <svg className="dg-splat" viewBox="-70 -70 140 140" aria-hidden="true">
      {blots.map((b, i) => <circle key={i} cx={b.x} cy={b.y} r={b.r} />)}
      <path d="M-30 -18 L28 16" className="dg-splat-cut" />
    </svg>
  );
}

function FieldNotes({ room, depth, hintsShown, notes, open, onToggle }) {
  const [first, ...rest] = room.lesson.text;
  return (
    <article className={cls('dg-page is-left dg-notes', open && 'is-open')}>
      <button className="dg-notes-toggle" onClick={onToggle} aria-expanded={open}><ScrollText size={16} /> Field notes: {room.lesson.title}</button>
      <div className="dg-notes-body">
        <div className="dg-kicker">Field notes · Depth {ROMAN[depth.n]}, chamber {room.index + 1}</div>
        <h2 className="dg-notes-title">{room.lesson.title}</h2>
        <p className="dg-notes-text"><span className="dg-dropcap" style={{ color: depth.color }}>{first}</span>{rest.join('')}</p>
        {room.lesson.code && <pre className="dg-code">{room.lesson.code}</pre>}
        {hintsShown > 0 && (
          <div className="dg-hints">
            {room.hints.slice(0, hintsShown).map((h, i) => (
              <motion.p key={i} className="dg-hint" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}><span className="dg-fist" aria-hidden="true">☞</span> {h}</motion.p>
            ))}
          </div>
        )}
        {notes.length > 0 && (
          <div className="dg-learned">
            <div className="dg-kicker">Observed in this chamber</div>
            {notes.map((n, i) => <motion.p key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>{n}</motion.p>)}
          </div>
        )}
      </div>
    </article>
  );
}

export default function Room({ room, depth, api, sound, motionOn, onCleared, onExit }) {
  const maxHearts = room.boss ? 4 : 3;
  const total = useMemo(() => roomHp(room), [room]);
  const [stageIdx, setStageIdx] = useState(0);
  const [st, setSt] = useState(() => initStage(room.stages[0]));
  const [hearts, setHearts] = useState(maxHearts);
  const [dealt, setDealt] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [hints, setHints] = useState(0);
  const [oracleOn, setOracleOn] = useState(false);
  const [oracleUsed, setOracleUsed] = useState(false);
  const [flash, setFlash] = useState(null);
  const [msg, setMsg] = useState(null);
  const [fx, setFx] = useState({ n: 0, kind: null, word: '' });
  const [phase, setPhase] = useState('fight'); // fight | between | slain | ko
  const [wasKnocked, setWasKnocked] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [learned, setLearned] = useState([]);
  const [pokes, setPokes] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const started = useRef(Date.now());
  const stage = room.stages[stageIdx];

  useEffect(() => { api.enterRoom(room.id); }, [room.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const resetRoom = useCallback(() => {
    setStageIdx(0);
    setSt(initStage(room.stages[0]));
    setHearts(maxHearts);
    setDealt(0);
    setMistakes(0);
    setHints(0);
    setOracleOn(false);
    setOracleUsed(false);
    setFlash(null);
    setMsg(null);
    setLearned([]);
    setPhase('fight');
    setAttempt((a) => a + 1);
    started.current = Date.now();
  }, [room, maxHearts]);

  const nextStage = useCallback(() => {
    const ni = stageIdx + 1;
    setStageIdx(ni);
    setSt(initStage(room.stages[ni]));
    setFlash(null);
    setMsg(null);
    setPhase('fight');
  }, [stageIdx, room]);

  const onMove = useCallback((action) => {
    if (phase !== 'fight') return;
    const r = tryMove(stage, st, action);
    setFlash({ action: String(action), ok: r.ok, n: Date.now() });
    api.countMove(r.ok);
    if (!r.ok) {
      const h = hearts - 1;
      setHearts(h);
      setMistakes((m) => m + 1);
      setMsg({ ok: false, text: r.msg });
      setFx((f) => ({ n: f.n + 1, kind: 'hurt', word: '' }));
      if (sound) sfx.hurt();
      if (h <= 0) {
        setPhase('ko');
        setWasKnocked(true);
        api.knockedOut();
        if (sound) setTimeout(sfx.ko, 250);
      }
      return;
    }
    setSt(r.st);
    setOracleOn(false);
    const d = dealt + 1;
    setDealt(d);
    setFx((f) => ({ n: f.n + 1, kind: 'hit', word: HIT_WORDS[d % HIT_WORDS.length] }));
    if (sound) sfx.hit(d);
    if (!r.done) { setMsg(null); return; }
    if (stage.note) setLearned((l) => [...l, stage.note]);
    if (stageIdx + 1 < room.stages.length) {
      setPhase('between');
      setMsg(stage.note ? { ok: true, note: true, text: stage.note } : { ok: true, text: 'It staggers. Again!' });
      if (sound) setTimeout(sfx.stage, 120);
      if (!stage.note) setTimeout(nextStage, 900);
      return;
    }
    setPhase('slain');
    setMsg(stage.note ? { ok: true, note: true, text: stage.note } : null);
    if (sound) setTimeout(sfx.slay, 150);
    const elapsed = (Date.now() - started.current) / 1000;
    const notes = stage.note ? [...learned, stage.note] : learned;
    setTimeout(() => onCleared({ ...api.clearRoom(room.id, { mistakes, hints, oracle: oracleUsed, elapsed, wasKnocked }), notes }), stage.note ? 2200 : 1400);
  }, [phase, stage, st, hearts, dealt, stageIdx, room, sound, api, mistakes, hints, oracleUsed, wasKnocked, onCleared, nextStage, learned]);

  const useHint = () => {
    if (hints >= room.hints.length) return;
    setHints((h) => h + 1);
    setNotesOpen(true);
    api.countHelp('hints');
    if (sound) sfx.hint();
  };
  const useOracle = () => {
    if (phase !== 'fight') return;
    setOracleOn(true);
    if (!oracleUsed) api.countHelp('oracles');
    setOracleUsed(true);
    if (sound) sfx.hint();
  };
  const poke = () => {
    const n = pokes + 1;
    setPokes(n);
    setFx((f) => ({ n: f.n + 1, kind: 'poke', word: n >= 10 ? 'Enough!' : 'Hm?' }));
    if (n >= 10) api.poked();
  };

  const oracle = oracleOn && phase === 'fight' ? oracleMove(stage, st) : null;
  const hpPct = Math.max(0, 1 - dealt / total);
  const mood = phase === 'slain' ? 'dead' : hearts <= 1 ? 'angry' : 'idle';

  return (
    <div className={cls('dg-room', fx.kind === 'hurt' && motionOn && `is-shake-${fx.n % 2}`)} style={{ '--dc': depth.color }}>
      <div className="dg-room-bar">
        <button className="dg-btn dg-btn--ghost" onClick={onExit}><ArrowLeft size={15} /> The map</button>
        <div className="dg-room-title">
          <span className="dg-kicker">Depth {ROMAN[depth.n]} · {depth.name}{room.boss ? ' · Guardian' : ''}</span>
          <h1>{room.title}</h1>
        </div>
        <div className="dg-candles" aria-label={`${hearts} of ${maxHearts} candles lit`} title="Each wrong move snuffs a candle. Lose them all and you are knocked out.">
          {Array.from({ length: maxHearts }, (_, i) => <Candle key={i} lit={i < hearts} />)}
        </div>
      </div>

      <div className="dg-spread">
        <FieldNotes room={room} depth={depth} hintsShown={hints} notes={learned} open={notesOpen} onToggle={() => setNotesOpen((o) => !o)} />

        <article className="dg-page is-right dg-fight">
          <figure className={cls('dg-plate', room.boss && 'is-boss')}>
            <div className="dg-plate-frame">
              <div className="dg-foe-wrap" onClick={poke} role="presentation">
                <div key={fx.n} className={cls('dg-foe-anim', fx.kind && `is-${fx.kind}`)}>
                  <Foe foe={room.foe} boss={room.boss} mood={mood} size={room.boss ? 218 : 196} />
                </div>
                {fx.kind === 'hit' && <Splat key={`s${fx.n}`} seed={fx.n} />}
                <AnimatePresence>
                  {(fx.kind === 'hit' || fx.kind === 'poke') && (
                    <motion.div key={`w${fx.n}`} className="dg-hitword" initial={{ opacity: 0, y: 8, rotate: -8, scale: 0.7 }} animate={{ opacity: 1, y: -24, rotate: -4, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.45 }}>{fx.word}</motion.div>
                  )}
                </AnimatePresence>
                {phase === 'slain' && <motion.div className="dg-stamp" initial={{ scale: 2.2, opacity: 0, rotate: -24 }} animate={{ scale: 1, opacity: 1, rotate: -12 }} transition={{ type: 'spring', stiffness: 260, damping: 16 }}>Vanquished</motion.div>}
              </div>
            </div>
            <figcaption>
              <span className="dg-plate-no">Plate {ROMAN[depth.n]}.{room.index + 1}</span>
              <span className="dg-plate-name">{room.foe.name}</span>
              <span className="dg-vitality" title="Its vitality: every correct move wounds it">
                <span className="dg-vitality-fill" style={{ width: `${hpPct * 100}%` }} />
              </span>
            </figcaption>
          </figure>

          {stageIdx === 0 && dealt === 0 && mistakes === 0 && <p className="dg-story">{room.story}</p>}

          <div className="dg-prompt">
            <div className="dg-stage-marks" aria-label={`Trial ${stageIdx + 1} of ${room.stages.length}`}>
              {room.stages.map((_, i) => <span key={i} className={cls(i < stageIdx && 'is-done', i === stageIdx && 'is-now')}>{ROMAN[i + 1]}</span>)}
            </div>
            <p>{stage.prompt}</p>
            {stage.code && <pre className="dg-code">{stage.code}</pre>}
          </div>

          <div className={cls('dg-stage', phase !== 'fight' && 'is-locked')} key={`${stageIdx}-${attempt}`}>
            <StageView stage={stage} st={st} onMove={onMove} oracle={oracle} flash={flash} />
          </div>

          <div className="dg-feedback" aria-live="polite">
            <AnimatePresence mode="wait">
              {msg && (
                <motion.div key={msg.text + mistakes} className={cls('dg-msg', msg.ok ? 'is-good' : 'is-bad', msg.note && 'is-note')} initial={{ opacity: 0, y: 6, rotate: msg.ok ? 0 : -0.6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  {msg.note && <span className="dg-kicker">Mark this</span>}
                  <span>{msg.text}</span>
                  {msg.note && phase === 'between' && <button className="dg-btn dg-btn--primary" onClick={nextStage}>Next trial <ArrowRight size={15} /></button>}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="dg-help">
            <button className="dg-btn dg-btn--ghost" onClick={useHint} disabled={hints >= room.hints.length}><Lightbulb size={15} /> Hint {hints}/{room.hints.length}</button>
            <button className="dg-btn dg-btn--ghost" onClick={useOracle} title="Shows the next correct move. Caps this room at 1 star."><Eye size={15} /> Oracle</button>
            <span className="dg-dim dg-small">{oracleUsed ? 'Oracle consulted: 1 star at most' : hints ? 'Hints cost stars' : 'No mistakes and no hints earns 3 stars'}</span>
          </div>
        </article>
      </div>

      <AnimatePresence>
        {phase === 'ko' && (
          <motion.div className="dg-overlay is-dark" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className="dg-ko dg-sheet" initial={{ scale: 0.9, rotate: -2 }} animate={{ scale: 1, rotate: -1 }}>
              <div className="dg-candles is-big">{[0, 1, 2].map((i) => <Candle key={i} lit={false} big />)}</div>
              <h2>The last candle is out</h2>
              <p>The {room.foe.name} closes its wounds while you find your matches. Your field notes and hints are still there, and the Oracle will show you a move if you need it.</p>
              {msg && <p className="dg-msg is-bad">{msg.text}</p>}
              <div className="dg-actions">
                <button className="dg-btn dg-btn--primary" onClick={() => { resetRoom(); setNotesOpen(true); }}>Relight and fight</button>
                <button className="dg-btn dg-btn--ghost" onClick={onExit}>Retreat to the map</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
