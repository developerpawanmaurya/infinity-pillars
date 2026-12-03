// Main-thread handle on the SQL worker, with a time limit per query.

const TIME_LIMIT_MS = 4000;

let worker = null;
let seq = 0;
const pending = new Map();

function spawn() {
  worker = new Worker(new URL('./sql.worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = (e) => {
    const { id, result } = e.data;
    const p = pending.get(id);
    if (!p) return;
    clearTimeout(p.timer);
    pending.delete(id);
    p.resolve(result);
  };
  worker.onerror = (e) => {
    for (const [, p] of pending) {
      clearTimeout(p.timer);
      p.resolve({ error: `The engine crashed: ${e.message || 'unknown error'}` });
    }
    pending.clear();
    worker = null;
  };
}

function call(type, payload = {}, limit = TIME_LIMIT_MS) {
  if (!worker) spawn();
  const id = ++seq;
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      // Kill the stuck engine and start a fresh one for the next query.
      worker?.terminate();
      worker = null;
      for (const [, p] of pending) { clearTimeout(p.timer); p.resolve({ error: 'Interrupted.' }); }
      pending.clear();
      resolve({
        error: `Query stopped after ${limit / 1000} seconds.`,
        hint: 'Something ran forever. A recursive CTE needs a stop condition, and a join without ON multiplies every row by every row.',
      });
    }, limit);
    pending.set(id, { resolve, timer });
    worker.postMessage({ id, type, ...payload });
  });
}

export const engine = {
  init: () => call('init', {}, 30000),
  run: (sql, checks) => call('run', { sql, checks }),
  sandbox: (sql) => call('sandbox', { sql }),
  resetSandbox: () => call('resetSandbox'),
  schema: () => call('schema', {}, 30000),
};
