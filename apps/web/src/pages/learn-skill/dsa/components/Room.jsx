import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Lightbulb, Eye, Heart, ScrollText } from 'lucide-react';
import Foe from './Foe.jsx';
import StageView from './Stages.jsx';
import { initStage, tryMove, oracle as oracleMove } from '../engine/mechanics.js';
import { roomHp } from '../data/depths.js';
import { sfx } from '../audio.js';

const cls = (...xs) => xs.filter(Boolean).join(' ');
const HIT_WORDS = ['Hit!', 'Slash!', 'Crack!', 'Bam!', 'Strike!', 'Pow!'];

function Lesson({ room, hintsShown, open, onToggle }) {
  return (
    <aside className={cls('dg-lesson', open && 'is-open')}>
      <button className="dg-lesson-toggle" onClick={onToggle} aria-expanded={open}><ScrollText size={16} /> Field notes: {room.lesson.title}</button>
      <div className="dg-lesson-body">
        <div className="dg-kicker">Field notes</div>
        <h3 className="dg-lesson-title">{room.lesson.title}</h3>
        <p>{room.lesson.text}</p>
        {room.lesson.code && <pre className="dg-code">{room.lesson.code}</pre>}
        {hintsShown > 0 && (
          <div className="dg-hints">
            {room.hints.slice(0, hintsShown).map((h, i) => (
              <motion.div key={i} className="dg-hint" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}><Lightbulb size={14} /> {h}</motion.div>
            ))}
          </div>
        )}
      </div>
    </aside>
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
  const [lessonOpen, setLessonOpen] = useState(false);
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
    setPhase('fight');
    setAttempt((a) => a + 1);
    started.current = Date.now();
  }, [room, maxHearts]);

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
    if (stageIdx + 1 < room.stages.length) {
      setPhase('between');
      setMsg({ ok: true, text: stage.kind === 'choice' && stage.why ? stage.why : 'Stage cleared. It staggers!' });
      if (sound) setTimeout(sfx.stage, 120);
      setTimeout(() => {
        const ni = stageIdx + 1;
        setStageIdx(ni);
        setSt(initStage(room.stages[ni]));
        setFlash(null);
        setMsg(null);
        setPhase('fight');
      }, 900);
      return;
    }
    setPhase('slain');
    setMsg(null);
    if (sound) setTimeout(sfx.slay, 150);
    const elapsed = (Date.now() - started.current) / 1000;
    setTimeout(() => onCleared(api.clearRoom(room.id, { mistakes, hints, oracle: oracleUsed, elapsed, wasKnocked })), 1300);
  }, [phase, stage, st, hearts, dealt, stageIdx, room, sound, api, mistakes, hints, oracleUsed, wasKnocked, onCleared]);

  const useHint = () => {
    if (hints >= room.hints.length) return;
    setHints((h) => h + 1);
    setLessonOpen(true);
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
    setFx((f) => ({ n: f.n + 1, kind: 'poke', word: n >= 10 ? '!!!' : '?' }));
    if (n >= 10) api.poked();
  };

  const oracle = oracleOn && phase === 'fight' ? oracleMove(stage, st) : null;
  const hpPct = Math.max(0, 1 - dealt / total);
  const mood = phase === 'slain' ? 'dead' : hearts <= 1 ? 'angry' : 'idle';

  return (
    <div className={cls('dg-room', fx.kind === 'hurt' && motionOn && `is-shake-${fx.n % 2}`)} style={{ '--dc': depth.color }}>
      <div className="dg-room-bar">
        <button className="dg-btn dg-btn--ghost" onClick={onExit}><ArrowLeft size={15} /> Map</button>
        <div className="dg-room-title">
          <span className="dg-kicker">Depth {depth.n} · Room {room.index + 1}{room.boss ? ' · Guardian' : ''}</span>
          <h1>{room.title}</h1>
        </div>
        <div className="dg-hearts" aria-label={`${hearts} of ${maxHearts} hearts`}>
          {Array.from({ length: maxHearts }, (_, i) => <Heart key={i} size={20} className={i < hearts ? 'is-full' : 'is-lost'} />)}
        </div>
      </div>

      <div className="dg-room-grid">
        <Lesson room={room} hintsShown={hints} open={lessonOpen} onToggle={() => setLessonOpen((o) => !o)} />

        <section className="dg-fight">
          <div className="dg-arena">
            <div className="dg-torch is-left" aria-hidden="true" />
            <div className="dg-torch is-right" aria-hidden="true" />
            <div className="dg-foe-wrap" onClick={poke} role="presentation">
              <div className="dg-foe-name">{room.foe.name}</div>
              <div className="dg-hp"><div style={{ width: `${hpPct * 100}%` }} /></div>
              <div key={fx.n} className={cls('dg-foe-anim', fx.kind && `is-${fx.kind}`)}>
                <Foe foe={room.foe} boss={room.boss} mood={mood} size={room.boss ? 210 : 180} />
              </div>
              <AnimatePresence>
                {fx.kind === 'hit' && (
                  <motion.div key={`w${fx.n}`} className="dg-hitword" initial={{ opacity: 0, y: 10, scale: 0.6 }} animate={{ opacity: 1, y: -30, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }}>{fx.word}</motion.div>
                )}
              </AnimatePresence>
              {fx.kind === 'hit' && <div key={`s${fx.n}`} className="dg-slash" aria-hidden="true" />}
              {phase === 'slain' && <div className="dg-burst" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ '--a': `${i * 26}deg` }} />)}</div>}
            </div>
            <div className="dg-stage-dots">
              {room.stages.map((_, i) => <span key={i} className={cls(i < stageIdx && 'is-done', i === stageIdx && 'is-now')} />)}
            </div>
          </div>

          {stageIdx === 0 && dealt === 0 && mistakes === 0 && <p className="dg-story">{room.story}</p>}

          <div className="dg-prompt">
            <span className="dg-kicker">Stage {stageIdx + 1} of {room.stages.length}</span>
            <p>{stage.prompt}</p>
            {stage.code && <pre className="dg-code">{stage.code}</pre>}
          </div>

          <div className={cls('dg-stage', phase !== 'fight' && 'is-locked')} key={`${stageIdx}-${attempt}`}>
            <StageView stage={stage} st={st} onMove={onMove} oracle={oracle} flash={flash} />
          </div>

          <div className="dg-feedback" aria-live="polite">
            <AnimatePresence mode="wait">
              {msg && <motion.div key={msg.text + mistakes} className={cls('dg-msg', msg.ok ? 'is-good' : 'is-bad')} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>{msg.ok ? '✓ ' : '✗ '}{msg.text}</motion.div>}
            </AnimatePresence>
          </div>

          <div className="dg-help">
            <button className="dg-btn dg-btn--ghost" onClick={useHint} disabled={hints >= room.hints.length}><Lightbulb size={15} /> Hint {hints}/{room.hints.length}</button>
            <button className="dg-btn dg-btn--ghost" onClick={useOracle} title="Shows the next correct move. Caps this room at 1 star."><Eye size={15} /> Oracle</button>
            <span className="dg-dim dg-small">{oracleUsed ? 'Oracle used: 1 star max' : hints ? 'Hints cost stars' : '0 mistakes and no hints = 3 stars'}</span>
          </div>
        </section>
      </div>

      <AnimatePresence>
        {phase === 'ko' && (
          <motion.div className="dg-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className="dg-ko" initial={{ scale: 0.8 }} animate={{ scale: 1 }}>
              <div className="dg-ko-skull">💀</div>
              <h2>Knocked out</h2>
              <p>The {room.foe.name} heals while you catch your breath. The field notes and hints are still there, and the Oracle can show you a move if you are stuck.</p>
              {msg && <p className="dg-msg is-bad">{msg.text}</p>}
              <div className="dg-actions">
                <button className="dg-btn dg-btn--primary" onClick={() => { resetRoom(); setLessonOpen(true); }}>Get up and fight</button>
                <button className="dg-btn dg-btn--ghost" onClick={onExit}>Retreat to the map</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
