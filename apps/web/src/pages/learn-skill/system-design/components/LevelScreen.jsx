import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Rocket, Square, Lightbulb, BookOpen, RotateCcw, Gauge, AlertTriangle, Timer, DollarSign, Activity, Check, X as XIcon, ArrowRight, Map as MapIcon, Wrench } from 'lucide-react';
import Board, { ICONS, NW, NH, W, H } from './Board.jsx';
import Inspector from './Inspector.jsx';
import { TYPES, graphCost, defaultCfg } from '../engine/catalog.js';
import { createSim, summarize, trafficAt, fmtPct, fmtRps } from '../engine/sim.js';
import { ACTS } from '../data/levels.js';
import { Stars, CountUp, Avatar } from './Bits.jsx';
import { sfx } from '../../sql/audio.js';

function previewTick(graph, level) {
  const spikesOnly = { ...level, events: level.events.filter((e) => e.kind === 'spike') };
  let peakT = 0;
  for (let t = 0; t < level.duration; t += 1) if (trafficAt(spikesOnly, t) > trafficAt(spikesOnly, peakT)) peakT = t;
  try { return createSim(graph, spikesOnly, { preview: true }).step(peakT); } catch { return null; }
}

function Spark({ values, goal, color = '#3BE8FF', max }) {
  const w = 120; const h = 34;
  const top = Math.max(max ?? 0, goal ? goal * 1.4 : 0, ...values.map((v) => (Number.isFinite(v) ? v : 0)), 1e-9);
  const pts = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * w},${h - (Math.min(top, Number.isFinite(v) ? v : top) / top) * (h - 2) - 1}`).join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="hg-spark" preserveAspectRatio="none">
      {goal != null && <line x1="0" x2={w} y1={h - (goal / top) * (h - 2) - 1} y2={h - (goal / top) * (h - 2) - 1} className="hg-spark-goal" />}
      {values.length > 1 && <polyline points={pts} fill="none" stroke={color} strokeWidth="1.8" vectorEffect="non-scaling-stroke" />}
    </svg>
  );
}

const withDefaults = (g) => ({ ...g, nodes: g.nodes.map((n) => ({ ...n, cfg: { ...defaultCfg(n.type), ...n.cfg } })) });

function freeSpot(graph) {
  const taken = (x, y) => graph.nodes.some((n) => Math.abs(n.x - x) < NW + 10 && Math.abs(n.y - y) < NH + 14);
  for (const y of [250, 140, 360, 40, 460]) {
    for (const x of [560, 420, 700, 280, 840, 160]) if (!taken(x, y)) return { x: Math.min(W - NW, x), y: Math.min(H - NH, y) };
  }
  return { x: 400 + Math.round(Math.random() * 200), y: 200 + Math.round(Math.random() * 150) };
}

export default function LevelScreen({ level, api, onExit, onNext, hasNext, sound, motionOn }) {
  const { progress } = api;
  const act = ACTS[level.act - 1];
  const [graph, setGraphState] = useState(() => withDefaults(progress.boards[level.id] || level.start));
  const [selected, setSelected] = useState(null);
  const [phase, setPhase] = useState('design'); // design | running | done
  const [ticks, setTicks] = useState([]);
  const [speed, setSpeed] = useState(1);
  const [result, setResult] = useState(null);
  const [toast, setToast] = useState('');
  const [banner, setBanner] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [showBrief, setShowBrief] = useState(() => typeof window === 'undefined' || window.innerWidth > 980);
  const ticksRef = useRef([]);
  const simRef = useRef(null);
  const hintsUsed = progress.hints[level.id] || 0;
  const best = progress.levels[level.id];

  // save the board a moment after the player stops editing
  const saveTimer = useRef(null);
  const setGraph = useCallback((g, opts = {}) => {
    setGraphState(g);
    if (opts.transient) return;
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => api.saveBoard(level.id, g), 400);
  }, [api, level.id]);
  useEffect(() => () => clearTimeout(saveTimer.current), []);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(''), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const preview = useMemo(() => previewTick(graph, level), [graph, level]);
  const cost = graphCost(graph);
  const live = phase === 'design' ? preview : ticks[ticks.length - 1] || null;

  const finish = useCallback(() => {
    const all = ticksRef.current;
    const summary = summarize(all, level);
    const reward = api.recordLaunch(level.id, summary, graph);
    setResult({ summary, reward });
    setPhase('done');
    if (sound) {
      if (summary.pass) { for (let i = 0; i < summary.stars; i += 1) setTimeout(() => sfx.star(i), 500 + i * 300); if (reward.earned?.length) setTimeout(() => sfx.badge(), 1600); } else sfx.wrong();
    }
  }, [api, graph, level, sound]);

  const finishRef = useRef(finish);
  finishRef.current = finish;
  const soundRef = useRef(sound);
  soundRef.current = sound;
  useEffect(() => {
    if (phase !== 'running') return undefined;
    const id = setInterval(() => {
      const sim = simRef.current;
      const t = ticksRef.current.length;
      if (!sim || t >= sim.duration) { clearInterval(id); finishRef.current(); return; }
      const r = sim.step(t);
      ticksRef.current = [...ticksRef.current, r];
      setTicks(ticksRef.current);
      const ev = level.events.find((e) => e.at === t);
      if (ev) { setBanner(ev); if (soundRef.current) (ev.kind === 'spike' ? sfx.pin() : sfx.error()); setTimeout(() => setBanner((b) => (b === ev ? null : b)), 2600); }
    }, 380 / speed);
    return () => clearInterval(id);
  }, [phase, speed, level.events]);

  const launch = () => {
    setSelected(null);
    setResult(null);
    simRef.current = createSim(graph, level);
    ticksRef.current = [];
    setTicks([]);
    setPhase('running');
    if (sound) sfx.run();
  };
  const stop = () => { setPhase('design'); setTicks([]); ticksRef.current = []; };
  const backToDesign = () => { setResult(null); setPhase('design'); setTicks([]); ticksRef.current = []; };

  const addNode = (type) => {
    if (phase !== 'design') return;
    const spot = freeSpot(graph);
    const id = `${type}-${Date.now().toString(36)}`;
    const cfg = defaultCfg(type);
    setGraph({ ...graph, nodes: [...graph.nodes, { id, type, ...spot, cfg }] });
    setSelected({ node: id });
    if (sound) sfx.key();
  };

  const resetBoard = () => {
    if (!confirmReset) { setConfirmReset(true); setTimeout(() => setConfirmReset(false), 2500); return; }
    setConfirmReset(false);
    setGraphState(withDefaults(level.start));
    api.resetBoard(level.id);
    setSelected(null);
  };

  const g = level.goals;
  const series = (f) => ticks.map(f);
  const lastP95 = live ? (() => { const d = [...live.dist.entries()].sort((a, b) => a[0] - b[0]); const tot = d.reduce((s, [, w]) => s + w, 0); let acc = 0; for (const [l, w] of d) { acc += w; if (acc >= tot * 0.95) return l; } return 0; })() : 0;
  const lastErr = live ? live.errors / Math.max(1, live.offered - live.blocked) : 0;
  const selInfo = selected?.node && live?.nodes?.[selected.node];
  const elapsed = ticks.length;

  return (
    <div className="hg-level" style={{ '--act': act.color }}>
      <div className="hg-level-top">
        <button className="hg-btn hg-btn--ghost hg-btn--small" onClick={onExit}><ArrowLeft size={14} /> Roadmap</button>
        <div className="hg-level-titles">
          <div className="hg-kicker">{act.name} · {level.boss ? 'Boss level' : `Level ${level.id}`}</div>
          <h1 className="hg-level-title">{level.title}</h1>
        </div>
        <div className="hg-goals">
          <span className="hg-goal"><AlertTriangle size={13} /> errors ≤ {fmtPct(g.err)}</span>
          <span className="hg-goal"><Gauge size={13} /> p95 ≤ {g.p95} ms</span>
          {g.stale != null && <span className="hg-goal">{g.stale === 0 ? 'no stale reads' : `stale ≤ ${fmtPct(g.stale)}`}</span>}
          {g.delay != null && <span className="hg-goal"><Timer size={13} /> writes ≤ {g.delay}s late</span>}
          <span className="hg-goal hg-goal--money"><DollarSign size={13} /> ★★ ≤ ${level.budget.toLocaleString()} · ★★★ ≤ ${level.lean.toLocaleString()}</span>
        </div>
      </div>

      <div className="hg-level-grid">
        <aside className={`hg-brief${showBrief ? '' : ' is-collapsed'}`}>
          <button className="hg-brief-toggle" onClick={() => setShowBrief((s) => !s)}>{showBrief ? 'Hide briefing' : 'Show briefing'}</button>
          <div className="hg-chat">
            {level.brief.map((line, i) => (
              <motion.div key={i} className="hg-msg" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.5 }}>
                {i === 0 && <div className="hg-msg-who"><Avatar /> Maya <span className="hg-dim">co-founder</span></div>}
                <p>{line}</p>
              </motion.div>
            ))}
          </div>
          <div className="hg-concept">
            <div className="hg-concept-label"><BookOpen size={13} /> Concept</div>
            <h3>{level.concept.title}</h3>
            <p>{level.concept.body}</p>
            <div className="hg-tip"><b>Interview tip</b> {level.concept.tip}</div>
          </div>
          {level.events.length > 0 && (
            <div className="hg-events">
              <div className="hg-concept-label"><Activity size={13} /> On the schedule</div>
              {level.events.map((e, i) => <div key={i} className="hg-event-row"><span className="hg-mono">t+{e.at}s</span> {e.label}</div>)}
            </div>
          )}
          <div className="hg-hints">
            {level.hints.slice(0, hintsUsed).map((h, i) => <div key={i} className="hg-hint"><Lightbulb size={14} /> {h}</div>)}
            {hintsUsed < level.hints.length && (
              <button className="hg-btn hg-btn--small hg-btn--ghost" onClick={() => api.useHint(level.id)}>
                <Lightbulb size={14} /> {hintsUsed ? 'Another hint' : 'Get a hint'} <span className="hg-dim">−15% XP</span>
              </button>
            )}
          </div>
        </aside>

        <section className="hg-stage">
          <div className="hg-metrics">
            <div className="hg-metric">
              <div className="hg-metric-label">Traffic</div>
              <div className="hg-metric-val">{fmtRps(live?.offered || 0)}<small>req/s</small></div>
              {phase !== 'design' ? <Spark values={series((t) => t.offered)} color="#AFEA00" /> : <div className="hg-metric-note">at peak</div>}
            </div>
            <div className={`hg-metric${lastP95 > g.p95 ? ' is-bad' : ''}`}>
              <div className="hg-metric-label">p95 latency</div>
              <div className="hg-metric-val">{Math.round(lastP95)}<small>ms</small></div>
              {phase !== 'design' ? <Spark values={series((t) => { const d = [...t.dist.entries()].sort((a, b) => a[0] - b[0]); const tot = d.reduce((s, [, w]) => s + w, 0); let acc = 0; for (const [l, w] of d) { acc += w; if (acc >= tot * 0.95) return l; } return 0; })} goal={g.p95} color="#3BE8FF" /> : <div className="hg-metric-note">goal {g.p95} ms</div>}
            </div>
            <div className={`hg-metric${lastErr > g.err ? ' is-bad' : ''}`}>
              <div className="hg-metric-label">Errors</div>
              <div className="hg-metric-val">{fmtPct(lastErr)}</div>
              {phase !== 'design' ? <Spark values={series((t) => t.errors / Math.max(1, t.offered - t.blocked))} goal={g.err} color="#FF4D6D" max={0.05} /> : <div className="hg-metric-note">goal ≤ {fmtPct(g.err)}</div>}
            </div>
            <div className={`hg-metric${(live?.cost ?? cost) > level.budget ? ' is-warn' : ''}`}>
              <div className="hg-metric-label">Monthly bill</div>
              <div className="hg-metric-val">${Math.round(phase === 'design' ? cost : live?.cost || cost).toLocaleString()}</div>
              <div className="hg-metric-note">{phase === 'design' ? `budget $${level.budget.toLocaleString()}` : 'live, with autoscaling'}</div>
            </div>
            {g.stale != null && (
              <div className={`hg-metric${live && live.reads && live.stale / live.reads > g.stale ? ' is-bad' : ''}`}>
                <div className="hg-metric-label">Stale reads</div>
                <div className="hg-metric-val">{fmtPct(live && live.reads ? live.stale / live.reads : 0)}</div>
                <div className="hg-metric-note">{g.stale === 0 ? 'must be 0' : `goal ≤ ${fmtPct(g.stale)}`}</div>
              </div>
            )}
            {g.delay != null && (
              <div className={`hg-metric${live && live.delay > g.delay ? ' is-bad' : ''}`}>
                <div className="hg-metric-label">Write backlog</div>
                <div className="hg-metric-val">{live && Number.isFinite(live.delay) ? live.delay.toFixed(1) : '∞'}<small>s</small></div>
                <div className="hg-metric-note">goal ≤ {g.delay}s</div>
              </div>
            )}
          </div>

          <div className="hg-stage-bar">
            <span className={`hg-mode${phase === 'design' ? '' : ' is-live'}`}>
              {phase === 'design' ? 'Preview at peak traffic' : phase === 'running' ? `LIVE · second ${elapsed} of ${level.duration}` : 'Launch complete'}
            </span>
            {phase === 'running' && <div className="hg-progress"><div style={{ width: `${(elapsed / level.duration) * 100}%` }} /></div>}
            <span className="hg-legend"><i className="k-static" />static <i className="k-read" />read <i className="k-write" />write <i className="k-async" />queued <i className="k-err" />dropped</span>
          </div>

          <div className="hg-board-wrap">
            <Board graph={graph} onChange={setGraph} selected={selected} onSelect={setSelected} tick={live} running={phase !== 'design'} regions={!!level.regions} onToast={setToast} motionOn={motionOn} />
            <AnimatePresence>
              {banner && (
                <motion.div key={banner.label} className={`hg-banner${banner.kind === 'spike' ? ' is-spike' : ''}`} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
                  {banner.kind === 'spike' ? '📈' : banner.kind === 'partition' ? '✂️' : '💥'} {banner.label}
                </motion.div>
              )}
              {toast && <motion.div className="hg-toast-inline" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>{toast}</motion.div>}
            </AnimatePresence>
          </div>

          <div className="hg-dock">
            <div className="hg-palette">
              {level.palette.length === 0 && <span className="hg-dim hg-small">No new parts in this level. Wire up what you have.</span>}
              {level.palette.map((t) => {
                const T = TYPES[t];
                const Icon = ICONS[t];
                const price = T.sizes ? T.sizes.S.cost : T.unitCost || T.cost;
                return (
                  <button key={t} className="hg-part" style={{ '--c': T.color }} disabled={phase !== 'design'} onClick={() => addNode(t)} title={T.blurb}>
                    <Icon size={16} /><span>{T.label}</span><small>${price}</small>
                  </button>
                );
              })}
            </div>
            <div className="hg-actions">
              {phase === 'design' && <button className="hg-btn hg-btn--ghost hg-btn--small" onClick={resetBoard}><RotateCcw size={14} /> {confirmReset ? 'Click again to reset' : 'Reset'}</button>}
              {phase === 'running' && (
                <>
                  <div className="hg-seg hg-seg--speed">{[1, 2, 4].map((s) => <button key={s} className={speed === s ? 'is-on' : ''} onClick={() => setSpeed(s)}>{s}×</button>)}</div>
                  <button className="hg-btn hg-btn--small" onClick={stop}><Square size={14} /> Stop</button>
                </>
              )}
              {phase !== 'running' && (
                <button className="hg-btn hg-btn--launch" onClick={phase === 'done' ? backToDesign : launch}>
                  {phase === 'done' ? <><Wrench size={16} /> Edit design</> : <><Rocket size={16} /> Launch</>}
                </button>
              )}
            </div>
          </div>
        </section>

        <aside className="hg-side">
          {selected ? (
            <Inspector graph={graph} selected={selected} onChange={setGraph} onSelect={setSelected} running={phase !== 'design'} regions={!!level.regions} info={selInfo} />
          ) : (
            <div className="hg-inspector hg-inspector--empty">
              <div className="hg-insp-title">Your design</div>
              <p className="hg-dim hg-small">Select a block to size it and change its settings. Drag a block's glowing dot onto another block to connect them. Select a connection to remove it.</p>
              <div className="hg-sumrow"><span>Parts</span><b>{graph.nodes.length}</b></div>
              <div className="hg-sumrow"><span>Connections</span><b>{graph.edges.length}</b></div>
              <div className="hg-sumrow"><span>Monthly bill</span><b className={cost > level.budget ? 'is-warn' : ''}>${cost.toLocaleString()}</b></div>
              {best?.done && <div className="hg-sumrow"><span>Best result</span><b><Stars n={best.stars} size={14} /> ${best.bestCost?.toLocaleString()}</b></div>}
              {preview && Object.keys(preview.reasons).length > 0 && (
                <div className="hg-preview-warn">
                  <div className="hg-concept-label"><AlertTriangle size={13} /> At peak, before any surprises</div>
                  {Object.entries(preview.reasons).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([why, amt]) => (
                    <div key={why} className="hg-small">{why} <span className="hg-dim">({fmtPct(amt / Math.max(1, preview.offered - preview.blocked))})</span></div>
                  ))}
                </div>
              )}
            </div>
          )}
        </aside>
      </div>

      <AnimatePresence>
        {result && phase === 'done' && (
          <Results key="res" level={level} result={result} onRetry={backToDesign} onNext={onNext} hasNext={hasNext} onExit={onExit} graph={graph} />
        )}
      </AnimatePresence>
    </div>
  );
}

function Results({ level, result, onRetry, onNext, hasNext, onExit, graph }) {
  const { summary: s, reward } = result;
  const pass = s.pass;
  const worst = Object.entries(s.peakU).sort((a, b) => b[1] - a[1])[0];
  const worstNode = worst && graph.nodes.find((n) => n.id === worst[0]);
  const rankedUp = reward.rankAfter.index > reward.rankBefore.index;
  return (
    <motion.div className="hg-modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className={`hg-results${pass ? ' is-pass' : ' is-fail'}`} initial={{ y: 30, scale: 0.96, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} role="dialog" aria-label="Launch results">
        <div className="hg-results-head">
          <div className="hg-kicker">{level.title}</div>
          <h2>{pass ? (level.boss ? 'You aced it.' : 'Launch survived!') : 'Outage.'}</h2>
          {pass ? <Stars n={s.stars} size={38} animate /> : <p className="hg-dim">Every great company has had one. Read the postmortem, change the design, launch again.</p>}
        </div>
        <div className="hg-checks">
          {s.checks.map((c) => (
            <div key={c.id} className={`hg-check${c.ok ? ' is-ok' : ' is-bad'}`}>{c.ok ? <Check size={15} /> : <XIcon size={15} />}<span>{c.label}</span><b>{c.value}</b></div>
          ))}
          <div className={`hg-check${s.cost <= level.lean ? ' is-ok' : s.cost <= level.budget ? ' is-mid' : ' is-bad'}`}>
            <DollarSign size={15} /><span>Bill: ★★ ≤ ${level.budget.toLocaleString()}, ★★★ ≤ ${level.lean.toLocaleString()}</span><b>${s.cost.toLocaleString()}/mo</b>
          </div>
        </div>
        {!pass && (
          <div className="hg-postmortem">
            <div className="hg-concept-label"><AlertTriangle size={13} /> Postmortem</div>
            {s.reasons.slice(0, 3).map((r) => <div key={r.why}>{r.why} <span className="hg-dim">({fmtPct(r.share)} of requests)</span></div>)}
            {worstNode && worst[1] > 1 && <div>Hottest part: {TYPES[worstNode.type].label} peaked at {Math.round(worst[1] * 100)}% load.</div>}
            {!s.reasons.length && s.checks.find((c) => !c.ok && c.id === 'p95') && <div>Nothing failed, but too many requests were slow. Look at what the slowest 5% have in common.</div>}
          </div>
        )}
        {pass && (
          <>
            <div className="hg-results-xp">
              <span className="hg-xp-plus">+<CountUp to={reward.gain} delay={600} /> XP</span>
              {reward.gain < reward.xp && <span className="hg-dim"> (best run already paid {reward.xp - reward.gain})</span>}
              {reward.hints > 0 && <span className="hg-dim"> · {reward.hints} hint{reward.hints > 1 ? 's' : ''}</span>}
              <span className="hg-dim"> · {rankedUp ? `Promoted to ${reward.rankAfter.rank.name}!` : reward.rankAfter.rank.name}</span>
            </div>
            {reward.earned?.length > 0 && (
              <div className="hg-results-badges">
                {reward.earned.map((b, i) => (
                  <motion.div key={b.id} className="hg-badge-chip" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 1.2 + i * 0.15, type: 'spring' }}>{b.icon} {b.name} <span className="hg-dim">+{b.xp}</span></motion.div>
                ))}
              </div>
            )}
            <p className="hg-debrief">{level.debrief}</p>
            {s.stars < 3 && <p className="hg-dim hg-small">Bring the bill under ${level.lean.toLocaleString()} for 3 stars.</p>}
          </>
        )}
        <div className="hg-results-actions">
          {pass && hasNext && <button className="hg-btn hg-btn--launch" onClick={onNext} autoFocus>Next level <ArrowRight size={16} /></button>}
          <button className={`hg-btn${pass ? '' : ' hg-btn--launch'}`} onClick={onRetry}><Wrench size={15} /> {pass ? 'Improve design' : 'Fix the design'}</button>
          <button className="hg-btn hg-btn--ghost" onClick={onExit}><MapIcon size={15} /> Roadmap</button>
        </div>
      </motion.div>
    </motion.div>
  );
}
