import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Play, RotateCcw, Database, Volume2, VolumeX, CloudRain, Trash2, Award, Settings, Map, Flame, Shield } from 'lucide-react';
import SqlEditor from './SqlEditor.jsx';
import { ResultTable, Typed, Portrait } from './Bits.jsx';
import { BADGES, RANKS, rankFor } from '../state/progress.js';
import { TABLE_NOTES } from '../data/seed.js';
import { engine } from '../engine/client.js';
import { sfx } from '../audio.js';

// ── Top bar ──
export function Hud({ progress, screen, onMap, onBadges, onRecords, onSettings, totalStars, maxStars }) {
  const r = rankFor(progress.xp);
  const earned = Object.keys(progress.badges).length;
  return (
    <header className="dn-hud">
      <button className="dn-logo" onClick={onMap} aria-label="Back to the city map">
        <span className="dn-logo-mark">DN</span>
        <span className="dn-logo-text">Data Noir <em>Agency</em></span>
      </button>
      <div className="dn-hud-stats">
        <div className="dn-hud-rank" title={r.next ? `${r.next.xp - progress.xp} XP to ${r.next.name}` : 'Top rank'}>
          <div className="dn-hud-rank-name">{r.rank.name}</div>
          <div className="dn-meter dn-meter--xp"><div style={{ width: `${r.pct * 100}%` }} /></div>
          <div className="dn-hud-xp">{progress.xp.toLocaleString()} XP</div>
        </div>
        <div className="dn-hud-pill" title="Reputation: wrong accusations cost 10, solved cases restore 5">
          <Shield size={14} /> <span className={progress.rep <= 30 ? 'is-low' : ''}>{progress.rep}</span>
        </div>
        <div className="dn-hud-pill" title={`Day streak (best ${progress.streak.best}). Each day adds 5% XP, up to +50%.`}>
          <Flame size={14} /> {progress.streak.days}
        </div>
        <div className="dn-hud-pill" title="Stars earned">★ {totalStars}<span className="dn-dim">/{maxStars}</span></div>
      </div>
      <nav className="dn-hud-nav">
        {screen !== 'map' && <button className="dn-icon-btn" onClick={onMap} title="City map" aria-label="City map"><Map size={18} /></button>}
        <button className={`dn-icon-btn${screen === 'records' ? ' is-active' : ''}`} onClick={onRecords} title="Records room (free practice)" aria-label="Records room"><Database size={18} /></button>
        <button className="dn-icon-btn" onClick={onBadges} title="Badges" aria-label="Badges"><Award size={18} />{earned > 0 && <span className="dn-icon-count">{earned}</span>}</button>
        <button className="dn-icon-btn" onClick={onSettings} title="Settings" aria-label="Settings"><Settings size={18} /></button>
      </nav>
    </header>
  );
}

// ── Opening titles ──
export function Intro({ progress, onStart }) {
  const [name, setName] = useState(progress.detective || '');
  const [step, setStep] = useState(0);
  const lines = [
    'Port Ashgrove. November, 1947.',
    'Three days ago, Detective Tom Hale was pulled out of the harbor at Pier 9.',
    'The papers said he slipped. Nobody at the precinct believes it. Nobody says so, either.',
    'You are the new rookie. You have a desk, a typewriter, and the keys to the city records.',
    'In this town, the files remember what people forget. Ask them the right questions.',
  ];
  return (
    <div className="dn-intro-screen">
      <motion.div className="dn-title-block" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }}>
        <div className="dn-kicker">A MySQL mystery in eight districts</div>
        <h1 className="dn-title">Data Noir<br /><span>Agency</span></h1>
      </motion.div>
      <div className="dn-intro-lines">
        {lines.slice(0, step + 1).map((l, i) => (
          <p key={i} className={i === step ? '' : 'dn-dim'}>
            <Typed text={l} speed={22} instant={i < step} onDone={() => setTimeout(() => setStep((s) => Math.max(s, Math.min(lines.length - 1, i + 1))), 450)} />
          </p>
        ))}
      </div>
      <motion.form
        className="dn-signin"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.2 }}
        onSubmit={(e) => { e.preventDefault(); onStart(name.trim()); }}
      >
        <label htmlFor="dn-name" className="dn-small dn-dim">Sign the duty roster</label>
        <div className="dn-signin-row">
          <input id="dn-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Detective's surname (optional)" maxLength={24} autoComplete="off" />
          <button className="dn-btn dn-btn--primary" type="submit">{progress.seenIntro ? 'Back to work' : 'Report for duty'}</button>
        </div>
      </motion.form>
    </div>
  );
}

