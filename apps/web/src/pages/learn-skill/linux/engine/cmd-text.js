// Text tools: head, tail, wc, grep, sort, uniq, cut, tr, sed, tee, diff,
// find, xargs and friends.
import { normalize, can, sizeOf, basename } from './vfs.js';
import { C, paint, opts, inputs, lines, joinLines, toJsRegex, safeRegex, stat, UsageError, readText, globToRegex } from './util.js';

function headTail(ctx, which) {
  const { o, rest } = opts(ctx.args, { flags: 'qvf', values: 'nc', numeric: 'n', long: { '--lines': 'n', '--bytes': 'c', '--follow': 'f' } });
  const { list, code } = inputs(ctx, rest, which);
  const many = list.length > 1;
  list.forEach((f, i) => {
    if (many) ctx.out(`${i ? '\n' : ''}==> ${f.name} <==\n`);
    if (o.c !== undefined) {
      const n = Number(o.c);
      ctx.out(which === 'head' ? f.text.slice(0, n) : f.text.slice(-n));
      return;
    }
    const ls = lines(f.text);
    const spec = String(o.n ?? '10');
    let pick;
    if (which === 'head') {
      const n = Number(spec);
      pick = n < 0 ? ls.slice(0, n) : ls.slice(0, n);
    } else if (spec.startsWith('+')) pick = ls.slice(Math.max(0, Number(spec.slice(1)) - 1));
    else { const n = Math.abs(Number(spec)); pick = n === 0 ? [] : ls.slice(-n); }
    ctx.out(joinLines(pick));
  });
  if (which === 'tail' && o.f) ctx.err(paint(ctx.tty, C.dim, '(VESTA: -f would keep watching the file for new lines. I stopped here so you get your prompt back. Ctrl+C ends it on a real system.)\n'));
  return code;
}

