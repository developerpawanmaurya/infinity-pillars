// The type case for every intercept: which slugs sit in the drawer.
//
// The drawer always holds the slugs of the reference solution (cut by
// engine/tiles.js, or `tiles` when a level casts something special), plus the
// `decoys` listed here: tempting pieces that are wrong, longer, or a trap.
// Replace levels have a second drawer for the print line: `rdecoys`.
// Pieces are counted, so a drawer with one + only allows one +.
import { splitPattern, splitReplacement, tileKind } from '../engine/tiles.js';

const OCTET = String.raw`(25[0-5]|2[0-4]\d|1?\d?\d)`;

export const PLATE_LABEL = { [OCTET]: '0–255' };

const K = {
  'o1-1': { tiles: ['HAL', 'CYON'], decoys: ['hal', 'CYN', 'ON'] },
  'o1-2': { decoys: ['AGENT', 'K', '8'] },
  'o1-3': { decoys: ['.', '142', ','] },
  'o1-4': { decoys: ['B', 'D', 'E'] },
  'o1-5': { decoys: ['a-z', 'K', '4'] },
  'o1-6': { decoys: ['.', 'A-Z', '0-9', '[', ']'] },
  'o2-1': { decoys: ['BEEP', 'E', 'EEE'] },
  'o2-2': { decoys: ['+', '.', '-'] },
  'o2-3': { decoys: ['+', '?', '=>'] },
  'o2-4': { decoys: ['[', '0-9', ']', '\\w', '*'] },
  'o2-5': { decoys: ['{3}', '{4}', '+', '\\w'] },
  'o2-6': { decoys: ['+', '{4}', '{5,}', '\\w'] },
  'o3-1': { decoys: ['$', ' URGENT', '.'] },
  'o3-2': { decoys: ['^', 'OVER.', ' '] },
  'o3-3': { decoys: ['{3,5}', '+', 'a-z', '\\w'] },
  'o3-4': { decoys: ['^', '$', ' ', 'CATS'] },
  'o3-5': { decoys: ['HAWK', '|', 'RAVENS', '\\b'] },
  'o3-6': { decoys: ['HALCYON', '+', '\\w', '[', '0-9', ']'] },
  'o4-1': { decoys: ['*', '?', 'BEEP', '-'] },
  'o4-2': { decoys: ['ROME', 'IN', ' ', '|'] },
  'o4-3': { decoys: ['\\d', '*', '.', ' '] },
  'o4-4': { decoys: ['\\/', '\\w', '*', '.'] },
  'o4-5': { decoys: ['(', 'MRS', '+', '.'] },
  'o4-6': { decoys: ['(', '(?<town>', '{3}', '.'] },
  'o5-1': { decoys: ['[', ']', '+', '\\w'] },
  'o5-2': { decoys: ['\\w', '+', '[^', '<', ']'] },
  'o5-3': { decoys: ['.', '+', '[', '\\w'] },
  'o5-4': { decoys: ['x', '.', '[', ']'], rdecoys: [' ', 'X', '-'] },
  'o5-5': { decoys: ['[', '\\s', '\\S', ']', '+'] },
  'o5-6': { decoys: ['\\s', '+', '\\w', '?'], rdecoys: [' ', '$&'] },
  'o6-1': { decoys: ['\\s', '*', ','], rdecoys: ['$3', ', ', '$&'] },
  'o6-2': { decoys: ['{2}', '+', '/'], rdecoys: ['$4', '-', '$&'] },
  'o6-3': { decoys: ['(', ')', 'RAVEN'], rdecoys: ['$1', '(', ')'] },
  'o6-4': { decoys: ['\\2', '*', '\\s', '.'] },
  'o6-5': { decoys: ['(', '\\w', '*'], rdecoys: ['$1', '$2', 'S', 'W'] },
  'o6-6': { decoys: ['\\w', '+', '\\2', '{2}'], rdecoys: ['$&', '$2', '\\1'] },
  'o7-1': { decoys: ['(', '(?!', ' ', '*'] },
  'o7-2': { decoys: ['(?=', 'CANCEL', '.', '*'] },
  'o7-3': { decoys: ['$', '(?<!', '(?=', '\\w'] },
  'o7-4': { decoys: ['(?<=', '#', '\\b', '[^'] },
  'o7-5': { decoys: ['{8}', '+', '(?!', 'a-z'] },
  'o7-6': { decoys: ['\\b', '{3,}', '*', '(?!'], rdecoys: ['.', '$&', ' '] },
  'o8-1': { decoys: ['\\w', '[', 'a-z', 'A-Z', ']', '*'] },
  'o8-2': { decoys: ['\\d', '\\s', '(', '+', '?'] },
  'o8-3': { tiles: ['^', '(', OCTET, '\\.', ')', '{3}', OCTET, '$'], decoys: ['\\d', '{1,3}', '{4}', '+', '.'] },
  'o8-4': { decoys: ['(', ')', '\\s', '?', '*', '+'] },
  'o8-5': { decoys: ['*', '\\S', '.', '?'] },
  'o8-6': { decoys: ['\\d', '|', '+', '?'], rdecoys: ['->', '$4', ' : '] },
};

const ORDER = ['lit', 'esc', 'dot', 'class', 'set', 'range', 'quant', 'anchor', 'alt', 'group', 'look', 'backref'];

function count(list, replacement) {
  const m = new Map();
  for (const t of list) m.set(t, (m.get(t) || 0) + 1);
  return [...m.entries()]
    .map(([text, n]) => ({ text, n, kind: PLATE_LABEL[text] ? 'plate' : tileKind(text, replacement) }))
    .sort((a, b) => (ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind)) || a.text.localeCompare(b.text));
}

export function solutionTiles(level) {
  return K[level.id]?.tiles || splitPattern(level.solution.pattern);
}

const cache = {};

// { pattern: [{ text, n, kind }], replace: [...] | null }
export function kitFor(level) {
  if (cache[level.id]) return cache[level.id];
  const k = K[level.id] || {};
  const pattern = count([...solutionTiles(level), ...(k.decoys || [])], false);
  const replace = level.mode === 'replace'
    ? count([...splitReplacement(level.solution.replace || ''), ...(k.rdecoys || [])], true)
    : null;
  cache[level.id] = { pattern, replace };
  return cache[level.id];
}

// Turn typed text into slugs, keeping cast plates whole when they appear.
export function cutPattern(text, level) {
  const plates = Object.keys(PLATE_LABEL).filter((p) => (K[level?.id]?.tiles || []).includes(p));
  if (!plates.length) return splitPattern(text);
  const out = [];
  let rest = text;
  while (rest) {
    const idx = plates.map((p) => [rest.indexOf(p), p]).filter(([i]) => i >= 0).sort((a, b) => a[0] - b[0])[0];
    if (!idx) { out.push(...splitPattern(rest)); break; }
    if (idx[0] > 0) out.push(...splitPattern(rest.slice(0, idx[0])));
    out.push(idx[1]);
    rest = rest.slice(idx[0] + idx[1].length);
  }
  return out;
}

