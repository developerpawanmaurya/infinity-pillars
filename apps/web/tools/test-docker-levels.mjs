// Replays every Harbor Command contract's reference solution in the simulated
// port and checks that all objectives (and the bonus) pass, that the starting
// state does NOT already pass, and that every level has 3 hints and a lesson.
// Usage: node tools/test-docker-levels.mjs [--verbose] [level-id ...]
import { ALL_LEVELS, resolveStep } from '../src/pages/learn-skill/docker/data/levels.js';
import { createWorld, runLine } from '../src/pages/learn-skill/docker/engine/shell.js';

globalThis.atob ??= (s) => Buffer.from(s, 'base64').toString('binary');
globalThis.btoa ??= (s) => Buffer.from(s, 'binary').toString('base64');

const args = process.argv.slice(2);
const verbose = args.includes('--verbose');
const only = args.filter((a) => !a.startsWith('--'));
let failed = 0;
for (const l of ALL_LEVELS) {
  if (only.length && !only.includes(l.id)) continue;
  const problems = [];
  const fresh = createWorld(l);
  if (l.objectives.every((o) => o.test(fresh))) problems.push('starting state already passes');
  const w = createWorld(l);
  Object.assign(w.files, l.solution.files || {});
  const log = [];
  for (const step of l.solution.commands) {
    const cmd = resolveStep(w, step);
    const out = runLine(w, cmd);
    log.push(`$ ${cmd}`, ...out.map((o) => `  ${o.c ? `[${o.c}] ` : ''}${o.s}`));
    if (out.some((o) => o.s.startsWith('internal error'))) problems.push(`internal error in "${cmd}": ${out.find((o) => o.s.startsWith('internal error')).s}`);
  }
  l.objectives.forEach((o, i) => { if (!o.test(w)) problems.push(`objective ${i + 1} "${o.label}" fails`); });
  if (l.bonus && !l.bonus.test(w)) problems.push(`bonus "${l.bonus.label}" fails`);
  if (!l.hints || l.hints.length !== 3) problems.push('needs 3 hints');
  if (!l.lesson?.body?.length || !l.lesson.example) problems.push('lesson incomplete');
  if (problems.length) failed += 1;
  console.log(`${problems.length ? 'FAIL' : 'ok  '} ${l.id.padEnd(4)} ${l.title.padEnd(28)} ${problems.join(' | ')}`);
  if (verbose || problems.length) log.slice(-40).forEach((x) => console.log(`       ${x}`));
}
console.log(failed ? `\n${failed} level(s) failed` : `\nAll ${only.length || ALL_LEVELS.length} levels pass`);
process.exit(failed ? 1 : 0);
