// Runs real Python (Pyodide) off the main thread, so an endless loop can be
// stopped by terminating the worker without freezing the page.
import { createCore } from './harness.js';

const BASE = import.meta.env.VITE_PYODIDE_BASE || '/pyodide/';

let corePromise = null;
const getCore = () => {
  if (!corePromise) {
    corePromise = (async () => {
      const { loadPyodide } = await import(/* @vite-ignore */ `${BASE}pyodide.mjs`);
      const pyodide = await loadPyodide({ indexURL: BASE });
      return createCore(pyodide);
    })();
  }
  return corePromise;
};

self.onmessage = async (e) => {
  const { id, type, src, opts } = e.data;
  try {
    const core = await getCore();
    let result;
    if (type === 'init') result = { ok: true };
    else if (type === 'run') result = await core.run(src, opts);
    else throw new Error(`Unknown request ${type}`);
    self.postMessage({ id, result });
  } catch (err) {
    self.postMessage({ id, result: { fatal: String(err?.message || err) } });
  }
};
