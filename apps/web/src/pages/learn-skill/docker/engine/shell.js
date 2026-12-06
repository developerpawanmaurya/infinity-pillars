// The dock terminal: a tiny shell that splits lines on && and ;, then hands
// each command to docker, kubectl, curl or a handful of shell built-ins.
import { dockerCli, hostCurl, stormRestart } from './docker.js';
import { composeCli } from './compose.js';
import { kubectl, kubeCurl, createCluster, surge, kubeHelpers } from './kube.js';
import { words, didYouMean } from './dockerfile.js';
import { line, err, ok, dim, warn } from './util.js';

export function createWorld(level = {}) {
  const w = {
    files: { ...(level.files || {}) },
    readonly: new Set(level.readonlyFiles || []),
    context: (level.context || []).map((e) => ({ v: 0, ...e })),
    app: level.app || null,
    images: {},
    containers: [],
    networks: { bridge: { name: 'bridge', driver: 'bridge', builtin: true }, host: { name: 'host', driver: 'host', builtin: true }, none: { name: 'none', driver: 'null', builtin: true } },
    volumes: {},
    binds: {},
    pushed: {},
    cache: new Set(),
    builds: [],
    curls: [],
    stops: [],
    dns: [],
    execs: [],
    reads: [],
    writes: [],
    applied: [],
    applyErrors: [],
    kubectlCmds: [],
    scaled: [],
    rollouts: [],
    deleted: [],
    canI: [],
    surges: [],
    history: [],
    flags: {},
    stats: { pulls: 0, runs: 0, builds: 0, removed: 0, composeUps: 0, composeDowns: 0, commands: 0, errors: 0 },
    seq: 0,
    loggedIn: !!level.loggedIn,
    kube: level.kube ? createCluster(level.kube === true ? {} : level.kube) : null,
    composeErrors: [],
  };
  for (const cmd of level.setup || []) runLine(w, cmd, { silent: true });
  // Setup commands do not count toward the player's history.
  w.history = [];
  w.curls = [];
  w.dns = [];
  w.reads = [];
  w.writes = [];
  w.builds = w.builds.map((b) => ({ ...b, setup: true }));
  w.applied = [];
  w.kubectlCmds = [];
  w.scaled = [];
  w.rollouts = [];
  w.deleted = [];
  w.flags = {};
  w.stats = { ...w.stats, commands: 0, errors: 0, runs: 0, removed: 0 };
  if (w.kube) w.kube.events = [];
  return w;
}

function splitChain(text) {
  const parts = [];
  let cur = '';
  let q = null;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (q) { cur += c; if (c === q) q = null; continue; }
    if (c === '"' || c === "'") { q = c; cur += c; continue; }
    if (c === '#' && (i === 0 || /\s/.test(text[i - 1]))) break;
    if (c === '&' && text[i + 1] === '&') { parts.push({ cmd: cur, and: true }); cur = ''; i += 1; continue; }
    if (c === ';') { parts.push({ cmd: cur, and: false }); cur = ''; continue; }
    if (c === '|' && text[i + 1] !== '|') { parts.push({ cmd: cur, pipe: true }); cur = ''; continue; }
    cur += c;
  }
  parts.push({ cmd: cur });
  return parts.map((p) => ({ ...p, cmd: p.cmd.trim() })).filter((p) => p.cmd);
}

const BUILTINS = ['docker', 'kubectl', 'k', 'curl', 'wget', 'ls', 'cat', 'touch', 'echo', 'clear', 'help', 'history', 'pwd', 'whoami', 'harbor', 'cd', 'sudo', 'base64', 'date', 'hostname', 'exit'];

