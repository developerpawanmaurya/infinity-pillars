// System commands: processes, services, users, network, archives, editors,
// help, and the game's own `submit`.
import { normalize, can, sizeOf, basename, dirname, USERS } from './vfs.js';
import { C, paint, opts, inputs, lines, joinLines, fmtDate, human, stat, readText } from './util.js';
import { MANUAL } from '../data/manual.js';

const SIGNALS = { HUP: 1, INT: 2, QUIT: 3, KILL: 9, TERM: 15, STOP: 19, CONT: 18, USR1: 10 };

function procs(sh) { return sh.sys.procs || []; }

export const system = {
  ps(ctx) {
    const a = ctx.args.join(' ');
    const all = /a|e/.test(a.replace(/^-/, '')) || /-e|-A|aux/.test(a);
    const list = procs(ctx.sh).filter((p) => all || p.user === ctx.sh.user.name || p.tty);
    if (/u/.test(a) || /aux/.test(a)) {
      ctx.out('USER         PID %CPU %MEM    VSZ   RSS TTY      STAT START   TIME COMMAND\n');
      list.forEach((p) => ctx.out(`${p.user.padEnd(10)} ${String(p.pid).padStart(5)} ${p.cpu.toFixed(1).padStart(4)} ${p.mem.toFixed(1).padStart(4)} ${String(p.vsz || 10240).padStart(6)} ${String(p.rss || 2048).padStart(5)} ${(p.tty || '?').padEnd(8)} ${(p.stat || 'S').padEnd(4)} 06:12   ${p.time || '0:00'} ${p.cmd}\n`));
    } else if (/-ef|-f/.test(a)) {
      ctx.out('UID          PID    PPID  C STIME TTY          TIME CMD\n');
      list.forEach((p) => ctx.out(`${p.user.padEnd(8)} ${String(p.pid).padStart(7)} ${String(p.ppid || 1).padStart(7)}  0 06:12 ${(p.tty || '?').padEnd(8)} 00:00:0${Math.min(9, Math.floor(p.cpu / 10))} ${p.cmd}\n`));
    } else {
      ctx.out('    PID TTY          TIME CMD\n');
      list.filter((p) => all || p.user === ctx.sh.user.name).forEach((p) => ctx.out(`${String(p.pid).padStart(7)} ${(p.tty || '?').padEnd(8)} 00:00:00 ${p.cmd.split(' ')[0].split('/').pop()}\n`));
    }
  },
  top(ctx) {
    const list = [...procs(ctx.sh)].sort((x, y) => y.cpu - x.cpu);
    const cpu = list.reduce((s, p) => s + p.cpu, 0);
    const mem = ctx.sh.sys.mem || { total: 16384, used: 6100 };
    ctx.out(`top - ${fmtDate(ctx.vfs.clock).slice(11, 19)} up 211 days,  1 user,  load average: ${(cpu / 100).toFixed(2)}, ${(cpu / 110).toFixed(2)}, ${(cpu / 130).toFixed(2)}\nTasks: ${list.length} total\n%Cpu(s): ${Math.min(99.9, cpu / 4).toFixed(1)} us\nMiB Mem : ${mem.total.toFixed(1)} total, ${(mem.total - mem.used).toFixed(1)} free, ${mem.used.toFixed(1)} used\n\n    PID USER      %CPU %MEM COMMAND\n`);
    list.slice(0, 15).forEach((p) => ctx.out(`${String(p.pid).padStart(7)} ${p.user.padEnd(9)} ${p.cpu.toFixed(1).padStart(5)} ${p.mem.toFixed(1).padStart(4)} ${p.cmd.split(' ')[0].split('/').pop()}\n`));
    ctx.err(paint(ctx.tty, C.dim, '(VESTA: top normally refreshes forever until you press q. I printed one snapshot.)\n'));
  },
  kill(ctx) {
    let sig = 15;
    const args = [];
    for (const a of ctx.args) {
      if (a === '-l') { ctx.out(' 1) SIGHUP  2) SIGINT  3) SIGQUIT  9) SIGKILL 10) SIGUSR1 15) SIGTERM 18) SIGCONT 19) SIGSTOP\n'); return 0; }
      const m = /^-(?:s\s*)?(SIG)?([A-Z0-9]+)$/.exec(a);
      if (m) { sig = /^\d+$/.test(m[2]) ? Number(m[2]) : SIGNALS[m[2]] ?? 15; continue; }
      args.push(a);
    }
    if (!args.length) { ctx.err('kill: usage: kill [-s sigspec | -n signum | -sigspec] pid | jobspec ...\n'); return 2; }
    let code = 0;
    for (const a of args) {
      const pid = Number(a.replace(/^%/, ''));
      const r = signal(ctx, pid, sig);
      if (r) { ctx.err(`bash: kill: (${a}) - ${r}\n`); code = 1; }
    }
    return code;
  },
  pkill(ctx) {
    const { o, rest } = opts(ctx.args, { flags: 'f9', values: 'u', loose: true });
    let sig = o['9'] ? 9 : 15;
    const pats = rest.filter((a) => { const m = /^-(SIG)?([A-Z]+|\d+)$/.exec(a); if (m) { sig = /^\d+$/.test(m[2]) ? Number(m[2]) : SIGNALS[m[2]] ?? 15; return false; } return true; });
    const pat = pats[0];
    if (!pat) { ctx.err('pkill: no matching criteria specified\n'); return 2; }
    const re = new RegExp(pat);
    const hits = procs(ctx.sh).filter((p) => re.test(o.f ? p.cmd : p.cmd.split(' ')[0].split('/').pop()) && (!o.u || p.user === o.u));
    if (!hits.length) return 1;
    let code = 0;
    for (const p of hits) { const r = signal(ctx, p.pid, sig); if (r) { ctx.err(`pkill: killing pid ${p.pid} failed: ${r}\n`); code = 1; } }
    return code;
  },
  pgrep(ctx) {
    const { o, rest } = opts(ctx.args, { flags: 'fla' });
    const re = new RegExp(rest[0] || '.');
    const hits = procs(ctx.sh).filter((p) => re.test(o.f ? p.cmd : p.cmd.split(' ')[0].split('/').pop()));
    hits.forEach((p) => ctx.out(o.l || o.a ? `${p.pid} ${o.a ? p.cmd : p.cmd.split(' ')[0].split('/').pop()}\n` : `${p.pid}\n`));
    return hits.length ? 0 : 1;
  },
  systemctl(ctx) {
    const { rest } = opts(ctx.args, { flags: 'al', long: { '--failed': 'failed', '--all': 'a', '--no-pager': 'np', '--type': 'type' }, values: '', loose: true });
    const failedOnly = ctx.args.includes('--failed');
    const [verb = 'list-units', ...names] = rest.filter((x) => !x.startsWith('--'));
    const svcs = ctx.sh.sys.services || {};
    const unit = (n) => n.replace(/\.service$/, '');
    if (verb === 'list-units' || verb === 'list-unit-files') {
      ctx.out('  UNIT                      LOAD   ACTIVE   SUB      DESCRIPTION\n');
      Object.entries(svcs).filter(([, s]) => !failedOnly || s.active === 'failed').forEach(([n, s]) => {
        const dot = s.active === 'failed' ? paint(ctx.tty, C.bad, '●') : ' ';
        const active = s.active === 'failed' ? paint(ctx.tty, C.bad, 'failed'.padEnd(8)) : s.active.padEnd(8);
        ctx.out(`${dot} ${`${n}.service`.padEnd(25)} loaded ${active} ${(s.active === 'active' ? 'running' : s.active === 'failed' ? 'failed' : 'dead').padEnd(8)} ${s.desc}\n`);
      });
      return 0;
    }
    if (!names.length) { ctx.err(`Too few arguments.\n`); return 1; }
    let code = 0;
    for (const raw of names) {
      const n = unit(raw);
      const s = svcs[n];
      if (!s) { ctx.err(`${verb === 'status' ? 'Unit' : 'Failed to ' + verb + ' ' + raw + ': Unit'} ${n}.service could not be found.\n`); code = verb === 'status' ? 4 : 5; continue; }
      const needRoot = ['start', 'stop', 'restart', 'enable', 'disable', 'reload'].includes(verb);
      if (needRoot && ctx.sh.user.uid !== 0) {
        ctx.err(`Failed to ${verb} ${n}.service: Access denied\nSee system logs and 'systemctl status ${n}.service' for details.\n${paint(ctx.tty, C.vesta, 'VESTA: changing services needs root. Try sudo in front.')}\n`);
        code = 1; continue;
      }
      const log = (msg) => { s.logs.push(`${fmtDate(ctx.vfs.tick(), '%b %d %H:%M:%S')} ${ctx.sh.host} ${n}[${s.pid || 1}]: ${msg}`); };
      if (verb === 'status') {
        const color = s.active === 'active' ? C.ok : s.active === 'failed' ? C.bad : C.dim;
        ctx.out(`${paint(ctx.tty, color, '●')} ${n}.service - ${s.desc}\n     Loaded: loaded (/etc/systemd/system/${n}.service; ${s.enabled ? 'enabled' : 'disabled'}; preset: enabled)\n     Active: ${paint(ctx.tty, color, s.active === 'active' ? 'active (running)' : s.active === 'failed' ? 'failed (Result: exit-code)' : 'inactive (dead)')}\n${s.active === 'active' ? `   Main PID: ${s.pid}\n` : ''}\n${s.logs.slice(-4).join('\n')}${s.logs.length ? '\n' : ''}`);
        if (s.active !== 'active') code = 3;
        continue;
      }
      if (verb === 'is-active') { ctx.out(`${s.active}\n`); if (s.active !== 'active') code = 3; continue; }
      if (verb === 'is-enabled') { ctx.out(`${s.enabled ? 'enabled' : 'disabled'}\n`); if (!s.enabled) code = 1; continue; }
      if (verb === 'enable' || verb === 'disable') {
        s.enabled = verb === 'enable';
        ctx.out(s.enabled ? `Created symlink /etc/systemd/system/multi-user.target.wants/${n}.service → /etc/systemd/system/${n}.service.\n` : `Removed "/etc/systemd/system/multi-user.target.wants/${n}.service".\n`);
        continue;
      }
      if (verb === 'stop') { s.active = 'inactive'; log(`Stopped ${s.desc}.`); removeProc(ctx.sh, s.pid); continue; }
      if (verb === 'start' || verb === 'restart' || verb === 'reload') {
        const problem = s.check ? s.check(ctx.sh) : null;
        if (problem) {
          s.active = 'failed';
          log(problem);
          log(`${n}.service: Main process exited, code=exited, status=1/FAILURE`);
          log(`${n}.service: Failed with result 'exit-code'.`);
          ctx.err(`Job for ${n}.service failed because the control process exited with error code.\nSee "systemctl status ${n}.service" and "journalctl -u ${n}" for details.\n`);
          code = 1; continue;
        }
        s.active = 'active';
        s.pid = s.pid || 2000 + Math.floor(Math.random() * 900);
        log(`Started ${s.desc}.`);
        if (s.onStart) s.onStart(ctx.sh);
        if (!procs(ctx.sh).some((p) => p.pid === s.pid)) ctx.sh.sys.procs.push({ pid: s.pid, user: 'root', cpu: 0.3, mem: 0.4, cmd: `/usr/sbin/${n}d` });
        continue;
      }
      ctx.err(`Unknown command verb ${verb}.\n`); code = 1;
    }
    return code;
  },
  journalctl(ctx) {
    const { o } = opts(ctx.args, { flags: 'efrx', values: 'un', long: { '--unit': 'u', '--lines': 'n', '--no-pager': 'np' } });
    const svcs = ctx.sh.sys.services || {};
    let logs;
    if (o.u) {
      const s = svcs[o.u.replace(/\.service$/, '')];
      if (!s) { ctx.out('-- No entries --\n'); return 0; }
      logs = s.logs;
    } else logs = Object.values(svcs).flatMap((s) => s.logs);
    if (o.n) logs = logs.slice(-Number(o.n));
    if (o.r) logs = [...logs].reverse();
    ctx.out(joinLines(logs));
  },
  df(ctx) {
    const { o } = opts(ctx.args, { flags: 'hTi' });
    const disks = ctx.sh.sys.disks || [{ fs: '/dev/nvme0n1p2', size: 64e9, used: 21e9, mount: '/' }];
    const f = (b) => (o.h ? human(b) : String(Math.round(b / 1024)));
    ctx.out(`Filesystem      ${o.h ? ' Size  Used Avail' : '1K-blocks      Used Available'} Use% Mounted on\n`);
    disks.forEach((d) => ctx.out(`${d.fs.padEnd(15)} ${f(d.size).padStart(o.h ? 5 : 9)} ${f(d.used).padStart(o.h ? 5 : 9)} ${f(d.size - d.used).padStart(o.h ? 5 : 9)} ${`${Math.round((d.used / d.size) * 100)}%`.padStart(4)} ${d.mount}\n`));
  },
  free(ctx) {
    const { o } = opts(ctx.args, { flags: 'hmgb' });
    const m = ctx.sh.sys.mem || { total: 16384, used: 6100 };
    const f = (mb) => (o.h ? `${(mb / 1024).toFixed(1)}Gi` : String(Math.round(mb * 1024)));
    ctx.out(`               total        used        free      shared  buff/cache   available\nMem:    ${f(m.total).padStart(12)} ${f(m.used).padStart(11)} ${f(m.total - m.used).padStart(11)} ${f(64).padStart(11)} ${f(1200).padStart(11)} ${f(m.total - m.used + 900).padStart(11)}\nSwap:   ${f(4096).padStart(12)} ${f(m.swap || 0).padStart(11)} ${f(4096 - (m.swap || 0)).padStart(11)}\n`);
  },
  uptime(ctx) { ctx.out(` ${fmtDate(ctx.vfs.clock, '%H:%M:%S')} up 211 days,  3:07,  1 user,  load average: 0.42, 0.37, 0.31\n`); },
  date(ctx) {
    const f = ctx.args.find((a) => a.startsWith('+'));
    ctx.out(`${fmtDate(ctx.vfs.clock, f ? f.slice(1) : undefined)}\n`);
  },
  uname(ctx) {
    const a = ctx.args.join('');
    if (/a/.test(a)) ctx.out(`Linux ${ctx.sh.host} 9.4.2-halcyon #1 SMP PREEMPT_DYNAMIC 2386 x86_64 GNU/Linux\n`);
    else if (/r/.test(a)) ctx.out('9.4.2-halcyon\n');
    else if (/n/.test(a)) ctx.out(`${ctx.sh.host}\n`);
    else ctx.out('Linux\n');
  },
  sleep() { return 0; },
  env(ctx) {
    if (ctx.args.length && ctx.args[0].includes('=') === false) return ctx.sh.invoke(ctx.args, ctx.io);
    Object.keys(ctx.sh.vars).filter((k) => ctx.sh.exported.has(k)).sort().forEach((k) => ctx.out(`${k}=${ctx.sh.vars[k]}\n`));
  },
  printenv(ctx) {
    if (ctx.args.length) {
      let code = 0;
      for (const k of ctx.args) { if (ctx.sh.exported.has(k) && ctx.sh.vars[k] !== undefined) ctx.out(`${ctx.sh.vars[k]}\n`); else code = 1; }
      return code;
    }
    return system.env(ctx);
  },
  which(ctx) {
    let code = 0;
    for (const a of ctx.args.filter((x) => !x.startsWith('-'))) {
      const f = ctx.sh.findExecutable(a);
      if (f) ctx.out(`${f.path}\n`); else code = 1;
    }
    return code;
  },
  whatis(ctx) {
    for (const a of ctx.args) { const m = MANUAL[a]; ctx.out(m ? `${a.padEnd(14)} (1)  - ${m.summary}\n` : `${a}: nothing appropriate.\n`); }
  },
  man(ctx) {
    const name = ctx.args.filter((a) => !/^\d$/.test(a))[0];
    if (!name) { ctx.err('What manual page do you want?\nFor example, try \'man ls\'.\n'); return 1; }
    const m = MANUAL[name];
    if (!m) { ctx.err(`No manual entry for ${name}\n`); return 16; }
    const b = (s) => paint(ctx.tty, C.bold, s);
    let s = `${b('NAME')}\n       ${name} - ${m.summary}\n\n${b('SYNOPSIS')}\n       ${m.usage}\n\n${b('DESCRIPTION')}\n${m.desc.split('\n').map((l) => `       ${l}`).join('\n')}\n`;
    if (m.options?.length) s += `\n${b('OPTIONS')}\n${m.options.map(([f, d]) => `       ${paint(ctx.tty, C.bold, f)}\n              ${d}`).join('\n')}\n`;
    if (m.examples?.length) s += `\n${b('EXAMPLES')}\n${m.examples.map(([c, d]) => `       $ ${c}\n              ${d}`).join('\n')}\n`;
    ctx.out(s);
    ctx.sh.notes.push(`man:${name}`);
  },
  help(ctx) {
    const v = (s) => paint(ctx.tty, C.vesta, s);
    ctx.out(`${v('VESTA field help')} — the Halcyon's terminal speaks bash.\n\n  Type a command and press Enter. ${paint(ctx.tty, C.bold, 'Tab')} completes names, ${paint(ctx.tty, C.bold, '↑/↓')} walks your history,\n  ${paint(ctx.tty, C.bold, 'Ctrl+L')} clears the screen, ${paint(ctx.tty, C.bold, 'Ctrl+C')} cancels the line.\n\n  ${paint(ctx.tty, C.bold, 'man <command>')}   the manual for any command you have learned\n  ${paint(ctx.tty, C.bold, 'submit <answer>')} send an answer to VESTA when a mission asks for one\n  ${paint(ctx.tty, C.bold, 'status')}          ship systems report\n\n  Commands on this ship: ${Object.keys(MANUAL).sort().join(' ')}\n`);
  },
  less(ctx) { return system.cat ? system.cat(ctx) : 0; },
  nano(ctx) {
    const f = ctx.args.filter((a) => !a.startsWith('-'))[0];
    if (!f) { ctx.err('nano: give a file name, like: nano notes.txt\n'); return 1; }
    if (!ctx.tty || ctx.io.piped || !ctx.sh._result) { ctx.err('nano: standard output is not a terminal\n'); return 1; }
    const r = stat(ctx, f);
    if (r.node && r.node.t === 'd') { ctx.err(`nano: ${f} is a directory\n`); return 1; }
    if (r.node && !can(r.node, ctx.sh.user, 'r')) { ctx.err(`nano: ${f}: Permission denied\n`); return 1; }
    ctx.sh._result.interactive = { type: 'nano', path: r.abs, label: f, text: r.node ? r.node.c || '' : '', isNew: !r.node, readonly: r.node ? !can(r.node, ctx.sh.user, 'w') : false };
    return 0;
  },
  vi(ctx) { ctx.err(`${paint(ctx.tty, C.vesta, 'VESTA:')} vim was not packed for this voyage. (Nobody aboard could remember how to quit it.) Use ${paint(ctx.tty, C.bold, 'nano')} instead.\n`); return 127; },
  ping(ctx) {
    const { o, rest } = opts(ctx.args, { values: 'cWi', flags: 'q' });
    const host = (rest[0] || '').replace(/^.*@/, '');
    if (!host) { ctx.err('ping: usage error: Destination address required\n'); return 1; }
    const net = ctx.sh.world.net || {};
    const h = net[host];
    if (!h) { ctx.err(`ping: ${host}: Name or service not known\n`); return 2; }
    const n = Number(o.c || 4);
    ctx.out(`PING ${host} (${h.ip}) 56(84) bytes of data.\n`);
    if (!h.up) {
      ctx.out(`\n--- ${host} ping statistics ---\n${n} packets transmitted, 0 received, 100% packet loss, time ${n * 1000 - 1}ms\n`);
      return 1;
    }
    for (let i = 1; i <= n; i += 1) ctx.out(`64 bytes from ${host} (${h.ip}): icmp_seq=${i} ttl=64 time=${(h.ms || 1.2 + i * 0.07).toFixed(1)} ms\n`);
    ctx.out(`\n--- ${host} ping statistics ---\n${n} packets transmitted, ${n} received, 0% packet loss, time ${n * 1000 - 1}ms\n`);
  },
  ip(ctx) {
    const nics = ctx.sh.sys.nics || [{ name: 'eth0', ip: '10.7.0.12/24', up: true }];
    ctx.out('1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 state UNKNOWN\n    inet 127.0.0.1/8 scope host lo\n');
    nics.forEach((n, i) => ctx.out(`${i + 2}: ${n.name}: <BROADCAST,MULTICAST${n.up ? ',UP,LOWER_UP' : ''}> mtu 1500 state ${n.up ? 'UP' : 'DOWN'}\n    inet ${n.ip} scope global ${n.name}\n`));
  },
  ssh(ctx) {
    const { o, rest } = opts(ctx.args, { values: 'ipl', flags: 'vqT' });
    const target = rest[0];
    if (!target) { ctx.err('usage: ssh [-i identity_file] [-p port] [user@]hostname [command]\n'); return 255; }
    const [u, h] = target.includes('@') ? target.split('@') : [o.l || ctx.sh.user.name, target];
    const host = ctx.sh.world.hosts[h];
    const net = ctx.sh.world.net?.[h];
    if (!host || !net) { ctx.err(`ssh: Could not resolve hostname ${h}: Name or service not known\n`); return 255; }
    if (!net.up) { ctx.err(`ssh: connect to host ${h} port 22: No route to host\n`); return 255; }
    const auth = sshAuth(ctx, host, u, o.i);
    if (auth) { ctx.err(auth); return 255; }
    const cmd = rest.slice(1);
    if (cmd.length) {
      ctx.sh.enterSession({ host: h, user: u });
      let code;
      try {
        code = ctx.sh.capture ? runRemote(ctx, cmd.join(' ')) : 0;
      } finally { const prev = ctx.sh.stack.pop(); Object.assign(ctx.sh, prev); }
      return code;
    }
    if (!ctx.tty && !ctx.sh._result) { ctx.err('Pseudo-terminal will not be allocated because stdin is not a terminal.\n'); return 1; }
    ctx.sh.enterSession({ host: h, user: u });
    ctx.out(`${host.motd || `Welcome to ${h}.`}\n`);
    ctx.sh.notes.push(`ssh:${u}@${h}`);
    return 0;
  },
  scp(ctx) {
    const { o, rest } = opts(ctx.args, { values: 'iP', flags: 'rqv' });
    if (rest.length < 2) { ctx.err('usage: scp [-r] [-i identity_file] source ... target\n'); return 1; }
    const parse = (s) => { const m = /^(?:([^@:/]+)@)?([^:/]+):(.*)$/.exec(s); return m ? { user: m[1] || ctx.sh.user.name, host: m[2], path: m[3] || '.' } : { host: null, path: s }; };
    const src = parse(rest[0]); const dst = parse(rest[1]);
    const remote = src.host ? src : dst;
    if (!remote.host) { ctx.err('scp: one side must be remote, like beacon:/tmp/file\n'); return 1; }
    const host = ctx.sh.world.hosts[remote.host];
    const net = ctx.sh.world.net?.[remote.host];
    if (!host || !net) { ctx.err(`ssh: Could not resolve hostname ${remote.host}: Name or service not known\nscp: Connection closed\n`); return 255; }
    if (!net.up) { ctx.err(`ssh: connect to host ${remote.host} port 22: No route to host\nscp: Connection closed\n`); return 255; }
    const auth = sshAuth(ctx, host, remote.user, o.i);
    if (auth) { ctx.err(`${auth}scp: Connection closed\n`); return 255; }
    const ru = USERS[remote.user];
    const fromVfs = src.host ? host.vfs : ctx.vfs;
    const toVfs = dst.host ? host.vfs : ctx.vfs;
    const fromCwd = src.host ? ru.home : ctx.sh.cwd;
    const toCwd = dst.host ? ru.home : ctx.sh.cwd;
    const node = fromVfs.get(src.path, fromCwd);
    if (!node) { ctx.err(`scp: ${src.path}: No such file or directory\n`); return 1; }
    if (node.t === 'd' && !o.r) { ctx.err(`scp: ${src.path}: not a regular file\n`); return 1; }
    let destPath = normalize(dst.path, toCwd);
    const dnode = toVfs.get(destPath);
    if (dnode && dnode.t === 'd') destPath = `${destPath}/${basename(src.path)}`;
    const parent = toVfs.get(dirname(destPath));
    if (!parent) { ctx.err(`scp: ${dst.path}: No such file or directory\n`); return 1; }
    const owner = dst.host ? ru : ctx.sh.user;
    if (!can(parent, owner, 'w')) { ctx.err(`scp: ${dst.path}: Permission denied\n`); return 1; }
    const copy = structuredClone(node);
    const setOwner = (x) => { x.owner = owner.name; x.group = owner.groups[0]; if (x.t === 'd') Object.values(x.ch).forEach(setOwner); };
    setOwner(copy);
    copy.mtime = toVfs.tick();
    parent.ch[basename(destPath)] = copy;
    if (ctx.tty) ctx.out(`${basename(src.path).padEnd(40)} 100% ${String(sizeOf(node)).padStart(6)}   ${(sizeOf(node) / 1024).toFixed(1)}KB/s   00:00\n`);
  },
  tar(ctx) {
    let args = [...ctx.args];
    if (args[0] && !args[0].startsWith('-') && /^[cxtvzfC]+$/.test(args[0])) args[0] = `-${args[0]}`;
    const { o, rest } = opts(args, { flags: 'cxtvzjp', values: 'fC', long: { '--create': 'c', '--extract': 'x', '--list': 't', '--verbose': 'v', '--gzip': 'z', '--file': 'f', '--directory': 'C' } });
    if (!o.f) { ctx.err('tar: Refusing to read/write archive contents from/to a terminal. Use -f ARCHIVE.\n'); return 2; }
    if (o.c) {
      if (!rest.length) { ctx.err('tar: Cowardly refusing to create an empty archive\n'); return 2; }
      const entries = [];
      for (const p of rest) {
        const r = stat(ctx, p);
        if (!r.node) { ctx.err(`tar: ${p}: Cannot stat: No such file or directory\n`); return 2; }
        const rel = p.replace(/^\/+/, '');
        const add = (node, path) => {
          entries.push({ path, t: node.t, c: node.c, mode: node.mode, target: node.target, size: node.size });
          if (o.v) ctx.out(`${path}${node.t === 'd' ? '/' : ''}\n`);
          if (node.t === 'd') for (const k of Object.keys(node.ch).sort()) add(node.ch[k], `${path}/${k}`);
        };
        add(r.node, rel.replace(/\/$/, ''));
      }
      const n = ctx.sh.writeFile(o.f, '');
      n.arch = { kind: 'tar', gz: !!o.z, entries };
      n.size = Math.max(10240, entries.reduce((s, e) => s + 512 + (e.size || (e.c || '').length), 0));
      if (o.z) n.size = Math.round(n.size / 3);
      return 0;
    }
    const r = stat(ctx, o.f);
    if (!r.node) { ctx.err(`tar: ${o.f}: Cannot open: No such file or directory\n`); return 2; }
    if (!r.node.arch || r.node.arch.kind !== 'tar') { ctx.err('tar: This does not look like a tar archive\n'); return 2; }
    if (o.t) {
      r.node.arch.entries.forEach((e) => ctx.out(o.v ? `${e.t === 'd' ? 'd' : '-'}rw-r--r-- ${ctx.sh.user.name}/${ctx.sh.user.groups[0]} ${String(e.size || (e.c || '').length).padStart(6)} 2387-03-14 06:12 ${e.path}${e.t === 'd' ? '/' : ''}\n` : `${e.path}${e.t === 'd' ? '/' : ''}\n`));
      return 0;
    }
    if (o.x) {
      const base = o.C ? normalize(o.C, ctx.sh.cwd) : ctx.sh.cwd;
      if (o.C && !stat(ctx, base).node) { ctx.err(`tar: ${o.C}: Cannot open: No such file or directory\n`); return 2; }
      const want = rest.length ? rest : null;
      for (const e of r.node.arch.entries) {
        if (want && !want.some((w) => e.path === w || e.path.startsWith(`${w}/`))) continue;
        const dest = normalize(e.path, base);
        try {
          if (e.t === 'd') {
            const ex = ctx.vfs.get(dest);
            if (!ex) {
              const { dir, name } = ctx.vfs.parentOf(dest, '/', ctx.sh.user);
              if (!can(dir, ctx.sh.user, 'w')) throw new Error('Permission denied');
              dir.ch[name] = { t: 'd', mode: e.mode || 0o755, owner: ctx.sh.user.name, group: ctx.sh.user.groups[0], mtime: ctx.vfs.tick(), ch: {} };
            }
          } else if (e.t === 'l') {
            const { dir, name } = ctx.vfs.parentOf(dest, '/', ctx.sh.user);
            dir.ch[name] = { t: 'l', target: e.target, mode: 0o777, owner: ctx.sh.user.name, group: ctx.sh.user.groups[0], mtime: ctx.vfs.tick() };
          } else {
            const n = ctx.sh.writeFile(dest, e.c || '');
            n.mode = e.mode || 0o644;
            if (e.size) n.size = e.size;
          }
          if (o.v) ctx.out(`${e.path}${e.t === 'd' ? '/' : ''}\n`);
        } catch (err) { ctx.err(`tar: ${e.path}: Cannot open: ${err.message}\n`); return 2; }
      }
      return 0;
    }
    ctx.err('tar: You must specify one of the \'-Acdtrux\' options\n');
    return 2;
  },
  gzip(ctx) {
    const { o, rest } = opts(ctx.args, { flags: 'dkvc' });
    if (o.d) return system.gunzip({ ...ctx, args: rest });
    let code = 0;
    for (const f of rest) {
      const r = stat(ctx, f);
      if (!r.node || r.node.t !== 'f') { ctx.err(`gzip: ${f}: No such file or directory\n`); code = 1; continue; }
      if (f.endsWith('.gz')) { ctx.err(`gzip: ${f} already has .gz suffix -- unchanged\n`); continue; }
      const n = ctx.sh.writeFile(`${f}.gz`, '');
      n.arch = { kind: 'gz', name: basename(f), orig: structuredClone(r.node) };
      n.size = Math.max(30, Math.round(sizeOf(r.node) / 3));
      if (!o.k) { const p = ctx.vfs.get(dirname(r.abs)); delete p.ch[basename(r.abs)]; }
    }
    return code;
  },
  gunzip(ctx) {
    const { o, rest } = opts(ctx.args, { flags: 'kvc' });
    let code = 0;
    for (const f of rest) {
      const r = stat(ctx, f);
      if (!r.node) { ctx.err(`gzip: ${f}: No such file or directory\n`); code = 1; continue; }
      if (r.node.arch?.kind === 'tar' && r.node.arch.gz) { const n = ctx.sh.writeFile(f.replace(/\.(tgz|gz)$/, f.endsWith('.tgz') ? '.tar' : ''), ''); n.arch = { ...r.node.arch, gz: false }; n.size = r.node.size * 3; if (!o.k) delete ctx.vfs.get(dirname(r.abs)).ch[basename(r.abs)]; continue; }
      if (r.node.arch?.kind !== 'gz') { ctx.err(`gzip: ${f}: not in gzip format\n`); code = 1; continue; }
      if (o.c) { ctx.out(r.node.arch.orig.c || ''); continue; }
      const dest = f.replace(/\.gz$/, '');
      const { dir, name } = ctx.vfs.parentOf(dest, ctx.sh.cwd, ctx.sh.user);
      dir.ch[name] = { ...structuredClone(r.node.arch.orig), owner: ctx.sh.user.name, mtime: ctx.vfs.tick() };
      if (!o.k) delete ctx.vfs.get(dirname(r.abs)).ch[basename(r.abs)];
    }
    return code;
  },
  zcat(ctx) {
    for (const f of ctx.args) {
      const r = stat(ctx, f);
      if (!r.node?.arch || r.node.arch.kind !== 'gz') { ctx.err(`gzip: ${f}: not in gzip format\n`); return 1; }
      ctx.out(r.node.arch.orig.c || '');
    }
  },
  crontab(ctx) {
    const { o, rest } = opts(ctx.args, { flags: 'lre', values: 'u' });
    const tabs = ctx.sh.sys.crontabs || (ctx.sh.sys.crontabs = {});
    const u = o.u || ctx.sh.user.name;
    if (o.l) { if (!tabs[u]) { ctx.err(`no crontab for ${u}\n`); return 1; } ctx.out(tabs[u]); return 0; }
    if (o.r) { delete tabs[u]; return 0; }
    if (o.e) { ctx.err('crontab: the ship has no interactive crontab editor. Write the schedule into a file, then install it with: crontab FILE\n'); return 1; }
    const src = rest[0] === '-' || !rest.length ? ctx.stdin() : readText(ctx, rest[0]).text;
    if (src === undefined) { ctx.err(`crontab: ${rest[0]}: No such file or directory\n`); return 1; }
    for (const [i, l] of lines(src).entries()) {
      if (!l.trim() || l.trim().startsWith('#') || /^\w+=/.test(l.trim())) continue;
      const parts = l.trim().split(/\s+/);
      const ok = parts.length >= 6 && parts.slice(0, 5).every((p) => /^(\*|\d+)(-\d+)?(\/\d+)?(,(\*|\d+)(-\d+)?(\/\d+)?)*$/.test(p));
      if (!ok && !/^@(reboot|hourly|daily|weekly|monthly|yearly)\s+\S/.test(l.trim())) { ctx.err(`"-":${i + 1}: bad minute\nerrors in crontab file, can't install.\n`); return 1; }
    }
    tabs[u] = src.endsWith('\n') ? src : `${src}\n`;
    ctx.out(ctx.tty ? 'crontab: installing new crontab\n' : '');
  },
  status(ctx) {
    const st = ctx.sh.world.systems || {};
    const v = (s) => paint(ctx.tty, C.vesta, s);
    ctx.out(`${v('ISV HALCYON — SYSTEMS REPORT')}\n`);
    for (const [k, on] of Object.entries(st)) ctx.out(`  ${k.padEnd(16)} ${on ? paint(ctx.tty, C.ok, 'ONLINE ') : paint(ctx.tty, C.bad, 'OFFLINE')}\n`);
  },
  submit(ctx) {
    const ans = ctx.args.join(' ').trim();
    if (!ans) { ctx.err('submit: give VESTA your answer, like: submit 4471\n'); return 1; }
    const w = ctx.sh.world;
    w.submitted = [...(w.submitted || []), ans];
    const verdict = w.checkAnswer ? w.checkAnswer(ans) : null;
    if (verdict === true) ctx.out(`${paint(ctx.tty, C.ok, 'VESTA: ✔ accepted.')} "${ans}" is correct.\n`);
    else if (verdict === false) { ctx.out(`${paint(ctx.tty, C.bad, 'VESTA: ✘ rejected.')} "${ans}" is not it. Look again.\n`); return 1; } else ctx.out(`VESTA: logged "${ans}".\n`);
    return 0;
  },
  sudo(ctx) {
    const sh = ctx.sh;
    let args = ctx.args;
    let asUser = 'root';
    while (args.length && args[0].startsWith('-')) {
      if (args[0] === '-u') { asUser = args[1]; args = args.slice(2); continue; }
      if (args[0] === '-i' || args[0] === '-s') { args = ['__shell']; break; }
      if (args[0] === '-l') { ctx.out(`User ${sh.user.name} may run the following commands on ${sh.host}:\n    (ALL : ALL) ALL\n`); return 0; }
      args = args.slice(1);
    }
    if (!args.length) { ctx.err('usage: sudo [-u user] command\n'); return 1; }
    const sudoers = sh.vfs.read('/etc/sudoers') || '';
    const allowed = sh.user.uid === 0 || sudoers.split('\n').some((l) => { const t = l.trim(); if (!t || t.startsWith('#')) return false; const who = t.split(/\s+/)[0]; return who === sh.user.name || (who.startsWith('%') && sh.user.groups.includes(who.slice(1))); });
    if (!allowed) { ctx.err(`${sh.user.name} is not in the sudoers file.  This incident will be reported.\n`); return 1; }
    if (!USERS[asUser]) { ctx.err(`sudo: unknown user ${asUser}\n`); return 1; }
    if (!sh.sudoLectured && ctx.tty) {
      sh.sudoLectured = true;
      ctx.err(`${paint(ctx.tty, C.vesta, 'VESTA:')} sudo runs one command as root, the all-powerful admin. Root can break anything, so read twice, press Enter once.\n`);
    }
    if (args[0] === '__shell' || (args[0] === 'su' && !args[1]) || (args[0] === 'su' && args[1] === '-')) {
      sh.enterSession({ user: asUser, cwd: USERS[asUser].home });
      return 0;
    }
    const save = sh.user;
    sh.user = USERS[asUser];
    try { return sh.invoke(args, ctx.io); } finally { sh.user = save; }
  },
  su(ctx) {
    ctx.err('su: Authentication failure\n');
    ctx.err(`${paint(ctx.tty, C.vesta, 'VESTA:')} nobody remembers the root password. Use sudo for single commands, or "sudo -i" for a root shell.\n`);
    return 1;
  },
};

