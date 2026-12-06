// Traffic simulator. Pure functions, no React, so the level test script can
// run it in Node. Each tick is one second of the launch: users send static,
// read and write requests, every component serves what it can, overloaded or
// dead components drop requests, and we keep a latency distribution of every
// request that made it.
import {
  TYPES, FLOW_ORDER, INTERNET_MS, OCEAN_MS, CROSS_REGION_MS, WRITE_UNITS, WORKER_RATE,
  defaultCfg, canConnect, nodeCost,
} from './catalog.js';

const KINDS = ['static', 'read', 'write'];

// ── latency distributions: Map<latencyMs, requestsPerSecond> ──
function dAdd(target, src, scale = 1, add = 0) {
  if (scale <= 0) return;
  for (const [lat, w] of src) {
    const k = Math.round((lat + add) / 2) * 2;
    target.set(k, (target.get(k) || 0) + w * scale);
  }
}
const dTotal = (d) => { let s = 0; for (const w of d.values()) s += w; return s; };
const dOf = (lat, w) => new Map([[lat, w]]);

export function percentile(dist, p) {
  const entries = [...dist.entries()].filter(([, w]) => w > 1e-9).sort((a, b) => a[0] - b[0]);
  const total = entries.reduce((s, [, w]) => s + w, 0);
  if (!total) return 0;
  let acc = 0;
  for (const [lat, w] of entries) {
    acc += w;
    if (acc >= total * p - 1e-9) return lat;
  }
  return entries[entries.length - 1][0];
}

// Queueing-style slowdown: fine when idle, slower when busy, terrible when overloaded.
export const latencyAt = (base, u) => (u <= 1 ? base * (1 + 1.5 * u * u) : Math.min(3000, base * (2.5 + (u - 1) * 15)));

const SHARD_HOT = { user_id: 0, country: 0.45, created_at: 0.7 };
export const hotShare = (cfg) => Math.max(1 / (cfg.shards || 1), SHARD_HOT[cfg.shardKey || 'user_id'] && (cfg.shards || 1) > 1 ? SHARD_HOT[cfg.shardKey] : 0);

export function trafficAt(level, t) {
  const T = level.traffic;
  const D = level.duration || 40;
  let f = 1;
  if (T.shape === 'ramp') f = 0.35 + 0.65 * Math.min(1, t / (D * 0.6));
  if (T.shape === 'wave') f = 0.8 + 0.2 * Math.sin((t / D) * Math.PI * 3);
  for (const e of level.events || []) {
    // spikes build over a few seconds, like a post going viral
    if (e.kind === 'spike' && t >= e.at && t < e.at + e.dur) f *= 1 + (e.mult - 1) * Math.min(1, (t - e.at + 1) / (e.rise || 1));
  }
  return T.peak * f;
}

export function normalizeGraph(graph) {
  const nodes = graph.nodes.map((n) => ({ ...n, cfg: { ...defaultCfg(n.type), ...(n.cfg || {}) } }));
  const ids = new Set(nodes.map((n) => n.id));
  const type = Object.fromEntries(nodes.map((n) => [n.id, n.type]));
  const seen = new Set();
  const edges = graph.edges.filter(([a, b]) => {
    const k = `${a}>${b}`;
    if (seen.has(k) || !ids.has(a) || !ids.has(b) || a === b || !canConnect(type[a], type[b])) return false;
    seen.add(k);
    return true;
  });
  return { nodes, edges };
}

