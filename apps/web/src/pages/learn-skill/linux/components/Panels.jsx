import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Award, Settings, Rocket, Terminal as TermIcon, BookOpen, Flame, ArrowRight, Volume2, VolumeX, Trash2, Lock, Sparkles } from 'lucide-react';
import Terminal from './Terminal.jsx';
import Nano from './Nano.jsx';
import { Typed, Vesta, Stars, CountUp } from './Bits.jsx';
import { BADGES, RANKS, rankFor } from '../state/progress.js';
import { MANUAL } from '../data/manual.js';
import { DECKS, ALL_MISSIONS } from '../data/decks.js';
import { buildWorld } from '../data/ship.js';
import { Shell } from '../engine/shell.js';
import { applySystems } from './Mission.jsx';
import { sfx } from '../audio.js';

export function Hud({ progress, screen, totalStars, maxStars, onShip, onFree, onManual, onBadges, onSettings }) {
  const r = rankFor(progress.xp);
  return (
    <header className="gh-hud">
      <button className="gh-logo" onClick={onShip} aria-label="Back to the ship map">
        <span className="gh-logo-mark">◉</span>
        <span>Ghost Ship <em>Halcyon</em></span>
      </button>
      <div className="gh-hud-stats">
        <div className="gh-hud-rank" title={r.next ? `${(r.next.xp - progress.xp).toLocaleString()} XP to ${r.next.name}` : 'Top rank'}>
          <div className="gh-hud-rank-name">{r.rank.name}</div>
          <div className="gh-meter"><div style={{ width: `${r.pct * 100}%` }} /></div>
          <div className="gh-hud-xp">{progress.xp.toLocaleString()} XP</div>
        </div>
        <div className="gh-pill" title={`Day streak (best ${progress.streak.best}). Each day in a row adds 5% XP, up to +50%.`}><Flame size={14} /> {progress.streak.days}</div>
        <div className="gh-pill" title="Stars earned">★ {totalStars}<span className="gh-dim">/{maxStars}</span></div>
      </div>
      <nav className="gh-hud-nav">
        <button className={`gh-icon-btn${screen === 'ship' ? ' is-active' : ''}`} onClick={onShip} title="Ship map" aria-label="Ship map"><Rocket size={18} /></button>
        <button className={`gh-icon-btn${screen === 'free' ? ' is-active' : ''}`} onClick={onFree} title="Free terminal" aria-label="Free terminal"><TermIcon size={18} /></button>
        <button className={`gh-icon-btn${screen === 'manual' ? ' is-active' : ''}`} onClick={onManual} title="Field manual" aria-label="Field manual"><BookOpen size={18} /></button>
        <button className="gh-icon-btn" onClick={onBadges} title="Achievements" aria-label="Achievements"><Award size={18} />{Object.keys(progress.badges).length > 0 && <span className="gh-icon-count">{Object.keys(progress.badges).length}</span>}</button>
        <button className="gh-icon-btn" onClick={onSettings} title="Settings" aria-label="Settings"><Settings size={18} /></button>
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
    const id = setTimeout(() => setStep((s) => s + 1), 2000 + INTRO[step].length * 16);
    return () => clearTimeout(id);
  }, [step]);
  return (
    <div className="gh-intro">
      <motion.div className="gh-intro-inner" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9 }}>
        <div className="gh-kicker">Learn Linux by saving a ship</div>
        <h1 className="gh-title">Ghost Ship<br /><span>Halcyon</span></h1>
        <div className="gh-intro-lines" onClick={() => setStep(INTRO.length - 1)}>
          {INTRO.slice(0, step + 1).map((l, i) => <p key={i}><Typed text={l} instant={i < step} /></p>)}
        </div>
        <form className="gh-signin" onSubmit={(e) => { e.preventDefault(); onStart(name.trim() || 'Cadet'); }}>
          <Vesta size={52} mood="happy" />
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your call sign" maxLength={20} aria-label="Your call sign" />
          <button className="gh-btn gh-btn--go" type="submit">Wake up <ArrowRight size={16} /></button>
        </form>
        <div className="gh-dim gh-small">A real, simulated Linux shell runs in your browser. Nothing to install, nothing to break.</div>
      </motion.div>
    </div>
  );
}

