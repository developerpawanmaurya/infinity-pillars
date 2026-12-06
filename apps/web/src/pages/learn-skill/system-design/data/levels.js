// Hypergrowth levels. Each one is a launch: a story from Maya (co-founder),
// one concept to learn, a traffic pattern, surprises, goals and a budget.
// `solution` is a reference design; tools/test-system-design-levels.mjs
// checks that it earns 3 stars and that the starting design fails.

const N = (id, type, x, y, cfg = {}) => ({ id, type, x, y, cfg });
const U = N('u', 'users', 40, 250);
const g = (nodes, edges) => ({ nodes, edges });

const MIX = (s, r, w) => ({ static: s, read: r, write: w });

export const ACTS = [
  { n: 1, id: 'garage', name: 'The Garage', users: '100 users', color: '#AFEA00', blurb: 'One server, one database, one dream. Learn how a request travels.' },
  { n: 2, id: 'seed', name: 'Seed Round', users: '100k users', color: '#3BE8FF', blurb: 'Photos everywhere and endless scrolling. Learn CDNs, caches and replicas.' },
  { n: 3, id: 'series-a', name: 'Series A', users: '1M users', color: '#FFC857', blurb: 'Flash sales, bot swarms and celebrity posts. Learn queues, rate limits and autoscaling.' },
  { n: 4, id: 'hypergrowth', name: 'Hypergrowth', users: '20M users', color: '#F25F9A', blurb: 'The database becomes the bottleneck. Learn sharding, failover and CAP.' },
  { n: 5, id: 'global', name: 'Going Global', users: '100M users', color: '#C792EA', blurb: 'Users on every continent. Learn multi-region design.' },
  { n: 6, id: 'interview', name: 'The Big Interview', users: 'Boss levels', color: '#FF4D6D', blurb: 'Classic system design interview questions. Blank board, real constraints.' },
];

// Reusable layouts
const seedStack = (appCfg, extra = {}) => g(
  [U, N('cdn', 'cdn', 200, 70), N('lb', 'lb', 220, 250), N('app', 'app', 400, 250, appCfg), N('db', 'db', 760, 250, extra.db || { size: 'L' })],
  [['u', 'cdn'], ['u', 'lb'], ['lb', 'app'], ['app', 'db']],
);

const L = [];

// ───────────────────────── Act 1: The Garage ─────────────────────────
L.push({
  id: '1-1', act: 1, title: 'Hello, World',
  brief: [
    "It's 2 a.m. and Glimmer, our photo app, is ready. You wrote the server, I designed the logo. Thirty beta testers are waiting.",
    'Every request starts at Users. Wire the path: Users to the App server, and the App server to the Database. Then press Launch.',
  ],
  concept: {
    title: 'Client and server',
    body: 'A client (a phone or browser) sends a request over the internet. A server runs your code and answers. When the answer needs saved data, the server asks the database. Every system design starts with this picture.',
    tip: 'In interviews, always draw this first: client, server, database. Then grow it.',
  },
  traffic: { peak: 30, mix: MIX(0.2, 0.65, 0.15), shape: 'flat' },
  goals: { err: 0.01, p95: 300 },
  budget: 100, lean: 70,
  palette: [],
  start: g([U, N('app', 'app', 400, 250), N('db', 'db', 740, 250)], []),
  solution: g([U, N('app', 'app', 400, 250), N('db', 'db', 740, 250)], [['u', 'app'], ['app', 'db']]),
  hints: [
    'Drag from the small dot on the right edge of a block to another block to connect them.',
    'Connect Users to the App server first.',
    'Users to App, App to Database. That is the whole design.',
  ],
  debrief: 'A request crossed the internet (about 50 ms), ran your code, and asked the database. That round trip is the heartbeat of every app.',
});

L.push({
  id: '1-2', act: 1, title: 'Remember Me',
  brief: [
    'Testers love it, but they keep asking why their photos vanish. The server keeps nothing between requests.',
    'Add a Database from the parts tray and connect the App server to it.',
  ],
  concept: {
    title: 'Stateless servers, stateful database',
    body: 'App servers should be stateless: they forget everything after each request, which makes them easy to copy and replace. Anything that must survive (users, photos, likes) lives in the database, the single source of truth.',
    tip: 'If a server holds state, you cannot freely add or remove servers. Push state down into a database or cache.',
  },
  traffic: { peak: 60, mix: MIX(0.2, 0.6, 0.2), shape: 'flat' },
  goals: { err: 0.01, p95: 300 },
  budget: 100, lean: 70,
  palette: ['db'],
  start: g([U, N('app', 'app', 400, 250)], [['u', 'app']]),
  solution: g([U, N('app', 'app', 400, 250), N('db', 'db', 740, 250)], [['u', 'app'], ['app', 'db']]),
  hints: [
    'Reads and writes need somewhere to go. Only static files work without a database.',
    'Drag a Database onto the board.',
    'Connect App server to Database.',
  ],
  debrief: 'Static files worked, but every read and write failed until the database existed. Servers compute; databases remember.',
});

L.push({
  id: '1-3', act: 1, title: 'Scale Up',
  brief: [
    'A tech blog wrote about us! 600 requests a second and the server is gasping.',
    'Select the App server and give it a bigger machine. Watch its load bar as you change size.',
  ],
  concept: {
    title: 'Vertical scaling',
    body: 'Vertical scaling ("scale up") means a bigger machine: more CPU and memory. It is the simplest fix, needs no code changes, and works well up to a point. Bigger machines cost disproportionately more and there is always a largest size.',
    tip: 'Mention the ceiling: you cannot buy an infinitely big server, and one big server is still one point of failure.',
  },
  traffic: { peak: 600, mix: MIX(0.2, 0.65, 0.15), shape: 'flat' },
  goals: { err: 0.01, p95: 250 },
  budget: 160, lean: 115,
  palette: [],
  start: g([U, N('app', 'app', 400, 250), N('db', 'db', 740, 250)], [['u', 'app'], ['app', 'db']]),
  solution: g([U, N('app', 'app', 400, 250, { size: 'M' }), N('db', 'db', 740, 250)], [['u', 'app'], ['app', 'db']]),
  hints: [
    'An S server handles 300 requests a second. You have 600.',
    'Click the App server and pick a bigger size.',
    'Size M (800 req/s) is enough. L works too but costs three times as much.',
  ],
  debrief: 'One click, double the capacity. But XL tops out at 4,000 req/s and costs 30 times an S. Growth will outrun it.',
});

