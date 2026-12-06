// The simulated Docker daemon and CLI. State lives on the world object; every
// command returns output lines and may change images, containers, networks
// and volumes. Containers really "run": a web container answers curl on its
// published port, a database refuses to start without its password, and
// names resolve only on user-defined networks, just like the real thing.
import { REGISTRY, registryLookup, normRef, splitRef, colorFor } from '../data/images.js';
import { buildImage, runtimeOf, applyDockerignore, contextSize, words, didYouMean } from './dockerfile.js';
import { line, err, ok, dim, warn, table, newId, parseFlags, parseMem } from './util.js';

// ── images ─────────────────────────────────────────────────────────
export function findImage(w, ref) {
  if (!ref) return null;
  const n = normRef(ref);
  if (w.images[n]) return w.images[n];
  return Object.values(w.images).find((i) => i.id.startsWith(ref)) || null;
}

function pullImage(w, ref, out, quiet = false) {
  const n = normRef(ref);
  if (w.images[n]) return w.images[n];
  const look = registryLookup(n);
  if (w.pushed[n]) {
    const src = w.pushed[n];
    w.images[n] = { ...src, ref: n, created: w.seq };
    if (!quiet) out.push(line(`${splitRef(n).tag}: Pulling from ${splitRef(n).repo}`), ok(`Status: Downloaded newer image for ${n}`));
    return w.images[n];
  }
  if (look.error === 'repo' || REGISTRY[look.repo]?.virtual) {
    out.push(err(`Error response from daemon: pull access denied for ${splitRef(n).repo}, repository does not exist or may require 'docker login'`));
    const dm = didYouMean(splitRef(n).repo, Object.keys(REGISTRY));
    if (dm && dm !== splitRef(n).repo) out.push(dim(`  (did you mean ${dm}?)`));
    return null;
  }
  if (look.error === 'tag') {
    out.push(err(`Error response from daemon: manifest for ${n} not found: manifest unknown`));
    const tags = Object.keys(REGISTRY[look.repo].tags);
    out.push(dim(`  (available tags: ${tags.join(', ')})`));
    return null;
  }
  const id = newId(w, n);
  w.images[n] = { ref: n, id, size: look.size, created: w.seq, app: look.app, color: look.color, os: look.os, pulled: true };
  if (!quiet) {
    out.push(line(`${look.tag}: Pulling from ${look.repo.includes('/') ? look.repo : `library/${look.repo}`}`));
    const layers = Math.max(1, Math.min(6, Math.round(Math.log2(look.size + 2))));
    for (let i = 0; i < layers; i += 1) out.push(dim(`${newId(w, `l${i}`).slice(0, 12)}: Pull complete`));
    out.push(line(`Digest: sha256:${id}${id}${id.slice(0, 16)}`), ok(`Status: Downloaded newer image for ${n}`));
  }
  w.stats.pulls += 1;
  return w.images[n];
}

const fmtSize = (mb) => (mb >= 1000 ? `${(mb / 1000).toFixed(2)}GB` : mb >= 1 ? `${Math.round(mb)}MB` : `${Math.round(mb * 1024)}kB`);
export { fmtSize };

// ── containers ─────────────────────────────────────────────────────
export function findContainer(w, key) {
  if (!key) return null;
  return w.containers.find((c) => c.name === key) || w.containers.find((c) => c.id.startsWith(key)) || null;
}

