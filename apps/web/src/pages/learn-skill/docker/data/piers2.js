// Piers 5-8: Compose convoys, then the Kubernetes fleet.
import { ctr, running, curlOk, ran, compose, yamlDocs, k } from '../engine/checks.js';
import { CARGO_CTX, CARGO_APP } from './piers1.js';

const svcRunning = (w, svc) => w.containers.some((c) => c.labels.project === 'harbor' && c.labels.service === svc && c.status === 'running');
const svcCtr = (w, svc) => w.containers.find((c) => c.labels.project === 'harbor' && c.labels.service === svc);

// ── Pier 5: Convoy (docker compose) ────────────────────────────────
const pier5 = [
  {
    id: '5-1',
    title: 'The First Convoy',
    client: 'Captain Ines Varga',
    brief: "Typing docker run flags by hand is how cargo gets lost. Write it down instead: a compose.yaml with one service, beacon, running nginx with port 8080 published to 80. Bring it up in the background and curl it.",
    files: { 'compose.yaml': 'services:\n  beacon:\n    image: \n' },
    editable: ['compose.yaml'],
    lesson: {
      title: 'Compose files',
      body: [
        'compose.yaml describes containers as services: image, ports, environment, volumes. The file is the documentation.',
        'docker compose up -d creates a network and starts every service in the background. docker compose ps lists them, docker compose down removes them.',
        'Indentation is the structure in YAML: two spaces per level, lists start with "- ".',
      ],
      example: 'services:\n  web:\n    image: nginx\n    ports:\n      - "8080:80"',
    },
    objectives: [
      { label: 'compose.yaml defines the beacon service with nginx', test: (w) => /^nginx/.test(compose(w)?.services?.beacon?.image || '') },
      { label: 'beacon is running', test: (w) => svcRunning(w, 'beacon') },
      { label: 'curl localhost:8080 shows nginx', test: (w) => curlOk(w, 8080, /nginx/) },
    ],
    bonus: { label: 'Check the convoy with docker compose ps', test: (w) => ran(w, /docker compose ps|docker-compose ps/) },
    hints: ['Set image: nginx, then add a ports: list under beacon.', 'Quote port mappings: - "8080:80"', 'Then docker compose up -d && curl localhost:8080'],
    solution: { files: { 'compose.yaml': 'services:\n  beacon:\n    image: nginx\n    ports:\n      - "8080:80"\n' }, commands: ['docker compose up -d', 'docker compose ps', 'curl localhost:8080'] },
  },
  {
    id: '5-2',
    title: 'Supply Lines',
    client: 'Quartermaster Ada Okafor',
    brief: "Two services, one convoy: the manifest api (meridian/api:1.4) and its postgres:16 database, db. Compose puts them on one network where service names are hostnames. Wire DB_HOST and both passwords, make api start after db, and publish api on 3000.",
    files: { 'compose.yaml': 'services:\n  api:\n    image: meridian/api:1.4\n    ports:\n      - "3000:3000"\n\n  db:\n    image: postgres:16\n' },
    editable: ['compose.yaml'],
    lesson: {
      title: 'Service names and depends_on',
      body: [
        'Inside a Compose project, each service is reachable by its name: the api reaches the database at host db.',
        'environment: sets variables, as a map (KEY: value) or a list (- KEY=value).',
        'depends_on: [db] makes Compose start db before api.',
      ],
      example: 'services:\n  api:\n    image: my-api\n    environment:\n      DB_HOST: db\n    depends_on:\n      - db\n  db:\n    image: postgres:16\n    environment:\n      POSTGRES_PASSWORD: secret',
    },
    objectives: [
      { label: 'db runs with POSTGRES_PASSWORD set', test: (w) => svcRunning(w, 'db') && !!svcCtr(w, 'db').env.POSTGRES_PASSWORD },
      { label: 'api depends on db', test: (w) => { const d = compose(w)?.services?.api?.depends_on; return Array.isArray(d) ? d.includes('db') : !!d?.db; } },
      { label: 'api is running and connected', test: (w) => svcRunning(w, 'api') },
      { label: 'curl localhost:3000 answers', test: (w) => curlOk(w, 3000, /api/) },
    ],
    bonus: { label: 'Write environment as a map (KEY: value)', test: (w) => { const e = compose(w)?.services?.api?.environment; return !!e && !Array.isArray(e); } },
    hints: ['api needs DB_HOST and DB_PASSWORD; db needs POSTGRES_PASSWORD (same password).', 'DB_HOST is the service name: db. Add depends_on: [db] under api.', 'Add environment: {DB_HOST: db, DB_PASSWORD: harbor} to api, environment: {POSTGRES_PASSWORD: harbor} to db, then docker compose up -d && curl localhost:3000'],
    solution: { files: { 'compose.yaml': 'services:\n  api:\n    image: meridian/api:1.4\n    ports:\n      - "3000:3000"\n    environment:\n      DB_HOST: db\n      DB_PASSWORD: harbor\n    depends_on:\n      - db\n\n  db:\n    image: postgres:16\n    environment:\n      POSTGRES_PASSWORD: harbor\n' }, commands: ['docker compose up -d', 'curl localhost:3000'] },
  },
  {
    id: '5-3',
    title: 'Wait for the Tide',
    client: 'Engine room',
    brief: "depends_on only waits for db to start, not to be ready. Real databases take seconds to accept connections. Give db a healthcheck using pg_isready, and make api wait until db is healthy.",
    files: { 'compose.yaml': 'services:\n  api:\n    image: meridian/api:1.4\n    ports:\n      - "3000:3000"\n    environment:\n      DB_HOST: db\n      DB_PASSWORD: harbor\n    depends_on:\n      - db\n\n  db:\n    image: postgres:16\n    environment:\n      POSTGRES_PASSWORD: harbor\n' },
    editable: ['compose.yaml'],
    lesson: {
      title: 'Healthchecks and conditions',
      body: [
        'healthcheck: runs a test command inside the container on an interval; the container becomes healthy or unhealthy.',
        'For Postgres: test: ["CMD", "pg_isready", "-U", "postgres"].',
        'depends_on in long form waits for health: depends_on: {db: {condition: service_healthy}}.',
      ],
      example: 'db:\n  healthcheck:\n    test: ["CMD", "pg_isready", "-U", "postgres"]\n    interval: 5s\n    retries: 5\napi:\n  depends_on:\n    db:\n      condition: service_healthy',
    },
    objectives: [
      { label: 'db has a pg_isready healthcheck and is healthy', test: (w) => svcCtr(w, 'db')?.health?.status === 'healthy' },
      { label: 'api waits for condition: service_healthy', test: (w) => compose(w)?.services?.api?.depends_on?.db?.condition === 'service_healthy' },
      { label: 'api is running', test: (w) => svcRunning(w, 'api') && curlOk(w, 3000) },
    ],
    bonus: { label: 'Set an interval and retries on the healthcheck', test: (w) => { const h = compose(w)?.services?.db?.healthcheck; return !!h?.interval && !!h?.retries; } },
    hints: ['Add a healthcheck: block under db with test: ["CMD", "pg_isready", "-U", "postgres"].', 'Replace the list form of depends_on with the map form: db: then condition: service_healthy.', 'Then docker compose up -d, docker compose ps should show db (healthy), and curl localhost:3000.'],
    solution: { files: { 'compose.yaml': 'services:\n  api:\n    image: meridian/api:1.4\n    ports:\n      - "3000:3000"\n    environment:\n      DB_HOST: db\n      DB_PASSWORD: harbor\n    depends_on:\n      db:\n        condition: service_healthy\n\n  db:\n    image: postgres:16\n    environment:\n      POSTGRES_PASSWORD: harbor\n    healthcheck:\n      test: ["CMD", "pg_isready", "-U", "postgres"]\n      interval: 5s\n      retries: 5\n' }, commands: ['docker compose up -d', 'docker compose ps', 'curl localhost:3000'] },
  },
  {
    id: '5-4',
    title: 'Persistent Holds',
    client: 'Quartermaster Ada Okafor',
    brief: "docker compose down wipes the database, and the quartermaster is not amused. Give db a named volume declared in the file, add a record, take the convoy down and up again, and show the record survived.",
    files: { 'compose.yaml': 'services:\n  db:\n    image: postgres:16\n    environment:\n      POSTGRES_PASSWORD: harbor\n' },
    editable: ['compose.yaml'],
    lesson: {
      title: 'Volumes in Compose',
      body: [
        'Under a service: volumes: - ledger:/var/lib/postgresql/data mounts a named volume.',
        'Named volumes must also be declared at the top level, in a volumes: section (an empty entry like ledger: is enough).',
        'docker compose down keeps named volumes. docker compose down -v deletes them too: careful!',
      ],
      example: 'services:\n  db:\n    image: postgres:16\n    volumes:\n      - ledger:/var/lib/postgresql/data\nvolumes:\n  ledger:',
    },
    objectives: [
      { label: 'db mounts a declared named volume at /var/lib/postgresql/data', test: (w) => { const d = compose(w); return !!d?.volumes && (d.services.db.volumes || []).some((v) => String(v).endsWith(':/var/lib/postgresql/data') && String(v).split(':')[0] in d.volumes); } },
      { label: 'Wrote a row into a manifests table', test: (w) => w.writes.some((x) => x.table === 'manifests') },
      { label: 'After down and up, the row is still there', test: (w) => w.stats.composeDowns > 0 && w.reads.some((r) => r.table === 'manifests' && r.rows > 0 && !w.writes.some((x) => x.container === r.id)) },
    ],
    bonus: { label: 'Never ran down -v', test: (w) => !ran(w, /compose down.*-v|compose down.*--volumes/) },
    hints: ['Add volumes: - ledger:/var/lib/postgresql/data under db, and a top-level volumes: with ledger:', 'docker compose exec db psql -U postgres -c "CREATE TABLE manifests (id int)", then an INSERT.', 'docker compose down, docker compose up -d, then SELECT count(*) FROM manifests through docker compose exec.'],
    solution: { files: { 'compose.yaml': 'services:\n  db:\n    image: postgres:16\n    environment:\n      POSTGRES_PASSWORD: harbor\n    volumes:\n      - ledger:/var/lib/postgresql/data\n\nvolumes:\n  ledger:\n' }, commands: ['docker compose up -d', 'docker compose exec db psql -U postgres -c "CREATE TABLE manifests (id int)"', 'docker compose exec db psql -U postgres -c "INSERT INTO manifests VALUES (1)"', 'docker compose down', 'docker compose up -d', 'docker compose exec db psql -U postgres -c "SELECT count(*) FROM manifests"'] },
  },
  {
    id: '5-5',
    title: 'The Full Convoy',
    big: true,
    client: 'Meridian Shipping Co.',
    brief: "Time for the whole stack in one file. The cargo API is built from this folder's Dockerfile and keeps its crate counts in Redis. Write a compose.yaml with api (built here, port 3000, REDIS_HOST=cache) and cache (redis:7-alpine, healthy before api starts). The api must come back on its own after a storm.",
    files: { 'compose.yaml': '# api: build: . (port 3000, REDIS_HOST=cache)\n# cache: redis:7-alpine with a healthcheck\nservices:\n', Dockerfile: 'FROM node:20-alpine\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci --omit=dev\nCOPY . .\nEXPOSE 3000\nCMD ["node", "server.js"]\n', '.dockerignore': 'node_modules\n.git\n.env\n' },
    editable: ['compose.yaml'],
    readonlyFiles: ['Dockerfile', '.dockerignore'],
    context: CARGO_CTX,
    app: { ...CARGO_APP, connectsEnv: 'REDIS_HOST' },
    lesson: {
      title: 'Building in Compose',
      body: [
        'build: . tells Compose to build the image from the Dockerfile in this folder instead of pulling one. docker compose up --build rebuilds it.',
        'restart: unless-stopped works in Compose like the docker run flag.',
        'Redis answers redis-cli ping with PONG: a perfect healthcheck test.',
      ],
      example: 'services:\n  api:\n    build: .\n    restart: unless-stopped\n  cache:\n    image: redis:7-alpine\n    healthcheck:\n      test: ["CMD", "redis-cli", "ping"]',
    },
    objectives: [
      { label: 'api is built from the Dockerfile and running', test: (w) => compose(w)?.services?.api?.build !== undefined && svcRunning(w, 'api') },
      { label: 'cache runs redis and is healthy', test: (w) => /^redis/.test(svcCtr(w, 'cache')?.image || '') && svcCtr(w, 'cache')?.health?.status === 'healthy' },
      { label: 'api waits for a healthy cache', test: (w) => compose(w)?.services?.api?.depends_on?.cache?.condition === 'service_healthy' },
      { label: 'After harbor storm, curl localhost:3000 still answers', test: (w) => (w.flags.storm || 0) > 0 && svcRunning(w, 'api') && w.curls.some((c, i) => c.ok && c.port === 3000 && i >= (w.flags.stormCurlIndex ?? 0)) },
    ],
    bonus: { label: 'cache comes back after the storm too', test: (w) => (w.flags.storm || 0) > 0 && svcRunning(w, 'cache') },
    hints: ['api: build: . ports - "3000:3000", environment REDIS_HOST: cache, restart: unless-stopped.', 'cache: image redis:7-alpine with healthcheck test ["CMD", "redis-cli", "ping"]; api depends_on cache with condition service_healthy.', 'docker compose up -d, harbor storm, then curl localhost:3000.'],
    solution: { files: { 'compose.yaml': 'services:\n  api:\n    build: .\n    ports:\n      - "3000:3000"\n    environment:\n      REDIS_HOST: cache\n    restart: unless-stopped\n    depends_on:\n      cache:\n        condition: service_healthy\n\n  cache:\n    image: redis:7-alpine\n    restart: unless-stopped\n    healthcheck:\n      test: ["CMD", "redis-cli", "ping"]\n      interval: 5s\n' }, commands: ['docker compose up -d', 'harbor storm', 'curl localhost:3000'] },
  },
];

