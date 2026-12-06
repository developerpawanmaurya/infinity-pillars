import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Lightbulb, RotateCcw, BookOpen, Lock, Check, Award, ChevronDown, Ship, FileCode2, Eye } from 'lucide-react';
import { createWorld, runLine } from '../engine/shell.js';
import { parseYamlAll, YamlError } from '../engine/yaml.js';
import { parseDockerfile } from '../engine/dockerfile.js';
import { levelKind, levelXp, levelPay, stepLabel } from '../data/levels.js';
import { sfx } from '../audio.js';
import FileEditor, { modeFor } from './FileEditor.jsx';
import Terminal from './Terminal.jsx';
import DockScene from './DockScene.jsx';
import { Typed, Captain } from './Bits.jsx';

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

  return (
    <div className="hb-work" style={{ '--pc': pier.color }}>
      <aside className="hb-brief">
        <div className="hb-brief-head">
          <button type="button" className="hb-link" onClick={onExit}>← Port map</button>
          <span className="hb-kicker">Pier {pier.n} · {pier.name} · Contract {level.index + 1}/5{level.big ? ' · Big contract' : ''}</span>
          <h1 className="hb-title">{level.title}</h1>
          <div className="hb-pay"><span>₵ {levelPay(level)}</span><span>{levelXp(level)} XP</span><span className="hb-kind">{levelKind(level)}</span></div>
        </div>
        <div className="hb-orders">
          <Captain size={40} />
          <div>
            <div className="hb-orders-from">{level.client}</div>
            <p><Typed key={level.id} text={level.brief} instant={!!draft || !motionOn} /></p>
          </div>
        </div>

        <div className="hb-objs">
          <div className="hb-sub">Objectives</div>
          {level.objectives.map((o, i) => (
            <motion.div key={o.label} className={`hb-obj${status.objs[i] ? ' hb-obj--done' : ''}`} animate={flash === i && motionOn ? { scale: [1, 1.04, 1] } : {}}>
              <span className="hb-check">{status.objs[i] ? <Check size={14} /> : null}</span>{o.label}
            </motion.div>
          ))}
          {level.bonus && (
            <div className={`hb-obj hb-obj--bonus${status.bonus ? ' hb-obj--done' : ''}`}>
              <span className="hb-check">{status.bonus ? <Award size={14} /> : '★'}</span>Bonus seal: {level.bonus.label}
            </div>
          )}
        </div>

        <AnimatePresence>
          {allDone && (
            <motion.div className="hb-deliver" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <div>
                <b>All objectives met.</b>
                <span>{level.bonus && !status.bonus ? 'The bonus seal is still open: chase it, or deliver now.' : 'The ship is loaded and waiting for your signal.'}</span>
              </div>
              <button type="button" className="hb-btn hb-btn--go" onClick={() => onDelivered({ bonus: status.bonus })}><Ship size={16} /> Deliver contract</button>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="hb-hints">
          <div className="hb-sub">Radio the captain</div>
          {hintsShown.map((h, i) => <div key={h} className="hb-hint"><b>Hint {i + 1}</b> {h}</div>)}
          {session.hints < 3 ? (
            <button type="button" className="hb-btn hb-btn--ghost" onClick={() => api.useHint(level.id)}><Lightbulb size={15} /> {session.hints ? 'Another hint' : 'Ask for a hint'} <em>(−1 star)</em></button>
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
        <button type="button" className="hb-btn hb-btn--ghost hb-reset" onClick={reset}><RotateCcw size={14} /> Reset contract</button>
      </aside>

      <section className="hb-bench">
        <DockScene world={worldRef.current} version={version} motionOn={motionOn} />
        <div className={`hb-tools${fileNames.length ? '' : ' hb-tools--solo'}`}>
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
            <Terminal ref={term} lines={lines} onRun={run} sound={sound} completions={completions} banner={lines.length ? null : 'Port Meridian dock terminal. Every command here is real Docker/Kubernetes syntax. Type help for the basics.'} />
            <div className="hb-chips">
              {suggestions(level).map((s) => <button key={s} type="button" className="hb-chip" onClick={() => term.current?.type(s)}>{s}</button>)}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
