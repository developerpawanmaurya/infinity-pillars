import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Play, Volume2, VolumeX, Sparkles, Trash2, Award, Settings, Store, BookOpen, FlaskConical, Flame, ArrowRight, Lock, RotateCcw } from 'lucide-react';
import JsEditor from './JsEditor.jsx';
import { Typed, Patch, Stars, CountUp, Storefront } from './Bits.jsx';
import { inkOf } from './art.jsx';
import { Browser, ConsoleView } from './Workbench.jsx';
import { BADGES, RANKS, rankFor, levelOpen } from '../state/progress.js';
import { SHOPS, PLAYGROUND_PAGE } from '../data/shops.js';
import { runInFrame } from '../engine/runner.js';
import { sfx } from '../audio.js';

// ── Top bar ──
export function Hud({ progress, screen, onStreet, onBadges, onGuide, onPlayground, onSettings, totalStars, maxStars }) {
  const r = rankFor(progress.xp);
  const earned = Object.keys(progress.badges).length;
  return (
    <header className="bs-hud">
      <button className="bs-logo" onClick={onStreet} aria-label="Back to Byte Street">
        <span className="bs-logo-mark" aria-hidden="true">{'{ }'}</span>
        <span className="bs-logo-text">Byte <em>Street</em></span>
      </button>
      <div className="bs-hud-stats">
        <div className="bs-hud-rank" title={r.next ? `${(r.next.xp - progress.xp).toLocaleString()} XP to ${r.next.name}` : 'Top rank'}>
          <div className="bs-hud-rank-name">{r.rank.name}</div>
          <div className="bs-meter"><div style={{ width: `${r.pct * 100}%` }} /></div>
          <div className="bs-hud-xp">{progress.xp.toLocaleString()} XP</div>
        </div>
        <div className="bs-hud-pill" title={`Day streak (best ${progress.streak.best}). Each day in a row adds 5% XP, up to +50%.`}><Flame size={14} /> {progress.streak.days}</div>
        <div className="bs-hud-pill" title="Stars earned">★ {totalStars}<span className="bs-dim">/{maxStars}</span></div>
      </div>
      <nav className="bs-hud-nav">
        <button className={`bs-icon-btn${screen === 'street' ? ' is-active' : ''}`} onClick={onStreet} title="Byte Street" aria-label="Byte Street"><Store size={18} /></button>
        <button className={`bs-icon-btn${screen === 'guide' ? ' is-active' : ''}`} onClick={onGuide} title="Field guide (every lesson you've reached)" aria-label="Field guide"><BookOpen size={18} /></button>
        <button className={`bs-icon-btn${screen === 'playground' ? ' is-active' : ''}`} onClick={onPlayground} title="Playground (free JavaScript)" aria-label="Playground"><FlaskConical size={18} /></button>
        <button className="bs-icon-btn" onClick={onBadges} title="Achievements" aria-label="Achievements"><Award size={18} />{earned > 0 && <span className="bs-icon-count">{earned}</span>}</button>
        <button className="bs-icon-btn" onClick={onSettings} title="Settings" aria-label="Settings"><Settings size={18} /></button>
      </nav>
    </header>
  );
}

// ── Opening ──
const INTRO_LINES = [
  'Byte Street opens at 8 AM sharp. Ten little shops, ten little websites, one busy street.',
  'This morning the Glitch got in. Its bugs are crawling all over every shop\'s website: signs stuck on CLOSED, buttons that click into nothing, menus gone blank.',
  'The shop owners can\'t code. You can, or you\'re about to.',
  'Write real JavaScript on each shop\'s live page, then zap: every bug your code satisfies gets squashed. Clear all ten shops, from your first console.log to the patterns inside React, and Byte Street opens for business again.',
];

export function Intro({ progress, onStart }) {
  const [name, setName] = useState(progress.fixer || '');
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (step >= INTRO_LINES.length - 1) return undefined;
    const id = setTimeout(() => setStep((s) => s + 1), 2100 + INTRO_LINES[step].length * 16);
    return () => clearTimeout(id);
  }, [step]);
  return (
    <div className="bs-intro">
      <div className="bs-intro-street" aria-hidden="true">
        {SHOPS.slice(0, 5).map((s) => <Storefront key={s.id} shop={s} state="broken" small />)}
      </div>
      <div className="bs-intro-card">
        <div className="bs-kicker">Learn JavaScript by fixing the web</div>
        <h1 className="bs-title-xl">Byte <em>Street</em></h1>
        <div className="bs-intro-lines">
          {INTRO_LINES.slice(0, step + 1).map((l, i) => (
            <motion.p key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
              {i === step ? <Typed text={l} /> : l}
            </motion.p>
          ))}
        </div>
        {step < INTRO_LINES.length - 1 && <button className="bs-link-btn" onClick={() => setStep(INTRO_LINES.length - 1)}>Skip ›</button>}
        <div className="bs-intro-patch">
          <Patch size={56} mood="happy" />
          <p>I'm Patch, the street's repair drone. I'll hand you tools and hints. What should the shops call you?</p>
        </div>
        <form className="bs-intro-form" onSubmit={(e) => { e.preventDefault(); onStart(name.trim()); }}>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name (optional)" maxLength={24} aria-label="Your name" />
          <button className="bs-btn bs-btn--ship" type="submit">Start fixing <ArrowRight size={16} /></button>
        </form>
      </div>
    </div>
  );
}