// ── Records room: free practice on a database that keeps your changes ──
export function RecordsRoom({ schema, api, sound }) {
  const [code, setCode] = useState("-- The whole city database is yours. Try anything.\nSHOW TABLES;");
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const editor = useRef(null);
  const run = async () => {
    setBusy(true);
    if (sound) sfx.run();
    const r = await engine.sandbox(code);
    setBusy(false);
    setResult(r);
    if (r.error && sound) sfx.error();
    api.recordQuery(code, r, { sandbox: true });
  };
  const reset = async () => { await engine.resetSandbox(); setResult({ columns: ['status'], rows: [['Records restored to the original files.']], statements: [] }); };
  return (
    <div className="dn-records">
      <aside className="dn-records-side">
        <div className="dn-section-label"><Database size={14} /> The filing cabinet</div>
        <p className="dn-small dn-dim">Changes here stick until you reset, so you can practice INSERT, UPDATE and transactions safely. Cases always use clean copies.</p>
        <div className="dn-records-tables">
          {(schema || []).map((t) => (
            <details key={t.name} className="dn-manila">
              <summary className="dn-manila-tab"><span className="dn-mono">{t.name}</span><span className="dn-dim dn-small">{t.count}</span></summary>
              <div className="dn-manila-body">
                <div className="dn-small dn-dim">{TABLE_NOTES[t.name]}</div>
                <div className="dn-cols">
                  {t.columns.map((c) => <button key={c.name} className={`dn-col${c.pk ? ' is-pk' : ''}`} onClick={() => editor.current?.insert(c.name)}>{c.name}</button>)}
                </div>
                <button className="dn-linkish dn-small" onClick={() => setCode(`SELECT * FROM ${t.name} LIMIT 20;`)}>Peek inside</button>
              </div>
            </details>
          ))}
        </div>
      </aside>
      <section className="dn-workbench">
        <div className="dn-editor-card">
          <div className="dn-editor-bar">
            <span className="dn-dots"><i /><i /><i /></span>
            <span className="dn-mono dn-small dn-dim">records_room.sql · MySQL syntax · SHOW TABLES, DESCRIBE, EXPLAIN work too</span>
          </div>
          <SqlEditor ref={editor} value={code} onChange={setCode} onRun={run} onSubmit={run} schema={schema} sound={sound} />
          <div className="dn-editor-actions">
            <button className="dn-btn dn-btn--ghost dn-btn--small" onClick={reset}><RotateCcw size={14} /> Restore original records</button>
            <span className="dn-kbd-hint">Ctrl/⌘ + Enter to run</span>
            <button className="dn-btn dn-btn--primary" onClick={run} disabled={busy}><Play size={16} /> Run</button>
          </div>
        </div>
        {result?.error && (
          <div className="dn-feedback dn-feedback--error">
            <div className="dn-mono dn-small">{result.error}</div>
            {result.hint && <div className="dn-feedback-hint">{result.hint}</div>}
          </div>
        )}
        {result?.warnings?.map((w, i) => <div key={i} className="dn-feedback dn-feedback--warn">{w}</div>)}
        <div className="dn-results">
          {result && !result.error && (
            <>
              {result.statements?.filter((s) => s.affected !== undefined).map((s, i) => (
                <span key={i} className="dn-statement">✓ {s.kind}{['INSERT', 'UPDATE', 'DELETE'].includes(s.kind) ? ` · ${s.affected} rows changed` : ''}</span>
              ))}
              {result.columns ? <ResultTable columns={result.columns} rows={result.rows} /> : <div className="dn-empty">Done.</div>}
            </>
          )}
          {!result && <div className="dn-empty">Run a query to see the records.</div>}
        </div>
      </section>
    </div>
  );
}