function behaviourFor(w, c) {
  const img = w.images[c.image];
  if (!img) return { kind: 'crash', logs: ['image missing'] };
  if (img.built) {
    const rt = runtimeOf(img.built, img.appSpec, c.cmd);
    return rt;
  }
  const app = img.app || { kind: 'none' };
  const argv = c.cmd || [];
  const cmd = argv.join(' ');
  if (argv.length) {
    const first = argv[0];
    const inner = first === 'sh' || first === '/bin/sh' || first === 'bash' ? (argv[1] === '-c' ? argv.slice(2).join(' ') : null) : cmd;
    if (inner === null) return c.interactive ? { kind: 'idle', logs: [] } : { kind: 'exit', logs: [] };
    if (/^sleep\s+(infinity|\d+)/.test(inner) || /tail -f/.test(inner) || /while true/.test(inner)) return { kind: 'idle', logs: [], cmdline: cmd };
    if (/^echo\b/.test(inner)) return { kind: 'exit', logs: [inner.replace(/^echo\s*/, '').replace(/^["']|["']$/g, '')], cmdline: cmd };
    if (app.whale && /^cowsay\b/.test(inner)) {
      const msg = inner.replace(/^cowsay\s*/, '').replace(/^["']|["']$/g, '') || 'moo';
      const bar = '_'.repeat(msg.length + 2);
      return { kind: 'exit', whale: true, logs: [` ${bar}`, `< ${msg} >`, ` ${'-'.repeat(msg.length + 2)}`, '    \\', '     \\', '      \\', '                    ##        .', '              ## ## ##       ==', '           ## ## ## ##      ===', '       /""""""""""""""""___/ ===', '  ~~~ {~~ ~~~~ ~~~ ~~~~ ~~ ~ /  ===- ~~~', '       \\______ o          __/', '        \\    \\        __/', '          \\____\\______/'], cmdline: cmd };
    }
    if (/^(cat \/etc\/os-release|uname)/.test(inner)) return { kind: 'exit', logs: [`PRETTY_NAME="${app.os || 'Linux'}"`], cmdline: cmd };
    if (/^(whoami|id)/.test(inner)) return { kind: 'exit', logs: ['root'], cmdline: cmd };
    if (/^(ls|pwd|date|hostname|env|ps)/.test(inner)) return { kind: 'exit', logs: [inner.startsWith('hostname') ? c.id.slice(0, 12) : inner.startsWith('pwd') ? '/' : inner.startsWith('date') ? 'Sat Dec  5 21:00:00 UTC 2026' : inner.startsWith('env') ? Object.entries(c.env).map(([k, v]) => `${k}=${v}`).join('\n') || 'PATH=/usr/local/bin:/usr/bin:/bin' : 'bin  dev  etc  home  lib  proc  root  tmp  usr  var'], cmdline: cmd };
    if (app.kind === 'web' && !/^(node|python|npm)/.test(inner)) {
      // Overriding a server's command with something unknown.
      return { kind: 'crash', logs: [`exec: "${first}": executable file not found in $PATH`], cmdline: cmd };
    }
    if (app.kind === 'shell' || app.kind === 'none') return { kind: 'crash', logs: [`exec: "${first}": executable file not found in $PATH`], cmdline: cmd };
  }
  if (app.kind === 'oneshot') return { kind: 'exit', logs: app.output };
  const htmlMount = c.mounts.find((m) => m.target === '/usr/share/nginx/html' || m.target === '/usr/local/apache2/htdocs');
  if (app.kind === 'web' && htmlMount) {
    const base = String(htmlMount.source).replace(/^\.\//, '').replace(/\/$/, '').split('/').pop();
    const e = (w.context || []).find((x) => x.path === base);
    const banner = e ? (e.content || `<h1>${base}</h1>`) : '<html><head><title>403 Forbidden</title></head></html>';
    return { kind: 'web', port: app.port, banner, logs: app.logs || [], mountedSite: !!e };
  }
  if (app.kind === 'shell') return c.interactive ? { kind: 'idle', logs: [] } : { kind: 'exit', logs: [] };
  if (app.kind === 'none') return { kind: 'crash', logs: ['docker: Error response from daemon: no command specified.'] };
  if (app.crash) return { kind: 'crash', logs: [app.crash] };
  const missing = (app.needsEnv || []).filter((k) => !c.env[k]);
  if (missing.length) return { kind: 'crash', logs: app.failLogs || [`FATAL: environment variable ${missing[0]} is required`], missingEnv: missing };
  return { kind: 'web', port: app.port, banner: app.banner, health: app.health, proto: app.proto, logs: app.logs || [] };
}

export function startContainer(w, c) {
  let b = behaviourFor(w, c);
  const img = w.images[c.image];
  const connects = img?.built ? img.appSpec?.connectsEnv : img?.app?.connectsEnv;
  const appMem = img?.built ? img.appSpec?.mem : img?.app?.mem;
  if (b.kind === 'web' && appMem && c.memory && c.memory < appMem) b = { kind: 'crash', logs: ['Killed', `  (OOMKilled: the app needs about ${appMem} MiB but the container is limited to ${Math.round(c.memory)} MiB)`], oom: true };
  if (b.kind === 'web' && connects) {
    const host = c.env[connects];
    const r = host ? resolveFrom(w, c, host) : { error: null };
    const t = r.target;
    if (!host) b = { kind: 'crash', logs: [`FATAL: environment variable ${connects} is required`] };
    else if (!t) b = { kind: 'crash', logs: [`Error: getaddrinfo ENOTFOUND ${host}`, r.error ? `  (${r.error})` : `  (no container called "${host}" on this container's networks)`] };
    else if (t.status !== 'running' || t.behaviour?.kind !== 'web') b = { kind: 'crash', logs: [`Error: connect ECONNREFUSED ${host}  (${host} is not up yet: start it first, or use depends_on)`] };
    else b = { ...b, logs: [...(b.logs || []), `connected to ${host}`] };
  }
  c.behaviour = b;
  c.startedAt = w.seq;
  c.starts = (c.starts || 0) + 1;
  c.logs.push(...(b.logs || []));
  if (b.kind === 'web' || b.kind === 'idle') {
    c.status = 'running';
    c.exitCode = null;
    c.health = null;
    const hc = c.healthcheck || (w.images[c.image]?.built?.config.healthcheck);
    if (hc && b.kind === 'web') c.health = healthOf(w, c, hc);
  } else {
    c.status = 'exited';
    c.exitCode = b.kind === 'exit' ? 0 : b.oom ? 137 : 1;
    c.oom = !!b.oom;
    if (b.oom) w.flags.oom = true;
    if (b.kind === 'crash' && ['always', 'unless-stopped', 'on-failure'].includes(c.restart)) {
      c.status = 'restarting';
    }
  }
  return b;
}

function healthOf(w, c, hc) {
  const img = w.images[c.image];
  const tools = img?.built ? img.built.facts.tools : ['sh', 'curl', 'wget'];
  const cmd = typeof hc === 'string' ? hc : hc.cmd || '';
  const tool = /curl/.test(cmd) ? 'curl' : /wget/.test(cmd) ? 'wget' : /pg_isready|redis-cli|mysqladmin/.test(cmd) ? 'db' : null;
  if (tool === 'db') {
    const proto = c.behaviour?.proto;
    const want = { pg_isready: 'postgres', 'redis-cli': 'redis', mysqladmin: 'mysql' };
    const k = Object.keys(want).find((x) => cmd.includes(x));
    if (proto === want[k]) return { status: 'healthy' };
    return { status: 'unhealthy', log: `${k}: not found` };
  }
  if (tool && !tools.includes(tool)) return { status: 'unhealthy', log: `/bin/sh: ${tool}: not found  (the image has no ${tool}: install it, or use a tool it has)` };
  const m = cmd.match(/https?:\/\/(?:localhost|127\.0\.0\.1)(?::(\d+))?(\/\S*)?/);
  if (!m) return { status: 'healthy' };
  const port = parseInt(m[1] || '80', 10);
  const path = (m[2] || '/').replace(/['"]$/, '');
  const b = c.behaviour;
  if (b.port !== port) return { status: 'unhealthy', log: `curl: (7) Failed to connect to localhost port ${port}: Connection refused` };
  if (b.health && path !== '/' && path !== b.health) return { status: 'unhealthy', log: `curl: (22) The requested URL returned error: 404 (the app serves its health check at ${b.health})` };
  return { status: 'healthy' };
}

function statusText(w, c) {
  if (c.status === 'running') return `Up ${Math.max(1, w.seq - c.startedAt)} minutes${c.health ? ` (${c.health.status})` : ''}`;
  if (c.status === 'created') return 'Created';
  if (c.status === 'restarting') return `Restarting (${c.exitCode ?? 1}) Less than a second ago`;
  return `Exited (${c.exitCode ?? 0}) ${Math.max(1, w.seq - (c.stoppedAt ?? c.startedAt))} minutes ago`;
}

const portsText = (c) => c.ports.map((p) => `0.0.0.0:${p.host}->${p.cont}/tcp`).join(', ') || (c.behaviour?.port && c.status === 'running' ? `${c.behaviour.port}/tcp` : '');

const ADJ = ['brave', 'salty', 'rusty', 'jolly', 'misty', 'stoic', 'sleepy', 'swift', 'gallant', 'nimble'];
const NOUN = ['kraken', 'gull', 'anchor', 'barnacle', 'bosun', 'pelican', 'tugboat', 'lighthouse', 'harpoon', 'mariner'];
function randomName(w) {
  for (let i = 0; i < 50; i += 1) {
    const n = `${ADJ[(w.seq * 7 + i) % ADJ.length]}_${NOUN[(w.seq * 3 + i * 5) % NOUN.length]}`;
    if (!findContainer(w, n)) return n;
  }
  return `ship_${w.seq}`;
}

const RUN_SPEC = {
  valueFlags: new Set(['publish', 'name', 'env', 'volume', 'network', 'restart', 'memory', 'cpus', 'workdir', 'entrypoint', 'env-file', 'mount', 'label', 'health-cmd', 'user', 'hostname', 'network-alias', 'expose', 'platform', 'pull']),
  aliases: { p: 'publish', e: 'env', v: 'volume', d: 'detach', i: 'interactive', t: 'tty', m: 'memory', w: 'workdir', net: 'network', l: 'label', u: 'user', h: 'hostname', P: 'publish-all' },
  multi: new Set(['publish', 'env', 'volume', 'label', 'mount']),
  stopAtFirstPositional: 1,
};

function parsePort(spec) {
  const s = String(spec).replace(/\/(tcp|udp)$/, '');
  const parts = s.split(':');
  if (parts.length === 1) return { cont: parseInt(parts[0], 10), host: null };
  if (parts.length === 2) return { host: parseInt(parts[0], 10), cont: parseInt(parts[1], 10) };
  return { ip: parts[0], host: parseInt(parts[1], 10), cont: parseInt(parts[2], 10) };
}

// docker run (also used by compose).
export function createContainer(w, opts, out) {
  const { imageRef, name, ports = [], env = {}, mounts = [], network, restart = 'no', cmd, interactive, memory, cpus, labels = {}, healthcheck, aliases = [], rm } = opts;
  const img = pullImage(w, imageRef, out, opts.quietPull);
  if (!img) return null;
  const cname = name || randomName(w);
  if (findContainer(w, cname)) {
    const other = findContainer(w, cname);
    out.push(err(`docker: Error response from daemon: Conflict. The container name "/${cname}" is already in use by container "${other.id}". You have to remove (or rename) that container to be able to reuse that name.`));
    return null;
  }
  for (const p of ports) {
    if (!p.host) continue;
    const clash = w.containers.find((c) => c.status === 'running' && c.ports.some((q) => q.host === p.host));
    if (clash) {
      out.push(err(`docker: Error response from daemon: driver failed programming external connectivity on endpoint ${cname}: Bind for 0.0.0.0:${p.host} failed: port is already allocated (by "${clash.name}")`));
      return null;
    }
  }
  if (network && !w.networks[network]) {
    out.push(err(`docker: Error response from daemon: network ${network} not found.`));
    return null;
  }
  for (const m of mounts) {
    if (m.type === 'volume' && !w.volumes[m.source]) w.volumes[m.source] = { name: m.source, data: {}, created: w.seq, auto: true };
  }
  const c = {
    id: newId(w, cname),
    name: cname,
    image: img.ref,
    imageId: img.id,
    status: 'created',
    exitCode: null,
    ports: ports.filter((p) => p.host),
    env: { ...(img.built?.config.env || {}), ...env },
    mounts,
    networks: [network || 'bridge'],
    aliases,
    restart,
    memory,
    cpus,
    cmd: cmd && cmd.length ? cmd : null,
    interactive: !!interactive,
    labels,
    healthcheck,
    logs: [],
    store: {},
    created: w.seq,
    rm: !!rm,
    color: img.color || colorFor(img.ref),
  };
  w.containers.push(c);
  return c;
}

function storeOf(w, c, dir) {
  const m = c.mounts.find((x) => x.target === dir);
  if (m && m.type === 'volume') return w.volumes[m.source].data;
  if (m && m.type === 'bind') { w.binds[m.source] = w.binds[m.source] || {}; return w.binds[m.source]; }
  c.store[dir] = c.store[dir] || {};
  return c.store[dir];
}

function parseMount(spec, w) {
  const parts = String(spec).split(':');
  if (parts.length < 2) return { type: 'volume', source: `anon_${newId(w).slice(0, 8)}`, target: parts[0], anon: true };
  const [src, target, mode] = parts;
  const bind = src.startsWith('/') || src.startsWith('.') || src.startsWith('~') || src.startsWith('$');
  return { type: bind ? 'bind' : 'volume', source: src, target, ro: mode === 'ro' };
}

function cmdRun(w, args, out) {
  const { flags, pos } = parseFlags(args, RUN_SPEC);
  if (!pos.length) { out.push(err('"docker run" requires at least 1 argument.'), dim('Usage:  docker run [OPTIONS] IMAGE [COMMAND] [ARG...]')); return; }
  const unknown = Object.keys(flags).filter((k) => !RUN_SPEC.valueFlags.has(k) && !['detach', 'interactive', 'tty', 'rm', 'publish-all', 'it', 'privileged', 'init', 'read-only'].includes(k));
  if (unknown.length) { out.push(err(`unknown flag: ${unknown[0].length === 1 ? '-' : '--'}${unknown[0]}`), dim("See 'docker run --help'.")); return; }
  const imageRef = pos[0];
  const cmd = pos.slice(1);
  const ports = (flags.publish || []).map(parsePort);
  if (ports.some((p) => Number.isNaN(p.cont) || (p.host !== null && Number.isNaN(p.host)))) { out.push(err(`docker: invalid publish spec "${flags.publish.join(' ')}": use -p HOST:CONTAINER, e.g. -p 8080:80`)); return; }
  const env = {};
  for (const e of flags.env || []) {
    const i = String(e).indexOf('=');
    if (i < 0) { out.push(warn(`(env ${e} has no "=": Docker would copy it from your shell, where it is not set)`)); continue; }
    env[e.slice(0, i)] = e.slice(i + 1);
  }
  const mounts = (flags.volume || []).map((v) => parseMount(v, w));
  for (const m of flags.mount || []) {
    const kv = Object.fromEntries(String(m).split(',').map((x) => x.split('=')));
    mounts.push({ type: kv.type === 'bind' ? 'bind' : 'volume', source: kv.source || kv.src, target: kv.target || kv.destination || kv.dst });
  }
  if (flags.memory !== undefined && Number.isNaN(parseMem(flags.memory))) { out.push(err(`invalid argument "${flags.memory}" for "-m, --memory" flag: use a size like 256m or 1g`)); return; }
  if (flags.restart && !/^(no|always|unless-stopped|on-failure(:\d+)?)$/.test(flags.restart)) { out.push(err(`docker: invalid restart policy ${flags.restart}: use no, always, unless-stopped or on-failure`)); return; }
  const detach = !!flags.detach;
  const interactive = !!(flags.interactive || flags.tty || flags.it);
  const c = createContainer(w, {
    imageRef, name: flags.name, ports, env, mounts, network: flags.network, restart: flags.restart || 'no', cmd, interactive, memory: flags.memory ? parseMem(flags.memory) : null, cpus: flags.cpus ? parseFloat(flags.cpus) : null, rm: flags.rm, aliases: flags['network-alias'] ? [flags['network-alias']] : [],
  }, out);
  if (!c) return;
  const b = startContainer(w, c);
  w.stats.runs += 1;
  if (detach) {
    out.push(line(c.id + c.id.slice(0, 20) + c.id.slice(0, 32)));
    if (b.kind === 'crash' || b.kind === 'exit') out.push(dim(`(the container ${b.kind === 'crash' ? 'crashed' : 'finished'} straight away: check "docker logs ${c.name}")`));
  } else if (interactive && b.kind === 'idle') {
    out.push(line(`root@${c.id.slice(0, 12)}:/# `), dim('(interactive shells are simulated: the session opened and closed. Use docker exec <name> <cmd> on a running container instead.)'));
    c.status = 'exited';
    c.exitCode = 0;
    c.stoppedAt = w.seq;
  } else {
    (b.logs || []).forEach((l) => out.push(line(l)));
    if (b.kind === 'web') {
      out.push(dim(`(attached to ${c.name}: in a real terminal this would hold your prompt until Ctrl+C. Add -d to run it in the background.)`));
      c.foreground = true;
    }
  }
  if (b.whale) w.flags.whale = true;
  if (c.rm && c.status === 'exited') w.containers = w.containers.filter((x) => x !== c);
}

function cmdPs(w, args, out) {
  const { flags } = parseFlags(args, { valueFlags: new Set(['filter', 'format']), aliases: { a: 'all', q: 'quiet', f: 'filter' } });
  const list = w.containers.filter((c) => flags.all || c.status === 'running' || c.status === 'restarting');
  if (flags.quiet) { list.forEach((c) => out.push(line(c.id.slice(0, 12)))); return; }
  out.push(...table(['CONTAINER ID', 'IMAGE', 'COMMAND', 'STATUS', 'PORTS', 'NAMES'], list.map((c) => [c.id.slice(0, 12), c.image.replace(/:latest$/, ''), `"${(c.behaviour?.cmdline || c.cmd?.join(' ') || 'docker-entrypoint…').slice(0, 18)}"`, statusText(w, c), portsText(c), c.name])));
  if (!flags.all && w.containers.some((c) => c.status !== 'running')) out.push(dim(`(${w.containers.filter((c) => c.status !== 'running').length} stopped container(s) hidden: docker ps -a shows them)`));
}

function cmdLogs(w, args, out) {
  const { flags, pos } = parseFlags(args, { valueFlags: new Set(['tail', 'since']), aliases: { f: 'follow', n: 'tail' } });
  const c = findContainer(w, pos[0]);
  if (!c) { out.push(err(`Error response from daemon: No such container: ${pos[0] || ''}`)); return; }
  let logs = c.logs;
  if (flags.tail) logs = logs.slice(-parseInt(flags.tail, 10));
  if (!logs.length) out.push(dim('(no output)'));
  logs.forEach((l) => out.push(line(l)));
  w.flags.logsRead = w.flags.logsRead || {};
  w.flags.logsRead[c.name] = true;
}

function stopOne(w, c, out, how = 'stop') {
  if (c.status !== 'running' && c.status !== 'restarting') return;
  const slow = how === 'stop' && c.behaviour?.shellForm;
  c.status = 'exited';
  c.exitCode = how === 'kill' || slow ? 137 : 0;
  c.stoppedAt = w.seq;
  c.manuallyStopped = true;
  c.foreground = false;
  w.stops.push({ name: c.name, slow, seq: w.seq });
  if (slow) out.push(warn(`(waited 10s: PID 1 is /bin/sh, which ignored SIGTERM, so Docker had to SIGKILL ${c.name}. Exec-form CMD ["..."] fixes this.)`));
  if (c.rm) w.containers = w.containers.filter((x) => x !== c);
}

function cmdStopStart(w, verb, args, out) {
  const { pos } = parseFlags(args, { valueFlags: new Set(['time', 'signal']), aliases: { t: 'time', s: 'signal' } });
  if (!pos.length) { out.push(err(`"docker ${verb}" requires at least 1 argument.`)); return; }
  for (const k of pos) {
    const c = findContainer(w, k);
    if (!c) { out.push(err(`Error response from daemon: No such container: ${k}`)); continue; }
    if (verb === 'stop' || verb === 'kill') stopOne(w, c, out, verb);
    else if (verb === 'start' || verb === 'restart') {
      if (verb === 'restart') stopOne(w, c, [], 'stop');
      if (c.status === 'running') { out.push(line(k)); continue; }
      c.manuallyStopped = false;
      // Re-check env and mounts (they can't change, but networks can).
      const b = startContainer(w, c);
      if (b.kind === 'crash') out.push(warn(`(${c.name} crashed again: docker logs ${c.name})`));
    }
    out.push(line(k));
  }
}

function cmdRm(w, args, out) {
  const { flags, pos } = parseFlags(args, { valueFlags: new Set(), aliases: { f: 'force', v: 'volumes' } });
  if (!pos.length) { out.push(err('"docker rm" requires at least 1 argument.')); return; }
  for (const k of pos) {
    const c = findContainer(w, k);
    if (!c) { out.push(err(`Error response from daemon: No such container: ${k}`)); continue; }
    if ((c.status === 'running' || c.status === 'restarting') && !flags.force) { out.push(err(`Error response from daemon: cannot remove container "/${c.name}": container is running: stop the container before removing or force remove`)); continue; }
    w.containers = w.containers.filter((x) => x !== c);
    if (flags.volumes) c.mounts.filter((m) => m.anon).forEach((m) => delete w.volumes[m.source]);
    w.stats.removed += 1;
    out.push(line(k));
  }
}

function cmdExec(w, args, out) {
  const { pos, flags } = parseFlags(args, { valueFlags: new Set(['env', 'user', 'workdir']), aliases: { i: 'interactive', t: 'tty', e: 'env', u: 'user', w: 'workdir' }, stopAtFirstPositional: 1 });
  const c = findContainer(w, pos[0]);
  if (!c) { out.push(err(`Error response from daemon: No such container: ${pos[0] || ''}`)); return; }
  if (c.status !== 'running') { out.push(err(`Error response from daemon: container ${c.id} is not running`)); return; }
  let argv = pos.slice(1);
  if (!argv.length) { out.push(err('"docker exec" requires at least 2 arguments: a container and a command')); return; }
  if ((argv[0] === 'sh' || argv[0] === 'bash' || argv[0] === '/bin/sh' || argv[0] === '/bin/bash') && argv[1] === '-c') argv = words(argv.slice(2).join(' '));
  if ((argv[0] === 'sh' || argv[0] === 'bash' || argv[0] === '/bin/sh' || argv[0] === '/bin/bash') && argv.length === 1) {
    out.push(line(`root@${c.id.slice(0, 12)}:/# `), dim('(interactive shells are simulated: pass the command directly, e.g. docker exec ' + c.name + ' ls /)'));
    w.flags.execd = true;
    return;
  }
  w.flags.execd = true;
  w.execs.push({ name: c.name, argv });
  execInside(w, c, argv, out, flags);
}

// Resolves a hostname from inside a container: other containers on a shared user-defined network.
export function resolveFrom(w, c, host) {
  if (host === 'localhost' || host === '127.0.0.1') return { target: c };
  const shared = c.networks.filter((n) => n !== 'bridge' && n !== 'host' && n !== 'none');
  for (const n of shared) {
    const t = w.containers.find((x) => x !== c && x.networks.includes(n) && (x.name === host || (x.aliases || []).includes(host)));
    if (t) return { target: t, network: n };
  }
  const onBridge = w.containers.find((x) => x.name === host && x !== c);
  if (onBridge) return { error: shared.length ? `${host} is not on a network shared with ${c.name}` : `the default bridge network has no DNS: put both containers on a user-defined network (docker network create) to reach "${host}" by name` };
  return { error: null };
}

function httpTo(t, port, path) {
  if (!t || t.status !== 'running') return { ok: false, msg: 'Connection refused' };
  const b = t.behaviour;
  if (b.kind !== 'web') return { ok: false, msg: 'Connection refused' };
  if (port && port !== b.port) return { ok: false, msg: `Connection refused (nothing listens on ${port}; this container listens on ${b.port})` };
  if (b.proto) return { ok: false, msg: `Received HTTP/0.9 when not allowed (port ${b.port} speaks ${b.proto}, not HTTP)`, reached: true };
  if (b.health && path === b.health) return { ok: true, body: '{"status":"ok"}' };
  return { ok: true, body: b.banner };
}

function execInside(w, c, argv, out) {
  const cmd = argv[0];
  const text = argv.join(' ');
  if (cmd === 'curl' || cmd === 'wget') {
    const url = argv.find((a) => /^https?:\/\//.test(a) || /^[\w.-]+(:\d+)?(\/|$)/.test(a) && a !== 'wget' && a !== 'curl' && !a.startsWith('-'));
    const tools = w.images[c.image]?.built ? w.images[c.image].built.facts.tools : ['curl', 'wget', 'sh'];
    if (!tools.includes(cmd) && !(cmd === 'wget' && w.images[c.image]?.app?.os?.startsWith('Alpine'))) {
      if (!(w.images[c.image]?.app?.kind === 'shell' && cmd === 'wget')) { out.push(err(`OCI runtime exec failed: exec: "${cmd}": executable file not found in $PATH`)); return; }
    }
    const m = String(url || '').match(/^(?:https?:\/\/)?([\w.-]+)(?::(\d+))?(\/\S*)?$/);
    if (!m) { out.push(err(`${cmd}: missing URL`)); return; }
    const [, host, portS, path = '/'] = m;
    const r = resolveFrom(w, c, host);
    if (!r.target) { out.push(err(`${cmd}: (6) Could not resolve host: ${host}`)); if (r.error) out.push(dim(`  (${r.error})`)); w.dns.push({ from: c.name, host, ok: false }); return; }
    const port = portS ? parseInt(portS, 10) : 80;
    const h = httpTo(r.target, port, path);
    w.dns.push({ from: c.name, host, ok: h.ok, target: r.target.name });
    if (!h.ok) { out.push(err(`${cmd}: (7) Failed to connect to ${host} port ${port}: ${h.msg}`)); return; }
    out.push(line(h.body));
    return;
  }
  if (cmd === 'ping') {
    const host = argv.filter((a) => !a.startsWith('-') && !/^\d+$/.test(a))[1];
    const r = resolveFrom(w, c, host);
    if (!r.target) { out.push(err(`ping: bad address '${host}'`)); if (r.error) out.push(dim(`  (${r.error})`)); w.dns.push({ from: c.name, host, ok: false }); return; }
    w.dns.push({ from: c.name, host, ok: true, target: r.target.name });
    const ip = `172.18.0.${2 + w.containers.indexOf(r.target)}`;
    out.push(line(`PING ${host} (${ip}): 56 data bytes`), line(`64 bytes from ${ip}: seq=0 ttl=64 time=0.081 ms`), line(`64 bytes from ${ip}: seq=1 ttl=64 time=0.094 ms`), line(`--- ${host} ping statistics ---`), line('2 packets transmitted, 2 packets received, 0% packet loss'));
    return;
  }
  if (cmd === 'psql') {
    if (c.behaviour?.proto !== 'postgres') { out.push(err('OCI runtime exec failed: exec: "psql": executable file not found in $PATH')); return; }
    const ci = argv.indexOf('-c');
    const sql = ci > 0 ? argv.slice(ci + 1).join(' ') : '';
    const store = storeOf(w, c, '/var/lib/postgresql/data');
    store.tables = store.tables || {};
    if (!sql) { out.push(dim('(pass SQL with -c, e.g. psql -U postgres -c "SELECT 1")')); return; }
    const create = sql.match(/create\s+table\s+(?:if\s+not\s+exists\s+)?(\w+)/i);
    const ins = sql.match(/insert\s+into\s+(\w+)/i);
    const sel = sql.match(/select\s+[\s\S]*?\s+from\s+(\w+)/i);
    if (create) { if (store.tables[create[1]] && !/if not exists/i.test(sql)) { out.push(err(`ERROR:  relation "${create[1]}" already exists`)); return; } store.tables[create[1]] = store.tables[create[1]] || { rows: 0 }; out.push(line('CREATE TABLE')); return; }
    if (ins) {
      if (!store.tables[ins[1]]) { out.push(err(`ERROR:  relation "${ins[1]}" does not exist`)); return; }
      const n = (sql.match(/\(/g) || []).length - 1 || 1;
      store.tables[ins[1]].rows += Math.max(1, n);
      w.writes.push({ table: ins[1], container: c.id });
      out.push(line(`INSERT 0 ${Math.max(1, n)}`));
      return;
    }
    if (sel) {
      const t = store.tables[sel[1]];
      if (!t) { out.push(err(`ERROR:  relation "${sel[1]}" does not exist`)); w.flags.lostData = true; return; }
      out.push(line(' count '), line('-------'), line(String(t.rows).padStart(6)), line(`(1 row)`));
      w.reads.push({ table: sel[1], rows: t.rows, container: c.name, id: c.id });
      return;
    }
    out.push(line('?column?'), line('----------'), line('        1'), line('(1 row)'));
    return;
  }
  if (cmd === 'redis-cli') {
    if (c.behaviour?.proto !== 'redis') { out.push(err('OCI runtime exec failed: exec: "redis-cli": executable file not found in $PATH')); return; }
    const a = argv.slice(1).filter((x) => !x.startsWith('-'));
    const store = storeOf(w, c, '/data');
    store.kv = store.kv || {};
    const op = (a[0] || 'PING').toUpperCase();
    if (op === 'PING') out.push(line('PONG'));
    else if (op === 'SET') { store.kv[a[1]] = a.slice(2).join(' '); out.push(line('OK')); }
    else if (op === 'GET') { const v = store.kv[a[1]]; out.push(line(v === undefined ? '(nil)' : `"${v}"`)); w.reads.push({ key: a[1], value: v, container: c.name }); }
    else if (op === 'INCR') { store.kv[a[1]] = String((parseInt(store.kv[a[1]] || '0', 10)) + 1); out.push(line(`(integer) ${store.kv[a[1]]}`)); }
    else out.push(line('OK'));
    return;
  }
  if (cmd === 'ls') {
    const img = w.images[c.image];
    if (img?.built) {
      const dir = argv[1] || img.built.config.workdir;
      const items = Object.keys(img.built.fs).filter((p) => p.startsWith(dir === '/' ? '/' : `${dir}/`)).map((p) => p.slice(dir === '/' ? 1 : dir.length + 1).split('/')[0]);
      out.push(line([...new Set(items)].join('  ') || ''));
      return;
    }
    out.push(line('bin  dev  etc  home  lib  media  mnt  opt  proc  root  run  sbin  srv  sys  tmp  usr  var'));
    return;
  }
  if (cmd === 'env' || cmd === 'printenv') { Object.entries(c.env).forEach(([k, v]) => out.push(line(`${k}=${v}`))); out.push(line(`HOSTNAME=${c.id.slice(0, 12)}`)); return; }
  if (cmd === 'whoami') { out.push(line(w.images[c.image]?.built?.config.user || 'root')); return; }
  if (cmd === 'hostname') { out.push(line(c.id.slice(0, 12))); return; }
  if (cmd === 'cat' && argv[1] === '/etc/os-release') { out.push(line(`PRETTY_NAME="${w.images[c.image]?.os || 'Debian GNU/Linux 12 (bookworm)'}"`)); return; }
  if (cmd === 'echo') { out.push(line(argv.slice(1).join(' '))); return; }
  if (cmd === 'nginx' && argv[1] === '-v') { out.push(line('nginx version: nginx/1.27.3')); return; }
  if (cmd === 'node' && (argv[1] === '-v' || argv[1] === '--version')) { out.push(line('v20.18.0')); return; }
  if (cmd === 'touch' || cmd === 'mkdir') { out.push(line('')); return; }
  out.push(dim(`(ran "${text}" inside ${c.name})`));
}

// curl from the host machine (your laptop on the dock).
export function hostCurl(w, url, out) {
  const m = String(url || '').match(/^(?:https?:\/\/)?([\w.-]+)(?::(\d+))?(\/\S*)?$/);
  if (!m) { out.push(err('curl: (3) URL rejected: Malformed input to a URL function')); return; }
  const [, host, portS, path = '/'] = m;
  const port = portS ? parseInt(portS, 10) : 80;
  const local = host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0';
  if (w.kube && (!local || (w.kube.forwards.some((f) => f.local === port) && !w.containers.some((x) => x.status === 'running' && x.ports.some((p) => p.host === port))))) return 'kube';
  if (!local) { out.push(err(`curl: (6) Could not resolve host: ${host}`)); return; }
  const c = w.containers.find((x) => x.status === 'running' && x.ports.some((p) => p.host === port));
  if (!c) {
    out.push(err(`curl: (7) Failed to connect to localhost port ${port}: Connection refused`));
    const unpublished = w.containers.find((x) => x.status === 'running' && x.behaviour?.port === port && !x.ports.length);
    if (unpublished) out.push(dim(`  (${unpublished.name} listens on ${port} inside its container, but no port is published to your machine: -p ${port}:${port})`));
    w.curls.push({ url, port, path, ok: false });
    return;
  }
  const map = c.ports.find((p) => p.host === port);
  const h = httpTo(c, map.cont, path);
  if (!h.ok) {
    out.push(err(`curl: (56) Recv failure: Connection reset by peer`));
    out.push(dim(`  (port ${port} forwards to ${map.cont} inside ${c.name}, but the app listens on ${c.behaviour.port})`));
    w.curls.push({ url, port, path, ok: false, container: c.name });
    return;
  }
  out.push(line(h.body));
  w.curls.push({ url, port, path, ok: true, container: c.name, body: h.body });
}

function cmdImages(w, args, out) {
  const { flags } = parseFlags(args, { valueFlags: new Set(['filter', 'format']), aliases: { q: 'quiet', a: 'all' } });
  const list = Object.values(w.images).sort((a, b) => b.created - a.created);
  if (flags.quiet) { list.forEach((i) => out.push(line(i.id.slice(0, 12)))); return; }
  out.push(...table(['REPOSITORY', 'TAG', 'IMAGE ID', 'CREATED', 'SIZE'], list.map((i) => { const { repo, tag } = splitRef(i.ref); return [repo, tag, i.id.slice(0, 12), i.built ? 'About a minute ago' : '2 weeks ago', fmtSize(i.size)]; })));
}

function cmdBuild(w, args, out) {
  const { flags, pos } = parseFlags(args, { valueFlags: new Set(['tag', 'file', 'build-arg', 'target', 'platform', 'progress']), aliases: { t: 'tag', f: 'file', q: 'quiet' }, multi: new Set(['tag', 'build-arg']) });
  const ctxPath = pos[0];
  if (!ctxPath) { out.push(err('ERROR: "docker buildx build" requires exactly 1 argument: the build context, usually "." (the current folder)'), dim('Usage:  docker build [OPTIONS] PATH')); return; }
  if (ctxPath !== '.' && ctxPath !== './') { out.push(err(`ERROR: unable to prepare context: path "${ctxPath}" not found (the project is in the current folder: use ".")`)); return; }
  const file = flags.file || 'Dockerfile';
  if (w.files[file] === undefined) { out.push(err(`ERROR: failed to solve: failed to read dockerfile: open ${file}: no such file or directory`)); return; }
  const all = w.context;
  const entries = applyDockerignore(all, w.files['.dockerignore']);
  const ctxMb = contextSize(entries);
  const tags = flags.tag || [];
  out.push(dim(`[+] Building · transferring context: ${fmtSize(ctxMb)}`));
  const buildArgs = {};
  for (const a of flags['build-arg'] || []) { const i = a.indexOf('='); if (i > 0) buildArgs[a.slice(0, i)] = a.slice(i + 1); }
  const r = buildImage({ text: w.files[file], entries, allEntries: all, cache: w.cache, buildArgs, target: flags.target });
  r.log.forEach((l) => out.push(l.startsWith('ERROR') ? err(l) : l.includes('CACHED') ? ok(l) : l.startsWith('  !') ? warn(l) : dim(l)));
  const record = { ok: r.ok, steps: r.steps || [], ctxMb, tags, file, seq: w.seq, errorLine: r.errorLine };
  w.builds.push(record);
  if (!r.ok) { w.lastBuildError = r.errorLine; return; }
  w.lastBuildError = null;
  const img = r.image;
  record.size = img.size;
  record.image = img;
  const refs = tags.length ? tags.map(normRef) : [];
  for (const t of refs) {
    w.images[t] = { ref: t, id: img.id, size: img.size, created: w.seq, built: img, appSpec: w.app, color: colorFor(t) };
  }
  if (!refs.length) {
    w.images[`<none>:<none>#${img.id}`] = { ref: `<none>:<none>#${img.id}`, id: img.id, size: img.size, created: w.seq, built: img, appSpec: w.app, color: '#666' };
    out.push(warn('(built an untagged image: name it with -t name:tag so you can run it)'));
  }
  out.push(ok(`=> naming to ${refs.join(', ') || '<none>'} · ${fmtSize(img.size)} · ${img.layers.length} layers`));
  img.notes.slice(0, 2).forEach((n) => out.push(dim(`  tip: ${n}`)));
  w.stats.builds += 1;
}

function cmdTag(w, args, out) {
  const [src, dst] = args;
  const img = findImage(w, src);
  if (!img) { out.push(err(`Error response from daemon: No such image: ${src}`)); return; }
  if (!dst) { out.push(err('"docker tag" requires exactly 2 arguments: SOURCE TARGET')); return; }
  const n = normRef(dst);
  w.images[n] = { ...img, ref: n, created: w.seq };
}

function cmdPush(w, args, out) {
  const ref = args.find((a) => !a.startsWith('-'));
  const img = findImage(w, ref);
  if (!img) { out.push(err(`Error response from daemon: An image does not exist locally with the tag: ${ref}`)); return; }
  const { repo } = splitRef(img.ref);
  if (!repo.includes('/')) { out.push(err(`denied: requested access to the resource is denied`), dim(`  (push to a registry namespace you own: docker tag ${ref} meridian/${repo}:${splitRef(img.ref).tag}, then push that)`)); return; }
  if (!w.loggedIn && !repo.startsWith('localhost')) { out.push(err('unauthorized: authentication required'), dim('  (docker login first)')); return; }
  out.push(line(`The push refers to repository [registry.meridian.io/${repo}]`));
  img.layers?.forEach?.(() => {});
  (img.built?.layers || [1, 2]).slice(0, 4).forEach((_, i) => out.push(dim(`${newId(w, `p${i}`).slice(0, 12)}: Pushed`)));
  out.push(ok(`${splitRef(img.ref).tag}: digest: sha256:${img.id}${img.id} size: 1789`));
  w.pushed[img.ref] = { ...img };
}

function cmdNetwork(w, args, out) {
  const [sub, ...rest] = args;
  const { flags, pos } = parseFlags(rest, { valueFlags: new Set(['driver', 'subnet']), aliases: { d: 'driver', f: 'force' } });
  if (sub === 'create') {
    const n = pos[0];
    if (!n) { out.push(err('"docker network create" requires exactly 1 argument: a name')); return; }
    if (w.networks[n]) { out.push(err(`Error response from daemon: network with name ${n} already exists`)); return; }
    w.networks[n] = { name: n, driver: flags.driver || 'bridge', created: w.seq };
    out.push(line(newId(w, n) + newId(w, n)));
    return;
  }
  if (sub === 'ls' || sub === 'list') {
    out.push(...table(['NETWORK ID', 'NAME', 'DRIVER', 'SCOPE'], Object.values(w.networks).map((n) => [newId({ seq: n.name.length * 97 }, n.name).slice(0, 12), n.name, n.driver === 'host' || n.driver === 'null' ? n.driver : 'bridge', 'local'])));
    return;
  }
  if (sub === 'rm') {
    for (const n of pos) {
      if (!w.networks[n] || w.networks[n].builtin) { out.push(err(`Error response from daemon: network ${n} not found`)); continue; }
      if (w.containers.some((c) => c.networks.includes(n) && c.status === 'running')) { out.push(err(`Error response from daemon: error while removing network: network ${n} has active endpoints`)); continue; }
      delete w.networks[n];
      out.push(line(n));
    }
    return;
  }
  if (sub === 'connect' || sub === 'disconnect') {
    const [n, cn] = pos;
    const c = findContainer(w, cn);
    if (!w.networks[n]) { out.push(err(`Error response from daemon: network ${n} not found`)); return; }
    if (!c) { out.push(err(`Error response from daemon: No such container: ${cn}`)); return; }
    if (sub === 'connect') { if (!c.networks.includes(n)) c.networks.push(n); } else c.networks = c.networks.filter((x) => x !== n);
    return;
  }
  if (sub === 'inspect') {
    const n = w.networks[pos[0]];
    if (!n) { out.push(err(`Error: No such network: ${pos[0]}`)); return; }
    const members = w.containers.filter((c) => c.networks.includes(n.name));
    out.push(line(JSON.stringify([{ Name: n.name, Driver: n.driver || 'bridge', Containers: Object.fromEntries(members.map((c) => [c.id.slice(0, 12), { Name: c.name }])) }], null, 2)));
    return;
  }
  out.push(err(`docker network ${sub || ''}: unknown command (try create, ls, rm, connect, inspect)`));
}

function cmdVolume(w, args, out) {
  const [sub, ...rest] = args;
  const { pos } = parseFlags(rest, { valueFlags: new Set(['driver']), aliases: { f: 'force' } });
  if (sub === 'create') {
    const n = pos[0] || newId(w).slice(0, 16);
    if (!w.volumes[n]) w.volumes[n] = { name: n, data: {}, created: w.seq };
    out.push(line(n));
    return;
  }
  if (sub === 'ls' || sub === 'list') { out.push(...table(['DRIVER', 'VOLUME NAME'], Object.values(w.volumes).map((v) => ['local', v.name]))); return; }
  if (sub === 'rm') {
    for (const n of pos) {
      if (!w.volumes[n]) { out.push(err(`Error response from daemon: get ${n}: no such volume`)); continue; }
      const user = w.containers.find((c) => c.mounts.some((m) => m.source === n));
      if (user) { out.push(err(`Error response from daemon: remove ${n}: volume is in use - [${user.id}]`)); continue; }
      delete w.volumes[n];
      out.push(line(n));
    }
    return;
  }
  if (sub === 'inspect') {
    const v = w.volumes[pos[0]];
    if (!v) { out.push(err(`Error: No such volume: ${pos[0]}`)); return; }
    out.push(line(JSON.stringify([{ Name: v.name, Driver: 'local', Mountpoint: `/var/lib/docker/volumes/${v.name}/_data` }], null, 2)));
    return;
  }
  if (sub === 'prune') { const before = Object.keys(w.volumes).length; for (const n of Object.keys(w.volumes)) if (!w.containers.some((c) => c.mounts.some((m) => m.source === n))) delete w.volumes[n]; out.push(line(`Deleted ${before - Object.keys(w.volumes).length} volume(s)`)); return; }
  out.push(err(`docker volume ${sub || ''}: unknown command (try create, ls, rm, inspect)`));
}

function cmdInspect(w, args, out) {
  const { pos, flags } = parseFlags(args, { valueFlags: new Set(['format', 'type']), aliases: { f: 'format' } });
  const k = pos[0];
  const c = findContainer(w, k);
  if (c) {
    const info = {
      Id: c.id, Name: `/${c.name}`, Image: c.image,
      State: { Status: c.status, ExitCode: c.exitCode ?? 0, Health: c.health ? { Status: c.health.status, Log: c.health.log ? [{ Output: c.health.log }] : [] } : undefined, OOMKilled: false },
      HostConfig: { RestartPolicy: { Name: c.restart }, Memory: c.memory ? Math.round(c.memory * 1048576) : 0, NanoCpus: c.cpus ? c.cpus * 1e9 : 0, PortBindings: Object.fromEntries(c.ports.map((p) => [`${p.cont}/tcp`, [{ HostPort: String(p.host) }]])) },
      Mounts: c.mounts.map((m) => ({ Type: m.type, Name: m.type === 'volume' ? m.source : undefined, Source: m.type === 'bind' ? m.source : `/var/lib/docker/volumes/${m.source}/_data`, Destination: m.target })),
      Config: { Env: Object.entries(c.env).map(([a, b]) => `${a}=${b}`), Cmd: c.cmd || w.images[c.image]?.built?.config.cmd?.argv || null, User: w.images[c.image]?.built?.config.user || '' },
      NetworkSettings: { Networks: Object.fromEntries(c.networks.map((n) => [n, {}])) },
    };
    if (flags.format) {
      const f = flags.format;
      const pathM = f.match(/\{\{\s*\.([\w.]+)\s*\}\}/);
      if (pathM) { const v = pathM[1].split('.').reduce((o, x) => (o ? o[x] : undefined), info); out.push(line(typeof v === 'object' ? JSON.stringify(v) : String(v))); return; }
    }
    out.push(...JSON.stringify([info], null, 2).split('\n').map((l) => line(l)));
    w.flags.inspected = true;
    return;
  }
  const img = findImage(w, k);
  if (img) {
    const cfg = img.built?.config;
    out.push(...JSON.stringify([{ Id: `sha256:${img.id}`, RepoTags: [img.ref], Size: Math.round(img.size * 1048576), Config: cfg ? { Cmd: cfg.cmd?.argv, Entrypoint: cfg.entrypoint?.argv || null, Env: Object.entries(cfg.env).map(([a, b]) => `${a}=${b}`), ExposedPorts: Object.fromEntries(cfg.expose.map((p) => [`${p}/tcp`, {}])), User: cfg.user === 'root' ? '' : cfg.user, WorkingDir: cfg.workdir, Healthcheck: cfg.healthcheck ? { Test: ['CMD-SHELL', cfg.healthcheck.cmd] } : undefined } : {} }], null, 2).split('\n').map((l) => line(l)));
    return;
  }
  out.push(err(`Error: No such object: ${k}`));
}

function cmdHistory(w, args, out) {
  const img = findImage(w, args.find((a) => !a.startsWith('-')));
  if (!img) { out.push(err(`Error response from daemon: No such image: ${args[0]}`)); return; }
  if (!img.built) { out.push(...table(['IMAGE', 'CREATED BY', 'SIZE'], [[img.id.slice(0, 12), '/bin/sh -c #(nop) base layers', fmtSize(img.size)]])); return; }
  const rows = [...img.built.layers].reverse().map((l) => ['<missing>', l.text.slice(0, 54), fmtSize(l.size)]);
  rows.push(['<missing>', `FROM ${img.built.config.base}`, fmtSize(img.built.config.baseSize)]);
  out.push(...table(['IMAGE', 'CREATED BY', 'SIZE'], rows));
  w.flags.history = true;
}

function cmdRmi(w, args, out) {
  const { pos, flags } = parseFlags(args, { valueFlags: new Set(), aliases: { f: 'force' } });
  for (const k of pos) {
    const img = findImage(w, k);
    if (!img) { out.push(err(`Error response from daemon: No such image: ${k}`)); continue; }
    const user = w.containers.find((c) => c.image === img.ref);
    if (user && !flags.force) { out.push(err(`Error response from daemon: conflict: unable to remove repository reference "${k}" (must force) - container ${user.id.slice(0, 12)} is using its referenced image`)); continue; }
    delete w.images[img.ref];
    out.push(line(`Untagged: ${img.ref}`), line(`Deleted: sha256:${img.id}`));
  }
}

function cmdPrune(w, args, out, what) {
  const { flags } = parseFlags(args, { valueFlags: new Set(['filter']), aliases: { a: 'all', f: 'force' } });
  let freed = 0;
  const stopped = w.containers.filter((c) => c.status === 'exited' || c.status === 'created');
  if (what === 'system' || what === 'container') { w.containers = w.containers.filter((c) => !stopped.includes(c)); out.push(line(`Deleted Containers:`)); stopped.forEach((c) => out.push(dim(c.id))); }
  if (what === 'system' || what === 'image') {
    for (const [k, img] of Object.entries(w.images)) {
      const used = w.containers.some((c) => c.image === k);
      if (!used && (flags.all || k.startsWith('<none>'))) { freed += img.size; delete w.images[k]; }
    }
  }
  out.push(ok(`Total reclaimed space: ${fmtSize(freed)}`));
  w.flags.pruned = true;
}

const DOCKER_CMDS = ['run', 'ps', 'stop', 'start', 'restart', 'kill', 'rm', 'logs', 'exec', 'images', 'image', 'pull', 'build', 'tag', 'push', 'login', 'logout', 'network', 'volume', 'inspect', 'history', 'rmi', 'system', 'container', 'version', 'info', 'compose', 'stats', 'top', 'help', 'port', 'update'];

export function dockerCli(w, args, out, compose) {
  const [sub, ...rest] = args;
  if (!sub || sub === 'help' || sub === '--help') {
    out.push(line('Usage:  docker [OPTIONS] COMMAND'), dim('Common commands: run, ps, logs, stop, start, rm, exec, images, pull, build, tag, push, network, volume, inspect, history, compose'));
    return;
  }
  switch (sub) {
    case 'run': return cmdRun(w, rest, out);
    case 'ps': return cmdPs(w, rest, out);
    case 'container': {
      const [s2, ...r2] = rest;
      if (s2 === 'ls' || s2 === 'list') return cmdPs(w, r2, out);
      if (s2 === 'prune') return cmdPrune(w, r2, out, 'container');
      return dockerCli(w, [s2, ...r2], out, compose);
    }
    case 'stop': case 'start': case 'restart': case 'kill': return cmdStopStart(w, sub, rest, out);
    case 'rm': return cmdRm(w, rest, out);
    case 'logs': return cmdLogs(w, rest, out);
    case 'exec': return cmdExec(w, rest, out);
    case 'images': return cmdImages(w, rest, out);
    case 'image': {
      const [s2, ...r2] = rest;
      if (s2 === 'ls' || s2 === 'list') return cmdImages(w, r2, out);
      if (s2 === 'rm') return cmdRmi(w, r2, out);
      if (s2 === 'prune') return cmdPrune(w, r2, out, 'image');
      if (s2 === 'history') return cmdHistory(w, r2, out);
      if (s2 === 'inspect') return cmdInspect(w, r2, out);
      if (s2 === 'build') return cmdBuild(w, r2, out);
      return dockerCli(w, [s2, ...r2], out, compose);
    }
    case 'pull': { const img = pullImage(w, rest.find((a) => !a.startsWith('-')), out); if (img && !img.pulled) out.push(dim('(already up to date)')); return undefined; }
    case 'build': return cmdBuild(w, rest, out);
    case 'buildx': return cmdBuild(w, rest[0] === 'build' ? rest.slice(1) : rest, out);
    case 'tag': return cmdTag(w, rest, out);
    case 'push': return cmdPush(w, rest, out);
    case 'login': w.loggedIn = true; out.push(ok('Login Succeeded')); return undefined;
    case 'logout': w.loggedIn = false; out.push(line('Removing login credentials')); return undefined;
    case 'network': return cmdNetwork(w, rest, out);
    case 'volume': return cmdVolume(w, rest, out);
    case 'inspect': return cmdInspect(w, rest, out);
    case 'history': return cmdHistory(w, rest, out);
    case 'rmi': return cmdRmi(w, rest, out);
    case 'system': if (rest[0] === 'prune') return cmdPrune(w, rest.slice(1), out, 'system'); if (rest[0] === 'df') { out.push(...table(['TYPE', 'TOTAL', 'SIZE'], [['Images', Object.keys(w.images).length, fmtSize(Object.values(w.images).reduce((s, i) => s + i.size, 0))], ['Containers', w.containers.length, '0B'], ['Local Volumes', Object.keys(w.volumes).length, '0B']])); return undefined; } break;
    case 'version': out.push(line('Client: Docker Engine - Community'), line(' Version:           27.3.1'), line('Server: Docker Engine - Community'), line(' Engine:'), line('  Version:          27.3.1')); return undefined;
    case 'info': out.push(line(`Containers: ${w.containers.length}`), line(` Running: ${w.containers.filter((c) => c.status === 'running').length}`), line(`Images: ${Object.keys(w.images).length}`), line('Server Version: 27.3.1'), line('Operating System: Port Meridian Dock OS')); return undefined;
    case 'compose': if (compose) return compose(w, rest, out); out.push(err('docker compose is not available on this pier yet')); return undefined;
    case 'update': {
      const { flags, pos } = parseFlags(rest, { valueFlags: new Set(['restart', 'memory', 'cpus']), aliases: { m: 'memory' } });
      if (!pos.length) { out.push(err('"docker update" requires at least 1 argument.')); return undefined; }
      for (const k of pos) {
        const c = findContainer(w, k);
        if (!c) { out.push(err(`Error response from daemon: No such container: ${k}`)); continue; }
        if (flags.restart) { if (!/^(no|always|unless-stopped|on-failure(:\d+)?)$/.test(flags.restart)) { out.push(err(`invalid restart policy ${flags.restart}`)); continue; } c.restart = flags.restart; }
        if (flags.memory) c.memory = parseMem(flags.memory);
        if (flags.cpus) c.cpus = parseFloat(flags.cpus);
        w.flags.updated = true;
        out.push(line(k));
      }
      return undefined;
    }
    case 'port': { const c = findContainer(w, rest[0]); if (!c) { out.push(err(`Error: No such container: ${rest[0]}`)); return undefined; } c.ports.forEach((p) => out.push(line(`${p.cont}/tcp -> 0.0.0.0:${p.host}`))); return undefined; }
    case 'stats': out.push(...table(['NAME', 'CPU %', 'MEM USAGE / LIMIT'], w.containers.filter((c) => c.status === 'running').map((c) => [c.name, '0.42%', `${c.behaviour?.kind === 'web' ? 38 : 2}MiB / ${c.memory ? `${Math.round(c.memory)}MiB` : '7.6GiB'}`]))); return undefined;
    case 'top': { const c = findContainer(w, rest[0]); if (!c || c.status !== 'running') { out.push(err('Error: container is not running')); return undefined; } out.push(...table(['PID', 'USER', 'CMD'], [['1', w.images[c.image]?.built?.config.user || 'root', c.behaviour?.pid1 || c.behaviour?.cmdline || 'entrypoint']])); return undefined; }
    default: break;
  }
  const dm = didYouMean(sub, DOCKER_CMDS);
  out.push(err(`docker: '${sub}' is not a docker command.${dm ? ` Did you mean "${dm}"?` : ''}`), dim("See 'docker --help'"));
  return undefined;
}

// A daemon restart ("a storm hits the port"): restart policies decide who comes back.
export function stormRestart(w, out) {
  for (const c of w.containers) {
    if (c.status === 'running' || c.status === 'restarting') {
      const comes = c.restart === 'always' || c.restart === 'unless-stopped' || (c.restart?.startsWith('on-failure') && false);
      c.status = 'exited';
      c.exitCode = 255;
      c.stoppedAt = w.seq;
      if (comes) {
        startContainer(w, c);
        out.push(ok(`  ⚓ ${c.name} came back (restart: ${c.restart})`));
      } else out.push(err(`  ✗ ${c.name} stayed down (restart: ${c.restart || 'no'})`));
    } else if (c.status === 'exited' && c.restart === 'always' && !c.manuallyStopped) {
      startContainer(w, c);
    }
  }
}
