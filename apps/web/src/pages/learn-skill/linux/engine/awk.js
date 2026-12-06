// A compact awk: BEGIN/END, /regex/ and expression patterns, fields, NR/NF,
// print/printf, variables, associative arrays, if/for/while, for-in, and the
// common built-ins (length, substr, index, split, sub, gsub, toupper, tolower,
// int, sprintf, match).
import { opts, inputs, lines, toJsRegex, UsageError } from './util.js';

function tokenize(src) {
  const toks = [];
  let i = 0;
  const lastSig = () => {
    for (let k = toks.length - 1; k >= 0; k -= 1) if (toks[k].t !== 'nl') return toks[k];
    return null;
  };
  while (i < src.length) {
    const c = src[i];
    if (c === ' ' || c === '\t' || c === '\r') { i += 1; continue; }
    if (c === '\\' && src[i + 1] === '\n') { i += 2; continue; }
    if (c === '#') { while (i < src.length && src[i] !== '\n') i += 1; continue; }
    if (c === '\n' || c === ';') { toks.push({ t: 'nl', v: c }); i += 1; continue; }
    if (c === '"') {
      let s = ''; i += 1;
      while (i < src.length && src[i] !== '"') {
        if (src[i] === '\\') { const n = src[i + 1]; s += { n: '\n', t: '\t', '"': '"', '\\': '\\', '/': '/' }[n] ?? `\\${n}`; i += 2; continue; }
        s += src[i]; i += 1;
      }
      i += 1;
      toks.push({ t: 'str', v: s });
      continue;
    }
    const prev = lastSig();
    const operandPos = !prev || (prev.t === 'op' && !([')', ']'].includes(prev.v))) || prev.t === 'nl' || (prev.t === 'kw' && prev.v !== 'getline');
    if (c === '/' && operandPos) {
      let s = ''; i += 1;
      while (i < src.length && src[i] !== '/') { if (src[i] === '\\' && src[i + 1] === '/') { s += '/'; i += 2; continue; } s += src[i]; i += 1; }
      i += 1;
      toks.push({ t: 're', v: s });
      continue;
    }
    const num = /^(\d+\.?\d*(e[+-]?\d+)?|\.\d+)/i.exec(src.slice(i));
    if (num) { toks.push({ t: 'num', v: Number(num[0]) }); i += num[0].length; continue; }
    const id = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i));
    if (id) {
      const w = id[0];
      toks.push({ t: ['BEGIN', 'END', 'if', 'else', 'for', 'in', 'while', 'do', 'print', 'printf', 'next', 'exit', 'delete', 'getline', 'function', 'return', 'break', 'continue'].includes(w) ? 'kw' : 'id', v: w });
      i += w.length;
      continue;
    }
    const ops = ['+=', '-=', '*=', '/=', '%=', '^=', '==', '!=', '<=', '>=', '&&', '||', '++', '--', '!~', '>>'];
    const two = src.slice(i, i + 2);
    if (ops.includes(two)) { toks.push({ t: 'op', v: two }); i += 2; continue; }
    if ('{}()[],<>+-*/%^!=~?:$|'.includes(c)) { toks.push({ t: 'op', v: c }); i += 1; continue; }
    throw new UsageError(`awk: syntax error at source line 1: unexpected character '${c}'`);
  }
  toks.push({ t: 'eof' });
  return toks;
}

