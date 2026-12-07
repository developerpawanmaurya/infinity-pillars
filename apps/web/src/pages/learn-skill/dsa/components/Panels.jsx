import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Flame, Award, Settings, Map as MapIcon, BookOpen, Volume2, VolumeX, Sparkles, Trash2, ArrowRight, RotateCcw, Lock } from 'lucide-react';
import Foe from './Foe.jsx';
import { RelicGlyph, Seal } from './Glyphs.jsx';
import { BADGES, RANKS, rankFor, roomOpen, depthCleared } from '../state/progress.js';
import { DEPTHS, ALL_ROOMS } from '../data/depths.js';
import { sfx } from '../audio.js';

const cls = (...xs) => xs.filter(Boolean).join(' ');

export function Hud({ progress, screen, stars, onMap, onCodex, onBadges, onSettings }) {
  const r = rankFor(progress.xp);
  const relics = DEPTHS.filter((d) => depthCleared(progress, d));
  return (
    <header className="dg-hud">
      <button className="dg-logo" onClick={onMap} aria-label="Back to the map">
        <span className="dg-logo-text">Depths of <em>Log N</em></span>
        <span className="dg-logo-sub">a delver's field journal</span>
      </button>
      <div className="dg-hud-stats">
        <div className="dg-hud-rank" title={r.next ? `${(r.next.xp - progress.xp).toLocaleString()} XP to ${r.next.name}` : 'Top rank'}>
          <div className="dg-hud-rank-name">{r.rank.name}</div>
          <div className="dg-meter"><div style={{ width: `${r.pct * 100}%` }} /></div>
          <div className="dg-hud-xp">{progress.xp.toLocaleString()} XP</div>
        </div>
        <div className="dg-pill" title={`Day streak (best ${progress.streak.best}). Each day in a row adds 5% XP, up to +50%.`}><Flame size={14} /> {progress.streak.days}</div>
        <div className="dg-pill" title="Stars">★ {stars}<span className="dg-dim">/{ALL_ROOMS.length * 3}</span></div>
        <div className="dg-relics" title="Relics">{DEPTHS.map((d) => <span key={d.id} className={relics.includes(d) ? 'is-on' : ''} title={relics.includes(d) ? d.relic.name : 'Unclaimed relic'}><RelicGlyph id={d.relic.id} size={17} /></span>)}</div>
      </div>
      <nav className="dg-hud-nav">
        <button className={cls('dg-icon-btn', screen === 'map' && 'is-active')} onClick={onMap} title="Dungeon map" aria-label="Dungeon map"><MapIcon size={18} /></button>
        <button className={cls('dg-icon-btn', screen === 'codex' && 'is-active')} onClick={onCodex} title="Codex: every lesson you have reached" aria-label="Codex"><BookOpen size={18} /></button>
        <button className="dg-icon-btn" onClick={onBadges} title="Achievements" aria-label="Achievements"><Award size={18} />{Object.keys(progress.badges).length > 0 && <span className="dg-icon-count">{Object.keys(progress.badges).length}</span>}</button>
        <button className="dg-icon-btn" onClick={onSettings} title="Settings" aria-label="Settings"><Settings size={18} /></button>
      </nav>
    </header>
  );
}

const INTRO = [
  'Under the city lies a dungeon eleven levels deep, and at its bottom sits The Brute.',
  'The Brute solves every problem the same way: try everything. Every pair, every path, every subset. It is never clever, and it is never in a hurry.',
  'The only delvers who ever came back up carried relics: the right data structure for each room, and the right algorithm to swing it.',
  'Every monster down there is a puzzle. Pick the right structure, make the right moves, and it falls. Make the wrong ones and it hits back.',
];

export function Intro({ progress, onStart }) {
  const [name, setName] = useState(progress.name || '');
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (step >= INTRO.length - 1) return undefined;
    const id = setTimeout(() => setStep((s) => s + 1), 2200 + INTRO[step].length * 16);
    return () => clearTimeout(id);
  }, [step]);
  return (
    <div className="dg-intro dg-cover">
      <div className="dg-cover-corner is-tl" aria-hidden="true" /><div className="dg-cover-corner is-tr" aria-hidden="true" /><div className="dg-cover-corner is-bl" aria-hidden="true" /><div className="dg-cover-corner is-br" aria-hidden="true" />
      <div className="dg-intro-foes" aria-hidden="true">
        <Foe foe={{ body: 'slime', hue: 140 }} size={110} />
        <Foe foe={{ body: 'golem', hue: 0, horns: true }} boss size={170} />
        <Foe foe={{ body: 'ghost', hue: 275 }} size={110} />
      </div>
      <div className="dg-kicker">A data structures and algorithms dungeon crawler</div>
      <h1 className="dg-intro-title">Depths of <em>Log N</em></h1>
      <div className="dg-intro-lines">
        {INTRO.slice(0, step + 1).map((l, i) => <motion.p key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>{l}</motion.p>)}
        {step < INTRO.length - 1 && <button className="dg-link" onClick={() => setStep(INTRO.length - 1)}>Skip</button>}
      </div>
      <form className="dg-intro-form" onSubmit={(e) => { e.preventDefault(); onStart(name.trim()); }}>
        <label htmlFor="dg-name" className="dg-kicker">Sign the delvers' ledger</label>
        <div className="dg-intro-row">
          <input id="dg-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name (optional)" maxLength={24} />
          <button className="dg-btn dg-btn--primary" type="submit">Light a torch and descend <ArrowRight size={16} /></button>
        </div>
      </form>
      <ul className="dg-intro-facts">
        <li>11 depths · 56 chambers · 11 relics to claim</li>
        <li>No quizzes: every trial is done with your own hands</li>
        <li>Your progress saves on this device</li>
      </ul>
    </div>
  );
}

