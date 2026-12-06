// Runs the judge off the main thread, so a catastrophically backtracking
// pattern freezes only this worker, which the client then kills.
import { judge } from './judge.js';

self.onmessage = (e) => {
  const { id, level, attempt } = e.data;
  let result;
  try {
    const t0 = performance.now();
    result = judge(level, attempt);
    result.ms = performance.now() - t0;
  } catch (err) {
    result = { ok: false, error: String(err?.message || err) };
  }
  self.postMessage({ id, result });
};
