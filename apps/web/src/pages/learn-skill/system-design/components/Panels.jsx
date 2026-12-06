// Everything outside a work order: the header strip, the offer letter,
// the machine room (one rack cabinet per act), achievements and settings.
import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ACTS, LEVELS, levelsInAct } from '../data/levels.js';
import { BADGES, RANKS, rankFor, levelUnlocked } from '../state/progress.js';
import { fmtRps } from '../engine/sim.js';
import { TYPES } from '../engine/catalog.js';
import { Stars, Odometer, Led, Screws } from './Bits.jsx';
import { FACE, Glyph } from './Board.jsx';
import { sfx } from '../../sql/audio.js';

export function Hud({ progress, onHome, onBadges, onSettings, totalStars, maxStars }) {
  const r = rankFor(progress.xp);
  const earned = Object.keys(progress.badges).length;
  return (
    <header className="hg-hud">
      <button className="hg-logo" onClick={onHome} aria-label="Machine room">
        <span className="hg-logo-plate">HYPERGROWTH</span>
        <span className="hg-logo-sub">Glimmer machine room</span>
      </button>
      <div className="hg-hud-stats">
        <div className="hg-hud-rank" title={r.next ? `${(r.next.xp - progress.xp).toLocaleString()} XP to ${r.next.name}` : 'Top rank'}>
          <span className="hg-dymo">{r.rank.name}</span>
          <div className="hg-hud-xp"><Odometer value={progress.xp} digits={5} /><small>XP</small></div>
          <div className="hg-hud-meter"><div style={{ width: `${r.pct * 100}%` }} /></div>
        </div>
        <div className="hg-hud-chip" title={`Day streak (best ${progress.streak.best}). Each day adds 5% XP, up to +50%.`}><span className="hg-lcd">{String(progress.streak.days).padStart(2, '0')}</span><small>day streak</small></div>
        <div className="hg-hud-chip" title="Stars earned"><span className="hg-lcd">{String(totalStars).padStart(2, '0')}</span><small>of {maxStars} ★</small></div>
      </div>
      <nav className="hg-hud-nav">
        <button className="hg-hud-btn" onClick={onBadges} aria-label="Achievements"><span>Pins</span>{earned > 0 && <span className="hg-hud-count">{earned}</span>}</button>
        <button className="hg-hud-btn" onClick={onSettings} aria-label="Settings"><span>Setup</span></button>
      </nav>
    </header>
  );
}

export function Intro({ progress, onStart }) {
  const [name, setName] = useState(progress.name || '');
  const lines = [
    'You and Maya built Glimmer, a photo app, in a garage.',
    'Tonight it launches. Every time it grows tenfold, something in the machine room breaks.',
    'You are the CTO. You get a rack, a crate of hardware and a budget. Patch it together, watch the needles, and go live.',
    'Nobody will tell you the answer. The traffic will tell you what is wrong.',
  ];
  return (
    <div className="hg-intro">
      <motion.div className="hg-letter" initial={{ y: 40, rotate: -3, opacity: 0 }} animate={{ y: 0, rotate: -1.2, opacity: 1 }} transition={{ type: 'spring', stiffness: 120, damping: 16 }}>
        <div className="hg-letter-head">
          <span className="hg-logo-plate">HYPERGROWTH</span>
          <span className="hg-letter-meta">GLIMMER INC. · 14 GARAGE LANE · OFFER OF EMPLOYMENT</span>
        </div>
        <h1 className="hg-letter-title">Wanted: one CTO.<br /><span>Must survive hypergrowth.</span></h1>
        <div className="hg-letter-body">
          {lines.map((l, i) => (
            <motion.p key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 + i * 0.6 }}>{l}</motion.p>
          ))}
        </div>
        <motion.form className="hg-sign" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.9 }} onSubmit={(e) => { e.preventDefault(); onStart(name.trim()); }}>
          <label htmlFor="hg-name">Sign here</label>
          <input id="hg-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="your name" maxLength={24} autoComplete="off" />
          <button className="hg-btn hg-btn--primary" type="submit">{progress.seenIntro ? 'Back to the machine room' : 'Accept the offer'}</button>
        </motion.form>
        <div className="hg-letter-stamp" aria-hidden="true">23 WORK ORDERS<br />6 ACTS</div>
      </motion.div>
    </div>
  );
}

