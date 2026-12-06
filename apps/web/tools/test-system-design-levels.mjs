// Runs every Hypergrowth level: the reference solution must earn 3 stars and
// the starting design must fail, so every level actually teaches something.
// Usage: node tools/test-system-design-levels.mjs [--verbose]
import { LEVELS } from '../src/pages/learn-skill/system-design/data/levels.js';
import { runLevel, normalizeGraph } from '../src/pages/learn-skill/system-design/engine/sim.js';
import { graphCost } from '../src/pages/learn-skill/system-design/engine/catalog.js';

const verbose = process.argv.includes('--verbose');
let failed = 0;
const show = (s) => `err ${(s.errRate * 100).toFixed(2)}% p95 ${Math.round(s.p95)}ms stale ${(s.staleRate * 100).toFixed(1)}% delay ${Number.isFinite(s.maxDelay) ? s.maxDelay.toFixed(1) : 'inf'}s $${s.cost}`;
for (const l of LEVELS) {
  const sol = runLevel(l.solution, l).summary;
  const st = runLevel(l.start, l).summary;
  const problems = [];
  if (sol.stars < 3) problems.push(`solution earns ${sol.stars} stars (budget ${l.budget}, lean ${l.lean})`);
  if (st.pass) problems.push('start design already passes');
  const dropped = l.solution.edges.length - normalizeGraph(l.solution).edges.length;
  if (dropped) problems.push(`${dropped} invalid edge(s) in solution`);
  if (problems.length) failed += 1;
  console.log(`${problems.length ? 'FAIL' : 'ok  '} ${l.id.padEnd(4)} ${l.title.padEnd(24)} sol: ${show(sol)} | start: ${show(st)} ${problems.join('; ')}`);
  if (verbose || problems.length) {
    console.log('      solution reasons', JSON.stringify(sol.reasons.slice(0, 3)), 'static cost', graphCost(normalizeGraph(l.solution)));
    console.log('      start reasons   ', JSON.stringify(st.reasons.slice(0, 3)));
  }
}
console.log(failed ? `\n${failed} level(s) failed` : `\nAll ${LEVELS.length} levels pass`);
process.exit(failed ? 1 : 0);
