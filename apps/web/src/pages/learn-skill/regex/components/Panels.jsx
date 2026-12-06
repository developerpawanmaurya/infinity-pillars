import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Award, BookOpen, FlaskConical, Radar, Settings, Star, Flame, X, ArrowRight, RotateCcw, Lock, Volume2, VolumeX, Sparkles } from 'lucide-react';
import { ALL_LEVELS, OPS } from '../data/ops.js';
import { BADGES, RANKS, rankFor, levelOpen } from '../state/progress.js';
import { runRegex } from '../engine/client.js';
import { sfx } from '../audio.js';
import { Highlighted, Oriole, Scramble, Stars, Typed, visible } from './Bits.jsx';
import { PatternInput, ReplaceInput, XRay } from './PatternInput.jsx';
import { LessonExample } from './Console.jsx';

// ── Top bar ──
export function Hud({ progress, screen, totalStars, maxStars, onRadar, onCodebook, onLab, onBadges, onSettings }) {
  const r = rankFor(progress.xp);
  const badgeCount = Object.keys(progress.badges).length;
  const Tab = ({ id, icon: Icon, label, onClick }) => (
    <button type="button" className={`cr-tab${screen === id ? ' on' : ''}`} onClick={onClick}><Icon size={15} /><span>{label}</span></button>
  );
  return (
    <header className="cr-hud">
      <div className="cr-hud-brand">
        <span className="cr-logo">CIPHER<b>ROOM</b></span>
        <span className="cr-hud-sub">Station Nine · Agent {progress.codename || 'unnamed'}</span>
      </div>
      <nav className="cr-tabs">
        <Tab id="radar" icon={Radar} label="Operations" onClick={onRadar} />
        <Tab id="codebook" icon={BookOpen} label="Codebook" onClick={onCodebook} />
        <Tab id="lab" icon={FlaskConical} label="Lab" onClick={onLab} />
      </nav>
      <div className="cr-hud-stats">
        <div className="cr-rank" title={r.next ? `${r.next.xp - progress.xp} XP to ${r.next.name}` : 'Top rank'}>
          <span className="cr-rank-name">{r.rank.name}</span>
          <span className="cr-xpbar"><span style={{ width: `${r.pct * 100}%` }} /></span>
          <span className="cr-small cr-dim">{progress.xp} XP</span>
        </div>
        <span className="cr-stat" title="Stars"><Star size={14} fill="currentColor" /> {totalStars}<span className="cr-dim">/{maxStars}</span></span>
        {progress.streak.days > 0 && <span className="cr-stat" title="Daily streak"><Flame size={14} /> {progress.streak.days}</span>}
        <button type="button" className="cr-icon-btn" onClick={onBadges} title="Achievements"><Award size={16} /><span className="cr-badge-count">{badgeCount}</span></button>
        <button type="button" className="cr-icon-btn" onClick={onSettings} title="Settings"><Settings size={16} /></button>
      </div>
    </header>
  );
}

// ── First visit ──
export function Intro({ progress, onStart }) {
  const [name, setName] = useState(progress.codename || '');
  const [stage, setStage] = useState(0);
  useEffect(() => { const id = setTimeout(() => setStage(1), 1600); return () => clearTimeout(id); }, []);
  const msg = "This is Oriole, Station Nine. A network called HALCYON is broadcasting on every frequency we own, and somewhere in the noise is the name of the person running it. Machines can listen faster than any of us, but only if someone tells them what to listen for. That someone is you. Each intercept you crack teaches you a piece of the pattern language our filters speak. Start small. Finish at Station Zero.";
  return (
    <div className="cr-intro">
      <motion.div className="cr-intro-card" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6 }}>
        <div className="cr-incoming"><span className="cr-rec" /> INCOMING TRANSMISSION · 14.250 MHz</div>
        <h1 className="cr-intro-title"><Scramble text="CIPHER ROOM" duration={1300} /></h1>
        <p className="cr-intro-sub">A codebreaking game that teaches regular expressions, from your first literal to lookbehinds.</p>
        {stage >= 1 && (
          <div className="cr-brief">
            <Oriole size={56} />
            <div>
              <div className="cr-kicker">Oriole · handler</div>
              <p><Typed text={msg} speed={12} /></p>
            </div>
          </div>
        )}
        <form className="cr-intro-form" onSubmit={(e) => { e.preventDefault(); onStart(name.trim() || 'NIGHTJAR'); }}>
          <label htmlFor="cr-codename" className="cr-kicker">Choose your codename</label>
          <div className="cr-intro-row">
            <input id="cr-codename" value={name} onChange={(e) => setName(e.target.value.toUpperCase().replace(/[^A-Z0-9 -]/g, ''))} placeholder="NIGHTJAR" maxLength={20} autoFocus />
            <button type="submit" className="cr-btn primary">Accept assignment <ArrowRight size={16} /></button>
          </div>
        </form>
        <ul className="cr-intro-facts">
          <li><b>48</b> intercepts</li>
          <li><b>8</b> operations</li>
          <li><b>3</b> mission types</li>
          <li><b>{BADGES.length}</b> achievements</li>
        </ul>
      </motion.div>
    </div>
  );
}

