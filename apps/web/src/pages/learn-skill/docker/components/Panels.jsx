import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Volume2, VolumeX, Trash2, Award, Settings, Flame, ShoppingCart, Map } from 'lucide-react';
import { BADGES, RANKS, rankFor, UPGRADES } from '../state/progress.js';
import { sfx } from '../audio.js';
import { Captain, Stars, CountUp, Box, INK, PAPER, C } from './Bits.jsx';
import { PIERS } from '../data/levels.js';

export function Hud({ progress, onMap, onBadges, onSettings, onShop, totalStars, maxStars, screen }) {
  const r = rankFor(progress.xp);
  return (
    <header className="hb-hud">
      <button type="button" className="hb-logo" onClick={onMap} aria-label="Port map">
        <svg className="hb-logo-mark" viewBox="0 0 64 34" aria-hidden="true"><rect x="2" y="4" width="60" height="28" fill={C.red} stroke={INK} strokeWidth="3" />{[14, 24, 34, 44].map((x) => <line key={x} x1={x} y1="8" x2={x} y2="28" stroke={INK} strokeOpacity=".35" strokeWidth="2" />)}<line x1="54" y1="8" x2="54" y2="28" stroke={INK} strokeWidth="2.4" /><text x="8" y="24" className="hb-logo-hc">HC</text></svg>
        <span className="hb-logo-text">Harbor<em>Command</em></span>
      </button>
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

function Poster() {
  return (
    <svg className="hb-poster" viewBox="0 0 400 520" aria-hidden="true">
      <defs><linearGradient id="hbp-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F7EBD3" /><stop offset="1" stopColor={C.dusk} /></linearGradient></defs>
      <rect width="400" height="520" fill="url(#hbp-sky)" />
      <circle cx="290" cy="150" r="78" fill="#F4B26A" />
      {[0, 1, 2, 3, 4].map((i) => <rect key={i} x="212" y={110 + i * 18} width="156" height="6" fill="#F7EBD3" opacity={0.35 + i * 0.1} />)}
      <path d="M0 300 l50 -14 l40 8 l60 -24 l50 18 l70 -10 l50 8 l80 -16 V330 H0z" fill="#D8B48A" />
      <rect y="320" width="400" height="200" fill={C.sea} />
      <g className="hb-swell" stroke={C.foam} strokeOpacity=".5" strokeWidth="2.5" fill="none">{[0, 1, 2, 3].map((r) => <path key={r} d={Array.from({ length: 6 }, (_, i) => `M${i * 80 + (r % 2) * 40} ${350 + r * 40} q12 -6 24 0`).join(' ')} />)}</g>
      {/* crane */}
      <g stroke={INK} strokeWidth="3" strokeLinejoin="round">
        <path d="M40 400 L60 60 H74 L66 400z" fill={C.red} />
        <rect x="20" y="52" width="260" height="18" fill={C.red} />
        <path d={Array.from({ length: 13 }, (_, i) => `M${22 + i * 20} 68 l10 -14 l10 14`).join(' ')} fill="none" strokeWidth="1.6" />
        <rect x="76" y="20" width="58" height="34" fill={C.mustard} />
        <line x1="200" y1="70" x2="200" y2="190" strokeWidth="2.4" />
        <rect x="170" y="190" width="60" height="7" fill={INK} />
      </g>
      <g className="hb-swing"><Box x={150} y={200} w={100} h={46} color={C.blue} label="NGINX" /></g>
      {/* ship */}
      <g className="hb-bob">
        <path d="M100 360 H390 L366 410 H128z" fill={C.blue} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
        <path d="M110 384 H382 L366 410 H128z" fill={C.red} />
        <Box x={130} y={322} w={62} h={38} color={C.mustard} />
        <Box x={194} y={322} w={62} h={38} color={C.green} />
        <Box x={258} y={322} w={62} h={38} color={C.lilac} />
        <Box x={162} y={284} w={62} h={38} color={C.rust} />
        <rect x="330" y="300" width="40" height="60" fill={PAPER} stroke={INK} strokeWidth="3" />
        <rect x="346" y="270" width="16" height="30" fill={C.red} stroke={INK} strokeWidth="3" />
        <text x="148" y="402" className="hb-poster-hull">MERIDIAN STAR</text>
      </g>
      <rect x="0" y="440" width="400" height="80" fill={INK} />
      <text x="200" y="478" textAnchor="middle" className="hb-poster-title">HARBOR COMMAND</text>
      <text x="200" y="503" textAnchor="middle" className="hb-poster-sub">DOCKER · KUBERNETES · 40 CONTRACTS</text>
    </svg>
  );
}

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
      <motion.div className="hb-intro-poster" initial={{ opacity: 0, rotate: -4, y: 30 }} animate={{ opacity: 1, rotate: -2, y: 0 }} transition={{ duration: 0.8 }}><Poster /></motion.div>
      <motion.div className="hb-intro-card" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.2 }}>
        <div className="hb-intro-head"><Captain size={64} /><div><div className="hb-kicker">A letter from the harbour master</div><h1>Welcome aboard.</h1></div></div>
        <div className="hb-intro-lines" onClick={() => setStep(INTRO.length - 1)}>
          {INTRO.slice(0, step + 1).map((l, i) => <motion.p key={l} initial={{ opacity: 0, y: 8 }} animate={{ opacity: i === step ? 1 : 0.7, y: 0 }}>{l}</motion.p>)}
        </div>
        {ready && (
          <motion.form className="hb-intro-form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} onSubmit={(e) => { e.preventDefault(); onStart(name.trim() || 'Deckhand'); }}>
            <label htmlFor="hb-name">Sign the crew register</label>
            <div className="hb-intro-sign">
              <input id="hb-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={24} placeholder="Your name" autoFocus />
              <button type="submit" className="hb-btn hb-btn--go">Take the helm</button>
            </div>
          </motion.form>
        )}
        {!ready && <button type="button" className="hb-link" onClick={() => setStep(INTRO.length - 1)}>skip the letter</button>}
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
        <svg className="hb-deliv-ship" viewBox="0 0 480 150" aria-hidden="true">
          <rect width="480" height="150" fill={C.dusk} />
          <circle cx="380" cy="60" r="36" fill="#F4B26A" />
          <rect y="104" width="480" height="46" fill={C.sea} />
          <motion.g initial={{ x: motionOn ? -60 : 120 }} animate={{ x: motionOn ? [-60, 120, 120] : 120 }} transition={{ duration: 2.2, times: [0, 0.7, 1], ease: 'easeOut' }}>
            <g className="hb-bob">
              {[C.mustard, C.red, C.green, C.blue, C.lilac, C.rust].map((c, i) => <rect key={c} x={36 + (i % 3) * 52} y={64 - Math.floor(i / 3) * 24} width="50" height="22" fill={c} stroke={INK} strokeWidth="2.5" />)}
              <path d="M10 86 H250 L230 118 H32z" fill={C.blue} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
              <path d="M20 104 H242 L230 118 H32z" fill={C.red} />
              <rect x="200" y="46" width="34" height="40" fill={PAPER} stroke={INK} strokeWidth="2.5" />
              <rect x="210" y="24" width="14" height="22" fill={C.red} stroke={INK} strokeWidth="2.5" />
            </g>
          </motion.g>
          <path d="M0 120 q30 -8 60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0" stroke={C.foam} strokeWidth="2.5" fill="none" opacity=".6" />
        </svg>
        <motion.div className="hb-deliv-stamp" initial={motionOn ? { scale: 2.6, opacity: 0, rotate: -24 } : false} animate={{ scale: 1, opacity: 1, rotate: -12 }} transition={{ delay: 0.9, type: 'spring', stiffness: 400, damping: 18 }}>Delivered</motion.div>
        <div className="hb-kicker">Bill of lading · {level.id} · {pier.name}</div>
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
