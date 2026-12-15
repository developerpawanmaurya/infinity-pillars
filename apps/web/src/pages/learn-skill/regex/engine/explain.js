// A small tokenizer for JavaScript regex patterns. It powers two things:
// the colour highlighting in the pattern box and the "X-ray" panel that
// explains every piece in plain English. It never runs the pattern.
//
// Each token: { text, kind, desc, depth, group } where kind is one of
// lit, esc, class, dot, quant, anchor, group, close, alt, backref, look, error.
// Joining every token's text gives back the original pattern.

const SHORT = {
  d: 'any digit (0–9)',
  D: 'any character that is not a digit',
  w: 'any word character (letter, digit or _)',
  W: 'any character that is not a word character',
  s: 'any whitespace (space, tab, line break)',
  S: 'any character that is not whitespace',
};
const CONTROL = { n: 'a line break', t: 'a tab', r: 'a carriage return', f: 'a form feed', v: 'a vertical tab', 0: 'a NUL character' };

const show = (c) => (c === ' ' ? 'a space' : `"${c}"`);

export function readEscape(p, i) {
  // p[i] === '\\'
  const c = p[i + 1];
  if (c === undefined) return { len: 1, kind: 'error', desc: 'A lone backslash at the end. Escape what?' };
  if (SHORT[c]) return { len: 2, kind: 'class', desc: SHORT[c] };
  if (c === 'b') return { len: 2, kind: 'anchor', desc: 'a word boundary (edge of a word)' };
  if (c === 'B') return { len: 2, kind: 'anchor', desc: 'a position that is NOT a word boundary' };
  if (CONTROL[c]) return { len: 2, kind: 'esc', desc: CONTROL[c] };
  if (/[1-9]/.test(c)) {
    const m = /^\d+/.exec(p.slice(i + 1));
    return { len: 1 + m[0].length, kind: 'backref', desc: `the same text that group ${m[0]} matched`, ref: Number(m[0]) };
  }
  if (c === 'k' && p[i + 2] === '<') {
    const end = p.indexOf('>', i + 3);
    if (end > 0) return { len: end - i + 1, kind: 'backref', desc: `the same text that group "${p.slice(i + 3, end)}" matched` };
  }
  if ((c === 'p' || c === 'P') && p[i + 2] === '{') {
    const end = p.indexOf('}', i + 3);
    if (end > 0) {
      const prop = p.slice(i + 3, end);
      const names = { L: 'letter', Lu: 'uppercase letter', Ll: 'lowercase letter', N: 'number', P: 'punctuation', S: 'symbol', Nd: 'decimal digit' };
      const what = names[prop] || `character with property ${prop}`;
      return { len: end - i + 1, kind: 'class', desc: c === 'p' ? `any Unicode ${what} (needs the u flag)` : `any character that is not a Unicode ${what} (needs u)` };
    }
  }
  if (c === 'u' && /^[0-9a-fA-F]{4}/.test(p.slice(i + 2))) return { len: 6, kind: 'esc', desc: `the character U+${p.slice(i + 2, i + 6).toUpperCase()}` };
  if (c === 'x' && /^[0-9a-fA-F]{2}/.test(p.slice(i + 2))) return { len: 4, kind: 'esc', desc: `the character with code ${p.slice(i + 2, i + 4).toUpperCase()}` };
  return { len: 2, kind: 'esc', desc: `a literal ${show(c)}` };
}

function describeClass(body, neg) {
  const parts = [];
  let j = 0;
  while (j < body.length) {
    let item;
    let len = 1;
    if (body[j] === '\\') {
      const e = readEscape(body, j);
      item = e.kind === 'esc' ? e.desc.replace(/^a literal /, '') : e.desc;
      len = e.len;
    } else {
      item = body[j] === ' ' ? 'space' : body[j];
    }
    if (body[j + len] === '-' && j + len + 1 < body.length && body[j + len + 1] !== '\\') {
      parts.push(`${item}–${body[j + len + 1]}`);
      j += len + 2;
    } else {
      parts.push(item);
      j += len;
    }
  }
  const list = parts.join(', ');
  if (!body.length) return neg ? 'any character at all' : 'nothing (an empty class never matches)';
  return neg ? `one character that is NOT: ${list}` : `one character from: ${list}`;
}

