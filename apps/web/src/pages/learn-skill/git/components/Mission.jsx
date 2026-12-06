import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BookOpen, Lightbulb, RotateCcw, Eye, Check, Circle, X } from 'lucide-react';
import { Repo, applyRebasePlan, cancelRebasePlan } from '../engine/git.js';
import { buildLevel, objectiveState, solutionText } from '../data/levels.js';
import { run as runSetup, commit as setupCommit, bureau } from '../data/setup.js';
import { Timeline } from './Graph.jsx';
import Terminal, { promptFor } from './Terminal.jsx';
import { FilesPanel } from './Files.jsx';
import { RebaseEditor } from './RebaseEditor.jsx';
import { Echo, Typed, Rich } from './Bits.jsx';
import { Modal } from './Panels.jsx';
import { sfx } from '../audio.js';

function buildSandbox() {
  const g = new Repo();
  bureau(g, { 'README.md': 'Free Timeline: anything goes here.' });
  setupCommit(g, { 'notes.txt': 'Sandbox notes' }, 'Start the sandbox');
  g.addRemote();
  runSetup(g, 'git switch -c experiment');
  setupCommit(g, { 'idea.txt': 'What if?' }, 'Try an idea');
  runSetup(g, 'git switch main');
  g.remoteCommit('main', 'A teammate was here', { 'team.txt': 'hello from origin' });
  g.resetUsage();
  return g;
}

const welcome = (level) => (level
  ? [{ text: `ECHO // mission ${level.id} "${level.title}" loaded. Type help for commands, hint if you are stuck.`, tone: 'info' }]
  : [{ text: 'ECHO // Free Timeline. Nothing here is graded: break things, branch wildly, rebase everything.', tone: 'info' }, { text: 'There is a remote (origin) with one new commit, and a branch called experiment. Type help to see every command.', tone: 'dim' }]);

const SOUND_FOR = [['conflict', 'conflict'], ['rebase', 'warp'], ['reset', 'warp'], ['merge-commit', 'merge'], ['ff', 'merge'], ['commit', 'commit'], ['branch', 'branch'], ['switch', 'branch'], ['push', 'commit'], ['fetch', 'branch']];

