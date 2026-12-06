// Runs every Alchemist's Tower reference solution in real Python (Pyodide)
// and checks that all of a trial's checks pass, that the starter code does
// NOT pass (so a trial can't be won by pressing Cast), and that every
// grimoire example runs.
// Usage: node tools/test-python-trials.mjs [--verbose] [trial-id ...]
import { loadPyodide } from 'pyodide';
import { ALL_TRIALS } from '../src/pages/learn-skill/python/data/floors.js';
import { createCore } from '../src/pages/learn-skill/python/engine/harness.js';

const args = process.argv.slice(2);
const verbose = args.includes('--verbose');
const only = args.filter((a) => !a.startsWith('--'));
const core = await createCore(await loadPyodide());
let failed = 0;
for (const t of ALL_TRIALS) {
  if (only.length && !only.includes(t.id)) continue;
  const problems = [];
  const r = await core.run(t.solution, { mode: 'test', given: t.given, checks: t.checks });
  if (r.error) problems.push(`solution error: ${JSON.stringify(r.error)}`);
  for (const c of r.checks) if (!c.ok) problems.push(`check "${c.label}": ${c.msg} ${c.got !== undefined ? `got=${JSON.stringify(c.got)} want=${JSON.stringify(c.want)}` : ''}`);
  if (r.checks.length !== t.checks.length && !r.error) problems.push('check count mismatch');
  const s = await core.run(t.starter, { mode: 'test', given: t.given, checks: t.checks });
  if (!s.error && s.checks.every((c) => c.ok)) problems.push('starter already passes');
  const ex = await core.run(t.lesson.example, { mode: 'run' });
  if (ex.error) problems.push(`grimoire example error: ${JSON.stringify(ex.error)}`);
  if (t.hints.length !== 3) problems.push('needs 3 hints');
  if (problems.length) failed += 1;
  console.log(`${problems.length ? 'FAIL' : 'ok  '} ${t.id.padEnd(6)} ${t.title.padEnd(30)} ${r.ms}ms ${problems.join(' | ')}`);
  if (verbose) console.log('      ', r.out.slice(0, 200));
}
console.log(failed ? `\n${failed} trial(s) failed` : `\nAll ${only.length || ALL_TRIALS.length} trials pass`);
process.exit(failed ? 1 : 0);
