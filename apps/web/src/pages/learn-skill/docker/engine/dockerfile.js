// Dockerfile parsing and a build simulator. A build walks the instructions
// like BuildKit does: each one becomes a layer with a size and a cache key,
// COPY reads the level's build context (minus .dockerignore), RUN commands
// are understood well enough to install packages, dependencies and build
// outputs, and the result records what the app needs to actually start.
import { registryLookup, normRef, splitRef } from '../data/images.js';

export const INSTRUCTIONS = ['FROM', 'RUN', 'CMD', 'LABEL', 'EXPOSE', 'ENV', 'ADD', 'COPY', 'ENTRYPOINT', 'VOLUME', 'USER', 'WORKDIR', 'ARG', 'ONBUILD', 'STOPSIGNAL', 'HEALTHCHECK', 'SHELL', 'MAINTAINER'];

function lev(a, b) {
  const m = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j += 1) m[0][j] = j;
  for (let i = 1; i <= a.length; i += 1) for (let j = 1; j <= b.length; j += 1) m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return m[a.length][b.length];
}

export function didYouMean(word, options) {
  let best = null;
  let bd = 3;
  for (const o of options) {
    const d = lev(word.toUpperCase(), o.toUpperCase());
    if (d < bd) { bd = d; best = o; }
  }
  return best;
}

// Splits "a b 'c d'" into words, honouring quotes.
export function words(s) {
  const out = [];
  let cur = '';
  let q = null;
  let any = false;
  for (let i = 0; i < s.length; i += 1) {
    const c = s[i];
    if (q) {
      if (c === q) q = null; else if (c === '\\' && q === '"' && i + 1 < s.length) { cur += s[i + 1]; i += 1; } else cur += c;
      continue;
    }
    if (c === '"' || c === "'") { q = c; any = true; continue; }
    if (/\s/.test(c)) { if (cur || any) out.push(cur); cur = ''; any = false; continue; }
    cur += c;
  }
  if (cur || any) out.push(cur);
  return out;
}

function parseExecForm(rest) {
  const t = rest.trim();
  if (!t.startsWith('[')) return null;
  try {
    const v = JSON.parse(t);
    if (Array.isArray(v) && v.every((x) => typeof x === 'string')) return v;
  } catch { /* fall through */ }
  return { bad: true };
}

export function parseDockerfile(text) {
  const raw = String(text || '').split(/\r?\n/);
  const ins = [];
  const errors = [];
  let buf = '';
  let startLine = 0;
  raw.forEach((line, idx) => {
    const n = idx + 1;
    const trimmed = line.trim();
    if (!buf && (trimmed === '' || trimmed.startsWith('#'))) return;
    if (buf && trimmed.startsWith('#')) return;
    if (!buf) startLine = n;
    if (/\\\s*$/.test(line)) { buf += `${line.replace(/\\\s*$/, '')} `; return; }
    buf += line;
    ins.push({ line: startLine, text: buf.trim() });
    buf = '';
  });
  if (buf) ins.push({ line: startLine, text: buf.trim() });

  const out = [];
  for (const it of ins) {
    const m = it.text.match(/^(\S+)\s*([\s\S]*)$/);
    const op = m[1].toUpperCase();
    let rest = m[2] || '';
    if (!INSTRUCTIONS.includes(op)) {
      const dm = didYouMean(op, INSTRUCTIONS);
      errors.push({ line: it.line, msg: `unknown instruction: ${m[1]}${dm ? ` (did you mean ${dm}?)` : ''}` });
      continue;
    }
    if (m[1] !== op) {
      // lower-case instructions work, but the convention is upper case.
    }
    const flags = {};
    if (['COPY', 'ADD', 'FROM', 'RUN'].includes(op)) {
      for (;;) {
        const fm = rest.match(/^--([\w-]+)(?:=(\S+))?\s+/);
        if (!fm) break;
        flags[fm[1]] = fm[2] ?? true;
        rest = rest.slice(fm[0].length);
      }
    }
    out.push({ op, rest: rest.trim(), flags, line: it.line, text: it.text, lower: m[1] !== op });
  }
  const firstReal = out.find((i) => i.op !== 'ARG');
  if (out.length && firstReal && firstReal.op !== 'FROM') errors.push({ line: firstReal.line, msg: 'the first instruction must be FROM (only ARG may come before it)' });
  if (!out.length && !errors.length) errors.push({ line: 1, msg: 'the Dockerfile is empty: start with a FROM line' });
  return { ins: out, errors };
}

