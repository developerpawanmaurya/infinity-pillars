import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Award, BookOpen, FlaskConical, Archive, Settings, Flame, X, ArrowRight, RotateCcw, Lock, Volume2, VolumeX, Sparkles } from 'lucide-react';
import { ALL_LEVELS, OPS } from '../data/ops.js';
import { BADGES, RANKS, rankFor, levelOpen } from '../state/progress.js';
import { runRegex } from '../engine/client.js';
import { sfx } from '../audio.js';
import { Highlighted, Oriole, Riso, Seal, Slug, SlugLine, Typed, visible, RegMark } from './Bits.jsx';
import { LessonExample } from './Desk.jsx';

// ── Masthead ──
export function Hud({ progress, screen, totalStars, maxStars, onRadar, onCodebook, onLab, onBadges, onSettings }) {
  const r = rankFor(progress.xp);
  const badgeCount = Object.keys(progress.badges).length;
  const Tab = ({ id, icon: Icon, label, onClick }) => (
    <button type="button" className={`cr-tab${screen === id ? ' on' : ''}`} onClick={onClick}><Icon size={15} /><span>{label}</span></button>
  );
  return (
    <header className="cr-hud">
      <button type="button" className="cr-hud-brand" onClick={onRadar} aria-label="Cipher Room: back to the cabinet">
        <span className="cr-logo-slug" aria-hidden="true">/R/</span>
        <span className="cr-logo"><b>Cipher</b> Room</span>
        <span className="cr-hud-sub">Agent {progress.codename || 'unnamed'}</span>
      </button>
      <nav className="cr-tabs">
        <Tab id="radar" icon={Archive} label="Cabinet" onClick={onRadar} />
        <Tab id="codebook" icon={BookOpen} label="Specimens" onClick={onCodebook} />
        <Tab id="lab" icon={FlaskConical} label="Proof press" onClick={onLab} />
      </nav>
      <div className="cr-hud-stats">
        <div className="cr-rank" title={r.next ? `${r.next.xp - progress.xp} XP to ${r.next.name}` : 'Top rank'}>
          <span className="cr-rank-name">{r.rank.name}</span>
          <span className="cr-xpbar"><span style={{ width: `${r.pct * 100}%` }} /></span>
          <span className="cr-rank-xp">{progress.xp.toLocaleString()} XP</span>
        </div>
        <span className="cr-stat" title="Seals (stars)"><Seal on size={18} label="seals" /> {totalStars}<span className="cr-muted">/{maxStars}</span></span>
        {progress.streak.days > 0 && <span className="cr-stat" title="Daily streak"><Flame size={15} /> {progress.streak.days}</span>}
        <button type="button" className="cr-icon-btn" onClick={onBadges} title="Medal case" aria-label="Achievements"><Award size={17} /><span className="cr-badge-count">{badgeCount}</span></button>
        <button type="button" className="cr-icon-btn" onClick={onSettings} title="Settings" aria-label="Settings"><Settings size={17} /></button>
      </div>
    </header>
  );
}