export const text = {
  head(ctx) { return headTail(ctx, 'head'); },
  tail(ctx) { return headTail(ctx, 'tail'); },
  wc(ctx) {
    const { o, rest } = opts(ctx.args, { flags: 'lwcm', long: { '--lines': 'l', '--words': 'w', '--bytes': 'c', '--chars': 'm' } });
    const { list, code } = inputs(ctx, rest, 'wc');
    const pick = o.l || o.w || o.c || o.m ? { l: o.l, w: o.w, c: o.c || o.m } : { l: true, w: true, c: true };
    const rows = list.map((f) => ({ name: f.stdin ? '' : f.name, l: (f.text.match(/\n/g) || []).length, w: (f.text.match(/\S+/g) || []).length, c: new TextEncoder().encode(f.text).length }));
    if (rows.length > 1) rows.push({ name: 'total', l: rows.reduce((s, r) => s + r.l, 0), w: rows.reduce((s, r) => s + r.w, 0), c: rows.reduce((s, r) => s + r.c, 0) });
    const keys = ['l', 'w', 'c'].filter((k) => pick[k]);
    const single = keys.length === 1 && rows.length === 1;
    const width = single ? 0 : Math.max(...rows.flatMap((r) => keys.map((k) => String(r[k]).length)), rows.some((r) => !r.name) ? 7 : 1);
    rows.forEach((r) => ctx.out(`${keys.map((k) => String(r[k]).padStart(width)).join(' ')}${r.name ? ` ${r.name}` : ''}\n`));
    return code;
  },
  grep(ctx) {
    const { o, rest } = opts(ctx.args, {
      flags: 'ivncrRlLEFwohHqsxZ',
      values: 'eABCm',
      long: { '--ignore-case': 'i', '--invert-match': 'v', '--line-number': 'n', '--count': 'c', '--recursive': 'r', '--files-with-matches': 'l', '--extended-regexp': 'E', '--word-regexp': 'w', '--only-matching': 'o', '--color': 'color', '--colour': 'color', '--include': 'include', '--fixed-strings': 'F', '--quiet': 'q' },
    });
    let patterns = o.e ? [o.e] : [];
    let files = rest;
    if (!patterns.length) {
      if (!files.length) { ctx.err('Usage: grep [OPTION]... PATTERNS [FILE]...\n'); return 2; }
      patterns = [files[0]];
      files = files.slice(1);
    }
    const src = patterns.flatMap((p) => p.split('\n')).map((p) => toJsRegex(p, { extended: o.E, fixed: o.F, word: o.w, line: o.x })).join('|');
    const re = safeRegex(src, o.i ? 'i' : '', 'grep');
    const reG = safeRegex(src, o.i ? 'gi' : 'g', 'grep');
    const rec = o.r || o.R;
    let targets = [];
    let code = 0;
    if (rec) {
      const roots = files.length ? files : ['.'];
      for (const r0 of roots) {
        const r = stat(ctx, r0);
        if (!r.node) { if (!o.s) ctx.err(`grep: ${r0}: No such file or directory\n`); code = 2; continue; }
        if (r.node.t !== 'd') { targets.push(r0); continue; }
        const walk = (node, label) => {
          if (!can(node, ctx.sh.user, 'r') || !can(node, ctx.sh.user, 'x')) { if (!o.s) ctx.err(`grep: ${label}: Permission denied\n`); code = 2; return; }
          for (const k of Object.keys(node.ch).sort()) {
            const ch = node.ch[k];
            const p = label === '.' && !files.length ? k : `${label.replace(/\/$/, '')}/${k}`;
            if (ch.t === 'd') walk(ch, p);
            else if (ch.t === 'f') targets.push(p);
          }
        };
        walk(r.node, r0);
      }
    } else targets = files;
    const many = targets.length > 1 || rec;
    const showName = o.H || (many && !o.h);
    let any = false;
    const handle = (name, txt) => {
      const ls = lines(txt);
      let count = 0;
      const outLines = [];
      ls.forEach((l, i) => {
        const hit = re.test(l);
        if (hit === !o.v) {
          count += 1;
          if (o.m !== undefined && count > Number(o.m)) return;
          if (o.o && !o.v) {
            for (const m of l.matchAll(reG)) if (m[0]) outLines.push({ n: i + 1, s: paint(ctx.tty, C.match, m[0]) });
          } else outLines.push({ n: i + 1, s: ctx.tty && !o.v ? l.replace(reG, (m) => paint(true, C.match, m)) : l });
        }
      });
      if (o.m !== undefined) count = Math.min(count, Number(o.m));
      if (count) any = true;
      if (o.q) return;
      const prefix = (n) => `${showName ? paint(ctx.tty, C.file, name) + paint(ctx.tty, C.sep, ':') : ''}${o.n ? paint(ctx.tty, C.num, String(n)) + paint(ctx.tty, C.sep, ':') : ''}`;
      if (o.l) { if (count) ctx.out(`${paint(ctx.tty, C.file, name)}\n`); return; }
      if (o.L) { if (!count) ctx.out(`${paint(ctx.tty, C.file, name)}\n`); return; }
      if (o.c) { ctx.out(`${showName ? `${paint(ctx.tty, C.file, name)}${paint(ctx.tty, C.sep, ':')}` : ''}${count}\n`); return; }
      outLines.forEach((x) => ctx.out(`${prefix(x.n)}${x.s}\n`));
    };
    if (!targets.length && !rec) handle('(standard input)', ctx.stdin());
    for (const f of targets) {
      const r = readText(ctx, f);
      if (r.error) {
        if (r.error === 'Is a directory') { if (!o.s) ctx.err(`grep: ${f}: Is a directory\n`); continue; }
        if (!o.s) ctx.err(`grep: ${f}: ${r.error}\n`); code = 2; continue;
      }
      if (r.binary) { if (re.test(r.text)) { any = true; if (!o.q && !o.c && !o.l) ctx.out(`grep: ${f}: binary file matches\n`); } continue; }
      handle(f, r.text);
    }
    if (any) return 0;
    return code || 1;
  },
  sort(ctx) {
    const { o, rest } = opts(ctx.args, { flags: 'nrufhbMV', values: 'ktos', long: { '--numeric-sort': 'n', '--reverse': 'r', '--unique': 'u', '--ignore-case': 'f', '--human-numeric-sort': 'h', '--key': 'k', '--field-separator': 't', '--output': 'o' } });
    const { list, code } = inputs(ctx, rest, 'sort');
    let ls = list.flatMap((f) => lines(f.text));
    const sep = o.t === '\\t' ? '\t' : o.t;
    const keyOf = (l) => {
      if (!o.k) return l;
      const [a, b] = String(o.k).split(',');
      const s = parseInt(a, 10); const e = b ? parseInt(b, 10) : null;
      const fields = sep !== undefined ? l.split(sep) : l.trim().split(/\s+/);
      return (e ? fields.slice(s - 1, e) : fields.slice(s - 1)).join(sep ?? ' ');
    };
    const num = o.n || o.h || /n/.test(String(o.k || '').split(',')[0].replace(/^\d+/, ''));
    const hnum = (s) => { const m = /^\s*(-?[\d.]+)\s*([KMGT]?)/i.exec(s); if (!m) return 0; return parseFloat(m[1]) * 1024 ** ' KMGT'.indexOf((m[2] || ' ').toUpperCase()); };
    const rev = o.r || /r/.test(String(o.k || ''));
    const cmp = (x, y) => {
      const a = keyOf(x); const b = keyOf(y);
      let c;
      if (o.h) c = hnum(a) - hnum(b);
      else if (num) c = (parseFloat(a) || 0) - (parseFloat(b) || 0);
      else {
        const A = o.f ? a.toLowerCase() : a; const B = o.f ? b.toLowerCase() : b;
        c = A.localeCompare(B, 'en', { sensitivity: o.f ? 'base' : 'variant' });
      }
      if (c === 0 && !o.u) c = x < y ? -1 : x > y ? 1 : 0;
      return rev ? -c : c;
    };
    ls.sort(cmp);
    if (o.u) ls = ls.filter((l, i) => i === 0 || cmp(ls[i - 1], l) !== 0);
    if (o.o) { ctx.sh.writeFile(o.o, joinLines(ls)); return code; }
    ctx.out(joinLines(ls));
    return code;
  },
  uniq(ctx) {
    const { o, rest } = opts(ctx.args, { flags: 'cdui', long: { '--count': 'c', '--repeated': 'd', '--unique': 'u', '--ignore-case': 'i' } });
    const { list, code } = inputs(ctx, rest.slice(0, 1), 'uniq');
    const ls = lines(list[0]?.text || '');
    const groups = [];
    for (const l of ls) {
      const g = groups[groups.length - 1];
      if (g && (o.i ? g.l.toLowerCase() === l.toLowerCase() : g.l === l)) g.n += 1; else groups.push({ l, n: 1 });
    }
    const out = groups.filter((g) => (o.d ? g.n > 1 : o.u ? g.n === 1 : true)).map((g) => (o.c ? `${String(g.n).padStart(7)} ${g.l}` : g.l));
    if (rest[1]) ctx.sh.writeFile(rest[1], joinLines(out)); else ctx.out(joinLines(out));
    return code;
  },
  cut(ctx) {
    const { o, rest } = opts(ctx.args, { flags: 's', values: 'dfcb', long: { '--delimiter': 'd', '--fields': 'f', '--characters': 'c' } });
    if (!o.f && !o.c && !o.b) { ctx.err('cut: you must specify a list of bytes, characters, or fields\n'); return 1; }
    const { list, code } = inputs(ctx, rest, 'cut');
    const delim = o.d === undefined ? '\t' : o.d === '\\t' ? '\t' : o.d;
    if (delim.length !== 1) { ctx.err('cut: the delimiter must be a single character\n'); return 1; }
    const ranges = String(o.f || o.c || o.b).split(',').map((r) => {
      const m = /^(\d*)(-?)(\d*)$/.exec(r);
      if (!m) throw new UsageError(`invalid field value '${r}'`);
      const a = m[1] ? Number(m[1]) : 1;
      const b = m[2] ? (m[3] ? Number(m[3]) : Infinity) : a;
      return [a, b];
    });
    const want = (i) => ranges.some(([a, b]) => i >= a && i <= b);
    for (const f of list) {
      for (const l of lines(f.text)) {
        if (o.f) {
          if (!l.includes(delim)) { if (!o.s) ctx.out(`${l}\n`); continue; }
          ctx.out(`${l.split(delim).filter((_, i) => want(i + 1)).join(delim)}\n`);
        } else ctx.out(`${[...l].filter((_, i) => want(i + 1)).join('')}\n`);
      }
    }
    return code;
  },
  tr(ctx) {
    const { o, rest } = opts(ctx.args, { flags: 'dscC' });
    const expand = (s) => {
      if (s === undefined) return [];
      let t = s.replace(/\[:upper:\]/g, 'A-Z').replace(/\[:lower:\]/g, 'a-z').replace(/\[:digit:\]/g, '0-9').replace(/\[:alpha:\]/g, 'A-Za-z').replace(/\[:alnum:\]/g, 'A-Za-z0-9').replace(/\[:space:\]/g, ' \t\n\r').replace(/\[:punct:\]/g, '!"#$%&\'()*+,-./:;<=>?@[]^_`{|}~');
      t = t.replace(/\\n/g, '\n').replace(/\\t/g, '\t').replace(/\\\\/g, '\\');
      const out = [];
      for (let i = 0; i < t.length; i += 1) {
        if (t[i + 1] === '-' && i + 2 < t.length) {
          for (let c = t.charCodeAt(i); c <= t.charCodeAt(i + 2); c += 1) out.push(String.fromCharCode(c));
          i += 2;
        } else out.push(t[i]);
      }
      return out;
    };
    const a = expand(rest[0]);
    const b = expand(rest[1]);
    if (!rest.length) { ctx.err('tr: missing operand\n'); return 1; }
    const input = ctx.stdin();
    const inA = (ch) => (o.c || o.C ? !a.includes(ch) : a.includes(ch));
    let out = '';
    if (o.d) {
      for (const ch of input) if (!inA(ch)) out += ch;
      if (o.s && b.length) out = out.replace(new RegExp(`([${b.map((x) => x.replace(/[\]\\^-]/g, '\\$&')).join('')}])\\1+`, 'g'), '$1');
    } else if (!b.length && o.s) {
      let prev = null;
      for (const ch of input) { if (ch === prev && inA(ch)) continue; out += ch; prev = ch; }
    } else {
      let prev = null;
      for (const ch of input) {
        const i = a.indexOf(ch);
        let c = ch;
        if (o.c && !a.includes(ch)) c = b[b.length - 1];
        else if (i >= 0 && !o.c) c = b[Math.min(i, b.length - 1)] ?? ch;
        if (o.s && c === prev && b.includes(c)) continue;
        out += c; prev = c;
      }
    }
    ctx.out(out);
  },
  sed(ctx) {
    const { o, rest } = opts(ctx.args, { flags: 'nEri', values: 'e', long: { '--quiet': 'n', '--in-place': 'i', '--regexp-extended': 'E', '--expression': 'e' } });
    let script = o.e;
    let files = rest;
    if (script === undefined) { script = files[0]; files = files.slice(1); }
    if (script === undefined) { ctx.err('Usage: sed [OPTION]... {script} [input-file]...\n'); return 1; }
    const ext = o.E || o.r;
    const cmds = parseSed(script, ext);
    const run = (txt) => {
      const ls = lines(txt);
      const out = [];
      let quit = false;
      const ranges = new Map();
      ls.forEach((l, idx) => {
        if (quit) return;
        let line = l;
        let deleted = false;
        const n = idx + 1;
        const isLast = idx === ls.length - 1;
        const addrMatch = (a) => (a.t === 'n' ? n === a.v : a.t === '$' ? isLast : a.re.test(line));
        for (const [ci, c] of cmds.entries()) {
          let hit = true;
          if (c.a1) {
            if (c.a2) {
              const on = ranges.get(ci);
              if (on) { hit = true; if (c.a2.t === 'n' ? n >= c.a2.v : addrMatch(c.a2)) ranges.set(ci, false); } else if (addrMatch(c.a1)) { hit = true; ranges.set(ci, !(c.a2.t === 'n' && n >= c.a2.v)); } else hit = false;
            } else hit = addrMatch(c.a1);
          }
          if (c.neg) hit = !hit;
          if (!hit) continue;
          if (c.cmd === 'd') { deleted = true; break; }
          if (c.cmd === 'p') out.push(line);
          if (c.cmd === 'q') { quit = true; break; }
          if (c.cmd === 's') {
            let count = 0;
            const before = line;
            line = line.replace(c.re, (...m) => {
              count += 1;
              if (c.nth && count !== c.nth) return m[0];
              return c.rep.replace(/\\(\d)|&|\\n|\\&/g, (x, d) => (x === '&' ? m[0] : x === '\\&' ? '&' : x === '\\n' ? '\n' : m[Number(d)] ?? ''));
            });
            if (c.print && line !== before) out.push(line);
          }
          if (c.cmd === 'y') line = [...line].map((ch) => { const i = c.from.indexOf(ch); return i >= 0 ? c.to[i] : ch; }).join('');
          if (c.cmd === 'a') { if (!o.n) out.push(line); out.push(c.text); deleted = true; }
          if (c.cmd === 'i') out.push(c.text);
          if (c.cmd === 'c') { out.push(c.text); deleted = true; break; }
        }
        if (!deleted && !o.n) out.push(line);
      });
      return joinLines(out);
    };
    if (o.i) {
      if (!files.length) { ctx.err('sed: no input files\n'); return 1; }
      for (const f of files) {
        const r = readText(ctx, f);
        if (r.error) { ctx.err(`sed: can't read ${f}: ${r.error}\n`); return 2; }
        ctx.sh.writeFile(f, run(r.text));
      }
      return 0;
    }
    const { list, code } = inputs(ctx, files, 'sed');
    ctx.out(run(list.map((f) => f.text).join('')));
    return code;
  },
  tee(ctx) {
    const { o, rest } = opts(ctx.args, { flags: 'a', long: { '--append': 'a' } });
    const data = ctx.stdin();
    let code = 0;
    for (const f of rest) {
      try { ctx.sh.writeFile(f, data, { append: !!o.a }); } catch (e) { ctx.err(`tee: ${f}: ${e.message}\n`); code = 1; }
    }
    ctx.out(data);
    return code;
  },
  rev(ctx) { const { list } = inputs(ctx, ctx.args, 'rev'); for (const f of list) ctx.out(joinLines(lines(f.text).map((l) => [...l].reverse().join('')))); },
  nl(ctx) { const { list } = inputs(ctx, ctx.args, 'nl'); let n = 0; for (const f of list) ctx.out(joinLines(lines(f.text).map((l) => (l ? `${String(++n).padStart(6)}\t${l}` : '')))); },
  seq(ctx) {
    const { o, rest } = opts(ctx.args, { values: 's', flags: 'w' });
    const nums = rest.map(Number);
    if (!nums.length || nums.some(Number.isNaN)) { ctx.err('seq: missing operand\n'); return 1; }
    const [a, step, b] = nums.length === 1 ? [1, 1, nums[0]] : nums.length === 2 ? [nums[0], 1, nums[1]] : nums;
    const out = [];
    if (step === 0) return 1;
    for (let x = a; step > 0 ? x <= b : x >= b; x += step) { out.push(String(x)); if (out.length > 10000) break; }
    ctx.out(out.length ? `${out.join(o.s ?? '\n')}\n` : '');
  },
  diff(ctx) {
    const { o, rest } = opts(ctx.args, { flags: 'uqsiwyB' });
    if (rest.length < 2) { ctx.err(`diff: missing operand after '${rest[0] || 'diff'}'\n`); return 2; }
    const A = readText(ctx, rest[0]); const B = readText(ctx, rest[1]);
    if (A.error) { ctx.err(`diff: ${rest[0]}: ${A.error}\n`); return 2; }
    if (B.error) { ctx.err(`diff: ${rest[1]}: ${B.error}\n`); return 2; }
    const norm = (l) => (o.i ? l.toLowerCase() : l).replace(o.w ? /\s+/g : /$^/, '');
    const a = lines(A.text); const b = lines(B.text);
    if (a.length === b.length && a.every((l, i) => norm(l) === norm(b[i]))) { if (o.s) ctx.out(`Files ${rest[0]} and ${rest[1]} are identical\n`); return 0; }
    if (o.q) { ctx.out(`Files ${rest[0]} and ${rest[1]} differ\n`); return 1; }
    // LCS table
    const n = a.length; const m = b.length;
    const L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i -= 1) for (let j = m - 1; j >= 0; j -= 1) L[i][j] = norm(a[i]) === norm(b[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const ops = [];
    let i = 0; let j = 0;
    while (i < n || j < m) {
      if (i < n && j < m && norm(a[i]) === norm(b[j])) { ops.push({ t: '=', i, j }); i += 1; j += 1; } else if (j < m && (i >= n || L[i][j + 1] >= L[i + 1][j])) { ops.push({ t: '+', j }); j += 1; } else { ops.push({ t: '-', i }); i += 1; }
    }
    if (o.u) {
      ctx.out(`${paint(ctx.tty, C.bold, `--- ${rest[0]}`)}\n${paint(ctx.tty, C.bold, `+++ ${rest[1]}`)}\n${paint(ctx.tty, C.sep, `@@ -1,${n} +1,${m} @@`)}\n`);
      for (const op of ops) {
        if (op.t === '=') ctx.out(` ${a[op.i]}\n`);
        else if (op.t === '-') ctx.out(`${paint(ctx.tty, C.bad, `-${a[op.i]}`)}\n`);
        else ctx.out(`${paint(ctx.tty, C.ok, `+${b[op.j]}`)}\n`);
      }
      return 1;
    }
    // normal format: group consecutive changes
    let k = 0;
    const range = (s, e) => (e > s ? `${s}` + (e - s > 1 ? `,${e - 1}` : '') : `${s}`);
    let ai = 0; let bj = 0;
    while (k < ops.length) {
      if (ops[k].t === '=') { ai += 1; bj += 1; k += 1; continue; }
      const del = []; const add = [];
      const a0 = ai; const b0 = bj;
      while (k < ops.length && ops[k].t !== '=') { if (ops[k].t === '-') { del.push(a[ops[k].i]); ai += 1; } else { add.push(b[ops[k].j]); bj += 1; } k += 1; }
      if (del.length && add.length) ctx.out(`${range(a0 + 1, ai + 1)}c${range(b0 + 1, bj + 1)}\n`);
      else if (del.length) ctx.out(`${range(a0 + 1, ai + 1)}d${b0}\n`);
      else ctx.out(`${a0}a${range(b0 + 1, bj + 1)}\n`);
      del.forEach((l) => ctx.out(`${paint(ctx.tty, C.bad, `< ${l}`)}\n`));
      if (del.length && add.length) ctx.out('---\n');
      add.forEach((l) => ctx.out(`${paint(ctx.tty, C.ok, `> ${l}`)}\n`));
    }
    return 1;
  },
  base64(ctx) {
    const { o, rest } = opts(ctx.args, { flags: 'dw', long: { '--decode': 'd' } });
    const { list, code } = inputs(ctx, rest, 'base64');
    const data = list.map((f) => f.text).join('');
    try {
      if (o.d) ctx.out(decodeURIComponent(escape(atob(data.replace(/\s+/g, '')))));
      else ctx.out(`${btoa(unescape(encodeURIComponent(data))).replace(/(.{76})/g, '$1\n')}\n`);
    } catch { ctx.err('base64: invalid input\n'); return 1; }
    return code;
  },
  find(ctx) { return find(ctx); },
  xargs(ctx) {
    const { o, rest } = opts(ctx.args, { flags: 'rt0', values: 'nIL', long: { '--max-args': 'n', '--no-run-if-empty': 'r' }, stopAtFirst: true });
    const cmd = rest.length ? rest : ['echo'];
    const input = ctx.stdin();
    let code = 0;
    if (o.I !== undefined) {
      for (const l of lines(input)) {
        if (!l.trim()) continue;
        const argv = cmd.map((a) => a.split(o.I).join(l));
        if (o.t) ctx.err(`${argv.join(' ')}\n`);
        const c = ctx.sh.invoke(argv, ctx.io);
        if (c) code = 123;
      }
      return code;
    }
    const items = [];
    const re = o['0'] ? /[^\0]+/g : /"([^"]*)"|'([^']*)'|(\S+)/g;
    for (const m of input.matchAll(re)) items.push(m[1] ?? m[2] ?? m[3] ?? m[0]);
    if (!items.length && (o.r || cmd[0] !== 'echo')) { if (cmd[0] === 'echo') ctx.out('\n'); return 0; }
    const n = o.n ? Number(o.n) : items.length || 1;
    for (let i = 0; i < Math.max(items.length, 1); i += n) {
      const argv = [...cmd, ...items.slice(i, i + n)];
      if (o.t) ctx.err(`${argv.join(' ')}\n`);
      const c = ctx.sh.invoke(argv, ctx.io);
      if (c) code = 123;
    }
    return code;
  },
};