function parseProgram(src) {
  const toks = tokenize(src);
  let p = 0;
  const peek = (o = 0) => toks[p + o];
  const is = (t, v) => peek().t === t && (v === undefined || peek().v === v);
  const eat = (t, v) => {
    if (!is(t, v)) throw new UsageError(`awk: syntax error near '${peek().v ?? peek().t}'`);
    return toks[p++];
  };
  const skipNl = () => { while (is('nl')) p += 1; };
  const skipTerm = () => { while (is('nl')) p += 1; };

  // ── expressions (precedence climbing) ──
  const expr = (noIn = false) => ternary(noIn);
  const ternary = (noIn) => {
    const c = orE(noIn);
    if (is('op', '?')) { p += 1; const a = ternary(noIn); eat('op', ':'); const b = ternary(noIn); return { k: 'tern', c, a, b }; }
    if (peek().t === 'op' && ['=', '+=', '-=', '*=', '/=', '%=', '^='].includes(peek().v) && ['var', 'field', 'idx'].includes(c.k)) {
      const op = toks[p++].v;
      return { k: 'assign', op, target: c, value: ternary(noIn) };
    }
    return c;
  };
  const orE = (noIn) => { let l = andE(noIn); while (is('op', '||')) { p += 1; skipNl(); l = { k: 'or', l, r: andE(noIn) }; } return l; };
  const andE = (noIn) => { let l = inE(noIn); while (is('op', '&&')) { p += 1; skipNl(); l = { k: 'and', l, r: inE(noIn) }; } return l; };
  const inE = (noIn) => {
    let l = matchE(noIn);
    while (!noIn && is('kw', 'in')) { p += 1; const arr = eat('id').v; l = { k: 'in', key: l, arr }; }
    return l;
  };
  const matchE = (noIn) => {
    let l = cmpE(noIn);
    while (is('op', '~') || is('op', '!~')) { const neg = toks[p++].v === '!~'; l = { k: 'match', l, r: cmpE(noIn), neg }; }
    return l;
  };
  const cmpE = (noIn) => {
    const l = catE(noIn);
    if (peek().t === 'op' && ['<', '<=', '>', '>=', '==', '!='].includes(peek().v) && !(peek().v === '>' && printDepth)) {
      const op = toks[p++].v;
      return { k: 'cmp', op, l, r: catE(noIn) };
    }
    return l;
  };
  const startsOperand = () => {
    const t = peek();
    if (t.t === 'num' || t.t === 'str' || t.t === 're' || t.t === 'id') return true;
    if (t.t === 'op' && ['$', '(', '!', '-', '+', '++', '--'].includes(t.v)) return !['-', '+'].includes(t.v);
    return t.t === 'kw' && t.v === 'getline';
  };
  const catE = (noIn) => {
    let l = addE();
    while (startsOperand() && !(noIn && is('kw', 'in'))) l = { k: 'cat', l, r: addE() };
    return l;
  };
  const addE = () => { let l = mulE(); while (is('op', '+') || is('op', '-')) { const op = toks[p++].v; l = { k: 'bin', op, l, r: mulE() }; } return l; };
  const mulE = () => { let l = unary(); while (is('op', '*') || is('op', '/') || is('op', '%')) { const op = toks[p++].v; l = { k: 'bin', op, l, r: unary() }; } return l; };
  const unary = () => {
    if (is('op', '!')) { p += 1; return { k: 'not', e: unary() }; }
    if (is('op', '-')) { p += 1; return { k: 'neg', e: unary() }; }
    if (is('op', '+')) { p += 1; return { k: 'num', e: unary() }; }
    return pow();
  };
  const pow = () => { const b = postfix(); if (is('op', '^')) { p += 1; return { k: 'bin', op: '^', l: b, r: unary() }; } return b; };
  const postfix = () => {
    if (is('op', '++') || is('op', '--')) { const op = toks[p++].v; return { k: 'incdec', op, pre: true, target: primary() }; }
    const e = primary();
    if ((is('op', '++') || is('op', '--')) && ['var', 'field', 'idx'].includes(e.k)) { const op = toks[p++].v; return { k: 'incdec', op, pre: false, target: e }; }
    return e;
  };
  const primary = () => {
    const t = peek();
    if (t.t === 'num') { p += 1; return { k: 'lit', v: t.v }; }
    if (t.t === 'str') { p += 1; return { k: 'lit', v: t.v }; }
    if (t.t === 're') { p += 1; return { k: 're', v: t.v }; }
    if (is('op', '$')) { p += 1; return { k: 'field', e: primary() }; }
    if (is('op', '(')) { p += 1; const e = expr(); eat('op', ')'); return { k: 'group', e }; }
    if (t.t === 'id') {
      p += 1;
      if (is('op', '(')) {
        p += 1;
        const args = [];
        while (!is('op', ')')) { args.push(expr()); if (is('op', ',')) p += 1; }
        p += 1;
        return { k: 'call', name: t.v, args };
      }
      if (is('op', '[')) {
        p += 1;
        const keys = [expr()];
        while (is('op', ',')) { p += 1; keys.push(expr()); }
        eat('op', ']');
        return { k: 'idx', name: t.v, keys };
      }
      return { k: 'var', name: t.v };
    }
    throw new UsageError(`awk: syntax error near '${t.v ?? 'end of program'}'`);
  };

  let printDepth = 0;
  const simple = () => {
    if (is('kw', 'print') || is('kw', 'printf')) {
      const kind = toks[p++].v;
      printDepth += 1;
      const args = [];
      const paren = is('op', '(') && (() => {
        // print (a, b) form: only treat as a list when the parens wrap the whole arg list
        let d = 0; let k = p;
        for (; k < toks.length; k += 1) {
          if (toks[k].t === 'op' && toks[k].v === '(') d += 1;
          if (toks[k].t === 'op' && toks[k].v === ')') { d -= 1; if (d === 0) break; }
        }
        const after = toks[k + 1];
        return after && (after.t === 'nl' || (after.t === 'op' && (after.v === '}' || after.v === '>' || after.v === '|')) || after.t === 'eof');
      })();
      if (paren) { p += 1; while (!is('op', ')')) { args.push(expr()); if (is('op', ',')) p += 1; } p += 1; } else if (!is('nl') && !is('op', '}') && !is('op', '>') && !is('eof')) {
        args.push(expr());
        while (is('op', ',')) { p += 1; args.push(expr()); }
      }
      printDepth -= 1;
      let redir = null;
      if (is('op', '>') || is('op', '>>')) { const op = toks[p++].v; redir = { op, target: primary() }; }
      return { k: kind, args, redir };
    }
    if (is('kw', 'next')) { p += 1; return { k: 'next' }; }
    if (is('kw', 'exit')) { p += 1; return { k: 'exit', e: is('nl') || is('op', '}') ? null : expr() }; }
    if (is('kw', 'break')) { p += 1; return { k: 'break' }; }
    if (is('kw', 'continue')) { p += 1; return { k: 'continue' }; }
    if (is('kw', 'delete')) { p += 1; const name = eat('id').v; let keys = null; if (is('op', '[')) { p += 1; keys = [expr()]; eat('op', ']'); } return { k: 'delete', name, keys }; }
    return { k: 'expr', e: expr() };
  };
  const stmt = () => {
    skipTerm();
    if (is('op', '{')) return block();
    if (is('kw', 'if')) {
      p += 1; eat('op', '('); const c = expr(); eat('op', ')'); skipNl();
      const a = stmt();
      let save = p; skipTerm();
      let b = null;
      if (is('kw', 'else')) { p += 1; skipNl(); b = stmt(); } else p = save;
      return { k: 'if', c, a, b };
    }
    if (is('kw', 'while')) { p += 1; eat('op', '('); const c = expr(); eat('op', ')'); skipNl(); return { k: 'while', c, body: stmt() }; }
    if (is('kw', 'for')) {
      p += 1; eat('op', '(');
      if (peek().t === 'id' && peek(1).t === 'kw' && peek(1).v === 'in') {
        const v = toks[p++].v; p += 1; const arr = eat('id').v; eat('op', ')'); skipNl();
        return { k: 'forin', v, arr, body: stmt() };
      }
      const init = is('nl') ? null : simple(); eat('nl');
      const c = is('nl') ? null : expr(); eat('nl');
      const step = is('op', ')') ? null : simple(); eat('op', ')'); skipNl();
      return { k: 'for', init, c, step, body: stmt() };
    }
    return simple();
  };
  const block = () => {
    eat('op', '{');
    const body = [];
    skipTerm();
    while (!is('op', '}')) {
      if (is('eof')) throw new UsageError('awk: syntax error: missing }');
      body.push(stmt());
      skipTerm();
    }
    p += 1;
    return { k: 'block', body };
  };

  const rules = [];
  skipTerm();
  while (!is('eof')) {
    if (is('kw', 'BEGIN')) { p += 1; skipNl(); rules.push({ when: 'BEGIN', action: block() }); } else if (is('kw', 'END')) { p += 1; skipNl(); rules.push({ when: 'END', action: block() }); } else {
      let pattern = null;
      if (!is('op', '{')) pattern = expr();
      let action = null;
      if (is('op', '{')) action = block();
      rules.push({ when: 'main', pattern, action });
    }
    skipTerm();
  }
  return rules;
}