// ── Kubernetes shared manifests ─────────────────────────────────────
const SHOP_DEPLOY = (replicas = 3, image = 'meridian/shop:1.0', extra = '') => `apiVersion: apps/v1
kind: Deployment
metadata:
  name: shop
spec:
  replicas: ${replicas}
  selector:
    matchLabels:
      app: shop
  template:
    metadata:
      labels:
        app: shop
    spec:
      containers:
      - name: shop
        image: ${image}
        ports:
        - containerPort: 8080
${extra}`;
const SHOP_SVC = `apiVersion: v1
kind: Service
metadata:
  name: shop
spec:
  selector:
    app: shop
  ports:
  - port: 80
    targetPort: 8080
`;

// ── Pier 6: The Fleet (Kubernetes basics) ──────────────────────────
const pier6 = [
  {
    id: '6-1',
    title: 'Commission a Ship',
    client: 'Admiral Thandiwe Nkosi',
    brief: "Port Meridian has outgrown one dock. You now command a fleet: a Kubernetes cluster of three ships (nodes). Its smallest unit of cargo is a Pod. Finish beacon.yaml so it describes a Pod called beacon running nginx, apply it, and check it is Running.",
    kube: true,
    files: { 'beacon.yaml': 'apiVersion: v1\nkind: Pod\nmetadata:\n  name: \n  labels:\n    app: beacon\nspec:\n  containers:\n  # - name: ...\n  #   image: ...\n' },
    editable: ['beacon.yaml'],
    lesson: {
      title: 'Pods and kubectl apply',
      body: [
        'Kubernetes is declarative: you write the state you want in YAML and the cluster makes it so.',
        'Every object has apiVersion, kind, metadata (name, labels) and spec. A Pod\'s spec lists its containers, each with a name and an image.',
        'kubectl apply -f FILE sends it; kubectl get pods shows the result; kubectl describe pod NAME explains problems.',
      ],
      example: 'apiVersion: v1\nkind: Pod\nmetadata:\n  name: web\nspec:\n  containers:\n  - name: web\n    image: nginx\n\n$ kubectl apply -f web.yaml\n$ kubectl get pods',
    },
    objectives: [
      { label: 'Pod beacon exists', test: (w) => !!k.get(w, 'Pod', 'beacon') },
      { label: 'It runs nginx and is Running', test: (w) => /^nginx/.test(k.get(w, 'Pod', 'beacon')?.spec.containers[0].image || '') && k.get(w, 'Pod', 'beacon')?.status.ready },
    ],
    bonus: { label: 'See which ship it landed on (kubectl get pods -o wide)', test: (w) => ran(w, /(kubectl|k) get (po|pods?).*-o wide/) },
    hints: ['Set metadata.name to beacon.', 'Under containers:, add - name: beacon and image: nginx (the dash line and the image line share the same indent for their keys).', 'Then kubectl apply -f beacon.yaml && kubectl get pods -o wide'],
    solution: { files: { 'beacon.yaml': 'apiVersion: v1\nkind: Pod\nmetadata:\n  name: beacon\n  labels:\n    app: beacon\nspec:\n  containers:\n  - name: beacon\n    image: nginx\n' }, commands: ['kubectl apply -f beacon.yaml', 'kubectl get pods -o wide'] },
  },
  {
    id: '6-2',
    title: 'A Fleet, Not a Boat',
    client: 'Admiral Thandiwe Nkosi',
    brief: "A lone Pod that sinks stays sunk. A Deployment keeps a fleet of identical Pods alive. Write shop.yaml: a Deployment called shop with 3 replicas of meridian/shop:1.0. Then sink one of its pods with kubectl delete pod and watch the fleet replace it.",
    kube: true,
    files: { 'shop.yaml': 'apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: shop\nspec:\n  replicas: 1\n  selector:\n    matchLabels:\n      app: shop\n  template:\n    metadata:\n      labels:\n        app: store\n    spec:\n      containers:\n      - name: shop\n        image: meridian/shop:1.0\n' },
    editable: ['shop.yaml'],
    lesson: {
      title: 'Deployments, ReplicaSets and labels',
      body: [
        'A Deployment owns a ReplicaSet, which keeps exactly replicas Pods running. Delete a Pod and a new one appears.',
        'The selector finds the Pods by label. selector.matchLabels must match template.metadata.labels, or the API rejects the Deployment.',
        'kubectl get deploy, kubectl get rs and kubectl get pods show the three layers.',
      ],
      example: 'spec:\n  replicas: 3\n  selector:\n    matchLabels:\n      app: shop\n  template:\n    metadata:\n      labels:\n        app: shop',
    },
    objectives: [
      { label: 'Deployment shop has 3 ready replicas', test: (w) => k.deployReady(w, 'shop', 3) },
      { label: 'Deleted a shop pod', test: (w) => w.deleted.some((d) => d.kind === 'Pod' && d.name.startsWith('shop-')) },
      { label: 'The fleet healed itself: 3 ready again', test: (w) => w.deleted.some((d) => d.kind === 'Pod' && d.name.startsWith('shop-')) && k.deployReady(w, 'shop', 3) },
    ],
    bonus: { label: 'Look at the ReplicaSet with kubectl get rs', test: (w) => ran(w, /(kubectl|k) get (rs|replicasets?)/) },
    hints: ['Apply it and read the error: the selector and the template labels disagree.', 'Make template.metadata.labels app: shop, and replicas: 3.', 'kubectl apply -f shop.yaml, kubectl get pods, then kubectl delete pod <one of the names> and kubectl get pods again.'],
    solution: { files: { 'shop.yaml': SHOP_DEPLOY(3) }, commands: ['kubectl apply -f shop.yaml', 'kubectl get rs', 'kubectl get pods', '@delete-first-pod shop', 'kubectl get pods'] },
  },
  {
    id: '6-3',
    title: 'A Lighthouse for the Fleet',
    client: 'Harbour pilot Kofi Mensah',
    brief: "Pods come and go with new IP addresses every time. Ships need one fixed lighthouse to steer by. The shop Service is applied, but it guides nobody: it has no endpoints. Fix it, and prove it from inside the cluster with a curl from a shop pod to http://shop.",
    kube: true,
    setup: ['kubectl apply -f shop.yaml'],
    files: { 'shop.yaml': SHOP_DEPLOY(3), 'shop-svc.yaml': 'apiVersion: v1\nkind: Service\nmetadata:\n  name: shop\nspec:\n  selector:\n    app: shops\n  ports:\n  - port: 80\n    targetPort: 80\n' },
    editable: ['shop-svc.yaml'],
    readonlyFiles: ['shop.yaml'],
    lesson: {
      title: 'Services',
      body: [
        'A Service is a stable name and IP in front of a changing set of Pods. Its selector picks Pods by label; the Ready ones become its endpoints.',
        'port is what clients connect to; targetPort is the port the container listens on (containerPort).',
        'Inside the cluster, Pods reach a Service by its name: http://shop. kubectl get endpoints shop shows who is behind it.',
      ],
      example: 'kind: Service\nspec:\n  selector:\n    app: web\n  ports:\n  - port: 80\n    targetPort: 8080\n\n$ kubectl get endpoints web\n$ kubectl exec deploy/web -- curl http://web',
    },
    objectives: [
      { label: 'Service shop has 3 endpoints', test: (w) => k.endpoints(w, 'shop').length >= 3 },
      { label: 'An in-cluster curl to http://shop reaches the shop', test: (w) => w.curls.some((c) => c.ok && c.from && c.svc === 'shop') },
    ],
    bonus: { label: 'Check kubectl get endpoints shop', test: (w) => ran(w, /(kubectl|k) get (ep|endpoints)/) },
    hints: ['kubectl get endpoints shop says <none>: the selector matches no pods. Compare it with the pods\' labels (kubectl get pods --show-labels).', 'The selector should be app: shop, and the shop container listens on 8080, so targetPort: 8080.', 'kubectl apply -f shop-svc.yaml, kubectl get endpoints shop, kubectl exec deploy/shop -- curl http://shop'],
    solution: { files: { 'shop-svc.yaml': SHOP_SVC }, commands: ['kubectl apply -f shop-svc.yaml', 'kubectl get endpoints shop', 'kubectl exec deploy/shop -- curl http://shop'] },
  },
  {
    id: '6-4',
    title: 'Sealed Orders',
    client: 'Quartermaster Ada Okafor',
    brief: "The manifest api (meridian/api:1.4) needs to know where the ledger database is and its password. Configuration does not belong in the image: put DB_HOST in a ConfigMap called api-config and DB_PASSWORD in a Secret called api-secrets, and point the api Deployment at both.",
    kube: true,
    setup: ['kubectl apply -f ledger.yaml'],
    files: {
      'ledger.yaml': 'apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: ledger-db\nspec:\n  replicas: 1\n  selector:\n    matchLabels:\n      app: ledger-db\n  template:\n    metadata:\n      labels:\n        app: ledger-db\n    spec:\n      containers:\n      - name: postgres\n        image: postgres:16\n        env:\n        - name: POSTGRES_PASSWORD\n          value: harbor\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: ledger-db\nspec:\n  selector:\n    app: ledger-db\n  ports:\n  - port: 5432\n',
      'api.yaml': 'apiVersion: v1\nkind: ConfigMap\nmetadata:\n  name: api-config\ndata:\n  DB_HOST: \n---\napiVersion: v1\nkind: Secret\nmetadata:\n  name: api-secrets\ntype: Opaque\nstringData:\n  DB_PASSWORD: \n---\napiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: api\nspec:\n  replicas: 2\n  selector:\n    matchLabels:\n      app: api\n  template:\n    metadata:\n      labels:\n        app: api\n    spec:\n      containers:\n      - name: api\n        image: meridian/api:1.4\n        # env: DB_HOST from api-config, DB_PASSWORD from api-secrets\n',
    },
    editable: ['api.yaml'],
    readonlyFiles: ['ledger.yaml'],
    lesson: {
      title: 'ConfigMaps and Secrets',
      body: [
        'A ConfigMap holds plain settings; a Secret holds sensitive ones. Under data: Secret values must be base64; stringData: takes plain text and encodes it for you.',
        'env: with valueFrom.configMapKeyRef or secretKeyRef pulls one key into a variable. envFrom: pulls every key at once.',
        'If a referenced ConfigMap or Secret is missing, the Pod stays in CreateContainerConfigError.',
      ],
      example: 'env:\n- name: DB_HOST\n  valueFrom:\n    configMapKeyRef:\n      name: api-config\n      key: DB_HOST\n- name: DB_PASSWORD\n  valueFrom:\n    secretKeyRef:\n      name: api-secrets\n      key: DB_PASSWORD',
    },
    objectives: [
      { label: 'ConfigMap api-config has DB_HOST: ledger-db', test: (w) => k.get(w, 'ConfigMap', 'api-config')?.data?.DB_HOST === 'ledger-db' },
      { label: 'Secret api-secrets holds DB_PASSWORD', test: (w) => { const s = k.get(w, 'Secret', 'api-secrets'); return !!(s?.stringData?.DB_PASSWORD || s?.data?.DB_PASSWORD); } },
      { label: 'The api reads both from them (no hard-coded values)', test: (w) => { const c = k.container(w, 'api'); if (!c) return false; const env = c.env || []; const from = c.envFrom || []; const cm = env.some((e) => e.valueFrom?.configMapKeyRef?.name === 'api-config') || from.some((f) => f.configMapRef?.name === 'api-config'); const sec = env.some((e) => e.valueFrom?.secretKeyRef?.name === 'api-secrets') || from.some((f) => f.secretRef?.name === 'api-secrets'); return cm && sec; } },
      { label: 'Deployment api has 2 ready pods', test: (w) => k.deployReady(w, 'api', 2) },
    ],
    bonus: { label: 'Use envFrom to load whole objects', test: (w) => (k.container(w, 'api')?.envFrom || []).length > 0 },
    hints: ['Fill in DB_HOST: ledger-db and a DB_PASSWORD (harbor) in the first two documents.', 'Add envFrom: with - configMapRef: {name: api-config} and - secretRef: {name: api-secrets} under the container.', 'kubectl apply -f api.yaml, then kubectl get pods. If a pod is stuck, kubectl describe pod NAME says why.'],
    solution: { files: { 'api.yaml': 'apiVersion: v1\nkind: ConfigMap\nmetadata:\n  name: api-config\ndata:\n  DB_HOST: ledger-db\n---\napiVersion: v1\nkind: Secret\nmetadata:\n  name: api-secrets\ntype: Opaque\nstringData:\n  DB_PASSWORD: harbor\n---\napiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: api\nspec:\n  replicas: 2\n  selector:\n    matchLabels:\n      app: api\n  template:\n    metadata:\n      labels:\n        app: api\n    spec:\n      containers:\n      - name: api\n        image: meridian/api:1.4\n        envFrom:\n        - configMapRef:\n            name: api-config\n        - secretRef:\n            name: api-secrets\n' }, commands: ['kubectl apply -f api.yaml', 'kubectl get pods'] },
  },
  {
    id: '6-5',
    title: 'Open to the Sea',
    big: true,
    client: 'Meridian Shipping Co.',
    brief: "Customers want to buy from the shop, from outside the harbour. Give the storefront its own namespace, storefront. Deploy the shop there (3 replicas) behind a LoadBalancer Service on port 80, find its external IP, and curl it from your laptop.",
    kube: true,
    files: { 'storefront.yaml': `# 1. a Namespace called storefront\n# 2. the shop Deployment, in that namespace\n# 3. a LoadBalancer Service, in that namespace\n${SHOP_DEPLOY(3)}` },
    editable: ['storefront.yaml'],
    lesson: {
      title: 'Namespaces and exposing services',
      body: [
        'Namespaces split one cluster into rooms. Put metadata.namespace on an object, and use -n NAME with kubectl to look inside.',
        'Service types: ClusterIP (inside only, the default), NodePort (a port on every node, 30000-32767) and LoadBalancer (a cloud load balancer with an external IP).',
        'kubectl get svc -n storefront shows the EXTERNAL-IP to curl.',
      ],
      example: 'apiVersion: v1\nkind: Namespace\nmetadata:\n  name: shop-room\n---\nkind: Service\nmetadata:\n  name: web\n  namespace: shop-room\nspec:\n  type: LoadBalancer',
    },
    objectives: [
      { label: 'Namespace storefront exists', test: (w) => !!w.kube?.namespaces.includes('storefront') },
      { label: 'shop runs 3 ready replicas in storefront', test: (w) => k.deployReady(w, 'shop', 3, 'storefront') },
      { label: 'A LoadBalancer Service fronts it', test: (w) => k.list(w, 'Service', 'storefront').some((s) => s.spec.type === 'LoadBalancer' && k.endpoints(w, s.metadata.name, 'storefront').length > 0) },
      { label: 'curl to the external IP reaches the shop', test: (w) => w.curls.some((c) => c.ok && c.via === 'lb') },
    ],
    bonus: { label: 'Nothing left behind in the default namespace', test: (w) => !k.get(w, 'Deployment', 'shop', 'default') },
    hints: ['Several objects can share one file, separated by --- lines. The Namespace must come first.', 'Add namespace: storefront under metadata of the Deployment and the Service. Service: type: LoadBalancer, selector app: shop, port 80, targetPort 8080.', 'kubectl apply -f storefront.yaml, kubectl get svc -n storefront, then curl http://EXTERNAL-IP'],
    solution: { files: { 'storefront.yaml': `apiVersion: v1\nkind: Namespace\nmetadata:\n  name: storefront\n---\n${SHOP_DEPLOY(3).replace('  name: shop\n', '  name: shop\n  namespace: storefront\n')}---\n${SHOP_SVC.replace('  name: shop\n', '  name: shop\n  namespace: storefront\n').replace('spec:\n', 'spec:\n  type: LoadBalancer\n')}` }, commands: ['kubectl apply -f storefront.yaml', 'kubectl get svc -n storefront', '@curl-lb storefront shop'] },
  },
];