// ── Cracked! ──
export function DecryptedScene({ reward, level, op, sound, hasNext, onNext, onRadar, onReplay }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const ids = [];
    for (let i = 0; i < 3; i += 1) ids.push(setTimeout(() => { setShown(i + 1); if (sound && [reward.cracked, reward.noHints, reward.underPar][i]) sfx.star(i); }, 900 + i * 380));
    return () => ids.forEach(clearTimeout);
  }, [reward, sound]);
  const objectives = [
    { label: 'Intercept cracked', ok: reward.cracked },
    { label: reward.revealed ? 'Answer was filled in' : reward.hints ? `${reward.hints} hint${reward.hints > 1 ? 's' : ''} used` : 'No hints used', ok: reward.noHints },
    { label: `Pattern ${reward.length} chars · par ${level.par}`, ok: reward.underPar },
  ];
  const rankUp = reward.rankAfter.index > reward.rankBefore.index;
  return (
    <motion.div className="cr-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className={`cr-decrypted${level.big ? ' big' : ''}`} initial={{ y: 30, scale: 0.96 }} animate={{ y: 0, scale: 1 }} style={{ '--op': op.color }}>
        <div className="cr-stamp">{level.big ? `OPERATION ${op.city.toUpperCase()} CLOSED` : 'DECRYPTED'}</div>
        <div className="cr-kicker">{level.title} · intercept {level.index + 1}/{op.levels.length}</div>
        <pre className="cr-decoded"><Scramble text={level.decoded} duration={Math.min(2200, 500 + level.decoded.length * 18)} /></pre>
        <ul className="cr-obj">
          {objectives.map((o, i) => (
            <li key={o.label} className={`${i < shown ? 'in' : ''} ${o.ok ? 'ok' : 'no'}`}>
              <Star size={18} fill={o.ok && i < shown ? 'currentColor' : 'none'} /> <span>{o.label}</span>
            </li>
          ))}
        </ul>
        <div className="cr-reward-row">
          <span className="cr-xp-gain">+{reward.gain} XP</span>
          {reward.gain === 0 && <span className="cr-small cr-dim">(no more than your best run)</span>}
          {reward.prevStars > 0 && reward.stars > reward.prevStars && <span className="cr-small cr-good">New best: {reward.stars} stars</span>}
        </div>
        {(reward.earned.length > 0 || rankUp) && (
          <div className="cr-earned">
            {rankUp && <div className="cr-earned-item"><Sparkles size={16} /> Promoted to <b>{reward.rankAfter.rank.name}</b> · {reward.rankAfter.rank.perk}</div>}
            {reward.earned.map((b) => <div key={b.id} className="cr-earned-item"><span>{b.icon}</span> <b>{b.name}</b> · {b.how} · +{b.xp} XP</div>)}
          </div>
        )}
        <div className="cr-decrypted-actions">
          <button type="button" className="cr-btn ghost" onClick={onReplay}><RotateCcw size={15} /> Replay for stars</button>
          <button type="button" className="cr-btn ghost" onClick={onRadar}>Back to the radar</button>
          {hasNext && <button type="button" className="cr-btn primary" onClick={onNext} autoFocus>Next intercept <ArrowRight size={15} /></button>}
        </div>
      </motion.div>
    </motion.div>
  );
}