// ── First visit: the recruitment poster ──
const POSTER_SLUGS = ['^', 'H', '[', 'A4', ']', 'LCY', '[', '0O', ']', 'N', '\\b'];
export function Intro({ progress, onStart }) {
  const [name, setName] = useState(progress.codename || '');
  const [stage, setStage] = useState(0);
  useEffect(() => { const id = setTimeout(() => setStage(1), 900); return () => clearTimeout(id); }, []);
  const msg = "Oriole here. Station Nine hides in the back room of a print shop on Kastanienallee. A network called HALCYON is hiding orders in ordinary telegrams, and somewhere in the noise is the name of the person running it. Our machines sort a thousand telegrams an hour, but only if someone sets the right pattern in the press. That's you. Every card you crack teaches you a new piece of type. Start with plain letters. Finish at Station Zero.";
  return (
    <div className="cr-intro">
      <motion.div className="cr-poster" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
        <RegMark className="tl" /><RegMark className="tr" /><RegMark className="bl" /><RegMark className="br" />
        <div className="cr-poster-top"><span>Station Nine</span><span>Printed in two colours</span><span>№ 0048</span></div>
        <h1 className="cr-poster-title">
          <motion.span initial={{ x: -40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.1, type: 'spring' }}><Riso off={0.9}>Cipher</Riso></motion.span>
          <motion.span initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.25, type: 'spring' }}><Riso off={0.9}>Room</Riso></motion.span>
        </h1>
        <p className="cr-poster-sub">Learn regular expressions by setting them by hand, in metal type, against a spy ring.</p>
        <div className="cr-poster-stick" aria-hidden="true">
          {POSTER_SLUGS.map((t, i) => (
            <motion.span key={i} initial={{ y: -60, opacity: 0, rotate: -20 }} animate={{ y: 0, opacity: 1, rotate: 0 }} transition={{ delay: 0.5 + i * 0.07, type: 'spring', stiffness: 400, damping: 20 }}>
              <Slug text={t} />
            </motion.span>
          ))}
        </div>
        <div className="cr-poster-grid">
          <div className="cr-letter">
            {stage >= 1 && (
              <>
                <div className="cr-letter-head"><Oriole size={40} /><span>From Oriole · handler</span></div>
                <p><Typed text={msg} speed={11} /></p>
              </>
            )}
          </div>
          <form className="cr-sign" onSubmit={(e) => { e.preventDefault(); onStart(name.trim() || 'NIGHTJAR'); }}>
            <label htmlFor="cr-codename">Sign with a codename</label>
            <input id="cr-codename" value={name} onChange={(e) => setName(e.target.value.toUpperCase().replace(/[^A-Z0-9 -]/g, ''))} placeholder="NIGHTJAR" maxLength={20} autoFocus autoComplete="off" />
            <button type="submit" className="cr-btn primary">Take the job <ArrowRight size={16} /></button>
            <ul className="cr-poster-facts">
              <li><b>{ALL_LEVELS.length}</b> cards</li>
              <li><b>{OPS.length}</b> drawers</li>
              <li><b>3</b> kinds of job</li>
              <li><b>{BADGES.length}</b> medals</li>
            </ul>
          </form>
        </div>
      </motion.div>
    </div>
  );
}

// ── Cracked: the decoded telegram slides out of the press ──
export function DecryptedScene({ reward, level, op, sound, hasNext, onNext, onRadar, onReplay }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const ids = [];
    for (let i = 0; i < 3; i += 1) ids.push(setTimeout(() => { setShown(i + 1); if (sound && [reward.cracked, reward.noHints, reward.underPar][i]) sfx.star(i); }, 1100 + i * 360));
    return () => ids.forEach(clearTimeout);
  }, [reward, sound]);
  const objectives = [
    { label: 'Card cracked', ok: reward.cracked },
    { label: reward.revealed ? 'Type set by Oriole' : reward.hints ? `${reward.hints} note${reward.hints > 1 ? 's' : ''} opened` : 'No notes opened', ok: reward.noHints },
    { label: `${reward.length} chars · par ${level.par}`, ok: reward.underPar },
  ];
  const rankUp = reward.rankAfter.index > reward.rankBefore.index;
  return (
    <motion.div className="cr-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className={`cr-telegram${level.big ? ' big' : ''}`} initial={{ y: 160, rotate: 2, opacity: 0 }} animate={{ y: 0, rotate: -0.6, opacity: 1 }} transition={{ type: 'spring', stiffness: 160, damping: 20 }}>
        <div className="cr-telegram-perf" aria-hidden="true" />
        <div className="cr-telegram-head">
          <span>Station Nine · decoded intercept</span>
          <span>Drawer {op.n} · card {level.index + 1}</span>
        </div>
        <div className="cr-telegram-title">{level.title}</div>
        <pre className="cr-telegram-body"><Typed text={level.decoded} speed={16} /></pre>
        <motion.div className="cr-stamp" initial={{ scale: 2.6, opacity: 0, rotate: 8 }} animate={{ scale: 1, opacity: 1, rotate: -9 }} transition={{ delay: 0.55, type: 'spring', stiffness: 520, damping: 18 }}>
          {level.big ? <>Drawer {op.city}<br />closed</> : 'Decoded'}
        </motion.div>
        <ul className="cr-obj">
          {objectives.map((o, i) => (
            <li key={o.label} className={`${i < shown ? 'in' : ''} ${o.ok ? 'ok' : 'no'}`}>
              <motion.span animate={i < shown && o.ok ? { scale: [1.8, 1], rotate: [-25, 0] } : {}} transition={{ type: 'spring', stiffness: 500, damping: 15 }} style={{ display: 'inline-flex' }}>
                <Seal on={o.ok && i < shown} size={30} label="" />
              </motion.span>
              <span>{o.label}</span>
            </li>
          ))}
        </ul>
        <div className="cr-reward-row">
          <span className="cr-xp-gain">+{reward.gain} XP</span>
          {reward.gain === 0 && <span className="cr-muted cr-small">(no more than your best run)</span>}
          {reward.prevStars > 0 && reward.stars > reward.prevStars && <span className="cr-small cr-good">New best: {reward.stars} seals</span>}
        </div>
        {(reward.earned.length > 0 || rankUp) && (
          <div className="cr-earned">
            {rankUp && <div className="cr-earned-item"><Sparkles size={16} /> Promoted to <b>{reward.rankAfter.rank.name}</b> · {reward.rankAfter.rank.perk}</div>}
            {reward.earned.map((b) => <div key={b.id} className="cr-earned-item"><span className="cr-earned-icon">{b.icon}</span> <b>{b.name}</b> · {b.how} · +{b.xp} XP</div>)}
          </div>
        )}
        <div className="cr-telegram-actions">
          <button type="button" className="cr-btn ghost" onClick={onReplay}><RotateCcw size={15} /> Reset for more seals</button>
          <button type="button" className="cr-btn ghost" onClick={onRadar}>Back to the cabinet</button>
          {hasNext && <button type="button" className="cr-btn primary" onClick={onNext} autoFocus>Next card <ArrowRight size={15} /></button>}
        </div>
      </motion.div>
    </motion.div>
  );
}