export function Codex({ progress, onOpenRoom }) {
  return (
    <div className="dg-codex">
      <div className="dg-kicker">The delver's codex</div>
      <h1 className="dg-page-title">Everything you have learned</h1>
      <p className="dg-dim">Each room you reach adds its field notes here. Locked pages fill in as you go deeper.</p>
      {DEPTHS.map((d) => (
        <section key={d.id} className="dg-codex-depth" style={{ '--dc': d.color }}>
          <h2><span className="dg-codex-n">{d.n}</span> {d.name} <span className="dg-dim">· {d.topic}</span></h2>
          <div className="dg-codex-grid">
            {d.rooms.map((r) => {
              const open = roomOpen(progress, r) && progress.seen[r.id];
              return open ? (
                <article key={r.id} className="dg-codex-card dg-sheet">
                  <div className="dg-kicker">{r.title}</div>
                  <h3>{r.lesson.title}</h3>
                  <p>{r.lesson.text}</p>
                  {r.lesson.code && <pre className="dg-code">{r.lesson.code}</pre>}
                  <button className="dg-link" onClick={() => onOpenRoom(r.id)}>Fight this room again →</button>
                </article>
              ) : (
                <article key={r.id} className="dg-codex-card is-locked"><Lock size={16} /> <span>Not yet reached</span></article>
              );
            })}
          </div>
        </section>
      ))}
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
    <motion.div className="dg-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div className={cls('dg-modal dg-sheet', wide && 'is-wide')} initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }} onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <div className="dg-modal-head"><h2>{title}</h2><button className="dg-icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
        {children}
      </motion.div>
    </motion.div>
  );
}

