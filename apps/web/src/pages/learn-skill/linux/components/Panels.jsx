import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Award, Settings, Rocket, Terminal as TermIcon, BookOpen, Flame, ArrowRight, Volume2, VolumeX, Trash2, Lock, Sparkles } from 'lucide-react';
import Terminal from './Terminal.jsx';
import Nano from './Nano.jsx';
import { Typed, Vesta, CountUp, Dymo, Lamp, Crt } from './Bits.jsx';
import { BADGES, RANKS, rankFor } from '../state/progress.js';
import { MANUAL } from '../data/manual.js';
import { DECKS, ALL_MISSIONS } from '../data/decks.js';
import { buildWorld } from '../data/ship.js';
import { Shell } from '../engine/shell.js';
import { applySystems, Conduit } from './Mission.jsx';
import Scope, { scansFrom } from './Scope.jsx';
import { sfx } from '../audio.js';

export function Hud({ progress, screen, totalStars, maxStars, onShip, onFree, onManual, onBadges, onSettings }) {
  const r = rankFor(progress.xp);
  const badges = Object.keys(progress.badges).length;
  return (
    <header className="gh-hud">
      <button className="gh-logo" onClick={onShip} aria-label="Back to the ship schematic">
        <span className="gh-logo-plate"><span /></span>
        <span className="gh-logo-text"><b>HALCYON</b><small>Ghost ship · Linux</small></span>
      </button>
      <div className="gh-hud-stats">
        <div className="gh-readout" title={r.next ? `${(r.next.xp - progress.xp).toLocaleString()} XP to ${r.next.name}` : 'Top rank'}>
          <span className="gh-readout-k">{r.rank.name}</span>
          <span className="gh-readout-v">{String(progress.xp).padStart(5, '0')}<span className="gh-rank-bar">{Array.from({ length: 8 }, (_, i) => <i key={i} className={i < Math.round(r.pct * 8) ? 'is-on' : ''} />)}</span></span>
        </div>
        <div className="gh-readout" title={`Day streak (best ${progress.streak.best}). Each day in a row adds 5% XP, up to +50%.`}>
          <span className="gh-readout-k">Streak</span>
          <span className="gh-readout-v"><Flame size={14} /> {progress.streak.days}</span>
        </div>
        <div className="gh-readout" title="Stars earned">
          <span className="gh-readout-k">Stars</span>
          <span className="gh-readout-v">{totalStars}<span className="gh-dim">/{maxStars}</span></span>
        </div>
      </div>
      <nav className="gh-hud-nav">
        <button className={`gh-nav-key${screen === 'ship' ? ' is-active' : ''}`} onClick={onShip} title="Ship schematic" aria-label="Ship schematic"><Rocket size={18} /></button>
        <button className={`gh-nav-key${screen === 'free' ? ' is-active' : ''}`} onClick={onFree} title="Free terminal" aria-label="Free terminal"><TermIcon size={18} /></button>
        <button className={`gh-nav-key${screen === 'manual' ? ' is-active' : ''}`} onClick={onManual} title="Field manual" aria-label="Field manual"><BookOpen size={18} /></button>
        <button className="gh-nav-key" onClick={onBadges} title="Commendations" aria-label="Commendations"><Award size={18} />{badges > 0 && <span className="gh-count">{badges}</span>}</button>
        <button className="gh-nav-key" onClick={onSettings} title="Settings" aria-label="Settings"><Settings size={18} /></button>
      </nav>
    </header>
  );
}

const INTRO = [
  'ISV HALCYON · deep-space survey vessel · day 211 out · six crew.',
  'A micrometeoroid tore through deck 3 four hours ago. Power failed. Five of six cryo pods held. One thawed.',
  'You are the one that thawed. The ship is dark, cold and mostly broken. Her intelligence, VESTA, survived, and her terminal still works.',
  'VESTA cannot move a wrench. But you can type. Every command you learn brings a system back, ten decks from the cryo bay to the distress beacon.',
];

