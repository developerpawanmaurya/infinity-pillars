// Shell builtins and filesystem commands.
import { normalize, can, sizeOf, basename, dirname, modeString, USERS } from './vfs.js';
import { C, paint, opts, inputs, lsTime, human, stat, UsageError, binaryText, ExitSignal } from './util.js';

// ── helpers ──
function sortNames(a, b) {
  const k = (s) => s.replace(/^\.+/, '').toLowerCase();
  return k(a) < k(b) ? -1 : k(a) > k(b) ? 1 : a < b ? -1 : 1;
}
function colorName(tty, name, node) {
  if (!tty || !node) return name;
  if (node.t === 'd') return paint(tty, C.dir, name);
  if (node.t === 'l') return paint(tty, C.link, name);
  if (node.arch || /\.(tar|gz|tgz|zip)$/.test(name)) return paint(tty, C.arch, name);
  if (node.mode & 0o111) return paint(tty, C.exe, name);
  return name;
}
function suffix(node, f) {
  if (!f || !node) return '';
  if (node.t === 'd') return '/';
  if (node.t === 'l') return '@';
  if (node.mode & 0o111) return '*';
  return '';
}

function longRow(tty, name, node, h, linkTarget) {
  const size = sizeOf(node);
  const links = node.t === 'd' ? 2 + Object.values(node.ch).filter((x) => x.t === 'd').length : 1;
  return {
    cols: [modeString(node), String(links), node.owner, node.group, h ? human(size) : String(size), lsTime(node.mtime)],
    name: colorName(tty, name, node) + (node.t === 'l' ? ` -> ${linkTarget}` : ''),
  };
}
function renderLong(rows) {
  const w = [0, 0, 0, 0, 0, 0];
  rows.forEach((r) => r.cols.forEach((c, i) => { w[i] = Math.max(w[i], c.length); }));
  return rows.map((r) => {
    const [m, l, o, g, s, t] = r.cols;
    return `${m} ${l.padStart(w[1])} ${o.padEnd(w[2])} ${g.padEnd(w[3])} ${s.padStart(w[4])} ${t} ${r.name}\n`;
  }).join('');
}

