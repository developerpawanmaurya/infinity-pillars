// Shared helpers for the command implementations.
import { normalize, can, sizeOf, basename } from './vfs.js';

export const C = {
  dir: '\x1b[1;34m', exe: '\x1b[1;32m', link: '\x1b[1;36m', arch: '\x1b[1;31m', match: '\x1b[1;31m',
  file: '\x1b[35m', num: '\x1b[32m', sep: '\x1b[36m', warn: '\x1b[1;33m', ok: '\x1b[1;32m', bad: '\x1b[1;31m',
  dim: '\x1b[2m', bold: '\x1b[1m', vesta: '\x1b[1;36m', r: '\x1b[0m',
};
export const paint = (tty, color, s) => (tty ? `${color}${s}${C.r}` : s);

export class ExitSignal extends Error {
  constructor(code) { super('exit'); this.code = code; }
}

export class UsageError extends Error {
  constructor(msg, code = 2) { super(msg); this.code = code; }
}

// Generic option parser. spec: { flags: 'abc', values: 'nk', long: { '--all': 'a', '--lines': 'n' }, numeric: 'n' }
export function opts(args, spec = {}) {
  const o = {};
  const rest = [];
  const flags = spec.flags || '';
  const values = spec.values || '';
  const long = spec.long || {};
  let i = 0;
  for (; i < args.length; i += 1) {
    const a = args[i];
    if (a === '--') { rest.push(...args.slice(i + 1)); break; }
    if (a.startsWith('--') && a.length > 2) {
      const [k, v] = a.split('=');
      const key = long[k];
      if (key === undefined) {
        if (spec.unknownLong === 'keep') { rest.push(a); continue; }
        throw new UsageError(`unrecognized option '${k}'`);
      }
      if (values.includes(key)) o[key] = v !== undefined ? v : args[++i];
      else o[key] = true;
      continue;
    }
    if (spec.numeric && /^-\d+$/.test(a)) { o[spec.numeric] = a.slice(1); continue; }
    if (a.startsWith('-') && a.length > 1 && !(spec.stopAtFirst && rest.length)) {
      if (spec.plusOk && /^-?\+/.test(a)) { rest.push(a); continue; }
      let ok = true;
      for (let j = 1; j < a.length; j += 1) {
        const f = a[j];
        if (values.includes(f)) {
          o[f] = a.length > j + 1 ? a.slice(j + 1) : args[++i];
          if (o[f] === undefined) throw new UsageError(`option requires an argument -- '${f}'`);
          break;
        }
        if (flags.includes(f)) { o[f] = o[f] ? (o[f] === true ? 2 : o[f] + 1) : true; continue; }
        ok = false;
        if (spec.loose) break;
        throw new UsageError(`invalid option -- '${f}'`);
      }
      if (!ok && spec.loose) rest.push(a);
      continue;
    }
    if (spec.stopAtFirst) { rest.push(...args.slice(i)); break; }
    rest.push(a);
  }
  return { o, rest };
}

// Read each named file (or stdin) as text. Missing files report and set code.
export function inputs(ctx, files, name) {
  const out = [];
  let code = 0;
  if (!files.length) return { list: [{ name: '(standard input)', text: ctx.stdin(), stdin: true }], code };
  for (const f of files) {
    if (f === '-') { out.push({ name: '(standard input)', text: ctx.stdin(), stdin: true }); continue; }
    const r = readText(ctx, f);
    if (r.error) { ctx.err(`${name}: ${f}: ${r.error}\n`); code = 1; continue; }
    out.push({ name: f, text: r.text });
  }
  return { list: out, code };
}

export function readText(ctx, path) {
  let n;
  try { n = ctx.vfs.lookup(path, ctx.sh.cwd, { user: ctx.sh.user }).node; } catch (e) { return { error: e.message }; }
  if (!n) return { error: 'No such file or directory' };
  if (n.t === 'd') return { error: 'Is a directory' };
  if (!can(n, ctx.sh.user, 'r')) return { error: 'Permission denied' };
  if (n.arch || n.bin) return { text: binaryText(n), binary: true, node: n };
  return { text: n.c || '', node: n };
}

export function binaryText(n) {
  if (n.bin) return '\x7fELF\x02\x01\x01\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0002\u0000>\u0000\u0001\u0000\u0000\u0000▒▒@\u0000\u0000\u0000▒▒▒▒▒▒▒▒▒▒▒ \n';
  return '\x1f\x8b\x08\u0000▒▒▒▒\u0000\u0003▒W▒n▒6▒▒+▒▒▒▒▒▒▒▒▒▒▒▒\n';
}

