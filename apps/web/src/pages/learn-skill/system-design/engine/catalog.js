// Every building block a player can drop on the board: what it costs, how
// much traffic it can take, how slow it is, and what it may connect to.
// Numbers are deliberately round so a learner can do the maths in their head.

export const SIZES = ['S', 'M', 'L', 'XL'];
export const INTERNET_MS = 50; // a trip across the internet to your servers
export const OCEAN_MS = 110; // a user served from the far region
export const CROSS_REGION_MS = 80; // a server talking to a database in the other region
export const WRITE_UNITS = 3; // a write costs a database three times what a read does
export const WORKER_RATE = 400; // writes per second one queue worker can apply

export const TYPES = {
  users: {
    label: 'Users',
    short: 'Users',
    color: '#AFEA00',
    to: ['geo', 'cdn', 'ratelimit', 'lb', 'app'],
    blurb: 'Everyone using Glimmer. Phones and browsers send requests: static files, reads and writes.',
  },
  geo: {
    label: 'Geo DNS',
    short: 'GeoDNS',
    color: '#7CF7D4',
    cost: 40,
    to: ['ratelimit', 'lb', 'app'],
    blurb: 'Answers "where is glimmer.app?" with the nearest healthy region, and skips a region that is down.',
  },
  cdn: {
    label: 'CDN',
    short: 'CDN',
    color: '#4DA3FF',
    cost: 120,
    latency: 15,
    to: [],
    blurb: 'Edge servers in every city keep copies of images, scripts and video. Static requests never reach your servers.',
  },
  ratelimit: {
    label: 'Rate limiter',
    short: 'Limiter',
    color: '#FF9E64',
    cost: 40,
    cap: 200000,
    latency: 1,
    regional: true,
    to: ['lb', 'app'],
    blurb: 'Gives each client a token bucket. Clients that send too fast get HTTP 429 instead of reaching your servers.',
    options: {
      limit: { label: 'Limit', values: ['off', 'balanced', 'strict'], default: 'strict', help: 'Balanced stops most bots. Strict stops all of them, and some real users too.' },
    },
  },
  lb: {
    label: 'Load balancer',
    short: 'LB',
    color: '#C792EA',
    cost: 25,
    cap: 100000,
    latency: 1,
    regional: true,
    to: ['app'],
    blurb: 'Spreads requests across many servers and stops sending to any server that fails its health check.',
  },
  app: {
    label: 'App server',
    short: 'App',
    color: '#3BE8FF',
    latency: 25,
    regional: true,
    to: ['cache', 'db', 'replica', 'queue'],
    sizes: { S: { cap: 300, cost: 20 }, M: { cap: 800, cost: 60 }, L: { cap: 2000, cost: 180 }, XL: { cap: 4000, cost: 600 } },
    maxCount: 40,
    blurb: 'Runs Glimmer\'s code. Stateless, so you can run as many copies as you like behind a load balancer.',
    options: {
      autoscale: { label: 'Autoscale', values: [false, true], default: false, help: 'Adds servers when busy (up to Max) and removes them when quiet. New servers take a few seconds to boot.' },
    },
  },
  cache: {
    label: 'Cache',
    short: 'Cache',
    color: '#F25F9A',
    latency: 1,
    cap: 150000,
    regional: true,
    to: ['db', 'replica'],
    sizes: { S: { hit: 0.7, cost: 40 }, M: { hit: 0.85, cost: 120 }, L: { hit: 0.98, cost: 350 } },
    blurb: 'An in-memory store like Redis. Answers repeat reads in about a millisecond; a miss falls through to the database.',
  },
  queue: {
    label: 'Message queue',
    short: 'Queue',
    color: '#FFD166',
    cost: 60,
    cap: 200000,
    latency: 3,
    maxBacklog: 3000000,
    regional: true,
    to: ['worker'],
    blurb: 'Accepts a write instantly and keeps it safe until a worker gets to it. Smooths spikes into a steady stream.',
  },
  worker: {
    label: 'Workers',
    short: 'Workers',
    color: '#FFB347',
    unitCost: 25,
    regional: true,
    to: ['db'],
    maxCount: 60,
    blurb: `Background processes that take jobs off the queue and write them to the database, ${WORKER_RATE} writes per second each.`,
  },
  db: {
    label: 'Database',
    short: 'DB',
    color: '#9BE564',
    latency: 30,
    regional: true,
    to: ['replica'],
    sizes: { S: { cap: 1000, cost: 50 }, M: { cap: 3000, cost: 150 }, L: { cap: 8000, cost: 450 }, XL: { cap: 16000, cost: 1400 } },
    maxShards: 16,
    blurb: 'The primary database: the one source of truth. Takes every write. Reads cost 1 unit, writes 3.',
    options: {
      replication: { label: 'Replication', values: ['async', 'sync'], default: 'async', help: 'Async: fast writes, replicas can lag. Sync: a write waits for replicas, so they are never stale, but writes stop if a replica is unreachable.' },
      failover: { label: 'Auto failover', values: [false, true], default: false, help: 'If the primary dies, promote a replica within seconds.' },
      shardKey: { label: 'Shard key', values: ['user_id', 'country', 'created_at'], default: 'user_id', help: 'How rows are split across shards. A bad key sends most traffic to one shard.' },
    },
  },
  replica: {
    label: 'Read replica',
    short: 'Replica',
    color: '#6BD3A0',
    latency: 30,
    regional: true,
    to: [],
    sizes: { S: { cap: 1000, cost: 50 }, M: { cap: 3000, cost: 150 }, L: { cap: 8000, cost: 450 }, XL: { cap: 16000, cost: 1400 } },
    maxCount: 10,
    blurb: 'A read-only copy of the database. Must be linked from a primary to receive changes. Cannot take writes.',
  },
};

