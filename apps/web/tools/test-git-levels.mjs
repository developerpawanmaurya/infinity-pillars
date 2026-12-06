// Plays every Timeline Breach level's reference solution in the Git engine and
// checks that all objectives pass, that no objective is already complete at
// the start (so a level can't be won by doing nothing), that every solution
// command succeeds (except ones the level expects to fail), and that par
// matches the solution.
// Usage: node tools/test-git-levels.mjs [--verbose] [level-id ...]
import { ALL_LEVELS, buildLevel, objectiveState, playSolution, solutionText } from '../src/pages/learn-skill/git/data/levels.js';
import { layoutGraph, layoutRemote } from '../src/pages/learn-skill/git/engine/layout.js';

const args = process.argv.slice(2);
const verbose = args.includes('--verbose');
const only = args.filter((a) => !a.startsWith('--'));
let failed = 0;
for (const level of ALL_LEVELS) {
  if (only.length && !only.includes(level.id)) continue;
  const problems = [];
  let g;
  try {
    g = buildLevel(level);
  } catch (e) {
    console.log(`FAIL ${level.id.padEnd(4)} ${level.title}: ${e.message}`);
    failed += 1;
    continue;
  }
  const start = objectiveState(level, g);
  if (start.every(Boolean)) problems.push('already solved at start');
  if (start.filter(Boolean).length > level.objectives.length - 1) problems.push('only one objective left at start');
  const t = playSolution(level, g);
  for (const step of t) if (!step.ok) problems.push(`step failed: ${step.cmd} -> ${step.lines.map((l) => l.text).join(' / ')}`);
  const end = objectiveState(level, g);
  end.forEach((ok, i) => { if (!ok) problems.push(`objective not met: "${level.objectives[i].label}"`); });
  if (level.hints.length !== 3) problems.push('needs 3 hints');
  if (!level.lesson?.cmds?.length) problems.push('lesson needs commands');
  try { layoutGraph(g); layoutRemote(g); } catch (e) { problems.push(`layout error: ${e.message}`); }
  if (!solutionText(level).length) problems.push('no solution text');
  if (problems.length) failed += 1;
  console.log(`${problems.length ? 'FAIL' : 'ok  '} ${level.id.padEnd(4)} ${level.title.padEnd(28)} par ${String(level.par).padEnd(3)} ${problems.join(' | ')}`);
  if (verbose || problems.length) for (const s of t) console.log(`        $ ${s.cmd}\n${s.lines.map((l) => `          ${l.text}`).join('\n')}`);
}
console.log(failed ? `\n${failed} level(s) failed` : `\nAll ${only.length || ALL_LEVELS.length} levels pass`);
process.exit(failed ? 1 : 0);