// ── Badges ──
export function BadgesModal({ progress, onClose }) {
  const kinds = ['Story', 'Skill', 'Habit', 'Secret'];
  return (
    <Modal onClose={onClose} title="Badges" wide>
      <p className="dn-dim dn-small">{Object.keys(progress.badges).length} of {BADGES.length} earned. Secret badges stay hidden until you find them.</p>
      {kinds.map((k) => (
        <div key={k}>
          <div className="dn-section-label">{k}</div>
          <div className="dn-badge-grid">
            {BADGES.filter((b) => b.kind === k).map((b) => {
              const got = !!progress.badges[b.id];
              const hidden = k === 'Secret' && !got;
              return (
                <div key={b.id} className={`dn-badge${got ? ' is-earned' : ''}`}>
                  <div className="dn-badge-icon">{hidden ? '?' : b.icon}</div>
                  <div className="dn-badge-name">{hidden ? '???' : b.name}</div>
                  <div className="dn-badge-how">{hidden ? 'Keep digging.' : b.how}</div>
                  <div className="dn-badge-xp">+{b.xp} XP</div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
      <div className="dn-section-label">Ranks</div>
      <div className="dn-ranks">
        {RANKS.map((r, i) => (
          <div key={r.name} className={`dn-rank${progress.xp >= r.xp ? ' is-earned' : ''}`}>
            <span className="dn-rank-n">{i + 1}</span>
            <span>{r.name}</span>
            <span className="dn-dim">{r.xp.toLocaleString()} XP</span>
            <span className="dn-dim dn-small">{r.perk}</span>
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
      <label className="dn-toggle">
        <input type="checkbox" checked={s.sound} onChange={(e) => api.setSetting('sound', e.target.checked)} />
        {s.sound ? <Volume2 size={16} /> : <VolumeX size={16} />} Sound effects (typewriter, stamps)
      </label>
      <label className="dn-toggle">
        <input type="checkbox" checked={s.atmosphere} onChange={(e) => api.setSetting('atmosphere', e.target.checked)} />
        <CloudRain size={16} /> Rain and film grain
      </label>
      <div className="dn-divider" />
      <div className="dn-small dn-dim">Progress is saved in this browser only.</div>
      <button className={`dn-btn dn-btn--small${confirm ? ' dn-btn--danger' : ' dn-btn--ghost'}`} onClick={() => { if (confirm) { api.resetAll(); onClose(); } else setConfirm(true); }}>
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
    <motion.div className="dn-modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div
        className={`dn-modal${wide ? ' dn-modal--wide' : ''}`}
        role="dialog"
        aria-label={title}
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 20, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="dn-modal-head">
          <h2>{title}</h2>
          <button className="dn-icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <div className="dn-modal-body">{children}</div>
      </motion.div>
    </motion.div>
  );
}

// ── Badge and promotion toasts ──
export function Toasts({ events, onDismiss, sound }) {
  useEffect(() => {
    if (!events.length) return undefined;
    if (sound) sfx.badge();
    const id = setTimeout(() => onDismiss(events[0].id), 4200);
    return () => clearTimeout(id);
  }, [events, onDismiss, sound]);
  return (
    <div className="dn-toasts" aria-live="polite">
      <AnimatePresence>
        {events.slice(0, 3).map((e) => (
          <motion.div
            key={e.id}
            className="dn-toast"
            initial={{ x: 60, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 60, opacity: 0 }}
            onClick={() => onDismiss(e.id)}
          >
            {e.type === 'badge' ? (
              <>
                <div className="dn-toast-icon">{e.badge.icon}</div>
                <div><div className="dn-kicker">Badge earned</div><div className="dn-toast-title">{e.badge.name}</div><div className="dn-small dn-dim">{e.badge.how} · +{e.badge.xp} XP</div></div>
              </>
            ) : (
              <>
                <div className="dn-toast-icon"><Portrait who="chief" size={36} /></div>
                <div><div className="dn-kicker">Promotion</div><div className="dn-toast-title">{e.rank.name}</div><div className="dn-small dn-dim">Unlocked: {e.rank.perk}</div></div>
              </>
            )}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