export function BadgesModal({ progress, onClose }) {
  const kinds = ['Relic', 'Feat', 'Habit', 'Secret'];
  const r = rankFor(progress.xp);
  return (
    <Modal title="Achievements" onClose={onClose} wide>
      <div className="dg-ranks">
        {RANKS.map((k, i) => <div key={k.name} className={cls('dg-rank', i <= r.index && 'is-on', i === r.index && 'is-now')}><b>{k.name}</b><span>{k.xp.toLocaleString()} XP</span><em>{k.perk}</em></div>)}
      </div>
      {kinds.map((kind) => (
        <div key={kind}>
          <div className="dg-kicker dg-badge-kind">{kind === 'Relic' ? 'Relics' : kind === 'Feat' ? 'Feats' : kind === 'Habit' ? 'Habits' : 'Secrets'}</div>
          <div className="dg-badges">
            {BADGES.filter((b) => b.kind === kind).map((b) => {
              const got = !!progress.badges[b.id];
              const hide = kind === 'Secret' && !got;
              return (
                <div key={b.id} className={cls('dg-badge', got && 'is-got')}>
                  <Seal badge={b} got={got} hidden={hide} size={50} />
                  <span><b>{hide ? '???' : b.name}</b><small>{hide ? 'A secret. Keep exploring.' : b.how}</small><small className="dg-gold">+{b.xp} XP</small></span>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </Modal>
  );
}

export function SettingsModal({ progress, api, onClose }) {
  const [confirm, setConfirm] = useState(false);
  const s = progress.settings;
  return (
    <Modal title="Settings" onClose={onClose}>
      <button className="dg-setting" onClick={() => api.setSetting('sound', !s.sound)}>{s.sound ? <Volume2 size={18} /> : <VolumeX size={18} />}<span>Sound effects</span><b>{s.sound ? 'On' : 'Off'}</b></button>
      <button className="dg-setting" onClick={() => api.setSetting('motion', !s.motion)}><Sparkles size={18} /><span>Animations and screen shake</span><b>{s.motion ? 'On' : 'Off'}</b></button>
      <div className="dg-setting is-static"><span>Moves made</span><b>{progress.stats.moves}</b></div>
      <div className="dg-setting is-static"><span>Knockouts</span><b>{progress.stats.knockouts}</b></div>
      {!confirm ? (
        <button className="dg-setting is-danger" onClick={() => setConfirm(true)}><Trash2 size={18} /><span>Reset all progress</span></button>
      ) : (
        <div className="dg-setting is-danger"><span>Erase every star, relic and badge?</span><button className="dg-btn" onClick={() => { api.resetAll(); onClose(); }}>Yes, erase</button><button className="dg-btn dg-btn--ghost" onClick={() => setConfirm(false)}>Keep</button></div>
      )}
    </Modal>
  );
}

function CountUp({ to, ms = 900 }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf;
    const t0 = performance.now();
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / ms);
      setV(Math.round(to * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, ms]);
  return <>{v.toLocaleString()}</>;
}

export function Victory({ reward, room, depth, sound, hasNext, onNext, onMap, onReplay }) {
  useEffect(() => {
    if (!sound) return;
    for (let i = 0; i < reward.stars; i += 1) setTimeout(() => sfx.star(i), 500 + i * 260);
    if (reward.earned.length) setTimeout(sfx.badge, 1500);
  }, [reward, sound]);
  const relic = room.boss && reward.firstClear;
  const final = room.final;
  return (
    <motion.div className="dg-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className={cls('dg-victory dg-sheet', final && 'is-final')} initial={{ scale: 0.85, y: 20 }} animate={{ scale: 1, y: 0 }} style={{ '--dc': depth.color }}>
        <motion.div className="dg-victory-seal" initial={{ scale: 2.4, opacity: 0, rotate: -30 }} animate={{ scale: 1, opacity: 1, rotate: -8 }} transition={{ type: 'spring', stiffness: 220, damping: 14, delay: 0.15 }} aria-hidden="true">{room.boss ? <RelicGlyph id={depth.relic.id} size={30} /> : '✓'}</motion.div>
        <div className="dg-kicker">{final ? 'The dungeon is free' : room.boss ? 'Guardian defeated' : 'Chamber cleared'}</div>
        <h2>{final ? 'The Brute has fallen' : `${room.foe.name} defeated`}</h2>
        {final && <p className="dg-story">It tried every combination. You remembered the answers. The Memory Throne is yours, Master of Log N.</p>}
        <div className="dg-victory-stars">
          {[0, 1, 2].map((i) => (
            <motion.span key={i} className={i < reward.stars ? 'is-on' : ''} initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.45 + i * 0.26, type: 'spring', stiffness: 260 }}>★</motion.span>
          ))}
        </div>
        <div className="dg-victory-xp">+<CountUp to={reward.gain} /> XP{reward.gain < reward.xp && <span className="dg-dim dg-small"> (beat your best run for more)</span>}</div>
        <div className="dg-dim dg-small">
          {reward.mistakes} mistake{reward.mistakes === 1 ? '' : 's'} · {reward.hints} hint{reward.hints === 1 ? '' : 's'}{reward.oracle ? ' · Oracle used' : ''} · {Math.round(reward.elapsed)}s{reward.bonus > 0 ? ` · streak +${Math.round(reward.bonus * 100)}%` : ''}
        </div>
        {reward.stars < 3 && <p className="dg-small dg-dim">For 3 stars: no mistakes and no hints.</p>}
        {reward.notes?.length > 0 && (
          <div className="dg-victory-notes">
            <div className="dg-kicker">What you saw</div>
            {reward.notes.map((n, i) => <p key={i}>{n}</p>)}
          </div>
        )}
        {relic && (
          <motion.div className="dg-relic-get" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1.2 }}>
            <span className="dg-relic-icon"><RelicGlyph id={depth.relic.id} size={34} /></span>
            <span><span className="dg-kicker">Relic claimed</span><b>{depth.relic.name}</b><small>{depth.relic.blurb}</small></span>
          </motion.div>
        )}
        {reward.earned.filter((b) => b.kind !== 'Relic').length > 0 && (
          <div className="dg-victory-badges">
            {reward.earned.filter((b) => b.kind !== 'Relic').map((b) => <span key={b.id} className="dg-victory-badge"><Seal badge={b} got size={34} /> {b.name}</span>)}
          </div>
        )}
        {reward.ranked && <div className="dg-victory-rank">New rank: <b>{reward.ranked.name}</b> · {reward.ranked.perk}</div>}
        <div className="dg-actions">
          {hasNext && <button className="dg-btn dg-btn--primary" onClick={onNext}>{room.boss ? 'Descend deeper' : 'Next room'} <ArrowRight size={16} /></button>}
          <button className="dg-btn dg-btn--ghost" onClick={onMap}><MapIcon size={15} /> Map</button>
          <button className="dg-btn dg-btn--ghost" onClick={onReplay}><RotateCcw size={15} /> Fight again</button>
        </div>
      </motion.div>
    </motion.div>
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
    <div className="dg-toasts" aria-live="polite">
      <AnimatePresence>
        {events.slice(0, 3).map((e) => (
          <motion.div key={e.id} className="dg-toast" initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 60, opacity: 0 }} onClick={() => onDismiss(e.id)}>
            <div className="dg-toast-icon">{e.type === 'badge' ? <Seal badge={e.badge} got size={40} /> : <Seal badge={{ id: 'rank', kind: 'Feat' }} got size={40} />}</div>
            <div><div className="dg-kicker">{e.type === 'badge' ? 'Achievement' : 'New rank'}</div><div className="dg-toast-title">{e.type === 'badge' ? e.badge.name : e.rank.name}</div><div className="dg-small dg-dim">{e.type === 'badge' ? `${e.badge.how} · +${e.badge.xp} XP` : e.rank.perk}</div></div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