// ── Pier 7: Fleet Operations ───────────────────────────────────────
const TRACKER = (probe, resources = '') => `apiVersion: apps/v1
kind: Deployment
metadata:
  name: tracker
spec:
  replicas: 2
  selector:
    matchLabels:
      app: tracker
  template:
    metadata:
      labels:
        app: tracker
    spec:
      containers:
      - name: tracker
        image: meridian/tracker:1.0
        ports:
        - containerPort: 9000
${probe}${resources}`;

const pier7 = [
  {
    id: '7-1',
    title: 'Double the Fleet',
    client: 'Admiral Thandiwe Nkosi',
    brief: "Holiday season: the shop needs 6 ships, not 3. Scale it now with kubectl, then update shop.yaml too, so the next kubectl apply does not quietly sink three of them.",
    kube: true,
    setup: ['kubectl apply -f shop.yaml', 'kubectl apply -f shop-svc.yaml'],
    files: { 'shop.yaml': SHOP_DEPLOY(3), 'shop-svc.yaml': SHOP_SVC },
    editable: ['shop.yaml'],
    readonlyFiles: ['shop-svc.yaml'],
    lesson: {
      title: 'Scaling: imperative vs declarative',
      body: [
        'kubectl scale deployment shop --replicas=6 changes the live object right away.',
        'But your YAML file still says 3. The next kubectl apply -f shop.yaml sets it back. Keep the file as the source of truth.',
        'Pods spread across the ships: kubectl get pods -o wide shows the NODE column.',
      ],
      example: 'kubectl scale deployment web --replicas=6\nkubectl get pods -o wide',
    },
    objectives: [
      { label: 'shop has 6 ready replicas', test: (w) => k.deployReady(w, 'shop', 6) },
      { label: 'shop.yaml says replicas: 6 too', test: (w) => yamlDocs(w, 'shop.yaml')[0]?.spec?.replicas === 6 },
      { label: 'Used kubectl scale', test: (w) => w.scaled.some((s) => s.name === 'shop' && s.replicas === 6) },
    ],
    bonus: { label: 'Check the spread across ships with -o wide', test: (w) => ran(w, /get (po|pods?).*-o wide/) },
    hints: ['kubectl scale deployment shop --replicas=6', 'Change replicas: 3 to replicas: 6 in shop.yaml.', 'Applying the updated file afterwards should say "unchanged" or keep 6.'],
    solution: { files: { 'shop.yaml': SHOP_DEPLOY(6) }, commands: ['kubectl scale deployment shop --replicas=6', 'kubectl get pods -o wide', 'kubectl apply -f shop.yaml'] },
  },
  {
    id: '7-2',
    title: 'Refit at Sea',
    client: 'Meridian Shipping Co.',
    brief: "Shop v1.1 is out with a new checkout. Upgrade the fleet to meridian/shop:1.1 without a minute of downtime: a rolling update. Watch it finish, and check the rollout history.",
    kube: true,
    setup: ['kubectl apply -f shop.yaml', 'kubectl apply -f shop-svc.yaml'],
    files: { 'shop.yaml': SHOP_DEPLOY(3), 'shop-svc.yaml': SHOP_SVC },
    editable: ['shop.yaml'],
    readonlyFiles: ['shop-svc.yaml'],
    lesson: {
      title: 'Rolling updates',
      body: [
        'Changing the Pod template (for example the image) makes the Deployment create a new ReplicaSet and shift Pods over a few at a time. Old Pods stop only when new ones are Ready.',
        'kubectl set image deployment/shop shop=meridian/shop:1.1 does it from the command line (CONTAINER=IMAGE). Editing the YAML and applying works too.',
        'kubectl rollout status deployment/shop waits for it; kubectl rollout history lists revisions.',
      ],
      example: 'kubectl set image deployment/web web=nginx:1.27\nkubectl rollout status deployment/web\nkubectl rollout history deployment/web',
    },
    objectives: [
      { label: 'Every shop pod runs meridian/shop:1.1', test: (w) => { const p = k.pods(w, { app: 'shop' }); return p.length >= 3 && p.every((x) => x.spec.containers[0].image === 'meridian/shop:1.1' && x.status.ready); } },
      { label: 'Watched kubectl rollout status succeed', test: (w) => ranOkKube(w, /rollout status/) },
    ],
    bonus: { label: 'Check kubectl rollout history', test: (w) => ran(w, /rollout history/) },
    hints: ['The container in the shop Deployment is named shop.', 'kubectl set image deployment/shop shop=meridian/shop:1.1', 'Then kubectl rollout status deployment/shop and kubectl rollout history deployment/shop'],
    solution: { commands: ['kubectl set image deployment/shop shop=meridian/shop:1.1', 'kubectl rollout status deployment/shop', 'kubectl rollout history deployment/shop'] },
  },
  {
    id: '7-3',
    title: 'Bad Cargo',
    client: 'Admiral Thandiwe Nkosi',
    brief: "Someone pushed shop v2.0 straight to the fleet and the new pods keep capsizing. The good ones are still afloat, for now. Find out why the new pods crash, then roll the fleet back to the last good revision.",
    kube: true,
    setup: ['kubectl apply -f shop.yaml', 'kubectl apply -f shop-svc.yaml', 'kubectl set image deployment/shop shop=meridian/shop:2.0'],
    files: { 'shop.yaml': SHOP_DEPLOY(3), 'shop-svc.yaml': SHOP_SVC },
    readonlyFiles: ['shop.yaml', 'shop-svc.yaml'],
    lesson: {
      title: 'Debugging and rollbacks',
      body: [
        'CrashLoopBackOff means the container starts, dies and is restarted again and again. kubectl logs POD shows why; kubectl describe pod POD shows events.',
        'A rolling update stops when new pods never become Ready, so the old ones keep serving.',
        'kubectl rollout undo deployment/NAME goes back to the previous revision (or --to-revision=N).',
      ],
      example: 'kubectl get pods\nkubectl logs web-7d9f-abcde\nkubectl rollout undo deployment/web',
    },
    objectives: [
      { label: 'Read the crashing pod\'s logs', test: (w) => !!w.flags.kubeLogs },
      { label: 'Rolled back with kubectl rollout undo', test: (w) => (w.flags.undone || 0) > 0 },
      { label: 'shop is healthy again on v1.0: 3/3 ready', test: (w) => k.deployReady(w, 'shop', 3) && k.container(w, 'shop').image === 'meridian/shop:1.0' },
    ],
    bonus: { label: 'Confirm with kubectl rollout status', test: (w) => ranOkKube(w, /rollout status/) && (w.flags.undone || 0) > 0 },
    hints: ['kubectl get pods: which pod is in CrashLoopBackOff? kubectl logs it.', 'The log says v2.0 needs a PAYMENT_URL nobody configured. Go back.', 'kubectl rollout undo deployment/shop, then kubectl rollout status deployment/shop'],
    solution: { commands: ['kubectl get pods', '@logs-crashing shop', 'kubectl rollout undo deployment/shop', 'kubectl rollout status deployment/shop'] },
  },
  {
    id: '7-4',
    title: 'Signal Lamps',
    client: 'Engine room',
    brief: "The vessel tracker pods are Running but never Ready, so no traffic reaches them. Someone copied the shop's probe config. The tracker serves its health on /ready, port 9000. Fix the readiness probe, and add a liveness probe so a frozen tracker gets restarted.",
    kube: true,
    setup: ['kubectl apply -f tracker.yaml'],
    files: { 'tracker.yaml': TRACKER('        readinessProbe:\n          httpGet:\n            path: /healthz\n            port: 8080\n') },
    editable: ['tracker.yaml'],
    lesson: {
      title: 'Readiness and liveness probes',
      body: [
        'readinessProbe: may this pod receive traffic yet? Until it passes, the pod is 0/1 and not in the Service\'s endpoints.',
        'livenessProbe: is the app still alive? If it fails, Kubernetes restarts the container. A wrong liveness probe causes endless restarts.',
        'httpGet probes need the right path and port. initialDelaySeconds and periodSeconds tune the timing.',
      ],
      example: 'readinessProbe:\n  httpGet:\n    path: /ready\n    port: 9000\nlivenessProbe:\n  httpGet:\n    path: /ready\n    port: 9000\n  initialDelaySeconds: 10',
    },
    objectives: [
      { label: 'Readiness probe uses /ready on port 9000', test: (w) => { const p = k.container(w, 'tracker')?.readinessProbe?.httpGet; return p?.path === '/ready' && (p.port === 9000 || p.port === 'http'); } },
      { label: 'A liveness probe is configured', test: (w) => !!k.container(w, 'tracker')?.livenessProbe },
      { label: 'tracker is 2/2 ready', test: (w) => k.deployReady(w, 'tracker', 2) },
    ],
    bonus: { label: 'Give the liveness probe an initialDelaySeconds', test: (w) => !!k.container(w, 'tracker')?.livenessProbe?.initialDelaySeconds },
    hints: ['kubectl describe pod for a tracker pod shows why the readiness probe fails.', 'Change path to /ready and port to 9000. Copy the block as livenessProbe at the same indent.', 'kubectl apply -f tracker.yaml && kubectl get pods'],
    solution: { files: { 'tracker.yaml': TRACKER('        readinessProbe:\n          httpGet:\n            path: /ready\n            port: 9000\n        livenessProbe:\n          httpGet:\n            path: /ready\n            port: 9000\n          initialDelaySeconds: 10\n') }, commands: ['kubectl apply -f tracker.yaml', 'kubectl get pods'] },
  },
  {
    id: '7-5',
    title: 'Rations for the Fleet',
    big: true,
    client: 'Fuel accountant Mei Lin',
    brief: "The admiral wants 5 trackers at sea. Half of them sit Pending on the dock, and the ones that sail keep getting OOMKilled. The resource numbers are nonsense. Each ship has 2 CPUs and 4 GiB. Set requests and limits so all 5 trackers are scheduled and stay alive.",
    kube: true,
    setup: ['kubectl apply -f tracker.yaml'],
    files: { 'tracker.yaml': TRACKER('        readinessProbe:\n          httpGet:\n            path: /ready\n            port: 9000\n', '        resources:\n          requests:\n            cpu: 1500m\n            memory: 128Mi\n          limits:\n            cpu: 1500m\n            memory: 128Mi\n').replace('replicas: 2', 'replicas: 5') },
    editable: ['tracker.yaml'],
    lesson: {
      title: 'Requests and limits',
      body: [
        'requests are what the scheduler reserves on a node. If no node has that much left, the pod stays Pending: "Insufficient cpu".',
        'limits are the ceiling. Using more memory than the limit gets the container OOMKilled; CPU above the limit is throttled.',
        'CPU is in cores or millicores (500m = half a core); memory in Mi or Gi.',
      ],
      example: 'resources:\n  requests:\n    cpu: 250m\n    memory: 256Mi\n  limits:\n    cpu: 500m\n    memory: 512Mi',
    },
    objectives: [
      { label: 'All 5 trackers are scheduled and ready', test: (w) => k.deployReady(w, 'tracker', 5) },
      { label: 'Requests and limits set for cpu and memory', test: (w) => { const r = k.container(w, 'tracker')?.resources; return !!(r?.requests?.cpu && r?.requests?.memory && r?.limits?.cpu && r?.limits?.memory); } },
      { label: 'Memory limit leaves room for the app (≥ 300Mi)', test: (w) => { const m = k.container(w, 'tracker')?.resources?.limits?.memory; return !!m && /^(\d+)(Mi|Gi)$/.test(m) && (m.endsWith('Gi') || parseInt(m, 10) >= 300); } },
    ],
    bonus: { label: 'Lean CPU: limit of 500m or less', test: (w) => { const c = k.container(w, 'tracker')?.resources?.limits?.cpu; return !!c && (String(c).endsWith('m') ? parseFloat(c) <= 500 : parseFloat(c) <= 0.5); } },
    hints: ['kubectl describe pod on a Pending pod says Insufficient cpu: 5 × 1500m does not fit on 3 ships of 2000m.', 'The tracker needs about 300Mi of memory: a 128Mi limit kills it.', 'Try requests cpu 250m / memory 320Mi and limits cpu 500m / memory 512Mi, then kubectl apply -f tracker.yaml.'],
    solution: { files: { 'tracker.yaml': TRACKER('        readinessProbe:\n          httpGet:\n            path: /ready\n            port: 9000\n', '        resources:\n          requests:\n            cpu: 250m\n            memory: 320Mi\n          limits:\n            cpu: 500m\n            memory: 512Mi\n').replace('replicas: 2', 'replicas: 5') }, commands: ['kubectl apply -f tracker.yaml', 'kubectl get pods'] },
  },
];

