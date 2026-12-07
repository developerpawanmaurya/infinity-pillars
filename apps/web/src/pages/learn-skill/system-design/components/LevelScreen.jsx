// One work order. The player patches modules together on the rack, reads the
// bench-test needles, then goes live: a 40-second launch with surprises,
// logged on a teleprinter and traced by a chart recorder. A printed receipt
// grades the run, and only a solved order unlocks the lesson behind it.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Board, { NW, NH, W, H, FACE, Glyph } from './Board.jsx';
import Inspector from './Inspector.jsx';
import { TYPES, SIZES, graphCost, defaultCfg } from '../engine/catalog.js';
import { createSim, summarize, trafficAt, percentile, fmtPct, fmtRps } from '../engine/sim.js';
import { ACTS, LEVELS } from '../data/levels.js';
import { Stars, CountUp, Avatar, Dial, Screws, Led } from './Bits.jsx';
import { sfx } from '../../sql/audio.js';

function previewTick(graph, level) {
  const spikesOnly = { ...level, events: level.events.filter((e) => e.kind === 'spike') };
  let peakT = 0;
  for (let t = 0; t < level.duration; t += 1) if (trafficAt(spikesOnly, t) > trafficAt(spikesOnly, peakT)) peakT = t;
  try { return createSim(graph, spikesOnly, { preview: true }).step(peakT); } catch { return null; }
}

const withDefaults = (g) => ({ ...g, nodes: g.nodes.map((n) => ({ ...n, cfg: { ...defaultCfg(n.type), ...n.cfg } })) });
const errOf = (t) => (t ? t.errors / Math.max(1, t.offered - t.blocked) : 0);
const p95Of = (t) => (t ? percentile(t.dist, 0.95) : 0);

function freeSpot(graph) {
  const taken = (x, y) => graph.nodes.some((n) => Math.abs(n.x - x) < NW + 14 && Math.abs(n.y - y) < NH + 18);
  for (const y of [250, 140, 370, 40, 460]) {
    for (const x of [560, 420, 700, 280, 840, 160]) if (!taken(x, y)) return { x: Math.min(W - NW - 10, x), y: Math.min(H - NH - 10, y) };
  }
  return { x: 400 + Math.round(Math.random() * 200), y: 200 + Math.round(Math.random() * 150) };
}

const EVENT_TAG = { spike: 'SURGE', kill: 'FAILURE', partition: 'PARTITION' };

// Teleprinter lines for what just happened in this second.
function logLines(level, t, r, prev, summaryTop) {
  const out = [];
  const g = level.goals;
  if (t === 0) out.push({ t, kind: 'go', text: `GO LIVE. ${fmtRps(level.traffic.peak)} REQ/S EXPECTED` });
  for (const e of level.events) if (e.at === t) out.push({ t, kind: 'event', text: `${EVENT_TAG[e.kind]}: ${e.label.toUpperCase()}` });
  const e1 = errOf(r); const e0 = prev ? errOf(prev) : 0;
  if (e1 > g.err && !(e0 > g.err)) out.push({ t, kind: 'bad', text: `ERRORS ${fmtPct(e1)}. ${summaryTop(r)}` });
  if (prev && e0 > g.err && e1 <= g.err) out.push({ t, kind: 'ok', text: 'ERRORS BACK UNDER LIMIT' });
  const p1 = p95Of(r); const p0 = prev ? p95Of(prev) : 0;
  if (p1 > g.p95 && !(p0 > g.p95) && e1 <= g.err) out.push({ t, kind: 'warn', text: `SLOW: P95 ${Math.round(p1)} MS` });
  if (g.delay != null && r.delay > g.delay && !(prev && prev.delay > g.delay)) out.push({ t, kind: 'warn', text: `WRITE BACKLOG ${Number.isFinite(r.delay) ? `${r.delay.toFixed(0)} S` : 'NOT DRAINING'}` });
  if (g.stale != null && r.reads && r.stale / r.reads > g.stale && !(prev && prev.reads && prev.stale / prev.reads > g.stale)) out.push({ t, kind: 'bad', text: `STALE READS ${fmtPct(r.stale / r.reads)}` });
  return out;
}
const topReason = (r) => {
  const e = Object.entries(r.reasons || {}).sort((a, b) => b[1] - a[1])[0];
  return e ? e[0].toUpperCase() : '';
};