class Next extends Error {}
class Exit extends Error {}
class Brk extends Error {}
class Cont extends Error {}

const isNumStr = (v) => typeof v === 'number' || (typeof v === 'string' && /^\s*[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?\s*$/i.test(v));
const toNum = (v) => (typeof v === 'number' ? v : parseFloat(v) || 0);
const toStr = (v) => (typeof v === 'number' ? (Number.isInteger(v) ? String(v) : String(Number(v.toPrecision(6)))) : v ?? '');

function sprintf(fmt, args) {
  let i = 0;
  return fmt.replace(/%(-?)(\d*)(?:\.(\d+))?([sdifcxeg%])/g, (m, left, w, prec, c) => {
    if (c === '%') return '%';
    const a = args[i++];
    let v;
    if (c === 'd' || c === 'i') v = String(Math.trunc(toNum(a)));
    else if (c === 'f') v = toNum(a).toFixed(prec === undefined ? 6 : Number(prec));
    else if (c === 'e') v = toNum(a).toExponential(prec === undefined ? 6 : Number(prec));
    else if (c === 'g') v = String(Number(toNum(a).toPrecision(prec ? Number(prec) : 6)));
    else if (c === 'x') v = Math.trunc(toNum(a)).toString(16);
    else if (c === 'c') v = typeof a === 'number' ? String.fromCharCode(a) : toStr(a)[0] || '';
    else { v = toStr(a); if (prec !== undefined) v = v.slice(0, Number(prec)); }
    const width = Number(w || 0);
    return left ? v.padEnd(width) : v.padStart(width);
  });
}

export function awk(ctx) {
  const { o, rest } = opts(ctx.args, { values: 'Fvf', stopAtFirst: true });
  const vAssign = [];
  // -v can repeat; opts keeps only the last, so collect manually.
  for (let k = 0; k < ctx.args.length; k += 1) if (ctx.args[k] === '-v') vAssign.push(ctx.args[k + 1]); else if (/^-v./.test(ctx.args[k])) vAssign.push(ctx.args[k].slice(2));
  let src = rest[0];
  let files = rest.slice(1);
  if (o.f) {
    src = ctx.vfs.read(o.f, ctx.sh.cwd);
    files = rest;
  }
  if (src === undefined || src === null) { ctx.err('usage: awk [-F fs][-v var=value][prog | -f progfile][file ...]\n'); return 2; }
  const rules = parseProgram(src);
  const vars = { FS: o.F === undefined ? ' ' : o.F === '\\t' || o.F === 't' ? '\t' : o.F, OFS: ' ', ORS: '\n', NR: 0, NF: 0, FNR: 0, FILENAME: '', SUBSEP: '\x1c' };
  for (const a of vAssign) { const [k, ...v] = a.split('='); vars[k] = v.join('='); }
  const arrays = {};
  let fields = [''];
  const out = [];
  const fileOut = {};
  let exitCode = 0;

  const splitRecord = (rec) => {
    const fs = toStr(vars.FS);
    let f;
    if (fs === ' ') f = rec.trim() ? rec.trim().split(/[ \t\n]+/) : [];
    else if (fs.length === 1 && fs !== '\\') f = rec.split(fs);
    else f = rec.split(new RegExp(fs));
    fields = [rec, ...f];
    vars.NF = f.length;
  };
  const rebuild = () => { fields[0] = fields.slice(1).join(toStr(vars.OFS)); };
  const getField = (n) => {
    if (n === 0) return fields[0];
    return fields[n] ?? '';
  };
  const setField = (n, v) => {
    if (n === 0) { splitRecord(toStr(v)); return; }
    while (fields.length <= n) fields.push('');
    fields[n] = toStr(v);
    vars.NF = fields.length - 1;
    rebuild();
  };
  const arr = (name) => { if (!arrays[name]) arrays[name] = {}; return arrays[name]; };
  const key = (keys) => keys.map((k) => toStr(ev(k))).join(vars.SUBSEP);
  const regex = (e) => (e.k === 're' ? new RegExp(toJsRegex(e.v, { extended: true })) : new RegExp(toJsRegex(toStr(ev(e)), { extended: true })));

  const getL = (t) => (t.k === 'var' ? vars[t.name] ?? '' : t.k === 'field' ? getField(Math.trunc(toNum(ev(t.e)))) : arr(t.name)[key(t.keys)] ?? '');
  const setL = (t, v) => {
    if (t.k === 'var') vars[t.name] = v;
    else if (t.k === 'field') setField(Math.trunc(toNum(ev(t.e))), v);
    else arr(t.name)[key(t.keys)] = v;
    return v;
  };
  const cmpVals = (a, b) => {
    if (isNumStr(a) && isNumStr(b)) return toNum(a) - toNum(b);
    const A = toStr(a); const B = toStr(b);
    return A < B ? -1 : A > B ? 1 : 0;
  };
  let steps = 0;
  const ev = (e) => {
    steps += 1;
    if (steps > 400000) throw new UsageError('awk: program ran too long (VESTA stopped it)');
    switch (e.k) {
      case 'lit': return e.v;
      case 're': return regex(e).test(fields[0]) ? 1 : 0;
      case 'var': {
        const v = vars[e.name];
        if (v === undefined && arrays[e.name]) return '';
        return v ?? '';
      }
      case 'field': return getField(Math.trunc(toNum(ev(e.e))));
      case 'idx': return arr(e.name)[key(e.keys)] ?? '';
      case 'group': return ev(e.e);
      case 'assign': {
        let v = ev(e.value);
        if (e.op !== '=') {
          const cur = toNum(getL(e.target)); const r = toNum(v);
          v = { '+=': cur + r, '-=': cur - r, '*=': cur * r, '/=': cur / r, '%=': cur % r, '^=': cur ** r }[e.op];
        }
        return setL(e.target, v);
      }
      case 'incdec': {
        const cur = toNum(getL(e.target));
        const nv = e.op === '++' ? cur + 1 : cur - 1;
        setL(e.target, nv);
        return e.pre ? nv : cur;
      }
      case 'tern': return truthy(ev(e.c)) ? ev(e.a) : ev(e.b);
      case 'or': return truthy(ev(e.l)) || truthy(ev(e.r)) ? 1 : 0;
      case 'and': return truthy(ev(e.l)) && truthy(ev(e.r)) ? 1 : 0;
      case 'not': return truthy(ev(e.e)) ? 0 : 1;
      case 'neg': return -toNum(ev(e.e));
      case 'num': return toNum(ev(e.e));
      case 'in': return Object.prototype.hasOwnProperty.call(arr(e.arr), toStr(ev(e.key))) ? 1 : 0;
      case 'match': { const r = regex(e.r).test(toStr(ev(e.l))); return (e.neg ? !r : r) ? 1 : 0; }
      case 'cmp': {
        const c = cmpVals(ev(e.l), ev(e.r));
        return { '<': c < 0, '<=': c <= 0, '>': c > 0, '>=': c >= 0, '==': c === 0, '!=': c !== 0 }[e.op] ? 1 : 0;
      }
      case 'cat': return toStr(ev(e.l)) + toStr(ev(e.r));
      case 'bin': {
        const a = toNum(ev(e.l)); const b = toNum(ev(e.r));
        if ((e.op === '/' || e.op === '%') && b === 0) throw new UsageError('awk: division by zero');
        return { '+': a + b, '-': a - b, '*': a * b, '/': a / b, '%': a % b, '^': a ** b }[e.op];
      }
      case 'call': return call(e);
      default: return '';
    }
  };
  const truthy = (v) => (typeof v === 'number' ? v !== 0 : isNumStr(v) ? toNum(v) !== 0 : v !== '');
  const call = (e) => {
    const a = e.args;
    switch (e.name) {
      case 'length': {
        if (!a.length) return fields[0].length;
        if (a[0].k === 'var' && arrays[a[0].name]) return Object.keys(arrays[a[0].name]).length;
        return toStr(ev(a[0])).length;
      }
      case 'substr': {
        const s = toStr(ev(a[0])); const st = Math.round(toNum(ev(a[1])));
        const n = a[2] ? Math.round(toNum(ev(a[2]))) : Infinity;
        const from = Math.max(1, st); const to = st + n;
        return s.slice(from - 1, Math.max(from - 1, to - 1));
      }
      case 'index': { return toStr(ev(a[0])).indexOf(toStr(ev(a[1]))) + 1; }
      case 'toupper': return toStr(ev(a[0])).toUpperCase();
      case 'tolower': return toStr(ev(a[0])).toLowerCase();
      case 'int': return Math.trunc(toNum(ev(a[0])));
      case 'sqrt': return Math.sqrt(toNum(ev(a[0])));
      case 'rand': return Math.random();
      case 'srand': return 0;
      case 'sprintf': return sprintf(toStr(ev(a[0])), a.slice(1).map(ev));
      case 'split': {
        const s = toStr(ev(a[0]));
        const name = a[1].name;
        const sep = a[2] ? (a[2].k === 're' ? new RegExp(a[2].v) : toStr(ev(a[2]))) : toStr(vars.FS);
        const parts = sep === ' ' ? s.trim().split(/\s+/).filter(Boolean) : s.split(sep);
        arrays[name] = {};
        parts.forEach((x, i) => { arrays[name][String(i + 1)] = x; });
        return parts.length;
      }
      case 'sub': case 'gsub': {
        const re = regex(a[0]);
        const g = new RegExp(re.source, e.name === 'gsub' ? 'g' : '');
        const rep = toStr(ev(a[1]));
        const target = a[2] || { k: 'field', e: { k: 'lit', v: 0 } };
        let n = 0;
        const res = toStr(getL(target)).replace(g, (m) => { n += 1; return rep.replace(/\\&/g, '\u0000').replace(/&/g, m).replace(/\u0000/g, '&'); });
        setL(target, res);
        return n;
      }
      case 'match': {
        const m = regex(a[1]).exec(toStr(ev(a[0])));
        vars.RSTART = m ? m.index + 1 : 0; vars.RLENGTH = m ? m[0].length : -1;
        return vars.RSTART;
      }
      default: throw new UsageError(`awk: calling undefined function ${e.name}`);
    }
  };
  const emit = (s, redir) => {
    if (!redir) { out.push(s); return; }
    const f = toStr(ev(redir.target));
    if (!(f in fileOut)) fileOut[f] = { data: '', append: redir.op === '>>' };
    fileOut[f].data += s;
  };
  const exec = (s) => {
    switch (s.k) {
      case 'block': for (const x of s.body) exec(x); return;
      case 'print': {
        const vals = s.args.length ? s.args.map((x) => toStr(ev(x))) : [fields[0]];
        emit(vals.join(toStr(vars.OFS)) + toStr(vars.ORS), s.redir);
        return;
      }
      case 'printf': {
        const [f, ...r] = s.args;
        emit(sprintf(toStr(ev(f)), r.map(ev)), s.redir);
        return;
      }
      case 'expr': ev(s.e); return;
      case 'if': if (truthy(ev(s.c))) exec(s.a); else if (s.b) exec(s.b); return;
      case 'while': while (truthy(ev(s.c))) { try { exec(s.body); } catch (x) { if (x instanceof Brk) break; if (!(x instanceof Cont)) throw x; } } return;
      case 'for':
        for (s.init && exec(s.init); s.c ? truthy(ev(s.c)) : true; s.step && exec(s.step)) {
          try { exec(s.body); } catch (x) { if (x instanceof Brk) break; if (!(x instanceof Cont)) throw x; }
          steps += 1;
          if (steps > 400000) throw new UsageError('awk: loop ran too long (VESTA stopped it)');
        }
        return;
      case 'forin':
        for (const k of Object.keys(arr(s.arr))) {
          vars[s.v] = k;
          try { exec(s.body); } catch (x) { if (x instanceof Brk) break; if (!(x instanceof Cont)) throw x; }
        }
        return;
      case 'next': throw new Next();
      case 'exit': exitCode = s.e ? toNum(ev(s.e)) : 0; throw new Exit();
      case 'break': throw new Brk();
      case 'continue': throw new Cont();
      case 'delete': if (s.keys) delete arr(s.name)[key(s.keys)]; else arrays[s.name] = {}; return;
      default:
    }
  };

  let exited = false;
  try {
    for (const r of rules) if (r.when === 'BEGIN') exec(r.action);
    const mains = rules.filter((r) => r.when === 'main');
    const hasEnd = rules.some((r) => r.when === 'END');
    if (mains.length || hasEnd) {
      const { list, code } = inputs(ctx, files, 'awk');
      if (code) exitCode = 2;
      for (const f of list) {
        vars.FILENAME = f.stdin ? '' : f.name;
        vars.FNR = 0;
        for (const rec of lines(f.text)) {
          vars.NR += 1; vars.FNR += 1;
          splitRecord(rec);
          try {
            for (const r of mains) {
              if (!r.pattern || truthy(ev(r.pattern))) {
                if (r.action) exec(r.action); else out.push(fields[0] + toStr(vars.ORS));
              }
            }
          } catch (x) { if (!(x instanceof Next)) throw x; }
        }
      }
    }
  } catch (x) {
    if (x instanceof Exit) exited = true; else throw x;
  }
  if (!exited || true) {
    try { for (const r of rules) if (r.when === 'END') exec(r.action); } catch (x) { if (!(x instanceof Exit)) throw x; }
  }
  ctx.out(out.join(''));
  for (const [f, v] of Object.entries(fileOut)) ctx.sh.writeFile(f, v.data, { append: v.append });
  return exitCode;
}