// ── Base image facts ────────────────────────────────────────────────
export function baseFacts(ref) {
  const n = normRef(ref);
  const { repo, tag } = splitRef(n);
  const alpine = repo === 'alpine' || /alpine/.test(tag);
  const distroless = repo.startsWith('gcr.io/distroless') || repo === 'scratch';
  const slim = /slim/.test(tag);
  const facts = {
    family: distroless ? 'none' : alpine ? 'alpine' : 'debian',
    shell: !distroless,
    tools: new Set(distroless ? [] : alpine ? ['sh', 'wget'] : slim ? ['sh', 'bash'] : ['sh', 'bash', 'curl', 'wget', 'git']),
    runtimes: new Set(),
    users: new Set(['root']),
  };
  if (repo === 'busybox') facts.tools = new Set(['sh', 'wget']);
  if (repo === 'node' || repo === 'gcr.io/distroless/nodejs20') { facts.runtimes.add('node'); facts.users.add('node'); if (repo === 'node') facts.runtimes.add('npm'); }
  if (repo === 'python') { facts.runtimes.add('python'); facts.runtimes.add('pip'); }
  if (repo === 'golang') facts.runtimes.add('go');
  if (repo === 'eclipse-temurin') facts.runtimes.add('java');
  if (repo === 'nginx') { facts.users.add('nginx'); facts.tools.add('curl'); }
  if (repo.startsWith('gcr.io/distroless')) facts.users.add('nonroot');
  return facts;
}

// ── Build context ───────────────────────────────────────────────────
function globToRe(g) {
  const s = g.replace(/^\.\//, '').replace(/\/$/, '');
  return new RegExp(`^${s.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '.*').replace(/\*/g, '[^/]*').replace(/\?/g, '.')}(/.*)?$`);
}

export function applyDockerignore(entries, ignoreText) {
  if (!ignoreText) return entries;
  const pats = ignoreText.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  return entries.filter((e) => {
    let ignored = false;
    for (const p of pats) {
      const neg = p.startsWith('!');
      const re = globToRe(neg ? p.slice(1) : p);
      if (re.test(e.path.replace(/\/$/, ''))) ignored = !neg;
    }
    return !ignored;
  });
}

export function contextSize(entries) {
  return entries.reduce((s, e) => s + e.size, 0);
}

function matchSources(entries, src) {
  const s = src.replace(/^\.\//, '').replace(/\/$/, '');
  if (s === '.' || s === '') return entries;
  const re = globToRe(s);
  return entries.filter((e) => re.test(e.path.replace(/\/$/, '')) || e.path.replace(/\/$/, '').startsWith(`${s}/`));
}

function resolvePath(workdir, p) {
  if (p.startsWith('/')) return p.replace(/\/+$/, '') || '/';
  const base = workdir === '/' ? '' : workdir;
  const parts = `${base}/${p}`.split('/');
  const out = [];
  for (const x of parts) {
    if (!x || x === '.') continue;
    if (x === '..') out.pop(); else out.push(x);
  }
  return `/${out.join('/')}`;
}

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16).padStart(8, '0');
}
export const shortHash = (s) => (hash(s) + hash(`${s}#`)).slice(0, 12);

function round1(x) { return Math.round(x * 10) / 10; }

