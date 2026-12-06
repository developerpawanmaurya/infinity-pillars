import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Volume2, VolumeX, Trash2, Award, Settings, Anchor, Flame, ShoppingCart, Map } from 'lucide-react';
import { BADGES, RANKS, rankFor, UPGRADES } from '../state/progress.js';
import { sfx } from '../audio.js';
import { Captain, Stars, CountUp } from './Bits.jsx';
import { PIERS } from '../data/levels.js';

export function Hud({ progress, onMap, onBadges, onSettings, onShop, totalStars, maxStars, screen }) {
  const r = rankFor(progress.xp);
  return (
    <header className="hb-hud">
      <button type="button" className="hb-logo" onClick={onMap} aria-label="Port map"><span className="hb-logo-mark"><Anchor size={18} /></span><span>Harbor <em>Command</em></span></button>
      <div className="hb-hud-stats">
        <div className="hb-hud-rank" title={r.next ? `${(r.next.xp - progress.xp).toLocaleString()} XP to ${r.next.name}` : 'Top rank'}>
          <div>{r.rank.name}</div>
          <div className="hb-meter"><div style={{ width: `${r.pct * 100}%` }} /></div>
          <small>{progress.xp.toLocaleString()} XP</small>
        </div>
        <div className="hb-pill hb-pill--gold" title="Credits: spend them on port upgrades">₵ {progress.credits.toLocaleString()}</div>
        <div className="hb-pill" title={`Day streak (best ${progress.streak.best}). Each day adds 5% XP, up to +50%.`}><Flame size={14} /> {progress.streak.days}</div>
        <div className="hb-pill" title="Stars">★ {totalStars}<span className="hb-dim">/{maxStars}</span></div>
      </div>
      <nav className="hb-hud-nav">
        <button type="button" className={`hb-icon${screen === 'map' ? ' is-active' : ''}`} onClick={onMap} title="Port map" aria-label="Port map"><Map size={18} /></button>
        <button type="button" className="hb-icon" onClick={onShop} title="Port upgrades" aria-label="Port upgrades"><ShoppingCart size={18} /></button>
        <button type="button" className="hb-icon" onClick={onBadges} title="Achievements" aria-label="Achievements"><Award size={18} />{Object.keys(progress.badges).length > 0 && <span className="hb-icon-count">{Object.keys(progress.badges).length}</span>}</button>
        <button type="button" className="hb-icon" onClick={onSettings} title="Settings" aria-label="Settings"><Settings size={18} /></button>
      </nav>
    </header>
  );
}

const INTRO = [
  'Port Meridian handles forty thousand crates a day, and every one of them is a container.',
  'Captain Ines Varga has run the quay for thirty years. Last night she retired to the lighthouse and left the harbour to a new deckhand. You.',
  'You will start by loading single crates onto the dock, then learn to build your own, wire them together, and finally command a whole fleet of ships.',
  'Every command you type is real Docker and Kubernetes syntax, running in a simulated port right here in your browser.',
];

export function Intro({ progress, onStart }) {
  const [name, setName] = useState(progress.captain || '');
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (step >= INTRO.length - 1) return undefined;
    const id = setTimeout(() => setStep((s) => s + 1), 2200 + INTRO[step].length * 16);
    return () => clearTimeout(id);
  }, [step]);
  const ready = step >= INTRO.length - 1;
  return (
    <div className="hb-intro">
      <motion.div className="hb-intro-card" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }}>
        <Captain size={84} />
        <div className="hb-kicker">Port Meridian · Dock 1</div>
        <h1>Harbor Command</h1>
        <div className="hb-intro-lines" onClick={() => setStep(INTRO.length - 1)}>
          {INTRO.slice(0, step + 1).map((l, i) => <motion.p key={l} initial={{ opacity: 0, y: 8 }} animate={{ opacity: i === step ? 1 : 0.55, y: 0 }}>{l}</motion.p>)}
        </div>
        {ready && (
          <motion.form className="hb-intro-form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} onSubmit={(e) => { e.preventDefault(); onStart(name.trim() || 'Deckhand'); }}>
            <label htmlFor="hb-name">What does the crew call you?</label>
            <input id="hb-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={24} placeholder="Deckhand" autoFocus />
            <button type="submit" className="hb-btn hb-btn--go">Take the helm</button>
          </motion.form>
        )}
        {!ready && <button type="button" className="hb-link" onClick={() => setStep(INTRO.length - 1)}>skip</button>}
      </motion.div>
    </div>
  );
}

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => { const k = (e) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  return (
    <motion.div className="hb-modal-bg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div className={`hb-modal${wide ? ' hb-modal--wide' : ''}`} role="dialog" aria-label={title} initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 24, opacity: 0 }} onClick={(e) => e.stopPropagation()}>
        <div className="hb-modal-head"><h2>{title}</h2><button type="button" className="hb-icon" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
        <div className="hb-modal-body">{children}</div>
      </motion.div>
    </motion.div>
  );
}

