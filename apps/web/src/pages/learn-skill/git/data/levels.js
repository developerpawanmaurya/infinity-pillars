// All chapters and levels of Timeline Breach, plus helpers to build a level's
// starting repository and to play its reference solution.
import { Repo, applyRebasePlan, countsTowardPar } from '../engine/git.js';
import { fillIds } from './setup.js';
import { CHAPTERS_A } from './levels1.js';
import { CHAPTERS_B } from './levels2.js';

export const CHAPTERS = [...CHAPTERS_A, ...CHAPTERS_B].map((c, i) => ({ ...c, n: i + 1 }));

const isGit = (step) => (typeof step === 'string' ? countsTowardPar(step) : true);

export const ALL_LEVELS = CHAPTERS.flatMap((c) => c.levels.map((l, i) => ({
  ...l,
  chapter: c.id,
  chapterN: c.n,
  index: i,
  color: c.color,
  par: l.par || l.solution.filter(isGit).length,
})));
CHAPTERS.forEach((c) => { c.levels = ALL_LEVELS.filter((l) => l.chapter === c.id); });
export const LEVEL_BY_ID = Object.fromEntries(ALL_LEVELS.map((l) => [l.id, l]));

export const levelXp = (l) => Math.round((80 + 30 * l.chapterN) * (l.big ? 2 : 1));

export function buildLevel(level) {
  const g = new Repo();
  level.setup(g);
  g.resetUsage();
  g.s.levelId = level.id;
  return g;
}

export const objectiveState = (level, g) => level.objectives.map((o) => {
  try { return !!o.test(g); } catch { return false; }
});

// Plays the reference solution. Returns the transcript.
export function playSolution(level, g, { onStep } = {}) {
  const transcript = [];
  const exec = (cmd) => {
    const r = g.exec(cmd);
    transcript.push({ cmd, ...r });
    onStep?.(cmd, r);
    return r;
  };
  for (const step of level.solution) {
    if (typeof step === 'string') exec(fillIds(step, g));
    else if (step.plan) {
      exec(step.cmd);
      const todo = g.s.op?.todo || [];
      const plan = step.plan.map((p) => {
        const item = todo.find((t) => g.commit(t.id).msg === p.msg);
        return { id: item?.id, action: p.action, msg: p.newMsg || null };
      });
      const r = applyRebasePlan(g, plan);
      transcript.push({ cmd: '(rebase plan)', ...r });
    } else if (step.repeat) {
      for (let k = 0; k < 40; k += 1) {
        const c = step.repeat(g);
        if (!c) break;
        if (c.startsWith('git bisect')) exec('cat core.txt');
        exec(c);
      }
    } else if (step.dyn) exec(step.dyn(g));
  }
  return transcript;
}

// Human-readable solution lines for the "show me" button.
export function solutionText(level) {
  return level.solution.flatMap((step) => {
    if (typeof step === 'string') return [step.replace(/\{([^}]+)\}/g, '<id of "$1">')];
    if (step.plan) return [step.cmd, ...step.plan.map((p) => `   ${p.action.padEnd(6)} ${p.msg}${p.newMsg ? `  →  "${p.newMsg}"` : ''}`), '   then press Start rebase'];
    if (step.repeat) return ['cat core.txt, then git bisect good or git bisect bad, until Git names the culprit'];
    if (step.dyn) return ['git tag paradox <the first bad commit>'];
    return [];
  });
}
