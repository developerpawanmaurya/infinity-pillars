// The shell: expands words, wires up pipes and redirections, runs builtins,
// scripts and the commands in commands.js against the in-memory ship.
// Everything is synchronous; a step counter stops runaway loops.
import { parse, lex, plainWord, Incomplete, SyntaxErr } from './parse.js';
import { normalize, can, basename, FsError, USERS } from './vfs.js';
import { COMMANDS } from './commands.js';
import { UsageError, ExitSignal, globToRegex } from './util.js';

export { ExitSignal };

class StepLimit extends Error {}

export class Reader {
  constructor(text = '') { this.text = text; this.pos = 0; }
  rest() { const r = this.text.slice(this.pos); this.pos = this.text.length; return r; }
  line() {
    if (this.pos >= this.text.length) return null;
    let e = this.text.indexOf('\n', this.pos);
    if (e < 0) e = this.text.length;
    const l = this.text.slice(this.pos, e);
    this.pos = e + 1;
    return l;
  }
}

export { globToRegex };
const hasGlob = (s) => /(^|[^\\])[*?[]/.test(s);
const escGlob = (s) => s.replace(/[*?[\]\\]/g, '\\$&');

function braceExpand(s) {
  // Find the first top-level {...} with a comma or a .. range.
  let depth = 0; let start = -1;
  for (let i = 0; i < s.length; i += 1) {
    if (s[i] === '{') { if (depth === 0) start = i; depth += 1; } else if (s[i] === '}' && depth > 0) {
      depth -= 1;
      if (depth === 0) {
        const inner = s.slice(start + 1, i);
        const pre = s.slice(0, start);
        const post = s.slice(i + 1);
        const range = /^(-?\d+|[a-zA-Z])\.\.(-?\d+|[a-zA-Z])$/.exec(inner);
        let items = null;
        if (range) {
          const num = /\d/.test(range[1]);
          const a = num ? Number(range[1]) : range[1].charCodeAt(0);
          const b = num ? Number(range[2]) : range[2].charCodeAt(0);
          const step = a <= b ? 1 : -1;
          items = [];
          for (let k = a; step > 0 ? k <= b : k >= b; k += step) {
            items.push(num ? String(k) : String.fromCharCode(k));
            if (items.length > 1000) break;
          }
        } else {
          const parts = []; let d = 0; let last = 0;
          for (let j = 0; j < inner.length; j += 1) {
            if (inner[j] === '{') d += 1;
            else if (inner[j] === '}') d -= 1;
            else if (inner[j] === ',' && d === 0) { parts.push(inner.slice(last, j)); last = j + 1; }
          }
          parts.push(inner.slice(last));
          if (parts.length > 1) items = parts;
        }
        if (items) return items.flatMap((it) => braceExpand(pre + it + post));
        start = -1;
      }
    }
  }
  return [s];
}

// ── Arithmetic for $(( )) ──
function arith(src, getVar) {
  const toks = src.match(/\d+|[A-Za-z_]\w*|\*\*|==|!=|<=|>=|&&|\|\||[-+*/%()<>!]/g) || [];
  let i = 0;
  const peek = () => toks[i];
  const num = (v) => { const n = parseInt(v, 10); return Number.isNaN(n) ? 0 : n; };
  const prim = () => {
    const t = toks[i++];
    if (t === undefined) throw new Error('syntax error: operand expected');
    if (t === '(') { const v = or(); i += 1; return v; }
    if (t === '-') return -prim();
    if (t === '+') return prim();
    if (t === '!') return prim() ? 0 : 1;
    if (/^\d+$/.test(t)) return Number(t);
    if (/^[A-Za-z_]/.test(t)) return num(getVar(t));
    throw new Error(`syntax error near "${t}"`);
  };
  const pow = () => { const b = prim(); if (peek() === '**') { i += 1; return b ** pow(); } return b; };
  const mul = () => {
    let v = pow();
    while (['*', '/', '%'].includes(peek())) {
      const op = toks[i++]; const r = pow();
      if ((op === '/' || op === '%') && r === 0) throw new Error('division by 0');
      v = op === '*' ? v * r : op === '/' ? Math.trunc(v / r) : v % r;
    }
    return v;
  };
  const add = () => { let v = mul(); while (['+', '-'].includes(peek())) { const op = toks[i++]; const r = mul(); v = op === '+' ? v + r : v - r; } return v; };
  const cmp = () => {
    let v = add();
    while (['<', '>', '<=', '>=', '==', '!='].includes(peek())) {
      const op = toks[i++]; const r = add();
      v = Number({ '<': v < r, '>': v > r, '<=': v <= r, '>=': v >= r, '==': v === r, '!=': v !== r }[op]);
    }
    return v;
  };
  const and = () => { let v = cmp(); while (peek() === '&&') { i += 1; const r = cmp(); v = Number(!!v && !!r); } return v; };
  const or = () => { let v = and(); while (peek() === '||') { i += 1; const r = and(); v = Number(!!v || !!r); } return v; };
  const v = or();
  if (i < toks.length) throw new Error(`syntax error near "${toks[i]}"`);
  return v;
}

export const BUILTINS = new Set(['cd', 'pwd', 'echo', 'printf', 'export', 'unset', 'alias', 'unalias', 'history', 'exit', 'logout', 'source', '.', 'type', 'read', 'test', '[', '[[', 'true', 'false', ':', 'shift', 'help', 'clear', 'set', 'sudo', 'submit']);

function levenshtein(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j += 1) d[0][j] = j;
  for (let i = 1; i <= a.length; i += 1) for (let j = 1; j <= b.length; j += 1) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

export class Shell {
  constructor(world, { host = 'halcyon', user = 'cadet', cwd } = {}) {
    this.world = world;
    this.host = host;
    this.user = USERS[user];
    const home = this.user.home;
    this.cwd = cwd || home;
    this.vars = {
      HOME: home, USER: user, LOGNAME: user, SHELL: '/bin/bash', PATH: '/usr/local/bin:/usr/bin:/bin', PWD: this.cwd, OLDPWD: this.cwd,
      HOSTNAME: host, TERM: 'xterm-256color', LANG: 'en_US.UTF-8', EDITOR: 'nano', SHIP: 'ISV Halcyon',
    };
    this.exported = new Set(Object.keys(this.vars));
    this.aliases = {};
    this.history = [];
    this.pos = ['bash'];
    this.status = 0;
    this.stack = []; // ssh / sudo -i sessions
    this.sudoLectured = false;
    this.calls = [];
    this.steps = 0;
    this.notes = []; // things the game reacts to (nano opened, secrets found...)
  }

  get sys() { return this.world.hosts[this.host]; }
  get vfs() { return this.sys.vfs; }
  get prompt() {
    const home = this.user.home;
    let p = this.cwd;
    if (p === home) p = '~'; else if (p.startsWith(`${home}/`)) p = `~${p.slice(home.length)}`;
    return { user: this.user.name, host: this.host, path: p, sigil: this.user.uid === 0 ? '#' : '$' };
  }

  step() {
    this.steps += 1;
    if (this.steps > 40000) throw new StepLimit();
  }

  getVar(name) {
    if (name === '?') return String(this.status);
    if (name === '#') return String(this.pos.length - 1);
    if (name === '@' || name === '*') return this.pos.slice(1).join(' ');
    if (name === '$') return '4242';
    if (name === '!') return '4317';
    if (name === 'RANDOM') return String(Math.floor(Math.random() * 32768));
    if (/^\d+$/.test(name)) return this.pos[Number(name)] ?? '';
    if (name.startsWith('#')) return String(this.getVar(name.slice(1)).length);
    const m = /^([A-Za-z_]\w*)(:-|:=|%%|%|##|#|\/)(.*)$/.exec(name);
    if (m) {
      const v = this.vars[m[1]] ?? '';
      const arg = m[3];
      if (m[2] === ':-') return v || arg;
      if (m[2] === ':=') { if (!v) this.vars[m[1]] = arg; return v || arg; }
      if (m[2] === '/') { const [a, b = ''] = arg.split('/'); return a ? v.replace(a, b) : v; }
      const greedy = m[2] === '%%' || m[2] === '##';
      if (m[2].startsWith('%')) {
        for (let k = greedy ? 0 : v.length; greedy ? k <= v.length : k >= 0; k += greedy ? 1 : -1) if (globToRegex(arg, '', true).test(v.slice(k))) return v.slice(0, k);
        return v;
      }
      for (let k = greedy ? v.length : 0; greedy ? k >= 0 : k <= v.length; k += greedy ? -1 : 1) if (globToRegex(arg, '', true).test(v.slice(0, k))) return v.slice(k);
      return v;
    }
    return this.vars[name] ?? '';
  }

  setVar(name, value) {
    this.vars[name] = value;
    if (name === 'PWD') this.cwd = value;
  }

  // ── Expansion ──
  expandPart(part) {
    if (part.k === 'lit') return part.v;
    if (part.k === 'var') return this.getVar(part.name);
    if (part.k === 'cmd') return this.capture(part.src).replace(/\n+$/, '');
    if (part.k === 'arith') {
      const src = part.src.replace(/\$\{?([A-Za-z_]\w*|\d)\}?/g, (_, n) => this.getVar(n) || '0');
      try { return String(arith(src, (n) => this.getVar(n))); } catch (e) { throw new ShellError(`bash: ${part.src}: ${e.message}`); }
    }
    return '';
  }

  expandTilde(parts) {
    const p0 = parts[0];
    if (!p0 || p0.k !== 'lit' || p0.q !== 0 || p0.v[0] !== '~') return parts;
    const m = /^~([a-z_][a-z0-9_-]*)?(?=\/|$)/.exec(p0.v);
    if (!m) return parts;
    const home = m[1] ? USERS[m[1]]?.home : this.vars.HOME;
    if (!home) return parts;
    return [{ k: 'lit', v: home, q: 1 }, { ...p0, v: p0.v.slice(m[0].length) }, ...parts.slice(1)];
  }

  // A word → list of fields (split + globbed).
  expandWord(tok) {
    let parts = tok.parts;
    if (parts.length === 1 && parts[0].k === 'lit' && parts[0].q === 0 && /\{.*(,|\.\.).*\}/.test(parts[0].v)) {
      const words = braceExpand(parts[0].v);
      if (words.length > 1) return words.flatMap((w) => this.expandWord({ parts: [{ k: 'lit', v: w, q: 0 }] }));
    }
    parts = this.expandTilde(parts);
    const fields = [];
    let cur = null;
    const fresh = () => ({ text: '', pat: '', glob: false, quoted: false });
    cur = fresh();
    for (const part of parts) {
      if (part.k === 'var' && (part.name === '@' || part.name === '*') && part.q === 2 && part.name === '@') {
        const args = this.pos.slice(1);
        args.forEach((a, i) => {
          if (i > 0) { fields.push(cur); cur = fresh(); }
          cur.text += a; cur.pat += escGlob(a); cur.quoted = true;
        });
        if (!args.length) cur.quoted = cur.quoted || false;
        continue;
      }
      const v = this.expandPart(part);
      if (part.q) {
        cur.text += v; cur.pat += escGlob(v); cur.quoted = true;
        continue;
      }
      if (part.k === 'lit') {
        cur.text += v; cur.pat += v;
        if (hasGlob(v)) cur.glob = true;
        continue;
      }
      // Unquoted expansion: field splitting on whitespace.
      const pieces = v.split(/[ \t\n]+/);
      pieces.forEach((piece, i) => {
        if (i > 0 && (cur.text || cur.quoted)) { fields.push(cur); cur = fresh(); }
        cur.text += piece; cur.pat += piece;
        if (hasGlob(piece)) cur.glob = true;
      });
    }
    fields.push(cur);
    const out = [];
    for (const f of fields) {
      if (!f.text && !f.quoted) continue;
      if (f.glob) {
        const g = this.glob(f.pat);
        if (g.length) { out.push(...g); continue; }
      }
      out.push(f.text);
    }
    return out;
  }

  expandOne(tok) {
    const parts = this.expandTilde(tok.parts);
    return parts.map((p) => this.expandPart(p)).join('');
  }

  expandHeredoc(body) {
    // Unquoted here-docs expand $VAR, ${VAR}, $(cmd) and $((..)).
    try {
      const toks = lex(`"${body.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\\\\\$/g, '\\$')}"`);
      return this.expandOne(toks[0]);
    } catch {
      return body;
    }
  }

  glob(pattern) {
    const abs = pattern.startsWith('/');
    const dirOnly = pattern.endsWith('/');
    const segs = pattern.split('/').filter((s) => s.length);
    let paths = [abs ? '/' : ''];
    for (const seg of segs) {
      const next = [];
      for (const d of paths) {
        const join = (n) => (d === '' ? n : d.endsWith('/') ? d + n : `${d}/${n}`);
        if (hasGlob(seg)) {
          const node = this.vfs.get(normalize(d || '.', this.cwd));
          if (!node || node.t !== 'd' || !can(node, this.user, 'r')) continue;
          const re = globToRegex(seg);
          for (const name of Object.keys(node.ch).sort()) {
            if (name.startsWith('.') && !seg.startsWith('.')) continue;
            if (re.test(name)) next.push(join(name));
          }
        } else next.push(join(seg.replace(/\\(.)/g, '$1')));
      }
      paths = next;
    }
    return paths.filter((p) => {
      const n = this.vfs.get(normalize(p, this.cwd));
      return n && (!dirOnly || n.t === 'd');
    }).map((p) => (dirOnly ? `${p}/` : p));
  }

  // ── Running ──
  capture(src) {
    let buf = '';
    const io = { stdin: new Reader(''), out: (s) => { buf += s; }, err: this._errSink || (() => {}), tty: false };
    try {
      const ast = parse(src);
      this.execList(ast, io);
    } catch (e) {
      if (e instanceof ExitSignal) return buf;
      if (e instanceof StepLimit || e instanceof ShellError) throw e;
      io.err(`bash: ${e.message}\n`);
    }
    return buf;
  }

  // Run one line typed at the prompt.
  run(line, { record = true } = {}) {
    const chunks = [];
    const push = (stream) => (s) => {
      if (!s) return;
      const last = chunks[chunks.length - 1];
      if (last && last.stream === stream) last.text += s; else chunks.push({ stream, text: s });
    };
    const result = { chunks, code: 0, clear: false, interactive: null, incomplete: false };
    let ast;
    try {
      ast = parse(line);
    } catch (e) {
      if (e instanceof Incomplete) { result.incomplete = true; return result; }
      if (record && line.trim()) this.history.push(line);
      push('err')(`bash: ${e.message.replace(/^incomplete: /, '')}\n`);
      this.status = 2;
      result.code = 2;
      return result;
    }
    if (record && line.trim()) this.history.push(line.replace(/\n+$/, ''));
    this.steps = 0;
    this.calls = [];
    this.notes = [];
    this._result = result;
    const io = { stdin: new Reader(''), out: push('out'), err: push('err'), tty: true };
    this._errSink = io.err;
    try {
      this.status = this.execList(ast, io);
    } catch (e) {
      if (e instanceof ExitSignal) {
        this.status = e.code;
        this.leaveSession(io, e.code);
      } else if (e instanceof StepLimit) {
        io.err('\nVESTA: runaway loop detected. I stopped it before it ate the reactor\'s CPU budget.\n');
        this.status = 130;
      } else if (e instanceof ShellError) {
        io.err(`${e.message}\n`);
        this.status = 1;
      } else {
        io.err(`bash: internal error: ${e.message}\n`);
        this.status = 1;
      }
    }
    this._errSink = null;
    result.code = this.status;
    result.calls = this.calls;
    result.notes = this.notes;
    result.out = chunks.filter((c) => c.stream === 'out').map((c) => c.text).join('');
    result.err = chunks.filter((c) => c.stream === 'err').map((c) => c.text).join('');
    if (result.clear) {
      const keep = chunks.slice(result.clearAt || 0);
      chunks.length = 0;
      chunks.push(...keep);
    }
    return result;
  }

  leaveSession(io, code) {
    const prev = this.stack.pop();
    if (!prev) {
      io.err('exit: there is nowhere to go. You are in deep space. (VESTA kept this terminal open for you.)\n');
      return;
    }
    io.out(this.host !== prev.host ? `logout\nConnection to ${this.host} closed.\n` : 'logout\n');
    Object.assign(this, prev);
    this.status = code;
  }

  enterSession({ host = this.host, user, cwd }) {
    this.stack.push({ host: this.host, user: this.user, cwd: this.cwd, vars: { ...this.vars }, aliases: { ...this.aliases } });
    this.host = host;
    this.user = USERS[user];
    this.cwd = cwd || this.user.home;
    if (!this.vfs.get(this.cwd)) this.cwd = '/';
    this.vars = { ...this.vars, HOME: this.user.home, USER: user, LOGNAME: user, HOSTNAME: host, PWD: this.cwd };
  }

  execList(list, io) {
    let s = 0;
    for (const item of list.items) {
      s = this.execAndOr(item.node, io);
      if (item.bg) io.err(`[1] ${4300 + Math.floor(Math.random() * 99)}\n`);
    }
    return s;
  }

  execAndOr(node, io) {
    let s = this.execPipe(node.first, io);
    for (const r of node.rest) {
      if ((r.op === '&&' && s === 0) || (r.op === '||' && s !== 0)) s = this.execPipe(r.node, io);
    }
    return s;
  }

  execPipe(node, io) {
    let s;
    if (node.cmds.length === 1) s = this.execCommand(node.cmds[0], io);
    else {
      let input = io.stdin;
      // Remember what flowed between the stages so the UI can draw the pipe.
      const stages = [];
      node.cmds.forEach((cmd, i) => {
        const last = i === node.cmds.length - 1;
        let buf = '';
        const before = this.calls.length;
        const sub = { stdin: input, out: last ? (x) => { buf += x; io.out(x); } : (x) => { buf += x; }, err: io.err, tty: last ? io.tty : false, piped: true };
        s = this.execCommand(cmd, sub);
        const call = this.calls[before];
        const redir = (cmd.redirs || []).find((r) => r.op === '>' || r.op === '>>');
        stages.push({
          name: call?.name || (cmd.words?.[0]?.raw ?? '?'),
          text: call ? call.argv.join(' ') : (cmd.words || []).map((w) => w.raw).join(' '),
          lines: buf ? buf.split('\n').length - (buf.endsWith('\n') ? 1 : 0) : 0,
          code: s,
          redirect: redir ? `${redir.op} ${redir.word?.raw || ''}` : null,
        });
        input = new Reader(buf);
      });
      if (this._result) (this._result.pipes ||= []).push(stages);
    }
    if (node.bang) s = s === 0 ? 1 : 0;
    this.status = s;
    return s;
  }

  execCommand(node, io) {
    this.step();
    if (node.t === 'cmd') return this.execSimple(node, io);
    return this.withRedirs(node.redirs, io, (io2) => {
      if (node.t === 'group') return this.execList(node.body, io2);
      if (node.t === 'subshell') {
        const save = { cwd: this.cwd, vars: { ...this.vars } };
        try { return this.execList(node.body, io2); } catch (e) { if (e instanceof ExitSignal) return e.code; throw e; } finally { this.cwd = save.cwd; this.vars = save.vars; }
      }
      if (node.t === 'if') {
        for (const c of node.clauses) {
          if (this.execList(c.cond, io2) === 0) return this.execList(c.body, io2);
        }
        return node.elseBody ? this.execList(node.elseBody, io2) : 0;
      }
      if (node.t === 'for') {
        const items = node.words ? node.words.flatMap((w) => this.expandWord(w)) : this.pos.slice(1);
        let s = 0;
        for (const it of items) {
          this.step();
          this.vars[node.name] = it;
          s = this.execList(node.body, io2);
        }
        return s;
      }
      if (node.t === 'while') {
        let s = 0;
        for (;;) {
          this.step();
          const c = this.execList(node.cond, io2);
          if (node.until ? c === 0 : c !== 0) break;
          s = this.execList(node.body, io2);
        }
        return s;
      }
      return 0;
    });
  }

  execSimple(node, io) {
    let argv = node.words.flatMap((w) => this.expandWord(w));
    const assigns = node.assigns.map((a) => [a.name, this.expandOne({ parts: a.parts })]);
    if (!argv.length) {
      for (const [k, v] of assigns) this.setVar(k, v);
      return this.withRedirs(node.redirs, io, () => 0);
    }
    const first = plainWord(node.words[0]);
    if (first && this.aliases[first] && !this._inAlias) {
      try {
        const toks = lex(this.aliases[first]).filter((t) => t.t === 'word');
        this._inAlias = true;
        argv = [...toks.flatMap((t) => this.expandWord(t)), ...argv.slice(1)];
      } finally { this._inAlias = false; }
    }
    const saved = assigns.map(([k]) => [k, this.vars[k]]);
    for (const [k, v] of assigns) this.vars[k] = v;
    try {
      return this.withRedirs(node.redirs, io, (io2) => this.invoke(argv, io2));
    } finally {
      for (const [k, v] of saved) { if (v === undefined) delete this.vars[k]; else this.vars[k] = v; }
    }
  }

  // Open redirections, run fn with the new io, then flush file outputs.
  withRedirs(redirs, io, fn) {
    if (!redirs.length) return fn(io);
    let { stdin, out, err } = io;
    let tty = io.tty;
    const sinks = [];
    const openSink = (path, append) => {
      if (path === '/dev/null') return () => {};
      const abs = normalize(path, this.cwd);
      const existing = this.vfs.get(abs);
      if (existing && existing.t === 'd') throw new ShellError(`bash: ${path}: Is a directory`);
      const sink = { abs, path, append, data: '' };
      this.writeFile(path, '', { append: true, create: true }); // create / check permission now
      if (!append) this.writeFile(path, '', { append: false });
      sinks.push(sink);
      return (s) => { sink.data += s; };
    };
    try {
      for (const r of redirs) {
        if (r.op === '<<') {
          const body = r.heredoc.body || '';
          stdin = new Reader(r.heredoc.quoted ? body : this.expandHeredoc(body));
          continue;
        }
        const target = this.expandOne(r.word);
        if (r.op === '<<<') { stdin = new Reader(`${target}\n`); continue; }
        if (r.op === '<') {
          const n = this.vfs.get(target, this.cwd);
          if (!n) throw new ShellError(`bash: ${target}: No such file or directory`);
          if (n.t === 'd') throw new ShellError(`bash: ${target}: Is a directory`);
          if (!can(n, this.user, 'r')) throw new ShellError(`bash: ${target}: Permission denied`);
          stdin = new Reader(n.c || '');
          continue;
        }
        if (r.op === '>&' && /^\d$/.test(target)) {
          if (r.fd === 2 && target === '1') err = out;
          else if (r.fd === 1 && target === '2') { out = err; tty = io.tty; }
          continue;
        }
        if (r.op === '&>' || (r.op === '>&')) {
          const s = openSink(target, false);
          out = s; err = s; tty = false;
          continue;
        }
        const s = openSink(target, r.op === '>>');
        if (r.fd === 2) err = s; else { out = s; tty = false; }
      }
    } catch (e) {
      if (e instanceof ShellError) { io.err(`${e.message}\n`); return 1; }
      if (e instanceof FsError) { io.err(`bash: ${e.message}\n`); return 1; }
      throw e;
    }
    let code;
    try {
      code = fn({ stdin, out, err, tty, piped: io.piped });
    } finally {
      for (const s of sinks) {
        try { this.writeFile(s.abs, s.data, { append: true }); } catch (e) { io.err(`bash: ${s.path}: ${e.message}\n`); }
      }
    }
    return code;
  }

  // Write (or append to) a file as the current user.
  writeFile(path, data, { append = false, create = true } = {}) {
    const vfs = this.vfs;
    const abs = normalize(path, this.cwd);
    const { node } = vfs.lookup(abs, '/', { user: this.user });
    if (node) {
      if (node.t === 'd') throw new FsError('EISDIR', 'Is a directory');
      if (!can(node, this.user, 'w')) throw new FsError('EACCES', 'Permission denied');
      node.c = append ? (node.c || '') + data : data;
      delete node.size;
      delete node.bin;
      node.mtime = vfs.tick();
      return node;
    }
    if (!create) throw new FsError('ENOENT', 'No such file or directory');
    const { dir, name } = vfs.parentOf(abs, '/', this.user);
    if (!can(dir, this.user, 'w')) throw new FsError('EACCES', 'Permission denied');
    dir.ch[name] = { t: 'f', mode: 0o644 & ~0o022, owner: this.user.name, group: this.user.groups[0], mtime: vfs.tick(), c: data };
    dir.mtime = vfs.clock;
    return dir.ch[name];
  }

  findExecutable(name) {
    for (const dir of (this.vars.PATH || '').split(':')) {
      if (!dir) continue;
      const p = `${dir}/${name}`;
      const n = this.vfs.get(p);
      if (n && n.t === 'f' && can(n, this.user, 'x')) return { path: normalize(p), node: n };
    }
    return null;
  }

  invoke(argv, io) {
    this.step();
    const name = argv[0];
    const call = { name, argv, user: this.user.name, cwd: this.cwd, host: this.host, code: 0 };
    this.calls.push(call);
    const code = this.invokeInner(argv, io, call);
    call.code = code;
    return code;
  }

  invokeInner(argv, io, call) {
    const name = argv[0];
    if (BUILTINS.has(name)) return this.runCommand(name, argv, io);
    if (name.includes('/')) {
      const n = this.vfs.get(name, this.cwd);
      if (!n) { io.err(`bash: ${name}: No such file or directory\n`); return 127; }
      if (n.t === 'd') { io.err(`bash: ${name}: Is a directory\n`); return 126; }
      if (!can(n, this.user, 'x')) { io.err(`bash: ${name}: Permission denied\n`); return 126; }
      if (n.bin) return this.runCommand(n.bin, argv, io);
      call.script = normalize(name, this.cwd);
      return this.runScript(name, n.c || '', argv, io, {});
    }
    const found = this.findExecutable(name);
    if (!found) {
      const near = Object.keys(COMMANDS).filter((c) => !c.startsWith('_')).find((c) => Math.abs(c.length - name.length) <= 1 && levenshtein(c, name) === 1);
      const inBin = COMMANDS[name] && this.vfs.get(`/bin/${name}`);
      if (inBin && !(this.vars.PATH || '').includes('/bin')) io.err(`bash: ${name}: command not found (hint: PATH is "${this.vars.PATH}")\n`);
      else io.err(near ? `bash: ${name}: command not found. Did you mean '${near}'?\n` : `bash: ${name}: command not found\n`);
      return 127;
    }
    call.path = found.path;
    if (found.node.bin) return this.runCommand(found.node.bin, argv, io);
    call.script = found.path;
    return this.runScript(found.path, found.node.c || '', argv, io, {});
  }

  runCommand(name, argv, io) {
    const fn = COMMANDS[name];
    if (!fn) { io.err(`${name}: not available on this ship\n`); return 127; }
    try {
      const r = fn(this.ctx(argv, io));
      return typeof r === 'number' ? r : 0;
    } catch (e) {
      if (e instanceof ExitSignal || e instanceof StepLimit || e instanceof ShellError) throw e;
      if (e instanceof FsError) { io.err(`${name}: ${e.message}\n`); return 1; }
      if (e instanceof UsageError) { io.err(`${name}: ${e.message}\n`); return e.code || 2; }
      throw e;
    }
  }

  ctx(argv, io) {
    const sh = this;
    return {
      sh,
      argv,
      args: argv.slice(1),
      io,
      tty: io.tty,
      out: (s) => io.out(s),
      err: (s) => io.err(s),
      stdin: () => io.stdin.rest(),
      vfs: sh.vfs,
      user: sh.user,
      cwd: sh.cwd,
    };
  }

  runScript(path, content, argv, io, { source = false } = {}) {
    let body = content;
    const shebang = /^#!\s*(\S+)/.exec(body);
    if (shebang && !/(ba)?sh$/.test(shebang[1])) {
      io.err(`${basename(path)}: interpreter ${shebang[1]} is not installed on this ship (only bash)\n`);
      return 126;
    }
    let ast;
    try {
      ast = parse(body.endsWith('\n') ? body : `${body}\n`);
    } catch (e) {
      io.err(`${path}: ${e instanceof Incomplete ? `syntax error: unexpected end of file (missing ${e.what === 'command' ? 'a command' : `'${e.what}'`})` : e.message}\n`);
      return 2;
    }
    const savePos = this.pos;
    this.pos = [path, ...argv.slice(1)];
    if (source) {
      try { return this.execList(ast, io); } finally { this.pos = savePos; }
    }
    const save = { cwd: this.cwd, vars: { ...this.vars }, aliases: { ...this.aliases } };
    this.depth = (this.depth || 0) + 1;
    if (this.depth > 20) { this.depth -= 1; this.pos = savePos; io.err(`${path}: maximum script nesting exceeded\n`); return 1; }
    try {
      return this.execList(ast, io);
    } catch (e) {
      if (e instanceof ExitSignal) return e.code;
      throw e;
    } finally {
      this.depth -= 1;
      this.pos = savePos;
      this.cwd = save.cwd;
      // Exported variables don't flow back up from a child; nothing does.
      this.vars = save.vars;
      this.aliases = save.aliases;
    }
  }
}

export class ShellError extends Error {}

export { Incomplete, SyntaxErr };
