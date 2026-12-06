// Main-thread handle on the regex worker. Each run has a time limit: a pattern
// that backtracks for too long gets its worker terminated and reports
// { timeout: true }. Only the latest request matters while typing, so a new
// request replaces any still in flight.
const TIME_LIMIT_MS = 900;

let worker = null;
let seq = 0;
let inflight = null; // { id, resolve, timer }

function spawn() {
  worker = new Worker(new URL('./regex.worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = (e) => {
    const { id, result } = e.data;
    if (!inflight || inflight.id !== id) return;
    clearTimeout(inflight.timer);
    const { resolve } = inflight;
    inflight = null;
    resolve(result);
  };
  worker.onerror = (e) => {
    if (inflight) {
      clearTimeout(inflight.timer);
      inflight.resolve({ ok: false, error: e.message || 'The decoder crashed.' });
      inflight = null;
    }
    worker = null;
  };
}

function kill() {
  worker?.terminate();
  worker = null;
}

export function runRegex(level, attempt) {
  if (inflight) {
    // Still busy with an older pattern (maybe stuck): drop it.
    clearTimeout(inflight.timer);
    inflight.resolve({ stale: true });
    inflight = null;
    kill();
  }
  if (!worker) spawn();
  const id = ++seq;
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      if (!inflight || inflight.id !== id) return;
      inflight = null;
      kill();
      resolve({ timeout: true, ok: false, limit: TIME_LIMIT_MS });
    }, TIME_LIMIT_MS);
    inflight = { id, resolve, timer };
    // Send a plain copy: levels can hold only data.
    worker.postMessage({ id, level: JSON.parse(JSON.stringify(level)), attempt });
  });
}