export function tokenize(p) {
  const out = [];
  const stack = [];
  let groupCount = 0;
  let i = 0;
  const push = (t) => out.push({ depth: stack.length, group: stack.length ? stack[stack.length - 1] : 0, ...t });

  while (i < p.length) {
    const c = p[i];
    if (c === '\\') {
      const e = readEscape(p, i);
      push({ text: p.slice(i, i + e.len), kind: e.kind, desc: e.desc });
      i += e.len;
    } else if (c === '[') {
      let j = i + 1;
      const neg = p[j] === '^';
      if (neg) j += 1;
      while (j < p.length && p[j] !== ']') j += p[j] === '\\' ? 2 : 1;
      if (j >= p.length) {
        push({ text: p.slice(i), kind: 'error', desc: 'This [ is never closed with ]' });
        i = p.length;
      } else {
        const body = p.slice(i + (neg ? 2 : 1), j);
        push({ text: p.slice(i, j + 1), kind: 'class', desc: describeClass(body, neg) });
        i = j + 1;
      }
    } else if (c === '(') {
      const rest = p.slice(i);
      let m;
      if (rest.startsWith('(?:')) { stack.push(-1); push({ text: '(?:', kind: 'group', desc: 'start a group that does not capture', depth: stack.length - 1 }); i += 3; }
      else if (rest.startsWith('(?=')) { stack.push(-2); push({ text: '(?=', kind: 'look', desc: 'lookahead: only if what follows matches…', depth: stack.length - 1 }); i += 3; }
      else if (rest.startsWith('(?!')) { stack.push(-2); push({ text: '(?!', kind: 'look', desc: 'negative lookahead: only if what follows does NOT match…', depth: stack.length - 1 }); i += 3; }
      else if (rest.startsWith('(?<=')) { stack.push(-2); push({ text: '(?<=', kind: 'look', desc: 'lookbehind: only if what comes before matches…', depth: stack.length - 1 }); i += 4; }
      else if (rest.startsWith('(?<!')) { stack.push(-2); push({ text: '(?<!', kind: 'look', desc: 'negative lookbehind: only if what comes before does NOT match…', depth: stack.length - 1 }); i += 4; }
      else if ((m = /^\(\?<([A-Za-z_$][\w$]*)>/.exec(rest))) {
        groupCount += 1;
        stack.push(groupCount);
        push({ text: m[0], kind: 'group', desc: `start group ${groupCount}, named "${m[1]}" (captures)`, depth: stack.length - 1, group: groupCount });
        i += m[0].length;
      } else {
        groupCount += 1;
        stack.push(groupCount);
        push({ text: '(', kind: 'group', desc: `start capture group ${groupCount}`, depth: stack.length - 1, group: groupCount });
        i += 1;
      }
    } else if (c === ')') {
      if (!stack.length) {
        push({ text: ')', kind: 'error', desc: 'This ) has no matching (' });
      } else {
        const g = stack.pop();
        const what = g > 0 ? `end of group ${g}` : g === -2 ? 'end of the lookaround' : 'end of the group';
        out.push({ text: ')', kind: g === -2 ? 'look' : 'group', desc: what, depth: stack.length, group: g, close: true });
      }
      i += 1;
    } else if (c === '|') {
      push({ text: '|', kind: 'alt', desc: stack.length ? 'OR: try the other side within this group' : 'OR: try the other side of the whole pattern' });
      i += 1;
    } else if (c === '^') {
      push({ text: '^', kind: 'anchor', desc: 'the start of the text (or of a line, with m)' });
      i += 1;
    } else if (c === '$') {
      push({ text: '$', kind: 'anchor', desc: 'the end of the text (or of a line, with m)' });
      i += 1;
    } else if (c === '.') {
      push({ text: '.', kind: 'dot', desc: 'any single character (except a line break, unless s)' });
      i += 1;
    } else if (c === '*' || c === '+' || c === '?' || c === '{') {
      let text = c;
      let desc;
      let exact = false;
      if (c === '{') {
        const m = /^\{(\d+)(,(\d*))?\}/.exec(p.slice(i));
        if (!m) {
          push({ text: '{', kind: 'lit', desc: 'a literal "{"' });
          i += 1;
          continue;
        }
        text = m[0];
        exact = m[2] === undefined;
        desc = m[2] === undefined ? `exactly ${m[1]} times` : m[3] === '' ? `${m[1]} or more times` : `between ${m[1]} and ${m[3]} times`;
      } else {
        desc = { '*': 'zero or more times', '+': 'one or more times', '?': 'optional (zero or one time)' }[c];
      }
      const prev = out[out.length - 1];
      const nothing = !prev || prev.kind === 'alt' || prev.kind === 'quant' || prev.text === '^'
        || ((prev.kind === 'group' || prev.kind === 'look') && !prev.close);
      if (nothing) {
        push({ text, kind: 'error', desc: `Nothing to repeat before ${text}` });
        i += text.length;
        continue;
      }
      if (p[i + text.length] === '?') {
        text += '?';
        desc += ', as few as possible (lazy)';
      } else if (c !== '?' && !exact) {
        desc += ', as many as possible';
      }
      push({ text, kind: 'quant', desc: `…the previous item, ${desc}` });
      i += text.length;
    } else {
      push({ text: c, kind: 'lit', desc: `the character ${show(c)}` });
      i += 1;
    }
  }
  for (let k = 0; k < stack.length; k += 1) {
    out.push({ text: '', kind: 'error', desc: 'A ( is never closed with )', depth: 0, group: 0 });
  }

  // Merge runs of plain characters, keeping a quantified last character apart.
  const merged = [];
  for (let k = 0; k < out.length; k += 1) {
    const t = out[k];
    const prev = merged[merged.length - 1];
    const next = out[k + 1];
    if (t.kind === 'lit' && prev && prev.kind === 'lit' && prev.depth === t.depth && !(next && next.kind === 'quant')) {
      prev.text += t.text;
      prev.desc = `the text "${prev.text}"`;
    } else {
      merged.push({ ...t });
    }
  }
  return merged.filter((t) => t.text !== '' || t.kind === 'error');
}

// Colour index for a capture group (cycles through the palette in the CSS).
export const groupHue = (n) => (n > 0 ? ((n - 1) % 5) + 1 : 0);
