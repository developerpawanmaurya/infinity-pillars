import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BookOpen, Lightbulb, RotateCcw, Eye, X, MousePointerClick, Hand, TerminalSquare } from 'lucide-react';
import { Repo, applyRebasePlan, cancelRebasePlan, countsTowardPar } from '../engine/git.js';
import { consoleActions } from '../engine/actions.js';
import { buildLevel, objectiveState, solutionText, playSolution } from '../data/levels.js';
import { run as runSetup, commit as setupCommit, bureau } from '../data/setup.js';
import { Timeline } from './Graph.jsx';
import Terminal, { promptFor } from './Terminal.jsx';
import { FilesPanel } from './Files.jsx';
import { RebaseEditor } from './RebaseEditor.jsx';
import { Echo, Typed, Rich, LineBullet } from './Bits.jsx';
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

function buildPlan(level) {
  try {
    const g = buildLevel(level);
    playSolution(level, g);
    return g;
  } catch {
    return null;
  }
}

const welcome = (level) => (level
  ? [{ text: `ECHO // service order ${level.id} "${level.title}". Type commands here, or work the map: tap a stop or a line sign, drag signs around.`, tone: 'info' }]
  : [{ text: 'ECHO // Free Timeline depot. Nothing is graded: branch wildly, rebase everything.', tone: 'info' }, { text: 'There is a remote (origin) with one new commit, and a line called experiment. Type help to see every command.', tone: 'dim' }]);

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
  const [ticker, setTicker] = useState(null);
  const [pulse, setPulse] = useState(null);
  const [shake, setShake] = useState(0);
  const term = useRef(null);
  const session = key ? api.session(key) : null;
  const hintsShown = session?.hints || 0;
  const revealed = !!session?.revealed;
  const plan = useMemo(() => (level ? buildPlan(level) : null), [level]);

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
      }, motionOn ? 1700 : 200);
    }
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps

  const persist = useCallback((g, ls) => { api.saveRepo(key, g.snapshot(), ls); }, [api, key]);

  const runLine = useCallback((line, via = 'term') => {
    const p = promptFor(repo);
    const cmdLine = { cmd: true, text: line, where: p.where, state: p.state, via };
    if (line === 'clear') { setLines([]); return; }
    if (line === 'hint') {
      if (!level) { setLines((ls) => [...ls, cmdLine, { text: 'No hints in the Free Timeline. Try help.', tone: 'dim' }]); return; }
      const n = Math.min(hintsShown, level.hints.length - 1);
      if (hintsShown < level.hints.length) api.useHint(level.id);
      setLines((ls) => [...ls, cmdLine, { text: `ECHO // hint ${n + 1}: ${level.hints[n]}`, tone: 'warn' }]);
      return;
    }
    if (sound && via === 'map') sfx.enter();
    const conflictsBefore = Object.keys(repo.s.conflicts).length;
    const r = repo.exec(line);
    const conflictsAfter = Object.keys(repo.s.conflicts).length;
    const out = [...r.lines];
    if (/^rm\s+-[a-z]*r/.test(line)) out.push({ text: 'ECHO // Nice try, Revisionist. Recursive deletes are disabled in the Bureau.', tone: 'warn' });
    const next = [...lines, cmdLine, ...out];
    setLines(next);
    api.recordCommand(key, line, r, { detached: !repo.s.head.branch, resolved: r.ok && conflictsBefore > conflictsAfter && /git\s+(add|commit|checkout|restore)/.test(line) ? conflictsBefore - conflictsAfter : 0 });
    if (sound) {
      if (!r.ok) sfx.error();
      else { const hit = SOUND_FOR.find(([e]) => r.effects.includes(e)); if (hit) sfx[hit[1]](); }
    }
    const changes = countsTowardPar(line);
    setTicker({ text: line, via, ok: r.ok, n: Date.now(), free: !changes, err: !r.ok ? (r.lines.find((l) => l.tone === 'err') || r.lines[0])?.text : null });
    if (r.effects.includes('conflict')) { setPulse({ n: Date.now(), kind: 'conflict' }); setShake((s) => s + 1); }
    else if (r.effects.some((e) => ['commit', 'merge-commit', 'ff', 'rebase', 'reset', 'switch'].includes(e))) setPulse({ n: Date.now(), kind: 'commit' });
    if (r.effects.includes('rebase-editor')) setEditor(true);
    if (!r.ok) setShake((s) => s + 1);
    setVersion((v) => v + 1);
    persist(repo, next);
  }, [repo, lines, level, hintsShown, api, key, sound, persist]);

  const runFromMap = useCallback((cmd) => runLine(cmd, 'map'), [runLine]);

  const writeFile = (path, text, how) => {
    repo.s.work[path] = text;
    const next = [...lines, { text: `ECHO // ${path} ${how} on the platform. Load it into the carriage with git add ${path} when it is right.`, tone: 'info' }];
    setLines(next);
    if (sound) sfx.page();
    setVersion((v) => v + 1);
    persist(repo, next);
  };

  const startRebase = (todo) => {
    const r = applyRebasePlan(repo, todo);
    setEditor(false);
    const next = [...lines, { cmd: true, text: '(rebase plan: ' + todo.map((t) => t.action).join(', ') + ')', where: promptFor(repo).where }, ...r.lines];
    setLines(next);
    if (sound) (r.ok ? sfx.warp : sfx.error)();
    setPulse({ n: Date.now(), kind: r.ok ? 'commit' : 'conflict' });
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
    setLines([...welcome(level), { text: 'Network reset to the start of the order.', tone: 'dim' }]);
    setEditor(false);
    setSolved(false);
    setTicker(null);
    prevDone.current = [];
    setVersion((v) => v + 1);
  };

  const hasRemote = !!repo.s.remote;
  const chips = level ? level.lesson.cmds.map((c) => c[0]).slice(0, 4) : ['git status', 'git log --oneline --all', 'git fetch', 'git rebase -i HEAD~2'];
  const levers = useMemo(() => consoleActions(repo), [repo, version]); // eslint-disable-line react-hooks/exhaustive-deps
  const moves = session?.gitCmds || 0;
  const par = level?.par || 0;
  const conflict = Object.keys(repo.s.conflicts).length > 0;
  const color = chapter?.color || '#16171B';

  return (
    <div className="tm-mission" style={{ '--cc': color }}>
      <header className="tm-notice">
        <div className="tm-notice-band">
          {level ? <LineBullet n={chapter.n} color={color} size={54} /> : <LineBullet n="∞" color="#16171B" size={54} />}
          <div className="tm-notice-id">{level ? level.id : 'free'}</div>
        </div>
        <div className="tm-notice-main">
          <div className="tm-kicker">{level ? `${chapter.name} line · service order ${level.id}${level.big ? ' · terminus' : ''}` : 'Free Timeline depot · sandbox'}</div>
          <h1 className="tm-notice-title">{level ? level.title : 'The Free Timeline'}</h1>
          <p className="tm-notice-body"><Typed key={key || 'sandbox'} text={level ? level.briefing : 'A practice network with a second line, a remote and a teammate. Try anything: merges, rebases, resets, bisect. If you break reality, press Reset.'} instant={!motionOn} /></p>
        </div>
        <div className="tm-notice-actions">
          {level && <button className="tm-btn tm-btn--ghost tm-btn--sm" onClick={() => setManual(true)}><BookOpen size={15} /> Rulebook</button>}
          {level && <button className="tm-btn tm-btn--ghost tm-btn--sm" onClick={() => runLine('hint')} disabled={hintsShown >= level.hints.length && revealed}><Lightbulb size={15} /> Hint {hintsShown > 0 ? `${Math.min(hintsShown, 3)}/3` : ''}</button>}
          <button className={`tm-btn tm-btn--sm${confirmReset ? ' tm-btn--danger' : ' tm-btn--ghost'}`} onClick={reset}><RotateCcw size={15} /> {confirmReset ? 'Sure? Click again' : 'Reset'}</button>
        </div>
      </header>

      <div className="tm-grid">
        <section className="tm-stage">
          <div className={`tm-board${conflict ? ' is-alarm' : ''}`}>
            <div className="tm-board-bar">
              <div className="tm-board-title"><span className="tm-dot" style={{ background: color }} /> Live network <span className="tm-how"><MousePointerClick size={13} /> tap stops and signs · <Hand size={13} /> drag signs to move trains</span></div>
              <div className="tm-levers">
                {levers.map((l) => (
                  <button key={l.key} className={`tm-lever${l.main ? ' is-main' : ''}${l.danger ? ' is-danger' : ''}${l.free ? ' is-free' : ''}`} onClick={() => runFromMap(l.cmd)} disabled={solved} title={`$ ${l.cmd}`}>
                    <span>{l.label}</span><code>{l.cmd.replace(/^git /, '')}</code>
                  </button>
                ))}
              </div>
            </div>
            <motion.div key={shake} animate={shake && motionOn ? { x: [0, -7, 6, -4, 3, 0] } : {}} transition={{ duration: 0.38 }}>
              <Timeline
                repo={repo}
                version={version}
                motionOn={motionOn}
                onRun={solved ? undefined : runFromMap}
                pulse={pulse}
                empty={repo.s.initialized ? 'No stations yet. The line opens with your first commit.' : 'No network here yet. Every line starts with git init.'}
              />
            </motion.div>
            <div className={`tm-ticker-slot${ticker && !ticker.ok ? ' is-err' : ''}`}>
              <AnimatePresence mode="wait">
                {ticker ? (
                  <motion.div key={ticker.n} className="tm-ticker" initial={{ y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -8, opacity: 0 }} transition={{ duration: 0.18 }}>
                    <span className="tm-ticker-k">{ticker.ok ? (ticker.via === 'map' ? 'The map ran' : 'You ran') : 'Refused'}</span>
                    <code>$ {ticker.text}</code>
                    {ticker.ok && <span className="tm-ticker-k is-right">{ticker.free ? 'free look' : 'counts as a move'}</span>}
                    {!ticker.ok && ticker.err && <span className="tm-ticker-err">{ticker.err}</span>}
                  </motion.div>
                ) : <span key="idle" className="tm-ticker-idle">Every move you make on the map is written here as the real Git command.</span>}
              </AnimatePresence>
            </div>
            <AnimatePresence>
              {solved && (
                <motion.div className="tm-stamp" initial={{ scale: 2.4, opacity: 0, rotate: -18 }} animate={{ scale: 1, opacity: 1, rotate: -8 }} transition={{ type: 'spring', stiffness: 260, damping: 16 }}>
                  <span>Line restored</span><small>{level?.id}</small>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          {hasRemote && <Timeline repo={repo} version={version} remote compact motionOn={motionOn} title={<><span><b>Central terminal</b> · origin</span><span className="tm-faint">{repo.s.remote.url.replace('https://', '')}</span></>} />}
          <FilesPanel repo={repo} version={version} onRun={runFromMap} onWrite={writeFile} disabled={solved} />
        </section>

        <aside className="tm-side">
          {level && (
            <div className="tm-orders">
              <div className="tm-orders-head">
                <span>Service orders</span>
                <span className="tm-punch" title="Moves that change the repository. Looking around (status, log, diff, show) is free.">
                  {Array.from({ length: Math.max(par, moves) }, (_, i) => <i key={i} className={`${i < moves ? 'is-used' : ''}${i >= par ? ' is-over' : ''}`} />)}
                  <em>{moves}/{par} moves</em>
                </span>
              </div>
              <ul>
                {level.objectives.map((o, i) => (
                  <li key={o.label} className={done[i] ? 'is-done' : ''}>
                    <span className="tm-check" aria-hidden="true">{done[i] && <motion.svg viewBox="0 0 20 20" initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }}><path d="M4 10.5 8.5 15 16 5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></motion.svg>}</span>
                    <span>{o.label}</span>
                  </li>
                ))}
              </ul>
              {hintsShown > 0 && (
                <div className="tm-hints">
                  {level.hints.slice(0, hintsShown).map((h, i) => <div key={i} className="tm-hint"><Echo size={22} /> <span><Rich text={h} /></span></div>)}
                  {hintsShown >= level.hints.length && !revealed && <button className="tm-link" onClick={() => api.reveal(level.id)}><Eye size={13} /> Show the full solution (costs stars)</button>}
                  {revealed && <pre className="tm-solution">{solutionText(level).join('\n')}</pre>}
                </div>
              )}
            </div>
          )}
          {plan && (
            <div className="tm-plan">
              <Timeline repo={plan} version={0} plan motionOn={false} title={<><span><b>Planned network</b></span><span className="tm-faint">what the map looks like when the order is done</span></>} empty="The plan has no stations yet." />
            </div>
          )}
          <div className="tm-term-wrap">
            <div className="tm-term-label"><TerminalSquare size={14} /> Dispatcher console</div>
            <Terminal ref={term} repo={repo} version={version} lines={lines} onRun={(l) => runLine(l, 'term')} sound={sound} disabled={solved || editor} chips={chips} />
          </div>
        </aside>
      </div>

      <AnimatePresence>
        {editor && repo.s.op?.kind === 'rebase-plan' && <RebaseEditor key="rb" repo={repo} onStart={startRebase} onCancel={cancelRebase} />}
        {manual && level && (
          <Modal key="manual" title={`Rulebook · ${level.lesson.title}`} onClose={() => setManual(false)}>
            {level.lesson.text.map((t, i) => <p key={i} className="tm-manual-p"><Rich text={t} /></p>)}
            <div className="tm-cmd-table">
              {level.lesson.cmds.map(([c, d]) => (
                <button key={c} className="tm-cmd-row" onClick={() => { setManual(false); term.current?.insert(c.replace(/\s*<[^>]+>.*$/, ' ').replace(/\s+$/, ' ')); }}>
                  <code>{c}</code><span>{d}</span>
                </button>
              ))}
            </div>
            <button className="tm-btn tm-btn--sm tm-btn--ghost" onClick={() => setManual(false)}><X size={14} /> Back to the order</button>
          </Modal>
        )}
      </AnimatePresence>
    </div>
  );
}