// ── Specimen book: every lesson, unlocked as you reach it ──
export function Codebook({ progress, onOpenLevel, onTry }) {
  return (
    <div className="cr-codebook">
      <div className="cr-page-head">
        <div className="cr-kicker">Station Nine reference</div>
        <h1 className="cr-page-title"><Riso off={0.6}>Type Specimens</Riso></h1>
        <p className="cr-lede">Every piece of type you have met, with a live proof. Pages for drawers you haven't opened stay sealed.</p>
      </div>
      {OPS.map((o) => (
        <section key={o.id} className="cr-cb-op">
          <h2><span className="cr-cb-n">{String(o.n).padStart(2, '0')}</span> {o.city} <span className="cr-muted">{o.topic}</span></h2>
          <div className="cr-cb-grid">
            {o.levels.map((l) => {
              const open = levelOpen(progress, l);
              return open ? (
                <article key={l.id} className="cr-cb-card">
                  <h3>{l.lesson.title}</h3>
                  <p>{l.lesson.body}</p>
                  <LessonExample example={l.lesson.example} />
                  <div className="cr-cb-actions">
                    <button type="button" className="cr-link" onClick={() => onTry(l.lesson.example)}>Proof it yourself</button>
                    <button type="button" className="cr-link" onClick={() => onOpenLevel(l.id)}>Open “{l.title}”</button>
                  </div>
                </article>
              ) : (
                <article key={l.id} className="cr-cb-card locked">
                  <h3><Lock size={13} /> Sealed</h3>
                  <div className="cr-redact"><span /><span /><span style={{ width: '50%' }} /></div>
                </article>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

// ── Proof press: free play, typed by keyboard ──
const LAB_TEXT = 'HALCYON transmits on 14.250 at 03:00.\nAgents: VOSS (Berlin), KRAL (Prague), Žofie (Brno).\nContact: oriole@station9.org, backup k.kral@mail.cz\nPaid $400 on 1989-11-09. Ref #42, room 12.';

export function Lab({ api, sound, seed }) {
  const [pattern, setPattern] = useState(seed?.pattern ?? String.raw`\b[A-Z]{4,}\b`);
  const [flags, setFlags] = useState(seed?.flags ?? 'g');
  const [text, setText] = useState(seed?.text ?? LAB_TEXT);
  const [useReplace, setUseReplace] = useState(false);
  const [replace, setReplace] = useState('[$&]');
  const [r, setR] = useState(null);
  const [melt, setMelt] = useState(false);
  useEffect(() => {
    let alive = true;
    const id = setTimeout(async () => {
      const res = await runRegex({ mode: 'lab', text }, { pattern, flags, replace: useReplace ? replace : undefined });
      if (!alive || res.stale) return;
      if (res.timeout) { setMelt(true); setR(null); api.meltdown(); if (sound) sfx.meltdown(); return; }
      setMelt(false);
      setR(res);
      if (pattern) api.labRun({ quine: !!res.quine });
    }, 250);
    return () => { alive = false; clearTimeout(id); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pattern, flags, text, useReplace, replace]);
  const spans = r?.spans || [];
  return (
    <div className="cr-lab">
      <div className="cr-page-head">
        <div className="cr-kicker">Free play</div>
        <h1 className="cr-page-title"><Riso off={0.6}>Proof Press</Riso></h1>
        <p className="cr-lede">Type any pattern and proof it against any text. Nothing is scored here, but a few secrets are hidden in this room.</p>
      </div>
      <div className="cr-lab-grid">
        <div className="cr-paper">
          <label className="cr-field">
            <span className="cr-stick-label">Pattern</span>
            <span className="cr-keys-row">/<input value={pattern} onChange={(e) => setPattern(e.target.value)} spellCheck={false} autoCapitalize="off" autoCorrect="off" aria-label="Pattern" />/</span>
          </label>
          <div className="cr-slugpreview">{pattern ? <SlugLine pattern={pattern} /> : <span className="cr-muted">empty</span>}</div>
          <div className="cr-flagkeys inline" role="group" aria-label="Flags">
            {['g', 'i', 'm', 's', 'u'].map((f) => (
              <button key={f} type="button" className={`cr-flagkey${flags.includes(f) ? ' on' : ''}`} aria-pressed={flags.includes(f)} onClick={() => setFlags((s) => (s.includes(f) ? s.replace(f, '') : s + f))}>{f}</button>
            ))}
            <label className="cr-check"><input type="checkbox" checked={useReplace} onChange={(e) => setUseReplace(e.target.checked)} /> Replace</label>
          </div>
          {useReplace && (
            <label className="cr-field">
              <span className="cr-stick-label">Print as</span>
              <span className="cr-keys-row">“<input value={replace} onChange={(e) => setReplace(e.target.value)} spellCheck={false} aria-label="Replacement" />”</span>
            </label>
          )}
          <p className="cr-status">
            {melt ? <span className="cr-err">Press jammed: that pattern took too long and was stopped.</span>
              : r?.error ? <span className="cr-err">{r.error}</span>
                : <span>{spans.length} match{spans.length === 1 ? '' : 'es'}{flags.includes('g') ? '' : ' (first only: press g for all)'}</span>}
          </p>
          <div className="cr-sheet-head"><span>Matches</span></div>
          <ol className="cr-match-list">
            {spans.slice(0, 50).map((s, i) => (
              <li key={i}>
                <code>{visible(s.text)}</code>
                {s.groups.map((g) => <span key={g.n} className={`cr-gtag cr-g${((g.n - 1) % 5) + 1}`}>{g.name || g.n}: {visible(text.slice(g.start, g.end))}</span>)}
              </li>
            ))}
          </ol>
        </div>
        <div className="cr-paper">
          <div className="cr-sheet-head"><span>Test text</span><span>edit freely</span></div>
          <div className="cr-lab-text">
            <pre className="cr-msg" aria-hidden="true"><Highlighted text={text} spans={spans} />{'\n'}</pre>
            <textarea value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} aria-label="Test text" />
          </div>
          {useReplace && r?.output !== null && r?.output !== undefined && (
            <>
              <div className="cr-sheet-head"><span>Proof</span></div>
              <pre className="cr-msg">{r.output}</pre>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Medal case ──
export function BadgesModal({ progress, onClose }) {
  const kinds = ['Operation', 'Skill', 'Habit', 'Secret'];
  return (
    <Modal title="Medal case" onClose={onClose}>
      <div className="cr-rank-ladder">
        {RANKS.map((r) => (
          <span key={r.name} className={progress.xp >= r.xp ? 'on' : ''} title={`${r.xp} XP · ${r.perk}`}>{r.name}</span>
        ))}
      </div>
      {kinds.map((k) => (
        <section key={k} className="cr-badge-sec">
          <h3 className="cr-kicker">{k}</h3>
          <div className="cr-badge-grid">
            {BADGES.filter((b) => b.kind === k).map((b) => {
              const got = !!progress.badges[b.id];
              const hidden = k === 'Secret' && !got;
              return (
                <div key={b.id} className={`cr-badge${got ? ' got' : ''}`}>
                  <span className="cr-badge-icon">{hidden ? '?' : b.icon}</span>
                  <div>
                    <div className="cr-badge-name">{hidden ? 'Sealed' : b.name}</div>
                    <div className="cr-small cr-muted">{hidden ? 'A secret. Keep exploring.' : b.how} · {b.xp} XP</div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </Modal>
  );
}

export function SettingsModal({ progress, api, onClose }) {
  const [confirm, setConfirm] = useState(false);
  const solved = useMemo(() => ALL_LEVELS.filter((l) => progress.levels[l.id]?.solved).length, [progress]);
  return (
    <Modal title="Settings" onClose={onClose}>
      <label className="cr-setting">
        <span>{progress.settings.sound ? <Volume2 size={16} /> : <VolumeX size={16} />} Sound (type clacks, the press)</span>
        <input type="checkbox" checked={progress.settings.sound} onChange={(e) => api.setSetting('sound', e.target.checked)} />
      </label>
      <label className="cr-setting">
        <span>Animations (the press, typing, slides)</span>
        <input type="checkbox" checked={progress.settings.motion} onChange={(e) => api.setSetting('motion', e.target.checked)} />
      </label>
      <div className="cr-setting col">
        <span>Progress is saved in this browser only. {solved} of {ALL_LEVELS.length} cards cracked.</span>
        {confirm ? (
          <div className="cr-row">
            <button type="button" className="cr-btn danger sm" onClick={() => { api.resetAll(); onClose(); }}>Yes, burn my file</button>
            <button type="button" className="cr-btn ghost sm" onClick={() => setConfirm(false)}>Cancel</button>
          </div>
        ) : <button type="button" className="cr-btn ghost sm" onClick={() => setConfirm(true)}>Reset all progress</button>}
      </div>
    </Modal>
  );
}

function Modal({ title, children, onClose }) {
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <motion.div className="cr-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div className="cr-modal" role="dialog" aria-label={title} initial={{ y: 24, rotate: 1 }} animate={{ y: 0, rotate: 0 }} onClick={(e) => e.stopPropagation()}>
        <div className="cr-modal-head"><h2>{title}</h2><button type="button" className="cr-icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
        <div className="cr-modal-body">{children}</div>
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
    <div className="cr-toasts" aria-live="polite">
      <AnimatePresence>
        {events.slice(0, 3).map((e) => (
          <motion.div key={e.id} className="cr-toast" initial={{ y: -40, rotate: -4, opacity: 0 }} animate={{ y: 0, rotate: -1, opacity: 1 }} exit={{ x: 80, opacity: 0 }} onClick={() => onDismiss(e.id)}>
            {e.type === 'badge' ? (
              <>
                <div className="cr-toast-icon">{e.badge.icon}</div>
                <div><div className="cr-kicker">Medal</div><div className="cr-toast-title">{e.badge.name}</div><div className="cr-small cr-muted">{e.badge.how} · +{e.badge.xp} XP</div></div>
              </>
            ) : (
              <>
                <div className="cr-toast-icon"><Oriole size={36} /></div>
                <div><div className="cr-kicker">Promotion</div><div className="cr-toast-title">{e.rank.name}</div><div className="cr-small cr-muted">{e.rank.perk}</div></div>
              </>
            )}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