// The machine room: one cabinet per act, one rack unit per work order.
export function Roadmap({ progress, onPlay, sound }) {
  const firstOpen = LEVELS.find((l) => levelUnlocked(progress, l) && !progress.levels[l.id]?.done) || LEVELS[LEVELS.length - 1];
  const [sel, setSel] = useState(firstOpen.id);
  const level = LEVELS.find((l) => l.id === sel) || firstOpen;
  const act = ACTS[level.act - 1];
  const unlocked = levelUnlocked(progress, level);
  const rec = progress.levels[level.id];
  const done = LEVELS.filter((l) => progress.levels[l.id]?.done).length;
  const pick = (l) => { setSel(l.id); if (sound) sfx.key(); };

  return (
    <div className="hg-room">
      <div className="hg-room-head">
        <div>
          <div className="hg-kicker">Glimmer HQ · the machine room</div>
          <h1 className="hg-room-title">{progress.name ? `${progress.name}, CTO` : 'The machine room'}</h1>
          <p className="hg-room-sub">One cabinet per stage of growth. Fill every slot to take Glimmer from a garage to a billion users.</p>
        </div>
        <div className="hg-room-counter">
          <Odometer value={done} digits={2} />
          <small>of {LEVELS.length} orders done</small>
        </div>
      </div>

      <div className="hg-room-grid">
        <div className="hg-cabinets">
          {ACTS.map((a) => {
            const ls = levelsInAct(a.n);
            const stars = ls.reduce((s, l) => s + (progress.levels[l.id]?.stars || 0), 0);
            const open = levelUnlocked(progress, ls[0]);
            return (
              <section key={a.id} className={`hg-cab${open ? '' : ' is-dark'}`} style={{ '--act': a.color }}>
                <div className="hg-cab-plate">
                  <span className="hg-cab-n">ACT {a.n}</span>
                  <b>{a.name}</b>
                  <small>{a.users}</small>
                </div>
                <div className="hg-cab-units">
                  {ls.map((l) => {
                    const ok = levelUnlocked(progress, l);
                    const r = progress.levels[l.id];
                    const isNext = l.id === firstOpen.id && !r?.done;
                    return (
                      <button
                        key={l.id}
                        className={`hg-unit${ok ? '' : ' is-locked'}${r?.done ? ' is-done' : ''}${isNext ? ' is-next' : ''}${l.id === level.id ? ' is-sel' : ''}`}
                        onClick={() => pick(l)}
                        onDoubleClick={() => ok && onPlay(l.id)}
                        aria-label={`${l.title}${ok ? '' : ' (locked)'}`}
                      >
                        <i className="hg-unit-ear" /><i className="hg-unit-ear hg-unit-ear--r" />
                        <Led state={r?.done ? 'green' : isNext ? 'amber-blink' : ok ? 'amber' : 'off'} size={7} />
                        <span className="hg-unit-id">{l.boss ? 'BOSS' : l.id}</span>
                        <span className="hg-unit-title">{ok ? l.title : '— blank panel —'}</span>
                        <span className="hg-unit-stars">{[0, 1, 2].map((k) => <i key={k} className={k < (r?.stars || 0) ? 'is-on' : ''} />)}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="hg-cab-foot"><span>{stars}/{ls.length * 3} ★</span><span className="hg-cab-vent" /></div>
              </section>
            );
          })}
        </div>

        <AnimatePresence mode="wait">
          <motion.aside key={level.id} className="hg-ticket" style={{ '--act': act.color }} initial={{ opacity: 0, y: -14, rotate: 1.5 }} animate={{ opacity: 1, y: 0, rotate: 0.6 }} exit={{ opacity: 0, y: 10 }} transition={{ duration: 0.25 }}>
            <div className="hg-ticket-hole" aria-hidden="true" />
            <div className="hg-paper-head"><span>{level.boss ? 'FINAL INTERVIEW' : `WORK ORDER № ${level.id}`}</span><span>{act.name}</span></div>
            <h2>{unlocked ? level.title : 'Locked'}</h2>
            {unlocked ? <p className="hg-typed">{level.brief[0]}</p> : <p className="hg-typed">Finish the order before this one to unlock it.</p>}
            <div className="hg-ticket-grid">
              <div><small>peak traffic</small><b>{fmtRps(level.traffic.peak)} req/s</b></div>
              <div><small>budget</small><b>${level.budget.toLocaleString()}/mo</b></div>
              <div><small>surprises</small><b>{level.events.length ? level.events.length : 'none'}</b></div>
              <div><small>lesson</small><b>{rec?.done ? level.concept.title : 'sealed'}</b></div>
            </div>
            {unlocked && level.palette.length > 0 && (
              <div className="hg-ticket-parts">
                <small>In the crate</small>
                <div>{level.palette.map((t) => <span key={t} className="hg-mini-part" style={{ '--face': FACE[t].bg, '--ink': FACE[t].ink }} title={TYPES[t].label}><Glyph type={t} size={13} /></span>)}</div>
              </div>
            )}
            {rec?.done && <div className="hg-ticket-best"><Stars n={rec.stars} size={16} /> best bill ${rec.bestCost?.toLocaleString()}</div>}
            <button className="hg-btn hg-btn--primary hg-ticket-go" disabled={!unlocked} onClick={() => onPlay(level.id)}>
              {unlocked ? (rec?.done ? 'Reopen the order' : 'Take the job') : 'Locked'}
            </button>
          </motion.aside>
        </AnimatePresence>
      </div>
    </div>
  );
}

function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <motion.div className="hg-modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div className={`hg-panel hg-modal${wide ? ' is-wide' : ''}`} initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 12, opacity: 0 }} onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <Screws />
        <div className="hg-modal-head"><span className="hg-ctl-plate"><span>{title}</span></span><button className="hg-btn hg-btn--ghost hg-btn--small" onClick={onClose} aria-label="Close">Close</button></div>
        {children}
      </motion.div>
    </motion.div>
  );
}

export function BadgesModal({ progress, onClose }) {
  const r = rankFor(progress.xp);
  return (
    <Modal title="PINS & RANKS" onClose={onClose} wide>
      <div className="hg-ladder">
        {RANKS.map((rk, i) => (
          <div key={rk.name} className={`hg-rung${i <= r.index ? ' is-on' : ''}${i === r.index ? ' is-cur' : ''}`}>
            <span className="hg-dymo">{rk.name}</span><small>{rk.xp.toLocaleString()} XP · {rk.perk}</small>
          </div>
        ))}
      </div>
      <div className="hg-pins">
        {BADGES.map((b) => {
          const got = !!progress.badges[b.id];
          const secret = b.kind === 'Secret' && !got;
          return (
            <div key={b.id} className={`hg-pin${got ? ' is-got' : ''}`}>
              <span className="hg-pin-face">{secret ? '?' : b.icon}</span>
              <div>
                <b>{secret ? 'Secret pin' : b.name}</b>
                <small>{b.kind} · +{b.xp} XP</small>
                <p>{secret ? 'Keep playing to find out.' : b.how}</p>
              </div>
            </div>
          );
        })}
      </div>
    </Modal>
  );
}

function Toggle({ on, onClick, label }) {
  return (
    <button className={`hg-flip${on ? ' is-on' : ''}`} role="switch" aria-checked={on} aria-label={label} onClick={onClick}>
      <span className="hg-flip-plate"><em>OFF</em><em>ON</em></span>
      <span className="hg-flip-lever" />
    </button>
  );
}

export function SettingsModal({ progress, api, onClose }) {
  const [sure, setSure] = useState(false);
  const s = progress.settings;
  return (
    <Modal title="SETUP" onClose={onClose}>
      <div className="hg-setting"><span>Sound effects</span><Toggle label="Sound effects" on={s.sound} onClick={() => api.setSetting('sound', !s.sound)} /></div>
      <div className="hg-setting"><span>Traffic, smoke and sparks</span><Toggle label="Traffic animation" on={s.motion} onClick={() => api.setSetting('motion', !s.motion)} /></div>
      <div className="hg-setting"><span>Read the offer letter again</span><button className="hg-btn hg-btn--small" onClick={() => { api.update((p) => ({ ...p, seenIntro: false })); onClose(); }}>Replay</button></div>
      <div className="hg-setting"><span>Erase all progress</span><button className="hg-btn hg-btn--small hg-btn--danger" onClick={() => { if (!sure) { setSure(true); return; } api.resetAll(); onClose(); }}>{sure ? 'Click again to erase' : 'Erase'}</button></div>
      <p className="hg-ctl-blurb">Progress is saved in this browser only.</p>
    </Modal>
  );
}

export function Toasts({ events, onDismiss, sound }) {
  useEffect(() => {
    if (!events.length) return undefined;
    if (sound) sfx.badge();
    const t = setTimeout(() => onDismiss(events[0].id), 4200);
    return () => clearTimeout(t);
  }, [events, onDismiss, sound]);
  return (
    <div className="hg-toasts" aria-live="polite">
      <AnimatePresence>
        {events.slice(0, 3).map((e) => (
          <motion.div key={e.id} className="hg-toast" initial={{ x: 60, opacity: 0, rotate: 3 }} animate={{ x: 0, opacity: 1, rotate: -1 }} exit={{ x: 60, opacity: 0 }} onClick={() => onDismiss(e.id)}>
            {e.type === 'badge'
              ? <><span className="hg-pin-face">{e.badge.icon}</span><div><small>PIN EARNED</small><b>{e.badge.name}</b><p>{e.badge.how} · +{e.badge.xp} XP</p></div></>
              : <><span className="hg-pin-face">↑</span><div><small>PROMOTED</small><b>{e.rank.name}</b><p>{e.rank.perk}</p></div></>}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