export function Intro({ progress, onStart }) {
  const [name, setName] = useState(progress.callsign || '');
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (step >= INTRO.length - 1) return undefined;
    const id = setTimeout(() => setStep((s) => s + 1), 1800 + INTRO[step].length * 16);
    return () => clearTimeout(id);
  }, [step]);
  return (
    <div className="gh-intro">
      <motion.div className="gh-intro-console gh-hw" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
        <div className="gh-intro-top">
          <h1 className="gh-title">Ghost ship<span>Halcyon</span></h1>
          <div className="gh-intro-plate">
            <Dymo>Cryo pod 07 · thaw cycle</Dymo>
            <Dymo red tilt>Learn Linux by saving a ship</Dymo>
          </div>
        </div>
        <Crt className="gh-intro-screen gh-poweron">
          <div className="gh-crt-inner">
            <div className="gh-boot gh-glow" onClick={() => setStep(INTRO.length - 1)}>
              <p className="is-sys">HALCYON-OS 9.4 · EMERGENCY BOOT · MAIN BUS FAULT</p>
              {INTRO.slice(0, step + 1).map((l, i) => <p key={i}><Typed text={l} instant={i < step} /></p>)}
            </div>
            <form className="gh-signin" onSubmit={(e) => { e.preventDefault(); onStart(name.trim() || 'Cadet'); }}>
              <label className="gh-crt-prompt gh-glow">
                <span>CALL SIGN&gt;</span>
                <input className="gh-crt-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="cadet" maxLength={20} aria-label="Your call sign" />
              </label>
              <button className="gh-key gh-key--go" type="submit">Wake up <ArrowRight size={16} /></button>
            </form>
          </div>
        </Crt>
        <div className="gh-intro-foot">
          <span style={{ display: 'flex', gap: 10, alignItems: 'center' }}><Vesta size={40} mood="talk" /> VESTA is listening on this console.</span>
          <span>A simulated Linux shell runs in your browser. Nothing to install, nothing to break.</span>
        </div>
      </motion.div>
    </div>
  );
}

// ── Mission complete ──
export function RestoredScene({ reward, mission, deck, sound, hasNext, onNext, onShip, onReplay }) {
  useEffect(() => {
    if (!sound) return undefined;
    const ids = [0, 1, 2].filter((i) => i < reward.stars).map((i) => setTimeout(() => sfx.star(i), 700 + i * 300));
    return () => ids.forEach(clearTimeout);
  }, [reward, sound]);
  const rank = reward.rankAfter;
  const ranked = rank.index > reward.rankBefore.index;
  const big = mission.big;
  return (
    <motion.div className="gh-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className={`gh-breaker gh-hw${big ? ' is-big' : ''}`} initial={{ y: 40, rotate: -1.5 }} animate={{ y: 0, rotate: 0 }} transition={{ type: 'spring', damping: 16 }}>
        <div className="gh-breaker-top">
          <Dymo tilt>Deck {deck.n} · {mission.id}</Dymo>
          <Dymo red={!big}>{big ? `${deck.system} online` : 'Faults cleared'}</Dymo>
        </div>
        <h2>{mission.title}</h2>
        <div className="gh-breaker-sub">
          {reward.revealed ? 'Solution revealed, so XP was reduced.' : reward.hints ? `${reward.hints} note${reward.hints > 1 ? 's' : ''} from VESTA.` : 'No help from VESTA. Clean work.'} {reward.commands} commands.
          {reward.firstSolve ? '' : ' Replay: only a better score counts.'}
        </div>
        <div className="gh-breaker-body">
          <div className="gh-lever" aria-hidden="true">
            <div className="gh-lever-slot" />
            <motion.div className="gh-lever-handle" initial={{ top: 104 }} animate={{ top: 16 }} transition={{ delay: 0.25, type: 'spring', stiffness: 260, damping: 12 }} />
          </div>
          <div className="gh-meters">
            <div className="gh-meter-row">
              <span className="gh-panel-label" style={{ margin: 0 }}>Output</span>
              <div className="gh-stars-big">
                {[0, 1, 2].map((i) => (
                  <motion.svg key={i} width="46" height="46" viewBox="0 0 24 24" className={i < reward.stars ? 'is-on' : ''} initial={{ scale: 0, rotate: -60 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.6 + i * 0.3, type: 'spring' }}>
                    <path d="M12 2l2.9 6.9 7.1.6-5.4 4.7 1.6 7L12 17.5 5.8 21.2l1.6-7L2 9.5l7.1-.6z" />
                  </motion.svg>
                ))}
              </div>
            </div>
            <div className="gh-meter-row">
              <span className="gh-panel-label" style={{ margin: 0 }}>Experience</span>
              <span className="gh-readout-v gh-reward-xp" style={{ width: 'fit-content' }}>+<CountUp to={reward.gain} /> XP</span>
            </div>
          </div>
        </div>
        {ranked && <div className="gh-rankup"><Sparkles size={14} /> Promoted: {rank.rank.name} · {rank.rank.perk}</div>}
        {reward.earned.length > 0 && (
          <div className="gh-earned">{reward.earned.map((b) => <Dymo key={b.id}>{b.icon} {b.name}</Dymo>)}</div>
        )}
        <div className="gh-restored-actions">
          {hasNext ? <button className="gh-key gh-key--go" onClick={onNext}>Next mission <ArrowRight size={15} /></button> : null}
          <button className={`gh-key${hasNext ? '' : ' gh-key--go'}`} onClick={onShip}>Ship schematic</button>
          <button className="gh-key gh-key--dark" onClick={onReplay}>Replay</button>
        </div>
      </motion.div>
    </motion.div>
  );
}