L.push({
  id: '1-4', act: 1, title: 'Scale Out',
  brief: [
    "We hit the front page. 6,000 requests a second. Even the biggest server can't keep up, and it costs a fortune.",
    'Put a Load balancer in front, then run several copies of the App server behind it.',
  ],
  concept: {
    title: 'Horizontal scaling and load balancers',
    body: 'Horizontal scaling ("scale out") means more machines instead of bigger ones. A load balancer sits in front and spreads requests across them, so capacity grows almost without limit. It only works because the servers are stateless.',
    tip: 'Name the balancing strategy: round robin, least connections, or consistent hashing for sticky routing.',
  },
  traffic: { peak: 6000, mix: MIX(0.2, 0.7, 0.1), shape: 'flat' },
  goals: { err: 0.01, p95: 250 },
  budget: 1150, lean: 1050,
  palette: ['lb'],
  start: g([U, N('app', 'app', 400, 250, { size: 'XL' }), N('db', 'db', 740, 250, { size: 'L' })], [['u', 'app'], ['app', 'db']]),
  solution: g(
    [U, N('lb', 'lb', 220, 250), N('app', 'app', 400, 250, { size: 'M', count: 9 }), N('db', 'db', 740, 250, { size: 'L' })],
    [['u', 'lb'], ['lb', 'app'], ['app', 'db']],
  ),
  hints: [
    'Without a load balancer, only one copy of a server gets traffic, however many you run.',
    'Connect Users to a Load balancer, and the Load balancer to the App server. Then raise the server count.',
    'About nine M servers (800 req/s each) behind one load balancer handle 6,000 req/s with headroom.',
  ],
  debrief: 'Many small servers beat one giant: cheaper, and the load balancer can route around one that fails. That last part matters next.',
});

L.push({
  id: '1-5', act: 1, title: 'Server Down!',
  brief: [
    'Our only server runs on a cheap cloud machine. The provider just emailed: "one of your instances will be retired during peak hours".',
    "Make sure Glimmer stays up when a server dies mid-launch. You can't stop it from happening.",
  ],
  concept: {
    title: 'Redundancy and single points of failure',
    body: 'A single point of failure (SPOF) is any part whose loss takes the whole system down. The fix is redundancy: run N+1 copies so one can die while the rest carry the load. The load balancer health-checks servers and stops sending to dead ones.',
    tip: 'Walk through every box and ask "what if this dies?". Interviewers love that question.',
  },
  traffic: { peak: 1500, mix: MIX(0.2, 0.7, 0.1), shape: 'flat' },
  events: [{ kind: 'kill', type: 'app', count: 1, at: 12, label: 'A server was retired' }],
  goals: { err: 0.01, p95: 250 },
  budget: 560, lean: 400,
  palette: ['lb'],
  start: g(
    [U, N('lb', 'lb', 220, 250), N('app', 'app', 400, 250, { size: 'L' }), N('db', 'db', 740, 250, { size: 'M' })],
    [['u', 'lb'], ['lb', 'app'], ['app', 'db']],
  ),
  solution: g(
    [U, N('lb', 'lb', 220, 250), N('app', 'app', 400, 250, { size: 'M', count: 3 }), N('db', 'db', 740, 250, { size: 'M' })],
    [['u', 'lb'], ['lb', 'app'], ['app', 'db']],
  ),
  hints: [
    'At second 12 one server instance dies. With only one, everything fails.',
    'Run more than one instance, and make sure the rest can carry the load when one is gone.',
    'Three M servers: 2,400 req/s normally, 1,600 after one dies, still above the 1,500 you need. Cheaper than two L.',
  ],
  debrief: 'N+1 redundancy: lose any one server and still serve everyone. Three small servers survived what one big one could not.',
});

// ───────────────────────── Act 2: Seed Round ─────────────────────────
L.push({
  id: '2-1', act: 2, title: 'Picture Day',
  brief: [
    "We raised a seed round! Now everyone's uploading photos, and 60% of requests are just images and scripts.",
    'Our servers burn most of their time sending the same files. Put a CDN in front of the static traffic.',
  ],
  concept: {
    title: 'Content delivery networks',
    body: 'A CDN is a network of edge servers close to users that caches static files: images, video, CSS, JavaScript. Static requests are served from a nearby city in a few milliseconds and never touch your servers.',
    tip: 'Static content almost always goes on a CDN. Mention cache headers and invalidation when files change.',
  },
  traffic: { peak: 5000, mix: MIX(0.6, 0.3, 0.1), shape: 'flat' },
  goals: { err: 0.01, p95: 200 },
  budget: 850, lean: 800,
  palette: ['lb', 'cdn'],
  start: g(
    [U, N('lb', 'lb', 220, 250), N('app', 'app', 400, 250, { size: 'M', count: 4 }), N('db', 'db', 740, 250, { size: 'L' })],
    [['u', 'lb'], ['lb', 'app'], ['app', 'db']],
  ),
  solution: g(
    [U, N('cdn', 'cdn', 200, 70), N('lb', 'lb', 220, 250), N('app', 'app', 400, 250, { size: 'M', count: 3 }), N('db', 'db', 740, 250, { size: 'L' })],
    [['u', 'cdn'], ['u', 'lb'], ['lb', 'app'], ['app', 'db']],
  ),
  hints: [
    '3,000 of the 5,000 requests a second are static files. Servers do not need to touch them.',
    'Add a CDN and connect Users to it. Static requests go to the CDN automatically.',
    'With the CDN taking static traffic, three M servers are enough. Fewer servers, lower bill.',
  ],
  debrief: 'Static requests now finish at the edge in 15 ms, and you needed fewer servers. The CDN paid for itself.',
});