// ── Mission complete ──
export function RestoredScene({ reward, mission, deck, sound, hasNext, onNext, onShip, onReplay }) {
  useEffect(() => {
    if (!sound) return undefined;
    const ids = [0, 1, 2].filter((i) => i < reward.stars).map((i) => setTimeout(() => sfx.star(i), 500 + i * 300));
    return () => ids.forEach(clearTimeout);
  }, [reward, sound]);
  const rank = reward.rankAfter;
  const ranked = rank.index > reward.rankBefore.index;
  const lastOfDeck = mission.big;
  return (
    <motion.div className="gh-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ '--dc': deck.color }}>
      <motion.div className="gh-restored" initial={{ scale: 0.92, y: 20 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', damping: 18 }}>
        {lastOfDeck && <div className="gh-burst" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ '--a': `${i * 25.7}deg`, '--d': `${70 + (i % 4) * 22}px` }} />)}</div>}
        <div className="gh-kicker">{lastOfDeck ? `${deck.system} restored` : 'Mission complete'}</div>
        <h2>{mission.title}</h2>
        <div className="gh-stars-big">
          {[0, 1, 2].map((i) => (
            <motion.svg key={i} width="46" height="46" viewBox="0 0 24 24" className={i < reward.stars ? 'is-on' : ''} initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.4 + i * 0.3, type: 'spring' }}>
              <path d="M12 2l2.9 6.9 7.1.6-5.4 4.7 1.6 7L12 17.5 5.8 21.2l1.6-7L2 9.5l7.1-.6z" />
            </motion.svg>
          ))}
        </div>
        <div className="gh-reward-xp">+<CountUp to={reward.gain} /> XP</div>
        <div className="gh-small gh-dim">
          {reward.revealed ? 'Solution revealed: XP reduced.' : reward.hints ? `${reward.hints} hint${reward.hints > 1 ? 's' : ''} used.` : 'No hints. Clean work.'} {reward.commands} commands.
          {reward.firstSolve ? '' : ' (Replay: only a better score counts.)'}
        </div>
        {ranked && <div className="gh-rankup"><Sparkles size={14} /> Promoted: {rank.rank.name} · {rank.rank.perk}</div>}
        {reward.earned.length > 0 && (
          <div className="gh-earned">{reward.earned.map((b) => <span key={b.id} title={b.how}>{b.icon} {b.name}</span>)}</div>
        )}
        <div className="gh-restored-actions">
          {hasNext ? <button className="gh-btn gh-btn--go" onClick={onNext}>Next mission <ArrowRight size={15} /></button> : null}
          <button className={`gh-btn ${hasNext ? 'gh-btn--ghost' : 'gh-btn--go'}`} onClick={onShip}>Ship map</button>
          <button className="gh-btn gh-btn--ghost" onClick={onReplay}>Replay</button>
        </div>
      </motion.div>
    </motion.div>
  );
}

export function BadgesModal({ progress, onClose }) {
  const kinds = ['System', 'Skill', 'Habit', 'Secret'];
  return (
    <Modal title="Achievements" sub={`${Object.keys(progress.badges).length} of ${BADGES.length} earned`} onClose={onClose}>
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
                  <div><b>{hide ? '???' : b.name}</b><div className="gh-small gh-dim">{hide ? 'A secret. Try odd things.' : b.how}</div><div className="gh-small gh-xp">+{b.xp} XP</div></div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
      <div className="gh-panel-label">Ranks</div>
      <ol className="gh-ranks">
        {RANKS.map((r) => <li key={r.name} className={progress.xp >= r.xp ? 'is-on' : ''}><b>{r.name}</b> <span className="gh-dim">{r.xp.toLocaleString()} XP · {r.perk}</span></li>)}
      </ol>
    </Modal>
  );
}