export function BadgesModal({ progress, onClose }) {
  const kinds = [...new Set(BADGES.map((b) => b.kind))];
  return (
    <Modal title={`Achievements · ${Object.keys(progress.badges).length}/${BADGES.length}`} onClose={onClose} wide>
      {kinds.map((k) => (
        <section key={k}>
          <div className="hb-sub">{k}</div>
          <div className="hb-badges">
            {BADGES.filter((b) => b.kind === k).map((b) => {
              const got = !!progress.badges[b.id];
              const secret = b.kind === 'Secret' && !got;
              return (
                <div key={b.id} className={`hb-badge${got ? ' is-got' : ''}`}>
                  <span className="hb-badge-ico">{secret ? '❓' : b.icon}</span>
                  <div><b>{secret ? '???' : b.name}</b><small>{secret ? 'A secret. Experiment.' : b.how}</small></div>
                  <em>+{b.xp}</em>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </Modal>
  );
}

export function ShopModal({ progress, api, sound, onClose }) {
  return (
    <Modal title={`Port upgrades · ₵ ${progress.credits.toLocaleString()}`} onClose={onClose} wide>
      <p className="hb-dim">Credits come from delivered contracts. Upgrades light up the port map.</p>
      <div className="hb-shop">
        {UPGRADES.map((u) => {
          const owned = !!progress.upgrades[u.id];
          const can = progress.credits >= u.cost;
          return (
            <div key={u.id} className={`hb-upg${owned ? ' is-owned' : ''}`}>
              <span className="hb-upg-ico">{u.icon}</span>
              <div><b>{u.name}</b><small>{u.blurb}</small></div>
              {owned ? <em>Built ✓</em> : <button type="button" className="hb-btn hb-btn--sm" disabled={!can} onClick={() => { if (api.buy(u.id) && sound) sfx.coins(); }}>₵ {u.cost}</button>}
            </div>
          );
        })}
      </div>
    </Modal>
  );
}

export function SettingsModal({ progress, api, onClose }) {
  const [sure, setSure] = useState(false);
  return (
    <Modal title="Settings" onClose={onClose}>
      <label className="hb-set"><span>{progress.settings.sound ? <Volume2 size={16} /> : <VolumeX size={16} />} Sound effects</span><input type="checkbox" checked={progress.settings.sound} onChange={(e) => api.setSetting('sound', e.target.checked)} /></label>
      <label className="hb-set"><span>Animations and ambient motion</span><input type="checkbox" checked={progress.settings.motion} onChange={(e) => api.setSetting('motion', e.target.checked)} /></label>
      <div className="hb-set"><span>Name on your hard hat</span><input className="hb-input" value={progress.captain} maxLength={24} onChange={(e) => api.setCaptain(e.target.value)} /></div>
      <div className="hb-danger">
        {!sure ? <button type="button" className="hb-btn hb-btn--ghost" onClick={() => setSure(true)}><Trash2 size={14} /> Erase all progress</button> : (
          <><span>This cannot be undone.</span><button type="button" className="hb-btn hb-btn--danger" onClick={() => { api.resetAll(); onClose(); }}>Yes, erase everything</button><button type="button" className="hb-link" onClick={() => setSure(false)}>cancel</button></>
        )}
      </div>
    </Modal>
  );
}

export function DeliveredScene({ reward, level, pier, hasNext, onNext, onMap, onReplay, sound, motionOn }) {
  useEffect(() => {
    if (!sound) return undefined;
    sfx.horn();
    const ts = [0, 1, 2].filter((i) => i < reward.stars).map((i) => setTimeout(() => sfx.star(i), 600 + i * 250));
    const c = setTimeout(sfx.coins, 1300);
    return () => { ts.forEach(clearTimeout); clearTimeout(c); };
  }, [reward, sound]);
  const rankUp = reward.rankAfter.index > reward.rankBefore.index;
  return (
    <motion.div className="hb-modal-bg hb-deliv-bg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="hb-deliv" initial={{ scale: 0.9, y: 30, opacity: 0 }} animate={{ scale: 1, y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 20 }} style={{ '--pc': pier.color }}>
        <svg className="hb-deliv-ship" viewBox="0 0 320 120" aria-hidden="true">
          <motion.g initial={{ x: motionOn ? -340 : 0 }} animate={{ x: 0 }} transition={{ duration: 1.6, ease: 'easeOut' }}>
            {['#F2B134', '#E5534B', '#3FB950', '#5EC8F2', '#B48EAD', '#E58E26', '#22B5A3', '#8E7CC3'].map((c, i) => <rect key={c} x={50 + (i % 4) * 44} y={44 - Math.floor(i / 4) * 22} width="40" height="19" rx="2" fill={c} />)}
            <path d="M20 66 h280 l-24 34 h-232 z" fill="#14324A" stroke="#5EC8F2" />
            <rect x="256" y="30" width="30" height="36" fill="#E6EEF5" /><rect x="262" y="36" width="18" height="8" fill="#1D63ED" />
          </motion.g>
          <path d="M0 108 q40 -10 80 0 t80 0 t80 0 t80 0 v12 h-320 z" fill="#0B2236" opacity="0.8" />
        </svg>
        <div className="hb-kicker">Contract delivered</div>
        <h2>{level.title}</h2>
        <Stars n={reward.stars} size={34} animate />
        <div className="hb-reward">
          <div><small>XP</small><b>+<CountUp to={reward.gain} delay={500} /></b></div>
          <div><small>Credits</small><b>+₵ <CountUp to={reward.payGain} delay={700} /></b></div>
          {reward.bonus && <div><small>Bonus seal</small><b>🏅</b></div>}
        </div>
        {reward.revealed && <p className="hb-dim">You peeked at the captain's solution, so the pay is cut. Replay it for full marks.</p>}
        {!reward.revealed && reward.stars < 3 && <p className="hb-dim">{reward.hints ? 'Solve it without hints' : ''}{reward.hints && !reward.bonus ? ' and ' : ''}{!reward.bonus ? 'earn the bonus seal' : ''} for 3 stars.</p>}
        {rankUp && <div className="hb-rankup">Promoted: {reward.rankAfter.rank.name}. {reward.rankAfter.rank.perk}.</div>}
        {reward.earned.length > 0 && <div className="hb-earned">{reward.earned.map((b) => <span key={b.id}>{b.icon} {b.name}</span>)}</div>}
        <div className="hb-deliv-actions">
          {hasNext ? <button type="button" className="hb-btn hb-btn--go" onClick={onNext}>Next contract</button> : <button type="button" className="hb-btn hb-btn--go" onClick={onMap}>Back to the port map</button>}
          <button type="button" className="hb-btn hb-btn--ghost" onClick={onMap}>Port map</button>
          <button type="button" className="hb-btn hb-btn--ghost" onClick={onReplay}>Replay</button>
        </div>
      </motion.div>
    </motion.div>
  );
}

export function Toasts({ events, onDismiss, sound }) {
  useEffect(() => {
    if (!events.length) return undefined;
    if (sound) sfx.badge();
    const ts = events.map((e) => setTimeout(() => onDismiss(e.id), 5200));
    return () => ts.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events.length]);
  return (
    <div className="hb-toasts" aria-live="polite">
      <AnimatePresence>
        {events.slice(0, 3).map((e) => (
          <motion.div key={e.id} className="hb-toast" initial={{ x: 80, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 80, opacity: 0 }} onClick={() => onDismiss(e.id)}>
            {e.type === 'badge' ? (<><span>{e.badge.icon}</span><div><small>Achievement</small><b>{e.badge.name}</b><i>{e.badge.how} · +{e.badge.xp} XP</i></div></>) : (<><span>⚓</span><div><small>Promotion</small><b>{e.rank.name}</b><i>{e.rank.perk}</i></div></>)}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

export { RANKS, PIERS };
