// Main-thread handle on the Python worker, with a time limit per spell.
// A spell that runs too long (say, a while loop that never ends) kills the
// worker; a fresh Python starts up in the background for the next run.

const TIME_LIMIT_MS = 6000;
const BOOT_LIMIT_MS = 60000;

let worker = null;
let booted = null;
let seq = 0;
const pending = new Map();
const listeners = new Set();
let status = 'idle'; // idle | loading | ready | error

function setStatus(s) {
  status = s;
  listeners.forEach((fn) => fn(s));
}

function spawn() {
  worker = new Worker(new URL('./py.worker.js', import.meta.url), { type: 'module' });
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
      p.resolve({ fatal: `Python crashed: ${e.message || 'unknown error'}` });
    }
    pending.clear();
    worker = null;
    booted = null;
  };
}

function call(type, payload, limit) {
  if (!worker) spawn();
  const id = ++seq;
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      worker?.terminate();
      worker = null;
      booted = null;
      for (const [, p] of pending) { clearTimeout(p.timer); p.resolve({ fatal: 'Interrupted.' }); }
      pending.clear();
      resolve({ timeout: true, limit });
      // Warm a new Python up for the next spell.
      setTimeout(() => { boot(); }, 50);
    }, limit);
    pending.set(id, { resolve, timer });
    worker.postMessage({ id, type, ...payload });
  });
}

function boot() {
  if (!booted) {
    setStatus('loading');
    booted = call('init', {}, BOOT_LIMIT_MS).then((r) => {
      if (r?.fatal || r?.timeout) {
        booted = null;
        setStatus('error');
        return { error: r.fatal || 'Python took too long to load.' };
      }
      setStatus('ready');
      return r;
    });
  }
  return booted;
}

export const python = {
  boot,
  get status() { return status; },
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  async run(src, opts = {}) {
    const b = await boot();
    if (b?.error) return { fatal: b.error };
    return call('run', { src, opts }, opts.limit || TIME_LIMIT_MS);
  },
};