L.push({
  id: '2-2', act: 2, title: 'Read Storm',
  brief: [
    'Everyone scrolls, almost nobody posts. 85% of requests are reads, and the same popular photos get read again and again.',
    'The database is drowning. A bigger one costs $1,400 a month. Find a cheaper way.',
  ],
  concept: {
    title: 'Caching',
    body: 'A cache (like Redis or Memcached) keeps recent answers in memory. Cache-aside: the server checks the cache first; on a hit it answers in about 1 ms, on a miss it reads the database and saves the answer for next time. Hit rate is everything.',
    tip: 'Discuss what to cache, the TTL, and how to invalidate on writes. "There are only two hard things: cache invalidation and naming things."',
  },
  traffic: { peak: 10000, mix: MIX(0.1, 0.85, 0.05), shape: 'flat' },
  goals: { err: 0.01, p95: 200 },
  budget: 1500, lean: 1400,
  palette: ['lb', 'cdn', 'cache'],
  start: seedStack({ size: 'M', count: 12 }),
  solution: g(
    [U, N('cdn', 'cdn', 200, 70), N('lb', 'lb', 220, 250), N('app', 'app', 400, 250, { size: 'M', count: 12 }), N('cache', 'cache', 580, 140), N('db', 'db', 760, 250, { size: 'L' })],
    [['u', 'cdn'], ['u', 'lb'], ['lb', 'app'], ['app', 'cache'], ['cache', 'db'], ['app', 'db']],
  ),
  hints: [
    'Reads cost the database 8,500 units a second, more than its 8,000.',
    'Put a Cache between the App server and the Database: App to Cache, Cache to Database. Keep App to Database for writes.',
    'Even a small cache with a 70% hit rate cuts database reads by more than two thirds.',
  ],
  debrief: 'The cache answered most reads in a millisecond, and the database finally had room to breathe. Caching is the cheapest scaling there is.',
});

L.push({
  id: '2-3', act: 2, title: 'The Slowest 5%',
  brief: [
    'Investors are testing the app on stage tomorrow. They want p95 latency under 110 ms: 95 out of 100 requests must be that fast.',
    'Right now the slow requests are the ones that miss the cache.',
  ],
  concept: {
    title: 'Percentiles and hit rate',
    body: 'Averages hide pain. p95 is the latency that 95% of requests beat, so it is set by your slowest 5%. If more than 5% of requests miss the cache, the p95 is a database trip. A bigger cache holds more data, raises the hit rate, and pulls the tail down.',
    tip: 'Talk in p95 and p99, never averages. Say which requests make up the tail and how you would shrink it.',
  },
  traffic: { peak: 10000, mix: MIX(0.1, 0.88, 0.02), shape: 'flat' },
  goals: { err: 0.01, p95: 110 },
  budget: 1800, lean: 1790,
  palette: ['lb', 'cdn', 'cache'],
  start: g(
    [U, N('cdn', 'cdn', 200, 70), N('lb', 'lb', 220, 250), N('app', 'app', 400, 250, { size: 'M', count: 14 }), N('cache', 'cache', 580, 140, { size: 'S' }), N('db', 'db', 760, 250, { size: 'L' })],
    [['u', 'cdn'], ['u', 'lb'], ['lb', 'app'], ['app', 'cache'], ['cache', 'db'], ['app', 'db']],
  ),
  solution: g(
    [U, N('cdn', 'cdn', 200, 70), N('lb', 'lb', 220, 250), N('app', 'app', 400, 250, { size: 'M', count: 14 }), N('cache', 'cache', 580, 140, { size: 'L' }), N('db', 'db', 760, 250, { size: 'L' })],
    [['u', 'cdn'], ['u', 'lb'], ['lb', 'app'], ['app', 'cache'], ['cache', 'db'], ['app', 'db']],
  ),
  hints: [
    'With a 70% hit rate, 26% of all requests are slow cache misses. That is far more than 5%.',
    'Select the cache and try bigger sizes. Watch which hit rate gets misses plus writes under 5% of traffic.',
    'Cache L (98% hit rate) leaves under 4% of requests slow, so p95 becomes a cache hit.',
  ],
  debrief: 'p95 dropped from a database trip to a cache hit because the slow requests fell below 5%. Percentiles are about the tail.',
});

L.push({
  id: '2-4', act: 2, title: 'Read Replicas',
  brief: [
    'We launched Explore, a personalised feed. Every user sees something different, so the cache barely helps.',
    'The database needs 16,500 units a second. Even XL is not enough. Spread the reads across copies.',
  ],
  concept: {
    title: 'Replication',
    body: 'A read replica is a copy of the database that receives every change from the primary. Writes go to the primary; reads can go to any replica. Adding replicas scales reads almost linearly. Replicas must be linked from the primary to get the data.',
    tip: 'Read-heavy systems (most of them) scale reads with replicas and writes with sharding. Say which one you are solving.',
  },
  traffic: { peak: 15000, mix: MIX(0.1, 0.8, 0.1), shape: 'flat' },
  goals: { err: 0.01, p95: 250 },
  budget: 3000, lean: 2800,
  palette: ['lb', 'cdn', 'replica'],
  start: seedStack({ size: 'L', count: 8 }),
  solution: g(
    [U, N('cdn', 'cdn', 200, 70), N('lb', 'lb', 220, 250), N('app', 'app', 400, 250, { size: 'L', count: 8 }), N('db', 'db', 760, 140, { size: 'L' }), N('rep', 'replica', 760, 380, { size: 'M', count: 5 })],
    [['u', 'cdn'], ['u', 'lb'], ['lb', 'app'], ['app', 'db'], ['app', 'rep'], ['db', 'rep']],
  ),
  hints: [
    'Reads (12,000/s) are the problem. Writes (4,500 units/s) fit on the primary easily.',
    'Add a Read replica. Link Database to Replica (so it gets the data) and App to Replica (so reads go there).',
    'Five M replicas give 15,000 reads a second. Raise the replica count in the side panel.',
  ],
  debrief: 'The primary handles writes, replicas share the reads. This read/write split is how most big databases scale first.',
});