export const lines = (text) => {
  if (!text) return [];
  const ls = text.split('\n');
  if (ls[ls.length - 1] === '') ls.pop();
  return ls;
};
export const joinLines = (ls) => (ls.length ? `${ls.join('\n')}\n` : '');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function lsTime(ms) {
  const d = new Date(ms);
  return `${MONTHS[d.getUTCMonth()]} ${String(d.getUTCDate()).padStart(2, ' ')} ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
}
export function fmtDate(ms, fmt) {
  const d = new Date(ms);
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const p = (n, w = 2) => String(n).padStart(w, '0');
  if (!fmt) return `${days[d.getUTCDay()]} ${MONTHS[d.getUTCMonth()]} ${String(d.getUTCDate()).padStart(2, ' ')} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())} SST ${d.getUTCFullYear()}`;
  return fmt.replace(/%([a-zA-Z%])/g, (_, c) => ({
    Y: d.getUTCFullYear(), m: p(d.getUTCMonth() + 1), d: p(d.getUTCDate()), H: p(d.getUTCHours()), M: p(d.getUTCMinutes()), S: p(d.getUTCSeconds()),
    y: p(d.getUTCFullYear() % 100), b: MONTHS[d.getUTCMonth()], a: days[d.getUTCDay()], F: `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`,
    T: `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}`, s: Math.floor(ms / 1000), '%': '%', Z: 'SST',
  }[c] ?? `%${c}`));
}

export function human(n) {
  if (n < 1024) return String(n);
  const u = ['K', 'M', 'G', 'T'];
  let v = n; let i = -1;
  do { v /= 1024; i += 1; } while (v >= 1024 && i < u.length - 1);
  return `${v < 10 ? Math.ceil(v * 10) / 10 : Math.ceil(v)}${u[i]}`;
}

// Basic (BRE) or extended regex → JS RegExp source.
export function toJsRegex(pat, { extended = false, fixed = false, word = false, line = false } = {}) {
  let src;
  if (fixed) src = pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  else if (extended) src = pat.replace(/\[\[:(\w+):\]\]/g, (_, c) => `[${posixClass(c)}]`).replace(/\[:(\w+):\]/g, (_, c) => posixClass(c));
  else {
    src = '';
    for (let i = 0; i < pat.length; i += 1) {
      const c = pat[i];
      if (c === '\\' && i + 1 < pat.length) {
        const n = pat[i + 1];
        if ('(){}|+?'.includes(n)) src += n;
        else src += `\\${n}`;
        i += 1;
      } else if ('(){}|+?'.includes(c)) src += `\\${c}`;
      else src += c;
    }
    src = src.replace(/\[\[:(\w+):\]\]/g, (_, c) => `[${posixClass(c)}]`).replace(/\[:(\w+):\]/g, (_, c) => posixClass(c));
  }
  if (word) src = `\\b(?:${src})\\b`;
  if (line) src = `^(?:${src})$`;
  return src;
}
function posixClass(c) {
  return { upper: 'A-Z', lower: 'a-z', digit: '0-9', alpha: 'A-Za-z', alnum: 'A-Za-z0-9', space: ' \\t\\n\\r\\f\\v', punct: '!-\\/:-@\\[-`{-~', xdigit: '0-9A-Fa-f', blank: ' \\t' }[c] || '';
}

export function safeRegex(src, flags, name) {
  try { return new RegExp(src, flags); } catch (e) { throw new UsageError(`${name ? `${name}: ` : ''}invalid regular expression: ${e.message.replace(/^Invalid regular expression: /, '')}`); }
}

// Resolve a path for a command, reporting errors in GNU style.
export function stat(ctx, path, { follow = true } = {}) {
  try {
    const r = ctx.vfs.lookup(path, ctx.sh.cwd, { follow, user: ctx.sh.user });
    return { node: r.node, abs: r.abs, error: r.node ? null : 'No such file or directory' };
  } catch (e) {
    return { node: null, abs: normalize(path, ctx.sh.cwd), error: e.message };
  }
}

export { normalize, can, sizeOf, basename };

const esc = (s) => s.replace(/[.+^${}()|\\]/g, '\\$&');

// Shell glob → RegExp (anchored). Backslash escapes a character.
export function globToRegex(pat, flags = '', anySlash = false) {
  let re = '';
  for (let i = 0; i < pat.length; i += 1) {
    const c = pat[i];
    if (c === '\\' && i + 1 < pat.length) { re += esc(pat[i + 1]).replace(/[*?[\]]/g, '\\$&'); i += 1; } else if (c === '*') re += anySlash ? '[\\s\\S]*' : '[^/]*';
    else if (c === '?') re += anySlash ? '[\\s\\S]' : '[^/]';
    else if (c === '[') {
      const end = pat.indexOf(']', i + 2);
      if (end < 0) { re += '\\['; continue; }
      let cls = pat.slice(i + 1, end);
      if (cls[0] === '!') cls = `^${cls.slice(1)}`;
      re += `[${cls.replace(/\\/g, '\\\\')}]`;
      i = end;
    } else re += esc(c).replace(/[\]]/g, '\\]');
  }
  return new RegExp(`^${re}$`, flags);
}
