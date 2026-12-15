import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Lightbulb, BookOpen, RotateCcw, Eye, Keyboard, ScrollText } from 'lucide-react';
import Terminal from './Terminal.jsx';
import Nano from './Nano.jsx';
import Scope, { scansFrom } from './Scope.jsx';
import { Typed, Vesta, Rich, Dymo, Lamp, Crt, Gauge } from './Bits.jsx';
import { startMission, evaluate } from '../engine/check.js';
import { DECKS } from '../data/decks.js';
import { deckRestored } from '../state/progress.js';
import { sfx } from '../audio.js';

export function applySystems(world, progress) {
  DECKS.forEach((d) => { world.systems[d.system] = deckRestored(progress, d); });
}

const isSubmit = (o) => /^submit\b/i.test(o.label);

// The conduit: each stage of the last pipeline and how many lines flowed out of it.
export function Conduit({ stages }) {
  if (!stages?.length) return null;
  return (
    <motion.div className="gh-conduit gh-hw gh-hw--olive" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      <div className="gh-board-label" style={{ marginBottom: 6 }}>
        <Dymo>Pipe conduit</Dymo>
        <span className="gh-label" style={{ fontSize: 10.5, color: '#c7bea6' }}>lines flowing through each joint</span>
      </div>
      <div className="gh-conduit-row">
        {stages.map((s, i) => (
          <React.Fragment key={i}>
            {i > 0 && (
              <div className="gh-pipe-count">
                <span>{stages[i - 1].lines} ln</span>
                <div className={`gh-pipe${stages[i - 1].lines ? '' : ' is-dry'}`} />
              </div>
            )}
            <div className={`gh-stage${s.code ? ' is-bad' : ''}`} title={s.text}>
              <code>{s.text}</code>
              <small>{i === stages.length - 1 ? (s.redirect ? `out ${s.redirect}` : `${s.lines} ln to screen`) : `stage ${i + 1}`}</small>
            </div>
          </React.Fragment>
        ))}
      </div>
    </motion.div>
  );
}

