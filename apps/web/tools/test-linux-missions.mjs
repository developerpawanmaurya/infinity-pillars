// Plays every Ghost Ship Halcyon mission's reference solution through the
// simulated shell and checks that all objectives end up complete, that no
// mission starts already complete, and that every command in the solution
// ran without a shell error. Usage: node tools/test-linux-missions.mjs [--verbose] [id ...]
import { ALL_MISSIONS } from '../src/pages/learn-skill/linux/data/decks.js';
import { startMission, evaluate } from '../src/pages/learn-skill/linux/engine/check.js';

const args = process.argv.slice(2);
const verbose = args.includes('--verbose');
const only = args.filter((a) => !a.startsWith('--'));
const strip = (s) => s.replace(/\x1b\[[0-9;]*m/g, '');
let failed = 0;
for (const m of ALL_MISSIONS) {
  if (only.length && !only.includes(m.id)) continue;
  const problems = [];
  const { sh } = startMission(m);
  let done = evaluate(m, sh, null, []);
  if (done.every(Boolean)) problems.push('already complete at start');
  for (const line of m.solution) {
    const r = sh.run(line);
    if (r.incomplete) problems.push(`incomplete: ${line}`);
    if (/internal error|syntax error/.test(r.err || '')) problems.push(`shell error on "${line}": ${strip(r.err).trim()}`);
    if (verbose) console.log(`   $ ${line}\n${strip(r.chunks.map((c) => c.text).join('')).replace(/^/gm, '     ')}`);
    done = evaluate(m, sh, r, done);
  }
  done.forEach((d, i) => { if (!d) problems.push(`objective not met: ${m.objectives[i].label}`); });
  if (m.hints.length !== 3) problems.push('needs 3 hints');
  if (m.answers) for (const a of m.answers) if (!a.length) problems.push('empty answer');
  if (problems.length) failed += 1;
  console.log(`${problems.length ? 'FAIL' : 'ok  '} ${m.id.padEnd(5)} ${m.title.padEnd(28)} ${problems.join(' | ')}`);
}
console.log(failed ? `\n${failed} mission(s) failed` : `\nAll ${only.length || ALL_MISSIONS.length} missions pass`);
process.exit(failed ? 1 : 0);
