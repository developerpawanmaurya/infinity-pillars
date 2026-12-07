// Checks every Cipher Room level: the reference solution cracks it, an empty
// pattern does not, the solution fits within par, the level has three hints,
// and its field-manual example compiles. A worker-free run, so a solution that
// backtracks catastrophically would hang here too: keep solutions linear.
// Usage: node tools/test-regex-levels.mjs [--verbose] [level-id ...]
import { ALL_LEVELS, OPS } from '../src/pages/learn-skill/regex/data/ops.js';
import { judge, compile } from '../src/pages/learn-skill/regex/engine/judge.js';
import { tokenize } from '../src/pages/learn-skill/regex/engine/explain.js';
import { splitPattern, splitReplacement } from '../src/pages/learn-skill/regex/engine/tiles.js';
import { kitFor, solutionTiles } from '../src/pages/learn-skill/regex/data/kits.js';

const args = process.argv.slice(2);
const verbose = args.includes('--verbose');
const only = args.filter((a) => !a.startsWith('--'));
let failed = 0;
const ids = new Set();

for (const l of ALL_LEVELS) {
  if (only.length && !only.includes(l.id)) continue;
  const problems = [];
  if (ids.has(l.id)) problems.push('duplicate id');
  ids.add(l.id);
  const t0 = performance.now();
  const r = judge(l, l.solution);
  const ms = (performance.now() - t0).toFixed(1);
  if (r.error) problems.push(`solution error: ${r.error}`);
  if (!r.ok) {
    if (r.requireFails?.length) problems.push(`requires not met: ${r.requireFails.join(', ')}`);
    if (r.rows) for (const row of r.rows.filter((x) => !x.ok)) problems.push(`${row.kind} "${row.text}" ${row.matched ? 'matched' : 'missed'}`);
    if (r.collected) problems.push(`collected ${JSON.stringify(r.collected)} want ${JSON.stringify(r.want)}`);
    if (r.output !== undefined && r.mode === 'replace') problems.push(`output ${JSON.stringify(r.output)} want ${JSON.stringify(r.want)}`);
  }
  if (judge(l, { pattern: '', flags: '', replace: '' }).ok) problems.push('empty pattern passes');
  if (l.solution.pattern.length > l.par) problems.push(`solution length ${l.solution.pattern.length} > par ${l.par}`);
  if (l.hints?.length !== 3) problems.push('needs 3 hints');
  for (const k of ['title', 'brief', 'task', 'decoded']) if (!l[k]) problems.push(`missing ${k}`);
  const ex = l.lesson?.example;
  if (!ex) problems.push('missing lesson example');
  else if (compile(ex.pattern, ex.flags).error) problems.push(`example error: ${compile(ex.pattern, ex.flags).error}`);
  const toks = tokenize(l.solution.pattern);
  if (toks.map((x) => x.text).join('') !== l.solution.pattern) problems.push('tokenizer does not round-trip');
  if (toks.some((x) => x.kind === 'error')) problems.push(`tokenizer error token in solution: ${toks.filter((x) => x.kind === 'error').map((x) => x.desc).join('; ')}`);
  // The type case must hold every slug the reference solution needs.
  const sol = solutionTiles(l);
  if (sol.join('') !== l.solution.pattern) problems.push('kit tiles do not spell the solution');
  if (splitPattern(l.solution.pattern).join('') !== l.solution.pattern) problems.push('slug cutter does not round-trip');
  const kit = kitFor(l);
  const need = (list, have) => { const m = {}; for (const t of list) m[t] = (m[t] || 0) + 1; return Object.entries(m).filter(([t, n]) => (have.find((x) => x.text === t)?.n || 0) < n).map(([t]) => t); };
  const short = need(sol, kit.pattern);
  if (short.length) problems.push(`type case lacks ${short.join(' ')}`);
  if (l.mode === 'replace') {
    const rs = splitReplacement(l.solution.replace);
    if (rs.join('') !== l.solution.replace) problems.push('replacement cutter does not round-trip');
    const rshort = need(rs, kit.replace);
    if (rshort.length) problems.push(`print case lacks ${rshort.join(' ')}`);
  }
  if (problems.length) failed += 1;
  console.log(`${problems.length ? 'FAIL' : 'ok  '} ${l.id.padEnd(5)} ${l.title.padEnd(22)} ${l.mode.padEnd(8)} len ${String(l.solution.pattern.length).padStart(2)}/${String(l.par).padEnd(3)} ${ms}ms ${problems.join(' | ')}`);
  if (verbose) for (const x of toks) console.log(`        ${x.text.padEnd(14)} ${x.kind.padEnd(8)} ${x.desc}`);
}

// The trap in o8-4 must really be a trap: the naive pattern should blow up.
if (!only.length || only.includes('o8-4')) {
  const naive = compile(String.raw`^(\w+\s?)*$`, '').re;
  const trap = 'AAAAAAAAAAAAAAAAAAAAA!';
  const t0 = performance.now();
  naive.test(trap);
  const ms = performance.now() - t0;
  console.log(`\nMeltdown trap check: naive pattern on a 22-char trap took ${ms.toFixed(0)}ms (the 37-char level trap is ~30000x worse)`);
  if (ms < 5) { failed += 1; console.log('FAIL the trap is not slow enough'); }
}

console.log(failed ? `\n${failed} level(s) failed` : `\nAll ${only.length || ALL_LEVELS.length} levels pass across ${OPS.length} operations`);
process.exit(failed ? 1 : 0);