export function createSim(rawGraph, level, { preview = false } = {}) {
  const graph = normalizeGraph(rawGraph);
  const nodes = [...graph.nodes].sort((a, b) => FLOW_ORDER.indexOf(a.type) - FLOW_ORDER.indexOf(b.type));
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const outs = Object.fromEntries(nodes.map((n) => [n.id, []]));
  const ins = Object.fromEntries(nodes.map((n) => [n.id, []]));
  for (const [a, b] of graph.edges) { outs[a].push(byId[b]); ins[b].push(byId[a]); }
  const regions = level.traffic.regions || { us: 1 };
  const mix = level.traffic.mix;
  const bots = level.traffic.bots || 0;
  const D = level.duration || 40;
  const viaLB = (n) => ins[n.id].some((s) => s.type === 'lb');
  const regionOf = (n) => (TYPES[n.type].regional ? n.cfg.region : null);
  const cross = (a, b) => (regionOf(a) && regionOf(b) && regionOf(a) !== regionOf(b) ? CROSS_REGION_MS : 0);

  const state = { backlog: {}, scale: {}, pending: {}, quiet: {}, prevU: {} };
  for (const n of nodes) {
    if (n.type === 'queue') state.backlog[n.id] = 0;
    if (n.type === 'app') state.scale[n.id] = preview && n.cfg.autoscale ? n.cfg.max : n.cfg.count; // a preview shows the fleet fully grown
  }

  function step(t) {
    // ── chaos for this second ──
    const dead = {};
    const killed = {}; // app instances lost
    let partition = false;
    for (const e of level.events || []) {
      const on = t >= e.at && t < e.at + (e.dur ?? Infinity);
      if (e.kind === 'partition' && on) partition = true;
      if (e.kind !== 'kill' || !on) continue;
      if (e.region) {
        for (const n of nodes) {
          if (regionOf(n) !== e.region) continue;
          const standby = n.type === 'db' && n.cfg.failover && outs[n.id].some((r) => r.type === 'replica' && regionOf(r) !== e.region);
          if (!standby || t < e.at + 3) dead[n.id] = true; // a replica in the other region takes over
        }
        continue;
      }
      const victim = e.id ? byId[e.id] : nodes.find((n) => n.type === e.type);
      if (!victim) continue;
      if (victim.type === 'app') killed[victim.id] = (killed[victim.id] || 0) + (e.count || 1);
      else if (victim.type === 'db' && victim.cfg.failover && outs[victim.id].some((r) => r.type === 'replica')) {
        if (t < e.at + 3) dead[victim.id] = true; // a replica is promoted after ~3 s
      } else dead[victim.id] = true;
    }
    const instances = (n) => {
      const total = n.cfg.autoscale && viaLB(n) ? state.scale[n.id] : n.cfg.count;
      const alive = Math.max(0, total - (killed[n.id] || 0));
      return viaLB(n) ? alive : Math.min(1, alive);
    };
    const alive = (n) => !dead[n.id] && (n.type !== 'app' || instances(n) > 0);
    const primaryOf = (rep) => ins[rep.id].find((s) => s.type === 'db');
    const replicating = (rep) => { const p = primaryOf(rep); return !!p && !dead[p.id]; };

    const offered = trafficAt(level, t);
    const res = {
      t, offered, served: 0, errors: 0, blocked: 0, reads: 0, stale: 0, delay: 0, cost: 0,
      dist: new Map(), reasons: {}, nodes: {}, edges: {},
    };
    const err = (amt, why) => { if (amt <= 1e-9) return; res.errors += amt; res.reasons[why] = (res.reasons[why] || 0) + amt; };
    const serve = (dist, scale, add, kind) => {
      if (scale <= 0) return;
      dAdd(res.dist, dist, scale, add);
      const amt = dTotal(dist) * scale;
      res.served += amt;
      if (kind === 'read') res.reads += amt;
    };
    const inbox = {};
    const box = (id) => (inbox[id] ||= { static: new Map(), read: new Map(), write: new Map(), async: {} });
    const flow = (a, b, kind, amt) => {
      const k = `${a.id}>${b.id}`;
      const e = (res.edges[k] ||= { static: 0, read: 0, write: 0, async: 0 });
      e[kind] += amt;
    };
    const send = (from, to, kind, dist, scale, add) => {
      if (scale <= 0) return;
      dAdd(box(to.id)[kind], dist, scale, add);
      flow(from, to, kind, dTotal(dist) * scale);
    };
    const mark = (n, info) => { res.nodes[n.id] = { u: 0, drop: 0, down: false, ...info }; };
    const backToQueue = (srcs, frac) => { for (const [q, a] of Object.entries(srcs)) state.backlog[q] += a * frac; };

    // reads leaving an app server or a cache toward data stores
    const readCap = (n) => TYPES[n.type].sizes[n.cfg.size].cap * (n.type === 'db' ? n.cfg.shards || 1 : n.cfg.count || 1);
    function readsToData(from, dist, scale, add, noun) {
      const total = dTotal(dist) * scale;
      if (total <= 1e-9) return;
      // read/write split: with replicas attached, reads go to them and the primary keeps its strength for writes
      const reps = outs[from.id].filter((x) => x.type === 'replica' && alive(x));
      const cands = outs[from.id].filter((x) => x.type === 'db' || x.type === 'replica');
      const live = reps.length ? reps : cands.filter(alive);
      if (!cands.length) return err(total, `${noun} have no database to read from`);
      if (!live.length) return err(total, 'The database is down');
      const capSum = live.reduce((s, x) => s + readCap(x), 0);
      for (const x of live) send(from, x, 'read', dist, (scale * readCap(x)) / capSum, add + cross(from, x));
    }
    function routeReads(from, dist, scale, add) {
      const caches = outs[from.id].filter((x) => x.type === 'cache');
      const live = caches.filter(alive);
      if (live.length) { for (const c of live) send(from, c, 'read', dist, scale / live.length, add + cross(from, c)); return; }
      readsToData(from, dist, scale, add, 'Reads');
    }
    function routeWrites(from, dist, scale, add) {
      const total = dTotal(dist) * scale;
      if (total <= 1e-9) return;
      const queues = outs[from.id].filter((x) => x.type === 'queue' && alive(x));
      if (queues.length) { for (const q of queues) send(from, q, 'write', dist, scale / queues.length, add + cross(from, q)); return; }
      const dbs = outs[from.id].filter((x) => x.type === 'db');
      const live = dbs.filter(alive);
      if (!dbs.length) {
        const reps = outs[from.id].some((x) => x.type === 'replica');
        return err(total, reps ? 'Writes sent to a read replica, which is read-only' : 'Writes have no database to go to');
      }
      if (!live.length) return err(total, 'The primary database is down, so writes fail');
      for (const x of live) send(from, x, 'write', dist, scale / live.length, add + cross(from, x));
    }
    const forwardEven = (from, targets, dist, kind, scale, add, deadWhy) => {
      const total = dTotal(dist) * scale;
      if (total <= 1e-9) return;
      const live = targets.filter(alive);
      if (!targets.length) return err(total, `${TYPES[from.type].label} is not connected to anything`);
      if (!live.length) return err(total, deadWhy);
      for (const x of live) send(from, x, kind, dist, scale / live.length, add + cross(from, x));
    };

    for (const n of nodes) {
      const b = box(n.id);
      const inTotal = dTotal(b.static) + dTotal(b.read) + dTotal(b.write);
      const T = TYPES[n.type];

      if (n.type === 'users') {
        for (const kind of KINDS) {
          const amt = offered * mix[kind];
          if (amt <= 0) continue;
          let cands = outs[n.id];
          const cdns = cands.filter((x) => x.type === 'cdn');
          if (kind === 'static' && cdns.length) {
            for (const c of cdns) send(n, c, 'static', dOf(0, amt / cdns.length), 1, 0);
            continue;
          }
          cands = cands.filter((x) => x.type !== 'cdn');
          if (!cands.length) { err(amt, `Users have no way to reach Glimmer${kind === 'static' ? '' : ` for ${kind}s`}`); continue; }
          const share = amt / cands.length;
          for (const c of cands) {
            if (!alive(c)) { err(share, `Users are still being sent to a ${TYPES[c.type].label.toLowerCase()} that is down`); continue; }
            if (c.type === 'geo') { send(n, c, kind, dOf(0, share), 1, 0); continue; }
            const d = new Map();
            for (const [r, f] of Object.entries(regions)) dAdd(d, dOf(INTERNET_MS + (regionOf(c) && r !== regionOf(c) ? OCEAN_MS : 0), share * f));
            send(n, c, kind, d, 1, 0);
          }
        }
        mark(n, {});
        continue;
      }

      if (n.type === 'geo') {
        for (const kind of KINDS) {
          const amt = dTotal(b[kind]);
          if (amt <= 1e-9) continue;
          const live = outs[n.id].filter(alive);
          if (!outs[n.id].length) { err(amt, 'Geo DNS is not connected to any region'); continue; }
          if (!live.length) { err(amt, 'Every region is down'); continue; }
          for (const [r, f] of Object.entries(regions)) {
            const near = live.filter((x) => regionOf(x) === r);
            const pick = near.length ? near : live;
            const extra = near.length ? 0 : OCEAN_MS;
            for (const x of pick) send(n, x, kind, b[kind], f / pick.length, INTERNET_MS + extra);
          }
        }
        mark(n, {});
        continue;
      }

      if (n.type === 'cdn') {
        serve(b.static, 1, T.latency, 'static');
        mark(n, { load: dTotal(b.static) });
        continue;
      }

      if (n.type === 'ratelimit') {
        if (!alive(n)) { err(inTotal, 'Rate limiter is down'); mark(n, { down: true }); continue; }
        const lim = n.cfg.limit;
        const blockBots = lim === 'off' ? 0 : lim === 'balanced' ? 0.9 * bots : bots;
        const blockReal = lim === 'strict' ? 0.06 * (1 - bots) : 0;
        res.blocked += inTotal * blockBots;
        err(inTotal * blockReal, 'The strict rate limit is blocking real users');
        const pass = 1 - blockBots - blockReal;
        const u = (inTotal * pass) / T.cap;
        for (const kind of KINDS) forwardEven(n, outs[n.id], b[kind], kind, pass, T.latency, 'Everything behind the rate limiter is down');
        mark(n, { u, load: inTotal });
        continue;
      }

      if (n.type === 'lb') {
        if (!alive(n)) { err(inTotal, 'Load balancer is down'); mark(n, { down: true }); continue; }
        const u = inTotal / T.cap;
        const drop = u > 1 ? 1 - 1 / u : 0;
        err(inTotal * drop, 'Load balancer overloaded');
        const apps = outs[n.id];
        const live = apps.filter(alive);
        const capOf = (a) => TYPES.app.sizes[a.cfg.size].cap * instances(a);
        const capSum = live.reduce((s, a) => s + capOf(a), 0);
        for (const kind of KINDS) {
          const amt = dTotal(b[kind]) * (1 - drop);
          if (amt <= 1e-9) continue;
          if (!apps.length) { err(amt, 'Load balancer has no servers behind it'); continue; }
          if (!live.length) { err(amt, 'Every server behind the load balancer is down'); continue; }
          for (const a of live) send(n, a, kind, b[kind], ((1 - drop) * capOf(a)) / capSum, T.latency + cross(n, a));
        }
        mark(n, { u, load: inTotal });
        continue;
      }

      if (n.type === 'app') {
        const inst = instances(n);
        if (!alive(n)) { err(inTotal, 'App server is down'); mark(n, { down: true, inst: 0 }); continue; }
        const cap = T.sizes[n.cfg.size].cap * inst;
        const load = inTotal;
        const u = load / cap;
        const drop = u > 1 ? 1 - 1 / u : 0;
        err(inTotal * drop, 'App servers overloaded');
        const lat = latencyAt(T.latency, u);
        serve(b.static, 1 - drop, lat, 'static');
        routeReads(n, b.read, 1 - drop, lat);
        routeWrites(n, b.write, 1 - drop, lat);
        mark(n, { u, drop, load, inst, wasted: !viaLB(n) && n.cfg.count > 1 });
        // autoscaling decides for the next second
        if (n.cfg.autoscale && viaLB(n)) {
          const per = T.sizes[n.cfg.size].cap;
          const want = Math.max(n.cfg.count, Math.min(n.cfg.max, Math.ceil(load / (per * 0.6))));
          const cur = state.scale[n.id];
          const p = state.pending[n.id];
          if (p) {
            p.to = Math.max(p.to, want);
            if (t + 1 >= p.at) { state.scale[n.id] = Math.max(cur, p.to); delete state.pending[n.id]; }
          } else if (want > cur) state.pending[n.id] = { at: t + 2, to: want }; // new servers take ~2 s to boot
          else if (want < cur) {
            state.quiet[n.id] = (state.quiet[n.id] || 0) + 1;
            if (state.quiet[n.id] >= 5) { state.scale[n.id] = Math.max(want, cur - 2); state.quiet[n.id] = 0; }
          } else state.quiet[n.id] = 0;
        }
        continue;
      }

      if (n.type === 'queue') {
        const w = dTotal(b.write);
        if (!alive(n)) { err(w, 'Message queue is down'); mark(n, { down: true }); continue; }
        serve(b.write, 1, T.latency, 'write');
        state.backlog[n.id] += w;
        if (state.backlog[n.id] > T.maxBacklog) { err(state.backlog[n.id] - T.maxBacklog, 'Message queue is full'); state.backlog[n.id] = T.maxBacklog; }
        const workers = outs[n.id].filter(alive);
        const cap = workers.reduce((s, x) => s + x.cfg.count * WORKER_RATE, 0);
        const pulled = Math.min(state.backlog[n.id], cap);
        state.backlog[n.id] -= pulled;
        for (const x of workers) {
          const amt = (pulled * x.cfg.count * WORKER_RATE) / cap;
          const a = box(x.id).async;
          a[n.id] = (a[n.id] || 0) + amt;
          flow(n, x, 'async', amt);
        }
        const backlog = state.backlog[n.id];
        const delay = backlog <= 1 ? 0 : cap > 0 ? backlog / cap : Infinity;
        res.delay = Math.max(res.delay, delay);
        mark(n, { u: backlog / T.maxBacklog, load: w, backlog, delay });
        continue;
      }

      if (n.type === 'worker') {
        const srcs = b.async;
        const total = Object.values(srcs).reduce((s, a) => s + a, 0);
        const dbs = outs[n.id].filter(alive);
        if (!alive(n) || !dbs.length) { backToQueue(srcs, 1); mark(n, { down: !alive(n), load: 0 }); continue; }
        for (const d of dbs) {
          const a = box(d.id).async;
          for (const [q, amt] of Object.entries(srcs)) a[q] = (a[q] || 0) + amt / dbs.length;
          flow(n, d, 'async', total / dbs.length);
        }
        mark(n, { u: total / (n.cfg.count * WORKER_RATE), load: total });
        continue;
      }

      if (n.type === 'cache') {
        const r = dTotal(b.read);
        if (!alive(n)) { err(r, 'Cache is down'); mark(n, { down: true }); continue; }
        const u = r / T.cap;
        const drop = u > 1 ? 1 - 1 / u : 0;
        err(r * drop, 'Cache overloaded');
        const hit = T.sizes[n.cfg.size].hit;
        serve(b.read, (1 - drop) * hit, T.latency, 'read');
        readsToData(n, b.read, (1 - drop) * (1 - hit), T.latency, 'Cache misses');
        mark(n, { u, load: r, hit });
        continue;
      }

      if (n.type === 'db') {
        const asyncTotal = Object.values(b.async).reduce((s, a) => s + a, 0);
        const r = dTotal(b.read);
        const w = dTotal(b.write);
        if (!alive(n)) {
          err(r + w, 'The primary database is down');
          backToQueue(b.async, 1);
          mark(n, { down: true });
          continue;
        }
        const load = r + WRITE_UNITS * (w + asyncTotal);
        const u = (load * hotShare(n.cfg)) / T.sizes[n.cfg.size].cap;
        state.prevU[n.id] = u;
        const drop = u > 1 ? 1 - 1 / u : 0;
        err((r + w) * drop, (n.cfg.shards || 1) > 1 && hotShare(n.cfg) > 1 / n.cfg.shards ? 'One hot shard is overloaded (bad shard key)' : 'Database overloaded');
        backToQueue(b.async, drop);
        const lat = latencyAt(T.latency, u);
        serve(b.read, 1 - drop, lat, 'read');
        const reps = outs[n.id].filter((x) => x.type === 'replica');
        let writeLat = lat;
        let writeOk = 1 - drop;
        if (n.cfg.replication === 'sync' && reps.length) {
          if (partition || reps.some((x) => !alive(x))) {
            err(w * writeOk, 'Sync replication: a replica is unreachable, so the primary refuses writes');
            writeOk = 0;
          } else writeLat += 20 + Math.max(...reps.map((x) => cross(n, x)));
        }
        serve(b.write, writeOk, writeLat, 'write');
        for (const x of reps) flow(n, x, 'async', partition ? 0 : w + asyncTotal);
        mark(n, { u, drop, load, hot: hotShare(n.cfg) });
        continue;
      }

      if (n.type === 'replica') {
        const r = dTotal(b.read);
        if (!alive(n)) { err(r, 'Read replica is down'); mark(n, { down: true }); continue; }
        if (!primaryOf(n)) { err(r, 'A read replica has no primary linked, so it has no data'); mark(n, { orphan: true, u: 0 }); continue; }
        const cap = T.sizes[n.cfg.size].cap * n.cfg.count;
        const u = r / cap;
        const drop = u > 1 ? 1 - 1 / u : 0;
        err(r * drop, 'Read replicas overloaded');
        const lat = latencyAt(T.latency, u);
        serve(b.read, 1 - drop, lat, 'read');
        const p = primaryOf(n);
        let staleFrac;
        if (!replicating(n)) staleFrac = 1;
        else if (p.cfg.replication === 'sync') staleFrac = 0; // sync refuses writes rather than let replicas fall behind
        else if (partition) staleFrac = 1;
        else staleFrac = 0.02 + ((state.prevU[p.id] || 0) > 0.8 ? 0.08 : 0);
        res.stale += r * (1 - drop) * staleFrac;
        mark(n, { u, drop, load: r, stale: staleFrac, orphan: !p });
      }
    }

    res.cost = nodes.reduce((s, n) => s + nodeCost(n, n.type === 'app' && n.cfg.autoscale && viaLB(n) ? state.scale[n.id] : undefined), 0);
    return res;
  }

  return { duration: D, step, graph, byId };
}