export function BadgesModal({ progress, onClose }) {
  const kinds = ['System', 'Skill', 'Habit', 'Secret'];
  return (
    <Modal title="Commendations" sub={`${Object.keys(progress.badges).length} of ${BADGES.length} earned`} onClose={onClose}>
      {kinds.map((k) => (
        <div key={k}>
          <div className="gh-panel-label">{k === 'System' ? 'Systems' : k === 'Secret' ? 'Secrets' : k}</div>
          <div className="gh-badges">
            {BADGES.filter((b) => b.kind === k).map((b) => {
              const got = !!progress.badges[b.id];
              const hide = k === 'Secret' && !got;
              return (
                <div key={b.id} className={`gh-badge${got ? ' is-on' : ''}`}>
                  <div className="gh-badge-icon">{hide ? <Lock size={18} /> : b.icon}</div>
                  <div><b>{hide ? '???' : b.name}</b><div className="gh-small">{hide ? 'A secret. Try odd things.' : b.how}</div><div className="gh-small gh-xp">+{b.xp} XP</div></div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
      <div className="gh-panel-label">Ranks</div>
      <ol className="gh-ranks">
        {RANKS.map((r) => <li key={r.name} className={progress.xp >= r.xp ? 'is-on' : ''}><Lamp state={progress.xp >= r.xp ? 'green' : 'off'} /><b>{r.name}</b> <span className="gh-dim">{r.xp.toLocaleString()} XP · {r.perk}</span></li>)}
      </ol>
    </Modal>
  );
}

export function SettingsModal({ progress, api, onClose }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <Modal title="Settings" onClose={onClose}>
      <label className="gh-setting"><span>{progress.settings.sound ? <Volume2 size={16} /> : <VolumeX size={16} />} Sound effects</span><input type="checkbox" checked={progress.settings.sound} onChange={(e) => api.setSetting('sound', e.target.checked)} /></label>
      <label className="gh-setting"><span>Animations (radar sweep, lamps, drone)</span><input type="checkbox" checked={progress.settings.motion} onChange={(e) => api.setSetting('motion', e.target.checked)} /></label>
      <label className="gh-setting"><span>CRT scanlines on screens</span><input type="checkbox" checked={progress.settings.crt} onChange={(e) => api.setSetting('crt', e.target.checked)} /></label>
      <div className="gh-panel-label">Your progress lives in this browser only</div>
      {confirm ? (
        <div className="gh-confirm">Erase all progress? <button className="gh-key gh-key--red gh-key--small" onClick={() => { api.resetAll(); onClose(); }}>Yes, erase</button> <button className="gh-key gh-key--small" onClick={() => setConfirm(false)}>Keep it</button></div>
      ) : <button className="gh-key gh-key--dark gh-key--small" onClick={() => setConfirm(true)}><Trash2 size={14} /> Reset progress</button>}
    </Modal>
  );
}

function Modal({ title, sub, children, onClose }) {
  useEffect(() => {
    const f = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [onClose]);
  return (
    <motion.div className="gh-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div className="gh-modal gh-hw" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }} onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <header><div><h2>{title}</h2>{sub && <Dymo>{sub}</Dymo>}</div><button className="gh-nav-key" onClick={onClose} aria-label="Close"><X size={18} /></button></header>
        <div className="gh-modal-body">{children}</div>
      </motion.div>
    </motion.div>
  );
}

// ── Free terminal: the whole ship, no objectives ──
export function FreeTerminal({ api, sound, progress }) {
  const { sh } = useMemo(() => {
    const world = buildWorld();
    applySystems(world, progress);
    return { sh: new Shell(world) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [nano, setNano] = useState(null);
  const [version, setVersion] = useState(0);
  const [last, setLast] = useState(null);
  const [scans, setScans] = useState(() => new Map());
  const ref = useRef(null);
  const onCommand = (l, r) => {
    api.recordCommand(l, r, { sandbox: true });
    setVersion((v) => v + 1);
    setLast(r);
    setScans((m) => scansFrom(r, sh, m));
  };
  return (
    <div className="gh-free">
      <div className="gh-free-head">
        <Dymo tilt>Free terminal · sandbox</Dymo>
        <h1>The ship is yours</h1>
        <p className="gh-dim">No objectives, no hints. A fresh Halcyon to explore, break and rebuild. Try <code>ls /</code>, <code>cat /etc/passwd</code>, or <code>help</code>.</p>
      </div>
      <div className="gh-free-grid">
      <div className="gh-free-term">
        <Terminal ref={ref} sh={sh} sound={sound} onCommand={onCommand} onTab={api.recordTab} onNano={setNano} banner={['\x1b[1;36mVESTA:\x1b[0m Free mode. Nothing here can hurt the real you.\n']} />
        {last?.pipes?.length > 0 && last.pipes[last.pipes.length - 1].length > 1 && <Conduit key={version} stages={last.pipes[last.pipes.length - 1]} />}
        <AnimatePresence>{nano && <Nano key="n" req={nano} sh={sh} onClose={() => { setNano(null); setVersion((v) => v + 1); setTimeout(() => ref.current?.focus(), 30); }} />}</AnimatePresence>
      </div>
      <Scope sh={sh} version={version} res={last} scans={scans} onPick={(c) => ref.current?.type(c)} />
      </div>
    </div>
  );
}

// ── Field manual: pages unlock once a mission teaching them is open ──
export function FieldManual({ progress, unlocked, onTry }) {
  const names = useMemo(() => Object.keys(MANUAL).sort(), []);
  const [sel, setSel] = useState(null);
  const open = (n) => unlocked.has(n);
  const m = sel && MANUAL[sel];
  return (
    <div className="gh-manual">
      <div className="gh-free-head">
        <Dymo tilt>Field manual</Dymo>
        <h1>Every command you have met</h1>
        <p className="gh-dim">Entries open as you reach the mission that teaches them. Use it as a cheat sheet.</p>
      </div>
      <div className="gh-manual-grid">
        <ul className="gh-manual-list gh-hw gh-hw--olive">
          {names.map((n) => (
            <li key={n}><button disabled={!open(n)} className={sel === n ? 'is-on' : ''} onClick={() => setSel(n)}>{open(n) ? n : <><Lock size={11} /> {n.replace(/./g, '·')}</>}</button></li>
          ))}
        </ul>
        <div className="gh-manual-page gh-hw">
          {!m ? <p>Pick a command from the panel. Lit keys are commands you have met so far.</p> : (
            <>
              <Dymo>man {sel}</Dymo>
              <h2>{sel}</h2>
              <p className="gh-man-sum">{m.summary}</p>
              <pre className="gh-man-usage">{m.usage}</pre>
              <p style={{ whiteSpace: 'pre-line' }}>{m.desc}</p>
              {m.options?.length > 0 && <dl>{m.options.map(([f, d]) => <React.Fragment key={f}><dt><code>{f}</code></dt><dd>{d}</dd></React.Fragment>)}</dl>}
              {m.examples?.length > 0 && <div className="gh-examples">{m.examples.map(([c, d]) => <button key={c} className="gh-example" onClick={() => onTry(c)}><code>$ {c}</code><span>{d}</span></button>)}</div>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function Toasts({ events, onDismiss, sound }) {
  useEffect(() => {
    if (!events.length) return undefined;
    if (sound) sfx.badge();
    const id = setTimeout(() => onDismiss(events[0].id), 4200);
    return () => clearTimeout(id);
  }, [events, onDismiss, sound]);
  return (
    <div className="gh-toasts" aria-live="polite">
      <AnimatePresence>
        {events.slice(0, 3).map((e) => (
          <motion.div key={e.id} className="gh-toast gh-hw" initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 60, opacity: 0 }} onClick={() => onDismiss(e.id)}>
            {e.type === 'badge'
              ? <><div className="gh-toast-icon">{e.badge.icon}</div><div><Dymo>Commendation</Dymo><div className="gh-toast-title">{e.badge.name}</div><div className="gh-small">{e.badge.how} · +{e.badge.xp} XP</div></div></>
              : <><div className="gh-toast-icon"><Vesta size={34} mood="happy" /></div><div><Dymo red>New rank</Dymo><div className="gh-toast-title">{e.rank.name}</div><div className="gh-small">{e.rank.perk}</div></div></>}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

export { DECKS, ALL_MISSIONS };
