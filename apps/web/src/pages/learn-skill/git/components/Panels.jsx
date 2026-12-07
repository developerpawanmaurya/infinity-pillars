import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Volume2, VolumeX, Sparkles, Trash2, Award, Settings, Map as MapIcon, BookOpen, FlaskConical, Flame, ArrowRight, RotateCcw, Lock, Play } from 'lucide-react';
import { Echo, Stars, CountUp, Typed, Rich, LineBullet } from './Bits.jsx';
import { BADGES, RANKS, rankFor, levelOpen, chapterOpen, chapterStars, chapterSolved } from '../state/progress.js';
import { CHAPTERS, ALL_LEVELS } from '../data/levels.js';
import { sfx } from '../audio.js';

const INK = '#16171B';

export function Logo({ size = 34 }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true">
      <path d="M4 28 H14 L26 12 H36" stroke="#DB3026" strokeWidth="5.5" fill="none" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M4 12 H14 L26 28 H36" stroke="#1D5FC9" strokeWidth="5.5" fill="none" strokeLinejoin="round" strokeLinecap="round" />
      <rect x="14.5" y="14.5" width="11" height="11" rx="5.5" fill="#FBF8F1" stroke={INK} strokeWidth="3" />
    </svg>
  );
}

// ── Top bar ──
export function Hud({ progress, screen, onMap, onCodex, onSandbox, onBadges, onSettings, totalStars, maxStars }) {
  const r = rankFor(progress.xp);
  const earned = Object.keys(progress.badges).length;
  return (
    <header className="tm-hud">
      <button className="tm-logo" onClick={onMap} aria-label="Back to the system map">
        <Logo />
        <span className="tm-logo-text"><b>Timeline Breach</b><small>Chronology Bureau · Transit Division</small></span>
      </button>
      <div className="tm-hud-stats">
        <div className="tm-hud-rank" title={r.next ? `${(r.next.xp - progress.xp).toLocaleString()} XP to ${r.next.name}` : 'Top rank'}>
          <div className="tm-hud-rank-row"><b>{r.rank.name}</b><span>{progress.xp.toLocaleString()} XP</span></div>
          <div className="tm-meter"><div style={{ width: `${r.pct * 100}%` }} /></div>
        </div>
        <div className="tm-hud-pill" title={`Day streak (best ${progress.streak.best}). Each day in a row adds 5% XP, up to +50%.`}><Flame size={14} /> {progress.streak.days}</div>
        <div className="tm-hud-pill" title="Stars earned"><Stars n={1} of={1} size={13} /> {totalStars}<span className="tm-faint">/{maxStars}</span></div>
      </div>
      <nav className="tm-hud-nav">
        <button className={`tm-icon-btn${screen === 'map' ? ' is-active' : ''}`} onClick={onMap} title="System map" aria-label="System map"><MapIcon size={18} /></button>
        <button className={`tm-icon-btn${screen === 'codex' ? ' is-active' : ''}`} onClick={onCodex} title="Rulebook: every command you have unlocked" aria-label="Rulebook"><BookOpen size={18} /></button>
        <button className={`tm-icon-btn${screen === 'sandbox' ? ' is-active' : ''}`} onClick={onSandbox} title="Free Timeline depot (sandbox)" aria-label="Sandbox"><FlaskConical size={18} /></button>
        <button className="tm-icon-btn" onClick={onBadges} title="Pins and ranks" aria-label="Achievements"><Award size={18} />{earned > 0 && <span className="tm-icon-count">{earned}</span>}</button>
        <button className="tm-icon-btn" onClick={onSettings} title="Settings" aria-label="Settings"><Settings size={18} /></button>
      </nav>
    </header>
  );
}

// ── Opening: a service-disruption poster ──
const INTRO = [
  'Attention all passengers. The Chronology Bureau runs one network above all others: the Prime Timeline, the true history of everything.',
  'Last night someone broke into the signal box. They call themselves the Revisionist, and they are re-routing history one commit at a time.',
  'Every line on this network is a Git branch. Every station is a commit. Merges are interchanges. Rebase re-lays the track.',
  'You are our newest dispatcher. I am ECHO, the station clock. I will teach you every lever in the box.',
];

