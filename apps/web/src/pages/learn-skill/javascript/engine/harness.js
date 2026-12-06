// The code that runs inside each shop's website. buildDoc() turns a level
// into a complete HTML document: the shop's markup and styles, then this
// harness, which captures console output, fakes the shop's API for fetch(),
// runs the learner's script, and (in test mode) runs the level's checks
// against the live page, one by one, reporting each back to the game.
//
// harnessMain is stringified into the page, so it must not use anything from
// this module's scope. The same document runs in a sandboxed <iframe> in the
// browser and in jsdom for tools/test-javascript-levels.mjs.

/* eslint-disable no-new-func */
export function harnessMain(win, cfg) {
  const doc = win.document;
  const report = (msg) => {
    if (typeof win.__report === 'function') win.__report(msg);
    else win.parent.postMessage({ __byteStreet: cfg.token, ...msg }, '*');
  };

  // ── value formatting, like a small devtools console ──
  function fmt(v, depth, top) {
    if (depth === undefined) depth = 0;
    if (typeof v === 'string') return top ? v : JSON.stringify(v);
    if (v === undefined) return 'undefined';
    if (v === null) return 'null';
    if (typeof v === 'number' || typeof v === 'boolean' || typeof v === 'bigint') return String(v) + (typeof v === 'bigint' ? 'n' : '');
    if (typeof v === 'symbol') return v.toString();
    if (typeof v === 'function') return v.name ? `ƒ ${v.name}()` : 'ƒ ()';
    if (v instanceof win.Error) return `${v.name}: ${v.message}`;
    if (win.Node && v instanceof win.Node) {
      if (v.nodeType === 1) {
        const id = v.id ? `#${v.id}` : '';
        const cls = v.className && typeof v.className === 'string' ? `.${v.className.trim().split(/\s+/).join('.')}` : '';
        return `<${v.tagName.toLowerCase()}${id}${cls}>`;
      }
      return v.nodeName;
    }
    if (v instanceof win.Promise) return 'Promise {…}';
    if (depth > 2) return Array.isArray(v) ? '[…]' : '{…}';
    if (Array.isArray(v)) return `[${v.slice(0, 50).map((x) => fmt(x, depth + 1)).join(', ')}${v.length > 50 ? ', …' : ''}]`;
    if (v instanceof win.Map) return `Map(${v.size}) {${[...v].slice(0, 20).map(([k, x]) => `${fmt(k, depth + 1)} => ${fmt(x, depth + 1)}`).join(', ')}}`;
    if (v instanceof win.Set) return `Set(${v.size}) {${[...v].slice(0, 20).map((x) => fmt(x, depth + 1)).join(', ')}}`;
    try {
      const name = v.constructor && v.constructor !== win.Object && v.constructor.name ? `${v.constructor.name} ` : '';
      const keys = Object.keys(v);
      return `${name}{${keys.slice(0, 30).map((k) => `${/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)}: ${fmt(v[k], depth + 1)}`).join(', ')}${keys.length > 30 ? ', …' : ''}}`;
    } catch (e) {
      return String(v);
    }
  }

  // ── console capture ──
  const logs = [];
  const lines = [];
  let chalk = null;
  const push = (kind, args) => {
    const text = args.map((a) => fmt(a, 0, true)).join(' ');
    const line = { kind, text };
    lines.push(line);
    if (kind === 'log' || kind === 'info') logs.push(text);
    if (lines.length <= 500) report({ type: 'log', line });
    if (chalk && (kind === 'log' || kind === 'info')) {
      const li = doc.createElement('li');
      li.textContent = text;
      chalk.appendChild(li);
    }
  };
  ['log', 'info', 'warn', 'error', 'debug'].forEach((k) => { win.console[k] = (...a) => push(k === 'debug' ? 'log' : k, a); });
  win.console.table = (data) => push('log', [data]);
  win.alert = (m) => push('info', [`[alert] ${m === undefined ? '' : m}`]);
  win.confirm = () => true;
  win.prompt = () => null;

  // ── loop guard (see instrument.js) ──
  let iters = 0;
  let t0 = Date.now();
  win.__guard = () => {
    iters += 1;
    if (iters > 3000000 || (iters % 20000 === 0 && Date.now() - t0 > 2500)) {
      const e = new win.Error('This loop kept going and going, so the page stopped it.');
      e.__loopGuard = true;
      throw e;
    }
  };
  const resetGuard = () => { iters = 0; t0 = Date.now(); };

  // ── errors ──
  let firstError = null;
  let looped = false;
  const describe = (err, fallbackLine) => {
    const stack = (err && err.stack) || '';
    const m = stack.match(/shop\.js:(\d+):(\d+)/);
    return {
      type: (err && err.name) || 'Error',
      message: (err && err.message) || String(err),
      line: m ? Number(m[1]) : fallbackLine || null,
      col: m ? Number(m[2]) : null,
      loop: !!(err && err.__loopGuard),
    };
  };
  const onError = (err, line) => {
    const d = describe(err, line);
    if (d.loop) looped = true;
    if (!firstError) firstError = d;
    push('error', [`${d.type}: ${d.message}${d.line ? ` (line ${d.line})` : ''}`]);
    report({ type: 'error', error: d });
  };
  win.addEventListener('error', (e) => { e.preventDefault(); onError(e.error || { name: 'Error', message: e.message }, e.lineno); });
  win.addEventListener('unhandledrejection', (e) => { e.preventDefault(); onError(e.reason instanceof win.Error ? e.reason : { name: 'Uncaught (in promise)', message: fmt(e.reason, 0, true) }); });

  // ── forms never navigate the page away ──
  let lastSubmit = null;
  win.addEventListener('submit', (e) => {
    lastSubmit = { prevented: e.defaultPrevented };
    if (!e.defaultPrevented) {
      e.preventDefault();
      push('warn', ['The form tried to reload the page. Call event.preventDefault() in your submit handler.']);
    }
  });
  // Links inside the shop sites go nowhere.
  doc.addEventListener('click', (e) => {
    const a = e.target && e.target.closest && e.target.closest('a[href]');
    if (a && !e.defaultPrevented) e.preventDefault();
  });

  // ── fake API for fetch() ──
  const fetches = [];
  const routes = cfg.api || {};
  const findRoute = (method, url) => {
    const path = String(url).replace(/^https?:\/\/[^/]+/, '');
    return routes[`${method} ${path}`] || routes[path] || (method === 'GET' ? null : null);
  };
  const makeResponse = (status, body, url) => ({
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? 'OK' : status === 201 ? 'Created' : status === 404 ? 'Not Found' : status === 500 ? 'Internal Server Error' : '',
    url,
    headers: { get: (h) => (String(h).toLowerCase() === 'content-type' ? 'application/json' : null) },
    json: () => Promise.resolve(JSON.parse(JSON.stringify(body === undefined ? null : body))),
    text: () => Promise.resolve(typeof body === 'string' ? body : JSON.stringify(body)),
  });
  win.fetch = (url, opts) => {
    const o = opts || {};
    const method = String(o.method || 'GET').toUpperCase();
    const entry = { url: String(url), method, body: o.body === undefined ? undefined : o.body, at: Date.now(), done: null };
    fetches.push(entry);
    const route = findRoute(method, url);
    const delay = route && route.delay !== undefined ? route.delay : 120;
    return new win.Promise((resolve, reject) => {
      win.setTimeout(() => {
        entry.done = Date.now();
        if (route && route.fail) { reject(new win.TypeError('Failed to fetch')); return; }
        let status = route ? route.status || 200 : 404;
        let body = route ? route.body : { error: `No route for ${method} ${entry.url}` };
        if (route && route.echo) {
          let parsed = null;
          try { parsed = JSON.parse(o.body); } catch (e) { parsed = null; }
          status = parsed ? route.status || 201 : 400;
          body = parsed ? { id: route.echo, ...parsed } : { error: 'Body must be JSON' };
        }
        resolve(makeResponse(status, body, entry.url));
      }, delay);
    });
  };

  // A little storage that lives only as long as this page.
  try {
    const store = {};
    const ls = {
      getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; },
      clear: () => { Object.keys(store).forEach((k) => delete store[k]); },
      key: (i) => Object.keys(store)[i] || null,
      get length() { return Object.keys(store).length; },
    };
    Object.defineProperty(win, 'localStorage', { value: ls, configurable: true });
  } catch (e) { /* keep the real one */ }

  const runScript = (code, name) => {
    const s = doc.createElement('script');
    s.textContent = `${code}\n//# sourceURL=${name}`;
    doc.body.appendChild(s);
  };

  // ── helpers the checks get as their one argument ──
  const sleep = (ms) => new win.Promise((r) => win.setTimeout(r, ms));
  const q = (sel) => (typeof sel === 'string' ? doc.querySelector(sel) : sel);
  const need = (sel) => {
    const el = q(sel);
    if (!el) throw new Error(`Nothing on the page matches ${sel}`);
    return el;
  };
  const eq = (a, b) => {
    if (a === b) return true;
    if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) < 1e-9 || (Number.isNaN(a) && Number.isNaN(b));
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    const ka = Object.keys(a);
    const kb = Object.keys(b);
    if (ka.length !== kb.length) return false;
    return ka.every((k) => eq(a[k], b[k]));
  };
  const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\])\/\/.*$/gm, '$1');
  const h = {
    win,
    doc,
    logs,
    lines,
    fetches,
    code: strip(cfg.source || ''),
    $: (sel) => doc.querySelector(sel),
    $$: (sel) => [...doc.querySelectorAll(sel)],
    text: (sel) => { const el = q(sel); return el ? el.textContent.replace(/\s+/g, ' ').trim() : null; },
    texts: (sel) => [...doc.querySelectorAll(sel)].map((el) => el.textContent.replace(/\s+/g, ' ').trim()),
    get: (name) => { try { return (0, win.eval)(`typeof ${name} === 'undefined' ? undefined : ${name}`); } catch (e) { return undefined; } },
    has: (name) => { try { return (0, win.eval)(`typeof ${name} !== 'undefined'`); } catch (e) { return false; } },
    fn: (name) => {
      let f;
      try { f = (0, win.eval)(`typeof ${name} === 'undefined' ? undefined : ${name}`); } catch (e) { f = undefined; }
      if (typeof f !== 'function') throw new Error(`There is no function called ${name} yet`);
      return f;
    },
    cls: (name) => {
      let f;
      try { f = (0, win.eval)(`typeof ${name} === 'undefined' ? undefined : ${name}`); } catch (e) { f = undefined; }
      if (typeof f !== 'function') throw new Error(`There is no class called ${name} yet`);
      return f;
    },
    click: (sel) => { const el = need(sel); el.click(); return el; },
    type: (sel, value) => {
      const el = need(sel);
      el.value = value;
      el.dispatchEvent(new win.Event('input', { bubbles: true }));
      el.dispatchEvent(new win.Event('change', { bubbles: true }));
      return el;
    },
    pick: (sel, value) => {
      const el = need(sel);
      el.value = value;
      el.dispatchEvent(new win.Event('change', { bubbles: true }));
      el.dispatchEvent(new win.Event('input', { bubbles: true }));
      return el;
    },
    key: (sel, key) => {
      const el = need(sel);
      el.dispatchEvent(new win.KeyboardEvent('keydown', { key, bubbles: true }));
      el.dispatchEvent(new win.KeyboardEvent('keyup', { key, bubbles: true }));
      return el;
    },
    submit: (sel) => {
      const f = need(sel);
      lastSubmit = null;
      if (f.requestSubmit) f.requestSubmit();
      else f.dispatchEvent(new win.Event('submit', { bubbles: true, cancelable: true }));
      return lastSubmit;
    },
    wait: sleep,
    eq,
    show: (v) => fmt(v),
    uses: (re) => re.test(strip(cfg.source || '')),
    logged: (text) => logs.some((l) => l === text),
    errors: () => lines.filter((l) => l.kind === 'error').map((l) => l.text),
    fail: (msg) => { throw new Error(msg); },
  };

  async function main() {
    if (cfg.chalk) chalk = doc.querySelector(cfg.chalk);
    if (cfg.setup) {
      try { runScript(cfg.setup, 'setup.js'); } catch (e) { /* reported through the error event */ }
    }
    const setupError = firstError;
    firstError = null;
    resetGuard();
    if (cfg.code) runScript(cfg.code, 'shop.js');
    const ranError = firstError;
    report({ type: 'ran', error: ranError, setupError });
    if (cfg.mode !== 'test') {
      // Let timers and fetches that start right away finish before "done".
      await sleep(cfg.settle || 50);
      report({ type: 'done', mode: 'run', error: firstError, looped, logs: lines.slice(0, 500) });
      return;
    }
    await sleep(cfg.settle || 60);
    const results = [];
    for (let i = 0; i < cfg.checks.length; i += 1) {
      const c = cfg.checks[i];
      resetGuard();
      let ok = false;
      let msg = '';
      try {
        const test = new Function(`return (${c.src});`)();
        const r = await win.Promise.race([
          win.Promise.resolve().then(() => test(h)),
          sleep(cfg.checkLimit || 5000).then(() => 'This check timed out: something never finished (a promise that never resolves?).'),
        ]);
        if (r === true) ok = true;
        else msg = typeof r === 'string' ? r : '';
      } catch (e) {
        msg = e && e.__loopGuard ? 'A loop in your code never stopped while this check ran.' : (e && e.name && e.name !== 'Error' ? `${e.name}: ${e.message}` : (e && e.message) || String(e));
        if (e && e.__loopGuard) looped = true;
      }
      results.push({ label: c.label, ok, msg });
      report({ type: 'check', index: i, ok, msg });
    }
    report({ type: 'done', mode: 'test', checks: results, error: ranError, looped, logs: lines.slice(0, 500) });
  }
  main();
}

const esc = (s) => JSON.stringify(s).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

// Turns a check function into source text. Checks must be arrow functions or
// `function` expressions that use only their one argument.
export const checkSource = (fn) => (typeof fn === 'string' ? fn : fn.toString());

// A complete HTML document for one run. `code` is already instrumented.
export function buildDoc({ html = '', css = '', code = '', source = '', setup = '', checks = [], api = null, chalk = null, mode = 'run', token = '', settle }) {
  const cfg = {
    token,
    mode,
    code,
    source,
    setup,
    api,
    chalk,
    settle,
    checks: checks.map((c) => ({ label: c.label, src: checkSource(c.test) })),
  };
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<style>*,*::before,*::after{box-sizing:border-box}html,body{margin:0}${css}</style></head>
<body>${html}
<script>(${harnessMain.toString()})(window, ${esc(cfg)});</script>
</body></html>`;
}
