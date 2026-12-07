import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Lightbulb, RotateCcw, BookOpen, Lock, ChevronDown, FileCode2, Eye, X, TerminalSquare } from 'lucide-react';
import { createWorld, runLine } from '../engine/shell.js';
import { parseYamlAll, YamlError } from '../engine/yaml.js';
import { parseDockerfile } from '../engine/dockerfile.js';
import { levelKind, levelXp, levelPay, stepLabel } from '../data/levels.js';
import { sfx } from '../audio.js';
import FileEditor, { modeFor } from './FileEditor.jsx';
import Terminal from './Terminal.jsx';
import DockScene from './DockScene.jsx';
import { Typed, Captain, Flag, OBJ_FLAGS, PIER_FLAGS } from './Bits.jsx';

function evaluate(level, w) {
  const objs = level.objectives.map((o) => { try { return !!o.test(w); } catch { return false; } });
  let bonus = false;
  try { bonus = !!level.bonus?.test(w); } catch { bonus = false; }
  return { objs, bonus };
}

function lint(name, text) {
  const mode = modeFor(name);
  if (mode === 'yaml') {
    try { parseYamlAll(text); return null; } catch (e) { return e instanceof YamlError ? { line: e.line, msg: e.message } : null; }
  }
  if (mode === 'dockerfile') {
    const p = parseDockerfile(text);
    return p.errors[0] ? { line: p.errors[0].line, msg: `line ${p.errors[0].line}: ${p.errors[0].msg}` } : null;
  }
  return null;
}

function suggestions(level) {
  const kind = levelKind(level);
  const files = Object.keys(level.files || {});
  if (kind === 'kubernetes') return [...files.filter((f) => /\.ya?ml$/.test(f) && !(level.readonlyFiles || []).includes(f)).map((f) => `kubectl apply -f ${f}`), 'kubectl get pods', 'kubectl get all', 'kubectl describe pod '];
  if (kind === 'compose') return ['docker compose up -d', 'docker compose ps', 'docker compose logs', 'docker compose down'];
  if (kind === 'dockerfile') return ['docker build -t name:tag .', 'docker images', 'docker ps -a', 'docker logs '];
  return ['docker ps -a', 'docker images', 'docker logs ', 'help'];
}

// Crane controls: what a click on a crate, gate, pod or lighthouse offers.
// Each one loads a real command into the console (it never runs by itself).
function actionsFor(p) {
  const ns = p.ns && p.ns !== 'default' ? ` -n ${p.ns}` : '';
  if (p.kind === 'port') return [['Send a pilot boat', `curl localhost:${p.port}`]];
  if (p.kind === 'pod') return [['Why is it like this?', `kubectl describe pod ${p.name}${ns}`], ['Read its logs', `kubectl logs ${p.name}${ns}`], ['Sink it (the Deployment replaces it)', `kubectl delete pod ${p.name}${ns}`]];
  if (p.kind === 'svc') return [['Who does the beam reach?', `kubectl get endpoints ${p.name}${ns}`], ['Inspect the lighthouse', `kubectl describe service ${p.name}${ns}`]];
  const live = p.st === 'running' || p.st === 'unhealthy' || p.st === 'starting';
  return [
    ['Read its logs', `docker logs ${p.name}`],
    ['Inspect the manifest', `docker inspect ${p.name}`],
    ...(live ? [['Climb inside', `docker exec ${p.name} ls /`], ['Stop it', `docker stop ${p.name}`]] : [['Start it again', `docker start ${p.name}`]]),
    ['Lift it off the quay', `docker rm -f ${p.name}`],
  ];
}