// What a RUN line does. Returns { size, error, effects } where effects mutate the stage.
function simulateRun(cmdText, st, ctx) {
  const cmds = cmdText.split(/\s*(?:&&|;)\s*/).map((c) => c.trim()).filter(Boolean);
  let size = 0.05;
  let aptLists = 0;
  for (const c of cmds) {
    const w = words(c);
    const bin = w[0];
    if (!st.facts.shell) return { error: `failed to solve: process "/bin/sh -c ${cmdText}" did not complete successfully: exec: "/bin/sh": stat /bin/sh: no such file or directory (this base image has no shell)` };
    if (bin === 'apt-get' || bin === 'apt') {
      if (st.facts.family === 'alpine') return { error: `/bin/sh: ${bin}: not found  (Alpine images use "apk add", not apt-get)` };
      if (w[1] === 'update') { aptLists = 42; continue; }
      if (w[1] === 'install') {
        if (!w.includes('-y') && !w.includes('--yes') && !w.includes('-qy') && !w.includes('-yq')) return { error: 'Do you want to continue? [Y/n] Abort.  (apt-get install waits for a "yes" that never comes in a build: add -y)' };
        if (!st.aptUpdated && !aptLists) return { error: 'E: Unable to locate package (run "apt-get update" first, in the same RUN line)' };
        const pkgs = w.slice(2).filter((x) => !x.startsWith('-'));
        pkgs.forEach((p) => st.facts.tools.add(p));
        const noRec = w.includes('--no-install-recommends');
        size += pkgs.length * (noRec ? 6 : 14);
        continue;
      }
      if (w[1] === 'clean') continue;
      continue;
    }
    if (bin === 'apk') {
      if (st.facts.family !== 'alpine') return { error: '/bin/sh: apk: not found  (apk is Alpine\'s package manager; Debian-based images use apt-get)' };
      if (w[1] === 'add') {
        const pkgs = w.slice(2).filter((x) => !x.startsWith('-'));
        pkgs.forEach((p) => st.facts.tools.add(p));
        size += pkgs.length * 2.5 + (w.includes('--no-cache') ? 0 : 2.4);
      }
      continue;
    }
    if (bin === 'rm' && w.includes('-rf') && w.some((x) => x.includes('/var/lib/apt/lists'))) { aptLists = 0; continue; }
    if (bin === 'rm') {
      // Deleting files in a later layer does not shrink the image.
      if (w.some((x) => x.includes('node_modules') || x.includes('.cache'))) st.notes.push('rm in a later RUN only hides files: earlier layers still hold their bytes.');
      continue;
    }
    if (bin === 'npm' || bin === 'yarn' || bin === 'pnpm') {
      if (!st.facts.runtimes.has('npm') && bin === 'npm') return { error: '/bin/sh: npm: not found  (this base image has no Node.js)' };
      const sub = w[1];
      const hasPkg = st.fs.has(resolvePath(st.workdir, 'package.json'));
      if (sub === 'install' || sub === 'i' || sub === 'ci' || (bin === 'yarn' && (!sub || sub === 'install'))) {
        if (!hasPkg) return { error: `npm ERR! enoent Could not read package.json: no such file or directory, open '${resolvePath(st.workdir, 'package.json')}'  (COPY package.json into the image before installing)` };
        if (sub === 'ci' && !st.fs.has(resolvePath(st.workdir, 'package-lock.json'))) return { error: 'npm ERR! The `npm ci` command can only install with an existing package-lock.json (COPY it in too: package*.json)' };
        const prod = w.includes('--omit=dev') || w.includes('--production') || w.includes('--only=production');
        st.deps = { lang: 'node', prod, dir: st.workdir };
        size += prod ? 58 : 176;
        st.fs.set(resolvePath(st.workdir, 'node_modules'), { size: prod ? 58 : 176, kind: 'nodemods', prod });
        if (sub !== 'ci') st.notes.push('npm ci is the reproducible choice for images: it installs exactly the lockfile.');
        continue;
      }
      if (sub === 'run' && w[2] === 'build') {
        if (!st.deps || st.deps.lang !== 'node') return { error: 'sh: vite: not found  (install dependencies before "npm run build")' };
        if (st.deps.prod) return { error: 'sh: vite: not found  (the build tools are devDependencies: install without --omit=dev in the build stage)' };
        if (!st.fs.has(resolvePath(st.workdir, 'src'))) return { error: 'Could not resolve entry module "index.html"  (COPY the source code in before building)' };
        st.fs.set(resolvePath(st.workdir, 'dist'), { size: 3.2, kind: 'build' });
        size += 3.2;
        continue;
      }
      if (sub === 'cache' && w[2] === 'clean') continue;
      continue;
    }
    if (bin === 'pip' || bin === 'pip3' || (bin === 'python' && w[1] === '-m' && w[2] === 'pip')) {
      if (!st.facts.runtimes.has('pip')) return { error: `/bin/sh: ${bin}: not found  (this base image has no Python)` };
      const rIdx = w.indexOf('-r');
      if (rIdx > 0) {
        const req = w[rIdx + 1];
        if (!st.fs.has(resolvePath(st.workdir, req))) return { error: `ERROR: Could not open requirements file: [Errno 2] No such file or directory: '${req}'  (COPY it in first)` };
      }
      st.deps = { lang: 'python', dir: st.workdir };
      size += 86 + (w.includes('--no-cache-dir') ? 0 : 31);
      if (!w.includes('--no-cache-dir')) st.notes.push('pip keeps a download cache in the layer unless you pass --no-cache-dir.');
      continue;
    }
    if (bin === 'go') {
      if (!st.facts.runtimes.has('go')) return { error: '/bin/sh: go: not found  (build Go code in a golang image)' };
      if (w[1] === 'mod' && w[2] === 'download') {
        if (!st.fs.has(resolvePath(st.workdir, 'go.mod'))) return { error: 'go: go.mod file not found in current directory  (COPY go.mod go.sum first)' };
        st.goMods = true; size += 48; continue;
      }
      if (w[1] === 'build') {
        if (!st.fs.has(resolvePath(st.workdir, 'main.go'))) return { error: 'no Go files in the working directory  (COPY the source in before go build)' };
        const oi = w.indexOf('-o');
        const outp = resolvePath(st.workdir, oi > 0 ? w[oi + 1] : 'app');
        st.fs.set(outp, { size: 11.8, kind: 'binary', static: /CGO_ENABLED=0/.test(cmdText) || st.env.CGO_ENABLED === '0' });
        size += 11.8 + (st.goMods ? 0 : 48);
        continue;
      }
      continue;
    }
    if (bin === 'adduser' || bin === 'useradd') {
      const name = w.filter((x) => !x.startsWith('-')).slice(-1)[0];
      if (name) st.facts.users.add(name);
      continue;
    }
    if (bin === 'addgroup' || bin === 'groupadd') continue;
    if (/^[A-Z_]+=/.test(bin)) continue;
    // echo, mkdir, chmod, chown and friends: tiny layers.
  }
  if (aptLists) { size += aptLists; st.notes.push('apt-get update left ~40 MB of package lists: remove /var/lib/apt/lists/* in the same RUN.'); st.aptUpdated = true; }
  return { size };
}