function parseSed(script, ext) {
  const cmds = [];
  let i = 0;
  const s = script;
  const readDelim = (d) => {
    let out = '';
    while (i < s.length && s[i] !== d) {
      if (s[i] === '\\' && i + 1 < s.length) {
        if (s[i + 1] === d) { out += d; i += 2; continue; }
        out += s[i] + s[i + 1]; i += 2; continue;
      }
      out += s[i]; i += 1;
    }
    if (s[i] !== d) throw new UsageError(`-e expression #1, char ${i}: unterminated \`s' command`);
    i += 1;
    return out;
  };
  const addr = () => {
    if (/\d/.test(s[i])) { let n = ''; while (/\d/.test(s[i])) n += s[i++]; return { t: 'n', v: Number(n) }; }
    if (s[i] === '$') { i += 1; return { t: '$' }; }
    if (s[i] === '/') { i += 1; const r = readDelim('/'); return { t: 're', re: safeRegex(toJsRegex(r, { extended: ext }), '', 'sed') }; }
    return null;
  };
  while (i < s.length) {
    while (i < s.length && /[\s;]/.test(s[i])) i += 1;
    if (i >= s.length) break;
    const c = {};
    c.a1 = addr();
    if (c.a1 && s[i] === ',') { i += 1; c.a2 = addr(); }
    while (s[i] === ' ') i += 1;
    if (s[i] === '!') { c.neg = true; i += 1; }
    c.cmd = s[i]; i += 1;
    if (c.cmd === 's') {
      const d = s[i]; i += 1;
      const pat = readDelim(d);
      c.rep = readDelim(d);
      let flags = '';
      while (i < s.length && /[gipI0-9]/.test(s[i])) flags += s[i++];
      c.nth = /\d+/.test(flags) ? Number(/\d+/.exec(flags)[0]) : 0;
      c.print = flags.includes('p');
      c.re = safeRegex(toJsRegex(pat, { extended: ext }), (flags.includes('g') || c.nth ? 'g' : '') + (/[iI]/.test(flags) ? 'i' : ''), 'sed');
    } else if (c.cmd === 'y') {
      const d = s[i]; i += 1;
      c.from = readDelim(d); c.to = readDelim(d);
    } else if ('aic'.includes(c.cmd)) {
      while (s[i] === ' ' || s[i] === '\\') i += 1;
      let t = '';
      while (i < s.length && s[i] !== ';' && s[i] !== '\n') t += s[i++];
      c.text = t;
    } else if (!'pdq'.includes(c.cmd)) throw new UsageError(`-e expression #1, char ${i}: unknown command: \`${c.cmd || ''}'`);
    cmds.push(c);
  }
  return cmds;
}