// ── builtins ──
export const core = {
  cd(ctx) {
    const sh = ctx.sh;
    let target = ctx.args.filter((a) => a !== '-P' && a !== '-L')[0];
    if (ctx.args.length > 1 && !ctx.args[0].startsWith('-')) { ctx.err('bash: cd: too many arguments\n'); return 1; }
    if (target === undefined || target === '') target = sh.vars.HOME;
    if (target === '-') { target = sh.vars.OLDPWD || sh.cwd; ctx.out(`${target}\n`); }
    const r = stat(ctx, target);
    if (!r.node) { ctx.err(`bash: cd: ${target}: ${r.error}\n`); return 1; }
    if (r.node.t !== 'd') { ctx.err(`bash: cd: ${target}: Not a directory\n`); return 1; }
    if (!can(r.node, sh.user, 'x')) { ctx.err(`bash: cd: ${target}: Permission denied\n`); return 1; }
    sh.vars.OLDPWD = sh.cwd;
    sh.cwd = normalize(target, sh.cwd);
    sh.vars.PWD = sh.cwd;
    return 0;
  },
  pwd(ctx) { ctx.out(`${ctx.sh.cwd}\n`); },
  echo(ctx) {
    let args = ctx.args;
    let nl = true; let e = false;
    while (args.length && /^-[neE]+$/.test(args[0])) {
      if (args[0].includes('n')) nl = false;
      if (args[0].includes('e')) e = true;
      args = args.slice(1);
    }
    let s = args.join(' ');
    if (e) s = unescape(s);
    ctx.out(s + (nl ? '\n' : ''));
  },
  printf(ctx) {
    const [fmt, ...rest] = ctx.args;
    if (fmt === undefined) { ctx.err('printf: usage: printf format [arguments]\n'); return 2; }
    let args = rest;
    let out = '';
    let guard = 0;
    do {
      let used = 0;
      out += unescape(fmt).replace(/%(-?)(\d*)(?:\.(\d+))?([sdfix%c])/g, (m, left, width, prec, conv) => {
        if (conv === '%') return '%';
        const a = args[used++] ?? '';
        let v;
        if (conv === 'd' || conv === 'i') v = String(parseInt(a, 10) || 0);
        else if (conv === 'f') v = (parseFloat(a) || 0).toFixed(prec ? Number(prec) : 6);
        else if (conv === 'x') v = (parseInt(a, 10) || 0).toString(16);
        else if (conv === 'c') v = a[0] || '';
        else v = prec ? a.slice(0, Number(prec)) : a;
        const w = Number(width || 0);
        return left ? v.padEnd(w) : v.padStart(w);
      });
      args = args.slice(Math.max(used, 1));
      guard += 1;
      if (!used) break;
    } while (args.length && guard < 500);
    ctx.out(out);
  },
  export(ctx) {
    const sh = ctx.sh;
    const args = ctx.args.filter((a) => a !== '-p');
    if (!args.length) {
      Object.keys(sh.vars).filter((k) => sh.exported.has(k)).sort().forEach((k) => ctx.out(`declare -x ${k}="${sh.vars[k]}"\n`));
      return 0;
    }
    for (const a of args) {
      const m = /^([A-Za-z_]\w*)(?:=(.*))?$/s.exec(a);
      if (!m) { ctx.err(`bash: export: \`${a}': not a valid identifier\n`); return 1; }
      if (m[2] !== undefined) sh.setVar(m[1], m[2]);
      sh.exported.add(m[1]);
    }
    return 0;
  },
  unset(ctx) { for (const a of ctx.args) { if (a.startsWith('-')) continue; delete ctx.sh.vars[a]; ctx.sh.exported.delete(a); } },
  alias(ctx) {
    const sh = ctx.sh;
    if (!ctx.args.length) { Object.keys(sh.aliases).sort().forEach((k) => ctx.out(`alias ${k}='${sh.aliases[k]}'\n`)); return 0; }
    let code = 0;
    for (const a of ctx.args) {
      const i = a.indexOf('=');
      if (i < 0) {
        if (sh.aliases[a] !== undefined) ctx.out(`alias ${a}='${sh.aliases[a]}'\n`);
        else { ctx.err(`bash: alias: ${a}: not found\n`); code = 1; }
      } else sh.aliases[a.slice(0, i)] = a.slice(i + 1);
    }
    return code;
  },
  unalias(ctx) {
    for (const a of ctx.args) {
      if (a === '-a') { ctx.sh.aliases = {}; continue; }
      if (ctx.sh.aliases[a] === undefined) { ctx.err(`bash: unalias: ${a}: not found\n`); return 1; }
      delete ctx.sh.aliases[a];
    }
  },
  history(ctx) {
    const h = ctx.sh.history;
    if (ctx.args[0] === '-c') { h.length = 0; return 0; }
    const n = ctx.args[0] && /^\d+$/.test(ctx.args[0]) ? Number(ctx.args[0]) : h.length;
    h.slice(-n).forEach((l, i) => ctx.out(`${String(h.length - Math.min(n, h.length) + i + 1).padStart(5)}  ${l}\n`));
  },
  exit(ctx) { throw new ExitSignal(Number(ctx.args[0] ?? ctx.sh.status) || 0); },
  logout(ctx) { return core.exit(ctx); },
  source(ctx) {
    const f = ctx.args[0];
    if (!f) { ctx.err('bash: source: filename argument required\n'); return 2; }
    const r = stat(ctx, f);
    if (!r.node || r.node.t !== 'f') { ctx.err(`bash: ${f}: No such file or directory\n`); return 1; }
    if (!can(r.node, ctx.sh.user, 'r')) { ctx.err(`bash: ${f}: Permission denied\n`); return 1; }
    return ctx.sh.runScript(f, r.node.c || '', ctx.args, ctx.io, { source: true });
  },
  '.'(ctx) { return core.source(ctx); },
  type(ctx) {
    let code = 0;
    for (const a of ctx.args) {
      if (ctx.sh.aliases[a] !== undefined) ctx.out(`${a} is aliased to \`${ctx.sh.aliases[a]}'\n`);
      else if (['cd', 'export', 'alias', 'unalias', 'history', 'exit', 'source', '.', 'type', 'read', 'echo', 'pwd', 'printf', 'test', '[', 'unset', 'shift', 'help', 'set', 'true', 'false'].includes(a)) ctx.out(`${a} is a shell builtin\n`);
      else {
        const f = ctx.sh.findExecutable(a);
        if (f) ctx.out(`${a} is ${f.path}\n`); else { ctx.err(`bash: type: ${a}: not found\n`); code = 1; }
      }
    }
    return code;
  },
  read(ctx) {
    const { o, rest } = opts(ctx.args, { flags: 'rs', values: 'pn' });
    if (o.p) ctx.err(o.p);
    const line = ctx.io.stdin.line();
    if (line === null) return 1;
    const names = rest.length ? rest : ['REPLY'];
    const text = o.r ? line : line.replace(/\\(.)/g, '$1');
    if (names.length === 1) { ctx.sh.vars[names[0]] = names[0] === 'REPLY' ? text : text.trim(); return 0; }
    const fields = text.trim().split(/[ \t]+/);
    names.forEach((n, i) => { ctx.sh.vars[n] = i === names.length - 1 ? fields.slice(i).join(' ') : fields[i] ?? ''; });
    return 0;
  },
  test(ctx) { return testExpr(ctx, ctx.args); },
  '['(ctx) {
    if (ctx.args[ctx.args.length - 1] !== ']') { ctx.err('bash: [: missing `]\'\n'); return 2; }
    return testExpr(ctx, ctx.args.slice(0, -1));
  },
  '[['(ctx) {
    if (ctx.args[ctx.args.length - 1] !== ']]') { ctx.err('bash: [[: missing `]]\'\n'); return 2; }
    return testExpr(ctx, ctx.args.slice(0, -1).map((a) => (a === '&&' ? '-a' : a === '||' ? '-o' : a)));
  },
  true() { return 0; },
  false() { return 1; },
  ':'() { return 0; },
  shift(ctx) { const n = Number(ctx.args[0] || 1); ctx.sh.pos = [ctx.sh.pos[0], ...ctx.sh.pos.slice(1 + n)]; },
  set(ctx) { Object.keys(ctx.sh.vars).sort().forEach((k) => ctx.out(`${k}=${ctx.sh.vars[k]}\n`)); },
  clear(ctx) {
    if (ctx.tty && ctx.sh._result) { ctx.sh._result.clear = true; ctx.sh._result.clearAt = ctx.sh._result.chunks.length; } else ctx.out('\x1b[H\x1b[2J');
  },
  whoami(ctx) { ctx.out(`${ctx.sh.user.name}\n`); },
  id(ctx) {
    const u = ctx.args[0] ? USERS[ctx.args[0]] : ctx.sh.user;
    if (!u) { ctx.err(`id: '${ctx.args[0]}': no such user\n`); return 1; }
    const gid = (g) => ({ root: 0, cadet: 1000, captain: 1001, engineer: 1002, crew: 1100, officers: 1200, vesta: 900 }[g] ?? 1300);
    ctx.out(`uid=${u.uid}(${u.name}) gid=${u.gid}(${u.groups[0]}) groups=${u.groups.map((g) => `${gid(g)}(${g})`).join(',')}\n`);
  },
  groups(ctx) { const u = ctx.args[0] ? USERS[ctx.args[0]] : ctx.sh.user; ctx.out(`${u ? u.groups.join(' ') : ''}\n`); },
  hostname(ctx) { ctx.out(`${ctx.sh.host}\n`); },

  // ── filesystem ──
  ls(ctx) {
    const { o, rest } = opts(ctx.args, { flags: 'alhR1tSrdFAi', long: { '--all': 'a', '--human-readable': 'h', '--recursive': 'R', '--reverse': 'r', '--directory': 'd', '--almost-all': 'A', '--color': 'color' } });
    const sh = ctx.sh;
    const targets = rest.length ? rest : ['.'];
    let code = 0;
    const one = o['1'] || !ctx.tty;
    const files = [];
    const dirs = [];
    for (const t of targets) {
      const r = stat(ctx, t, { follow: true });
      const lr = stat(ctx, t, { follow: false });
      if (!r.node && !lr.node) { ctx.err(`ls: cannot access '${t}': ${r.error}\n`); code = 2; continue; }
      if (o.d || (r.node && r.node.t !== 'd') || (o.l && lr.node?.t === 'l')) files.push({ name: t, node: o.l ? lr.node : r.node || lr.node });
      else dirs.push({ name: t, node: r.node, abs: r.abs });
    }
    const order = (entries) => {
      let e = [...entries].sort((x, y) => sortNames(x.name, y.name));
      if (o.t) e.sort((x, y) => y.node.mtime - x.node.mtime);
      if (o.S) e.sort((x, y) => sizeOf(y.node) - sizeOf(x.node));
      if (o.r) e = e.reverse();
      return e;
    };
    const emit = (entries) => {
      if (!entries.length) return;
      if (o.l) {
        ctx.out(renderLong(entries.map((x) => longRow(ctx.tty, x.name + suffix(x.node, o.F), x.node, o.h, x.node.target))));
      } else if (one) entries.forEach((x) => ctx.out(`${colorName(ctx.tty, x.name, x.node)}${suffix(x.node, o.F)}\n`));
      else ctx.out(`${entries.map((x) => colorName(ctx.tty, x.name, x.node) + suffix(x.node, o.F)).join('  ')}\n`);
    };
    emit(order(files));
    const many = targets.length > 1 || o.R;
    const listDir = (label, node, abs, first) => {
      if (!can(node, sh.user, 'r')) { ctx.err(`ls: cannot open directory '${label}': Permission denied\n`); code = 2; return; }
      if (many) ctx.out(`${first && !files.length ? '' : '\n'}${label}:\n`);
      let entries = Object.keys(node.ch).filter((n) => o.a || o.A || !n.startsWith('.')).map((n) => ({ name: n, node: node.ch[n] }));
      if (o.a) entries = [{ name: '.', node }, { name: '..', node: sh.vfs.get(dirname(abs)) || node }, ...entries];
      const ordered = order(entries);
      if (o.l) ctx.out(`total ${Math.ceil(entries.reduce((s, x) => s + Math.ceil(sizeOf(x.node) / 1024) * 4, 0) / 4) * 4}\n`);
      emit(ordered);
      if (o.R) {
        for (const x of ordered) {
          if (x.node.t === 'd' && x.name !== '.' && x.name !== '..') listDir(`${label === '/' ? '' : label}/${x.name}`, x.node, `${abs === '/' ? '' : abs}/${x.name}`, false);
        }
      }
    };
    dirs.sort((x, y) => sortNames(x.name, y.name)).forEach((d, i) => listDir(d.name, d.node, d.abs, i === 0));
    return code;
  },
  cat(ctx) {
    const { o, rest } = opts(ctx.args, { flags: 'nAEsb', long: { '--number': 'n' } });
    const { list, code } = inputs(ctx, rest, 'cat');
    let n = 0;
    for (const f of list) {
      if (o.n || o.b) {
        const ls = f.text.split('\n');
        const trail = ls[ls.length - 1] === '';
        if (trail) ls.pop();
        ctx.out(ls.map((l) => (o.b && !l ? '' : `${String(++n).padStart(6)}\t${l}`)).join('\n') + (trail ? '\n' : ''));
      } else ctx.out(f.text);
    }
    return code;
  },
  touch(ctx) {
    const { rest } = opts(ctx.args, { flags: 'acm' });
    if (!rest.length) { ctx.err('touch: missing file operand\n'); return 1; }
    let code = 0;
    for (const f of rest) {
      const r = stat(ctx, f);
      if (r.node) {
        if (!can(r.node, ctx.sh.user, 'w') && r.node.owner !== ctx.sh.user.name) { ctx.err(`touch: cannot touch '${f}': Permission denied\n`); code = 1; continue; }
        r.node.mtime = ctx.vfs.tick();
        continue;
      }
      try { ctx.sh.writeFile(f, '', { append: true }); } catch (e) { ctx.err(`touch: cannot touch '${f}': ${e.message}\n`); code = 1; }
    }
    return code;
  },
  mkdir(ctx) {
    const { o, rest } = opts(ctx.args, { flags: 'pv', values: 'm', long: { '--parents': 'p', '--verbose': 'v' } });
    if (!rest.length) { ctx.err('mkdir: missing operand\n'); return 1; }
    let code = 0;
    for (const d of rest) {
      const abs = normalize(d, ctx.sh.cwd);
      const segs = abs.split('/').filter(Boolean);
      let path = '';
      for (let i = 0; i < segs.length; i += 1) {
        path += `/${segs[i]}`;
        const last = i === segs.length - 1;
        const r = stat(ctx, path);
        if (r.node) {
          if (last && !o.p) { ctx.err(`mkdir: cannot create directory '${d}': File exists\n`); code = 1; }
          if (r.node.t !== 'd' && !last) { ctx.err(`mkdir: cannot create directory '${d}': Not a directory\n`); code = 1; break; }
          continue;
        }
        if (!last && !o.p) { ctx.err(`mkdir: cannot create directory '${d}': No such file or directory\n`); code = 1; break; }
        const parent = stat(ctx, dirname(path)).node;
        if (!can(parent, ctx.sh.user, 'w')) { ctx.err(`mkdir: cannot create directory '${d}': Permission denied\n`); code = 1; break; }
        parent.ch[segs[i]] = { t: 'd', mode: o.m ? parseInt(o.m, 8) : 0o755, owner: ctx.sh.user.name, group: ctx.sh.user.groups[0], mtime: ctx.vfs.tick(), ch: {} };
        if (o.v) ctx.out(`mkdir: created directory '${path}'\n`);
      }
    }
    return code;
  },
  rmdir(ctx) {
    const { rest } = opts(ctx.args, { flags: 'pv' });
    let code = 0;
    for (const d of rest) {
      const r = stat(ctx, d, { follow: false });
      if (!r.node) { ctx.err(`rmdir: failed to remove '${d}': No such file or directory\n`); code = 1; continue; }
      if (r.node.t !== 'd') { ctx.err(`rmdir: failed to remove '${d}': Not a directory\n`); code = 1; continue; }
      if (Object.keys(r.node.ch).length) { ctx.err(`rmdir: failed to remove '${d}': Directory not empty\n`); code = 1; continue; }
      const parent = stat(ctx, dirname(r.abs)).node;
      if (!can(parent, ctx.sh.user, 'w')) { ctx.err(`rmdir: failed to remove '${d}': Permission denied\n`); code = 1; continue; }
      delete parent.ch[basename(r.abs)];
    }
    return code;
  },
  rm(ctx) {
    const { o, rest } = opts(ctx.args, { flags: 'rRfiv', long: { '--recursive': 'r', '--force': 'f', '--verbose': 'v', '--no-preserve-root': 'npr' } });
    const rec = o.r || o.R;
    if (!rest.length && !o.f) { ctx.err('rm: missing operand\n'); return 1; }
    let code = 0;
    for (const f of rest) {
      const r = stat(ctx, f, { follow: false });
      if (r.abs === '/' || (rec && ['/', '/*'].includes(f))) { ctx.err("rm: it is dangerous to operate recursively on '/'\nrm: use --no-preserve-root to override this failsafe\nVESTA: ...and please don't. We live in here.\n"); code = 1; continue; }
      if (!r.node) { if (!o.f) { ctx.err(`rm: cannot remove '${f}': No such file or directory\n`); code = 1; } continue; }
      if (r.node.t === 'd' && !rec) { ctx.err(`rm: cannot remove '${f}': Is a directory\n`); code = 1; continue; }
      const parent = stat(ctx, dirname(r.abs)).node;
      if (!can(parent, ctx.sh.user, 'w')) { ctx.err(`rm: cannot remove '${f}': Permission denied\n`); code = 1; continue; }
      if (r.node.protect && ctx.sh.user.uid !== 0) { ctx.err(`rm: cannot remove '${f}': Operation not permitted\n`); code = 1; continue; }
      if (r.abs === ctx.sh.cwd || ctx.sh.cwd.startsWith(`${r.abs}/`)) ctx.sh.notes.push('removed-cwd');
      delete parent.ch[basename(r.abs)];
      parent.mtime = ctx.vfs.tick();
      if (o.v) ctx.out(`removed '${f}'\n`);
    }
    return code;
  },
  cp(ctx) {
    const { o, rest } = opts(ctx.args, { flags: 'rRvfipa', long: { '--recursive': 'r', '--verbose': 'v' } });
    if (rest.length < 2) { ctx.err(rest.length ? `cp: missing destination file operand after '${rest[0]}'\n` : 'cp: missing file operand\n'); return 1; }
    return copyMove(ctx, rest, { rec: o.r || o.R || o.a, verbose: o.v, move: false, name: 'cp' });
  },
  mv(ctx) {
    const { o, rest } = opts(ctx.args, { flags: 'vfin', long: { '--verbose': 'v' } });
    if (rest.length < 2) { ctx.err(rest.length ? `mv: missing destination file operand after '${rest[0]}'\n` : 'mv: missing file operand\n'); return 1; }
    return copyMove(ctx, rest, { rec: true, verbose: o.v, move: true, name: 'mv' });
  },
  ln(ctx) {
    const { o, rest } = opts(ctx.args, { flags: 'sfv' });
    if (!o.s) { ctx.err('ln: hard links are disabled on the Halcyon\'s hull filesystem. Use a symbolic link: ln -s TARGET LINK_NAME\n'); return 1; }
    if (!rest.length) { ctx.err('ln: missing file operand\n'); return 1; }
    const [target, name = basename(target)] = rest;
    let linkPath = name;
    const d = stat(ctx, name);
    if (d.node && d.node.t === 'd' && !o.f) linkPath = `${name}/${basename(target)}`;
    const ex = stat(ctx, linkPath, { follow: false });
    if (ex.node) {
      if (!o.f) { ctx.err(`ln: failed to create symbolic link '${linkPath}': File exists\n`); return 1; }
    }
    try {
      const { dir, name: n } = ctx.vfs.parentOf(linkPath, ctx.sh.cwd, ctx.sh.user);
      if (!can(dir, ctx.sh.user, 'w')) { ctx.err(`ln: failed to create symbolic link '${linkPath}': Permission denied\n`); return 1; }
      dir.ch[n] = { t: 'l', target, mode: 0o777, owner: ctx.sh.user.name, group: ctx.sh.user.groups[0], mtime: ctx.vfs.tick() };
      if (o.v) ctx.out(`'${linkPath}' -> '${target}'\n`);
    } catch (e) { ctx.err(`ln: failed to create symbolic link '${linkPath}': ${e.message}\n`); return 1; }
    return 0;
  },
  readlink(ctx) {
    const { o, rest } = opts(ctx.args, { flags: 'fe' });
    const r = stat(ctx, rest[0] || '', { follow: false });
    if (!r.node) return 1;
    if (o.f || o.e) { ctx.out(`${stat(ctx, rest[0]).abs}\n`); return 0; }
    if (r.node.t !== 'l') return 1;
    ctx.out(`${r.node.target}\n`);
  },
  realpath(ctx) { for (const a of ctx.args) { const r = stat(ctx, a); if (!r.node) { ctx.err(`realpath: ${a}: No such file or directory\n`); return 1; } ctx.out(`${r.abs}\n`); } },
  chmod(ctx) {
    const { o, rest } = opts(ctx.args, { flags: 'Rv', long: { '--recursive': 'R' }, loose: true });
    // A mode like "-x" looks like an option: put it back.
    const args = rest;
    const mode = args[0];
    const files = args.slice(1);
    if (!mode || !files.length) { ctx.err(mode ? `chmod: missing operand after '${mode}'\n` : 'chmod: missing operand\n'); return 1; }
    let code = 0;
    const apply = (node, label) => {
      if (ctx.sh.user.uid !== 0 && node.owner !== ctx.sh.user.name) { ctx.err(`chmod: changing permissions of '${label}': Operation not permitted\n`); code = 1; return; }
      const nm = parseMode(mode, node.mode, node.t === 'd');
      if (nm === null) { ctx.err(`chmod: invalid mode: '${mode}'\n`); code = 1; return; }
      node.mode = nm;
      node.ctime = ctx.vfs.tick();
      if (o.v) ctx.out(`mode of '${label}' changed to ${nm.toString(8).padStart(4, '0')} (${modeString(node).slice(1)})\n`);
    };
    for (const f of files) {
      const r = stat(ctx, f);
      if (!r.node) { ctx.err(`chmod: cannot access '${f}': ${r.error}\n`); code = 1; continue; }
      apply(r.node, f);
      if (o.R && r.node.t === 'd') ctx.vfs.walk(r.abs, (n, p, depth) => { if (depth > 0 && n.t !== 'l') apply(n, p); });
    }
    return code;
  },
  chown(ctx) {
    const { o, rest } = opts(ctx.args, { flags: 'Rv', long: { '--recursive': 'R' } });
    const [spec, ...files] = rest;
    if (!spec || !files.length) { ctx.err('chown: missing operand\n'); return 1; }
    const [owner, group] = spec.split(/[:.]/);
    if (owner && !USERS[owner]) { ctx.err(`chown: invalid user: '${spec}'\n`); return 1; }
    let code = 0;
    for (const f of files) {
      const r = stat(ctx, f);
      if (!r.node) { ctx.err(`chown: cannot access '${f}': ${r.error}\n`); code = 1; continue; }
      if (ctx.sh.user.uid !== 0) { ctx.err(`chown: changing ownership of '${f}': Operation not permitted\n`); code = 1; continue; }
      const set = (n) => { if (owner) n.owner = owner; if (group !== undefined) n.group = group || USERS[owner]?.groups[0] || n.group; };
      set(r.node);
      if (o.R && r.node.t === 'd') ctx.vfs.walk(r.abs, (n, p, d) => { if (d > 0) set(n); });
    }
    return code;
  },
  chgrp(ctx) {
    const [g, ...files] = ctx.args.filter((a) => a !== '-R');
    if (ctx.sh.user.uid !== 0 && !ctx.sh.user.groups.includes(g)) { ctx.err(`chgrp: changing group of '${files[0]}': Operation not permitted\n`); return 1; }
    for (const f of files) { const r = stat(ctx, f); if (r.node) r.node.group = g; }
  },
  file(ctx) {
    for (const f of ctx.args) {
      const r = stat(ctx, f, { follow: false });
      if (!r.node) { ctx.out(`${f}: cannot open \`${f}' (No such file or directory)\n`); continue; }
      const n = r.node;
      let d;
      if (n.t === 'd') d = 'directory';
      else if (n.t === 'l') d = `symbolic link to ${n.target}`;
      else if (n.bin) d = 'ELF 64-bit LSB pie executable, x86-64, dynamically linked, stripped';
      else if (n.arch?.kind === 'tar') d = n.arch.gz ? 'gzip compressed data, from Unix' : 'POSIX tar archive (GNU)';
      else if (n.arch?.kind === 'gz') d = `gzip compressed data, was "${n.arch.name}", from Unix`;
      else if (!n.c) d = 'empty';
      else if (/^#!.*(bash|sh)/.test(n.c)) d = 'Bourne-Again shell script, ASCII text executable';
      else if (/^-----BEGIN OPENSSH PRIVATE KEY-----/.test(n.c)) d = 'OpenSSH private key';
      else if (/^ssh-ed25519 /.test(n.c)) d = 'OpenSSH ED25519 public key';
      else if (/^\s*[{[]/.test(n.c)) d = 'JSON text data';
      else if (/^[A-Za-z0-9+/=\n]+$/.test(n.c) && n.c.length > 16 && /=\s*$/.test(n.c)) d = 'ASCII text (looks like base64)';
      else if (/,/.test(n.c.split('\n')[0] || '') && n.c.split('\n').length > 2) d = 'CSV text';
      else d = 'ASCII text';
      ctx.out(`${f}: ${d}\n`);
    }
  },
  stat(ctx) {
    for (const f of ctx.args) {
      const r = stat(ctx, f, { follow: false });
      if (!r.node) { ctx.err(`stat: cannot statx '${f}': No such file or directory\n`); return 1; }
      const n = r.node;
      const u = USERS[n.owner];
      ctx.out(`  File: ${f}${n.t === 'l' ? ` -> ${n.target}` : ''}\n  Size: ${sizeOf(n)}\tBlocks: ${Math.ceil(sizeOf(n) / 512)}\t${n.t === 'd' ? 'directory' : n.t === 'l' ? 'symbolic link' : sizeOf(n) ? 'regular file' : 'regular empty file'}\nAccess: (${(n.t === 'l' ? 0o777 : n.mode).toString(8).padStart(4, '0')}/${modeString(n)})  Uid: (${String(u?.uid ?? 0).padStart(5)}/${n.owner.padStart(8)})   Gid: (${n.group.padStart(8)})\nModify: ${new Date(n.mtime).toISOString().replace('T', ' ').replace('Z', '')} +0000\n`);
    }
  },
  du(ctx) {
    const { o, rest } = opts(ctx.args, { flags: 'shacb', values: 'd', long: { '--summarize': 's', '--human-readable': 'h', '--max-depth': 'd' } });
    const targets = rest.length ? rest : ['.'];
    let total = 0;
    const fmt = (b) => (o.h ? human(b) : String(Math.ceil(b / 1024)));
    for (const t of targets) {
      const r = stat(ctx, t);
      if (!r.node) { ctx.err(`du: cannot access '${t}': ${r.error}\n`); continue; }
      const sizes = new Map();
      const rows = [];
      const rec = (node, label, depth) => {
        if (node.t !== 'd') { const s = Math.max(sizeOf(node), node.t === 'f' && sizeOf(node) ? 4096 : 0); if (o.a && depth > 0 && (o.d === undefined || depth <= Number(o.d))) rows.push([s, label]); return s; }
        if (!can(node, ctx.sh.user, 'r')) { ctx.err(`du: cannot read directory '${label}': Permission denied\n`); return 4096; }
        let s = 4096;
        for (const k of Object.keys(node.ch).sort()) s += rec(node.ch[k], `${label === '/' ? '' : label}/${k}`, depth + 1);
        sizes.set(label, s);
        if (!o.s && (o.d === undefined || depth <= Number(o.d))) rows.push([s, label]);
        return s;
      };
      const s = rec(r.node, t, 0);
      if (o.s) rows.push([s, t]);
      total += s;
      rows.forEach(([b, l]) => ctx.out(`${fmt(b)}\t${l}\n`));
    }
    if (o.c) ctx.out(`${fmt(total)}\ttotal\n`);
  },
  basename(ctx) { const [p, suf] = ctx.args; if (!p) { ctx.err('basename: missing operand\n'); return 1; } let b = basename(p); if (suf && b.endsWith(suf) && b !== suf) b = b.slice(0, -suf.length); ctx.out(`${b}\n`); },
  dirname(ctx) { if (!ctx.args[0]) { ctx.err('dirname: missing operand\n'); return 1; } const p = ctx.args[0]; ctx.out(`${p.includes('/') ? dirname(p.startsWith('/') ? p : `/${p}`).replace(/^\//, p.startsWith('/') ? '/' : '') || '.' : '.'}\n`); },
};

function unescape(s) {
  return s.replace(/\\(n|t|\\|e|033|a|r|0|c)/g, (_, c) => ({ n: '\n', t: '\t', '\\': '\\', e: '\x1b', '033': '\x1b', a: '', r: '\r', 0: '', c: '' }[c]));
}

// chmod modes: 755, u+x, go-w, a=r, +x, u=rwx,g=rx,o=
export function parseMode(spec, cur, isDir) {
  if (/^[0-7]{1,4}$/.test(spec)) return parseInt(spec, 8);
  let mode = cur;
  for (const clause of spec.split(',')) {
    const m = /^([ugoa]*)([-+=])([rwxX]*)$/.exec(clause);
    if (!m) return null;
    const who = m[1] || 'a';
    let bits = 0;
    for (const p of m[3]) bits |= p === 'r' ? 4 : p === 'w' ? 2 : p === 'x' || (p === 'X' && (isDir || cur & 0o111)) ? 1 : 0;
    const shifts = [];
    if (who.includes('u') || who.includes('a')) shifts.push(6);
    if (who.includes('g') || who.includes('a')) shifts.push(3);
    if (who.includes('o') || who.includes('a')) shifts.push(0);
    for (const s of shifts) {
      if (m[2] === '+') mode |= bits << s;
      else if (m[2] === '-') mode &= ~(bits << s);
      else mode = (mode & ~(7 << s)) | (bits << s);
    }
  }
  return mode;
}

function cloneNode(n, user, keepOwner) {
  const c = structuredClone(n);
  if (!keepOwner) {
    const walk = (x) => { x.owner = user.name; x.group = user.groups[0]; if (x.t === 'd') Object.values(x.ch).forEach(walk); };
    walk(c);
  }
  return c;
}

function copyMove(ctx, rest, { rec, verbose, move, name }) {
  const sh = ctx.sh;
  const dest = rest[rest.length - 1];
  const srcs = rest.slice(0, -1);
  const d = stat(ctx, dest);
  const destIsDir = d.node && d.node.t === 'd';
  if (srcs.length > 1 && !destIsDir) { ctx.err(`${name}: target '${dest}' is not a directory\n`); return 1; }
  let code = 0;
  for (const s of srcs) {
    const r = stat(ctx, s, { follow: !move });
    if (!r.node) { ctx.err(`${name}: cannot stat '${s}': ${r.error}\n`); code = 1; continue; }
    if (r.node.t === 'd' && !rec) { ctx.err(`cp: -r not specified; omitting directory '${s}'\n`); code = 1; continue; }
    if (!move && !can(r.node, sh.user, 'r')) { ctx.err(`cp: cannot open '${s}' for reading: Permission denied\n`); code = 1; continue; }
    const targetPath = destIsDir ? `${d.abs}/${basename(r.abs)}` : normalize(dest, sh.cwd);
    if (targetPath === r.abs) { ctx.err(`${name}: '${s}' and '${dest}' are the same file\n`); code = 1; continue; }
    if (r.node.t === 'd' && (targetPath + '/').startsWith(`${r.abs}/`)) { ctx.err(`${name}: cannot ${move ? 'move' : 'copy'} a directory, '${s}', into itself, '${dest}'\n`); code = 1; continue; }
    let parentInfo;
    try { parentInfo = sh.vfs.parentOf(targetPath, '/', sh.user); } catch (e) { ctx.err(`${name}: cannot create '${dest}': ${e.message}\n`); code = 1; continue; }
    const { dir, name: n } = parentInfo;
    if (!can(dir, sh.user, 'w')) { ctx.err(`${name}: cannot ${move ? 'move' : 'create regular file'} '${dest}': Permission denied\n`); code = 1; continue; }
    const existing = dir.ch[n];
    if (existing && existing.t === 'd' && r.node.t !== 'd') { ctx.err(`${name}: cannot overwrite directory '${targetPath}' with non-directory\n`); code = 1; continue; }
    if (move) {
      const sp = sh.vfs.get(dirname(r.abs));
      if (!can(sp, sh.user, 'w')) { ctx.err(`mv: cannot move '${s}' to '${dest}': Permission denied\n`); code = 1; continue; }
      if (r.node.protect && sh.user.uid !== 0) { ctx.err(`mv: cannot move '${s}': Operation not permitted\n`); code = 1; continue; }
      delete sp.ch[basename(r.abs)];
      dir.ch[n] = r.node;
      r.node.mtime = r.node.mtime || sh.vfs.tick();
      if (sh.cwd === r.abs || sh.cwd.startsWith(`${r.abs}/`)) sh.notes.push('moved-cwd');
    } else {
      if (existing && existing.t === 'f' && !can(existing, sh.user, 'w')) { ctx.err(`cp: cannot create regular file '${dest}': Permission denied\n`); code = 1; continue; }
      const c = cloneNode(r.node, sh.user, sh.user.uid === 0 && false);
      c.mtime = sh.vfs.tick();
      dir.ch[n] = c;
    }
    dir.mtime = sh.vfs.tick();
    if (verbose) ctx.out(move ? `renamed '${s}' -> '${targetPath}'\n` : `'${s}' -> '${targetPath}'\n`);
  }
  return code;
}

// test / [ expressions
function testExpr(ctx, a) {
  const sh = ctx.sh;
  const file = (op, p) => {
    const r = stat(ctx, p);
    const n = r.node;
    switch (op) {
      case '-e': return !!n;
      case '-f': return !!n && n.t === 'f';
      case '-d': return !!n && n.t === 'd';
      case '-s': return !!n && sizeOf(n) > 0;
      case '-r': return !!n && can(n, sh.user, 'r');
      case '-w': return !!n && can(n, sh.user, 'w');
      case '-x': return !!n && can(n, sh.user, 'x');
      case '-L': case '-h': return stat(ctx, p, { follow: false }).node?.t === 'l';
      default: return null;
    }
  };
  let i = 0;
  const prim = () => {
    if (a[i] === '!') { i += 1; return !prim(); }
    if (a[i] === '(') { i += 1; const v = or(); i += 1; return v; }
    if (i + 2 < a.length + 1 && a[i + 1] && ['=', '==', '!=', '-eq', '-ne', '-lt', '-le', '-gt', '-ge', '<', '>', '=~'].includes(a[i + 1]) && a[i + 2] !== undefined) {
      const l = a[i]; const op = a[i + 1]; const r = a[i + 2];
      i += 3;
      if (op === '=' || op === '==') return l === r;
      if (op === '!=') return l !== r;
      if (op === '<') return l < r;
      if (op === '>') return l > r;
      if (op === '=~') { try { return new RegExp(r).test(l); } catch { return false; } }
      const ln = Number(l); const rn = Number(r);
      if (!/^-?\d+$/.test(l.trim()) || !/^-?\d+$/.test(r.trim())) throw new UsageError(`${!/^-?\d+$/.test(l.trim()) ? l : r}: integer expression expected`);
      return { '-eq': ln === rn, '-ne': ln !== rn, '-lt': ln < rn, '-le': ln <= rn, '-gt': ln > rn, '-ge': ln >= rn }[op];
    }
    if (/^-[efdsrwxLh]$/.test(a[i]) && a[i + 1] !== undefined) { const op = a[i]; const p = a[i + 1]; i += 2; return file(op, p); }
    if (a[i] === '-z') { i += 2; return !(a[i - 1] || '').length; }
    if (a[i] === '-n') { i += 2; return !!(a[i - 1] || '').length; }
    const v = a[i]; i += 1;
    return !!(v && v.length);
  };
  const and = () => { let v = prim(); while (a[i] === '-a') { i += 1; const r = prim(); v = v && r; } return v; };
  const or = () => { let v = and(); while (a[i] === '-o') { i += 1; const r = and(); v = v || r; } return v; };
  if (!a.length) return 1;
  try { return or() ? 0 : 1; } catch (e) { ctx.err(`bash: test: ${e.message}\n`); return 2; }
}

export { binaryText };