export default function Workspace({ level, pier, api, sound, motionOn, onDelivered, onExit }) {
  const draft = api.progress.drafts[level.id];
  const session = api.progress.active[level.id] || { hints: 0, revealed: false };
  const worldRef = useRef(null);
  const [version, setVersion] = useState(0);
  const [lines, setLines] = useState([]);
  const [files, setFiles] = useState({});
  const [active, setActive] = useState(null);
  const [status, setStatus] = useState({ objs: level.objectives.map(() => false), bonus: false });
  const [lessonOpen, setLessonOpen] = useState(!draft);
  const [showSolution, setShowSolution] = useState(false);
  const [flash, setFlash] = useState(null);
  const [pick, setPick] = useState(null);
  const term = useRef(null);
  const editor = useRef(null);
  const cmds = useRef([]);

  // Build the world once per contract (replaying a saved draft if there is one).
  useEffect(() => {
    const w = createWorld(level);
    if (draft?.files) Object.assign(w.files, draft.files);
    const replayed = [];
    for (const c of draft?.cmds || []) { runLine(w, c); replayed.push(c); }
    cmds.current = replayed;
    worldRef.current = w;
    setFiles({ ...w.files });
    const first = Object.keys(level.files || {}).find((f) => (level.editable || []).includes(f)) || Object.keys(level.files || {})[0] || null;
    setActive(first);
    setLines(replayed.length ? [{ s: `(session restored: ${replayed.length} command${replayed.length === 1 ? '' : 's'} replayed)`, c: 'dim' }] : []);
    setStatus(evaluate(level, w));
    setVersion((v) => v + 1);
    api.startLevel(level.id);
    setTimeout(() => term.current?.focus(), 50);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level.id]);

  const persist = useCallback(() => {
    const w = worldRef.current;
    const edited = {};
    for (const f of Object.keys(w.files)) if (w.files[f] !== (level.files || {})[f]) edited[f] = w.files[f];
    api.saveDraft(level.id, { files: edited, cmds: cmds.current.slice(-80) });
  }, [api, level]);

  const recheck = useCallback(() => {
    const w = worldRef.current;
    const next = evaluate(level, w);
    setStatus((prev) => {
      next.objs.forEach((v, i) => {
        if (v && !prev.objs[i]) {
          if (sound) setTimeout(() => sfx.objective(i), 120 * i);
          setFlash(i);
        }
      });
      if (next.bonus && !prev.bonus && sound) sfx.coins();
      if (next.objs.every(Boolean) && !prev.objs.every(Boolean) && sound) setTimeout(sfx.horn, 300);
      return next;
    });
  }, [level, sound]);

  const run = useCallback((text) => {
    const w = worldRef.current;
    if (!text.trim()) { setLines((l) => [...l, { s: '', c: 'cmd' }]); return; }
    const before = { storm: w.flags.storm || 0 };
    const out = runLine(w, text);
    cmds.current.push(text);
    if (out.some((l) => l.c === 'clear')) { setLines([]); } else {
      setLines((l) => [...l, { s: text, c: 'cmd' }, ...out].slice(-600));
    }
    const error = out.some((l) => l.c === 'err');
    if (sound) {
      if (/^\s*harbor storm/.test(text)) sfx.storm();
      else if (error) sfx.error();
      else if (/docker (run|compose up)|kubectl (apply|scale|create)/.test(text)) sfx.crane();
      else sfx.ok();
    }
    // Point at the broken line in the file, when a build or apply says which.
    const b = w.builds[w.builds.length - 1];
    if (error && /docker (build|compose)/.test(text) && b && !b.ok && b.errorLine) { setActive(b.file || 'Dockerfile'); setTimeout(() => editor.current?.markLine(b.errorLine), 60); }
    const ae = w.applyErrors[w.applyErrors.length - 1];
    if (error && /kubectl (apply|create)/.test(text) && ae?.line) { setActive(ae.file); setTimeout(() => editor.current?.markLine(ae.line), 60); }
    api.recordCommand(level.id, { error, worldFlags: { ...w.flags, stormNow: (w.flags.storm || 0) > before.storm } });
    setVersion((v) => v + 1);
    recheck();
    persist();
  }, [api, level.id, persist, recheck, sound]);

  const onFileChange = (name, text) => {
    const w = worldRef.current;
    w.files[name] = text;
    setFiles((f) => ({ ...f, [name]: text }));
    persist();
  };

  useEffect(() => { if (!pick) return undefined; const k = (e) => e.key === 'Escape' && setPick(null); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [pick]);
  useEffect(() => { if (flash === null) return undefined; const t = setTimeout(() => setFlash(null), 900); return () => clearTimeout(t); }, [flash]);

  const reset = () => {
    api.resetLevel(level.id);
    const w = createWorld(level);
    worldRef.current = w;
    cmds.current = [];
    setFiles({ ...w.files });
    setLines([{ s: '(contract reset: the dock is back to how you found it)', c: 'dim' }]);
    setStatus(evaluate(level, w));
    setShowSolution(false);
    setVersion((v) => v + 1);
    api.startLevel(level.id);
  };

  const loadSolutionFiles = () => {
    for (const [f, text] of Object.entries(level.solution.files || {})) onFileChange(f, text);
  };

  const allDone = status.objs.every(Boolean);
  const fileNames = Object.keys(files);
  const editable = (f) => (level.editable || []).includes(f) || (!level.readonlyFiles?.includes(f) && (level.editable || []).length === 0 && false);
  const lintResult = active ? lint(active, files[active] || '') : null;
  const hintsShown = level.hints.slice(0, session.hints);
  const completions = useMemo(() => {
    const w = worldRef.current;
    if (!w) return [];
    const names = [...w.containers.map((c) => c.name), ...Object.keys(files), ...Object.keys(w.images).map((r) => r.replace(/:latest$/, ''))];
    if (w.kube) Object.values(w.kube.objects).forEach((o) => names.push(o.metadata.name, `${o.kind.toLowerCase()}/${o.metadata.name}`));
    return names;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, files]);

  const flagsUp = status.objs.filter(Boolean).length;
  const pickCmds = pick ? actionsFor(pick) : [];

  return (
    <div className="hb-work" style={{ '--pc': pier.color }}>
      <aside className="hb-docket">
        <div className="hb-clip" aria-hidden="true" />
        <div className="hb-docket-top">
          <button type="button" className="hb-link" onClick={onExit}>← Port map</button>
          <span className="hb-order-no">Work order {level.id}</span>
        </div>
        <div className="hb-docket-head">
          <Flag letter={PIER_FLAGS[pier.n - 1]} size={22} />
          <span className="hb-kicker">Pier {pier.n} · {pier.name}{level.big ? ' · Big contract' : ''}</span>
        </div>
        <h1 className="hb-title">{level.title}</h1>
        <div className="hb-pay"><span>₵ {levelPay(level)}</span><span>{levelXp(level)} XP</span><span className="hb-kind">{levelKind(level)}</span></div>

        <div className="hb-orders">
          <Captain size={46} who={/pilot/i.test(level.client) ? 'pilot' : /quarter/i.test(level.client) ? 'quarter' : 'captain'} />
          <div>
            <div className="hb-orders-from">{level.client}</div>
            <p><Typed key={level.id} text={level.brief} instant={!!draft || !motionOn} /></p>
          </div>
        </div>

        <div className="hb-objs">
          <div className="hb-sub">Signals to hoist <em>{flagsUp}/{level.objectives.length}</em></div>
          {level.objectives.map((o, i) => (
            <motion.div key={o.label} className={`hb-obj${status.objs[i] ? ' hb-obj--done' : ''}`} animate={flash === i && motionOn ? { x: [0, -4, 4, 0] } : {}}>
              <span className="hb-obj-flag"><Flag letter={OBJ_FLAGS[i % OBJ_FLAGS.length]} size={16} /></span>
              <span>{o.label}</span>
            </motion.div>
          ))}
          {level.bonus && (
            <div className={`hb-obj hb-obj--bonus${status.bonus ? ' hb-obj--done' : ''}`}>
              <span className="hb-seal" aria-hidden="true">★</span><span><b>Gold seal:</b> {level.bonus.label}</span>
            </div>
          )}
        </div>

        <AnimatePresence>
          {allDone && (
            <motion.div className="hb-deliver" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <div>
                <b>All signals up. The ship is loaded.</b>
                <span>{level.bonus && !status.bonus ? 'The gold seal is still open: chase it, or cast off now.' : 'Sound the horn when you are ready.'}</span>
              </div>
              <button type="button" className="hb-btn hb-btn--go" onClick={() => onDelivered({ bonus: status.bonus })}>Sound the horn · cast off</button>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="hb-hints">
          <div className="hb-sub">Radio the captain</div>
          {hintsShown.map((h, i) => <div key={h} className="hb-hint"><b>Over {i + 1}</b> {h}</div>)}
          {session.hints < 3 ? (
            <button type="button" className="hb-btn hb-btn--ghost" onClick={() => api.useHint(level.id)}><Lightbulb size={15} /> {session.hints ? 'Ask again' : 'Ask for a hint'} <em>(−1 star)</em></button>
          ) : !showSolution ? (
            <button type="button" className="hb-btn hb-btn--ghost" onClick={() => { api.reveal(level.id); setShowSolution(true); }}><Eye size={15} /> Show the captain's solution <em>(1 star max)</em></button>
          ) : (
            <div className="hb-solution">
              {Object.keys(level.solution.files || {}).length > 0 && <button type="button" className="hb-btn hb-btn--ghost" onClick={loadSolutionFiles}><FileCode2 size={15} /> Load the solution file{Object.keys(level.solution.files).length > 1 ? 's' : ''}</button>}
              {level.solution.commands.map((c) => <button type="button" key={c} className="hb-sol-cmd" onClick={() => term.current?.type(c.startsWith('@') ? '' : c)}>$ {stepLabel(c)}</button>)}
            </div>
          )}
        </div>

        <div className={`hb-lesson${lessonOpen ? ' is-open' : ''}`}>
          <button type="button" className="hb-lesson-head" onClick={() => setLessonOpen((o) => !o)}><BookOpen size={15} /> Logbook: {level.lesson.title} <ChevronDown size={15} className="hb-chev" /></button>
          {lessonOpen && (
            <div className="hb-lesson-body">
              {level.lesson.body.map((p) => <p key={p}>{p}</p>)}
              <pre>{level.lesson.example}</pre>
            </div>
          )}
        </div>
        <button type="button" className="hb-btn hb-btn--ghost hb-reset" onClick={reset}><RotateCcw size={14} /> Reset the dock</button>
      </aside>

      <section className="hb-bench">
        <div className="hb-stage">
          <div className="hb-stage-plate">
            <span className="hb-signal-line" aria-label={`${flagsUp} of ${level.objectives.length} signals hoisted`}>
              {level.objectives.map((o, i) => (
                <motion.span key={o.label} className={`hb-pennant${status.objs[i] ? ' is-up' : ''}`} title={o.label} animate={status.objs[i] && motionOn ? { y: [12, -3, 0] } : { y: status.objs[i] ? 0 : 0 }}>
                  <Flag letter={OBJ_FLAGS[i % OBJ_FLAGS.length]} size={18} />
                </motion.span>
              ))}
            </span>
            <span className="hb-stage-tip">Tap a crate{levelKind(level) === 'kubernetes' ? ', pod or lighthouse' : ''} for crane controls</span>
          </div>
          <DockScene world={worldRef.current} version={version} motionOn={motionOn} onPick={(p) => { setPick(p); if (sound) sfx.ok(); }} />
          <AnimatePresence>
            {pick && (
              <motion.div
                key={`${pick.kind}-${pick.name}-${pick.port || ''}`}
                className="hb-pick"
                style={pick.x < 0.6 ? { left: `${Math.max(1, pick.x * 100 + 9)}%`, top: '4%' } : { right: `${Math.max(1, 100 - pick.x * 100 + 9)}%`, top: '4%' }}
                initial={{ opacity: 0, scale: 0.9, y: 6 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9 }}
                role="dialog" aria-label={`Crane controls for ${pick.name}`}
              >
                <div className="hb-pick-head"><b>{pick.kind === 'svc' ? 'Lighthouse' : pick.kind === 'pod' ? 'Pod' : pick.kind === 'port' ? 'Gate' : 'Crate'} {pick.name}</b><button type="button" onClick={() => setPick(null)} aria-label="Close"><X size={14} /></button></div>
                {pickCmds.map(([label, cmd]) => (
                  <button key={cmd} type="button" className="hb-pick-act" onClick={() => { term.current?.type(cmd); setPick(null); }}>
                    <span>{label}</span><code>{cmd}</code>
                  </button>
                ))}
                <small>Loads the command into the console. Press Enter to run it.</small>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <div className={`hb-console${fileNames.length ? '' : ' hb-console--solo'}`}>
          <div className="hb-console-plate"><TerminalSquare size={14} /> Dock control · crane 03 <span className="hb-rivets" aria-hidden="true" /></div>
          <div className="hb-tools">
            {fileNames.length > 0 && (
              <div className="hb-files">
                <div className="hb-tabs" role="tablist">
                  {fileNames.map((f) => (
                    <button key={f} type="button" role="tab" aria-selected={active === f} className={`hb-tab${active === f ? ' is-on' : ''}`} onClick={() => setActive(f)}>
                      {!editable(f) && <Lock size={11} />} {f}
                    </button>
                  ))}
                </div>
                {active && (
                  <FileEditor
                    key={active}
                    ref={editor}
                    name={active}
                    value={files[active] ?? ''}
                    readOnly={!editable(active)}
                    sound={sound}
                    onChange={(t) => onFileChange(active, t)}
                    onSubmit={() => { const s = suggestions(level)[0]; if (s) term.current?.type(s); }}
                  />
                )}
                <div className={`hb-lint${lintResult ? ' is-bad' : ''}`}>
                  {!editable(active) ? 'Read-only: part of the dock, not yours to change.' : lintResult ? `✗ ${lintResult.msg}` : `✓ ${modeFor(active || '') === 'yaml' ? 'YAML parses' : modeFor(active || '') === 'dockerfile' ? 'Dockerfile syntax OK' : 'saved'}`}
                </div>
              </div>
            )}
            <div className="hb-termwrap">
              <Terminal ref={term} lines={lines} onRun={run} sound={sound} completions={completions} banner={lines.length ? null : 'Port Meridian dock console. Every command is real Docker / Kubernetes syntax. Type help for the basics.'} />
              <div className="hb-chips">
                {suggestions(level).map((s) => <button key={s} type="button" className="hb-chip" onClick={() => term.current?.type(s)}>{s}</button>)}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