// ── Pier 8: The Admiralty (advanced) ───────────────────────────────
const SHOP_RES = '        resources:\n          requests:\n            cpu: 200m\n          limits:\n            cpu: 500m\n';
const pier8 = [
  {
    id: '8-1',
    title: 'Autopilot',
    client: 'Admiral Thandiwe Nkosi',
    brief: "Black Friday is coming and nobody wants to scale by hand at 3 a.m. Put the shop on autopilot: a HorizontalPodAutoscaler from 2 to 10 replicas at 50% CPU. Then test it with a surge: harbor surge shop 3000",
    kube: true,
    setup: ['kubectl apply -f shop.yaml'],
    files: { 'shop.yaml': SHOP_DEPLOY(2), 'hpa.yaml': 'apiVersion: autoscaling/v2\nkind: HorizontalPodAutoscaler\nmetadata:\n  name: shop\nspec:\n  scaleTargetRef:\n    apiVersion: apps/v1\n    kind: Deployment\n    name: shop\n  minReplicas: 2\n  maxReplicas: 10\n  metrics:\n  - type: Resource\n    resource:\n      name: cpu\n      target:\n        type: Utilization\n        averageUtilization: 50\n' },
    editable: ['shop.yaml', 'hpa.yaml'],
    lesson: {
      title: 'Horizontal Pod Autoscaler',
      body: [
        'An HPA watches CPU use and changes a Deployment\'s replicas between minReplicas and maxReplicas to hold the target utilisation.',
        'Utilisation is measured against the pods\' CPU request. With no request, the HPA cannot compute a percentage and does nothing (<unknown>).',
        'kubectl get hpa shows current/target; kubectl autoscale deployment NAME --min=2 --max=10 --cpu-percent=50 is the one-liner.',
      ],
      example: 'resources:\n  requests:\n    cpu: 200m\n\n$ kubectl autoscale deployment web --min=2 --max=10 --cpu-percent=50\n$ kubectl get hpa',
    },
    objectives: [
      { label: 'An HPA targets the shop Deployment', test: (w) => k.list(w, 'HorizontalPodAutoscaler').some((h) => h.spec.scaleTargetRef.name === 'shop') },
      { label: 'shop containers request CPU', test: (w) => !!k.container(w, 'shop')?.resources?.requests?.cpu },
      { label: 'During a surge the fleet grew to 6+ ready pods', test: (w) => w.surges.some((s) => s.name === 'shop' && s.replicas >= 6) && k.ready(w, { app: 'shop' }).length >= 6 },
    ],
    bonus: { label: 'Watch it with kubectl get hpa', test: (w) => ran(w, /get hpa/) },
    hints: ['Apply hpa.yaml, then kubectl get hpa: why is the target <unknown>?', 'Add resources.requests.cpu (e.g. 200m) to the shop container and re-apply shop.yaml.', 'Then harbor surge shop 3000 and kubectl get hpa.'],
    solution: { files: { 'shop.yaml': SHOP_DEPLOY(2, 'meridian/shop:1.0', SHOP_RES) }, commands: ['kubectl apply -f shop.yaml', 'kubectl apply -f hpa.yaml', 'harbor surge shop 3000', 'kubectl get hpa'] },
  },
  {
    id: '8-2',
    title: 'The Harbour Gates',
    client: 'Harbour pilot Kofi Mensah',
    brief: "One public gate, many berths. Route shop.meridian.io to the shop Service and track.meridian.io to the tracker Service with a single Ingress, then curl both hostnames.",
    kube: true,
    setup: ['kubectl apply -f apps.yaml'],
    files: {
      'apps.yaml': `${SHOP_DEPLOY(2)}---\n${SHOP_SVC}---\n${TRACKER('        readinessProbe:\n          httpGet:\n            path: /ready\n            port: 9000\n')}---\napiVersion: v1\nkind: Service\nmetadata:\n  name: tracker\nspec:\n  selector:\n    app: tracker\n  ports:\n  - port: 80\n    targetPort: 9000\n`,
      'gates.yaml': 'apiVersion: networking.k8s.io/v1\nkind: Ingress\nmetadata:\n  name: gates\nspec:\n  ingressClassName: nginx\n  rules:\n  - host: shop.meridian.io\n    http:\n      paths:\n      - path: /\n        pathType: Prefix\n        backend:\n          service:\n            name: shop\n            port:\n              number: 80\n',
    },
    editable: ['gates.yaml'],
    readonlyFiles: ['apps.yaml'],
    lesson: {
      title: 'Ingress',
      body: [
        'An Ingress is an HTTP router at the edge of the cluster: it sends requests to Services by hostname and path.',
        'Each rule has a host and http.paths; each path has pathType (Prefix or Exact) and a backend service name and port.number.',
        'An ingress controller (here: nginx) does the actual routing; ingressClassName picks it.',
      ],
      example: 'rules:\n- host: a.example.com\n  http:\n    paths:\n    - path: /\n      pathType: Prefix\n      backend:\n        service:\n          name: a\n          port:\n            number: 80',
    },
    objectives: [
      { label: 'curl shop.meridian.io reaches the shop', test: (w) => w.curls.some((c) => c.ok && c.via === 'ingress' && c.host === 'shop.meridian.io' && /Shop/.test(c.body)) },
      { label: 'curl track.meridian.io reaches the tracker', test: (w) => w.curls.some((c) => c.ok && c.via === 'ingress' && c.host === 'track.meridian.io' && /Tracker/.test(c.body)) },
    ],
    bonus: { label: 'Both hosts live in one Ingress', test: (w) => k.list(w, 'Ingress').some((i) => i.spec.rules.length >= 2) },
    hints: ['Copy the whole "- host:" rule and paste it below at the same indent.', 'Change the copy to host: track.meridian.io and service name: tracker.', 'kubectl apply -f gates.yaml, then curl http://shop.meridian.io and curl http://track.meridian.io'],
    solution: { files: { 'gates.yaml': 'apiVersion: networking.k8s.io/v1\nkind: Ingress\nmetadata:\n  name: gates\nspec:\n  ingressClassName: nginx\n  rules:\n  - host: shop.meridian.io\n    http:\n      paths:\n      - path: /\n        pathType: Prefix\n        backend:\n          service:\n            name: shop\n            port:\n              number: 80\n  - host: track.meridian.io\n    http:\n      paths:\n      - path: /\n        pathType: Prefix\n        backend:\n          service:\n            name: tracker\n            port:\n              number: 80\n' }, commands: ['kubectl apply -f gates.yaml', 'curl http://shop.meridian.io', 'curl http://track.meridian.io'] },
  },
  {
    id: '8-3',
    title: 'The Vault',
    client: 'Quartermaster Ada Okafor',
    brief: "Databases are not cattle. Each ledger replica needs its own name and its own disk that follows it around. Run postgres as a StatefulSet called ledger with 2 replicas, a headless Service, and a 1Gi volume claim per pod. Read the password from the vault-secret Secret.",
    kube: true,
    setup: ['kubectl create secret generic vault-secret --from-literal=password=harbor'],
    files: { 'ledger.yaml': 'apiVersion: v1\nkind: Service\nmetadata:\n  name: ledger\nspec:\n  clusterIP: None   # headless: one DNS name per pod\n  selector:\n    app: ledger\n  ports:\n  - port: 5432\n---\napiVersion: apps/v1\nkind: StatefulSet\nmetadata:\n  name: ledger\nspec:\n  serviceName: ledger\n  replicas: 2\n  selector:\n    matchLabels:\n      app: ledger\n  template:\n    metadata:\n      labels:\n        app: ledger\n    spec:\n      containers:\n      - name: postgres\n        image: postgres:16\n        # env: POSTGRES_PASSWORD from secret vault-secret, key password\n        volumeMounts:\n        - name: data\n          mountPath: /var/lib/postgresql/data\n  # volumeClaimTemplates: one 1Gi ReadWriteOnce claim called data\n' },
    editable: ['ledger.yaml'],
    lesson: {
      title: 'StatefulSets and volume claims',
      body: [
        'A StatefulSet gives pods stable names (ledger-0, ledger-1) and starts them in order. Paired with a headless Service (clusterIP: None), each gets a DNS name like ledger-0.ledger.',
        'volumeClaimTemplates creates one PersistentVolumeClaim per pod (data-ledger-0, …). If a pod is deleted, its replacement gets the same disk.',
        'A PVC asks for storage: accessModes [ReadWriteOnce] and resources.requests.storage.',
      ],
      example: 'volumeClaimTemplates:\n- metadata:\n    name: data\n  spec:\n    accessModes: ["ReadWriteOnce"]\n    resources:\n      requests:\n        storage: 1Gi',
    },
    objectives: [
      { label: 'Pods ledger-0 and ledger-1 are ready', test: (w) => ['ledger-0', 'ledger-1'].every((n) => k.get(w, 'Pod', n)?.status.ready) },
      { label: 'Each has its own Bound volume claim', test: (w) => ['data-ledger-0', 'data-ledger-1'].every((n) => k.get(w, 'PersistentVolumeClaim', n)?.status?.phase === 'Bound') },
      { label: 'The password comes from vault-secret', test: (w) => (k.get(w, 'StatefulSet', 'ledger')?.spec.template.spec.containers[0].env || []).some((e) => e.valueFrom?.secretKeyRef?.name === 'vault-secret') },
    ],
    bonus: { label: 'Delete ledger-0 and watch it return with the same claim', test: (w) => w.deleted.some((d) => d.name === 'ledger-0') && k.get(w, 'Pod', 'ledger-0')?.status.ready },
    hints: ['Add env: with POSTGRES_PASSWORD from secretKeyRef (name: vault-secret, key: password).', 'volumeClaimTemplates goes under spec: (same indent as template:), with metadata.name data and a spec with accessModes and storage.', 'kubectl apply -f ledger.yaml, kubectl get pods,pvc, then kubectl delete pod ledger-0 and look again.'],
    solution: { files: { 'ledger.yaml': 'apiVersion: v1\nkind: Service\nmetadata:\n  name: ledger\nspec:\n  clusterIP: None\n  selector:\n    app: ledger\n  ports:\n  - port: 5432\n---\napiVersion: apps/v1\nkind: StatefulSet\nmetadata:\n  name: ledger\nspec:\n  serviceName: ledger\n  replicas: 2\n  selector:\n    matchLabels:\n      app: ledger\n  template:\n    metadata:\n      labels:\n        app: ledger\n    spec:\n      containers:\n      - name: postgres\n        image: postgres:16\n        env:\n        - name: POSTGRES_PASSWORD\n          valueFrom:\n            secretKeyRef:\n              name: vault-secret\n              key: password\n        volumeMounts:\n        - name: data\n          mountPath: /var/lib/postgresql/data\n  volumeClaimTemplates:\n  - metadata:\n      name: data\n    spec:\n      accessModes: ["ReadWriteOnce"]\n      resources:\n        requests:\n          storage: 1Gi\n' }, commands: ['kubectl apply -f ledger.yaml', 'kubectl get pods,pvc', 'kubectl delete pod ledger-0', 'kubectl get pods'] },
  },
  {
    id: '8-4',
    title: 'The Night Shift',
    client: 'Quartermaster Ada Okafor',
    brief: "Every night at 03:00 the ledger must be reconciled by meridian/ledger:1.0, a program that does its work and exits. Schedule it as a CronJob called reconcile. And don't wait until 3 a.m. to find out it works: trigger a test Job from it right now.",
    kube: true,
    files: { 'reconcile.yaml': 'apiVersion: batch/v1\nkind: CronJob\nmetadata:\n  name: reconcile\nspec:\n  schedule: ""\n  jobTemplate:\n    spec:\n      template:\n        spec:\n          containers:\n          - name: reconcile\n            image: meridian/ledger:1.0\n' },
    editable: ['reconcile.yaml'],
    lesson: {
      title: 'Jobs and CronJobs',
      body: [
        'A Deployment restarts containers that exit, forever. A Job runs a Pod until it completes successfully, then stops.',
        'Job pods need restartPolicy: OnFailure or Never.',
        'A CronJob creates Jobs on a cron schedule: minute hour day month weekday. "0 3 * * *" means 03:00 every day. kubectl create job test --from=cronjob/NAME runs one now.',
      ],
      example: 'spec:\n  schedule: "30 2 * * 1"   # 02:30 every Monday\n  jobTemplate:\n    spec:\n      template:\n        spec:\n          restartPolicy: OnFailure',
    },
    objectives: [
      { label: 'CronJob reconcile runs at 03:00 every day', test: (w) => /^0\s+3\s+\*\s+\*\s+\*$/.test(String(k.get(w, 'CronJob', 'reconcile')?.spec.schedule || '').trim()) },
      { label: 'A Job created from it completed', test: (w) => k.list(w, 'Job').some((j) => j.status?.succeeded > 0) && !!w.flags.cronTested },
    ],
    bonus: { label: 'Read the Job\'s logs', test: (w) => !!w.flags.kubeLogs },
    hints: ['schedule: "0 3 * * *" (minute 0, hour 3, any day).', 'The pod template needs restartPolicy: OnFailure, at the same indent as containers:.', 'kubectl apply -f reconcile.yaml, kubectl create job reconcile-test --from=cronjob/reconcile, kubectl get jobs, kubectl logs job/reconcile-test'],
    solution: { files: { 'reconcile.yaml': 'apiVersion: batch/v1\nkind: CronJob\nmetadata:\n  name: reconcile\nspec:\n  schedule: "0 3 * * *"\n  jobTemplate:\n    spec:\n      template:\n        spec:\n          restartPolicy: OnFailure\n          containers:\n          - name: reconcile\n            image: meridian/ledger:1.0\n' }, commands: ['kubectl apply -f reconcile.yaml', 'kubectl create job reconcile-test --from=cronjob/reconcile', 'kubectl get jobs', 'kubectl logs job/reconcile-test'] },
  },
  {
    id: '8-5',
    title: "The Admiral's Charter",
    big: true,
    client: 'Admiral Thandiwe Nkosi',
    brief: "Final orders before I hand you the fleet. The vault service holds shipping secrets: only shop pods may reach it, the beacon must not. And the auditor service account may list pods, but must never delete them. Write the NetworkPolicy and the RBAC, then prove all four with curl and kubectl auth can-i.",
    kube: true,
    setup: ['kubectl apply -f fleet.yaml'],
    files: {
      'fleet.yaml': `${SHOP_DEPLOY(2)}---\napiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: beacon\nspec:\n  replicas: 1\n  selector:\n    matchLabels:\n      app: beacon\n  template:\n    metadata:\n      labels:\n        app: beacon\n    spec:\n      containers:\n      - name: beacon\n        image: nginx\n---\n${TRACKER('').replace(/tracker/g, 'vault').replace('meridian/vault:1.0', 'meridian/tracker:1.0').replace('replicas: 2', 'replicas: 1')}---\napiVersion: v1\nkind: Service\nmetadata:\n  name: vault\nspec:\n  selector:\n    app: vault\n  ports:\n  - port: 80\n    targetPort: 9000\n---\napiVersion: v1\nkind: ServiceAccount\nmetadata:\n  name: auditor\n`,
      'charter.yaml': '# 1. NetworkPolicy "vault-guard": pods labelled app: vault accept\n#    ingress only from pods labelled app: shop\n# 2. Role "pod-reader": get and list on pods\n# 3. RoleBinding "auditor-reads": pod-reader -> ServiceAccount auditor\n',
    },
    editable: ['charter.yaml'],
    readonlyFiles: ['fleet.yaml'],
    lesson: {
      title: 'NetworkPolicy and RBAC',
      body: [
        'By default every pod can reach every pod. A NetworkPolicy selects pods (podSelector) and, once it lists Ingress, only allows traffic from the sources in its ingress.from rules.',
        'RBAC: a Role lists allowed verbs (get, list, delete…) on resources (pods…). A RoleBinding grants a Role to subjects such as a ServiceAccount.',
        'kubectl auth can-i VERB RESOURCE --as=system:serviceaccount:NAMESPACE:NAME checks a permission.',
      ],
      example: 'kind: NetworkPolicy\nspec:\n  podSelector:\n    matchLabels: {app: db}\n  policyTypes: [Ingress]\n  ingress:\n  - from:\n    - podSelector:\n        matchLabels: {app: api}\n---\nkind: Role\nrules:\n- apiGroups: [""]\n  resources: ["pods"]\n  verbs: ["get", "list"]',
    },
    objectives: [
      { label: 'A shop pod can curl http://vault', test: (w) => w.curls.some((c) => c.ok && c.from?.startsWith('shop-') && c.svc === 'vault') },
      { label: 'The beacon pod is blocked from vault', test: (w) => w.curls.some((c) => !c.ok && c.from?.startsWith('beacon-') && c.blocked) },
      { label: 'auditor can list pods', test: (w) => w.canI.some((x) => x.as === 'system:serviceaccount:default:auditor' && x.verb === 'list' && x.resource === 'pods' && x.allowed) },
      { label: 'auditor cannot delete pods', test: (w) => w.canI.some((x) => x.as === 'system:serviceaccount:default:auditor' && x.verb === 'delete' && x.resource === 'pods' && !x.allowed) && k.list(w, 'RoleBinding').length > 0 },
    ],
    bonus: { label: 'Check the beacon was allowed before the policy', test: (w) => w.curls.some((c, i) => c.ok && c.from?.startsWith('beacon-') && c.svc === 'vault' && w.curls.slice(i).some((d) => d.blocked)) },
    hints: ['Three documents separated by ---: NetworkPolicy (networking.k8s.io/v1), Role and RoleBinding (rbac.authorization.k8s.io/v1).', 'NetworkPolicy spec: podSelector.matchLabels app: vault, policyTypes [Ingress], ingress: - from: - podSelector: matchLabels app: shop. RoleBinding: roleRef {kind: Role, name: pod-reader, apiGroup: rbac.authorization.k8s.io}, subjects [{kind: ServiceAccount, name: auditor, namespace: default}].', 'Test: kubectl exec deploy/shop -- curl http://vault, kubectl exec deploy/beacon -- curl http://vault, kubectl auth can-i list pods --as=system:serviceaccount:default:auditor (and delete).'],
    solution: {
      files: { 'charter.yaml': 'apiVersion: networking.k8s.io/v1\nkind: NetworkPolicy\nmetadata:\n  name: vault-guard\nspec:\n  podSelector:\n    matchLabels:\n      app: vault\n  policyTypes: ["Ingress"]\n  ingress:\n  - from:\n    - podSelector:\n        matchLabels:\n          app: shop\n---\napiVersion: rbac.authorization.k8s.io/v1\nkind: Role\nmetadata:\n  name: pod-reader\nrules:\n- apiGroups: [""]\n  resources: ["pods"]\n  verbs: ["get", "list"]\n---\napiVersion: rbac.authorization.k8s.io/v1\nkind: RoleBinding\nmetadata:\n  name: auditor-reads\nsubjects:\n- kind: ServiceAccount\n  name: auditor\n  namespace: default\nroleRef:\n  kind: Role\n  name: pod-reader\n  apiGroup: rbac.authorization.k8s.io\n' },
      commands: ['kubectl exec deploy/beacon -- curl http://vault', 'kubectl apply -f charter.yaml', 'kubectl exec deploy/shop -- curl http://vault', 'kubectl exec deploy/beacon -- curl http://vault', 'kubectl auth can-i list pods --as=system:serviceaccount:default:auditor', 'kubectl auth can-i delete pods --as=system:serviceaccount:default:auditor'],
    },
  },
];

function ranOkKube(w, re) {
  return w.history.some((h) => h.ok && re.test(h.text));
}

export const PIERS_B = [
  { n: 5, id: 'convoy', name: 'Convoy', topic: 'docker compose: services, health, volumes', color: '#E58E26', levels: pier5 },
  { n: 6, id: 'fleet', name: 'The Fleet', topic: 'Kubernetes: Pods, Deployments, Services, config', color: '#22B5A3', levels: pier6 },
  { n: 7, id: 'ops', name: 'Fleet Operations', topic: 'Scaling, rollouts, rollbacks, probes, resources', color: '#E5534B', levels: pier7 },
  { n: 8, id: 'admiralty', name: 'The Admiralty', topic: 'HPA, Ingress, StatefulSets, CronJobs, security', color: '#8E7CC3', levels: pier8 },
];

export { svcRunning, running, ctr };
