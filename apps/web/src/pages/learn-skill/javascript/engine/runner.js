// Runs a level (or the playground) inside a sandboxed <iframe>: the page gets
// `allow-scripts allow-forms` and no same-origin, so it can't reach the game,
// its storage or cookies. The harness cancels every form submit and replaces
// fetch() with a fake API. Results stream back over postMessage.
import { instrument } from './instrument.js';
import { buildDoc } from './harness.js';

let counter = 0;

// frame: the <iframe> element to load into (it stays on screen as the live site).
// opts: { html, css, setup, api, chalk, checks, mode: 'run' | 'test' }
// handlers: { onLog(line), onCheck(i, ok, msg) }
export function runInFrame(frame, code, opts, handlers = {}) {
  counter += 1;
  const token = `bs-${Date.now().toString(36)}-${counter}`;
  const pre = instrument(code);
  const mode = opts.mode || 'run';
  const syntax = pre.error || null;
  const doc = buildDoc({
    ...opts,
    mode,
    token,
    code: syntax ? '' : pre.code,
    source: code,
  });

  // A newer run on the same frame supersedes this one: settle the old promise
  // now so its timeout can never reset the page the new run is using.
  if (typeof frame.__bsCancel === 'function') frame.__bsCancel();
  frame.__bsToken = token;

  return new Promise((resolve) => {
    let finished = false;
    let error = null;
    const limit = opts.limit || (mode === 'test' ? 6000 + (opts.checks?.length || 0) * 5500 : 8000);
    const finish = (r) => {
      if (finished) return;
      finished = true;
      window.removeEventListener('message', onMsg);
      clearTimeout(timer);
      if (frame.__bsCancel === cancel) frame.__bsCancel = null;
      resolve(r);
    };
    const cancel = () => finish({ mode, superseded: true, syntax: null, error: null, checks: null, logs: [] });
    frame.__bsCancel = cancel;
    const onMsg = (e) => {
      const d = e.data;
      if (!d || d.__byteStreet !== token) return;
      if (d.type === 'log') handlers.onLog?.(d.line);
      else if (d.type === 'error') { if (!error) error = d.error; handlers.onError?.(d.error); }
      else if (d.type === 'check') handlers.onCheck?.(d.index, d.ok, d.msg);
      else if (d.type === 'done') {
        finish({
          mode,
          syntax,
          error: syntax || d.error || error,
          looped: d.looped,
          checks: d.checks || null,
          logs: d.logs || [],
        });
      }
    };
    window.addEventListener('message', onMsg);
    const timer = setTimeout(() => {
      finish({ mode, syntax, error: error || { type: 'Timeout', message: 'The page stopped answering.', line: null }, timeout: true, checks: null, logs: [] });
      if (frame.__bsToken !== token) return;
      try { frame.srcdoc = '<!doctype html><body style="font:14px system-ui;padding:20px;background:#111;color:#eee">The page stopped answering and was reset.</body>'; } catch { /* gone */ }
    }, limit);
    frame.srcdoc = doc;
  });
}
