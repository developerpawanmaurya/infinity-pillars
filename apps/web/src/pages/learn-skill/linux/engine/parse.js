// A small POSIX-ish shell parser: quotes, escapes, $VAR, ${VAR}, $(cmd),
// `cmd`, $((math)), pipes, && || ; &, redirections (> >> < 2> 2>&1 &> << <<<),
// here-documents, and if / for / while / until blocks.
// Throws Incomplete when the input needs another line (open quote, open
// block, trailing pipe...), so the terminal can show a "> " continuation.

export class Incomplete extends Error {
  constructor(what) { super(`incomplete: ${what}`); this.what = what; }
}
export class SyntaxErr extends Error {}

const OP_CHARS = new Set(['|', '&', ';', '<', '>', '(', ')']);
const RESERVED = new Set(['if', 'then', 'elif', 'else', 'fi', 'for', 'in', 'do', 'done', 'while', 'until', '{', '}', '!']);

function matchParen(src, i) {
  // src[i] is just after an opening "(" — find the matching ")" respecting quotes.
  let depth = 1;
  let q = null;
  for (let j = i; j < src.length; j += 1) {
    const c = src[j];
    if (q) {
      if (c === '\\' && q === '"') { j += 1; continue; }
      if (c === q) q = null;
      continue;
    }
    if (c === '\\') { j += 1; continue; }
    if (c === '"' || c === "'") { q = c; continue; }
    if (c === '(') depth += 1;
    else if (c === ')') { depth -= 1; if (depth === 0) return j; }
  }
  return -1;
}

// Parse a $-expansion starting at src[i] === '$'. Returns [part, nextIndex].
function dollar(src, i, q) {
  const n = src[i + 1];
  if (n === '(' && src[i + 2] === '(') {
    const end = src.indexOf('))', i + 3);
    if (end < 0) throw new Incomplete('$((');
    return [{ k: 'arith', src: src.slice(i + 3, end), q }, end + 2];
  }
  if (n === '(') {
    const end = matchParen(src, i + 2);
    if (end < 0) throw new Incomplete('$(');
    return [{ k: 'cmd', src: src.slice(i + 2, end), q }, end + 1];
  }
  if (n === '{') {
    const end = src.indexOf('}', i + 2);
    if (end < 0) throw new Incomplete('${');
    return [{ k: 'var', name: src.slice(i + 2, end), q }, end + 1];
  }
  if (n && /[?#@*$!0-9]/.test(n)) return [{ k: 'var', name: n, q }, i + 2];
  const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i + 1));
  if (m) return [{ k: 'var', name: m[0], q }, i + 1 + m[0].length];
  return [{ k: 'lit', v: '$', q }, i + 1];
}