L.push({
  id: '2-5', act: 2, title: 'Ghost Profile',
  brief: [
    'Bug report, all caps: "I CHANGED MY NAME AND IT STILL SHOWS THE OLD ONE." Replicas apply changes a moment after the primary.',
    'Profiles must never show stale data. Fix it without losing the replicas.',
  ],
  concept: {
    title: 'Replication lag and consistency',
    body: 'With asynchronous replication the primary confirms a write before replicas have it, so a read right after can return old data (eventual consistency). Synchronous replication waits for replicas before confirming: reads are always fresh, but writes are slower and depend on replicas being reachable.',
    tip: 'Common middle ground: read-your-own-writes by sending a user\'s reads to the primary for a few seconds after they write.',
  },
  traffic: { peak: 15000, mix: MIX(0.1, 0.8, 0.1), shape: 'flat' },
  goals: { err: 0.01, p95: 250, stale: 0 },
  budget: 3000, lean: 2800,
  palette: ['lb', 'cdn', 'replica'],
  start: g(
    [U, N('cdn', 'cdn', 200, 70), N('lb', 'lb', 220, 250), N('app', 'app', 400, 250, { size: 'L', count: 8 }), N('db', 'db', 760, 140, { size: 'L' }), N('rep', 'replica', 760, 380, { size: 'M', count: 5 })],
    [['u', 'cdn'], ['u', 'lb'], ['lb', 'app'], ['app', 'db'], ['app', 'rep'], ['db', 'rep']],
  ),
  solution: g(
    [U, N('cdn', 'cdn', 200, 70), N('lb', 'lb', 220, 250), N('app', 'app', 400, 250, { size: 'L', count: 8 }), N('db', 'db', 760, 140, { size: 'L', replication: 'sync' }), N('rep', 'replica', 760, 380, { size: 'M', count: 5 })],
    [['u', 'cdn'], ['u', 'lb'], ['lb', 'app'], ['app', 'db'], ['app', 'rep'], ['db', 'rep']],
  ),
  hints: [
    'Stale reads come from replicas that are a little behind the primary.',
    'Look at the Database\'s Replication setting.',
    'Switch replication to sync. Writes get about 20 ms slower and every replica is always current.',
  ],
  debrief: 'Sync replication bought perfect freshness with slower writes. Remember the other price: if a replica becomes unreachable, writes stop. That comes back in Act 4.',
});

// ───────────────────────── Act 3: Series A ─────────────────────────
L.push({
  id: '3-1', act: 3, title: 'Flash Sale',
  brief: [
    'Glimmer Prints is live: order a printed photo book. At second 14 our flash sale starts and orders jump to four times normal.',
    'Every order is a write, and the database cannot take that many at once. Customers just need "order received" fast; printing can wait a bit.',
  ],
  concept: {
    title: 'Message queues and async processing',
    body: 'A message queue (Kafka, SQS, RabbitMQ) accepts work instantly and stores it. Workers pull jobs at a steady pace the database can handle. Spikes become a backlog that drains later, instead of errors. The trade-off is delay: work is done eventually, not immediately.',
    tip: 'Queues decouple producers from consumers. Mention retries, dead-letter queues and making jobs idempotent.',
  },
  traffic: { peak: 3000, mix: MIX(0.2, 0.2, 0.6), shape: 'flat' },
  events: [{ kind: 'spike', at: 14, dur: 8, mult: 4, rise: 1, label: 'Flash sale!' }],
  duration: 40,
  goals: { err: 0.01, p95: 300, delay: 25 },
  budget: 1950, lean: 1875,
  palette: ['lb', 'cdn', 'cache', 'queue', 'worker'],
  start: seedStack({ size: 'L', count: 6 }),
  solution: g(
    [U, N('cdn', 'cdn', 200, 70), N('lb', 'lb', 220, 250), N('app', 'app', 400, 250, { size: 'L', count: 6 }), N('q', 'queue', 560, 400), N('wk', 'worker', 700, 440, { count: 5 }), N('db', 'db', 760, 200, { size: 'L' })],
    [['u', 'cdn'], ['u', 'lb'], ['lb', 'app'], ['app', 'db'], ['app', 'q'], ['q', 'wk'], ['wk', 'db']],
  ),
  hints: [
    'At peak the database would need 24,000 units a second. Even XL has 16,000.',
    'Add a Message queue and Workers: App to Queue, Queue to Workers, Workers to Database. Writes go to the queue automatically.',
    'Five or six workers (400 writes/s each) keep the database busy but not overloaded, and the backlog clears in time.',
  ],
  debrief: 'Orders were accepted in 3 ms and written later at a pace the database could handle. Queues turn spikes into backlog.',
});

L.push({
  id: '3-2', act: 3, title: 'Bot Swarm',
  brief: [
    'Half our traffic is now scrapers and spam bots hammering the API. Real users are getting errors.',
    'Put a Rate limiter in front of the servers. Careful how strict you make it.',
  ],
  concept: {
    title: 'Rate limiting',
    body: 'A rate limiter gives each client a budget, for example 100 requests a minute (token bucket or sliding window). Requests over the limit get HTTP 429 Too Many Requests before they cost you anything. Too loose and abusers get through; too strict and you block real users.',
    tip: 'Say where the limiter lives (API gateway), what it keys on (user, IP, API key) and where counters are stored (Redis).',
  },
  traffic: { peak: 8000, mix: MIX(0.2, 0.7, 0.1), shape: 'flat', bots: 0.5 },
  goals: { err: 0.01, p95: 250 },
  budget: 900, lean: 830,
  palette: ['lb', 'cdn', 'cache', 'ratelimit'],
  start: g(
    [U, N('cdn', 'cdn', 200, 70), N('lb', 'lb', 300, 250), N('app', 'app', 460, 250, { size: 'M', count: 6 }), N('cache', 'cache', 620, 140, { size: 'M' }), N('db', 'db', 780, 250, { size: 'M' })],
    [['u', 'cdn'], ['u', 'lb'], ['lb', 'app'], ['app', 'cache'], ['cache', 'db'], ['app', 'db']],
  ),
  solution: g(
    [U, N('cdn', 'cdn', 200, 70), N('rl', 'ratelimit', 170, 250, { limit: 'balanced' }), N('lb', 'lb', 300, 250), N('app', 'app', 460, 250, { size: 'M', count: 6 }), N('cache', 'cache', 620, 140, { size: 'M' }), N('db', 'db', 780, 250, { size: 'M' })],
    [['u', 'cdn'], ['u', 'rl'], ['rl', 'lb'], ['lb', 'app'], ['app', 'cache'], ['cache', 'db'], ['app', 'db']],
  ),
  hints: [
    'Users should reach the load balancer only through the rate limiter. Remove the direct Users to Load balancer link.',
    'Users to Rate limiter, Rate limiter to Load balancer.',
    'Strict blocks every bot but also 6% of real users. Balanced blocks 90% of bots and no humans.',
  ],
  debrief: 'Most bots got a 429 at the door and your servers stayed for humans. Tuning the limit is a business choice as much as a technical one.',
  startCfgNote: 'New rate limiters start on strict.',
});