function sshAuth(ctx, host, user, keyPath) {
  const acc = host.accounts?.[user];
  if (!acc) return `${user}@${host.name}: Permission denied (publickey).\n`;
  if (acc.key) {
    const path = keyPath || (ctx.sh.vfs.get(`${ctx.sh.user.home}/.ssh/id_ed25519`) ? `${ctx.sh.user.home}/.ssh/id_ed25519` : null);
    if (!path) return `${user}@${host.name}: Permission denied (publickey).\n`;
    const r = stat(ctx, path);
    if (!r.node) return `Warning: Identity file ${path} not accessible: No such file or directory.\n${user}@${host.name}: Permission denied (publickey).\n`;
    if ((r.node.mode & 0o077) !== 0) {
      return `@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@\n@         WARNING: UNPROTECTED PRIVATE KEY FILE!          @\n@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@\nPermissions 0${(r.node.mode & 0o777).toString(8)} for '${path}' are too open.\nIt is required that your private key files are NOT accessible by others.\nThis private key will be ignored.\n${user}@${host.name}: Permission denied (publickey).\n`;
    }
    if (!can(r.node, ctx.sh.user, 'r')) return `Load key "${path}": Permission denied\n${user}@${host.name}: Permission denied (publickey).\n`;
    if (!(r.node.c || '').includes(acc.key)) return `${user}@${host.name}: Permission denied (publickey).\n`;
  }
  return null;
}

function runRemote(ctx, cmd) {
  let out = '';
  const r = ctx.sh.capture(cmd);
  out += r;
  ctx.out(out);
  return 0;
}

function signal(ctx, pid, sig) {
  const sh = ctx.sh;
  const list = procs(sh);
  const p = list.find((x) => x.pid === pid);
  if (!p) return 'No such process';
  if (sh.user.uid !== 0 && p.user !== sh.user.name) return 'Operation not permitted';
  if (sig === 18 || sig === 19 || sig === 10 || sig === 0) return null;
  if (p.protect) return 'Operation not permitted (VESTA: that keeps us alive)';
  if (p.ignoreTerm && sig !== 9) { p.termTries = (p.termTries || 0) + 1; sh.notes.push(`ignored:${pid}`); return null; }
  removeProc(sh, pid);
  if (p.onKill) p.onKill(sh, sig);
  sh.notes.push(`killed:${pid}`);
  return null;
}

function removeProc(sh, pid) {
  if (!sh.sys.procs) return;
  const i = sh.sys.procs.findIndex((x) => x.pid === pid);
  if (i >= 0) sh.sys.procs.splice(i, 1);
}

export { inputs };