// ── Field guide: every lesson reached so far ──
export function FieldGuide({ progress, onTry, onOpenLevel }) {
  return (
    <div className="bs-guide">
      <div className="bs-kicker">Field guide</div>
      <h1 className="bs-page-title">Every tool you've picked up</h1>
      <p className="bs-dim">One page per repair. Pages unlock as you reach them. Try any example in the Playground.</p>
      {SHOPS.map((s) => {
        const open = s.levels.filter((l) => levelOpen(progress, l));
        return (
          <section key={s.id} className="bs-guide-shop" style={{ '--sc': inkOf(s) }}>
            <h2>{s.emoji} {s.name} <span className="bs-dim">· {s.topic}</span></h2>
            {open.length === 0 ? <p className="bs-dim bs-small"><Lock size={13} /> Reach this shop to unlock its pages.</p> : (
              <div className="bs-guide-grid">
                {open.map((l) => (
                  <article key={l.id} className="bs-guide-card">
                    <h3>{l.lesson.title}</h3>
                    <p>{l.lesson.body}</p>
                    <pre className="bs-example">{l.lesson.example}</pre>
                    <div className="bs-guide-actions">
                      <button className="bs-btn bs-btn--small" onClick={() => onTry(l.lesson.example)}><Play size={13} /> Try it</button>
                      <button className="bs-btn bs-btn--ghost bs-btn--small" onClick={() => onOpenLevel(l.id)}>Repair {s.n}-{l.index + 1}: {l.title}</button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

// ── Playground: free JavaScript on a blank page ──
const PLAY_START = '// The Playground: anything goes.\n// The page on the right has <main id="app">. Try:\nconst app = document.querySelector("#app");\nconst p = document.createElement("p");\np.textContent = `Built at ${new Date().toLocaleTimeString()}`;\napp.appendChild(p);\n\nfetch("/api/shops")\n  .then((res) => res.json())\n  .then((shops) => console.log(shops.map((s) => s.name)));\n';

export function Playground({ api, sound, seed }) {
  const [code, setCode] = useState(() => seed || api.progress.drafts.__playground || PLAY_START);
  const [lines, setLines] = useState([]);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const frame = useRef(null);
  const editor = useRef(null);
  const run = useCallback(async () => {
    if (busy || !frame.current) return;
    setBusy(true);
    setLines([]);
    setError(null);
    if (sound) sfx.run();
    const src = editor.current?.getValue() ?? code;
    const r = await runInFrame(frame.current, src, { ...PLAYGROUND_PAGE, mode: 'run', settle: 400 }, { onLog: (l) => setLines((x) => (x.length < 500 ? [...x, l] : x)) });
    setBusy(false);
    setError(r.syntax || r.error);
    editor.current?.markLine((r.syntax || r.error)?.line);
    api.recordRun(r, { sandbox: true });
  }, [busy, code, sound, api]);
  // Run once on open so the page isn't empty.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { const id = setTimeout(run, 50); return () => clearTimeout(id); }, []);
  return (
    <div className="bs-play">
      <div className="bs-play-head">
        <div>
          <div className="bs-kicker">Playground</div>
          <h1 className="bs-page-title">Break things here</h1>
          <p className="bs-dim">No tests, no stars. A blank page, a console and a fake API at <code>/api/hello</code> and <code>/api/shops</code>.</p>
        </div>
      </div>
      <div className="bs-play-grid">
        <div className="bs-editor-card">
          <div className="bs-editor-bar">
            <span className="bs-file-tab">playground.js</span><span className="bs-grow" />
            <button className="bs-icon-btn" onClick={() => { setCode(PLAY_START); api.saveDraft('__playground', PLAY_START); }} title="Reset" aria-label="Reset"><RotateCcw size={16} /></button>
          </div>
          <JsEditor ref={editor} value={code} onChange={(v) => { setCode(v); api.saveDraft('__playground', v); }} onRun={run} onShip={run} sound={sound} label="Playground editor" />
          <div className="bs-actions"><span className="bs-kbd-hint">Ctrl+Enter runs</span><span className="bs-grow" /><button className="bs-btn bs-btn--ship" onClick={run} disabled={busy}><Play size={15} /> Run</button></div>
        </div>
        <div className="bs-play-side">
          <Browser domain="playground.byte" frameRef={frame} state="playground" busy={busy} onReload={run} tint="#0078bf" glitch={0} />
          <div className="bs-out"><div className="bs-out-head"><span>Console tape</span></div><ConsoleView lines={lines} error={error} /></div>
        </div>
      </div>
    </div>
  );
}

// ── After a successful ship ──
export function ReopenScene({ reward, level, shop, onNext, onStreet, onReplay, hasNext, sound }) {
  useEffect(() => {
    if (!sound) return undefined;
    const ts = Array.from({ length: reward.stars }, (_, i) => setTimeout(() => sfx.star(i), 900 + i * 300));
    const tb = reward.earned?.length ? setTimeout(() => sfx.badge(), 2000) : null;
    return () => { ts.forEach(clearTimeout); if (tb) clearTimeout(tb); };
  }, [reward, sound]);
  const big = !!level.big;
  const { rankAfter, rankBefore } = reward;
  const rankedUp = rankAfter.index > rankBefore.index;
  const last = big && shop.n === SHOPS.length;
  const confetti = useMemo(() => Array.from({ length: big ? 40 : 18 }, (_, i) => ({ i, x: Math.random() * 100, d: Math.random() * 0.8, c: [inkOf(shop), '#0078bf', '#ff48b0', '#ffe800'][i % 4], r: Math.random() * 360 })), [big, shop]);
  return (
    <motion.div className="bs-modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="bs-confetti" aria-hidden="true">{confetti.map((c) => <i key={c.i} style={{ left: `${c.x}%`, animationDelay: `${c.d}s`, background: c.c }} />)}</div>
      <motion.div
        className={`bs-reopen${big ? ' is-big' : ''}`}
        style={{ '--sc': inkOf(shop) }}
        initial={{ y: 30, scale: 0.96, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
        role="dialog"
        aria-label="Repair shipped"
      >
        <div className="bs-reopen-art">
          <Storefront shop={shop} state={big ? 'fixed' : 'broken'} solved={level.index + 1} />
        </div>
        <div className="bs-reopen-body">
          <div className="bs-kicker">{shop.name} · {big ? 'Grand Reopening' : `Repair ${shop.n}-${level.index + 1}`}</div>
          <h2 className="bs-reopen-title">{last ? 'Byte Street is back on the air' : big ? `${shop.name} is open!` : 'Bugs squashed!'}</h2>
          <p className="bs-reopen-sub">{level.title}</p>
          <div className="bs-reopen-stars"><Stars n={reward.stars} size={32} animate /></div>
          <div className="bs-reopen-xp">
            <span className="bs-xp-plus">+<CountUp to={reward.gain} delay={800} /> XP</span>
            {reward.gain < reward.xp && <span className="bs-dim"> (your best run already earned {reward.xp - reward.gain})</span>}
            {reward.hints > 0 && <span className="bs-dim"> · {reward.hints} hint{reward.hints > 1 ? 's' : ''}</span>}
            <span className="bs-dim"> · {reward.ships} {reward.ships > 1 ? 'tries' : 'try'}</span>
          </div>
          <div className="bs-reopen-rank">
            <div className="bs-rank-line"><span>{rankedUp ? `Promoted to ${rankAfter.rank.name}!` : rankAfter.rank.name}</span>{rankAfter.next && <span className="bs-dim">{rankAfter.next.name} at {rankAfter.next.xp.toLocaleString()} XP</span>}</div>
            <div className="bs-meter"><motion.div initial={{ width: `${rankBefore.pct * 100}%` }} animate={{ width: `${rankAfter.pct * 100}%` }} transition={{ delay: 1, duration: 1 }} /></div>
          </div>
          {reward.earned?.length > 0 && (
            <div className="bs-reopen-badges">
              {reward.earned.map((b, i) => (
                <motion.div key={b.id} className="bs-badge-chip" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 1.8 + i * 0.15, type: 'spring' }}>
                  <span>{b.icon}</span> {b.name} <span className="bs-dim">+{b.xp}</span>
                </motion.div>
              ))}
            </div>
          )}
          {last && <p className="bs-reopen-story">The tower hums. One by one, every sign on the street flickers back to OPEN. Patch does a little loop in the air. Ten websites, all yours, all working.</p>}
          {big && !last && <p className="bs-reopen-story">{shop.owner} flips the sign. Next door, the lights flicker on: a new shop needs you.</p>}
          {reward.stars < 3 && <p className="bs-dim bs-small">{reward.hints > 0 ? 'Squash it without hints for 3 stars.' : 'Zap within 2 tries for 3 stars.'}</p>}
          <div className="bs-reopen-actions">
            {hasNext && <button className="bs-btn bs-btn--ship" onClick={onNext} autoFocus>{big ? 'Next shop' : 'Next repair'} <ArrowRight size={16} /></button>}
            <button className="bs-btn" onClick={onStreet}><Store size={16} /> Byte Street</button>
            {reward.stars < 3 && <button className="bs-btn bs-btn--ghost" onClick={onReplay}><RotateCcw size={16} /> Try for 3★</button>}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ── Achievements ──
export function BadgesModal({ progress, onClose }) {
  const kinds = ['Reopening', 'Skill', 'Habit', 'Secret'];
  return (
    <Modal onClose={onClose} title="Achievements" wide>
      <p className="bs-dim bs-small">{Object.keys(progress.badges).length} of {BADGES.length} earned. Secret ones stay hidden until you find them.</p>
      {kinds.map((k) => (
        <div key={k}>
          <div className="bs-section-label">{k === 'Reopening' ? 'Reopenings' : k}</div>
          <div className="bs-badge-grid">
            {BADGES.filter((b) => b.kind === k).map((b) => {
              const got = !!progress.badges[b.id];
              const hidden = k === 'Secret' && !got;
              return (
                <div key={b.id} className={`bs-badge${got ? ' is-earned' : ''}`}>
                  <div className="bs-badge-icon">{hidden ? '?' : b.icon}</div>
                  <div className="bs-badge-name">{hidden ? '???' : b.name}</div>
                  <div className="bs-badge-how">{hidden ? 'Experiment.' : b.how}</div>
                  <div className="bs-badge-xp">+{b.xp} XP</div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
      <div className="bs-section-label">Ranks</div>
      <div className="bs-ranks">
        {RANKS.map((r, i) => (
          <div key={r.name} className={`bs-rank${progress.xp >= r.xp ? ' is-earned' : ''}`}>
            <span className="bs-rank-n">{i + 1}</span><span>{r.name}</span><span className="bs-dim">{r.xp.toLocaleString()} XP</span><span className="bs-dim bs-small">{r.perk}</span>
          </div>
        ))}
      </div>
    </Modal>
  );
}

export function SettingsModal({ progress, api, onClose }) {
  const [confirm, setConfirm] = useState(false);
  const s = progress.settings;
  return (
    <Modal onClose={onClose} title="Settings">
      <label className="bs-toggle"><input type="checkbox" checked={s.sound} onChange={(e) => api.setSetting('sound', e.target.checked)} />{s.sound ? <Volume2 size={16} /> : <VolumeX size={16} />} Sound effects</label>
      <label className="bs-toggle"><input type="checkbox" checked={s.motion} onChange={(e) => api.setSetting('motion', e.target.checked)} /><Sparkles size={16} /> Animations (bugs, typing, glitches)</label>
      <div className="bs-divider" />
      <div className="bs-small bs-dim">Progress is saved in this browser only.</div>
      <button className={`bs-btn bs-btn--small${confirm ? ' bs-btn--danger' : ' bs-btn--ghost'}`} onClick={() => { if (confirm) { api.resetAll(); onClose(); } else setConfirm(true); }}>
        <Trash2 size={14} /> {confirm ? 'Click again to erase all progress' : 'Reset all progress'}
      </button>
    </Modal>
  );
}

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <motion.div className="bs-modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div className={`bs-modal${wide ? ' bs-modal--wide' : ''}`} role="dialog" aria-label={title} initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} onClick={(e) => e.stopPropagation()}>
        <div className="bs-modal-head"><h2>{title}</h2><button className="bs-icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
        <div className="bs-modal-body">{children}</div>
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
    <div className="bs-toasts" aria-live="polite">
      <AnimatePresence>
        {events.slice(0, 3).map((e) => (
          <motion.div key={e.id} className="bs-toast" initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 60, opacity: 0 }} onClick={() => onDismiss(e.id)}>
            {e.type === 'badge' ? (
              <><div className="bs-toast-icon">{e.badge.icon}</div><div><div className="bs-kicker">Achievement</div><div className="bs-toast-title">{e.badge.name}</div><div className="bs-small bs-dim">{e.badge.how} · +{e.badge.xp} XP</div></div></>
            ) : (
              <><div className="bs-toast-icon"><Patch size={36} mood="happy" /></div><div><div className="bs-kicker">Promotion</div><div className="bs-toast-title">{e.rank.name}</div><div className="bs-small bs-dim">{e.rank.perk}</div></div></>
            )}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