function ChartRecorder({ ticks, level, peak }) {
  const w = 600; const h = 112; const D = level.duration;
  const g = level.goals;
  const x = (t) => (t / Math.max(1, D - 1)) * w;
  const line = (f) => ticks.map((tk, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${(h - 6 - Math.min(1, Math.max(0, f(tk))) * (h - 14)).toFixed(1)}`).join(' ');
  const errMax = Math.max(g.err * 4, 0.02);
  const latMax = g.p95 * 2;
  const pen = ticks.length ? x(ticks.length - 1) : 0;
  return (
    <div className="hg-recorder">
      <div className="hg-recorder-head">
        <span>CHART RECORDER</span>
        <span className="hg-recorder-key"><i className="k-traffic" />traffic <i className="k-lat" />p95 <i className="k-err" />errors</span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="hg-recorder-paper">
        {level.events.map((e, i) => (ticks.length > e.at ? <g key={i}><line x1={x(e.at)} x2={x(e.at)} y1={0} y2={h} className="hg-rec-event" /><text x={x(e.at) + 3} y={11} className="hg-rec-event-label">{EVENT_TAG[e.kind]}</text></g> : null))}
        <line x1="0" x2={w} y1={h - 6 - 0.5 * (h - 14)} y2={h - 6 - 0.5 * (h - 14)} className="hg-rec-goal" />
        {ticks.length > 1 && (
          <>
            <path d={line((tk) => tk.offered / peak)} className="hg-rec-traffic" />
            <path d={line((tk) => p95Of(tk) / latMax)} className="hg-rec-lat" />
            <path d={line((tk) => errOf(tk) / errMax)} className="hg-rec-err" />
          </>
        )}
        {ticks.length > 0 && <line x1={pen} x2={pen} y1={0} y2={h} className="hg-rec-pen" />}
      </svg>
      <div className="hg-recorder-foot"><span>T+0</span><span>dashed line = the limit for p95 and errors</span><span>T+{D}s</span></div>
    </div>
  );
}

function Teleprinter({ lines, phase }) {
  const ref = useRef(null);
  useEffect(() => { if (ref.current) ref.current.scrollTop = ref.current.scrollHeight; }, [lines.length]);
  return (
    <div className="hg-teleprinter">
      <div className="hg-recorder-head"><span>INCIDENT LOG</span><Led state={phase === 'running' ? 'green' : 'off'} size={7} /></div>
      <div className="hg-tele-paper" ref={ref} aria-live="polite">
        {lines.length === 0 && <div className="hg-tele-line is-dim">PAPER LOADED. WAITING FOR LAUNCH.</div>}
        {lines.map((l, i) => (
          <div key={i} className={`hg-tele-line is-${l.kind}`}><span>T+{String(l.t).padStart(2, '0')}</span>{l.text}</div>
        ))}
        {phase === 'running' && <span className="hg-tele-caret" />}
      </div>
    </div>
  );
}

// Which parts are new in this work order (for the "NEW" stamp on the crate).
function newParts(level) {
  const prev = LEVELS[level.index - 1];
  if (!prev) return new Set();
  const seen = new Set([...prev.palette, ...prev.start.nodes.map((n) => n.type)]);
  for (const l of LEVELS.slice(0, level.index)) for (const p of l.palette) seen.add(p);
  return new Set(level.palette.filter((p) => !seen.has(p)));
}

function SpecSheet({ type }) {
  const T = TYPES[type];
  return (
    <div className="hg-spec">
      <div className="hg-spec-head" style={{ '--face': FACE[type].bg, '--ink': FACE[type].ink }}><Glyph type={type} size={14} /> {T.label}</div>
      <p>{T.blurb}</p>
      {T.sizes && (
        <table>
          <tbody>
            <tr><th>size</th>{SIZES.filter((s) => T.sizes[s]).map((s) => <td key={s}>{s}</td>)}</tr>
            <tr><th>{type === 'cache' ? 'hits' : type === 'app' ? 'req/s' : 'units/s'}</th>{SIZES.filter((s) => T.sizes[s]).map((s) => <td key={s}>{T.sizes[s].cap ? fmtRps(T.sizes[s].cap) : `${Math.round(T.sizes[s].hit * 100)}%`}</td>)}</tr>
            <tr><th>$/mo</th>{SIZES.filter((s) => T.sizes[s]).map((s) => <td key={s}>{T.sizes[s].cost}</td>)}</tr>
          </tbody>
        </table>
      )}
      {!T.sizes && (T.cost || T.unitCost) && <div className="hg-spec-price">${T.cost || T.unitCost}/mo{T.unitCost ? ' each' : ''}{T.cap ? ` · up to ${fmtRps(T.cap)}/s` : ''}</div>}
    </div>
  );
}

export default function LevelScreen({ level, api, onExit, onNext, hasNext, sound, motionOn }) {
  const { progress } = api;
  const act = ACTS[level.act - 1];
  const [graph, setGraphState] = useState(() => withDefaults(progress.boards[level.id] || level.start));
  const [selected, setSelected] = useState(null);
  const [phase, setPhase] = useState('design'); // design | running | done
  const [ticks, setTicks] = useState([]);
  const [log, setLog] = useState([]);
  const [speed, setSpeed] = useState(1);
  const [result, setResult] = useState(null);
  const [toast, setToast] = useState('');
  const [flash, setFlash] = useState(null);
  const [shake, setShake] = useState(0);
  const [tab, setTab] = useState('order');
  const [confirmReset, setConfirmReset] = useState(false);
  const ticksRef = useRef([]);
  const simRef = useRef(null);
  const hintsUsed = progress.hints[level.id] || 0;
  const best = progress.levels[level.id];
  const solved = !!best?.done;
  const fresh = useMemo(() => newParts(level), [level]);

  const saveTimer = useRef(null);
  const setGraph = useCallback((g, opts = {}) => {
    setGraphState(g);
    if (opts.plugged && sound) sfx.pin();
    if (opts.transient) return;
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => api.saveBoard(level.id, g), 400);
  }, [api, level.id, sound]);
  useEffect(() => () => clearTimeout(saveTimer.current), []);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(''), 3400);
    return () => clearTimeout(t);
  }, [toast]);

  const preview = useMemo(() => previewTick(graph, level), [graph, level]);
  const cost = graphCost(graph);
  const live = phase === 'design' ? preview : ticks[ticks.length - 1] || null;
  const peakTraffic = useMemo(() => {
    let m = 0;
    for (let t = 0; t < level.duration; t += 1) m = Math.max(m, trafficAt(level, t));
    return m * 1.15;
  }, [level]);

  const finish = useCallback(() => {
    const all = ticksRef.current;
    const summary = summarize(all, level);
    const reward = api.recordLaunch(level.id, summary, graph);
    setLog((l) => [...l, { t: level.duration, kind: summary.pass ? 'ok' : 'bad', text: summary.pass ? 'LAUNCH COMPLETE. PRINTING REPORT' : 'LAUNCH FAILED. PRINTING POSTMORTEM' }]);
    setTimeout(() => { setResult({ summary, reward }); setPhase('done'); }, 650);
    if (sound) {
      if (summary.pass) { for (let i = 0; i < summary.stars; i += 1) setTimeout(() => sfx.star(i), 1500 + i * 350); if (reward.earned?.length) setTimeout(() => sfx.badge(), 2600); } else setTimeout(() => sfx.wrong(), 700);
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
      const prev = ticksRef.current[t - 1];
      ticksRef.current = [...ticksRef.current, r];
      setTicks(ticksRef.current);
      const lines = logLines(level, t, r, prev, topReason);
      if (lines.length) setLog((l) => [...l, ...lines]);
      const ev = level.events.find((e) => e.at === t);
      if (ev) {
        setFlash(ev);
        if (ev.kind !== 'spike') setShake((s) => s + 1);
        if (soundRef.current) (ev.kind === 'spike' ? sfx.pin() : sfx.error());
        setTimeout(() => setFlash((b) => (b === ev ? null : b)), 2200);
      }
    }, 360 / speed);
    return () => clearInterval(id);
  }, [phase, speed, level]);

  const launch = () => {
    setSelected(null);
    setResult(null);
    simRef.current = createSim(graph, level);
    ticksRef.current = [];
    setTicks([]);
    setLog([]);
    setPhase('running');
    if (sound) sfx.run();
  };
  const stop = () => {
    const t = ticksRef.current.length;
    setPhase('design'); setTicks([]); ticksRef.current = [];
    setLog((l) => [...l, { t, kind: 'warn', text: 'ABORTED BY OPERATOR' }]);
  };
  const backToDesign = () => { setResult(null); setPhase('design'); setTicks([]); ticksRef.current = []; };

  const addNode = (type) => {
    if (phase !== 'design') return;
    const spot = freeSpot(graph);
    const id = `${type}-${Date.now().toString(36)}`;
    setGraph({ ...graph, nodes: [...graph.nodes, { id, type, ...spot, cfg: defaultCfg(type) }] });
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
  const lastP95 = p95Of(live);
  const lastErr = errOf(live);
  const shownCost = Math.round(phase === 'design' ? cost : live?.cost || cost);
  const selInfo = selected?.node && live?.nodes?.[selected.node];
  const elapsed = ticks.length;
  const wob = phase === 'running' ? Math.sin(elapsed * 7.3) * 1.4 : 0;
  const staleNow = live && live.reads ? live.stale / live.reads : 0;
  const benchIssues = preview ? Object.entries(preview.reasons).sort((a, b) => b[1] - a[1]).slice(0, 3) : [];
  const partsOnRig = [...new Set([...graph.nodes.map((n) => n.type), ...level.palette])].filter((t) => t !== 'users');

  return (
    <div className="hg-level" style={{ '--act': act.color }}>
      <div className="hg-level-head">
        <button className="hg-btn hg-btn--ghost hg-btn--small" onClick={onExit}>← Machine room</button>
        <div className="hg-level-titles">
          <div className="hg-kicker">{act.name} · {level.boss ? 'Final interview' : `Work order ${level.id}`}</div>
          <h1 className="hg-level-title">{level.title}</h1>
        </div>
        <div className="hg-specs" aria-label="Pass conditions">
          <span className="hg-spec-tag">errors ≤ {fmtPct(g.err)}</span>
          <span className="hg-spec-tag">p95 ≤ {g.p95} ms</span>
          {g.stale != null && <span className="hg-spec-tag">{g.stale === 0 ? 'zero stale reads' : `stale ≤ ${fmtPct(g.stale)}`}</span>}
          {g.delay != null && <span className="hg-spec-tag">writes ≤ {g.delay}s late</span>}
          <span className="hg-spec-tag hg-spec-tag--money">★★ ≤ ${level.budget.toLocaleString()} · ★★★ ≤ ${level.lean.toLocaleString()}</span>
        </div>
      </div>

      <div className="hg-level-grid">
        <aside className="hg-clip">
          <div className="hg-clip-board">
            <div className="hg-clip-clamp" aria-hidden="true" />
            <div className="hg-clip-tabs" role="tablist">
              <button role="tab" aria-selected={tab === 'order'} className={tab === 'order' ? 'is-on' : ''} onClick={() => setTab('order')}>Work order</button>
              <button role="tab" aria-selected={tab === 'manual'} className={tab === 'manual' ? 'is-on' : ''} onClick={() => setTab('manual')}>Manual</button>
            </div>
            {tab === 'order' ? (
              <div className="hg-paper">
                <div className="hg-paper-head"><span>WORK ORDER № {level.id}</span><span>{fmtRps(level.traffic.peak)} req/s</span></div>
                <div className="hg-from"><Avatar /> <div><b>Maya</b><small>co-founder · {level.boss ? 'sitting in on the interview' : 'on Slack, 2 a.m.'}</small></div></div>
                {level.brief.map((line, i) => (
                  <motion.p key={i} className="hg-typed" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 + i * 0.35 }}>{line}</motion.p>
                ))}
                {level.intel?.length > 0 && (
                  <div className="hg-sticky">
                    <b>Heads-up</b>
                    {level.intel.map((t) => <div key={t}>{t}</div>)}
                  </div>
                )}
                {hintsUsed > 0 && (
                  <div className="hg-hintnotes">
                    {level.hints.slice(0, hintsUsed).map((h, i) => (
                      <motion.div key={i} className="hg-hintnote" initial={{ rotate: -6, opacity: 0, y: -8 }} animate={{ rotate: i % 2 ? 1.2 : -1.4, opacity: 1, y: 0 }}>{h}</motion.div>
                    ))}
                  </div>
                )}
                {hintsUsed < level.hints.length && (
                  <button className="hg-btn hg-btn--small hg-btn--ghost hg-hint-btn" onClick={() => { api.useHint(level.id); if (sound) sfx.key(); }}>
                    {hintsUsed ? 'Ask Maya again' : 'Ask Maya for a hint'} <small>−15% XP</small>
                  </button>
                )}
              </div>
            ) : (
              <div className="hg-paper hg-paper--manual">
                <div className="hg-paper-head"><span>FIELD MANUAL</span><span>spec sheets</span></div>
                {partsOnRig.map((t) => <SpecSheet key={t} type={t} />)}
                <div className={`hg-lesson${solved ? ' is-open' : ''}`}>
                  {solved ? (
                    <>
                      <div className="hg-lesson-kicker">Lesson · {level.concept.title}</div>
                      <p>{level.concept.body}</p>
                      <p className="hg-lesson-tip"><b>In an interview:</b> {level.concept.tip}</p>
                    </>
                  ) : (
                    <>
                      <div className="hg-lesson-seal" aria-hidden="true">SEALED</div>
                      <p><b>The lesson for this order is sealed.</b> Solve the order and it opens here and on your launch report.</p>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </aside>

        <section className="hg-rig">
          <div className="hg-panel hg-meters">
            <Screws />
            <div className="hg-meters-mode">
              <Led state={phase === 'running' ? 'red' : phase === 'done' ? 'off' : 'green'} size={8} />
              {phase === 'design' ? 'BENCH TEST · PEAK TRAFFIC, NO SURPRISES' : phase === 'running' ? `ON AIR · ${elapsed} / ${level.duration} S` : 'LAUNCH OVER'}
            </div>
            <div className="hg-dials">
              <Dial label="TRAFFIC" value={live?.offered || 0} max={peakTraffic} readout={fmtRps(live?.offered || 0)} unit="req/s" wobble={wob} />
              <Dial label="P95 LATENCY" value={lastP95} max={g.p95 * 2} amberFrom={g.p95 * 0.8} redFrom={g.p95} readout={Math.round(lastP95)} unit="ms" wobble={wob * 0.7} bad={lastP95 > g.p95} marks={[{ at: g.p95, label: 'LIMIT' }]} />
              <Dial label="ERRORS" value={lastErr} max={Math.max(g.err * 4, 0.02)} redFrom={g.err} readout={fmtPct(lastErr)} wobble={wob * 0.5} bad={lastErr > g.err} marks={[{ at: g.err, label: 'LIMIT' }]} />
              <Dial label="MONTHLY BILL" value={shownCost} max={level.budget * 1.5} amberFrom={level.lean} redFrom={level.budget} readout={`$${shownCost.toLocaleString()}`} bad={shownCost > level.budget} marks={[{ at: level.lean, label: '★★★' }, { at: level.budget, label: '★★' }]} />
              {g.stale != null && <Dial label="STALE READS" value={staleNow} max={Math.max(g.stale * 2, 0.05)} redFrom={Math.max(g.stale, 0.0005)} readout={fmtPct(staleNow)} bad={staleNow > g.stale} />}
              {g.delay != null && <Dial label="WRITE BACKLOG" value={live && Number.isFinite(live.delay) ? live.delay : g.delay * 3} max={g.delay * 2} redFrom={g.delay} readout={live && Number.isFinite(live.delay) ? live.delay.toFixed(1) : '∞'} unit="s" bad={live && live.delay > g.delay} />}
            </div>
          </div>

          <div className="hg-bay-frame">
            <Board graph={graph} onChange={setGraph} selected={selected} onSelect={setSelected} tick={live} running={phase !== 'design'} regions={!!level.regions} onToast={setToast} motionOn={motionOn} shake={shake} coach={level.index === 0} />
            <AnimatePresence>
              {flash && (
                <motion.div key={flash.label} className={`hg-flash is-${flash.kind}`} initial={{ opacity: 0, scale: 1.6, rotate: -8 }} animate={{ opacity: 1, scale: 1, rotate: -4 }} exit={{ opacity: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 20 }}>
                  <small>{EVENT_TAG[flash.kind]}</small>{flash.label}
                </motion.div>
              )}
              {toast && <motion.div className="hg-bay-toast" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>{toast}</motion.div>}
            </AnimatePresence>
          </div>

          <div className="hg-deck">
            <div className="hg-crate">
              <div className="hg-crate-label">PARTS CRATE</div>
              <div className="hg-crate-items">
                {level.palette.length === 0 && <span className="hg-crate-empty">Nothing new in the crate. Make do with what's on the rack.</span>}
                {level.palette.map((t) => {
                  const T = TYPES[t];
                  const price = T.sizes ? T.sizes.S.cost : T.unitCost || T.cost;
                  return (
                    <button key={t} className="hg-part" style={{ '--face': FACE[t].bg, '--ink': FACE[t].ink }} disabled={phase !== 'design'} onClick={() => addNode(t)} title={T.blurb}>
                      <span className="hg-part-face"><Glyph type={t} size={16} /></span>
                      <span className="hg-part-name">{T.label}</span>
                      <span className="hg-part-tag">from ${price}</span>
                      {fresh.has(t) && <span className="hg-part-new">NEW</span>}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="hg-console">
              {phase === 'design' && <button className="hg-btn hg-btn--ghost hg-btn--small" onClick={resetBoard}>{confirmReset ? 'Click again to reset' : 'Reset rack'}</button>}
              {phase === 'running' && (
                <>
                  <div className="hg-keys hg-keys--speed" role="radiogroup" aria-label="Speed">
                    {[1, 2, 4].map((s) => <button key={s} role="radio" aria-checked={speed === s} className={speed === s ? 'is-on' : ''} onClick={() => setSpeed(s)}><i />{s}×</button>)}
                  </div>
                  <button className="hg-btn hg-btn--small" onClick={stop}>Abort</button>
                </>
              )}
              {phase !== 'running' && (
                <button className={`hg-golive${phase === 'done' ? ' is-done' : ''}`} onClick={phase === 'done' ? backToDesign : launch}>
                  <span className="hg-golive-cap">{phase === 'done' ? 'BACK TO RACK' : 'GO LIVE'}</span>
                </button>
              )}
            </div>
          </div>

          <div className="hg-instruments">
            <ChartRecorder ticks={ticks} level={level} peak={peakTraffic} />
            <Teleprinter lines={log} phase={phase} />
          </div>
        </section>

        <aside className={`hg-side${selected ? ' has-sel' : ''}`}>
          {selected && <button className="hg-btn hg-btn--small hg-sheet-close" onClick={() => setSelected(null)}>Done</button>}
          {selected ? (
            <Inspector graph={graph} selected={selected} onChange={setGraph} onSelect={setSelected} running={phase !== 'design'} regions={!!level.regions} info={selInfo} />
          ) : (
            <div className="hg-panel hg-ctl">
              <Screws />
              <div className="hg-ctl-plate"><span>RACK SUMMARY</span></div>
              <p className="hg-ctl-blurb">Tap a module to open its controls. Drag modules to move them. Pull a cable from a module's right-hand jack to another module. Tap a cable to unplug it.</p>
              <div className="hg-sumrow"><span>Modules</span><b>{graph.nodes.length}</b></div>
              <div className="hg-sumrow"><span>Cables</span><b>{graph.edges.length}</b></div>
              <div className="hg-sumrow"><span>Monthly bill</span><b className={cost > level.budget ? 'is-warn' : ''}>${cost.toLocaleString()}</b></div>
              {best?.done && <div className="hg-sumrow"><span>Best run</span><b><Stars n={best.stars} size={13} /> ${best.bestCost?.toLocaleString()}</b></div>}
              <div className="hg-bench">
                <div className="hg-bench-head">Bench test readings</div>
                {benchIssues.length === 0
                  ? <div className="hg-bench-line is-ok">Holds peak traffic. Surprises not included.</div>
                  : benchIssues.map(([why, amt]) => <div key={why} className="hg-bench-line">{why} <span>{fmtPct(amt / Math.max(1, preview.offered - preview.blocked))}</span></div>)}
              </div>
            </div>
          )}
        </aside>
      </div>

      <AnimatePresence>
        {result && phase === 'done' && (
          <Receipt key="res" level={level} result={result} onRetry={backToDesign} onNext={onNext} hasNext={hasNext} onExit={onExit} graph={graph} />
        )}
      </AnimatePresence>
    </div>
  );
}

function Receipt({ level, result, onRetry, onNext, hasNext, onExit, graph }) {
  const { summary: s, reward } = result;
  const pass = s.pass;
  const worst = Object.entries(s.peakU).sort((a, b) => b[1] - a[1])[0];
  const worstNode = worst && graph.nodes.find((n) => n.id === worst[0]);
  const rankedUp = reward.rankAfter.index > reward.rankBefore.index;
  const now = new Date();
  return (
    <motion.div className="hg-modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="hg-printer">
        <div className="hg-printer-slot" aria-hidden="true" />
        <motion.div
          className={`hg-receipt${pass ? ' is-pass' : ' is-fail'}`}
          initial={{ clipPath: 'inset(0 0 100% 0)', y: -30 }}
          animate={{ clipPath: 'inset(0 0 0% 0)', y: 0 }}
          transition={{ duration: 1.1, ease: [0.3, 0.7, 0.4, 1] }}
          role="dialog"
          aria-label="Launch report"
        >
          <div className="hg-rc-center">GLIMMER MACHINE ROOM</div>
          <div className="hg-rc-center hg-rc-dim">{level.boss ? 'INTERVIEW SCORECARD' : 'LAUNCH REPORT'} · № {level.id}</div>
          <div className="hg-rc-center hg-rc-dim">{now.toLocaleDateString()} {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
          <div className="hg-rc-rule" />
          <div className="hg-rc-title">{level.title.toUpperCase()}</div>
          {s.checks.map((c) => (
            <div key={c.id} className={`hg-rc-row${c.ok ? '' : ' is-bad'}`}><span>{c.label}</span><b>{c.value} {c.ok ? 'OK' : 'FAIL'}</b></div>
          ))}
          <div className="hg-rc-row"><span>Monthly bill (★★ ≤ ${level.budget.toLocaleString()}, ★★★ ≤ ${level.lean.toLocaleString()})</span><b>${s.cost.toLocaleString()}</b></div>
          <div className="hg-rc-rule" />
          <motion.div className={`hg-rc-stamp${pass ? '' : ' is-fail'}`} initial={{ scale: 2.2, opacity: 0, rotate: -20 }} animate={{ scale: 1, opacity: 1, rotate: -9 }} transition={{ delay: 1.15, type: 'spring', stiffness: 500, damping: 16 }}>
            {pass ? (level.boss ? 'HIRED' : 'SURVIVED') : 'OUTAGE'}
          </motion.div>
          {pass ? (
            <>
              <div className="hg-rc-stars"><Stars n={s.stars} size={30} animate /></div>
              <div className="hg-rc-row"><span>XP</span><b>+<CountUp to={reward.gain} delay={1400} /></b></div>
              {reward.gain < reward.xp && <div className="hg-rc-dim hg-rc-small">Best run already paid {reward.xp - reward.gain} XP.</div>}
              {reward.hints > 0 && <div className="hg-rc-dim hg-rc-small">{reward.hints} hint{reward.hints > 1 ? 's' : ''} used.</div>}
              <div className="hg-rc-row"><span>Rank</span><b>{rankedUp ? `PROMOTED: ${reward.rankAfter.rank.name}` : reward.rankAfter.rank.name}</b></div>
              {reward.earned?.length > 0 && reward.earned.map((b) => (
                <div key={b.id} className="hg-rc-row hg-rc-badge"><span>{b.icon} {b.name}</span><b>+{b.xp}</b></div>
              ))}
              <div className="hg-rc-rule" />
              <p className="hg-rc-text">{level.debrief}</p>
              <div className="hg-rc-lesson">
                <div className="hg-rc-lesson-k">LESSON UNLOCKED · {level.concept.title}</div>
                <p>{level.concept.body}</p>
                <p><b>In an interview:</b> {level.concept.tip}</p>
              </div>
              {s.stars < 3 && <p className="hg-rc-dim hg-rc-small">Bring the bill to ${level.lean.toLocaleString()} or less for the third star.</p>}
            </>
          ) : (
            <>
              <div className="hg-rc-title">POSTMORTEM</div>
              {s.reasons.slice(0, 3).map((r) => <div key={r.why} className="hg-rc-row"><span>{r.why}</span><b>{fmtPct(r.share)}</b></div>)}
              {worstNode && worst[1] > 1 && <div className="hg-rc-text">Hottest module: {TYPES[worstNode.type].label}, peaked at {Math.round(worst[1] * 100)}% load.</div>}
              {!s.reasons.length && s.checks.find((c) => !c.ok && c.id === 'p95') && <div className="hg-rc-text">Nothing broke, but too many requests were slow. What do the slowest 5% have in common?</div>}
              <p className="hg-rc-dim hg-rc-small">Every company has outages. Read the log, change the rack, go live again.</p>
            </>
          )}
          <div className="hg-rc-tear" aria-hidden="true" />
        </motion.div>
        <motion.div className="hg-rc-actions" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.3 }}>
          {pass && hasNext && <button className="hg-btn hg-btn--primary" onClick={onNext} autoFocus>Next work order →</button>}
          <button className={`hg-btn${pass ? '' : ' hg-btn--primary'}`} onClick={onRetry}>{pass ? 'Tune the rack' : 'Back to the rack'}</button>
          <button className="hg-btn hg-btn--ghost" onClick={onExit}>Machine room</button>
        </motion.div>
      </div>
    </motion.div>
  );
}
