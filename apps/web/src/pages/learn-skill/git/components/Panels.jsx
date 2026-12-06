import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Volume2, VolumeX, Sparkles, Trash2, Award, Settings, Map as MapIcon, BookOpen, FlaskConical, Flame, ArrowRight, RotateCcw, Lock, Play } from 'lucide-react';
import { Echo, Stars, CountUp, Typed, Rich } from './Bits.jsx';
import { BADGES, RANKS, rankFor, levelOpen, chapterOpen, chapterStars, chapterSolved } from '../state/progress.js';
import { CHAPTERS, ALL_LEVELS } from '../data/levels.js';
import { sfx } from '../audio.js';

// ── Top bar ──
export function Hud({ progress, screen, onMap, onCodex, onSandbox, onBadges, onSettings, totalStars, maxStars }) {
  const r = rankFor(progress.xp);
  const earned = Object.keys(progress.badges).length;
  return (
    <header className="tb-hud">
      <button className="tb-logo" onClick={onMap} aria-label="Back to the chrono map">
        <span className="tb-logo-mark" aria-hidden="true">
          <svg viewBox="0 0 32 32" width="30" height="30"><circle cx="8" cy="24" r="4" fill="none" stroke="#4FE3FF" strokeWidth="2.4" /><circle cx="24" cy="8" r="4" fill="none" stroke="#FF5FD2" strokeWidth="2.4" /><circle cx="24" cy="24" r="4" fill="none" stroke="#4FE3FF" strokeWidth="2.4" /><path d="M12 24h8M8 20V14q0-6 6-6h6" stroke="#4FE3FF" strokeWidth="2.4" fill="none" /></svg>
        </span>
        <span className="tb-logo-text">Timeline <em>Breach</em></span>
      </button>
      <div className="tb-hud-stats">
        <div className="tb-hud-rank" title={r.next ? `${(r.next.xp - progress.xp).toLocaleString()} XP to ${r.next.name}` : 'Top rank'}>
          <div className="tb-hud-rank-name">{r.rank.name}</div>
          <div className="tb-meter"><div style={{ width: `${r.pct * 100}%` }} /></div>
          <div className="tb-hud-xp">{progress.xp.toLocaleString()} XP</div>
        </div>
        <div className="tb-hud-pill" title={`Day streak (best ${progress.streak.best}). Each day in a row adds 5% XP, up to +50%.`}><Flame size={14} /> {progress.streak.days}</div>
        <div className="tb-hud-pill" title="Stars earned">★ {totalStars}<span className="tb-dim">/{maxStars}</span></div>
      </div>
      <nav className="tb-hud-nav">
        <button className={`tb-icon-btn${screen === 'map' ? ' is-active' : ''}`} onClick={onMap} title="Chrono map" aria-label="Chrono map"><MapIcon size={18} /></button>
        <button className={`tb-icon-btn${screen === 'codex' ? ' is-active' : ''}`} onClick={onCodex} title="Codex: every command you have unlocked" aria-label="Codex"><BookOpen size={18} /></button>
        <button className={`tb-icon-btn${screen === 'sandbox' ? ' is-active' : ''}`} onClick={onSandbox} title="Free Timeline sandbox" aria-label="Sandbox"><FlaskConical size={18} /></button>
        <button className="tb-icon-btn" onClick={onBadges} title="Achievements" aria-label="Achievements"><Award size={18} />{earned > 0 && <span className="tb-icon-count">{earned}</span>}</button>
        <button className="tb-icon-btn" onClick={onSettings} title="Settings" aria-label="Settings"><Settings size={18} /></button>
      </nav>
    </header>
  );
}

// ── Opening ──
const INTRO = [
  'Year 2087. The Chronology Bureau keeps one thing safe: the Prime Timeline, the true history of everything.',
  'Last night someone broke in. They call themselves the Revisionist, and they are rewriting history one commit at a time.',
  'The Bureau stores every timeline in Git. Branches are parallel worlds. Merges are where worlds meet. Rebase rewrites the past.',
  'You are our newest agent. I am ECHO, the archive. I will teach you everything, from your first commit to rebuilding history itself.',
];