export function lex(src) {
  const toks = [];
  let i = 0;
  let pendingHeredocs = []; // tokens waiting for their body
  let wantDelim = null;
  const pushLit = (parts, v, q) => {
    const last = parts[parts.length - 1];
    if (last && last.k === 'lit' && last.q === q) last.v += v;
    else parts.push({ k: 'lit', v, q });
  };
  while (i < src.length) {
    const c = src[i];
    if (c === ' ' || c === '\t' || c === '\r') { i += 1; continue; }
    if (c === '\\' && src[i + 1] === '\n') { i += 2; continue; }
    if (c === '#') { while (i < src.length && src[i] !== '\n') i += 1; continue; }
    if (c === '\n') {
      toks.push({ t: 'op', v: '\n' });
      i += 1;
      // Read here-document bodies that were opened on this line.
      for (const h of pendingHeredocs) {
        const lines = [];
        for (;;) {
          if (i >= src.length) throw new Incomplete('heredoc');
          let e = src.indexOf('\n', i);
          const last = e < 0;
          if (last) e = src.length;
          let line = src.slice(i, e);
          i = last ? e : e + 1;
          if (h.strip) line = line.replace(/^\t+/, '');
          if (line === h.delim) break;
          if (last) throw new Incomplete('heredoc');
          lines.push(line);
        }
        h.body = lines.length ? `${lines.join('\n')}\n` : '';
      }
      pendingHeredocs = [];
      continue;
    }
    // fd-prefixed redirections: 2> 2>> 2>&1 1>
    if (/[0-9]/.test(c) && (src[i + 1] === '>' || src[i + 1] === '<')) {
      const prev = src[i - 1];
      if (i === 0 || prev === ' ' || prev === '\t' || prev === '\n' || OP_CHARS.has(prev)) {
        const fd = Number(c);
        i += 1;
        const op = src.startsWith('>>', i) ? '>>' : src.startsWith('>&', i) ? '>&' : src[i];
        i += op.length;
        toks.push({ t: 'redir', op, fd });
        continue;
      }
    }
    if (OP_CHARS.has(c)) {
      const three = src.slice(i, i + 3);
      const two = src.slice(i, i + 2);
      let op;
      if (three === '<<<') op = '<<<';
      else if (three === '<<-') op = '<<-';
      else if (['&&', '||', '>>', '<<', '&>', '>&', ';;'].includes(two)) op = two;
      else op = c;
      i += op.length;
      if (op === '<<' || op === '<<-') {
        const tok = { t: 'redir', op: '<<', fd: 0, strip: op === '<<-' };
        toks.push(tok);
        wantDelim = tok;
        continue;
      }
      if (['>', '>>', '<', '&>', '>&', '<<<'].includes(op)) {
        toks.push({ t: 'redir', op, fd: op.startsWith('<') ? 0 : 1 });
        continue;
      }
      toks.push({ t: 'op', v: op });
      continue;
    }
    // A word.
    const parts = [];
    let raw = '';
    const start = i;
    while (i < src.length) {
      const ch = src[i];
      if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || OP_CHARS.has(ch)) break;
      if (ch === '\\') {
        if (i + 1 >= src.length) throw new Incomplete('\\');
        if (src[i + 1] === '\n') { i += 2; continue; }
        pushLit(parts, src[i + 1], 1);
        i += 2;
        continue;
      }
      if (ch === "'") {
        const end = src.indexOf("'", i + 1);
        if (end < 0) throw new Incomplete("'");
        pushLit(parts, src.slice(i + 1, end), 1);
        if (end === i + 1) parts.push({ k: 'lit', v: '', q: 1 });
        i = end + 1;
        continue;
      }
      if (ch === '"') {
        let j = i + 1;
        let any = false;
        for (;;) {
          if (j >= src.length) throw new Incomplete('"');
          const d = src[j];
          if (d === '"') break;
          if (d === '\\' && j + 1 < src.length && '$`"\\\n'.includes(src[j + 1])) {
            if (src[j + 1] !== '\n') pushLit(parts, src[j + 1], 2);
            j += 2; any = true;
            continue;
          }
          if (d === '$') {
            const [p, nj] = dollar(src, j, 2);
            if (p.k === 'lit') pushLit(parts, '$', 2); else parts.push(p);
            j = nj; any = true;
            continue;
          }
          if (d === '`') {
            const end = src.indexOf('`', j + 1);
            if (end < 0) throw new Incomplete('`');
            parts.push({ k: 'cmd', src: src.slice(j + 1, end), q: 2 });
            j = end + 1; any = true;
            continue;
          }
          pushLit(parts, d, 2);
          j += 1; any = true;
        }
        if (!any) parts.push({ k: 'lit', v: '', q: 2 });
        i = j + 1;
        continue;
      }
      if (ch === '$') {
        const [p, ni] = dollar(src, i, 0);
        if (p.k === 'lit') pushLit(parts, '$', 0); else parts.push(p);
        i = ni;
        continue;
      }
      if (ch === '`') {
        const end = src.indexOf('`', i + 1);
        if (end < 0) throw new Incomplete('`');
        parts.push({ k: 'cmd', src: src.slice(i + 1, end), q: 0 });
        i = end + 1;
        continue;
      }
      pushLit(parts, ch, 0);
      i += 1;
    }
    raw = src.slice(start, i);
    const tok = { t: 'word', parts, raw };
    if (wantDelim) {
      wantDelim.delim = parts.map((p) => (p.k === 'lit' ? p.v : '')).join('');
      wantDelim.quoted = parts.some((p) => p.q);
      pendingHeredocs.push(wantDelim);
      wantDelim = null;
    }
    toks.push(tok);
  }
  if (pendingHeredocs.length) throw new Incomplete('heredoc');
  toks.push({ t: 'eof' });
  return toks;
}

