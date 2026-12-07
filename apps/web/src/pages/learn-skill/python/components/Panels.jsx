import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Play, RotateCcw, Volume2, VolumeX, Sparkles, Trash2, Award, Settings, Castle, BookOpen, FlaskConical, Flame, ArrowRight, Lock } from 'lucide-react';
import PyEditor from './PyEditor.jsx';
import { Typed, Quill, Stars, CountUp, Flask, WaxSeal, Fleuron } from './Bits.jsx';
import { Output, usePythonStatus } from './Workbench.jsx';
import { BADGES, RANKS, rankFor, trialOpen } from '../state/progress.js';
import { FLOORS } from '../data/floors.js';
import { python } from '../engine/client.js';
import { sfx } from '../audio.js';

// ── Top bar ──
export function Hud({ progress, screen, onTower, onBadges, onGrimoire, onCauldron, onSettings, totalStars, maxStars }) {
  const r = rankFor(progress.xp);
  const earned = Object.keys(progress.badges).length;
  return (
    <header className="at-hud">
      <button className="at-logo" onClick={onTower} aria-label="Back to the tower">
        <span className="at-logo-mark"><WaxSeal size={40}><span>A</span></WaxSeal></span>
        <span className="at-logo-text">The Alchemist's <em>Tower</em></span>
      </button>
      <div className="at-hud-stats">
        <div className="at-hud-rank" title={r.next ? `${(r.next.xp - progress.xp).toLocaleString()} XP to ${r.next.name}` : 'Top rank'}>
          <div className="at-hud-rank-name">{r.rank.name}</div>
          <div className="at-meter at-meter--xp"><div style={{ width: `${r.pct * 100}%` }} /></div>
          <div className="at-hud-xp">{progress.xp.toLocaleString()} XP</div>
        </div>
        <div className="at-hud-pill" title={`Day streak (best ${progress.streak.best}). Each day in a row adds 5% XP, up to +50%.`}>
          <Flame size={14} /> {progress.streak.days}
        </div>
        <div className="at-hud-pill" title="Stars earned">★ {totalStars}<span className="at-dim">/{maxStars}</span></div>
      </div>
      <nav className="at-hud-nav">
        <button className={`at-icon-btn${screen === 'tower' ? ' is-active' : ''}`} onClick={onTower} title="The tower" aria-label="The tower"><Castle size={18} /></button>
        <button className={`at-icon-btn${screen === 'grimoire' ? ' is-active' : ''}`} onClick={onGrimoire} title="Grimoire (every lesson you've reached)" aria-label="Grimoire"><BookOpen size={18} /></button>
        <button className={`at-icon-btn${screen === 'cauldron' ? ' is-active' : ''}`} onClick={onCauldron} title="Scratch cauldron (free Python)" aria-label="Scratch cauldron"><FlaskConical size={18} /></button>
        <button className="at-icon-btn" onClick={onBadges} title="Achievements" aria-label="Achievements"><Award size={18} />{earned > 0 && <span className="at-icon-count">{earned}</span>}</button>
        <button className="at-icon-btn" onClick={onSettings} title="Settings" aria-label="Settings"><Settings size={18} /></button>
      </nav>
    </header>
  );
}

// ── Opening ──
const INTRO_LINES = [
  'The tower has eleven floors, and tonight every one of them is dark.',
  'The Archmage Seraphine Vell climbed to the Observatory three nights ago and did not come down. Then the Hush came: a grey quiet that snuffs out every flame it touches.',
  'She left behind her owl, Quill, her grimoire, and one apprentice. You.',
  'The tower runs on Python. Every spell you cast is real code, and each floor you relight teaches you more of it, from your first print() to async magic among the stars.',
];

