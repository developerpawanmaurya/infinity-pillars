// docker compose: reads compose.yaml from the level's files, validates it the
// way Compose does (unknown keys, undeclared volumes, health conditions) and
// starts the services in dependency order on a project network.
import { parseYaml, YamlError } from './yaml.js';
import { didYouMean } from './dockerfile.js';
import { createContainer, startContainer, findContainer, dockerCli } from './docker.js';
import { line, err, ok, dim, warn, table, parseFlags } from './util.js';

const PROJECT = 'harbor';
const SERVICE_KEYS = ['image', 'build', 'ports', 'environment', 'env_file', 'depends_on', 'volumes', 'healthcheck', 'networks', 'restart', 'deploy', 'command', 'container_name', 'expose', 'working_dir', 'user', 'labels', 'entrypoint', 'profiles', 'mem_limit', 'cpus', 'stop_grace_period', 'secrets', 'configs'];
const TOP_KEYS = ['services', 'volumes', 'networks', 'version', 'name', 'secrets', 'configs'];

export function composeFile(w) {
  return ['compose.yaml', 'compose.yml', 'docker-compose.yml', 'docker-compose.yaml'].find((f) => w.files[f] !== undefined);
}

// Parses and validates. Returns { doc, errors: [{msg, line}], warnings }
export function loadCompose(w) {
  const file = composeFile(w);
  if (!file) return { errors: [{ msg: 'no configuration file provided: not found (create compose.yaml)' }] };
  let doc;
  try { doc = parseYaml(w.files[file]); } catch (e) {
    if (e instanceof YamlError) return { errors: [{ msg: `yaml: ${e.message}`, line: e.line }], file };
    throw e;
  }
  const errors = [];
  const warnings = [];
  if (!doc || typeof doc !== 'object') return { errors: [{ msg: 'the compose file is empty: it needs a services: section' }], file };
  for (const k of Object.keys(doc)) if (!TOP_KEYS.includes(k)) { const dm = didYouMean(k, TOP_KEYS); errors.push({ msg: `(root) additional property ${k} not allowed${dm ? ` (did you mean ${dm}?)` : ''}` }); }
  if (doc.version !== undefined) warnings.push(`${file}: the attribute \`version\` is obsolete, it will be ignored, please remove it to avoid potential confusion`);
  if (!doc.services || typeof doc.services !== 'object') { errors.push({ msg: 'services must be a mapping (add a services: section)' }); return { doc, errors, warnings, file }; }
  const volumes = doc.volumes || {};
  const networks = doc.networks || {};
  for (const [name, s] of Object.entries(doc.services)) {
    if (!s || typeof s !== 'object') { errors.push({ msg: `services.${name} must be a mapping` }); continue; }
    for (const k of Object.keys(s)) if (!SERVICE_KEYS.includes(k)) { const dm = didYouMean(k, SERVICE_KEYS); errors.push({ msg: `services.${name} additional property ${k} not allowed${dm ? ` (did you mean ${dm}?)` : ''}` }); }
    if (!s.image && !s.build) errors.push({ msg: `service "${name}" has neither an image nor a build context specified: invalid compose project` });
    for (const v of s.volumes || []) {
      const src = typeof v === 'string' ? v.split(':')[0] : v.source;
      if (src && !/^[./~$]/.test(src) && typeof v === 'string' && v.includes(':') && !(src in volumes)) errors.push({ msg: `service "${name}" refers to undefined volume ${src}: invalid compose project (declare it under the top-level volumes:)` });
    }
    const nets = Array.isArray(s.networks) ? s.networks : Object.keys(s.networks || {});
    for (const n of nets) if (!(n in networks) && n !== 'default') errors.push({ msg: `service "${name}" refers to undefined network ${n}: invalid compose project` });
    const deps = Array.isArray(s.depends_on) ? s.depends_on : Object.keys(s.depends_on || {});
    for (const d of deps) if (!doc.services[d]) errors.push({ msg: `service "${name}" depends on undefined service "${d}": invalid compose project` });
    if (s.ports && !Array.isArray(s.ports)) errors.push({ msg: `services.${name}.ports must be a list (each item starts with "- ")` });
    if (s.environment && typeof s.environment !== 'object') errors.push({ msg: `services.${name}.environment must be a mapping or a list` });
    if (s.healthcheck && !s.healthcheck.test) errors.push({ msg: `services.${name}.healthcheck needs a test, e.g. test: ["CMD", "pg_isready"]` });
  }
  return { doc, errors, warnings, file };
}