// A sealed hatch that only opens for the right code (missions that ask for an answer).
function CodeLock({ mission, done, lock, onType }) {
  const pending = mission.objectives.map((o, i) => ({ o, i })).filter(({ o }) => isSubmit(o));
  if (!pending.length) return null;
  const open = pending.every(({ i }) => done[i]);
  const next = pending.find(({ i }) => !done[i]);
  const want = next ? next.o.label.replace(/^submit\s+/i, '') : 'all codes accepted';
  const state = open ? 'open' : lock.state;
  return (
    <div className={`gh-lock gh-hw gh-hw--olive${state === 'denied' ? ' is-denied' : ''}${state === 'open' ? ' is-open' : ''}`}>
      <div>
        <div className="gh-board-label"><Dymo red={!open}>{open ? 'Hatch open' : 'Code lock'}</Dymo></div>
        <Crt className={`gh-lock-screen${state === 'denied' ? ' gh-shake' : ''}`} key={lock.n}>
          <div className="gh-crt-inner">
            <div className="gh-lock-code gh-glow">{open ? 'ACCEPTED' : state === 'denied' ? lock.code || '----' : lock.code || '_ _ _ _'}</div>
            <div className="gh-lock-state">{open ? 'all codes accepted' : state === 'denied' ? 'DENIED · look again' : `needs: ${want}`}</div>
          </div>
        </Crt>
      </div>
      <div className="gh-lock-side">
        <Lamp state={open ? 'green' : state === 'denied' ? 'red' : 'amber'} />
        {!open && <button className="gh-key gh-key--small" onClick={() => onType('submit ')} title="Type submit into the terminal">Key in</button>}
      </div>
    </div>
  );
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
  const [lastRes, setLastRes] = useState(null);
  const [scans, setScans] = useState(() => new Map());
  const [lock, setLock] = useState({ code: '', state: 'idle', n: 0 });
  const [nano, setNano] = useState(null);
  const [briefDone, setBriefDone] = useState(false);
  const [tab, setTab] = useState('brief');
  const [solved, setSolved] = useState(false);
  const [band, setBand] = useState(false);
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
      setBand(true);
      setTimeout(() => setBand(false), mission.big ? 1750 : 1150);
      setTimeout(() => {
        if (sound) sfx.restore();
        onSolved(api.solveMission(mission.id));
      }, mission.big ? 1900 : 1300);
    }
  }, [mission, sh, sound, api, onSolved]);

  const onCommand = useCallback((line, res) => {
    api.recordCommand(line, res, { missionId: mission.id });
    setVersion((v) => v + 1);
    setLastRes(res);
    setScans((s) => scansFrom(res, sh, s));
    const sub = [...(res.calls || [])].reverse().find((c) => c.name === 'submit' && c.argv.length > 1);
    if (sub) setLock((l) => ({ code: sub.argv.slice(1).join(' '), state: sub.code === 0 ? 'open' : 'denied', n: l.n + 1 }));
    check(res);
  }, [api, mission.id, check, sh]);

  const banner = useMemo(() => [
    `\x1b[2mHALCYON-OS 9.4 (LONG NIGHT) · TTY1 · DECK ${deck.n}: ${deck.name.toUpperCase()}\x1b[0m\n`,
    `\x1b[1;36mVESTA:\x1b[0m ${mission.objectives.length} fault${mission.objectives.length > 1 ? 's' : ''} on the board. Your drone is in the room with you: it lights a room when you \x1b[1mls\x1b[0m.\n`,
  ], [deck, mission]);

  const typeIn = (cmd) => termRef.current?.type(cmd);
  const count = done.filter(Boolean).length;
  const pipes = lastRes?.pipes?.[lastRes.pipes.length - 1];

  return (
    <div className="gh-mission" style={{ '--dc': deck.color }}>
      <section className="gh-orders gh-hw">
        <div className="gh-orders-head">
          <div>
            <Dymo tilt>Deck {deck.n} · {deck.name} · {mission.id}</Dymo>
            <h1 className="gh-mission-title">{mission.title}</h1>
          </div>
          {mission.big && <Dymo red>System restore</Dymo>}
        </div>
        <div className="gh-tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'brief'} className={`gh-tab${tab === 'brief' ? ' is-on' : ''}`} onClick={() => setTab('brief')}><ScrollText size={14} /> Orders</button>
          <button role="tab" aria-selected={tab === 'manual'} className={`gh-tab${tab === 'manual' ? ' is-on' : ''}`} onClick={() => setTab('manual')}><BookOpen size={14} /> Field manual</button>
        </div>
        {tab === 'brief' ? (
          <>
            <div className="gh-printout">
              <div className="gh-printout-from"><Vesta size={30} mood={briefDone ? 'calm' : 'talk'} /> VESTA · ship intelligence</div>
              <p><Typed text={mission.brief} instant={briefDone} onDone={() => setBriefDone(true)} /></p>
            </div>
            <div>
              <div className="gh-board-label"><Dymo>Fault board</Dymo><span className="gh-label" style={{ fontSize: 11, color: '#6c6553' }}>{count}/{done.length} cleared</span></div>
              <ul className="gh-faults">
                {mission.objectives.map((o, i) => (
                  <motion.li key={o.label} className={`gh-fault${done[i] ? ' is-done' : ''}`} animate={done[i] ? { x: [0, 6, 0] } : {}} transition={{ duration: 0.35 }}>
                    <Lamp state={done[i] ? 'green' : 'amber'} />
                    <span>{o.label}</span>
                    <span className="gh-switch"><i /></span>
                  </motion.li>
                ))}
              </ul>
            </div>
            <CodeLock mission={mission} done={done} lock={lock} onType={typeIn} />
            <div className="gh-hints">
              {mission.hints.slice(0, hintsShown).map((h, i) => (
                <motion.div key={h} className="gh-hint" initial={{ opacity: 0, y: -8, rotate: -3 }} animate={{ opacity: 1, y: 0 }}>
                  <Lightbulb size={15} /> <span><b>Note {i + 1}.</b> {h}</span>
                </motion.div>
              ))}
              {session.revealed && (
                <div className="gh-reveal">
                  <div className="gh-panel-label" style={{ margin: '6px 0 2px' }}>One way through · click to type</div>
                  {mission.solution.map((c) => <button key={c} className="gh-cmd-chip" onClick={() => typeIn(c)}><Keyboard size={13} /> {c.split('\n')[0]}{c.includes('\n') ? ' …' : ''}</button>)}
                </div>
              )}
            </div>
            <div className="gh-actions">
              {hintsShown < mission.hints.length && !solved && (
                <button className="gh-key gh-key--small" onClick={() => { api.useHint(mission.id); if (sound) sfx.open(); }}>
                  <Lightbulb size={14} /> {hintsShown ? 'Another note' : 'Ask VESTA'} <span className="gh-key-cost">−1★</span>
                </button>
              )}
              {hintsShown >= mission.hints.length && !session.revealed && !solved && (
                <button className="gh-key gh-key--small" onClick={() => api.reveal(mission.id)}><Eye size={14} /> Show a way <span className="gh-key-cost">1★ max</span></button>
              )}
              <button className="gh-key gh-key--small gh-key--dark" onClick={onRestart} title="Reset the ship for this mission"><RotateCcw size={14} /> Reset room</button>
            </div>
          </>
        ) : (
          <div className="gh-lesson">
            <h3>{mission.lesson.title}</h3>
            {mission.lesson.body.map((p) => <p key={p}><Rich text={p} /></p>)}
            <div className="gh-panel-label">Try these · click to type</div>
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
        <AnimatePresence>{pipes && pipes.length > 1 && <Conduit key={version} stages={pipes} />}</AnimatePresence>
        <AnimatePresence>
          {nano && (
            <Nano key="nano" req={nano} sh={sh} onClose={() => { setNano(null); setVersion((v) => v + 1); check({ calls: [], out: '', err: '', code: 0 }); setTimeout(() => termRef.current?.focus(), 30); }} />
          )}
        </AnimatePresence>
      </section>

      <section className="gh-scope-col">
        <Scope sh={sh} version={version} res={lastRes} scans={scans} onPick={typeIn} />
        <div className="gh-gauge-panel gh-hw">
          <Gauge value={done.length ? count / done.length : 0} danger={count < done.length} />
          <div className="gh-gauge-info">
            <Dymo>{deck.system}</Dymo>
            <b>{solved ? (mission.big ? 'Online' : 'Holding') : count ? 'Recovering' : 'Offline'}</b>
            <span>{mission.big ? `Clear every fault to bring ${deck.system.toLowerCase()} back.` : `Mission ${mission.index + 1} of ${deck.missions.length} on this deck.`}</span>
          </div>
        </div>
      </section>

      <AnimatePresence>
        {band && (
          <motion.div className="gh-solved-flash" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className="gh-solved-band gh-hazard" initial={{ x: '-110%' }} animate={{ x: '0%' }} transition={{ type: 'spring', stiffness: 90, damping: 16 }}>
              <span>{mission.big ? `${deck.system.toUpperCase()} RESTORED` : 'ALL FAULTS CLEARED'}</span>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