// ── find ──
function find(ctx) {
  const args = [...ctx.args];
  const roots = [];
  while (args.length && !args[0].startsWith('-') && args[0] !== '!' && args[0] !== '(') roots.push(args.shift());
  if (!roots.length) roots.push('.');
  let maxdepth = Infinity; let mindepth = 0;
  // Parse an expression into a predicate tree.
  let i = 0;
  const actions = [];
  const sh = ctx.sh;
  const num = (v) => {
    const m = /^([+-]?)(\d+)([ckMG]?)$/.exec(v || '');
    if (!m) throw new UsageError(`invalid argument \`${v}'`);
    return m;
  };
  const prim = () => {
    const a = args[i++];
    if (a === '!' || a === '-not') { const p = prim(); return (n, path) => !p(n, path); }
    if (a === '(') { const p = or(); i += 1; return p; }
    const v = () => { const x = args[i++]; if (x === undefined) throw new UsageError(`missing argument to \`${a}'`); return x; };
    switch (a) {
      case '-name': { const re = globToRegex(v()); return (n, p) => re.test(basename(p)); }
      case '-iname': { const re = globToRegex(v(), 'i'); return (n, p) => re.test(basename(p)); }
      case '-path': case '-wholename': { const re = new RegExp(globToRegex(v()).source.replace(/\[\^\/\]\*/g, '.*')); return (n, p) => re.test(p); }
      case '-type': { const t = v(); return (n) => (t === 'f' ? n.t === 'f' : t === 'd' ? n.t === 'd' : t === 'l' ? n.t === 'l' : false); }
      case '-size': {
        const m = num(v());
        const unit = { c: 1, k: 1024, M: 1024 ** 2, G: 1024 ** 3, '': 512 }[m[3]];
        const want = Number(m[2]);
        return (n) => {
          if (n.t !== 'f') return false;
          const sz = Math.ceil(sizeOf(n) / unit);
          return m[1] === '+' ? sz > want : m[1] === '-' ? sz < want : sz === want;
        };
      }
      case '-mtime': case '-mmin': {
        const m = num(v());
        const unit = a === '-mtime' ? 86400000 : 60000;
        const want = Number(m[2]);
        return (n) => {
          const age = Math.floor((sh.vfs.clock - n.mtime) / unit);
          return m[1] === '+' ? age > want : m[1] === '-' ? age < want : age === want;
        };
      }
      case '-newer': { const ref = stat(ctx, v()).node; return (n) => !!ref && n.mtime > ref.mtime; }
      case '-user': { const u = v(); return (n) => n.owner === u; }
      case '-group': { const g = v(); return (n) => n.group === g; }
      case '-perm': {
        const p = v();
        if (p.startsWith('/')) { const b = parseInt(p.slice(1), 8); return (n) => (n.mode & b) !== 0; }
        if (p.startsWith('-')) { const b = parseInt(p.slice(1), 8); return (n) => (n.mode & b) === b; }
        const b = parseInt(p, 8);
        return (n) => (n.mode & 0o7777) === b;
      }
      case '-empty': return (n) => (n.t === 'd' ? !Object.keys(n.ch).length : n.t === 'f' && sizeOf(n) === 0);
      case '-executable': return (n) => can(n, sh.user, 'x');
      case '-readable': return (n) => can(n, sh.user, 'r');
      case '-writable': return (n) => can(n, sh.user, 'w');
      case '-maxdepth': maxdepth = Number(v()); return () => true;
      case '-mindepth': mindepth = Number(v()); return () => true;
      case '-print': actions.push('print'); return (n, p, emit) => { emit(p); return true; };
      case '-delete': actions.push('delete'); return (n, p) => { toDelete.push(p); return true; };
      case '-ls': actions.push('ls'); return (n, p, emit) => { emit(`${n.t === 'd' ? 'd' : '-'}${(n.mode & 0o777).toString(8)} ${n.owner} ${sizeOf(n)} ${p}`); return true; };
      case '-exec': case '-ok': {
        const cmd = [];
        while (i < args.length && args[i] !== ';' && args[i] !== '+') cmd.push(args[i++]);
        if (i >= args.length) throw new UsageError(`missing argument to \`${a}'`);
        const plus = args[i] === '+';
        i += 1;
        actions.push('exec');
        if (plus) {
          const batch = [];
          execBatches.push({ cmd, batch });
          return (n, p) => { batch.push(p); return true; };
        }
        return (n, p) => ctx.sh.invoke(cmd.map((c) => c.split('{}').join(p)), ctx.io) === 0;
      }
      case '-true': return () => true;
      case '-false': return () => false;
      default: throw new UsageError(a ? `unknown predicate \`${a}'` : 'expected an expression');
    }
  };
  const toDelete = [];
  const execBatches = [];
  const and = () => {
    let p = prim();
    while (i < args.length && args[i] !== '-o' && args[i] !== '-or' && args[i] !== ')') {
      if (args[i] === '-a' || args[i] === '-and') i += 1;
      const l = p; const r = prim();
      p = (n, path, emit) => l(n, path, emit) && r(n, path, emit);
    }
    return p;
  };
  const or = () => {
    let p = and();
    while (args[i] === '-o' || args[i] === '-or') {
      i += 1;
      const l = p; const r = and();
      p = (n, path, emit) => l(n, path, emit) || r(n, path, emit);
    }
    return p;
  };
  const pred = args.length ? or() : () => true;
  const printDefault = !actions.length;
  let code = 0;
  const results = [];
  for (const root of roots) {
    const r = stat(ctx, root);
    if (!r.node) { ctx.err(`find: '${root}': No such file or directory\n`); code = 1; continue; }
    const visit = (node, p, depth) => {
      if (depth >= mindepth && depth <= maxdepth) {
        const ok = pred(node, p, (s) => results.push(s));
        if (ok && printDefault) results.push(p);
      }
      if (node.t === 'd' && depth < maxdepth) {
        if (!can(node, sh.user, 'r') || !can(node, sh.user, 'x')) { ctx.err(`find: '${p}': Permission denied\n`); code = 1; return; }
        for (const k of Object.keys(node.ch).sort()) visit(node.ch[k], p.endsWith('/') ? p + k : `${p}/${k}`, depth + 1);
      }
    };
    visit(r.node, root, 0);
  }
  if (results.length) ctx.out(joinLines(results));
  for (const b of execBatches) if (b.batch.length) ctx.sh.invoke([...b.cmd.filter((c) => c !== '{}'), ...b.batch], ctx.io);
  for (const p of toDelete.reverse()) {
    const abs = normalize(p, sh.cwd);
    const parent = sh.vfs.get(abs.slice(0, abs.lastIndexOf('/')) || '/');
    if (parent && can(parent, sh.user, 'w')) delete parent.ch[basename(abs)];
    else { ctx.err(`find: cannot delete '${p}': Permission denied\n`); code = 1; }
  }
  return code;
}
