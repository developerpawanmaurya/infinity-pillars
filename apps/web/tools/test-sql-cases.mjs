// Runs every Data Noir case solution against the city database and checks
// that it succeeds, returns rows, and (for big cases) names the culprit.
// Usage: node tools/test-sql-cases.mjs [--verbose]
import initSqlJs from 'sql.js';
import { buildSeedSQL } from '../src/pages/learn-skill/sql/data/seed.js';
import { ALL_CASES } from '../src/pages/learn-skill/sql/data/cases.js';
import { createRunner } from '../src/pages/learn-skill/sql/engine/runner.js';
import { judge } from '../src/pages/learn-skill/sql/engine/compare.js';

const verbose = process.argv.includes('--verbose');
const SQL = await initSqlJs();
const runner = createRunner(SQL, buildSeedSQL());
let failed = 0;
for (const c of ALL_CASES) {
  const r = runner.run(c.solution, c.checks || []);
  const problems = [];
  if (r.error) problems.push(`error: ${r.error}`);
  if (!c.checks && (!r.rows || !r.rows.length)) problems.push('no rows');
  if (c.checks && r.checks?.some((x) => x.error)) problems.push(`check error: ${JSON.stringify(r.checks)}`);
  if (c.big && !c.checks && c.culprit) {
    const flat = (r.rows || []).flat().map(String);
    if (!flat.includes(c.culprit)) problems.push(`culprit mismatch: ${JSON.stringify(r.rows)}`);
  }
  if (!c.concept.example.includes('...')) {
    const ex = runner.run(c.concept.example);
    if (ex.error) problems.push(`codex example error: ${ex.error}`);
  }
  const self = judge(c, { ...r, sql: c.solution }, r);
  if (!self.ok) problems.push(`self-judge failed: ${JSON.stringify(self)}`);
  if (problems.length) failed += 1;
  const shown = c.checks ? r.checks : r.rows;
  console.log(`${problems.length ? 'FAIL' : 'ok  '} ${c.id.padEnd(7)} ${c.title.padEnd(22)} ${c.checks ? 'state' : `${r.rows?.length ?? 0} rows`} ${problems.join('; ')}`);
  if (verbose || problems.length) console.log('      ', JSON.stringify(c.checks ? shown : { cols: r.columns, rows: (shown || []).slice(0, 12) }));
}
console.log(failed ? `\n${failed} case(s) failed` : `\nAll ${ALL_CASES.length} cases pass`);
process.exit(failed ? 1 : 0);