function substitute(s, vars) {
  return s.replace(/\$\{?([A-Za-z_][A-Za-z0-9_]*)(?::-([^}]*))?\}?/g, (m, k, d) => (vars[k] !== undefined ? vars[k] : d !== undefined ? d : m));
}

function parseKV(rest) {
  const out = {};
  const w = words(rest);
  if (w.length >= 2 && !w[0].includes('=')) { out[w[0]] = rest.trim().slice(w[0].length).trim().replace(/^["']|["']$/g, ''); return out; }
  for (const x of w) {
    const i = x.indexOf('=');
    if (i > 0) out[x.slice(0, i)] = x.slice(i + 1);
  }
  return out;
}

// Runs a whole build. opts: { text, tag, entries (context entries), cache (Set), buildArgs, target }
export function buildImage(opts) {
  const { text, entries, cache, buildArgs = {}, target } = opts;
  const parsed = parseDockerfile(text);
  const log = [];
  if (parsed.errors.length) {
    return { ok: false, log: parsed.errors.map((e) => `ERROR: Dockerfile:${e.line}: ${e.msg}`), errorLine: parsed.errors[0].line };
  }
  const stages = [];
  let st = null;
  const globalArgs = { ...buildArgs };
  const steps = parsed.ins.length;
  let stepNo = 0;
  const layersCached = [];
  for (const i of parsed.ins) {
    stepNo += 1;
    const label = `[${st ? st.idx + 1 : 0}/${steps}] ${i.op} ${i.rest}`.slice(0, 96);
    if (i.op === 'ARG' && !st) {
      const kv = parseKV(i.rest);
      for (const [k, v] of Object.entries(kv)) if (globalArgs[k] === undefined) globalArgs[k] = v;
      if (!Object.keys(kv).length) { const k = i.rest.trim(); if (globalArgs[k] === undefined) globalArgs[k] = undefined; }
      continue;
    }
    if (i.op === 'FROM') {
      const w = words(substitute(i.rest, globalArgs));
      const ref = w[0];
      const alias = w[1] && w[1].toUpperCase() === 'AS' ? w[2] : null;
      if (!ref) return { ok: false, log: [...log, `ERROR: Dockerfile:${i.line}: FROM needs an image name`], errorLine: i.line };
      const prev = stages.find((s) => s.alias && s.alias === ref);
      let base;
      if (prev) {
        base = { ...prev, fs: new Map(prev.fs), facts: { ...prev.facts, tools: new Set(prev.facts.tools), users: new Set(prev.facts.users), runtimes: new Set(prev.facts.runtimes) }, layers: [...prev.layers], env: { ...prev.env } };
      } else if (ref === 'scratch') {
        base = { baseRef: 'scratch', baseSize: 0, facts: baseFacts('scratch'), fs: new Map(), layers: [], env: {} };
      } else {
        const look = registryLookup(ref);
        if (look.error === 'repo') return { ok: false, log: [...log, `ERROR: failed to solve: ${ref}: pull access denied, repository does not exist or may require authorization`], errorLine: i.line };
        if (look.error === 'tag') return { ok: false, log: [...log, `ERROR: failed to solve: ${ref}: manifest for ${normRef(ref)} not found: manifest unknown`], errorLine: i.line };
        base = { baseRef: normRef(ref), baseSize: look.size, facts: baseFacts(ref), fs: new Map(), layers: [], env: {} };
      }
      st = {
        idx: stages.length,
        alias,
        baseRef: base.baseRef,
        baseSize: base.baseSize,
        facts: base.facts,
        fs: base.fs,
        layers: base.layers,
        env: base.env,
        args: { ...globalArgs },
        workdir: base.workdir || '/',
        user: base.user || 'root',
        cmd: base.cmd ?? null,
        entrypoint: base.entrypoint ?? null,
        expose: [...(base.expose || [])],
        healthcheck: base.healthcheck ?? null,
        labels: { ...(base.labels || {}) },
        volumes: [...(base.volumes || [])],
        deps: base.deps || null,
        notes: [],
        key: shortHash(`FROM ${base.baseRef}`),
        aptUpdated: false,
        fromLine: i.line,
      };
      stages.push(st);
      log.push(`[${st.idx + 1}] FROM ${base.baseRef}${alias ? ` AS ${alias}` : ''}`);
      continue;
    }
    const vars = { ...st.args, ...st.env };
    const rest = substitute(i.rest, vars);
    const layer = { op: i.op, text: `${i.op} ${i.rest}`, size: 0, line: i.line };
    let keyInput = `${st.key}|${i.op} ${i.rest}|${JSON.stringify(i.flags)}`;
    switch (i.op) {
      case 'WORKDIR': st.workdir = resolvePath(st.workdir, rest.trim()); break;
      case 'ENV': Object.assign(st.env, parseKV(rest)); break;
      case 'ARG': {
        const kv = parseKV(rest);
        if (Object.keys(kv).length) for (const [k, v] of Object.entries(kv)) st.args[k] = buildArgs[k] ?? v;
        else st.args[rest.trim()] = buildArgs[rest.trim()] ?? globalArgs[rest.trim()];
        break;
      }
      case 'LABEL': Object.assign(st.labels, parseKV(rest)); break;
      case 'MAINTAINER': st.labels.maintainer = rest; log.push(`  ! MAINTAINER is deprecated: use LABEL maintainer="..."`); break;
      case 'EXPOSE': rest.split(/\s+/).filter(Boolean).forEach((p) => st.expose.push(parseInt(p, 10))); break;
      case 'USER': {
        const u = rest.split(':')[0].trim();
        st.user = u;
        break;
      }
      case 'VOLUME': {
        const v = parseExecForm(rest);
        (Array.isArray(v) ? v : rest.split(/\s+/)).forEach((x) => st.volumes.push(x));
        break;
      }
      case 'STOPSIGNAL': case 'SHELL': case 'ONBUILD': break;
      case 'CMD': case 'ENTRYPOINT': {
        const ex = parseExecForm(i.rest);
        if (ex && ex.bad) return { ok: false, log: [...log, `ERROR: Dockerfile:${i.line}: ${i.op} looks like JSON but is not valid: use double quotes, e.g. ${i.op} ["node", "server.js"]`], errorLine: i.line };
        const val = ex ? { exec: true, argv: ex } : { exec: false, argv: ['/bin/sh', '-c', i.rest], shell: i.rest };
        if (i.op === 'CMD') { if (st.cmd) log.push(`  ! a second CMD replaces the first: only the last CMD counts`); st.cmd = val; } else { st.entrypoint = val; }
        break;
      }
      case 'HEALTHCHECK': {
        if (/^NONE/i.test(rest.trim())) { st.healthcheck = null; break; }
        const m = rest.match(/^((?:--[\w-]+=\S+\s+)*)CMD\s+([\s\S]+)$/i);
        if (!m) return { ok: false, log: [...log, `ERROR: Dockerfile:${i.line}: HEALTHCHECK needs the form HEALTHCHECK [options] CMD <command>`], errorLine: i.line };
        const ex = parseExecForm(m[2]);
        st.healthcheck = { cmd: ex && !ex.bad ? ex.join(' ') : m[2].trim(), options: m[1].trim() };
        break;
      }
      case 'COPY': case 'ADD': {
        const parts = parseExecForm(rest) || words(rest);
        if (parts.bad || parts.length < 2) return { ok: false, log: [...log, `ERROR: Dockerfile:${i.line}: ${i.op} needs a source and a destination, e.g. COPY . .`], errorLine: i.line };
        const dest = parts[parts.length - 1];
        const srcs = parts.slice(0, -1);
        if (i.flags.from) {
          const from = stages.find((s) => s.alias === i.flags.from || String(s.idx) === String(i.flags.from));
          if (!from) return { ok: false, log: [...log, `ERROR: Dockerfile:${i.line}: COPY --from=${i.flags.from}: no build stage with that name (name a stage with FROM image AS ${i.flags.from})`], errorLine: i.line };
          for (const s of srcs) {
            const sp = resolvePath(from.workdir, s);
            const hits = [...from.fs.entries()].filter(([p]) => p === sp || p.startsWith(`${sp}/`));
            if (!hits.length) return { ok: false, log: [...log, `ERROR: failed to compute cache key: "${sp}" not found in stage "${i.flags.from}"`], errorLine: i.line };
            const destIsDir = dest.endsWith('/') || srcs.length > 1;
            for (const [p, v] of hits) {
              let name;
              if (p === sp) name = destIsDir ? resolvePath(resolvePath(st.workdir, dest), p.split('/').pop()) : resolvePath(st.workdir, dest);
              else name = resolvePath(resolvePath(st.workdir, dest), p.slice(sp.length + 1));
              st.fs.set(name, { ...v });
              layer.size += v.size;
              if (v.kind === 'nodemods') st.deps = { lang: 'node', prod: v.prod, dir: st.workdir };
            }
          }
          keyInput += `|from:${from.key}`;
          break;
        }
        const versions = [];
        for (const s of srcs) {
          if (/^https?:\/\//.test(s)) { layer.size += 1; continue; }
          const hits = matchSources(entries, s);
          if (!hits.length) {
            const ignoredHit = matchSources(opts.allEntries || [], s).length;
            return { ok: false, log: [...log, `ERROR: failed to compute cache key: "/${s.replace(/^\.\//, '')}": not found${ignoredHit ? ' (it is excluded by .dockerignore)' : ' (no such file in the build context)'}`], errorLine: i.line };
          }
          const destIsDir = dest.endsWith('/') || dest === '.' || dest === './' || hits.length > 1 || srcs.length > 1;
          const sNorm = s.replace(/^\.\//, '').replace(/\/$/, '');
          for (const e of hits) {
            let p;
            if (sNorm === '.' || sNorm === '') p = resolvePath(resolvePath(st.workdir, dest), e.path);
            else if (destIsDir) p = resolvePath(resolvePath(st.workdir, dest), e.path.split('/').pop());
            else p = resolvePath(st.workdir, dest);
            st.fs.set(p.replace(/\/$/, ''), { size: e.size, kind: e.kind, src: e.path });
            layer.size += e.size;
            versions.push(`${e.path}@${e.v || 0}`);
            if (e.kind === 'deps') st.hostNodeModules = true;
            if (e.kind === 'secret') st.secrets = true;
          }
        }
        if (i.flags.chown) { /* ownership noted */ }
        keyInput += `|${versions.join(',')}`;
        break;
      }
      case 'RUN': {
        const ex = parseExecForm(rest);
        const cmdText = ex && !ex.bad ? ex.join(' ') : rest;
        const r = simulateRun(cmdText, st, opts);
        if (r.error) return { ok: false, log: [...log, `#${stepNo} ${label}`, `ERROR: ${r.error}`], errorLine: i.line };
        layer.size += r.size;
        break;
      }
      default: break;
    }
    st.key = shortHash(keyInput);
    layer.key = st.key;
    layer.cached = cache ? cache.has(st.key) : false;
    layer.size = round1(layer.size);
    if (['RUN', 'COPY', 'ADD'].includes(i.op)) {
      st.layers.push(layer);
      layersCached.push({ stage: st.idx, text: layer.text, cached: layer.cached, size: layer.size, op: i.op, line: i.line });
      log.push(`#${stepNo} [${st.alias || st.idx + 1}] ${i.op} ${i.rest.slice(0, 70)}${layer.cached ? '  CACHED' : `  ${layer.size ? `${layer.size} MB` : 'done'}`}`);
    }
    if (cache) cache.add(st.key);
  }
  let final = st;
  if (target) {
    final = stages.find((s) => s.alias === target);
    if (!final) return { ok: false, log: [...log, `ERROR: target stage "${target}" could not be found`] };
  }
  if (!final) return { ok: false, log: [...log, 'ERROR: no FROM instruction'] };
  const size = round1(final.baseSize + final.layers.reduce((s, l) => s + l.size, 0));
  const config = {
    base: final.baseRef,
    baseSize: final.baseSize,
    cmd: final.cmd,
    entrypoint: final.entrypoint,
    env: final.env,
    workdir: final.workdir,
    user: final.user,
    expose: [...new Set(final.expose)],
    healthcheck: final.healthcheck,
    labels: final.labels,
    volumes: final.volumes,
  };
  const image = {
    size,
    layers: final.layers,
    config,
    fs: Object.fromEntries(final.fs),
    facts: { family: final.facts.family, shell: final.facts.shell, tools: [...final.facts.tools], runtimes: [...final.facts.runtimes], users: [...final.facts.users] },
    deps: final.deps,
    stages: stages.length,
    notes: [...new Set(stages.flatMap((s) => s.notes))],
    hostNodeModules: !!final.hostNodeModules,
    secrets: !!final.secrets,
    id: shortHash(`${final.key}|${size}`),
  };
  return { ok: true, log, image, steps: layersCached };
}

// Decides what happens when a container starts from a built image, given the
// project's app description from the level.
export function runtimeOf(image, app, overrideCmd) {
  const cfg = image.config;
  const argv = overrideCmd && overrideCmd.length
    ? [...(cfg.entrypoint?.argv || []), ...overrideCmd]
    : [...(cfg.entrypoint?.argv || []), ...(cfg.cmd?.argv || [])];
  const cmdline = argv.join(' ');
  const shellForm = !overrideCmd?.length && ((cfg.cmd && !cfg.cmd.exec && !cfg.entrypoint) || (cfg.entrypoint && !cfg.entrypoint.exec));
  const res = { cmdline, shellForm, pid1: shellForm ? '/bin/sh' : argv[0] };
  const facts = image.facts;
  if (app?.static && String(cfg.base).startsWith('nginx') && (!argv.length || argv[0] === 'nginx')) {
    const root = '/usr/share/nginx/html';
    const has = Object.keys(image.fs).some((p) => (p === root || p.startsWith(`${root}/`)) && (image.fs[p].kind === 'build' || p.endsWith('index.html')));
    if (!has) return { ...res, kind: 'web', port: 80, banner: '<h1>Welcome to nginx!</h1>', logs: ['nginx: start worker processes'], wrongContent: true };
    return { ...res, kind: 'web', port: 80, banner: app.banner, health: app.health, logs: ['nginx: start worker processes'] };
  }
  if (!argv.length) {
    if (facts.runtimes.includes('node') && !facts.runtimes.includes('npm')) return { ...res, kind: 'crash', logs: ['(no CMD: distroless node starts with no script)'] };
    if (facts.runtimes.includes('node')) return { ...res, kind: 'exit', logs: ['Welcome to Node.js v20.18.0. (no CMD: the REPL starts, sees no terminal, and exits)'] };
    if (facts.runtimes.includes('python')) return { ...res, kind: 'exit', logs: ['(no CMD: the Python REPL starts, sees no terminal, and exits)'] };
    if (!facts.shell) return { ...res, kind: 'crash', logs: ['docker: Error response from daemon: no command specified.'] };
    return { ...res, kind: 'exit', logs: ['(no CMD: /bin/sh starts, sees no terminal, and exits)'] };
  }
  if (argv[0] === '/bin/sh' && !facts.shell) return { ...res, kind: 'crash', logs: ['exec /bin/sh: no such file or directory  (shell-form CMD needs a shell; this image has none: use exec form ["..."])'] };
  if (!facts.users.includes(cfg.user) && !/^\d+$/.test(cfg.user)) return { ...res, kind: 'crash', logs: [`docker: Error response from daemon: unable to find user ${cfg.user}: no matching entries in passwd file.`] };
  if (!app) return { ...res, kind: 'exit', logs: [] };

  // Does the command start the app?
  const starts = (app.start || []).some((s) => cmdline.includes(s));
  if (/^(echo|ls|cat|pwd|whoami|env|id|uname|node -v|python --version)\b/.test(argv.filter((a) => a !== '/bin/sh' && a !== '-c').join(' '))) {
    const rest = argv.filter((a) => a !== '/bin/sh' && a !== '-c').join(' ');
    return { ...res, kind: 'exit', logs: [rest.startsWith('echo') ? rest.slice(5) : rest.startsWith('whoami') ? cfg.user : rest.startsWith('pwd') ? cfg.workdir : `(${rest})`] };
  }
  if (!starts) return { ...res, kind: 'crash', logs: [`sh: ${argv[argv.length - 1] || argv[0]}: not found  (the CMD does not start the app; expected something like ${app.start[0]})`] };
  if (app.lang === 'node' || app.lang === 'python') {
    const rt = app.lang === 'node' ? 'node' : 'python';
    if (!facts.runtimes.includes(rt)) return { ...res, kind: 'crash', logs: [`exec: "${rt}": executable file not found in $PATH  (the final image has no ${rt === 'node' ? 'Node.js' : 'Python'})`] };
  }
  // Entry file must be in the image.
  if (app.entry) {
    const entryArg = argv.find((a) => a.endsWith(app.entry.split('/').pop()));
    const want = entryArg ? (entryArg.startsWith('/') ? entryArg : `${cfg.workdir === '/' ? '' : cfg.workdir}/${entryArg}`) : `${cfg.workdir === '/' ? '' : cfg.workdir}/${app.entry}`;
    if (!image.fs[want] && !Object.keys(image.fs).some((p) => want.startsWith(`${p}/`) && image.fs[p].kind === 'source')) {
      if (app.lang === 'node') return { ...res, kind: 'crash', logs: ['node:internal/modules/cjs/loader:1228', '  throw err;', '  ^', '', `Error: Cannot find module '${want}'`, `    (is the code copied into ${cfg.workdir}? is WORKDIR set?)`] };
      if (app.lang === 'python') return { ...res, kind: 'crash', logs: [`python: can't open file '${want}': [Errno 2] No such file or directory`] };
      return { ...res, kind: 'crash', logs: [`exec ${want}: no such file or directory`] };
    }
  }
  if (app.binary) {
    const b = argv.find((a) => a.startsWith('/') && image.fs[a]?.kind === 'binary') || argv.map((a) => `${cfg.workdir === '/' ? '' : cfg.workdir}/${a.replace(/^\.\//, '')}`).find((p) => image.fs[p]?.kind === 'binary');
    if (!b) return { ...res, kind: 'crash', logs: [`exec ${argv[0]}: no such file or directory  (copy the compiled binary into the final stage)`] };
  }
  if (app.needsDeps) {
    if (image.hostNodeModules && !image.deps && app.lang === 'node') return { ...res, kind: 'crash', logs: ['Error: invalid ELF header', '    at Module._extensions..node (node:internal/modules/cjs/loader)', '  (node_modules was copied from a Mac/Windows laptop: install inside the image with RUN npm ci, and add node_modules to .dockerignore)'] };
    if (!image.deps) {
      if (app.lang === 'node') return { ...res, kind: 'crash', logs: ['node:internal/modules/cjs/loader:1228', `Error: Cannot find module '${app.depName || 'express'}'`, 'Require stack:', `- ${cfg.workdir}/${app.entry}`, '  (dependencies were never installed in the image: RUN npm ci)'] };
      return { ...res, kind: 'crash', logs: ['Traceback (most recent call last):', `  File "${cfg.workdir}/${app.entry}", line 1, in <module>`, `ModuleNotFoundError: No module named '${app.depName || 'flask'}'`, '  (RUN pip install -r requirements.txt)'] };
    }
  }
  if (app.static) {
    const root = '/usr/share/nginx/html';
    if (!Object.keys(image.fs).some((p) => p.startsWith(root) && (image.fs[p].kind === 'build' || p.endsWith('index.html')))) return { ...res, kind: 'web', port: 80, banner: '<h1>Welcome to nginx!</h1>', logs: ['nginx: start worker processes'], wrongContent: true };
  }
  const port = app.portEnv && cfg.env[app.portEnv] ? parseInt(cfg.env[app.portEnv], 10) : app.port;
  return { ...res, kind: 'web', port, banner: app.banner, health: app.health, logs: (app.logs || [`listening on :${port}`]).map((l) => l.replace('{port}', port)) };
}