L.push({
  id: '3-3', act: 3, title: 'Celebrity Post',
  brief: [
    'A pop star just posted a Glimmer photo to 90 million followers. In about 14 seconds traffic will jump five-fold for a while.',
    'Running five times the servers all day is a waste. Make the fleet grow when it needs to.',
  ],
  concept: {
    title: 'Autoscaling',
    body: 'Autoscaling watches load (CPU, requests per second) and adds servers when busy, removes them when quiet. You pay for what you use. New servers take time to boot, so keep some headroom and scale early: the minimum size decides how much of the first wave you absorb.',
    tip: 'Pair autoscaling with a load balancer and stateless servers. Mention warm pools for faster scale-up.',
  },
  traffic: { peak: 4000, mix: MIX(0.3, 0.6, 0.1), shape: 'flat' },
  events: [{ kind: 'spike', at: 14, dur: 12, mult: 5, rise: 5, label: 'Celebrity post!' }],
  goals: { err: 0.01, p95: 250 },
  budget: 1790, lean: 1730,
  palette: ['lb', 'cdn', 'cache'],
  start: g(
    [U, N('cdn', 'cdn', 200, 70), N('lb', 'lb', 220, 250), N('app', 'app', 400, 250, { size: 'M', count: 6 }), N('cache', 'cache', 580, 140, { size: 'M' }), N('db', 'db', 760, 250, { size: 'L' })],
    [['u', 'cdn'], ['u', 'lb'], ['lb', 'app'], ['app', 'cache'], ['cache', 'db'], ['app', 'db']],
  ),
  solution: g(
    [U, N('cdn', 'cdn', 200, 70), N('lb', 'lb', 220, 250), N('app', 'app', 400, 250, { size: 'M', count: 6, autoscale: true, max: 25 }), N('cache', 'cache', 580, 140, { size: 'M' }), N('db', 'db', 760, 250, { size: 'L' })],
    [['u', 'cdn'], ['u', 'lb'], ['lb', 'app'], ['app', 'cache'], ['cache', 'db'], ['app', 'db']],
  ),
  hints: [
    'At the peak you need about 14,000 req/s of servers. You have 4,800.',
    'Turn on Autoscale for the App server and raise its Max.',
    'Min 6, Max around 25. You pay for the extra servers only while the spike lasts.',
  ],
  debrief: 'The fleet grew for the spike and shrank after, so you paid for peak capacity only while you needed it.',
});

// ───────────────────────── Act 4: Hypergrowth ─────────────────────────
const shardStart = (dbCfg) => g(
  [U, N('cdn', 'cdn', 200, 70), N('lb', 'lb', 220, 250), N('app', 'app', 400, 250, { size: 'L', count: 10 }), N('cache', 'cache', 580, 140, { size: 'L' }), N('db', 'db', 760, 250, dbCfg)],
  [['u', 'cdn'], ['u', 'lb'], ['lb', 'app'], ['app', 'cache'], ['cache', 'db'], ['app', 'db']],
);

L.push({
  id: '4-1', act: 4, title: 'The Write Wall',
  brief: [
    'Twenty million users. Likes, comments and uploads: 8,000 writes a second. Replicas do not help with writes, and our XL primary is maxed out.',
    'Split the data across several databases.',
  ],
  concept: {
    title: 'Sharding (horizontal partitioning)',
    body: 'Sharding splits one big table across many databases. Each shard holds a slice of the rows, chosen by a shard key: for example hash(user_id) mod N. Each shard takes only its slice of reads and writes, so write capacity grows with every shard you add.',
    tip: 'Mention the costs: cross-shard queries and joins get hard, and resharding later is painful. Consistent hashing helps.',
  },
  traffic: { peak: 20000, mix: MIX(0.2, 0.4, 0.4), shape: 'flat' },
  goals: { err: 0.01, p95: 300 },
  budget: 4500, lean: 4100,
  palette: ['lb', 'cdn', 'cache', 'replica'],
  start: shardStart({ size: 'XL' }),
  solution: shardStart({ size: 'L', shards: 4 }),
  hints: [
    'The database needs about 24,000 units a second. One XL gives 16,000.',
    'Select the Database and raise Shards. Each shard is a full database of the chosen size.',
    'Four L shards (32,000 units) cost less than one XL and leave headroom.',
  ],
  debrief: 'Four shards, four times the write capacity. Sharding is the main way to scale writes, and why choosing the key matters.',
});

L.push({
  id: '4-2', act: 4, title: 'Hot Shard',
  brief: [
    'An intern sharded the database by country. Half our users are in one country, so one shard is on fire while the others nap.',
    'Fix the shard key so load spreads evenly.',
  ],
  concept: {
    title: 'Choosing a shard key',
    body: 'A good shard key spreads load evenly and keeps related data together. Hashing a high-cardinality key like user_id spreads rows randomly. Keys like country (a few big values) or creation date (all new writes hit the newest shard) create hot shards.',
    tip: 'Ask "what are the access patterns?" before choosing a key. Celebrity accounts can still be hot, so mention splitting them further.',
  },
  traffic: { peak: 20000, mix: MIX(0.2, 0.4, 0.4), shape: 'flat' },
  goals: { err: 0.01, p95: 300 },
  budget: 4500, lean: 4100,
  palette: ['lb', 'cdn', 'cache', 'replica'],
  start: shardStart({ size: 'L', shards: 4, shardKey: 'country' }),
  solution: shardStart({ size: 'L', shards: 4, shardKey: 'user_id' }),
  hints: [
    'The hottest shard gets 45% of the traffic instead of 25%.',
    'Look at the Database\'s Shard key setting.',
    'Hash on user_id to spread users evenly across shards.',
  ],
  debrief: 'Same hardware, no fire. With a bad key, more shards would not have helped: the hot one stays hot.',
});