export function Intro({ progress, onStart }) {
  const [name, setName] = useState(progress.agent || '');
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (step >= INTRO.length - 1) return undefined;
    const id = setTimeout(() => setStep((s) => s + 1), 2200 + INTRO[step].length * 17);
    return () => clearTimeout(id);
  }, [step]);
  return (
    <div className="tb-intro">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }} className="tb-intro-card">
        <div className="tb-intro-echo"><Echo size={96} /></div>
        <div className="tb-kicker">Chronology Bureau · Incident 0001</div>
        <h1 className="tb-intro-title">Timeline <em>Breach</em></h1>
        <div className="tb-intro-lines">
          {INTRO.slice(0, step + 1).map((l, i) => (
            <motion.p key={i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}>{i === step ? <Typed text={l} /> : l}</motion.p>
          ))}
        </div>
        {step < INTRO.length - 1 && <button className="tb-link" onClick={() => setStep(INTRO.length - 1)}>Skip briefing</button>}
        <form className="tb-intro-form" onSubmit={(e) => { e.preventDefault(); onStart(name.trim() || 'Agent'); }}>
          <label htmlFor="tb-agent">Your codename</label>
          <div className="tb-intro-row">
            <input id="tb-agent" className="tb-input" value={name} maxLength={24} placeholder="Agent" onChange={(e) => setName(e.target.value)} />
            <button className="tb-btn tb-btn--go" type="submit"><Play size={16} /> Enter the Bureau</button>
          </div>
        </form>
        <div className="tb-intro-meta">{CHAPTERS.length} chapters · {ALL_LEVELS.length} missions · every command is real Git, simulated in your browser</div>
      </motion.div>
    </div>
  );
}

// ── The chrono map: chapters as eras, missions as commits on a glowing rail ──
export function ChronoMap({ progress, onOpen }) {
  return (
    <div className="tb-map">
      {CHAPTERS.map((c, ci) => {
        const open = chapterOpen(progress, c);
        const solved = chapterSolved(progress, c);
        return (
          <motion.section
            key={c.id}
            className={`tb-era${open ? '' : ' is-locked'}`}
            style={{ '--cc': c.color }}
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ duration: 0.5, delay: ci * 0.04 }}
          >
            <div className="tb-era-head">
              <div>
                <div className="tb-kicker">Chapter {c.n} · {c.era}</div>
                <h2 className="tb-era-title">{c.name}</h2>
                <p className="tb-dim">{c.blurb}</p>
              </div>
              <div className="tb-era-score">
                {open ? <><span>{solved}/{c.levels.length}</span><Stars n={Math.round((chapterStars(progress, c) / (c.levels.length * 3)) * 3)} size={13} /></> : <span className="tb-dim"><Lock size={14} /> Finish chapter {c.n - 1}</span>}
              </div>
            </div>
            <div className="tb-rail">
              <div className="tb-rail-line" style={{ '--fill': `${(solved / c.levels.length) * 100}%` }} />
              {c.levels.map((l) => {
                const lo = levelOpen(progress, l);
                const st = progress.levels[l.id];
                const isNext = lo && !st?.solved;
                return (
                  <button
                    key={l.id}
                    className={`tb-stop${st?.solved ? ' is-solved' : ''}${isNext ? ' is-next' : ''}${lo ? '' : ' is-locked'}${l.big ? ' is-big' : ''}${progress.saves[l.id] ? ' has-save' : ''}`}
                    disabled={!lo}
                    onClick={() => onOpen(l.id)}
                    title={lo ? l.title : 'Locked'}
                  >
                    <span className="tb-stop-dot">{st?.solved ? '✓' : l.big ? '◆' : ''}</span>
                    <span className="tb-stop-id">{l.id}</span>
                    <span className="tb-stop-title">{l.title}</span>
                    {st?.solved && <Stars n={st.stars} size={11} />}
                    {!st?.solved && progress.saves[l.id] && <span className="tb-stop-save">in progress</span>}
                  </button>
                );
              })}
            </div>
          </motion.section>
        );
      })}
    </div>
  );
}