// Order in which the simulator processes nodes. Every allowed edge points
// forward in this list, so one pass is enough.
export const FLOW_ORDER = ['users', 'geo', 'cdn', 'ratelimit', 'lb', 'app', 'queue', 'worker', 'cache', 'db', 'replica'];

export const PALETTE_ORDER = ['app', 'db', 'lb', 'cdn', 'cache', 'replica', 'queue', 'worker', 'ratelimit', 'geo'];

export function defaultCfg(type) {
  const t = TYPES[type];
  const cfg = {};
  if (t.sizes) cfg.size = 'S';
  if (type === 'app' || type === 'replica' || type === 'worker') cfg.count = 1;
  if (type === 'app') cfg.max = 10;
  if (type === 'db') cfg.shards = 1;
  if (t.regional) cfg.region = 'us';
  for (const [k, o] of Object.entries(t.options || {})) cfg[k] = o.default;
  return cfg;
}

export function canConnect(fromType, toType) {
  return TYPES[fromType]?.to.includes(toType);
}

export function connectError(fromType, toType) {
  if (canConnect(fromType, toType)) return null;
  const a = TYPES[fromType].label;
  const b = TYPES[toType].label;
  if (fromType === toType) return `Two ${a.toLowerCase()}s don't send traffic to each other.`;
  if (toType === 'users') return 'Users start requests. Nothing sends traffic to them.';
  if (fromType === 'replica') return 'A replica only answers reads. It does not pass traffic on.';
  if (fromType === 'cdn') return 'In this game the CDN serves static files itself. Connect Users to it.';
  if (toType === 'worker') return 'Workers take jobs from a message queue. Connect the queue to them.';
  const allowed = TYPES[fromType].to.map((x) => TYPES[x].label).join(', ');
  return allowed ? `${a} can connect to: ${allowed}.` : `${a} doesn't connect onward.`;
}

export function nodeCost(n, countOverride) {
  const t = TYPES[n.type];
  const c = n.cfg || {};
  switch (n.type) {
    case 'app': return t.sizes[c.size].cost * (countOverride ?? c.count);
    case 'replica': return t.sizes[c.size].cost * c.count;
    case 'db': return t.sizes[c.size].cost * (c.shards || 1);
    case 'cache': return t.sizes[c.size].cost;
    case 'worker': return t.unitCost * c.count;
    default: return t.cost || 0;
  }
}

export function graphCost(graph) {
  return graph.nodes.reduce((s, n) => s + nodeCost(n), 0);
}