export function Intro({ progress, onStart }) {
  const [name, setName] = useState(progress.apprentice || '');
  const [step, setStep] = useState(0);
  const status = usePythonStatus();
  useEffect(() => { python.boot(); }, []);
  useEffect(() => {
    if (step >= INTRO_LINES.length - 1) return undefined;
    const id = setTimeout(() => setStep((s) => s + 1), 2300 + INTRO_LINES[step].length * 18);
    return () => clearTimeout(id);
  }, [step]);
  return (
    <div className="at-intro">
      <motion.div className="at-intro-inner" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9 }}>
        <div className="at-kicker">Being a true account, in eleven floors, of how Python was learned</div>
        <h1 className="at-title">The Alchemist's<br /><span>Tower</span></h1>
        <Fleuron className="at-intro-fleuron" />
        <div className="at-intro-lines" onClick={() => setStep(INTRO_LINES.length - 1)}>
          {INTRO_LINES.slice(0, step + 1).map((l, i) => (
            <p key={i}><Typed text={l} instant={i < step} /></p>
          ))}
        </div>
        <form
          className="at-signin"
          onSubmit={(e) => { e.preventDefault(); onStart(name.trim() || 'Apprentice'); }}
        >
          <Quill size={56} mood="happy" />
          <label className="at-sign">
            <span>Signed, the apprentice:</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="your name" maxLength={24} aria-label="Your name" />
          </label>
          <button className="at-btn at-btn--serve" type="submit">Open the notebook <ArrowRight size={16} /></button>
        </form>
        <div className="at-dim at-small at-boot-note">
          {status === 'ready' ? 'Python 3.14 is awake and waiting.' : status === 'error' ? 'Python could not load. Check your connection and reload.' : 'Waking Python in your browser (about 12 MB the first time, then it is cached)…'}
        </div>
      </motion.div>
    </div>
  );
}

// ── Grimoire: every lesson reached so far, as a book ──
export function Grimoire({ progress, onTry, onOpenTrial }) {
  const [floor, setFloor] = useState(() => {
    const f = [...FLOORS].reverse().find((x) => x.trials.some((t) => trialOpen(progress, t)));
    return f ? f.id : 'f1';
  });
  const f = FLOORS.find((x) => x.id === floor);
  return (
    <div className="at-grimoire">
      <div className="at-grimoire-head">
        <div>
          <div className="at-kicker">The Archmage's grimoire</div>
          <h1 className="at-page-title">Every spell you've learned</h1>
          <p className="at-dim">Pages appear as you reach them. Use it as a Python cheat sheet: run any example in the scratch cauldron.</p>
        </div>
      </div>
      <div className="at-grimoire-tabs">
        {FLOORS.map((x) => {
          const open = x.trials.some((t) => trialOpen(progress, t));
          return (
            <button key={x.id} disabled={!open} className={x.id === floor ? 'is-on' : ''} style={{ '--fc': x.color }} onClick={() => { setFloor(x.id); sfx.page(); }}>
              {open ? x.name.replace(/^The /, '') : <Lock size={12} />}
            </button>
          );
        })}
      </div>
      <div className="at-grimoire-book" style={{ '--fc': f.color }}>
        {f.trials.map((t) => {
          const open = trialOpen(progress, t);
          return (
            <article key={t.id} className={`at-gpage${open ? '' : ' is-locked'}`}>
              <div className="at-kicker">{t.title}</div>
              <h3>{open ? t.lesson.title : 'Sealed page'}</h3>
              {open ? (
                <>
                  <p>{t.lesson.body}</p>
                  <pre className="at-example">{t.lesson.example}</pre>
                  <div className="at-gpage-actions">
                    <button className="at-btn at-btn--ghost at-btn--small" onClick={() => onTry(t.lesson.example)}><FlaskConical size={14} /> Try in the cauldron</button>
                    <button className="at-btn at-btn--ghost at-btn--small" onClick={() => onOpenTrial(t.id)}>Go to the trial <ArrowRight size={14} /></button>
                  </div>
                </>
              ) : <p className="at-dim">Reach this trial to unseal the page.</p>}
            </article>
          );
        })}
      </div>
    </div>
  );
}