function PosterLines() {
  const lines = [
    { d: 'M-20 120 H260 L340 200 H620 L700 120 H1220', c: '#1D5FC9' },
    { d: 'M-20 260 H180 L300 140 H520 L640 260 H900 L1000 160 H1220', c: '#DB3026' },
    { d: 'M-20 360 H420 L520 260 H760 L860 360 H1220', c: '#E8A400' },
    { d: 'M120 -20 V60 L240 180 V460', c: '#178A4C' },
    { d: 'M980 -20 V80 L860 200 V460', c: '#7A3F9E' },
  ];
  return (
    <svg className="tm-poster-lines" viewBox="0 0 1200 440" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {lines.map((l, i) => (
        <motion.path key={i} d={l.d} stroke={l.c} strokeWidth="18" fill="none" strokeLinejoin="round" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 2.4, delay: 0.2 + i * 0.25, ease: [0.6, 0, 0.2, 1] }} />
      ))}
      {[[340, 200], [520, 140], [700, 120], [520, 260], [240, 180], [860, 200], [640, 260]].map(([x, y], i) => (
        <motion.circle key={i} cx={x} cy={y} r="14" fill="#FBF8F1" stroke={INK} strokeWidth="5" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 1.6 + i * 0.12, type: 'spring' }} />
      ))}
    </svg>
  );
}

export function Intro({ progress, onStart }) {
  const [name, setName] = useState(progress.agent || '');
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (step >= INTRO.length - 1) return undefined;
    const id = setTimeout(() => setStep((s) => s + 1), 2200 + INTRO[step].length * 17);
    return () => clearTimeout(id);
  }, [step]);
  return (
    <div className="tm-intro">
      <div className="tm-poster">
        <PosterLines />
        <div className="tm-poster-band">
          <span className="tm-poster-warn">Service disruption</span>
          <span>All lines · until further notice</span>
        </div>
        <motion.h1 className="tm-poster-title" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3, duration: 0.6 }}>Timeline<br />Breach</motion.h1>
        <p className="tm-poster-sub">Learn Git by running the time network: real commands, real branches, hands on the map.</p>
      </div>
      <div className="tm-intro-body">
        <div className="tm-announce">
          <div className="tm-announce-head"><Echo size={44} /><div><b>ECHO</b><span>station announcement</span></div></div>
          {INTRO.slice(0, step + 1).map((l, i) => (
            <motion.p key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>{i === step ? <Typed text={l} /> : l}</motion.p>
          ))}
          {step < INTRO.length - 1 && <button className="tm-link" onClick={() => setStep(INTRO.length - 1)}>Skip announcement</button>}
        </div>
        <motion.form className="tm-pass" onSubmit={(e) => { e.preventDefault(); onStart(name.trim() || 'Agent'); }} initial={{ rotate: 3, y: 30, opacity: 0 }} animate={{ rotate: -1.5, y: 0, opacity: 1 }} transition={{ delay: 0.5, type: 'spring', stiffness: 120 }}>
          <div className="tm-pass-top"><Logo size={26} /><span>Staff pass · Signal box access</span></div>
          <div className="tm-pass-photo" aria-hidden="true"><Echo size={58} mood="happy" /></div>
          <label htmlFor="tm-agent">Dispatcher name</label>
          <input id="tm-agent" value={name} maxLength={24} placeholder="Agent" onChange={(e) => setName(e.target.value)} autoComplete="off" />
          <div className="tm-pass-meta"><span>Lines {CHAPTERS.length}</span><span>Orders {ALL_LEVELS.length}</span><span>Grade: cadet</span></div>
          <button className="tm-btn tm-btn--go tm-btn--lg" type="submit"><Play size={16} /> Enter the signal box</button>
        </motion.form>
      </div>
    </div>
  );
}