L.push({
  id: '4-3', act: 4, title: 'Primary Down',
  brief: [
    'Our cloud provider warned of hardware trouble. At second 10 the primary database will die and stay dead.',
    'Without a primary, nothing can be saved. Keep Glimmer writing.',
  ],
  concept: {
    title: 'Failover',
    body: 'Failover promotes a replica to become the new primary when the old one dies. With automatic failover, a monitor detects the failure and promotes a replica within seconds. You need a replica that is already linked and up to date.',
    tip: 'Mention RTO (how long you are down) and RPO (how much data you can lose). Async replication can lose the last few writes.',
  },
  traffic: { peak: 6000, mix: MIX(0.2, 0.7, 0.1), shape: 'flat' },
  events: [{ kind: 'kill', type: 'db', at: 10, label: 'The primary database died' }],
  goals: { err: 0.01, p95: 250 },
  budget: 1300, lean: 1250,
  palette: ['lb', 'cdn', 'cache', 'replica'],
  start: g(
    [U, N('cdn', 'cdn', 200, 70), N('lb', 'lb', 220, 250), N('app', 'app', 400, 250, { size: 'M', count: 8 }), N('cache', 'cache', 580, 140, { size: 'M' }), N('db', 'db', 760, 250, { size: 'L' })],
    [['u', 'cdn'], ['u', 'lb'], ['lb', 'app'], ['app', 'cache'], ['cache', 'db'], ['app', 'db']],
  ),
  solution: g(
    [U, N('cdn', 'cdn', 200, 70), N('lb', 'lb', 220, 250), N('app', 'app', 400, 250, { size: 'M', count: 8 }), N('cache', 'cache', 580, 140, { size: 'M' }), N('db', 'db', 760, 250, { size: 'L', failover: true }), N('rep', 'replica', 760, 420, { size: 'S' })],
    [['u', 'cdn'], ['u', 'lb'], ['lb', 'app'], ['app', 'cache'], ['cache', 'db'], ['app', 'db'], ['db', 'rep'], ['cache', 'rep']],
  ),
  hints: [
    'Failover needs a standby: a replica linked from the primary.',
    'Add a Read replica, link Database to it, then turn on Auto failover on the Database.',
    'A small replica is enough as a standby. Linking the cache to it also takes cache misses off the primary.',
  ],
  debrief: 'The primary died, a replica took over within 3 seconds, and only a sliver of requests failed. That is high availability.',
});

const capStack = (dbCfg, mixRep = { size: 'M', count: 3 }) => g(
  [U, N('cdn', 'cdn', 200, 70), N('lb', 'lb', 220, 250), N('app', 'app', 400, 250, { size: 'M', count: 11 }), N('db', 'db', 760, 140, dbCfg), N('rep', 'replica', 760, 380, mixRep)],
  [['u', 'cdn'], ['u', 'lb'], ['lb', 'app'], ['app', 'db'], ['app', 'rep'], ['db', 'rep']],
);

L.push({
  id: '4-4', act: 4, title: 'The Ledger',
  brief: [
    "We're launching Glimmer Pay: send money with a photo. A network partition between our databases is scheduled to hit during the launch.",
    'Balances must never be wrong. Refusing a payment for a few seconds is fine; showing an old balance is not.',
  ],
  concept: {
    title: 'CAP theorem: choose consistency',
    body: 'When a network partition splits your nodes, you must choose: stay Consistent (refuse requests you cannot do safely) or stay Available (answer anyway, possibly with stale data). For money, choose consistency. Synchronous replication refuses writes rather than letting replicas diverge.',
    tip: 'CAP only bites during a partition. PACELC adds: otherwise, you trade Latency against Consistency.',
  },
  traffic: { peak: 8000, mix: MIX(0.1, 0.86, 0.04), shape: 'flat' },
  events: [{ kind: 'partition', at: 15, dur: 10, label: 'Network partition' }],
  goals: { err: 0.015, p95: 250, stale: 0 },
  budget: 1500, lean: 1450,
  palette: ['lb', 'cdn', 'replica'],
  start: capStack({ size: 'M' }),
  solution: capStack({ size: 'M', replication: 'sync' }),
  hints: [
    'During the partition, async replicas keep answering with old balances.',
    'This is the Ghost Profile fix again, now with a partition in play.',
    'Set replication to sync. Writes will fail during the partition, and that is the correct choice for money.',
  ],
  debrief: 'During the partition, payments paused instead of showing wrong balances. That was a deliberate CP choice.',
});

L.push({
  id: '4-5', act: 4, title: 'Feed Must Flow',
  brief: [
    'The ledger team copied your sync settings to the social feed. Now every partition stops people from posting.',
    'For the feed, staying up matters more than every like count being exact this second. Pick availability.',
  ],
  concept: {
    title: 'CAP theorem: choose availability',
    body: 'For a social feed, a like count a few seconds old is harmless, but refusing posts is not. Choose availability: async replication keeps accepting writes during a partition and replicas catch up afterwards (eventual consistency).',
    tip: 'Strong answers pick per feature: CP for payments and inventory, AP for feeds, likes and view counts.',
  },
  traffic: { peak: 6000, mix: MIX(0.2, 0.5, 0.3), shape: 'flat' },
  events: [{ kind: 'partition', at: 15, dur: 10, label: 'Network partition' }],
  goals: { err: 0.01, p95: 250, stale: 0.35 },
  budget: 1450, lean: 1400,
  palette: ['lb', 'cdn', 'replica'],
  start: g(
    [U, N('cdn', 'cdn', 200, 70), N('lb', 'lb', 220, 250), N('app', 'app', 400, 250, { size: 'M', count: 8 }), N('db', 'db', 760, 140, { size: 'L', replication: 'sync' }), N('rep', 'replica', 760, 380, { size: 'M', count: 2 })],
    [['u', 'cdn'], ['u', 'lb'], ['lb', 'app'], ['app', 'db'], ['app', 'rep'], ['db', 'rep']],
  ),
  solution: g(
    [U, N('cdn', 'cdn', 200, 70), N('lb', 'lb', 220, 250), N('app', 'app', 400, 250, { size: 'M', count: 8 }), N('db', 'db', 760, 140, { size: 'L', replication: 'async' }), N('rep', 'replica', 760, 380, { size: 'M', count: 2 })],
    [['u', 'cdn'], ['u', 'lb'], ['lb', 'app'], ['app', 'db'], ['app', 'rep'], ['db', 'rep']],
  ),
  hints: [
    'Sync replication refuses writes when a replica cannot be reached.',
    'Some stale reads are allowed here (up to 35%).',
    'Switch replication back to async.',
  ],
  debrief: 'Posting never stopped. Some reads were a few seconds behind, then caught up. Same partition, opposite choice, both correct.',
});

