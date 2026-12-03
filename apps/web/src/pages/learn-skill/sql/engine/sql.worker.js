// Runs the SQL engine off the main thread so a runaway query (say, a
// recursive CTE with no stop condition) can be killed without freezing the page.
import initSqlJs from 'sql.js';
// Vite turns ?url imports into the hashed asset URL of the .wasm file.
// eslint-disable-next-line import/no-unresolved
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import { buildSeedSQL } from '../data/seed.js';
import { createRunner } from './runner.js';

let runnerPromise = null;
const getRunner = () => {
  if (!runnerPromise) {
    runnerPromise = initSqlJs({ locateFile: () => wasmUrl }).then((SQL) => createRunner(SQL, buildSeedSQL()));
  }
  return runnerPromise;
};

self.onmessage = async (e) => {
  const { id, type, sql, checks } = e.data;
  try {
    const runner = await getRunner();
    let result;
    if (type === 'init') result = { ok: true };
    else if (type === 'run') result = runner.run(sql, checks || []);
    else if (type === 'sandbox') result = runner.sandbox(sql);
    else if (type === 'resetSandbox') result = runner.resetSandbox();
    else if (type === 'schema') result = runner.schema();
    else throw new Error(`Unknown request ${type}`);
    self.postMessage({ id, result });
  } catch (err) {
    self.postMessage({ id, result: { error: String(err?.message || err) } });
  }
};