export function envOf(s) {
  const env = {};
  if (Array.isArray(s.environment)) for (const e of s.environment) { const i = String(e).indexOf('='); if (i > 0) env[e.slice(0, i)] = e.slice(i + 1); }
  else if (s.environment) for (const [k, v] of Object.entries(s.environment)) env[k] = v === null ? '' : String(v);
  return env;
}

function depsOf(s) {
  if (!s.depends_on) return [];
  if (Array.isArray(s.depends_on)) return s.depends_on.map((n) => ({ name: n, condition: 'service_started' }));
  return Object.entries(s.depends_on).map(([n, v]) => ({ name: n, condition: v?.condition || 'service_started' }));
}

function order(services) {
  const out = [];
  const seen = new Set();
  const visit = (n, stack = []) => {
    if (seen.has(n)) return;
    if (stack.includes(n)) throw new Error(`dependency cycle detected: ${[...stack, n].join(' -> ')}`);
    for (const d of depsOf(services[n] || {})) visit(d.name, [...stack, n]);
    seen.add(n);
    out.push(n);
  };
  Object.keys(services).forEach((n) => visit(n));
  return out;
}

const healthText = (hc) => {
  if (!hc) return null;
  const t = hc.test;
  if (Array.isArray(t)) return t.filter((x) => x !== 'CMD' && x !== 'CMD-SHELL').join(' ');
  return String(t);
};