// ── The system map: every chapter is a line, every mission a station ──
const wrapWords = (t, n = 14) => {
  const out = [];
  let cur = '';
  for (const w of t.split(' ')) {
    if (cur && (cur + ' ' + w).length > n) { out.push(cur); cur = w; } else cur = cur ? `${cur} ${w}` : w;
  }
  if (cur) out.push(cur);
  return out.slice(0, 2);
};

function useSystemLayout() {
  return useMemo(() => {
    const W = 1200; const top = 120; const rowH = 190; const xl = 170; const xr = 1040;
    const rows = CHAPTERS.map((c, r) => {
      const y = top + r * rowH;
      const k = c.levels.length;
      const ltr = r % 2 === 0;
      const xs = c.levels.map((_, i) => xl + (k === 1 ? 0 : (i * (xr - xl)) / (k - 1)));
      const pts = (ltr ? xs : [...xs].reverse()).map((x, i) => ({ x, y, level: c.levels[i] }));
      return { c, y, ltr, pts };
    });
    const segs = rows.map((row, r) => {
      const first = row.pts[0]; const last = row.pts[row.pts.length - 1];
      let d;
      if (r === 0) d = `M${first.x - 110} ${row.y} H${last.x}`;
      else {
        const prev = rows[r - 1];
        const from = prev.pts[prev.pts.length - 1];
        const edge = prev.ltr ? W - 70 : 70;
        const R = 46;
        const s = prev.ltr ? 1 : -1;
        d = `M${from.x} ${prev.y} H${edge - s * R} Q${edge} ${prev.y} ${edge} ${prev.y + R} V${row.y - R} Q${edge} ${row.y} ${edge - s * R} ${row.y} H${last.x}`;
      }
      return { d, c: row.c };
    });
    return { W, H: top + (CHAPTERS.length - 1) * rowH + 140, rows, segs };
  }, []);
}