// ── Scratch cauldron: free Python ──
const SCRATCH_KEY = 'ip-alchemist-tower-scratch';
const SCRATCH_START = '# The scratch cauldron: any Python you like.\n# Nothing here is graded. Ctrl+Enter runs it.\n\nherbs = ["sage", "rue", "mint"]\nfor i, h in enumerate(herbs, start=1):\n    print(i, h.title())\n';

export function ScratchCauldron({ api, sound, seed }) {
  const [code, setCode] = useState(() => {
    if (seed) return seed;
    try { return localStorage.getItem(SCRATCH_KEY) || SCRATCH_START; } catch { return SCRATCH_START; }
  });
  const [result, setResult] = useState(null);
  const [running, setRunning] = useState(false);
  const editor = useRef(null);
  const status = usePythonStatus();
  useEffect(() => { python.boot(); }, []);
  useEffect(() => { if (seed) setCode(seed); }, [seed]);
  const save = (v) => { setCode(v); try { localStorage.setItem(SCRATCH_KEY, v); } catch { /* ignore */ } };
  const run = async () => {
    if (running) return;
    setRunning(true);
    if (sound) sfx.run();
    const src = editor.current?.getValue() ?? code;
    const r = await python.run(src, { mode: 'run' });
    setRunning(false);
    setResult(r);
    api.recordRun(r, { sandbox: true });
    editor.current?.markLine(r.error?.line);
  };
  return (
    <div className="at-scratch">
      <div>
        <div className="at-kicker">Free practice</div>
        <h1 className="at-page-title">The scratch cauldron</h1>
        <p className="at-dim">Real Python 3.14 with the standard library, right in your browser. Try things, break things. Try <code>import this</code>.</p>
      </div>
      <div className="at-page">
        <div className="at-page-bar">
          <span className="at-file-tab">scratch.py</span>
          <span className={`at-py-status is-${status}`}>{status === 'ready' ? 'Python 3.14' : status === 'error' ? 'Python failed to load' : 'Waking Python…'}</span>
          <span className="at-grow" />
          <button className="at-icon-btn" onClick={() => save(SCRATCH_START)} title="Clear" aria-label="Clear"><RotateCcw size={16} /></button>
        </div>
        <PyEditor ref={editor} value={code} onChange={save} onRun={run} onCast={run} sound={sound} label="Scratch Python editor" />
        <div className="at-actions">
          <span className="at-kbd-hint">Ctrl+Enter runs</span>
          <span className="at-grow" />
          <button className="at-btn at-btn--serve" onClick={run} disabled={running}><Play size={15} /> Run</button>
        </div>
      </div>
      <div>
        <div className="at-label-row"><span className="at-label">The ledger</span><span className="at-dim at-small">what it printed</span></div>
        <Output result={result} running={running} src={code} placeholder="Run something to see it here." />
      </div>
    </div>
  );
}