function composeUp(w, args, out) {
  const { flags, pos } = parseFlags(args, { valueFlags: new Set(['scale']), aliases: { d: 'detach' }, multi: new Set(['scale']) });
  const { doc, errors, warnings } = loadCompose(w);
  (warnings || []).forEach((x) => out.push(warn(`WARN[0000] ${x}`)));
  if (errors.length) { errors.forEach((e) => out.push(err(e.line ? `${e.msg}` : e.msg))); w.composeErrors = errors; return; }
  w.composeErrors = [];
  const scale = {};
  for (const s of flags.scale || []) { const [n, c] = String(s).split('='); scale[n] = parseInt(c, 10); }
  let names;
  try { names = order(doc.services); } catch (e) { out.push(err(e.message)); return; }
  if (pos.length) names = names.filter((n) => pos.includes(n) || pos.some((p) => depsOf(doc.services[p] || {}).some((d) => d.name === n)));
  // Networks
  const netNames = ['default', ...Object.keys(doc.networks || {})];
  for (const n of netNames) {
    const full = `${PROJECT}_${n}`;
    if (!w.networks[full]) { w.networks[full] = { name: full, driver: 'bridge', compose: true }; out.push(ok(` ✔ Network ${full}  Created`)); }
  }
  for (const v of Object.keys(doc.volumes || {})) {
    const full = `${PROJECT}_${v}`;
    if (!w.volumes[full]) { w.volumes[full] = { name: full, data: {}, created: w.seq, compose: true }; out.push(ok(` ✔ Volume "${full}"  Created`)); }
  }
  for (const name of names) {
    const s = doc.services[name];
    // Build if needed.
    let imageRef = s.image;
    if (s.build) {
      imageRef = s.image || `${PROJECT}-${name}`;
      const needBuild = flags.build || !w.images[`${imageRef}:latest`] && !w.images[imageRef];
      if (needBuild) {
        const ctx = typeof s.build === 'string' ? s.build : s.build.context || '.';
        const df = typeof s.build === 'object' && s.build.dockerfile ? ['-f', s.build.dockerfile] : [];
        const bout = [];
        dockerCli(w, ['build', '-t', imageRef, ...df, ctx], bout);
        const failed = bout.some((l) => l.c === 'err');
        bout.filter((l) => l.c === 'err' || l.c === 'ok').forEach((l) => out.push(l));
        if (failed) { out.push(err(`failed to solve: service "${name}" failed to build`)); return; }
        out.push(ok(` ✔ Service ${name}  Built`));
      }
    }
    // Dependency conditions.
    for (const d of depsOf(s)) {
      const dc = w.containers.find((c) => c.labels.project === PROJECT && c.labels.service === d.name);
      if (!dc) continue;
      if (d.condition === 'service_healthy') {
        if (!dc.healthcheck && !w.images[dc.image]?.built?.config.healthcheck) { out.push(err(`dependency failed to start: container ${dc.name} has no healthcheck configured`)); return; }
        if (dc.health?.status !== 'healthy') { out.push(err(`dependency failed to start: container ${dc.name} is unhealthy`)); if (dc.health?.log) out.push(dim(`  (${dc.health.log})`)); return; }
        out.push(ok(` ✔ Container ${dc.name}  Healthy`));
      }
      if (d.condition === 'service_completed_successfully' && !(dc.status === 'exited' && dc.exitCode === 0)) { out.push(err(`service "${d.name}" didn't complete successfully`)); return; }
    }
    const replicas = scale[name] ?? s.deploy?.replicas ?? 1;
    const env = envOf(s);
    const ports = (s.ports || []).map((p) => {
      if (typeof p === 'number') return { cont: p, host: null };
      if (typeof p === 'object') return { host: parseInt(p.published, 10), cont: parseInt(p.target, 10) };
      const parts = String(p).split(':');
      return parts.length === 1 ? { cont: parseInt(parts[0], 10), host: null } : { host: parseInt(parts[parts.length - 2], 10), cont: parseInt(parts[parts.length - 1], 10) };
    });
    const mounts = (s.volumes || []).map((v) => {
      const [src, target] = typeof v === 'string' ? v.split(':') : [v.source, v.target];
      if (/^[./~$]/.test(src)) return { type: 'bind', source: src, target };
      return { type: 'volume', source: `${PROJECT}_${src}`, target };
    });
    const nets = Array.isArray(s.networks) ? s.networks : s.networks ? Object.keys(s.networks) : ['default'];
    const existing = w.containers.filter((c) => c.labels.project === PROJECT && c.labels.service === name);
    for (let i = 1; i <= Math.max(replicas, existing.length); i += 1) {
      const cname = s.container_name || `${PROJECT}-${name}-${i}`;
      let c = findContainer(w, cname);
      if (i > replicas) { if (c) { w.containers = w.containers.filter((x) => x !== c); out.push(dim(` ✔ Container ${cname}  Removed`)); } continue; }
      const sig = JSON.stringify({ imageRef, env, ports, mounts, nets, cmd: s.command, hc: s.healthcheck, img: w.images[imageRef.includes(':') ? imageRef : `${imageRef}:latest`]?.id });
      if (c && c.composeSig === sig && c.status === 'running') { out.push(dim(` ✔ Container ${cname}  Running`)); continue; }
      if (c) w.containers = w.containers.filter((x) => x !== c);
      const cout = [];
      c = createContainer(w, {
        imageRef,
        name: cname,
        ports,
        env,
        mounts,
        network: `${PROJECT}_${nets[0]}`,
        restart: s.restart || 'no',
        cmd: s.command ? (Array.isArray(s.command) ? s.command : String(s.command).split(' ')) : null,
        labels: { project: PROJECT, service: name },
        healthcheck: s.healthcheck ? { cmd: healthText(s.healthcheck) } : null,
        aliases: [name],
        quietPull: true,
      }, cout);
      if (!c) { cout.forEach((l) => out.push(l)); return; }
      c.networks = nets.map((n) => `${PROJECT}_${n}`);
      c.composeSig = sig;
      const b = startContainer(w, c);
      out.push(b.kind === 'crash' ? err(` ✘ Container ${cname}  Exited (1)`) : ok(` ✔ Container ${cname}  Started`));
    }
  }
  w.stats.composeUps += 1;
  if (!flags.detach) out.push(dim('(attached: in a real terminal logs would stream here. Use -d to run in the background.)'));
}