// ───────────────────────── Act 5: Going Global ─────────────────────────
const usStack = [U, N('cdn', 'cdn', 200, 40), N('lb', 'lb', 330, 160), N('app', 'app', 480, 160, { size: 'M', count: 5 }), N('cache', 'cache', 640, 100, { size: 'L' }), N('db', 'db', 800, 200, { size: 'M' })];
const usEdges = [['u', 'cdn'], ['lb', 'app'], ['app', 'cache'], ['cache', 'db'], ['app', 'db']];
const euStack = [N('geo', 'geo', 180, 250), N('lb2', 'lb', 330, 380, { region: 'eu' }), N('app2', 'app', 480, 380, { size: 'M', count: 5, region: 'eu' }), N('cache2', 'cache', 640, 440, { size: 'L', region: 'eu' })];
const euEdges = [['u', 'geo'], ['geo', 'lb'], ['geo', 'lb2'], ['lb2', 'app2'], ['app2', 'cache2'], ['cache2', 'db'], ['app2', 'db']];

L.push({
  id: '5-1', act: 5, title: 'Across the Ocean',
  regions: true,
  brief: [
    'Half our users are now in Europe, and every request crosses the Atlantic: an extra 110 ms each way.',
    'Open a second region in Europe and send each user to the closest one.',
  ],
  concept: {
    title: 'Multi-region and geo-routing',
    body: 'Physics sets a floor on latency: light in fibre needs about 70 ms to cross the Atlantic and back. Serving users from a nearby region removes that trip. Geo DNS answers each user with the address of their nearest healthy region.',
    tip: 'The hard part of multi-region is data. Reads can be local (caches, replicas); writes usually go to one home region or need conflict resolution.',
  },
  traffic: { peak: 8000, mix: MIX(0.3, 0.65, 0.05), shape: 'flat', regions: { us: 0.5, eu: 0.5 } },
  goals: { err: 0.01, p95: 150 },
  budget: 1900, lean: 1700,
  palette: ['lb', 'cdn', 'cache', 'replica', 'geo'],
  start: g([...usStack.map((n) => (n.id === 'app' ? { ...n, cfg: { size: 'M', count: 8 } } : n))], [...usEdges, ['u', 'lb']]),
  solution: g([...usStack, ...euStack], [...usEdges, ...euEdges]),
  hints: [
    'European users wait an extra 110 ms. Moving servers does not help; adding a region does.',
    'Add a Load balancer, App server and Cache and set their Region to EU in the side panel. Then add Geo DNS: Users to Geo DNS, Geo DNS to both load balancers.',
    'Keep the single database in the US. With a big EU cache, few requests need to cross the ocean.',
  ],
  debrief: 'Europeans now get answers from Europe. Only cache misses and writes cross the ocean, and they are under 5% of traffic.',
});

L.push({
  id: '5-2', act: 5, title: 'Region Down',
  regions: true,
  brief: [
    'Chaos drill. At second 12 we switch off the entire US region: servers, cache and the primary database.',
    'Europe has to carry the whole world and keep saving data.',
  ],
  concept: {
    title: 'Disaster recovery across regions',
    body: 'A region can fail as a whole (power, network, a bad deploy). To survive, the other region needs enough capacity (or autoscaling) and a copy of the data that can take over as primary. Geo DNS stops sending users to the dead region.',
    tip: 'Active-passive keeps a warm standby region; active-active serves from both all the time. Name which you chose and why.',
  },
  traffic: { peak: 8000, mix: MIX(0.3, 0.65, 0.05), shape: 'flat', regions: { us: 0.5, eu: 0.5 } },
  events: [{ kind: 'kill', region: 'us', at: 12, label: 'US region offline' }],
  goals: { err: 0.02, p95: 300 },
  budget: 2300, lean: 2100,
  palette: ['lb', 'cdn', 'cache', 'replica', 'geo'],
  start: g([...usStack, ...euStack], [...usEdges, ...euEdges]),
  solution: g(
    [...usStack.map((n) => (n.id === 'db' ? { ...n, cfg: { size: 'M', failover: true } } : n)),
      ...euStack.map((n) => (n.id === 'app2' ? { ...n, cfg: { size: 'M', count: 5, region: 'eu', autoscale: true, max: 12 } } : n)),
      N('rep2', 'replica', 800, 440, { size: 'S', region: 'eu' })],
    [...usEdges, ...euEdges.filter(([a, b]) => !(a === 'cache2' && b === 'db')), ['db', 'rep2'], ['cache2', 'rep2']],
  ),
  hints: [
    'When the US dies, the database dies with it, and Europe only has 4,000 req/s of servers for 5,600.',
    'Add a Read replica in the EU region linked from the Database, and turn on Auto failover. Point the EU cache at the replica.',
    'Give the EU servers room to grow: autoscale with a higher Max, or simply more servers.',
  ],
  debrief: 'The US went dark and Glimmer kept running from Europe: the replica was promoted and the fleet grew. That is regional disaster recovery.',
});

// ───────────────────────── Act 6: The Big Interview ─────────────────────────
L.push({
  id: '6-1', act: 6, title: 'Design a URL Shortener', boss: true,
  brief: [
    'Interview time. "Design a URL shortener like short links on social media. 20,000 requests a second, 95% are redirects."',
    'Blank board, every part unlocked. Fast redirects, few errors, and the interviewer is watching the bill.',
  ],
  concept: {
    title: 'Read-heavy key-value design',
    body: 'A short code maps to a long URL: a simple key-value lookup, read far more often than written. The hot path is redirect: load balancer, stateless servers, a big cache in front of the store. Codes come from a counter encoded in base62 or a hash.',
    tip: 'Estimate first: 20k reads/s with a 98% cache hit means only ~400 lookups/s reach the database.',
  },
  traffic: { peak: 20000, mix: MIX(0, 0.95, 0.05), shape: 'flat' },
  goals: { err: 0.005, p95: 150 },
  budget: 3000, lean: 2700,
  palette: ['lb', 'cdn', 'cache', 'replica', 'queue', 'worker', 'ratelimit', 'geo'],
  start: g([U], []),
  solution: g(
    [U, N('lb', 'lb', 220, 250), N('app', 'app', 400, 250, { size: 'M', count: 30 }), N('cache', 'cache', 580, 140, { size: 'L' }), N('db', 'db', 760, 250, { size: 'L' })],
    [['u', 'lb'], ['lb', 'app'], ['app', 'cache'], ['cache', 'db'], ['app', 'db']],
  ),
  hints: [
    'Start with Users, Load balancer, App servers and a Database, then make the read path fast.',
    'A large cache answers almost every redirect without touching the database.',
    'About 30 M servers, cache L, and an L database. M servers give the most requests per dollar here.',
  ],
  debrief: 'Hired for round two! Load balancer, stateless fleet, big cache, small database: the classic read-heavy shape.',
});

