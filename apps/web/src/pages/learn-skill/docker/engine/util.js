// Shared helpers for the simulated shell: output lines, tables, flags, ids.
import { shortHash } from './dockerfile.js';

export const line = (s, c = '') => ({ s: String(s), c });
export const err = (s) => line(s, 'err');
export const ok = (s) => line(s, 'ok');
export const dim = (s) => line(s, 'dim');
export const warn = (s) => line(s, 'warn');

export function table(head, rows) {
  const all = [head, ...rows].map((r) => r.map((x) => String(x ?? '')));
  const widths = head.map((_, i) => Math.max(...all.map((r) => r[i].length)));
  return all.map((r, ri) => line(r.map((x, i) => (i === r.length - 1 ? x : x.padEnd(widths[i] + 3))).join('').trimEnd(), ri === 0 ? 'head' : ''));
}

export function newId(w, salt = '') {
  w.seq += 1;
  return shortHash(`${w.seq}:${salt}`) + shortHash(`${salt}:${w.seq}`).slice(0, 4);
}

// Generic flag parser. spec: { valueFlags: Set of names that take a value, aliases: {short: long} }
export function parseFlags(args, spec) {
  const flags = {};
  const pos = [];
  const add = (k, v) => {
    const key = spec.aliases?.[k] || k;
    if (spec.multi?.has(key)) (flags[key] = flags[key] || []).push(v);
    else flags[key] = v;
  };
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (spec.stopAtFirstPositional && pos.length >= spec.stopAtFirstPositional) { pos.push(a); continue; }
    if (a === '--') { pos.push(...args.slice(i + 1)); break; }
    if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      const name = eq > 0 ? a.slice(2, eq) : a.slice(2);
      const key = spec.aliases?.[name] || name;
      if (spec.valueFlags.has(key)) {
        if (eq > 0) add(name, a.slice(eq + 1));
        else { add(name, args[i + 1]); i += 1; }
      } else add(name, eq > 0 ? a.slice(eq + 1) : true);
      continue;
    }
    if (a.startsWith('-') && a.length > 1 && !/^-\d/.test(a)) {
      const chars = a.slice(1);
      for (let j = 0; j < chars.length; j += 1) {
        const ch = chars[j];
        const key = spec.aliases?.[ch] || ch;
        if (spec.valueFlags.has(key)) {
          const rest = chars.slice(j + 1);
          if (rest) add(ch, rest.replace(/^=/, ''));
          else { add(ch, args[i + 1]); i += 1; }
          break;
        }
        add(ch, true);
      }
      continue;
    }
    pos.push(a);
  }
  return { flags, pos };
}

export function ago(seq, now) {
  const d = Math.max(1, now - seq);
  return d < 2 ? 'About a minute ago' : `${d} minutes ago`;
}

export function parseMem(s) {
  if (s === undefined || s === null) return null;
  const m = String(s).trim().match(/^(\d+(?:\.\d+)?)\s*([kKmMgG]i?|[bB])?[bB]?$/);
  if (!m) return NaN;
  const n = parseFloat(m[1]);
  const u = (m[2] || 'b').toLowerCase();
  if (u.startsWith('k')) return n / 1024;
  if (u.startsWith('m')) return n;
  if (u.startsWith('g')) return n * 1024;
  return n / (1024 * 1024);
}