export function SettingsModal({ progress, api, onClose }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <Modal title="Settings" onClose={onClose}>
      <label className="gh-setting"><span>{progress.settings.sound ? <Volume2 size={16} /> : <VolumeX size={16} />} Sound effects</span><input type="checkbox" checked={progress.settings.sound} onChange={(e) => api.setSetting('sound', e.target.checked)} /></label>
      <label className="gh-setting"><span>Animations (stars, glow)</span><input type="checkbox" checked={progress.settings.motion} onChange={(e) => api.setSetting('motion', e.target.checked)} /></label>
      <label className="gh-setting"><span>CRT scanlines on terminals</span><input type="checkbox" checked={progress.settings.crt} onChange={(e) => api.setSetting('crt', e.target.checked)} /></label>
      <div className="gh-panel-label">Your progress lives in this browser only</div>
      {confirm ? (
        <div className="gh-confirm">Erase all progress? <button className="gh-btn gh-btn--danger" onClick={() => { api.resetAll(); onClose(); }}>Yes, erase</button> <button className="gh-btn gh-btn--ghost" onClick={() => setConfirm(false)}>Keep it</button></div>
      ) : <button className="gh-btn gh-btn--ghost" onClick={() => setConfirm(true)}><Trash2 size={14} /> Reset progress</button>}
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
      <motion.div className="gh-modal" initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 24, opacity: 0 }} onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <header><div><h2>{title}</h2>{sub && <div className="gh-dim gh-small">{sub}</div>}</div><button className="gh-icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button></header>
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
  const ref = useRef(null);
  return (
    <div className="gh-free">
      <div className="gh-free-head">
        <div className="gh-kicker">Free terminal</div>
        <h1 className="gh-page-title">The ship is yours</h1>
        <p className="gh-dim">No objectives, no hints. A fresh Halcyon to explore, break and rebuild. Try <code>ls /</code>, <code>cat /etc/passwd</code>, or <code>help</code>.</p>
      </div>
      <div className="gh-free-term">
        <Terminal ref={ref} sh={sh} sound={sound} onCommand={(l, r) => api.recordCommand(l, r, { sandbox: true })} onTab={api.recordTab} onNano={setNano} banner={['\x1b[1;36mVESTA:\x1b[0m Free mode. Nothing here can hurt the real you.\n']} />
        <AnimatePresence>{nano && <Nano key="n" req={nano} sh={sh} onClose={() => { setNano(null); setTimeout(() => ref.current?.focus(), 30); }} />}</AnimatePresence>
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
        <div className="gh-kicker">Field manual</div>
        <h1 className="gh-page-title">Every command you have met</h1>
        <p className="gh-dim">Entries open as you reach the mission that teaches them. Use it as a cheat sheet.</p>
      </div>
      <div className="gh-manual-grid">
        <ul className="gh-manual-list">
          {names.map((n) => (
            <li key={n}><button disabled={!open(n)} className={sel === n ? 'is-on' : ''} onClick={() => setSel(n)}>{open(n) ? n : <><Lock size={11} /> {n.replace(/./g, '·')}</>}</button></li>
          ))}
        </ul>
        <div className="gh-manual-page">
          {!m ? <p className="gh-dim">Pick a command on the left.</p> : (
            <>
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
          <motion.div key={e.id} className="gh-toast" initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 60, opacity: 0 }} onClick={() => onDismiss(e.id)}>
            {e.type === 'badge'
              ? <><div className="gh-toast-icon">{e.badge.icon}</div><div><div className="gh-kicker">Achievement</div><div className="gh-toast-title">{e.badge.name}</div><div className="gh-small gh-dim">{e.badge.how} · +{e.badge.xp} XP</div></div></>
              : <><div className="gh-toast-icon"><Vesta size={34} mood="happy" /></div><div><div className="gh-kicker">New rank</div><div className="gh-toast-title">{e.rank.name}</div><div className="gh-small gh-dim">{e.rank.perk}</div></div></>}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

export { DECKS, ALL_MISSIONS };