L.push({
  id: '6-2', act: 6, title: 'Design a News Feed', boss: true,
  brief: [
    '"Design the home feed for a social network. 30,000 requests a second: lots of images, scrolling and posting. 30% of traffic is bots, and a viral moment doubles traffic halfway through."',
    'Posts must be saved within 30 seconds. Everything is unlocked.',
  ],
  concept: {
    title: 'Putting it together',
    body: 'Real designs combine everything: a CDN for media, a rate limiter at the edge, autoscaled stateless servers, a cache for hot feeds, replicas for reads, and a queue so posting stays fast while fan-out happens in the background.',
    tip: 'Mention fan-out on write (precompute each follower\'s feed) versus fan-out on read, and the celebrity problem.',
  },
  traffic: { peak: 30000, mix: MIX(0.4, 0.5, 0.1), shape: 'flat', bots: 0.3 },
  events: [{ kind: 'spike', at: 18, dur: 10, mult: 2, rise: 3, label: 'Viral moment' }],
  goals: { err: 0.01, p95: 200, delay: 30 },
  budget: 3700, lean: 3300,
  palette: ['lb', 'cdn', 'cache', 'replica', 'queue', 'worker', 'ratelimit', 'geo'],
  start: g([U], []),
  solution: g(
    [U, N('cdn', 'cdn', 200, 70), N('rl', 'ratelimit', 170, 250, { limit: 'balanced' }), N('lb', 'lb', 300, 250), N('app', 'app', 440, 250, { size: 'M', count: 18, autoscale: true, max: 40 }), N('cache', 'cache', 600, 120, { size: 'L' }), N('q', 'queue', 600, 400), N('wk', 'worker', 720, 440, { count: 6 }), N('db', 'db', 800, 250, { size: 'L' })],
    [['u', 'cdn'], ['u', 'rl'], ['rl', 'lb'], ['lb', 'app'], ['app', 'cache'], ['cache', 'db'], ['app', 'q'], ['q', 'wk'], ['wk', 'db']],
  ),
  hints: [
    'Static media to a CDN and bots to a rate limiter remove more than half the load before your servers see it.',
    'Autoscale the app servers for the viral moment, cache the feed, and queue the posts.',
    'Balanced limiter, M servers autoscaling from about 18 up to 40, cache L, a queue with about 6 workers, one L database.',
  ],
  debrief: 'Edge, gateway, autoscaled fleet, cache, queue, database. You just drew the architecture behind most social apps.',
});

L.push({
  id: '6-3', act: 6, title: 'Black Friday', boss: true,
  brief: [
    '"Final round. It\'s Black Friday for a shopping app: 25,000 requests a second, a bot army, doors-open rush at second 10, a server crash at 20 and the primary database dies at 28."',
    'Survive all of it. Orders can be processed within 30 seconds.',
  ],
  concept: {
    title: 'Designing for failure',
    body: 'At scale, something is always broken. Resilient systems assume failure: redundancy everywhere, automatic failover, queues to absorb bursts, limits to shed abuse, and autoscaling for surges. The goal is graceful degradation, never a total outage.',
    tip: 'Close every design by walking through failure modes and how the system degrades. It is what separates senior answers.',
  },
  traffic: { peak: 25000, mix: MIX(0.35, 0.45, 0.2), shape: 'flat', bots: 0.25 },
  events: [
    { kind: 'spike', at: 10, dur: 12, mult: 2, rise: 3, label: 'Doors open' },
    { kind: 'kill', type: 'app', count: 6, at: 20, label: 'Six servers crashed' },
    { kind: 'kill', type: 'db', at: 28, label: 'Primary database died' },
  ],
  goals: { err: 0.01, p95: 250, delay: 30 },
  budget: 3900, lean: 3500,
  palette: ['lb', 'cdn', 'cache', 'replica', 'queue', 'worker', 'ratelimit', 'geo'],
  start: g([U], []),
  solution: g(
    [U, N('cdn', 'cdn', 200, 70), N('rl', 'ratelimit', 170, 250, { limit: 'balanced' }), N('lb', 'lb', 300, 250), N('app', 'app', 440, 250, { size: 'M', count: 20, autoscale: true, max: 40 }), N('cache', 'cache', 600, 120, { size: 'L' }), N('q', 'queue', 600, 400), N('wk', 'worker', 720, 440, { count: 9 }), N('db', 'db', 800, 250, { size: 'L', failover: true }), N('rep', 'replica', 800, 120, { size: 'S' })],
    [['u', 'cdn'], ['u', 'rl'], ['rl', 'lb'], ['lb', 'app'], ['app', 'cache'], ['cache', 'rep'], ['cache', 'db'], ['app', 'q'], ['q', 'wk'], ['wk', 'db'], ['db', 'rep']],
  ),
  hints: [
    'List the threats: bots, a surge, lost servers, a dead primary. Each one has a part that answers it.',
    'Rate limiter for bots, autoscaling for the surge and lost servers, a queue for orders, a replica plus failover for the database.',
    'Balanced limiter, autoscaling M servers (min about 20, max 40), cache L, queue with about 9 workers, L database with failover and an S replica.',
  ],
  debrief: 'Every disaster hit and customers barely noticed. You are hired as CTO. Glimmer is in good hands.',
});

export const LEVELS = L.map((l, i) => ({ ...l, index: i, xp: l.boss ? 600 : 100 + 50 * (l.act - 1), duration: l.duration || 40, events: l.events || [] }));
export const LEVEL_BY_ID = Object.fromEntries(LEVELS.map((l) => [l.id, l]));
export const levelsInAct = (n) => LEVELS.filter((l) => l.act === n);
