import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Lightbulb, BookOpen, RotateCcw, Eye, Keyboard, Circle } from 'lucide-react';
import Terminal from './Terminal.jsx';
import Nano from './Nano.jsx';
import FsTree from './FsTree.jsx';
import { Typed, Vesta, Rich } from './Bits.jsx';
import { startMission, evaluate } from '../engine/check.js';
import { DECKS } from '../data/decks.js';
import { deckRestored } from '../state/progress.js';
import { sfx } from '../audio.js';

export function applySystems(world, progress) {
  DECKS.forEach((d) => { world.systems[d.system] = deckRestored(progress, d); });
}

export default function Mission({ mission, deck, api, sound, onSolved, onRestart }) {
  const { progress } = api;
  const { sh } = useMemo(() => {
    const s = startMission(mission);
    applySystems(s.world, progress);
    return s;
    // A new shell per mission (and per restart, via the parent's key).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mission.id]);
  const [done, setDone] = useState(() => mission.objectives.map(() => false));
  const [version, setVersion] = useState(0);
  const [nano, setNano] = useState(null);
  const [briefDone, setBriefDone] = useState(false);
  const [tab, setTab] = useState('brief');
  const [solved, setSolved] = useState(false);
  const termRef = useRef(null);
  const session = api.session(mission.id);
  const hintsShown = session.hints;

  useEffect(() => { api.startMission(mission.id); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [mission.id]);

  const doneRef = useRef(done);
  const check = useCallback((res) => {
    const prev = doneRef.current;
    const next = evaluate(mission, sh, res, prev);
    doneRef.current = next;
    setDone(next);
    const newly = next.filter((d, i) => d && !prev[i]).length;
    if (newly && sound) sfx.tick(next.filter(Boolean).length);
    if (next.every(Boolean) && !prev.every(Boolean)) {
      setSolved(true);
      setTimeout(() => {
        if (sound) sfx.restore();
        onSolved(api.solveMission(mission.id));
      }, mission.big ? 1400 : 900);
    }
  }, [mission, sh, sound, api, onSolved]);

  const onCommand = useCallback((line, res) => {
    api.recordCommand(line, res, { missionId: mission.id });
    setVersion((v) => v + 1);
    check(res);
  }, [api, mission.id, check]);

  const banner = useMemo(() => [
    `\x1b[2mHalcyonOS 9.4 (Long Night) · tty1 · deck ${deck.n}: ${deck.name}\x1b[0m\n`,
    `\x1b[1;36mVESTA:\x1b[0m ${mission.objectives.length} objective${mission.objectives.length > 1 ? 's' : ''}. Type \x1b[1mhelp\x1b[0m if you get lost, \x1b[1mman <command>\x1b[0m to read a manual.\n`,
  ], [deck, mission]);

  const typeIn = (cmd) => termRef.current?.type(cmd);
  const count = done.filter(Boolean).length;

  return (
    <div className="gh-mission" style={{ '--dc': deck.color }}>
      <section className="gh-brief">
        <div className="gh-brief-head">
          <div className="gh-kicker">Deck {deck.n} · {deck.name} · Mission {mission.id}{mission.big ? ' · system restore' : ''}</div>
          <h1 className="gh-mission-title">{mission.title}</h1>
        </div>
        <div className="gh-tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'brief'} className={tab === 'brief' ? 'is-on' : ''} onClick={() => setTab('brief')}>Orders</button>
          <button role="tab" aria-selected={tab === 'manual'} className={tab === 'manual' ? 'is-on' : ''} onClick={() => setTab('manual')}><BookOpen size={13} /> Field manual</button>
        </div>
        {tab === 'brief' ? (
          <div className="gh-brief-body">
            <div className="gh-vesta-says">
              <Vesta size={44} mood={solved ? 'happy' : 'calm'} />
              <p><Typed text={mission.brief} instant={briefDone} onDone={() => setBriefDone(true)} /></p>
            </div>
            <div className="gh-objectives">
              <div className="gh-panel-label">Objectives · {count}/{done.length}</div>
              <ul>
                {mission.objectives.map((o, i) => (
                  <motion.li key={o.label} className={done[i] ? 'is-done' : ''} animate={done[i] ? { scale: [1, 1.04, 1] } : {}} transition={{ duration: 0.4 }}>
                    <span className="gh-obj-box">{done[i] ? <Check size={13} /> : <Circle size={9} />}</span>
                    <span>{o.label}</span>
                  </motion.li>
                ))}
              </ul>
            </div>
            <div className="gh-hints">
              {mission.hints.slice(0, hintsShown).map((h, i) => (
                <motion.div key={h} className="gh-hint" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
                  <Lightbulb size={13} /> <span><b>Hint {i + 1}.</b> {h}</span>
                </motion.div>
              ))}
              {session.revealed && (
                <div className="gh-reveal">
                  <div className="gh-panel-label">One way to do it (click a line to type it)</div>
                  {mission.solution.map((c) => <button key={c} className="gh-cmd-chip" onClick={() => typeIn(c)}><Keyboard size={12} /> {c.split('\n')[0]}{c.includes('\n') ? ' …' : ''}</button>)}
                </div>
              )}
              <div className="gh-hint-actions">
                {hintsShown < mission.hints.length && !solved && (
                  <button className="gh-btn gh-btn--ghost" onClick={() => { api.useHint(mission.id); if (sound) sfx.open(); }}>
                    <Lightbulb size={14} /> {hintsShown ? 'Another hint' : 'Ask VESTA for a hint'} <span className="gh-dim">(−1★)</span>
                  </button>
                )}
                {hintsShown >= mission.hints.length && !session.revealed && !solved && (
                  <button className="gh-btn gh-btn--ghost" onClick={() => api.reveal(mission.id)}><Eye size={14} /> Show me a solution <span className="gh-dim">(1★ max)</span></button>
                )}
                <button className="gh-btn gh-btn--ghost" onClick={onRestart} title="Reset the ship for this mission"><RotateCcw size={14} /> Reset</button>
              </div>
            </div>
          </div>
        ) : (
          <div className="gh-brief-body gh-lesson">
            <h3>{mission.lesson.title}</h3>
            {mission.lesson.body.map((p) => <p key={p}><Rich text={p} /></p>)}
            <div className="gh-panel-label">Try these (click to type)</div>
            <div className="gh-examples">
              {mission.lesson.examples.map(([c, d]) => (
                <button key={c} className="gh-example" onClick={() => typeIn(c.replace(/⇥$/, ''))}>
                  <code>$ {c}</code><span>{d}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      <section className="gh-console">
        <Terminal ref={termRef} sh={sh} onCommand={onCommand} onTab={api.recordTab} onNano={setNano} sound={sound} banner={banner} locked={solved} />
        <AnimatePresence>
          {nano && (
            <Nano key="nano" req={nano} sh={sh} onClose={() => { setNano(null); setVersion((v) => v + 1); check({ calls: [], out: '', err: '', code: 0 }); setTimeout(() => termRef.current?.focus(), 30); }} />
          )}
        </AnimatePresence>
        <AnimatePresence>
          {solved && (
            <motion.div className="gh-solved-flash" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <span>{mission.big ? `${deck.system.toUpperCase()} RESTORED` : 'OBJECTIVES COMPLETE'}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      <section className="gh-side">
        <FsTree sh={sh} version={version} onPick={typeIn} />
      </section>
    </div>
  );
}