export default function Mission({ level, chapter, api, sound, motionOn, onSolved }) {
  const { progress } = api;
  const key = level?.id || null;
  const saved = key ? progress.saves[key] : progress.sandbox;
  const [repo, setRepo] = useState(() => (saved ? new Repo(saved.state) : key ? buildLevel(level) : buildSandbox()));
  const [lines, setLines] = useState(() => saved?.lines || welcome(level));
  const [version, setVersion] = useState(0);
  const [editor, setEditor] = useState(() => repo.s.op?.kind === 'rebase-plan');
  const [manual, setManual] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [solved, setSolved] = useState(false);
  const [flash, setFlash] = useState(null);
  const term = useRef(null);
  const session = key ? api.session(key) : null;
  const hintsShown = session?.hints || 0;
  const revealed = !!session?.revealed;

  const done = useMemo(() => (level ? objectiveState(level, repo) : []), [level, repo, version]); // eslint-disable-line react-hooks/exhaustive-deps
  const prevDone = useRef(done);

  useEffect(() => {
    if (!level || solved) return;
    const before = prevDone.current;
    prevDone.current = done;
    if (done.some((d, i) => d && !before[i]) && sound) sfx.objective();
    if (done.length && done.every(Boolean) && version > 0) {
      setSolved(true);
      setTimeout(() => {
        if (sound) sfx.restored();
        onSolved(api.solveLevel(level.id));
      }, motionOn ? 1100 : 200);
    }
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps

  const persist = useCallback((g, ls) => { api.saveRepo(key, g.snapshot(), ls); }, [api, key]);

  const runLine = useCallback((line, { silentCount = false } = {}) => {
    const p = promptFor(repo);
    const cmdLine = { cmd: true, text: line, where: p.where, state: p.state };
    if (line === 'clear') { setLines([]); return; }
    if (line === 'hint') {
      if (!level) { setLines((ls) => [...ls, cmdLine, { text: 'No hints in the Free Timeline. Try help.', tone: 'dim' }]); return; }
      const n = Math.min(hintsShown, level.hints.length - 1);
      if (hintsShown < level.hints.length) api.useHint(level.id);
      setLines((ls) => [...ls, cmdLine, { text: `ECHO // hint ${n + 1}: ${level.hints[n]}`, tone: 'warn' }]);
      return;
    }
    const conflictsBefore = Object.keys(repo.s.conflicts).length;
    const r = repo.exec(line);
    const conflictsAfter = Object.keys(repo.s.conflicts).length;
    const out = [...r.lines];
    if (/^rm\s+-[a-z]*r/.test(line)) out.push({ text: 'ECHO // Nice try, Revisionist. Recursive deletes are disabled in the Bureau.', tone: 'warn' });
    const next = [...lines, cmdLine, ...out];
    setLines(next);
    if (!silentCount) api.recordCommand(key, line, r, { detached: !repo.s.head.branch, resolved: r.ok && conflictsBefore > conflictsAfter && /git\s+(add|commit|checkout|restore)/.test(line) ? conflictsBefore - conflictsAfter : 0 });
    if (sound) {
      if (!r.ok) sfx.error();
      else { const hit = SOUND_FOR.find(([e]) => r.effects.includes(e)); if (hit) sfx[hit[1]](); }
    }
    if (r.effects.includes('rebase-editor')) setEditor(true);
    if (!r.ok) { setFlash('err'); setTimeout(() => setFlash(null), 450); }
    setVersion((v) => v + 1);
    persist(repo, next);
  }, [repo, lines, level, hintsShown, api, key, sound, persist]);

  const onAction = (a) => {
    if (typeof a === 'string') { runLine(a); return; }
    if (a.both) {
      const c = repo.s.conflicts[a.both];
      const both = [c.ours, c.theirs].filter((x) => x !== undefined).join('\n');
      repo.s.work[a.both] = both;
      const next = [...lines, { text: `ECHO // kept both sides of ${a.both} (ours first). Check it with cat, then git add ${a.both}.`, tone: 'info' }];
      setLines(next);
      setVersion((v) => v + 1);
      persist(repo, next);
    }
  };

  const startRebase = (todo) => {
    const r = applyRebasePlan(repo, todo);
    setEditor(false);
    const next = [...lines, { cmd: true, text: '(rebase plan: ' + todo.map((t) => t.action).join(', ') + ')', where: promptFor(repo).where }, ...r.lines];
    setLines(next);
    if (sound) (r.ok ? sfx.warp : sfx.error)();
    setVersion((v) => v + 1);
    persist(repo, next);
  };
  const cancelRebase = () => {
    cancelRebasePlan(repo);
    setEditor(false);
    const next = [...lines, { text: 'Interactive rebase cancelled. Nothing changed.', tone: 'dim' }];
    setLines(next);
    setVersion((v) => v + 1);
    persist(repo, next);
  };

  const reset = () => {
    if (!confirmReset) { setConfirmReset(true); setTimeout(() => setConfirmReset(false), 3000); return; }
    setConfirmReset(false);
    api.clearSave(key);
    const g = key ? buildLevel(level) : buildSandbox();
    setRepo(g);
    setLines([...welcome(level), { text: 'Timeline reset to the start of the mission.', tone: 'dim' }]);
    setEditor(false);
    setSolved(false);
    prevDone.current = [];
    setVersion((v) => v + 1);
  };

  const pick = (ref) => term.current?.insert(ref);
  const hasRemote = !!repo.s.remote;
  const chips = level ? level.lesson.cmds.map((c) => c[0]).slice(0, 4) : ['git status', 'git log --oneline --all', 'git fetch', 'git rebase -i HEAD~2'];

  return (
    <div className={`tb-mission${flash ? ` flash-${flash}` : ''}`} style={{ '--cc': chapter?.color || '#4FE3FF' }}>
      <header className="tb-brief">
        <Echo size={58} mood={solved ? 'happy' : repo.s.op?.kind === 'merge' || Object.keys(repo.s.conflicts).length ? 'alarm' : 'calm'} />
        <div className="tb-brief-text">
          <div className="tb-kicker">{level ? `${chapter.name} · Mission ${level.id}${level.big ? ' · Chapter finale' : ''}` : 'Free Timeline · sandbox'}</div>
          <h1 className="tb-brief-title">{level ? level.title : 'The Free Timeline'}</h1>
          <p className="tb-brief-body"><Typed key={key || 'sandbox'} text={level ? level.briefing : 'A practice repository with a branch, a remote and a teammate. Try anything: merges, rebases, resets, bisect. If you break reality, press Reset.'} instant={!motionOn} /></p>
        </div>
        <div className="tb-brief-actions">
          {level && <button className="tb-btn tb-btn--small" onClick={() => setManual(true)}><BookOpen size={15} /> Field manual</button>}
          {level && <button className="tb-btn tb-btn--small" onClick={() => runLine('hint')} disabled={hintsShown >= level.hints.length && revealed}><Lightbulb size={15} /> Hint {hintsShown > 0 ? `(${Math.min(hintsShown, 3)}/3)` : ''}</button>}
          <button className={`tb-btn tb-btn--small${confirmReset ? ' tb-btn--danger' : ' tb-btn--ghost'}`} onClick={reset}><RotateCcw size={15} /> {confirmReset ? 'Click again to reset' : 'Reset'}</button>
        </div>
      </header>

      <div className="tb-mission-grid">
        <section className="tb-col-left">
          <Timeline repo={repo} version={version} onPick={pick} motionOn={motionOn} title={<><span>Local timeline</span><span className="tb-dim">click a commit or label to paste it</span></>} empty={repo.s.initialized ? 'No commits yet. History starts with your first commit.' : 'No repository here yet. Every timeline starts with git init.'} />
          {hasRemote && <Timeline repo={repo} version={version} remote compact motionOn={motionOn} title={<><span>Origin · Bureau Central</span><span className="tb-dim">{repo.s.remote.url.replace('https://', '')}</span></>} />}
          <FilesPanel repo={repo} version={version} onAction={onAction} />
        </section>
        <section className="tb-col-right">
          {level && (
            <div className="tb-objectives">
              <div className="tb-panel-title">Objectives <span className="tb-dim" title="Commands that change the repository. Looking around (status, log, diff, show) is free.">par {level.par} move{level.par > 1 ? 's' : ''} · used {session?.gitCmds || 0}</span></div>
              <ul>
                {level.objectives.map((o, i) => (
                  <motion.li key={o.label} className={done[i] ? 'is-done' : ''} animate={done[i] && motionOn ? { scale: [1, 1.04, 1] } : {}} transition={{ duration: 0.35 }}>
                    <span className="tb-obj-icon">{done[i] ? <Check size={14} /> : <Circle size={12} />}</span>
                    <span>{o.label}</span>
                  </motion.li>
                ))}
              </ul>
              {hintsShown > 0 && (
                <div className="tb-hints">
                  {level.hints.slice(0, hintsShown).map((h, i) => <div key={i} className="tb-hint"><Lightbulb size={13} /> <Rich text={h} /></div>)}
                  {hintsShown >= level.hints.length && !revealed && <button className="tb-link" onClick={() => api.reveal(level.id)}><Eye size={13} /> Show the full solution (1 star)</button>}
                  {revealed && <pre className="tb-solution">{solutionText(level).join('\n')}</pre>}
                </div>
              )}
            </div>
          )}
          <Terminal ref={term} repo={repo} version={version} lines={lines} onRun={runLine} sound={sound} disabled={solved || editor} chips={chips} />
        </section>
      </div>

      <AnimatePresence>
        {editor && repo.s.op?.kind === 'rebase-plan' && <RebaseEditor key="rb" repo={repo} onStart={startRebase} onCancel={cancelRebase} />}
        {manual && level && (
          <Modal key="manual" title={`Field manual: ${level.lesson.title}`} onClose={() => setManual(false)}>
            {level.lesson.text.map((t, i) => <p key={i} className="tb-manual-p"><Rich text={t} /></p>)}
            <div className="tb-cmd-table">
              {level.lesson.cmds.map(([c, d]) => (
                <button key={c} className="tb-cmd-row" onClick={() => { setManual(false); term.current?.insert(c.replace(/\s*<[^>]+>.*$/, ' ').replace(/\s+$/, ' ')); }}>
                  <code>{c}</code><span>{d}</span>
                </button>
              ))}
            </div>
            <button className="tb-btn tb-btn--small tb-btn--ghost" onClick={() => setManual(false)}><X size={14} /> Back to the mission</button>
          </Modal>
        )}
      </AnimatePresence>
    </div>
  );
}
