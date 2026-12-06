// The public "registry" the simulated port can pull from: real image names,
// realistic sizes (MB, uncompressed) and what a container of each one does
// when it starts. Built images get their behaviour from the Dockerfile.

const web = (port, banner, extra = {}) => ({ kind: 'web', port, banner, ...extra });

export const REGISTRY = {
  'hello-world': { tags: { latest: 0.02 }, app: { kind: 'oneshot', output: [
    '',
    'Hello from Docker!',
    'This message shows that your installation appears to be working correctly.',
    '',
    'To generate this message, Docker took the following steps:',
    ' 1. The Docker client contacted the Docker daemon.',
    ' 2. The Docker daemon pulled the "hello-world" image from the Docker Hub.',
    ' 3. The Docker daemon created a new container from that image which runs the',
    '    executable that produces the output you are currently reading.',
    ' 4. The Docker daemon streamed that output to the Docker client, which sent it',
    '    to your terminal.',
  ] }, color: '#5EC8F2' },
  nginx: { tags: { latest: 192, '1.27': 192, alpine: 48, '1.27-alpine': 48 }, app: web(80, '<h1>Welcome to nginx!</h1>', { logs: ['/docker-entrypoint.sh: Configuration complete; ready for start up', 'nginx: start worker processes'], server: 'nginx' }), color: '#3FB950', workdir: '/' },
  httpd: { tags: { latest: 148, '2.4': 148, alpine: 62 }, app: web(80, '<html><body><h1>It works!</h1></body></html>', { logs: ['AH00094: Command line: \'httpd -D FOREGROUND\''] }), color: '#E5534B' },
  redis: { tags: { latest: 117, '7': 117, '7-alpine': 41, alpine: 41 }, app: { kind: 'web', port: 6379, proto: 'redis', logs: ['* Redis version=7.4.1', '* Ready to accept connections tcp'] }, color: '#DC382D' },
  postgres: { tags: { latest: 432, '16': 432, '16-alpine': 243 }, app: { kind: 'web', port: 5432, proto: 'postgres', needsEnv: ['POSTGRES_PASSWORD'], dataDir: '/var/lib/postgresql/data', logs: ['database system is ready to accept connections'], failLogs: ['Error: Database is uninitialized and superuser password is not specified.', '       You must specify POSTGRES_PASSWORD to a non-empty value for the', '       superuser. For example, "-e POSTGRES_PASSWORD=password" on "docker run".'] }, color: '#336791' },
  mysql: { tags: { latest: 586, '8.4': 586 }, app: { kind: 'web', port: 3306, proto: 'mysql', needsEnv: ['MYSQL_ROOT_PASSWORD'], dataDir: '/var/lib/mysql', logs: ["[Server] /usr/sbin/mysqld: ready for connections. Version: '8.4.3'  port: 3306"], failLogs: ['[ERROR] [Entrypoint]: Database is uninitialized and password option is not specified', '    You need to specify one of the following as an environment variable:', '    - MYSQL_ROOT_PASSWORD', '    - MYSQL_ALLOW_EMPTY_PASSWORD', '    - MYSQL_RANDOM_ROOT_PASSWORD'] }, color: '#F29111' },
  mongo: { tags: { latest: 812, '8': 812 }, app: { kind: 'web', port: 27017, proto: 'mongo', dataDir: '/data/db', logs: ['Waiting for connections on port 27017'] }, color: '#47A248' },
  alpine: { tags: { latest: 7.8, '3.20': 7.8 }, app: { kind: 'shell', os: 'Alpine Linux v3.20' }, color: '#0D597F' },
  busybox: { tags: { latest: 4.3 }, app: { kind: 'shell', os: 'BusyBox v1.36.1' }, color: '#B48EAD' },
  ubuntu: { tags: { latest: 78, '24.04': 78, '22.04': 77 }, app: { kind: 'shell', os: 'Ubuntu 24.04.1 LTS' }, color: '#E95420' },
  debian: { tags: { latest: 117, 'bookworm-slim': 74 }, app: { kind: 'shell', os: 'Debian GNU/Linux 12 (bookworm)' }, color: '#A80030' },
  node: { tags: { latest: 1100, '20': 1100, '22': 1120, '20-slim': 240, '22-slim': 245, '20-alpine': 135, '22-alpine': 140 }, app: { kind: 'shell', os: 'Node.js v20.18.0', repl: 'Welcome to Node.js v20.18.0.' }, color: '#5FA04E' },
  python: { tags: { latest: 1020, '3.12': 1020, '3.12-slim': 130, '3.12-alpine': 55 }, app: { kind: 'shell', os: 'Python 3.12.7', repl: 'Python 3.12.7 (main) [GCC 12.2.0] on linux' }, color: '#3776AB' },
  golang: { tags: { latest: 850, '1.23': 850, '1.23-alpine': 260 }, app: { kind: 'shell', os: 'go1.23.2 linux/amd64' }, color: '#00ADD8' },
  'eclipse-temurin': { tags: { '21-jre': 270, '21-jdk': 460 }, app: { kind: 'shell', os: 'OpenJDK 21' }, color: '#F89820' },
  'gcr.io/distroless/static': { tags: { latest: 2 }, app: { kind: 'none' }, color: '#9AA4AF' },
  'gcr.io/distroless/nodejs20': { tags: { latest: 128 }, app: { kind: 'none' }, color: '#9AA4AF' },
  scratch: { tags: { latest: 0 }, app: { kind: 'none' }, color: '#9AA4AF', virtual: true },
  'docker/whalesay': { tags: { latest: 247 }, app: { kind: 'shell', os: 'Ubuntu 14.04', whale: true }, color: '#1D63ED' },
  traefik: { tags: { latest: 180, 'v3.2': 180 }, app: web(80, '404 page not found', { logs: ['Configuration loaded from flags.'] }), color: '#24A1C1' },
  // Port Meridian's own private registry (used by the fleet levels).
  'meridian/shop': { tags: { '1.0': 96, '1.1': 97, '2.0': 98 }, app: web(8080, 'Meridian Shop v1.0', { health: '/healthz', cpu: 0.25 }), versions: { '1.1': { banner: 'Meridian Shop v1.1' }, '2.0': { crash: 'panic: config key "PAYMENT_URL" not set' } }, color: '#F2B134' },
  'meridian/api': { tags: { '1.0': 84, '1.4': 85 }, app: web(3000, '{"service":"api","ok":true}', { health: '/health', cpu: 0.2, connectsEnv: 'DB_HOST', needsEnv: ['DB_PASSWORD'], failLogs: ['FATAL: DB_PASSWORD is not set: the api cannot log in to the database'] }), color: '#E58E26' },
  'meridian/tracker': { tags: { '1.0': 64 }, app: web(9000, 'Tracker: 1,204 vessels in range', { health: '/ready', cpu: 0.4, mem: 300 }), color: '#22B5A3' },
  'meridian/ledger': { tags: { '1.0': 70 }, app: { kind: 'oneshot', output: ['Reconciling manifests... 3,112 entries', 'Ledger balanced. Exiting.'] }, color: '#8E7CC3' },
};