// ── After a successful cast ──
export function BrewedScene({ reward, trial, floor, onNext, onTower, onReplay, hasNext, sound }) {
  useEffect(() => {
    if (!sound) return undefined;
    const ts = Array.from({ length: reward.stars }, (_, i) => setTimeout(() => sfx.star(i), 900 + i * 300));
    const tb = reward.earned?.length ? setTimeout(() => sfx.badge(), 2000) : null;
    return () => { ts.forEach(clearTimeout); if (tb) clearTimeout(tb); };
  }, [reward, sound]);
  const big = !!trial.big;
  const { rankAfter, rankBefore } = reward;
  const rankedUp = rankAfter.index > rankBefore.index;
  const lastFloor = big && floor.n === FLOORS.length;
  return (
    <motion.div className="at-modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div
        className={`at-brewed${big ? ' is-big' : ''}`}
        style={{ '--fc': floor.color }}
        initial={{ y: 30, scale: 0.96, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
        role="dialog"
        aria-label="Spell cast"
      >
        <div className="at-brewed-art">
          <div className="at-brewed-rays" />
          <Flask color={floor.color} fill={big ? 0.9 : 0.7} size={150} label={trial.title.length > 16 ? `${trial.title.slice(0, 15)}…` : trial.title} />
          {reward.gilded && (
            <motion.div className="at-gild-seal" initial={{ scale: 3, opacity: 0, rotate: -30 }} animate={{ scale: 1, opacity: 1, rotate: -12 }} transition={{ delay: 1.6, type: 'spring', stiffness: 300, damping: 14 }}>
              <WaxSeal size={70} color="#B8862B"><span>Gilt</span></WaxSeal>
            </motion.div>
          )}
        </div>
        <div className="at-brewed-body">
          <div className="at-kicker">{floor.name} · {big ? 'Grand Work' : `Trial ${floor.n}-${trial.index + 1}`}</div>
          <h2 className="at-brewed-title">{lastFloor ? 'The tower is whole' : big ? 'The brazier is lit!' : 'Every customer paid'}</h2>
          <p className="at-brewed-sub">{trial.title}</p>
          <div className="at-brewed-stars"><Stars n={reward.stars} size={32} animate /></div>
          <div className="at-brewed-xp">
            <span className="at-xp-plus">+<CountUp to={reward.gain} delay={800} /> XP</span>
            {reward.gain < reward.xp && <span className="at-dim"> (your best run already earned {reward.xp - reward.gain})</span>}
            {reward.hints > 0 && !reward.revealed && <span className="at-dim"> · {reward.hints} hint{reward.hints > 1 ? 's' : ''}</span>}
            <span className="at-dim"> · {reward.casts} serving{reward.casts > 1 ? 's' : ''}</span>
          </div>
          {reward.reagents != null && !reward.revealed && (
            <div className={`at-brewed-reagents${reward.gilded ? ' is-gold' : ''}`}>
              {reward.gilded
                ? `Gilded: ${reward.reagents} reagents against the Archmage's ${reward.par}.${reward.reagents < reward.par ? ' You out-brewed her.' : ''}`
                : `${reward.reagents} reagents. The Archmage used ${reward.par}: trim your spell and serve again to gild this page.`}
            </div>
          )}
          <div className="at-brewed-rank">
            <div className="at-rank-line">
              <span>{rankedUp ? `You rose to ${rankAfter.rank.name}!` : rankAfter.rank.name}</span>
              {rankAfter.next && <span className="at-dim">{rankAfter.next.name} at {rankAfter.next.xp.toLocaleString()} XP</span>}
            </div>
            <div className="at-meter at-meter--xp"><motion.div initial={{ width: `${rankBefore.pct * 100}%` }} animate={{ width: `${rankAfter.pct * 100}%` }} transition={{ delay: 1, duration: 1 }} /></div>
          </div>
          {reward.earned?.length > 0 && (
            <div className="at-brewed-badges">
              {reward.earned.map((b, i) => (
                <motion.div key={b.id} className="at-badge-chip" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 1.8 + i * 0.15, type: 'spring' }}>
                  <span>{b.icon}</span> {b.name} <span className="at-dim">+{b.xp}</span>
                </motion.div>
              ))}
            </div>
          )}
          {lastFloor && <p className="at-brewed-story">Every brazier burns. High above, the Observatory lens turns by itself, and a familiar voice drifts down the stair: "Well cast, apprentice. Put the kettle on."</p>}
          {big && !lastFloor && <p className="at-brewed-story">The Hush pulls back from the next floor. Somewhere above, a door unlocks.</p>}
          {reward.stars < 3 && (
            <p className="at-dim at-small">
              {reward.revealed ? 'Brew it on your own for full credit.' : reward.hints > 0 ? 'Serve it without Quill\'s notes for 3 stars.' : 'Serve it right within 2 tries for 3 stars.'}
            </p>
          )}
          <div className="at-brewed-actions">
            {hasNext && <button className="at-btn at-btn--serve" onClick={onNext} autoFocus>{big ? 'Climb to the next floor' : 'Next trial'} <ArrowRight size={16} /></button>}
            <button className="at-btn" onClick={onTower}><Castle size={16} /> The tower</button>
            {(reward.stars < 3 || !reward.gilded) && <button className="at-btn at-btn--ghost" onClick={onReplay}><RotateCcw size={16} /> {reward.stars < 3 ? 'Try for 3★' : 'Try to gild it'}</button>}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ── Achievements ──
export function BadgesModal({ progress, onClose }) {
  const kinds = ['Brazier', 'Skill', 'Habit', 'Secret'];
  return (
    <Modal onClose={onClose} title="Achievements" wide>
      <p className="at-dim at-small">{Object.keys(progress.badges).length} of {BADGES.length} earned. Secret ones stay hidden until you find them.</p>
      {kinds.map((k) => (
        <div key={k}>
          <div className="at-section-label">{k === 'Brazier' ? 'Braziers' : k}</div>
          <div className="at-badge-grid">
            {BADGES.filter((b) => b.kind === k).map((b) => {
              const got = !!progress.badges[b.id];
              const hidden = k === 'Secret' && !got;
              return (
                <div key={b.id} className={`at-badge${got ? ' is-earned' : ''}`}>
                  <div className="at-badge-icon"><WaxSeal size={58} pressed={got} color={k === 'Brazier' ? '#A3261C' : k === 'Skill' ? '#2E4F8F' : k === 'Habit' ? '#6B8E3A' : '#7B3F6E'}><span className="at-badge-emoji">{hidden ? '?' : b.icon}</span></WaxSeal></div>
                  <div className="at-badge-name">{hidden ? '???' : b.name}</div>
                  <div className="at-badge-how">{hidden ? 'Experiment.' : b.how}</div>
                  <div className="at-badge-xp">+{b.xp} XP</div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
      <div className="at-section-label">Ranks</div>
      <div className="at-ranks">
        {RANKS.map((r, i) => (
          <div key={r.name} className={`at-rank${progress.xp >= r.xp ? ' is-earned' : ''}`}>
            <span className="at-rank-n">{i + 1}</span>
            <span>{r.name}</span>
            <span className="at-dim">{r.xp.toLocaleString()} XP</span>
            <span className="at-dim at-small">{r.perk}</span>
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
      <label className="at-toggle">
        <input type="checkbox" checked={s.sound} onChange={(e) => api.setSetting('sound', e.target.checked)} />
        {s.sound ? <Volume2 size={16} /> : <VolumeX size={16} />} Sound effects
      </label>
      <label className="at-toggle">
        <input type="checkbox" checked={s.motion} onChange={(e) => api.setSetting('motion', e.target.checked)} />
        <Sparkles size={16} /> Animations (drifting dust, handwriting, step-by-step replays)
      </label>
      <div className="at-divider" />
      <div className="at-small at-dim">Progress is saved in this browser only.</div>
      <button className={`at-btn at-btn--small${confirm ? ' at-btn--danger' : ' at-btn--ghost'}`} onClick={() => { if (confirm) { api.resetAll(); onClose(); } else setConfirm(true); }}>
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
    <motion.div className="at-modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div
        className={`at-modal${wide ? ' at-modal--wide' : ''}`}
        role="dialog"
        aria-label={title}
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 20, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="at-modal-head">
          <h2>{title}</h2>
          <button className="at-icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <div className="at-modal-body">{children}</div>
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
    <div className="at-toasts" aria-live="polite">
      <AnimatePresence>
        {events.slice(0, 3).map((e) => (
          <motion.div key={e.id} className="at-toast" initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 60, opacity: 0 }} onClick={() => onDismiss(e.id)}>
            {e.type === 'badge' ? (
              <>
                <div className="at-toast-icon">{e.badge.icon}</div>
                <div><div className="at-kicker">Achievement</div><div className="at-toast-title">{e.badge.name}</div><div className="at-small at-dim">{e.badge.how} · +{e.badge.xp} XP</div></div>
              </>
            ) : (
              <>
                <div className="at-toast-icon"><Quill size={36} mood="happy" /></div>
                <div><div className="at-kicker">New rank</div><div className="at-toast-title">{e.rank.name}</div><div className="at-small at-dim">{e.rank.perk}</div></div>
              </>
            )}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