export const plainWord = (tok) => (tok && tok.t === 'word' && tok.parts.length === 1 && tok.parts[0].k === 'lit' && tok.parts[0].q === 0 ? tok.parts[0].v : null);

export function parse(src) {
  const toks = lex(src);
  let p = 0;
  const peek = () => toks[p];
  const next = () => toks[p++];
  const isOp = (v) => peek().t === 'op' && peek().v === v;
  const isWord = (w) => plainWord(peek()) === w;
  const skipNl = () => { while (isOp('\n') || isOp(';')) p += 1; };
  const skipNewlines = () => { while (isOp('\n')) p += 1; };
  const expectWord = (w) => {
    skipNl();
    if (peek().t === 'eof') throw new Incomplete(w);
    if (!isWord(w)) throw new SyntaxErr(`syntax error near unexpected token \`${peek().v || peek().raw || 'newline'}'`);
    p += 1;
  };

  function parseList(stops) {
    const items = [];
    for (;;) {
      skipNewlines();
      const t = peek();
      if (t.t === 'eof') break;
      if (t.t === 'word' && stops.includes(plainWord(t))) break;
      if (t.t === 'op' && t.v === ')') break;
      if (t.t === 'op' && (t.v === ';' || t.v === '&')) throw new SyntaxErr(`syntax error near unexpected token \`${t.v}'`);
      const node = parseAndOr();
      let sep = ';';
      if (isOp(';') || isOp('&') || isOp('\n')) sep = next().v;
      items.push({ node, bg: sep === '&' });
      if (!(sep === ';' || sep === '&' || sep === '\n')) {
        const t2 = peek();
        if (t2.t === 'eof' || (t2.t === 'word' && stops.includes(plainWord(t2))) || (t2.t === 'op' && t2.v === ')')) break;
        throw new SyntaxErr(`syntax error near unexpected token \`${t2.v || t2.raw}'`);
      }
    }
    return { t: 'list', items };
  }

  function parseAndOr() {
    const first = parsePipeline();
    const rest = [];
    while (isOp('&&') || isOp('||')) {
      const op = next().v;
      skipNewlines();
      if (peek().t === 'eof') throw new Incomplete(op);
      rest.push({ op, node: parsePipeline() });
    }
    return { t: 'andor', first, rest };
  }

  function parsePipeline() {
    let bang = false;
    if (isWord('!')) { p += 1; bang = true; }
    const cmds = [parseCommand()];
    while (isOp('|')) {
      p += 1;
      skipNewlines();
      if (peek().t === 'eof') throw new Incomplete('|');
      cmds.push(parseCommand());
    }
    return { t: 'pipe', cmds, bang };
  }

  function parseRedirs(node) {
    while (peek().t === 'redir') {
      const r = next();
      const target = next();
      if (!target || target.t !== 'word') {
        if (!target || target.t === 'eof') throw new SyntaxErr('syntax error near unexpected token `newline\'');
        throw new SyntaxErr(`syntax error near unexpected token \`${target.v}'`);
      }
      node.redirs.push({ op: r.op, fd: r.fd, word: target, heredoc: r.op === '<<' ? r : null });
    }
    return node;
  }

  function parseCommand() {
    const w = plainWord(peek());
    if (w === 'if') {
      p += 1;
      const clauses = [];
      const cond = parseList(['then']);
      expectWord('then');
      const body = parseList(['elif', 'else', 'fi']);
      clauses.push({ cond, body });
      let elseBody = null;
      for (;;) {
        skipNl();
        if (peek().t === 'eof') throw new Incomplete('fi');
        if (isWord('elif')) {
          p += 1;
          const c2 = parseList(['then']);
          expectWord('then');
          clauses.push({ cond: c2, body: parseList(['elif', 'else', 'fi']) });
        } else if (isWord('else')) {
          p += 1;
          elseBody = parseList(['fi']);
        } else if (isWord('fi')) { p += 1; break; } else throw new SyntaxErr('syntax error: expected `fi\'');
      }
      return parseRedirs({ t: 'if', clauses, elseBody, redirs: [] });
    }
    if (w === 'for') {
      p += 1;
      const name = plainWord(next());
      if (!name || !/^[A-Za-z_]\w*$/.test(name)) throw new SyntaxErr('syntax error: bad for loop variable');
      let words = null;
      skipNewlines();
      if (isWord('in')) {
        p += 1;
        words = [];
        while (peek().t === 'word') words.push(next());
      }
      skipNl();
      if (peek().t === 'eof') throw new Incomplete('do');
      expectWord('do');
      const body = parseList(['done']);
      if (peek().t === 'eof') throw new Incomplete('done');
      expectWord('done');
      return parseRedirs({ t: 'for', name, words, body, redirs: [] });
    }
    if (w === 'while' || w === 'until') {
      p += 1;
      const cond = parseList(['do']);
      if (peek().t === 'eof') throw new Incomplete('do');
      expectWord('do');
      const body = parseList(['done']);
      if (peek().t === 'eof') throw new Incomplete('done');
      expectWord('done');
      return parseRedirs({ t: 'while', until: w === 'until', cond, body, redirs: [] });
    }
    if (w === '{') {
      p += 1;
      const body = parseList(['}']);
      if (peek().t === 'eof') throw new Incomplete('}');
      expectWord('}');
      return parseRedirs({ t: 'group', body, redirs: [] });
    }
    if (isOp('(')) {
      p += 1;
      const body = parseList([]);
      if (peek().t === 'eof') throw new Incomplete(')');
      if (!isOp(')')) throw new SyntaxErr('syntax error: expected `)\'');
      p += 1;
      return parseRedirs({ t: 'subshell', body, redirs: [] });
    }
    if (w && ['then', 'elif', 'else', 'fi', 'do', 'done', '}', 'in'].includes(w)) {
      throw new SyntaxErr(`syntax error near unexpected token \`${w}'`);
    }
    const node = { t: 'cmd', assigns: [], words: [], redirs: [] };
    for (;;) {
      const t = peek();
      if (t.t === 'redir') { parseRedirs(node); continue; }
      if (t.t !== 'word') break;
      if (!node.words.length) {
        const lit = t.parts[0];
        if (lit && lit.k === 'lit' && lit.q === 0) {
          const m = /^([A-Za-z_][A-Za-z0-9_]*)=/.exec(lit.v);
          if (m) {
            const parts = [{ ...lit, v: lit.v.slice(m[0].length) }, ...t.parts.slice(1)];
            node.assigns.push({ name: m[1], parts });
            p += 1;
            continue;
          }
        }
      }
      node.words.push(next());
    }
    if (!node.words.length && !node.assigns.length && !node.redirs.length) {
      const t = peek();
      if (t.t === 'eof') throw new Incomplete('command');
      throw new SyntaxErr(`syntax error near unexpected token \`${t.v === '\n' ? 'newline' : t.v || t.raw}'`);
    }
    return node;
  }

  const list = parseList([]);
  if (peek().t !== 'eof') {
    const t = peek();
    throw new SyntaxErr(`syntax error near unexpected token \`${t.v || t.raw}'`);
  }
  return list;
}

export { RESERVED };