// ── Codebook: every lesson, unlocked as you reach it ──
export function Codebook({ progress, onOpenLevel, onTry }) {
  return (
    <div className="cr-codebook">
      <div className="cr-page-head">
        <div className="cr-kicker">Station Nine reference</div>
        <h1 className="cr-page-title">The Codebook</h1>
        <p className="cr-dim">Every pattern trick you have met so far, with a live example. Pages for operations you haven't reached stay classified.</p>
      </div>
      {OPS.map((o) => (
        <section key={o.id} className="cr-cb-op">
          <h2 style={{ color: o.color }}>Op {o.n} · {o.city} <span className="cr-dim cr-small">{o.topic}</span></h2>
          <div className="cr-cb-grid">
            {o.levels.map((l) => {
              const open = levelOpen(progress, l);
              return open ? (
                <article key={l.id} className="cr-cb-card">
                  <h3>{l.lesson.title}</h3>
                  <p>{l.lesson.body}</p>
                  <LessonExample example={l.lesson.example} />
                  <div className="cr-cb-actions">
                    <button type="button" className="cr-link" onClick={() => onTry(l.lesson.example)}>Try it in the Lab</button>
                    <button type="button" className="cr-link" onClick={() => onOpenLevel(l.id)}>Open “{l.title}”</button>
                  </div>
                </article>
              ) : (
                <article key={l.id} className="cr-cb-card locked">
                  <h3><Lock size={13} /> Classified</h3>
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

// ── Cipher Lab: free play ──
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
        <h1 className="cr-page-title">Cipher Lab</h1>
        <p className="cr-dim">Try any pattern on any text. Nothing is scored here, but a few secrets are hidden in this room.</p>
      </div>
      <div className="cr-lab-grid">
        <div className="cr-panel">
          <PatternInput value={pattern} onChange={setPattern} flags={flags} onFlags={setFlags} sound={sound} />
          <label className="cr-check"><input type="checkbox" checked={useReplace} onChange={(e) => setUseReplace(e.target.checked)} /> Replace</label>
          {useReplace && <ReplaceInput value={replace} onChange={setReplace} sound={sound} />}
          <div className="cr-status">
            {melt ? <span className="cr-err">MELTDOWN: that pattern took too long and the decoder was restarted.</span>
              : r?.error ? <span className="cr-err">{r.error}</span>
                : <span className="cr-dim">{spans.length} match{spans.length === 1 ? '' : 'es'}{flags.includes('g') ? '' : ' (first only: add g for all)'}</span>}
          </div>
          <XRay pattern={pattern} />
        </div>
        <div className="cr-panel">
          <div className="cr-col-head"><span>Test text</span><span className="cr-dim">edit freely</span></div>
          <div className="cr-lab-text">
            <pre className="cr-msg" aria-hidden="true"><Highlighted text={text} spans={spans} />{'\n'}</pre>
            <textarea value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} aria-label="Test text" />
          </div>
          {useReplace && r?.output !== null && r?.output !== undefined && (
            <>
              <div className="cr-col-head"><span>Output</span></div>
              <pre className="cr-msg">{r.output}</pre>
            </>
          )}
          <div className="cr-col-head"><span>Matches</span></div>
          <ol className="cr-match-list">
            {spans.slice(0, 50).map((s, i) => (
              <li key={i}>
                <code>{visible(s.text)}</code>
                {s.groups.map((g) => <span key={g.n} className={`cr-gtag cr-g${((g.n - 1) % 5) + 1}`}>{g.name || g.n}: {visible(text.slice(g.start, g.end))}</span>)}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}

// ── Achievements ──
export function BadgesModal({ progress, onClose }) {
  const kinds = ['Operation', 'Skill', 'Habit', 'Secret'];
  return (
    <Modal title="Achievements" onClose={onClose}>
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
                    <div className="cr-badge-name">{hidden ? 'Classified' : b.name}</div>
                    <div className="cr-small cr-dim">{hidden ? 'A secret. Keep exploring.' : b.how} · {b.xp} XP</div>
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
        <span>{progress.settings.sound ? <Volume2 size={16} /> : <VolumeX size={16} />} Sound effects</span>
        <input type="checkbox" checked={progress.settings.sound} onChange={(e) => api.setSetting('sound', e.target.checked)} />
      </label>
      <label className="cr-setting">
        <span>Animations (radar sweep, waveform, typing)</span>
        <input type="checkbox" checked={progress.settings.motion} onChange={(e) => api.setSetting('motion', e.target.checked)} />
      </label>
      <div className="cr-setting col">
        <span>Progress is saved in this browser only. {solved} of {ALL_LEVELS.length} intercepts cracked.</span>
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
      <motion.div className="cr-modal" role="dialog" aria-label={title} initial={{ y: 20 }} animate={{ y: 0 }} onClick={(e) => e.stopPropagation()}>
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
          <motion.div key={e.id} className="cr-toast" initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 60, opacity: 0 }} onClick={() => onDismiss(e.id)}>
            {e.type === 'badge' ? (
              <>
                <div className="cr-toast-icon">{e.badge.icon}</div>
                <div><div className="cr-kicker">Achievement</div><div className="cr-toast-title">{e.badge.name}</div><div className="cr-small cr-dim">{e.badge.how} · +{e.badge.xp} XP</div></div>
              </>
            ) : (
              <>
                <div className="cr-toast-icon"><Oriole size={36} /></div>
                <div><div className="cr-kicker">Promotion</div><div className="cr-toast-title">{e.rank.name}</div><div className="cr-small cr-dim">{e.rank.perk}</div></div>
              </>
            )}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
