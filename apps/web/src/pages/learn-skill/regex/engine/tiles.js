// Cipher Room builds patterns out of type: each piece of a pattern is one
// metal slug that the codebreaker sets in the composing stick. This module
// cuts a pattern (or a replacement) into those slugs. Joining the slugs always
// gives back the exact text, for any input, finished or not.
import { readEscape } from './explain.js';

const GROUP_OPENERS = ['(?<=', '(?<!', '(?:', '(?=', '(?!'];

function readQuant(p, i) {
  const c = p[i];
  if (c === '*' || c === '+' || c === '?') return c;
  if (c === '{') {
    const m = /^\{\d+(,\d*)?\}/.exec(p.slice(i));
    if (m) return m[0];
  }
  return null;
}

// kind: lit, esc, class, set, dot, quant, lazy, anchor, group, close, alt, backref, look
export function splitPattern(p) {
  const out = [];
  let i = 0;
  let inClass = false;
  let lit = '';
  const flush = () => { if (lit) { out.push(lit); lit = ''; } };
  while (i < p.length) {
    const c = p[i];
    if (inClass) {
      if (c === ']') { out.push(']'); inClass = false; i += 1; continue; }
      let one;
      if (c === '\\') { const e = readEscape(p, i); one = p.slice(i, i + e.len); } else one = c;
      // A range a-z is one slug.
      const after = i + one.length;
      if (p[after] === '-' && p[after + 1] !== undefined && p[after + 1] !== ']') {
        let two = p[after + 1];
        if (two === '\\') { const e = readEscape(p, after + 1); two = p.slice(after + 1, after + 1 + e.len); }
        out.push(one + '-' + two);
        i = after + 1 + two.length;
      } else {
        out.push(one);
        i = after;
      }
      continue;
    }
    if (c === '\\') {
      flush();
      const e = readEscape(p, i);
      out.push(p.slice(i, i + e.len));
      i += e.len;
    } else if (c === '[') {
      flush();
      if (p[i + 1] === '^') { out.push('[^'); i += 2; } else { out.push('['); i += 1; }
      inClass = true;
    } else if (c === '(') {
      flush();
      const rest = p.slice(i);
      const named = /^\(\?<([A-Za-z_$][\w$]*)>/.exec(rest);
      const op = GROUP_OPENERS.find((g) => rest.startsWith(g));
      const t = op || (named ? named[0] : '(');
      out.push(t);
      i += t.length;
    } else if (c === ')' || c === '|' || c === '^' || c === '$' || c === '.') {
      flush();
      out.push(c);
      i += 1;
    } else if (readQuant(p, i)) {
      flush();
      const q = readQuant(p, i);
      out.push(q);
      i += q.length;
      if (p[i] === '?') { out.push('?'); i += 1; }
    } else {
      // A plain character. Keep runs together, but a character that is about
      // to be repeated stands alone (in "colou?r" the u is its own slug).
      if (readQuant(p, i + 1) && lit) flush();
      lit += c;
      i += 1;
      if (readQuant(p, i)) flush();
    }
  }
  flush();
  return out;
}

export function splitReplacement(r) {
  const out = [];
  let lit = '';
  let i = 0;
  const flush = () => { if (lit) { out.push(lit); lit = ''; } };
  while (i < r.length) {
    const m = /^\$(\d{1,2}|&|`|'|\$|<[A-Za-z_$][\w$]*>)/.exec(r.slice(i));
    if (m) { flush(); out.push(m[0]); i += m[0].length; } else { lit += r[i]; i += 1; }
  }
  flush();
  return out;
}

// Colour family of a slug, for the nick on its side and the case compartments.
export function tileKind(t, replacement = false) {
  if (replacement) return t.startsWith('$') && t.length > 1 ? 'backref' : 'lit';
  if (t === '[' || t === '[^' || t === ']') return 'set';
  if (t === '.') return 'dot';
  if (t === '|') return 'alt';
  if (t === '^' || t === '$' || t === '\\b' || t === '\\B') return 'anchor';
  if (/^\(\?<[=!]/.test(t) || t === '(?=' || t === '(?!') return 'look';
  if (t.startsWith('(') || t === ')') return 'group';
  if (/^[*+?]$/.test(t) || /^\{\d+(,\d*)?\}$/.test(t)) return 'quant';
  if (/^\\[1-9]/.test(t) || t.startsWith('\\k<')) return 'backref';
  if (/^\\[dDwWsSpP]/.test(t)) return 'class';
  if (/^.-.+$/.test(t) && t.length >= 3 && t.length <= 5) return 'range';
  if (t.startsWith('\\')) return 'esc';
  return 'lit';
}

const KIND_NAME = {
  lit: 'Text', esc: 'Escaped', class: 'Shorthand', set: 'Brackets', range: 'Range', dot: 'Wildcard', quant: 'Repeat',
  anchor: 'Position', group: 'Group', look: 'Lookaround', alt: 'Or', backref: 'Back-reference',
};
export const kindName = (k) => KIND_NAME[k] || k;

const SHORT = { '\\d': 'any digit', '\\D': 'not a digit', '\\w': 'a word character', '\\W': 'not a word character', '\\s': 'whitespace', '\\S': 'not whitespace', '\\b': 'edge of a word', '\\B': 'not the edge of a word' };

// One line on what a slug does, shown when you hover or long-press it.
export function describeTile(t, replacement = false) {
  if (replacement) {
    if (t === '$&') return 'the whole match';
    if (/^\$\d+$/.test(t)) return `what group ${t.slice(1)} captured`;
    if (t.startsWith('$<')) return `what the group named ${t.slice(2, -1)} captured`;
    return `print "${t}"`;
  }
  if (SHORT[t]) return SHORT[t];
  const fixed = {
    '.': 'any one character', '^': 'start of the line', '$': 'end of the line', '|': 'or', '[': 'one of…', '[^': 'one character that is NOT…', ']': 'end of the set',
    '(': 'start a captured group', ')': 'end the group', '(?:': 'start a group that does not capture', '(?=': 'only if followed by…', '(?!': 'only if NOT followed by…',
    '(?<=': 'only if preceded by…', '(?<!': 'only if NOT preceded by…', '*': 'zero or more of the previous', '+': 'one or more of the previous', '?': 'optional, or lazy after a repeat',
  };
  if (fixed[t]) return fixed[t];
  let m;
  if ((m = /^\{(\d+)\}$/.exec(t))) return `exactly ${m[1]} of the previous`;
  if ((m = /^\{(\d+),\}$/.exec(t))) return `${m[1]} or more of the previous`;
  if ((m = /^\{(\d+),(\d+)\}$/.exec(t))) return `${m[1]} to ${m[2]} of the previous`;
  if ((m = /^\(\?<(\w+)>$/.exec(t))) return `start a group named ${m[1]}`;
  if ((m = /^\\([1-9]\d*)$/.exec(t))) return `the same text group ${m[1]} matched`;
  if (t.startsWith('\\p{')) return `any Unicode ${t.slice(3, -1) === 'L' ? 'letter' : t.slice(3, -1)} (needs u)`;
  if (/^.-.$/.test(t)) return `one character from ${t[0]} to ${t[2]}`;
  if (t.startsWith('\\')) return `a real "${t.slice(1)}"`;
  return `the text "${t}"`;
}

// How a slug face prints spaces, so they can be seen.
export const face = (t) => t.replace(/ /g, '␣');