export function SystemMap({ progress, onOpen }) {
  const L = useSystemLayout();
  const [hover, setHover] = useState(null);
  const next = ALL_LEVELS.find((l) => levelOpen(progress, l) && !progress.levels[l.id]?.solved);
  return (
    <div className="tm-system">
      <div className="tm-system-poster">
        <svg viewBox={`0 0 ${L.W} ${L.H}`} className="tm-system-svg" role="img" aria-label="System map of all missions">
          {L.segs.map((s, i) => {
            const open = chapterOpen(progress, s.c);
            return <path key={i} d={s.d} stroke={s.c.color} strokeOpacity={open ? 1 : 0.22} strokeWidth="16" fill="none" strokeLinecap="round" strokeLinejoin="round" />;
          })}
          {L.rows.map((row) => {
            const open = chapterOpen(progress, row.c);
            const hx = row.ltr ? row.pts[0].x - 60 : row.pts[0].x + 60;
            return (
              <g key={row.c.id}>
                <g transform={`translate(${row.ltr ? 40 : L.W - 40} ${row.y - 58})`} className="tm-sys-head" textAnchor={row.ltr ? 'start' : 'end'}>
                  <circle cx={row.ltr ? 22 : -22} cy="0" r="22" fill={open ? row.c.color : '#CFC8BA'} />
                  <text x={row.ltr ? 22 : -22} y="8" textAnchor="middle" className="tm-sys-bullet">{row.c.n}</text>
                  <text x={row.ltr ? 56 : -56} y="-3" className="tm-sys-name">{row.c.name}</text>
                  <text x={row.ltr ? 56 : -56} y="16" className="tm-sys-era">{row.c.era}{open ? ` · ${chapterSolved(progress, row.c)}/${row.c.levels.length}` : ' · closed'}</text>
                </g>
                {row.pts.map((p) => {
                  const l = p.level;
                  const lo = levelOpen(progress, l);
                  const st = progress.levels[l.id];
                  const isNext = next?.id === l.id;
                  const big = l.big;
                  return (
                    <g
                      key={l.id}
                      transform={`translate(${p.x} ${p.y})`}
                      className={`tm-sys-stop${lo ? '' : ' is-locked'}${st?.solved ? ' is-solved' : ''}${isNext ? ' is-next' : ''}`}
                      onClick={() => lo && onOpen(l.id)}
                      onKeyDown={(e) => { if (lo && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onOpen(l.id); } }}
                      onMouseEnter={() => setHover({ l, x: p.x, y: p.y })}
                      onMouseLeave={() => setHover(null)}
                      role="button"
                      tabIndex={lo ? 0 : -1}
                      aria-label={`${l.id} ${l.title}${lo ? '' : ' (locked)'}${st?.solved ? `, ${st.stars} stars` : ''}`}
                    >
                      <circle r="26" fill="transparent" />
                      {isNext && <circle r="22" className="tm-sys-pulse" />}
                      {big ? (
                        <rect x="-22" y="-14" width="44" height="28" rx="14" fill="#FBF8F1" stroke={INK} strokeWidth="5" />
                      ) : (
                        <circle r={lo ? 12 : 8} fill="#FBF8F1" stroke={lo ? INK : '#B9B1A2'} strokeWidth={lo ? 5 : 3.5} />
                      )}
                      {st?.solved && <path d="M-5 0.5 l3.5 3.5 l6.5 -7.5" stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />}
                      {isNext && <circle r="4.5" fill="#DB3026" />}
                      <text y="-26" textAnchor="middle" className="tm-sys-id">{l.id}</text>
                      {wrapWords(l.title).map((t, i) => <text key={i} y={36 + i * 16} textAnchor="middle" className="tm-sys-title">{t}</text>)}
                      {st?.solved && (
                        <g transform={`translate(-24 ${wrapWords(l.title).length > 1 ? 62 : 46})`}>
                          {[0, 1, 2].map((k) => <path key={k} transform={`translate(${k * 17} 0) scale(0.7)`} d="M10 1.8l2.5 5.3 5.8.7-4.3 4 1.1 5.7L10 14.6l-5.1 2.9L6 11.8 1.7 7.8l5.8-.7z" fill={k < st.stars ? '#E8A400' : 'none'} stroke={k < st.stars ? INK : '#B9B1A2'} strokeWidth="1.6" />)}
                        </g>
                      )}
                    </g>
                  );
                })}
              </g>
            );
          })}
          <g transform={`translate(40 ${L.H - 36})`} className="tm-sys-legend">
            <circle cx="8" cy="0" r="8" fill="#FBF8F1" stroke={INK} strokeWidth="4" /><text x="24" y="5">Station = mission</text>
            <rect x="164" y="-9" width="30" height="18" rx="9" fill="#FBF8F1" stroke={INK} strokeWidth="4" /><text x="204" y="5">Interchange = line finale</text>
            <circle cx="400" cy="0" r="8" fill="#DB3026" /><text x="416" y="5">You are here</text>
          </g>
        </svg>
        {hover && (
          <div className="tm-sys-tip" style={{ left: `${(hover.x / L.W) * 100}%`, top: `${(hover.y / L.H) * 100}%` }}>
            <b>{hover.l.title}</b>
            <span>{levelOpen(progress, hover.l) ? (progress.levels[hover.l.id]?.solved ? `Solved · ${progress.levels[hover.l.id].stars}★` : progress.saves[hover.l.id] ? 'In progress' : 'Open: tap to board') : 'Closed until the line before is finished'}</span>
            <em>{hover.l.lesson.title}</em>
          </div>
        )}
      </div>

      {/* Phones: one strip map per line */}
      <div className="tm-strips">
        {CHAPTERS.map((c) => {
          const open = chapterOpen(progress, c);
          return (
            <section key={c.id} className={`tm-strip${open ? '' : ' is-locked'}`} style={{ '--cc': c.color }}>
              <header><LineBullet n={c.n} color={open ? c.color : '#CFC8BA'} size={36} /><div><b>{c.name}</b><span>{c.era}</span></div><em>{open ? `${chapterSolved(progress, c)}/${c.levels.length}` : <Lock size={14} />}</em></header>
              <ol>
                {c.levels.map((l) => {
                  const lo = levelOpen(progress, l);
                  const st = progress.levels[l.id];
                  return (
                    <li key={l.id} className={`${st?.solved ? 'is-solved' : ''}${next?.id === l.id ? ' is-next' : ''}${l.big ? ' is-big' : ''}`}>
                      <button disabled={!lo} onClick={() => onOpen(l.id)}>
                        <span className="tm-strip-dot" />
                        <span className="tm-strip-id">{l.id}</span>
                        <span className="tm-strip-title">{l.title}</span>
                        {st?.solved && <Stars n={st.stars} size={11} />}
                        {next?.id === l.id && <span className="tm-strip-here">you are here</span>}
                      </button>
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}
      </div>
    </div>
  );
}

// A departure board for the next mission.
export function DepartureBoard({ progress, onOpen }) {
  const next = ALL_LEVELS.find((l) => levelOpen(progress, l) && !progress.levels[l.id]?.solved);
  const ch = next ? CHAPTERS[next.chapterN - 1] : null;
  const [tick, setTick] = useState(() => new Date());
  useEffect(() => { const id = setInterval(() => setTick(new Date()), 20000); return () => clearInterval(id); }, []);
  return (
    <div className="tm-dep">
      <div className="tm-dep-top"><span>Departures</span><span>{tick.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span></div>
      {next ? (
        <button className="tm-dep-row" onClick={() => onOpen(next.id)}>
          <LineBullet n={ch.n} color={ch.color} size={34} />
          <span className="tm-dep-dest"><b>{next.title}</b><small>{ch.name} · order {next.id}{progress.saves[next.id] ? ' · in progress' : ''}</small></span>
          <span className="tm-dep-go">Board <ArrowRight size={16} /></span>
        </button>
      ) : (
        <div className="tm-dep-row is-done"><span className="tm-dep-dest"><b>All lines restored</b><small>Chase 3 stars on any station, or play in the depot</small></span></div>
      )}
    </div>
  );
}

// ── Rulebook: every lesson the learner has reached ──
export function Codex({ progress, onOpen }) {
  const [q, setQ] = useState('');
  const query = q.trim().toLowerCase();
  return (
    <div className="tm-codex">
      <div className="tm-codex-head">
        <div>
          <div className="tm-kicker">Signal box rulebook</div>
          <h1 className="tm-page-title">Every lever you have unlocked</h1>
        </div>
        <input className="tm-input" placeholder="Search: rebase, stash, HEAD~…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the rulebook" />
      </div>
      {CHAPTERS.map((c) => {
        const ls = c.levels.filter((l) => levelOpen(progress, l)).filter((l) => !query || JSON.stringify(l.lesson).toLowerCase().includes(query));
        if (!ls.length) return null;
        return (
          <section key={c.id} className="tm-codex-ch" style={{ '--cc': c.color }}>
            <h2 className="tm-codex-ch-title"><LineBullet n={c.n} color={c.color} size={30} /> {c.name}</h2>
            <div className="tm-codex-grid">
              {ls.map((l) => (
                <article key={l.id} className="tm-codex-card">
                  <div className="tm-kicker">Order {l.id}</div>
                  <h3>{l.lesson.title}</h3>
                  {l.lesson.text.map((t, i) => <p key={i}><Rich text={t} /></p>)}
                  <div className="tm-cmd-table">
                    {l.lesson.cmds.map(([cmd, d]) => <div key={cmd} className="tm-cmd-row is-static"><code>{cmd}</code><span>{d}</span></div>)}
                  </div>
                  <button className="tm-link" onClick={() => onOpen(l.id)}>Replay order <ArrowRight size={13} /></button>
                </article>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

// ── Mission complete: a punched ticket ──
export function RestoredScene({ reward, level, chapter, onNext, onMap, onReplay, hasNext, sound }) {
  useEffect(() => {
    if (!sound) return undefined;
    const ts = Array.from({ length: reward.stars }, (_, i) => setTimeout(() => sfx.star(i), 700 + i * 320));
    const tb = reward.earned?.length ? setTimeout(() => sfx.badge(), 2000) : null;
    return () => { ts.forEach(clearTimeout); if (tb) clearTimeout(tb); };
  }, [reward, sound]);
  const { rankAfter, rankBefore } = reward;
  const rankedUp = rankAfter.index > rankBefore.index;
  const finale = level.big;
  const last = finale && chapter.n === CHAPTERS.length;
  return (
    <motion.div className="tm-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className={`tm-ticket${finale ? ' is-big' : ''}`} style={{ '--cc': chapter.color }} initial={{ y: 60, rotate: 4, opacity: 0 }} animate={{ y: 0, rotate: -1, opacity: 1 }} transition={{ type: 'spring', stiffness: 140, damping: 16 }} role="dialog" aria-label="Mission complete">
        <div className="tm-ticket-stub">
          <LineBullet n={chapter.n} color={chapter.color} size={58} />
          <div className="tm-ticket-stub-id">{level.id}</div>
          <div className="tm-ticket-stub-k">{chapter.name}</div>
          <div className="tm-ticket-barcode" aria-hidden="true">{Array.from({ length: 22 }, (_, i) => <i key={i} style={{ width: ((i * 7) % 4) + 1 }} />)}</div>
        </div>
        <div className="tm-ticket-main">
          <div className="tm-kicker">{last ? 'Network fully restored' : finale ? 'Line complete · next line open' : 'Service order complete'}</div>
          <h2 className="tm-ticket-title">{last ? 'The Prime Timeline is safe' : finale ? 'Terminus reached' : 'Line restored'}</h2>
          <p className="tm-ticket-sub">{level.title}</p>
          <div className="tm-ticket-holes"><Stars n={reward.stars} size={40} animate /></div>
          <div className="tm-ticket-grid">
            <div><span>XP</span><b>+<CountUp to={reward.gain} delay={700} /></b></div>
            <div><span>Moves</span><b>{reward.gitCmds}<small>/{reward.par} par</small></b></div>
            <div><span>Hints</span><b>{reward.revealed ? 'shown' : reward.hints}</b></div>
          </div>
          {reward.gain < reward.xp && <p className="tm-fine">Your best run already earned {reward.xp - reward.gain} XP here.</p>}
          <div className="tm-ticket-rank">
            <div className="tm-rank-line"><b>{rankedUp ? `Promoted: ${rankAfter.rank.name}` : rankAfter.rank.name}</b>{rankAfter.next && <span>{rankAfter.next.name} at {rankAfter.next.xp.toLocaleString()} XP</span>}</div>
            <div className="tm-meter"><motion.div initial={{ width: `${rankBefore.pct * 100}%` }} animate={{ width: `${rankAfter.pct * 100}%` }} transition={{ delay: 1, duration: 1 }} /></div>
          </div>
          {reward.earned?.length > 0 && (
            <div className="tm-ticket-pins">
              {reward.earned.map((b, i) => (
                <motion.div key={b.id} className="tm-pin-chip" initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 1.8 + i * 0.15, type: 'spring' }}><span className="tm-pin-mini">{b.icon}</span> {b.name} <em>+{b.xp}</em></motion.div>
              ))}
            </div>
          )}
          {last && <p className="tm-ticket-story">The signal box goes quiet. Somewhere on a closed line, the Revisionist's last commit fades to a ghost station. "Well done, dispatcher," says ECHO. "History runs on time again."</p>}
          {reward.stars < 3 && <p className="tm-fine">{reward.revealed ? 'Solve it on your own for full credit.' : reward.hints > 0 ? 'Finish without hints for 3 stars.' : `Finish in ${reward.par} move${reward.par > 1 ? 's' : ''} or fewer for 3 stars. Looking around (status, log, diff) is free.`}</p>}
          <div className="tm-ticket-actions">
            {hasNext && <button className="tm-btn tm-btn--go" onClick={onNext} autoFocus>{finale ? 'Next line' : 'Next stop'} <ArrowRight size={16} /></button>}
            <button className="tm-btn tm-btn--ghost" onClick={onMap}><MapIcon size={16} /> System map</button>
            {reward.stars < 3 && <button className="tm-btn tm-btn--ghost" onClick={onReplay}><RotateCcw size={16} /> Go for 3</button>}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

const KIND_COLOR = { Chapter: '#1D5FC9', Skill: '#DB3026', Habit: '#178A4C', Secret: '#16171B' };

export function BadgesModal({ progress, onClose }) {
  const kinds = ['Chapter', 'Skill', 'Habit', 'Secret'];
  return (
    <Modal onClose={onClose} title="Pins & ranks" wide>
      <p className="tm-fine">{Object.keys(progress.badges).length} of {BADGES.length} pins collected. Secret ones stay hidden until you earn them.</p>
      {kinds.map((k) => (
        <div key={k}>
          <div className="tm-section-label">{k === 'Chapter' ? 'Milestones' : k}</div>
          <div className="tm-pin-grid">
            {BADGES.filter((b) => b.kind === k).map((b) => {
              const got = !!progress.badges[b.id];
              const hidden = k === 'Secret' && !got;
              return (
                <div key={b.id} className={`tm-pin${got ? ' is-earned' : ''}`} style={{ '--k': KIND_COLOR[k] }}>
                  <div className="tm-pin-disc"><span>{hidden ? '?' : b.icon}</span></div>
                  <div className="tm-pin-name">{hidden ? '???' : b.name}</div>
                  <div className="tm-pin-how">{hidden ? 'Misbehave a little.' : b.how}</div>
                  <div className="tm-pin-xp">+{b.xp} XP</div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
      <div className="tm-section-label">Ranks</div>
      <div className="tm-ranks">
        {RANKS.map((r, i) => (
          <div key={r.name} className={`tm-rank${progress.xp >= r.xp ? ' is-earned' : ''}`}>
            <span className="tm-rank-n">{i + 1}</span><b>{r.name}</b><span>{r.xp.toLocaleString()} XP</span><span className="tm-faint">{r.perk}</span>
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
      <label className="tm-toggle"><input type="checkbox" checked={s.sound} onChange={(e) => api.setSetting('sound', e.target.checked)} />{s.sound ? <Volume2 size={16} /> : <VolumeX size={16} />} Sound effects</label>
      <label className="tm-toggle"><input type="checkbox" checked={s.motion} onChange={(e) => api.setSetting('motion', e.target.checked)} /><Sparkles size={16} /> Animations (trains, typing, map motion)</label>
      <div className="tm-divider" />
      <div className="tm-fine">Progress is saved in this browser only.</div>
      <button className={`tm-btn tm-btn--sm${confirm ? ' tm-btn--danger' : ' tm-btn--ghost'}`} onClick={() => { if (confirm) { api.resetAll(); onClose(); } else setConfirm(true); }}>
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
    <motion.div className="tm-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div className={`tm-modal${wide ? ' is-wide' : ''}`} initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 12, opacity: 0 }} onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <div className="tm-modal-head">
          <h2 className="tm-modal-title">{title}</h2>
          <button className="tm-icon" onClick={onClose} aria-label="Close"><X size={18} /></button>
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
    <div className="tm-toasts" aria-live="polite">
      <AnimatePresence>
        {events.slice(0, 3).map((e) => (
          <motion.div key={e.id} className="tm-toast" initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 60, opacity: 0 }} onClick={() => onDismiss(e.id)}>
            {e.type === 'badge' ? (
              <><div className="tm-pin-disc is-small"><span>{e.badge.icon}</span></div><div><div className="tm-kicker">New pin</div><div className="tm-toast-title">{e.badge.name}</div><div className="tm-fine">{e.badge.how} · +{e.badge.xp} XP</div></div></>
            ) : (
              <><Echo size={40} mood="happy" /><div><div className="tm-kicker">Promotion</div><div className="tm-toast-title">{e.rank.name}</div><div className="tm-fine">{e.rank.perk}</div></div></>
            )}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