function one(w, cmdText, out) {
  const argv = words(cmdText);
  if (!argv.length) return;
  let [bin, ...args] = argv;
  if (bin === 'docker-compose') { bin = 'docker'; args = ['compose', ...args]; }
  switch (bin) {
    case 'docker': dockerCli(w, args, out, composeCli); break;
    case 'kubectl': case 'k': kubectl(w, args, out); break;
    case 'curl': case 'wget': {
      const url = args.find((a) => !a.startsWith('-') && !/^(GET|POST)$/.test(a));
      if (!url) { out.push(err(`${bin}: try '${bin} http://localhost:8080'`)); break; }
      const hdr = args.indexOf('-H');
      let target = url;
      if (hdr >= 0 && /^host:/i.test(args[hdr + 1] || '')) {
        const host = args[hdr + 1].split(':')[1].trim();
        target = url.replace(/^(https?:\/\/)?[^/:]+(:\d+)?/, `$1${host}`);
      }
      const r = hostCurl(w, target, out);
      if (r === 'kube') kubeCurl(w, target, out);
      break;
    }
    case 'ls': {
      const names = [...Object.keys(w.files), ...w.context.map((e) => (e.dir ? `${e.path}/` : e.path))];
      const show = args.includes('-a') || args.includes('-la') || args.includes('-al') ? names : names.filter((n) => !n.startsWith('.'));
      out.push(line([...new Set(show)].sort().join('  ') || '(empty)'));
      if (args.includes('-la') || args.includes('-l')) w.context.forEach((e) => out.push(dim(`  ${e.path.padEnd(22)} ${e.size >= 1 ? `${e.size} MB` : `${Math.round(e.size * 1024)} KB`}`)));
      break;
    }
    case 'cat': {
      for (const f of args) {
        const p = f.replace(/^\.\//, '');
        if (w.files[p] !== undefined) w.files[p].split('\n').forEach((l) => out.push(line(l)));
        else if (w.context.find((e) => e.path === p)) out.push(dim(`(${p}: ${w.context.find((e) => e.path === p).note || 'project file'})`));
        else out.push(err(`cat: ${f}: No such file or directory`));
      }
      break;
    }
    case 'touch': {
      for (const f of args) {
        const p = f.replace(/^\.\//, '');
        const e = w.context.find((x) => x.path === p || p.startsWith(`${x.path}/`));
        if (e) { e.v = (e.v || 0) + 1; out.push(dim(`(${p} changed: the next build will see new content)`)); w.flags.touched = (w.flags.touched || 0) + 1; w.touchedAt = w.builds.length; } else out.push(err(`touch: ${f}: not part of this project`));
      }
      break;
    }
    case 'echo': out.push(line(args.join(' '))); break;
    case 'pwd': out.push(line('/home/deckhand/harbor')); break;
    case 'whoami': out.push(line('deckhand')); break;
    case 'hostname': out.push(line('dock-terminal-7')); break;
    case 'date': out.push(line('Sat Dec  5 21:00:00 UTC 2026')); break;
    case 'cd': out.push(dim('(this terminal stays in the project folder)')); break;
    case 'exit': out.push(dim('(there is no leaving the dock until the cargo ships)')); break;
    case 'base64': {
      const s = args.filter((a) => !a.startsWith('-')).join(' ');
      try { out.push(line(args.includes('-d') || args.includes('--decode') ? atob(s) : btoa(s))); } catch { out.push(err('base64: invalid input')); }
      break;
    }
    case 'history': w.history.forEach((h, i) => out.push(line(`${String(i + 1).padStart(4)}  ${h.text}`))); break;
    case 'sudo': out.push(warn('deckhand is not in the sudoers file. This incident will be reported to the harbour master.'), dim('(you never need sudo here: the docker group already lets you talk to the daemon)')); w.flags.sudo = true; break;
    case 'rm': if (args.includes('-rf') && args.includes('/')) { out.push(err('rm: it is dangerous to operate recursively on "/"'), warn('  ⚓ Captain Varga: "We sink ships, not docks."')); w.flags.mutiny = true; } else out.push(dim('(files in the project are edited in the editor tabs)')); break;
    case 'harbor': {
      const [sub, a, b] = args;
      if (sub === 'storm') { out.push(warn('⛈  A storm knocks out power on the dock. The Docker daemon restarts...')); stormRestart(w, out); w.flags.storm = (w.flags.storm || 0) + 1; w.flags.stormCurlIndex = w.curls.length; break; }
      if (sub === 'surge') { if (!w.kube) { out.push(err('no fleet to surge yet')); break; } surge(w, a, parseInt(b || '3000', 10), out); break; }
      if (sub === 'calm') { if (w.kube) { w.kube.load = {}; kubeHelpers.reconcile(w); } out.push(ok('🌤  The sea calms down.')); break; }
      if (sub === 'ships' || sub === 'nodes') { if (w.kube) w.kube.nodes.forEach((n) => out.push(line(`${n.name}  cpu ${n.cpu}m  mem ${n.mem}Mi`))); break; }
      out.push(line('harbor storm             restart the Docker daemon (who comes back?)'), line('harbor surge DEPLOY MCPU  send a wave of traffic to a deployment'), line('harbor calm              end the surge'));
      break;
    }
    case 'help':
      out.push(line('Dock terminal. Everything you type here is real syntax.'), dim('  docker …           run, ps, logs, build, images, exec, network, volume, compose …'), dim('  kubectl / k …      apply -f, get, describe, logs, scale, rollout, exec …'), dim('  curl URL           call a service from your laptop'), dim('  ls, cat FILE, touch FILE, clear, history'), dim('  harbor             port events (storm, surge)'), dim('  ↑ / ↓ browse history · Tab completes commands'));
      break;
    case 'clear': out.push({ s: '', c: 'clear' }); break;
    default: {
      const dm = didYouMean(bin, BUILTINS);
      out.push(err(`${bin}: command not found${dm ? ` (did you mean ${dm}?)` : ''}`));
    }
  }
}

// Runs one line typed at the prompt. Returns the output lines.
export function runLine(w, text, { silent = false } = {}) {
  const out = [];
  const raw = String(text || '').replace(/\\\n/g, ' ').trim();
  if (!raw) return out;
  w.seq += 1;
  if (!silent) { w.history.push({ text: raw, seq: w.seq }); w.stats.commands += 1; }
  for (const part of splitChain(raw)) {
    const before = out.length;
    try {
      one(w, part.cmd, out);
    } catch (e) {
      out.push(err(`internal error: ${e.message}`));
      if (typeof console !== 'undefined') console.error(e); // eslint-disable-line no-console
    }
    const failed = out.slice(before).some((l) => l.c === 'err');
    if (failed && !silent) w.stats.errors += 1;
    if (failed && part.and) break;
  }
  if (!silent) w.history[w.history.length - 1].ok = !out.some((l) => l.c === 'err');
  return out;
}

export { BUILTINS };