// Run a whole level without animation (used by the test script and the
// results screen) and judge it against the level's goals.
export function summarize(ticks, level) {
  const dist = new Map();
  let offered = 0; let errors = 0; let blocked = 0; let reads = 0; let stale = 0; let maxDelay = 0; let cost = 0;
  const reasons = {};
  const nodeU = {};
  for (const r of ticks) {
    dAdd(dist, r.dist);
    offered += r.offered; errors += r.errors; blocked += r.blocked; reads += r.reads; stale += r.stale; cost += r.cost;
    maxDelay = Math.max(maxDelay, r.delay);
    for (const [k, v] of Object.entries(r.reasons)) reasons[k] = (reasons[k] || 0) + v;
    for (const [id, s] of Object.entries(r.nodes)) nodeU[id] = Math.max(nodeU[id] || 0, s.u || 0);
  }
  const legit = Math.max(1, offered - blocked);
  const s = {
    errRate: errors / legit,
    p95: percentile(dist, 0.95),
    p50: percentile(dist, 0.5),
    staleRate: reads ? stale / reads : 0,
    maxDelay,
    cost: Math.round(cost / Math.max(1, ticks.length)),
    offered, errors, blocked,
    reasons: Object.entries(reasons).sort((a, b) => b[1] - a[1]).map(([why, amt]) => ({ why, share: amt / legit })),
    peakU: nodeU,
  };
  const g = level.goals;
  const checks = [
    { id: 'err', label: `Errors under ${fmtPct(g.err)}`, value: fmtPct(s.errRate), ok: s.errRate <= g.err + 1e-9 },
    { id: 'p95', label: `p95 latency under ${g.p95} ms`, value: `${Math.round(s.p95)} ms`, ok: s.p95 <= g.p95 },
  ];
  if (g.stale != null) checks.push({ id: 'stale', label: g.stale === 0 ? 'No stale reads' : `Stale reads under ${fmtPct(g.stale)}`, value: fmtPct(s.staleRate), ok: s.staleRate <= g.stale + 1e-9 });
  if (g.delay != null) checks.push({ id: 'delay', label: `Writes applied within ${g.delay} s`, value: Number.isFinite(s.maxDelay) ? `${s.maxDelay.toFixed(1)} s` : 'never', ok: s.maxDelay <= g.delay });
  const pass = checks.every((c) => c.ok);
  const stars = !pass ? 0 : s.cost <= level.lean ? 3 : s.cost <= level.budget ? 2 : 1;
  return { ...s, checks, pass, stars };
}

export function runLevel(graph, level) {
  const sim = createSim(graph, level);
  const ticks = [];
  for (let t = 0; t < sim.duration; t += 1) ticks.push(sim.step(t));
  return { ticks, summary: summarize(ticks, level) };
}

export function fmtPct(x) {
  if (x === 0) return '0%';
  if (x < 0.001) return '<0.1%';
  if (x < 0.1) return `${(x * 100).toFixed(1)}%`;
  return `${Math.round(x * 100)}%`;
}

export function fmtRps(x) {
  if (x >= 1e6) return `${(x / 1e6).toFixed(1)}M`;
  if (x >= 1e4) return `${Math.round(x / 1e3)}k`;
  if (x >= 1e3) return `${(x / 1e3).toFixed(1)}k`;
  return `${Math.round(x)}`;
}