// ── Codex: every lesson the learner has reached ──
export function Codex({ progress, onOpen }) {
  const [q, setQ] = useState('');
  const query = q.trim().toLowerCase();
  return (
    <div className="tb-codex">
      <div className="tb-codex-head">
        <div>
          <div className="tb-kicker">The Codex</div>
          <h1 className="tb-page-title">Every command you have unlocked</h1>
        </div>
        <input className="tb-input" placeholder="Search: rebase, stash, HEAD~…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the codex" />
      </div>
      {CHAPTERS.map((c) => {
        const ls = c.levels.filter((l) => levelOpen(progress, l)).filter((l) => !query || JSON.stringify(l.lesson).toLowerCase().includes(query));
        if (!ls.length) return null;
        return (
          <section key={c.id} className="tb-codex-ch" style={{ '--cc': c.color }}>
            <h2 className="tb-codex-ch-title">{c.name}</h2>
            <div className="tb-codex-grid">
              {ls.map((l) => (
                <article key={l.id} className="tb-codex-card">
                  <div className="tb-kicker">Mission {l.id}</div>
                  <h3>{l.lesson.title}</h3>
                  {l.lesson.text.map((t, i) => <p key={i}><Rich text={t} /></p>)}
                  <div className="tb-cmd-table">
                    {l.lesson.cmds.map(([cmd, d]) => <div key={cmd} className="tb-cmd-row is-static"><code>{cmd}</code><span>{d}</span></div>)}
                  </div>
                  <button className="tb-link" onClick={() => onOpen(l.id)}>Replay mission <ArrowRight size={13} /></button>
                </article>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

// ── Mission complete ──
export function RestoredScene({ reward, level, chapter, onNext, onMap, onReplay, hasNext, sound }) {
  useEffect(() => {
    if (!sound) return undefined;
    const ts = Array.from({ length: reward.stars }, (_, i) => setTimeout(() => sfx.star(i), 900 + i * 280));
    const tb = reward.earned?.length ? setTimeout(() => sfx.badge(), 2000) : null;
    return () => { ts.forEach(clearTimeout); if (tb) clearTimeout(tb); };
  }, [reward, sound]);
  const { rankAfter, rankBefore } = reward;
  const rankedUp = rankAfter.index > rankBefore.index;
  const finale = level.big;
  const last = finale && chapter.n === CHAPTERS.length;
  return (
    <motion.div className="tb-modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className={`tb-restored${finale ? ' is-big' : ''}`} style={{ '--cc': chapter.color }} initial={{ y: 30, scale: 0.95, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} transition={{ duration: 0.4 }} role="dialog" aria-label="Mission complete">
        <div className="tb-restored-art" aria-hidden="true">
          <div className="tb-restored-rings"><i /><i /><i /></div>
          <Echo size={88} mood="happy" />
        </div>
        <div className="tb-kicker">{chapter.name} · Mission {level.id}</div>
        <h2 className="tb-restored-title">{last ? 'The Prime Timeline is safe' : finale ? 'Era secured!' : 'Timeline restored'}</h2>
        <p className="tb-restored-sub">{level.title}</p>
        <div className="tb-restored-stars"><Stars n={reward.stars} size={34} animate /></div>
        <div className="tb-restored-xp">
          <span className="tb-xp-plus">+<CountUp to={reward.gain} delay={800} /> XP</span>
          {reward.gain < reward.xp && <span className="tb-dim"> (your best run already earned {reward.xp - reward.gain})</span>}
          <span className="tb-dim"> · {reward.gitCmds} move{reward.gitCmds === 1 ? '' : 's'} (par {reward.par})</span>
          {reward.hints > 0 && !reward.revealed && <span className="tb-dim"> · {reward.hints} hint{reward.hints > 1 ? 's' : ''}</span>}
        </div>
        <div className="tb-restored-rank">
          <div className="tb-rank-line"><span>{rankedUp ? `Promoted to ${rankAfter.rank.name}!` : rankAfter.rank.name}</span>{rankAfter.next && <span className="tb-dim">{rankAfter.next.name} at {rankAfter.next.xp.toLocaleString()} XP</span>}</div>
          <div className="tb-meter"><motion.div initial={{ width: `${rankBefore.pct * 100}%` }} animate={{ width: `${rankAfter.pct * 100}%` }} transition={{ delay: 1, duration: 1 }} /></div>
        </div>
        {reward.earned?.length > 0 && (
          <div className="tb-restored-badges">
            {reward.earned.map((b, i) => (
              <motion.div key={b.id} className="tb-badge-chip" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 1.8 + i * 0.15, type: 'spring' }}><span>{b.icon}</span> {b.name} <span className="tb-dim">+{b.xp}</span></motion.div>
            ))}
          </div>
        )}
        {last && <p className="tb-restored-story">The archive hums back to life. Somewhere in a forgotten branch, the Revisionist's last commit fades to a ghost. "Well done, agent," says ECHO. "History is safe. For now."</p>}
        {finale && !last && <p className="tb-restored-story">A new era opens on the chrono map.</p>}
        {reward.stars < 3 && <p className="tb-dim tb-small">{reward.revealed ? 'Solve it on your own for full credit.' : reward.hints > 0 ? 'Finish without hints for 3 stars.' : `Finish in ${reward.par} move${reward.par > 1 ? 's' : ''} or fewer for 3 stars (looking around with status, log or diff is free).`}</p>}
        <div className="tb-modal-actions">
          {hasNext && <button className="tb-btn tb-btn--go" onClick={onNext} autoFocus>{finale ? 'Next era' : 'Next mission'} <ArrowRight size={16} /></button>}
          <button className="tb-btn" onClick={onMap}><MapIcon size={16} /> Chrono map</button>
          {reward.stars < 3 && <button className="tb-btn tb-btn--ghost" onClick={onReplay}><RotateCcw size={16} /> Try for 3★</button>}
        </div>
      </motion.div>
    </motion.div>
  );
}

export function BadgesModal({ progress, onClose }) {
  const kinds = ['Chapter', 'Skill', 'Habit', 'Secret'];
  return (
    <Modal onClose={onClose} title="Achievements" wide>
      <p className="tb-dim tb-small">{Object.keys(progress.badges).length} of {BADGES.length} earned. Secret ones stay hidden until you find them.</p>
      {kinds.map((k) => (
        <div key={k}>
          <div className="tb-section-label">{k === 'Chapter' ? 'Milestones' : k}</div>
          <div className="tb-badge-grid">
            {BADGES.filter((b) => b.kind === k).map((b) => {
              const got = !!progress.badges[b.id];
              const hidden = k === 'Secret' && !got;
              return (
                <div key={b.id} className={`tb-badge${got ? ' is-earned' : ''}`}>
                  <div className="tb-badge-icon">{hidden ? '?' : b.icon}</div>
                  <div className="tb-badge-name">{hidden ? '???' : b.name}</div>
                  <div className="tb-badge-how">{hidden ? 'Misbehave a little.' : b.how}</div>
                  <div className="tb-badge-xp">+{b.xp} XP</div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
      <div className="tb-section-label">Ranks</div>
      <div className="tb-ranks">
        {RANKS.map((r, i) => (
          <div key={r.name} className={`tb-rank${progress.xp >= r.xp ? ' is-earned' : ''}`}>
            <span className="tb-rank-n">{i + 1}</span><span>{r.name}</span><span className="tb-dim">{r.xp.toLocaleString()} XP</span><span className="tb-dim tb-small">{r.perk}</span>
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
      <label className="tb-toggle"><input type="checkbox" checked={s.sound} onChange={(e) => api.setSetting('sound', e.target.checked)} />{s.sound ? <Volume2 size={16} /> : <VolumeX size={16} />} Sound effects</label>
      <label className="tb-toggle"><input type="checkbox" checked={s.motion} onChange={(e) => api.setSetting('motion', e.target.checked)} /><Sparkles size={16} /> Animations (time currents, typing, timeline motion)</label>
      <div className="tb-divider" />
      <div className="tb-small tb-dim">Progress is saved in this browser only.</div>
      <button className={`tb-btn tb-btn--small${confirm ? ' tb-btn--danger' : ' tb-btn--ghost'}`} onClick={() => { if (confirm) { api.resetAll(); onClose(); } else setConfirm(true); }}>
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
    <motion.div className="tb-modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div className={`tb-modal${wide ? ' is-wide' : ''}`} initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 12, opacity: 0 }} onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <div className="tb-modal-head">
          <h2 className="tb-modal-title">{title}</h2>
          <button className="tb-x" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        {children}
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
    <div className="tb-toasts" aria-live="polite">
      <AnimatePresence>
        {events.slice(0, 3).map((e) => (
          <motion.div key={e.id} className="tb-toast" initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 60, opacity: 0 }} onClick={() => onDismiss(e.id)}>
            {e.type === 'badge' ? (
              <><div className="tb-toast-icon">{e.badge.icon}</div><div><div className="tb-kicker">Achievement</div><div className="tb-toast-title">{e.badge.name}</div><div className="tb-small tb-dim">{e.badge.how} · +{e.badge.xp} XP</div></div></>
            ) : (
              <><div className="tb-toast-icon"><Echo size={36} mood="happy" /></div><div><div className="tb-kicker">Promotion</div><div className="tb-toast-title">{e.rank.name}</div><div className="tb-small tb-dim">{e.rank.perk}</div></div></>
            )}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
