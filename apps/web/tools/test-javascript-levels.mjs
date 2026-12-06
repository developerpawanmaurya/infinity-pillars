// Runs every Byte Street level in jsdom, the same way the game runs it in a
// sandboxed iframe, and checks that:
//   - the reference solution passes every check with no errors,
//   - the starter code does NOT pass (a level can't be won by pressing Ship),
//   - every Field Guide example runs without an error,
//   - every check is an arrow/function expression that can be stringified.
// Usage: node tools/test-javascript-levels.mjs [--verbose] [level-id ...]
import { JSDOM, VirtualConsole } from 'jsdom';
import { ALL_LEVELS, pageFor, PLAYGROUND_PAGE } from '../src/pages/learn-skill/javascript/data/shops.js';
import { instrument } from '../src/pages/learn-skill/javascript/engine/instrument.js';
import { buildDoc } from '../src/pages/learn-skill/javascript/engine/harness.js';

const args = process.argv.slice(2);
const verbose = args.includes('--verbose');
const only = args.filter((a) => !a.startsWith('--'));

function run(page, code, { mode = 'run', checks = [] } = {}) {
  const pre = instrument(code);
  if (pre.error) return Promise.resolve({ error: pre.error, checks: null, logs: [] });
  const html = buildDoc({ ...page, code: pre.code, source: code, mode, checks });
  return new Promise((resolve) => {
    let error = null;
    const logs = [];
    let dom = null;
    const timer = setTimeout(() => { resolve({ error: { type: 'Timeout', message: 'no done after 60s' }, checks: null, logs }); dom?.window.close(); }, 60000);
    dom = new JSDOM(html, {
      runScripts: 'dangerously',
      pretendToBeVisual: true,
      url: 'https://shop.byte/',
      virtualConsole: new VirtualConsole(),
      beforeParse(win) {
        win.__report = (m) => {
          if (m.type === 'error' && !error) error = m.error;
          if (m.type === 'log') logs.push(m.line);
          if (m.type === 'done') {
            clearTimeout(timer);
            resolve({ error: m.error || error, checks: m.checks, logs, looped: m.looped });
            setTimeout(() => win.close(), 0);
          }
        };
      },
    });
  });
}

let failed = 0;
let count = 0;
const t0 = Date.now();
for (const l of ALL_LEVELS) {
  if (only.length && !only.includes(l.id)) continue;
  count += 1;
  const problems = [];
  const page = pageFor(l);
  for (const c of l.checks) {
    const src = c.test.toString();
    if (!/^(\(|function\b|async\s*(\(|function\b)|h\s*=>)/.test(src)) problems.push(`check "${c.label}" is not an arrow/function expression`);
  }
  const s = await run(page, l.solution, { mode: 'test', checks: l.checks });
  if (s.error) problems.push(`solution error: ${JSON.stringify(s.error)}`);
  for (const c of s.checks || []) if (!c.ok) problems.push(`check "${c.label}": ${c.msg}`);
  if (!s.checks) problems.push('solution produced no check results');
  const st = await run(page, l.starter, { mode: 'test', checks: l.checks });
  if (st.checks && st.checks.every((c) => c.ok)) problems.push('starter already passes');
  const ex = await run(PLAYGROUND_PAGE, l.lesson.example, { mode: 'run' });
  if (ex.error) problems.push(`field guide example error: ${JSON.stringify(ex.error)}`);
  if (l.hints.length !== 3) problems.push('needs 3 hints');
  if (l.hints[2].trim() !== l.solution.trim()) problems.push('hint 3 differs from the solution');
  if (problems.length) failed += 1;
  console.log(`${problems.length ? 'FAIL' : 'ok  '} ${l.id.padEnd(6)} ${l.title.padEnd(28)} ${problems.join(' | ')}`);
  if (verbose) console.log('      ', s.logs.map((x) => x.text).join(' / ').slice(0, 300));
}
console.log(failed ? `\n${failed} level(s) failed` : `\nAll ${count} levels pass (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
process.exit(failed ? 1 : 0);