export function splitRef(ref) {
  let r = String(ref || '').trim();
  let digest = null;
  if (r.includes('@')) [r, digest] = r.split('@');
  const slash = r.lastIndexOf('/');
  const colon = r.lastIndexOf(':');
  if (colon > slash) return { repo: r.slice(0, colon), tag: r.slice(colon + 1), digest };
  return { repo: r, tag: 'latest', digest };
}

export function normRef(ref) {
  const { repo, tag } = splitRef(ref);
  return `${repo.replace(/^docker\.io\/(library\/)?/, '').replace(/^library\//, '')}:${tag}`;
}

// Looks an image up in the public registry. Returns null when it does not exist.
export function registryLookup(ref) {
  const { repo, tag } = splitRef(normRef(ref));
  const r = REGISTRY[repo];
  if (!r) return { error: 'repo', repo, tag };
  if (!(tag in r.tags)) return { error: 'tag', repo, tag };
  const app = { ...r.app, ...(r.versions?.[tag] || {}) };
  return { repo, tag, size: r.tags[tag], app, color: r.color, os: r.app.os };
}

export const PALETTE = ['#F2B134', '#E5534B', '#3FB950', '#5EC8F2', '#B48EAD', '#E58E26', '#22B5A3', '#8E7CC3', '#D9480F', '#1D63ED'];
export function colorFor(ref) {
  const { repo } = splitRef(normRef(ref));
  if (REGISTRY[repo]) return REGISTRY[repo].color;
  let h = 0;
  for (const c of repo) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}
