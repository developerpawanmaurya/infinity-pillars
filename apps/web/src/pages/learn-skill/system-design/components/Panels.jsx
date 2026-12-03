import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Award, Settings, Flame, Lock, Play, Volume2, VolumeX, Sparkles, Trash2, Check, Map as MapIcon } from 'lucide-react';
import { ACTS, LEVELS, levelsInAct } from '../data/levels.js';
import { BADGES, RANKS, rankFor, levelUnlocked } from '../state/progress.js';
import { fmtRps } from '../engine/sim.js';
import { Stars } from './Bits.jsx';
import { sfx } from '../../sql/audio.js';

export function Hud({ progress, onHome, onBadges, onSettings, totalStars, maxStars }) {
  const r = rankFor(progress.xp);
  const earned = Object.keys(progress.badges).length;
  return (
    <header className="hg-hud">
      <button className="hg-logo" onClick={onHome} aria-label="Roadmap">
        <span className="hg-logo-mark"><svg viewBox="0 0 24 24" width="18" height="18"><path d="M3 20 C10 19 15 14 21 3" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /><circle cx="21" cy="3" r="2" fill="currentColor" /></svg></span>
        <span className="hg-logo-text">Hyper<em>growth</em></span>
      </button>
      <div className="hg-hud-stats">
        <div className="hg-hud-rank" title={r.next ? `${(r.next.xp - progress.xp).toLocaleString()} XP to ${r.next.name}` : 'Top rank'}>
          <div className="hg-hud-rank-name">{r.rank.name}</div>
          <div className="hg-meter"><div style={{ width: `${r.pct * 100}%` }} /></div>
          <div className="hg-hud-xp">{progress.xp.toLocaleString()} XP</div>
        </div>
        <div className="hg-pill" title={`Day streak (best ${progress.streak.best}). Each day adds 5% XP, up to +50%.`}><Flame size={14} /> {progress.streak.days}</div>
        <div className="hg-pill" title="Stars earned">★ {totalStars}<span className="hg-dim">/{maxStars}</span></div>
      </div>
      <nav className="hg-hud-nav">
        <button className="hg-icon-btn" onClick={onBadges} title="Achievements" aria-label="Achievements"><Award size={18} />{earned > 0 && <span className="hg-icon-count">{earned}</span>}</button>
        <button className="hg-icon-btn" onClick={onSettings} title="Settings" aria-label="Settings"><Settings size={18} /></button>
      </nav>
    </header>
  );
}

export function Intro({ progress, onStart }) {
  const [name, setName] = useState(progress.name || '');
  const lines = [
    'You and Maya built Glimmer, a photo app, in a garage.',
    'Tonight it launches. Tomorrow, maybe the world.',
    'Every time it grows tenfold, something breaks. You are the CTO: you design what holds it up.',
    'Drag in servers, caches, queues and databases. Wire them up. Press Launch and watch real traffic hit your design.',
  ];
  return (
    <div className="hg-intro">
      <div className="hg-intro-chart" aria-hidden="true">
        <svg viewBox="0 0 600 300" preserveAspectRatio="none"><path d="M0 290 C250 285 380 240 470 140 S560 20 600 5" className="hg-intro-curve" /></svg>
      </div>
      <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
        <div className="hg-kicker">A system design game in six acts</div>
        <h1 className="hg-intro-title">Hyper<span>growth</span></h1>
      </motion.div>
      <div className="hg-intro-lines">
        {lines.map((l, i) => (
          <motion.p key={i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.5 + i * 0.7 }}>{l}</motion.p>
        ))}
      </div>
      <motion.form className="hg-signin" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 3.2 }} onSubmit={(e) => { e.preventDefault(); onStart(name.trim()); }}>
        <label htmlFor="hg-name" className="hg-small hg-dim">Sign the offer letter</label>
        <div className="hg-signin-row">
          <input id="hg-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name (optional)" maxLength={24} autoComplete="off" />
          <button className="hg-btn hg-btn--launch" type="submit"><Play size={15} /> {progress.seenIntro ? 'Back to work' : 'Start as CTO'}</button>
        </div>
      </motion.form>
    </div>
  );
}