function composeDown(w, args, out) {
  const { flags } = parseFlags(args, { valueFlags: new Set(['rmi']), aliases: { v: 'volumes' } });
  const mine = w.containers.filter((c) => c.labels.project === PROJECT);
  mine.forEach((c) => out.push(ok(` ✔ Container ${c.name}  Removed`)));
  w.containers = w.containers.filter((c) => c.labels.project !== PROJECT);
  for (const n of Object.keys(w.networks)) if (w.networks[n].compose) { delete w.networks[n]; out.push(ok(` ✔ Network ${n}  Removed`)); }
  if (flags.volumes) for (const v of Object.keys(w.volumes)) if (w.volumes[v].compose) { delete w.volumes[v]; out.push(ok(` ✔ Volume ${v}  Removed`)); }
  w.stats.composeDowns += 1;
}

export function composeCli(w, args, out) {
  const [sub, ...rest] = args;
  const mine = () => w.containers.filter((c) => c.labels.project === PROJECT);
  switch (sub) {
    case 'up': return composeUp(w, rest, out);
    case 'down': return composeDown(w, rest, out);
    case 'ps': {
      out.push(...table(['NAME', 'IMAGE', 'SERVICE', 'STATUS', 'PORTS'], mine().map((c) => [c.name, c.image.replace(/:latest$/, ''), c.labels.service, c.status === 'running' ? `Up${c.health ? ` (${c.health.status})` : ''}` : c.status === 'restarting' ? 'Restarting' : `Exited (${c.exitCode})`, c.ports.map((p) => `0.0.0.0:${p.host}->${p.cont}/tcp`).join(', ')])));
      return undefined;
    }
    case 'logs': {
      const { pos } = parseFlags(rest, { valueFlags: new Set(['tail']), aliases: { f: 'follow' } });
      const list = mine().filter((c) => !pos.length || pos.includes(c.labels.service));
      for (const c of list) c.logs.forEach((l) => out.push(line(`${c.labels.service}-${c.name.split('-').pop()}  | ${l}`)));
      if (!list.length) out.push(dim('(no containers: run docker compose up -d first)'));
      w.flags.logsRead = w.flags.logsRead || {};
      list.forEach((c) => { w.flags.logsRead[c.name] = true; w.flags.logsRead[c.labels.service] = true; });
      return undefined;
    }
    case 'exec': {
      const svc = rest.find((a) => !a.startsWith('-'));
      const c = mine().find((x) => x.labels.service === svc);
      if (!c) { out.push(err(`service "${svc}" is not running`)); return undefined; }
      const idx = rest.indexOf(svc);
      return dockerCli(w, ['exec', c.name, ...rest.slice(idx + 1)], out);
    }
    case 'restart': case 'stop': case 'start': {
      const list = mine().filter((c) => !rest.length || rest.includes(c.labels.service));
      return dockerCli(w, [sub, ...list.map((c) => c.name)], out);
    }
    case 'build': {
      const { doc, errors } = loadCompose(w);
      if (errors.length) { errors.forEach((e) => out.push(err(e.msg))); return undefined; }
      for (const [name, s] of Object.entries(doc.services)) if (s.build) dockerCli(w, ['build', '-t', s.image || `${PROJECT}-${name}`, '.'], out);
      return undefined;
    }
    case 'config': {
      const { doc, errors, warnings } = loadCompose(w);
      (warnings || []).forEach((x) => out.push(warn(x)));
      if (errors.length) { errors.forEach((e) => out.push(err(e.msg))); return undefined; }
      out.push(ok(`✔ ${Object.keys(doc.services).length} service(s) valid: ${Object.keys(doc.services).join(', ')}`));
      return undefined;
    }
    default:
      out.push(err(`unknown docker compose command: ${sub || ''}`), dim('Try: up -d, down, ps, logs, exec, restart, build, config'));
      return undefined;
  }
}