// The roadmap: a hockey-stick growth curve with one stop per level.
export function Roadmap({ progress, onPlay }) {
  const firstOpen = LEVELS.find((l) => levelUnlocked(progress, l) && !progress.levels[l.id]?.done) || LEVELS[LEVELS.length - 1];
  const [sel, setSel] = useState(firstOpen.id);
  const level = LEVELS.find((l) => l.id === sel) || firstOpen;
  const pts = useMemo(() => LEVELS.map((l, i) => {
    const k = i / (LEVELS.length - 1);
    return { l, x: 40 + k * 920, y: 330 - 290 * k ** 2.4 };
  }), []);
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const doneUpTo = pts.filter((p) => progress.levels[p.l.id]?.done);
  const donePath = doneUpTo.length ? pts.slice(0, LEVELS.indexOf(doneUpTo[doneUpTo.length - 1].l) + 1).map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ') : '';
  const act = ACTS[level.act - 1];
  const unlocked = levelUnlocked(progress, level);
  const rec = progress.levels[level.id];

  return (
    <div className="hg-roadmap">
      <div className="hg-roadmap-head">
        <div>
          <div className="hg-kicker">Glimmer HQ · growth roadmap</div>
          <h1 className="hg-roadmap-title">{progress.name ? `${progress.name}, CTO` : 'The road to a billion users'}</h1>
          <p className="hg-dim">Every stop on the curve is a launch. Survive it to unlock the next stage of growth.</p>
        </div>
      </div>

      <div className="hg-chart-card">
        <svg viewBox="0 0 1000 360" className="hg-chart">
          {ACTS.map((a) => {
            const ls = pts.filter((p) => p.l.act === a.n);
            const x0 = ls[0].x - 18; const x1 = ls[ls.length - 1].x + 18;
            return (
              <g key={a.id}>
                <rect x={x0} y={8} width={x1 - x0} height={344} rx={10} className="hg-act-band" style={{ '--c': a.color }} />
                <text x={(x0 + x1) / 2} y={32} textAnchor="middle" className="hg-act-label" style={{ fill: a.color }}>{a.users}</text>
              </g>
            );
          })}
          <path d={path} className="hg-curve" />
          {donePath && <path d={donePath} className="hg-curve hg-curve--done" />}
          {pts.map(({ l, x, y }) => {
            const open = levelUnlocked(progress, l);
            const done = progress.levels[l.id]?.done;
            const isSel = l.id === level.id;
            return (
              <g key={l.id} transform={`translate(${x},${y})`} className={`hg-stop${open ? ' is-open' : ''}${done ? ' is-done' : ''}${isSel ? ' is-sel' : ''}${l.id === firstOpen.id && !done ? ' is-next' : ''}`} style={{ '--c': ACTS[l.act - 1].color }} onClick={() => setSel(l.id)} role="button" tabIndex={0} aria-label={`${l.title}${open ? '' : ' (locked)'}`} onKeyDown={(e) => { if (e.key === 'Enter') setSel(l.id); }}>
                <circle r={l.boss ? 13 : 9} className="hg-stop-dot" />
                {l.id === firstOpen.id && !done && <circle r={18} className="hg-stop-pulse" />}
                {done && <text y={4} textAnchor="middle" className="hg-stop-check">✓</text>}
              </g>
            );
          })}
        </svg>

        <motion.div key={level.id} className="hg-stop-card" style={{ '--c': act.color }} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <div className="hg-kicker" style={{ color: act.color }}>{act.name} · {level.boss ? 'Boss' : level.id} · {fmtRps(level.traffic.peak)} req/s</div>
          <h2>{level.title}</h2>
          <p className="hg-dim">{level.concept.title}</p>
          {rec?.done && <div className="hg-small"><Stars n={rec.stars} size={16} /> best bill ${rec.bestCost?.toLocaleString()}</div>}
          <button className="hg-btn hg-btn--launch" disabled={!unlocked} onClick={() => onPlay(level.id)}>
            {unlocked ? <><Play size={15} /> {rec?.done ? 'Play again' : 'Play'}</> : <><Lock size={15} /> Finish the previous level</>}
          </button>
        </motion.div>
      </div>

      <div className="hg-acts">
        {ACTS.map((a) => {
          const ls = levelsInAct(a.n);
          const stars = ls.reduce((s, l) => s + (progress.levels[l.id]?.stars || 0), 0);
          return (
            <section key={a.id} className="hg-act" style={{ '--c': a.color }}>
              <div className="hg-act-head">
                <div>
                  <div className="hg-kicker" style={{ color: a.color }}>Act {a.n} · {a.users}</div>
                  <h3>{a.name}</h3>
                  <p className="hg-dim hg-small">{a.blurb}</p>
                </div>
                <div className="hg-act-stars">★ {stars}/{ls.length * 3}</div>
              </div>
              <div className="hg-act-levels">
                {ls.map((l) => {
                  const open = levelUnlocked(progress, l);
                  const r = progress.levels[l.id];
                  return (
                    <button key={l.id} className={`hg-lvl${open ? '' : ' is-locked'}${r?.done ? ' is-done' : ''}`} disabled={!open} onClick={() => onPlay(l.id)}>
                      <span className="hg-lvl-n">{l.boss ? 'BOSS' : l.id}</span>
                      <span className="hg-lvl-title">{l.title}</span>
                      <span className="hg-lvl-concept">{l.concept.title}</span>
                      {r?.done ? <Stars n={r.stars} size={13} /> : open ? <span className="hg-lvl-go">Play</span> : <Lock size={13} />}
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function Modal({ title, icon, onClose, children, wide }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <motion.div className="hg-modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div className={`hg-modal${wide ? ' is-wide' : ''}`} initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 10, opacity: 0 }} onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <div className="hg-modal-head"><span>{icon} {title}</span><button className="hg-icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
        {children}
      </motion.div>
    </motion.div>
  );
}

export function BadgesModal({ progress, onClose }) {
  const r = rankFor(progress.xp);
  return (
    <Modal title="Achievements" icon={<Award size={16} />} onClose={onClose} wide>
      <div className="hg-ranks">
        {RANKS.map((rk, i) => (
          <div key={rk.name} className={`hg-rank${i <= r.index ? ' is-on' : ''}${i === r.index ? ' is-cur' : ''}`}>
            <b>{rk.name}</b><span className="hg-dim">{rk.xp.toLocaleString()} XP</span><small className="hg-dim">{rk.perk}</small>
          </div>
        ))}
      </div>
      <div className="hg-badges">
        {BADGES.map((b) => {
          const got = !!progress.badges[b.id];
          const secret = b.kind === 'Secret' && !got;
          return (
            <div key={b.id} className={`hg-badge${got ? ' is-got' : ''}`}>
              <span className="hg-badge-icon">{secret ? '❔' : b.icon}</span>
              <div>
                <b>{secret ? 'Secret' : b.name}</b> <span className="hg-dim hg-small">{b.kind} · +{b.xp} XP</span>
                <div className="hg-small hg-dim">{secret ? 'Keep playing to find out.' : b.how}</div>
              </div>
              {got && <Check size={16} className="hg-badge-tick" />}
            </div>
          );
        })}
      </div>
    </Modal>
  );
}

export function SettingsModal({ progress, api, onClose }) {
  const [sure, setSure] = useState(false);
  const s = progress.settings;
  return (
    <Modal title="Settings" icon={<Settings size={16} />} onClose={onClose}>
      <div className="hg-setting">
        <span>{s.sound ? <Volume2 size={16} /> : <VolumeX size={16} />} Sound effects</span>
        <button className={`hg-switch${s.sound ? ' is-on' : ''}`} role="switch" aria-checked={s.sound} onClick={() => api.setSetting('sound', !s.sound)}><i /></button>
      </div>
      <div className="hg-setting">
        <span><Sparkles size={16} /> Traffic animation</span>
        <button className={`hg-switch${s.motion ? ' is-on' : ''}`} role="switch" aria-checked={s.motion} onClick={() => api.setSetting('motion', !s.motion)}><i /></button>
      </div>
      <div className="hg-setting">
        <span><MapIcon size={16} /> Replay the opening</span>
        <button className="hg-btn hg-btn--small" onClick={() => { api.update((p) => ({ ...p, seenIntro: false })); onClose(); }}>Replay</button>
      </div>
      <div className="hg-setting">
        <span><Trash2 size={16} /> Erase all progress</span>
        <button className="hg-btn hg-btn--small hg-btn--danger" onClick={() => { if (!sure) { setSure(true); return; } api.resetAll(); onClose(); }}>{sure ? 'Click again to erase' : 'Erase'}</button>
      </div>
      <p className="hg-dim hg-small">Progress is saved in this browser only.</p>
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
          <motion.div key={e.id} className="hg-toast" initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 60, opacity: 0 }} onClick={() => onDismiss(e.id)}>
            {e.type === 'badge' ? <><span className="hg-toast-icon">{e.badge.icon}</span><div><b>{e.badge.name}</b><div className="hg-small hg-dim">{e.badge.how} · +{e.badge.xp} XP</div></div></>
              : <><span className="hg-toast-icon">🎉</span><div><b>Promoted: {e.rank.name}</b><div className="hg-small hg-dim">{e.rank.perk}</div></div></>}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

