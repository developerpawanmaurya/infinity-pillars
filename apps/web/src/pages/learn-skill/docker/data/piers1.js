// Piers 1-4: the Docker half of the port. Each level ("contract") has a story
// brief, a Logbook lesson, files the player edits, objectives checked live
// against the simulated world, an optional bonus, three hints and a
// reference solution that tools/test-docker-levels.mjs replays.
import { ctr, running, runningFrom, img, ran, ranOk, curlOk, lastBuild, exited, portOf, dockerfile } from '../engine/checks.js';

// ── Shared projects ─────────────────────────────────────────────────
const cargoFiles = [
  { path: 'package.json', size: 0.001, kind: 'manifest', note: '{ "name": "cargo-api", "dependencies": { "express": "^4.21.1" }, "scripts": { "start": "node server.js" } }' },
  { path: 'package-lock.json', size: 0.3, kind: 'lock', note: 'exact dependency versions (lockfile)' },
  { path: 'server.js', size: 0.012, kind: 'source', note: "const express = require('express'); app.listen(process.env.PORT || 3000)" },
  { path: 'src', size: 0.18, kind: 'source', dir: true, note: 'routes and models' },
  { path: 'README.md', size: 0.004, kind: 'doc' },
];
export const CARGO_CTX = [
  ...cargoFiles,
  { path: 'node_modules', size: 310, kind: 'deps', dir: true, note: 'dependencies installed on your laptop (macOS builds!)' },
  { path: '.git', size: 45, kind: 'vcs', dir: true, note: 'git history' },
  { path: '.env', size: 0.001, kind: 'secret', note: 'STRIPE_KEY=sk_live_... (never ship this!)' },
];
export const CARGO_APP = { lang: 'node', entry: 'server.js', start: ['node server.js', 'npm start'], port: 3000, portEnv: 'PORT', needsDeps: true, depName: 'express', banner: '⚓ Cargo API online: 42 crates in the yard', health: '/health' };
const GOOD_IGNORE = 'node_modules\n.git\n.env\n*.md\n';

// ── Pier 1: The Quay (docker CLI basics) ───────────────────────────
const pier1 = [
  {
    id: '1-1',
    title: 'The First Crate',
    client: 'Captain Ines Varga',
    brief: "Welcome to Port Meridian, deckhand. Before I trust you with real cargo, prove the cranes work. Every dock on earth starts the same way: run the hello-world container and read what it tells you.",
    lesson: {
      title: 'Images and containers',
      body: [
        'An image is a sealed shipping crate: an app plus everything it needs, frozen. A container is that crate opened and running on a dock.',
        'docker run IMAGE pulls the image if this dock does not have it yet, creates a container from it, and starts it.',
        'hello-world prints a message and exits. Exited containers stay on the dock until you remove them: docker ps -a shows them.',
      ],
      example: 'docker run hello-world\ndocker ps -a',
    },
    objectives: [
      { label: 'Run a container from the hello-world image', test: (w) => w.containers.some((c) => c.image === 'hello-world:latest') },
      { label: 'It finished cleanly (exit code 0)', test: (w) => w.containers.some((c) => c.image === 'hello-world:latest' && c.status === 'exited' && c.exitCode === 0) },
    ],
    bonus: { label: 'Find the exited crate with docker ps -a', test: (w) => ran(w, /docker (ps|container ls).*(-a|--all)/) },
    hints: ['The command is docker run followed by the image name.', 'The image is called hello-world.', 'Type: docker run hello-world'],
    solution: { commands: ['docker run hello-world', 'docker ps -a'] },
  },
  {
    id: '1-2',
    title: 'Light the Lighthouse',
    client: 'Captain Ines Varga',
    brief: 'Night is falling and ships need a light. Run the nginx web server as a container called lighthouse, in the background, so it keeps shining after you get your prompt back.',
    lesson: {
      title: 'Detached containers and names',
      body: [
        'A server never "finishes". Run it with -d (detached) so it keeps running in the background and you get your terminal back.',
        '--name gives the container a name you choose. Without it Docker invents one like salty_kraken.',
        'docker ps lists running containers; docker logs NAME shows what a container printed.',
      ],
      example: 'docker run -d --name my-web nginx\ndocker ps\ndocker logs my-web',
    },
    objectives: [
      { label: 'A container named lighthouse runs the nginx image', test: (w) => ctr(w, 'lighthouse')?.image.startsWith('nginx:') && running(w, 'lighthouse') },
      { label: 'It runs detached, in the background (-d)', test: (w) => running(w, 'lighthouse') && !ctr(w, 'lighthouse').foreground },
    ],
    bonus: { label: 'Check on it with docker ps and docker logs', test: (w) => ran(w, /docker (ps|container ls)/) && ran(w, /docker logs lighthouse/) },
    hints: ['You need three things: -d, --name lighthouse and the image nginx.', 'Flags go between "docker run" and the image name.', 'docker run -d --name lighthouse nginx'],
    solution: { commands: ['docker run -d --name lighthouse nginx', 'docker ps', 'docker logs lighthouse'] },
  },
  {
    id: '1-3',
    title: 'Open the Harbour Gate',
    client: 'Harbour pilot Kofi Mensah',
    brief: "Your lighthouse shines, but only inside its own crate: nobody outside can see it. Ships expect the light on port 8080 of this dock. Replace the lighthouse with one whose port 80 is published as 8080, then check it with curl.",
    setup: ['docker run -d --name lighthouse nginx'],
    lesson: {
      title: 'Publishing ports',
      body: [
        'A container has its own network. Its port 80 is invisible from your machine until you publish it.',
        '-p HOST:CONTAINER maps a port on your machine to a port inside the container: -p 8080:80 means "localhost:8080 goes to the container\'s port 80".',
        'You cannot add ports to an existing container. Remove it (docker rm -f NAME) and run a new one.',
      ],
      example: 'docker rm -f my-web\ndocker run -d --name my-web -p 8080:80 nginx\ncurl localhost:8080',
    },
    objectives: [
      { label: 'lighthouse publishes port 8080 to container port 80', test: (w) => running(w, 'lighthouse') && portOf(ctr(w, 'lighthouse'), 8080)?.cont === 80 },
      { label: 'curl localhost:8080 shows the nginx welcome page', test: (w) => curlOk(w, 8080, /nginx/) },
    ],
    bonus: { label: 'No stopped containers left on the quay', test: (w) => exited(w).length === 0 },
    hints: ['First get rid of the old lighthouse: it is running, so it needs force.', 'docker rm -f lighthouse, then run it again with -p 8080:80.', 'docker rm -f lighthouse && docker run -d --name lighthouse -p 8080:80 nginx, then curl localhost:8080'],
    solution: { commands: ['docker rm -f lighthouse', 'docker run -d --name lighthouse -p 8080:80 nginx', 'curl localhost:8080'] },
  },
  {
    id: '1-4',
    title: 'The Frozen Ledger',
    client: 'Quartermaster Ada Okafor',
    brief: "My cargo ledger database crashed the moment it started, and I don't know why. Read its logs, find out what it wants, and get a postgres:16 container called ledger-db running.",
    setup: ['docker run -d --name ledger-db postgres:16'],
    lesson: {
      title: 'Logs and environment variables',
      body: [
        'When a container dies, docker logs NAME is the first thing to read: it shows everything the app printed before it exited.',
        'Many images are configured with environment variables. -e KEY=value sets one; repeat -e for more.',
        'The official postgres image refuses to start without POSTGRES_PASSWORD.',
      ],
      example: 'docker logs my-db\ndocker run -d --name my-db -e POSTGRES_PASSWORD=secret postgres:16',
    },
    objectives: [
      { label: 'Read the crashed container\'s logs', test: (w) => !!w.flags.logsRead?.['ledger-db'] },
      { label: 'ledger-db runs postgres:16', test: (w) => running(w, 'ledger-db') && ctr(w, 'ledger-db').image === 'postgres:16' },
      { label: 'POSTGRES_PASSWORD is set', test: (w) => !!ctr(w, 'ledger-db')?.env.POSTGRES_PASSWORD },
    ],
    bonus: { label: 'Also name the database with POSTGRES_DB=ledger', test: (w) => ctr(w, 'ledger-db')?.env.POSTGRES_DB === 'ledger' },
    hints: ['docker logs ledger-db tells you exactly what is missing.', 'The name ledger-db is taken by the dead container: remove it first with docker rm.', 'docker rm ledger-db && docker run -d --name ledger-db -e POSTGRES_PASSWORD=harbor -e POSTGRES_DB=ledger postgres:16'],
    solution: { commands: ['docker logs ledger-db', 'docker rm ledger-db', 'docker run -d --name ledger-db -e POSTGRES_PASSWORD=harbor -e POSTGRES_DB=ledger postgres:16'] },
  },
  {
    id: '1-5',
    title: 'Clear the Quay',
    big: true,
    client: 'Captain Ines Varga',
    brief: "Inspection tomorrow and the quay is a mess: dead crates everywhere and an old Apache crane still humming. Stop and remove old-crane, clear every stopped container, keep the lighthouse burning, and peek inside it to report the nginx version to the inspector.",
    setup: ['docker run -d --name lighthouse -p 8080:80 nginx', 'docker run -d --name old-crane httpd', 'docker run hello-world', 'docker run alpine echo "cargo counted"', 'docker run -d --name broken-pump postgres:16', 'docker run busybox'],
    lesson: {
      title: 'Container lifecycle and exec',
      body: [
        'docker stop NAME asks a container to shut down; docker rm NAME deletes a stopped one. docker rm -f does both.',
        'docker container prune removes every stopped container at once (add -f to skip the question).',
        'docker exec NAME COMMAND runs a command inside a running container, without stopping it.',
      ],
      example: 'docker stop old-web && docker rm old-web\ndocker container prune -f\ndocker exec my-web nginx -v',
    },
    objectives: [
      { label: 'old-crane is gone', test: (w) => !ctr(w, 'old-crane') },
      { label: 'No stopped containers remain', test: (w) => exited(w).length === 0 && w.containers.length > 0 },
      { label: 'lighthouse is still running on 8080', test: (w) => running(w, 'lighthouse') && !!portOf(ctr(w, 'lighthouse'), 8080) },
      { label: 'Ran nginx -v inside lighthouse with docker exec', test: (w) => w.execs.some((e) => e.name === 'lighthouse' && e.argv.join(' ').includes('nginx -v')) },
    ],
    bonus: { label: 'Do it in 4 commands or fewer', test: (w) => w.stats.commands <= 4 },
    hints: ['docker ps -a shows everything on the quay, running or not.', 'Stop old-crane first (or rm -f it), then docker container prune -f clears all stopped ones.', 'docker rm -f old-crane && docker container prune -f, then docker exec lighthouse nginx -v'],
    solution: { commands: ['docker rm -f old-crane', 'docker container prune -f', 'docker exec lighthouse nginx -v'] },
  },
];

// ── Pier 2: The Manifest (Dockerfile basics) ──────────────────────
const simpleCtx = [
  { path: 'server.js', size: 0.01, kind: 'source', note: "require('http').createServer(...).listen(process.env.PORT || 3000)" },
  { path: 'package.json', size: 0.001, kind: 'manifest', note: '{ "name": "tide-clock", "scripts": { "start": "node server.js" } }' },
];
const simpleApp = { lang: 'node', entry: 'server.js', start: ['node server.js', 'npm start'], port: 3000, portEnv: 'PORT', banner: '🕰  Tide clock: high water at 21:42', health: '/health' };

const pier2 = [
  {
    id: '2-1',
    title: 'Write the Manifest',
    client: 'Tide office',
    brief: "The tide office wrote a tiny Node.js clock with no dependencies. Package it: write a Dockerfile, build it as tide-clock:1.0, run it with port 3000 published, and curl it.",
    files: { Dockerfile: '# Start from an image that has Node.js\nFROM \n\n# Work inside /app\n\n# Copy the project in\n\n# Start the server\n' },
    editable: ['Dockerfile'],
    context: simpleCtx,
    app: { ...simpleApp },
    lesson: {
      title: 'Dockerfile basics',
      body: [
        'A Dockerfile is the manifest for an image: each instruction adds a layer.',
        'FROM picks the base image. WORKDIR sets (and creates) the folder later instructions work in. COPY src dest copies files from your project (the build context) into the image. CMD is the command a container runs when it starts.',
        'docker build -t name:tag . builds the Dockerfile in the current folder (that final dot is the build context).',
      ],
      example: 'FROM node:20-alpine\nWORKDIR /app\nCOPY . .\nCMD ["node", "server.js"]\n\n$ docker build -t my-app:1.0 .\n$ docker run -d -p 3000:3000 my-app:1.0',
    },
    objectives: [
      { label: 'Build an image tagged tide-clock:1.0', test: (w) => !!img(w, 'tide-clock:1.0')?.built },
      { label: 'A container from it is running', test: (w) => runningFrom(w, 'tide-clock:1.0').some((c) => c.behaviour?.kind === 'web') },
      { label: 'curl localhost:3000 answers with the tide time', test: (w) => curlOk(w, 3000, /Tide clock/) },
    ],
    bonus: { label: 'Use exec form for CMD: CMD ["node", "server.js"]', test: (w) => dockerfile(w).last('CMD')?.rest.trim().startsWith('[') },
    hints: ['Node images are called node; node:20-alpine is small and fine.', 'You need FROM node:20-alpine, WORKDIR /app, COPY . . and CMD ["node", "server.js"].', 'Then: docker build -t tide-clock:1.0 . && docker run -d -p 3000:3000 tide-clock:1.0 && curl localhost:3000'],
    solution: {
      files: { Dockerfile: 'FROM node:20-alpine\nWORKDIR /app\nCOPY . .\nCMD ["node", "server.js"]\n' },
      commands: ['docker build -t tide-clock:1.0 .', 'docker run -d -p 3000:3000 --name clock tide-clock:1.0', 'curl localhost:3000'],
    },
  },
  {
    id: '2-2',
    title: 'Dependencies Aboard',
    client: 'Cargo office',
    brief: "The cargo office's API uses Express. Last night's build ran, but every container crashed on start. Fix the Dockerfile so dependencies are installed inside the image, then ship cargo-api:1.0 on port 3000.",
    files: { Dockerfile: 'FROM node:20-alpine\nWORKDIR /app\nCOPY . .\nCMD ["node", "server.js"]\n', '.dockerignore': GOOD_IGNORE },
    editable: ['Dockerfile'],
    readonlyFiles: ['.dockerignore'],
    context: CARGO_CTX,
    app: CARGO_APP,
    lesson: {
      title: 'RUN: installing inside the image',
      body: [
        'RUN executes a command while the image is being built, and saves the result as a layer. That is where dependencies get installed.',
        'For Node.js, npm ci installs exactly what package-lock.json says: reproducible, and it needs the lockfile in the image. npm install also works but may pick newer versions.',
        'Never ship the node_modules folder from your laptop: it was built for your OS. A .dockerignore keeps it out (this project already has one).',
      ],
      example: 'FROM node:20-alpine\nWORKDIR /app\nCOPY . .\nRUN npm ci\nCMD ["node", "server.js"]',
    },
    objectives: [
      { label: 'Build cargo-api:1.0', test: (w) => !!img(w, 'cargo-api:1.0')?.built },
      { label: 'Dependencies are installed during the build (RUN npm …)', test: (w) => !!img(w, 'cargo-api:1.0')?.built.deps },
      { label: 'curl localhost:3000 reaches the Cargo API', test: (w) => curlOk(w, 3000, /Cargo API/) },
    ],
    bonus: { label: 'Use npm ci rather than npm install', test: (w) => dockerfile(w).ins.some((i) => i.op === 'RUN' && /npm ci/.test(i.rest)) },
    hints: ['Run the broken build first and read docker logs: what module is missing?', 'Add a RUN line that installs dependencies after the code is copied in.', 'Add RUN npm ci after COPY . ., rebuild with -t cargo-api:1.0, then docker run -d -p 3000:3000 cargo-api:1.0'],
    solution: {
      files: { Dockerfile: 'FROM node:20-alpine\nWORKDIR /app\nCOPY . .\nRUN npm ci\nCMD ["node", "server.js"]\n' },
      commands: ['docker build -t cargo-api:1.0 .', 'docker run -d -p 3000:3000 --name api cargo-api:1.0', 'curl localhost:3000'],
    },
  },
  {
    id: '2-3',
    title: 'Signal Flags',
    client: 'Harbour pilot Kofi Mensah',
    brief: "The pilots' radio only listens on port 8080. Bake configuration into the image: make the API listen on 8080 with an ENV instruction, document it with EXPOSE, and serve it to the dock on port 80.",
    files: { Dockerfile: 'FROM node:20-alpine\nWORKDIR /app\nCOPY . .\nRUN npm ci\nCMD ["node", "server.js"]\n', '.dockerignore': GOOD_IGNORE },
    editable: ['Dockerfile'],
    readonlyFiles: ['.dockerignore'],
    context: CARGO_CTX,
    app: CARGO_APP,
    lesson: {
      title: 'ENV and EXPOSE',
      body: [
        'ENV KEY=value sets an environment variable for the build and for every container. This app reads PORT to pick its port.',
        'EXPOSE 8080 documents which port the app listens on. It does not publish anything: you still need -p when you run.',
        '-p 80:8080 then means "port 80 on the dock goes to 8080 in the container".',
      ],
      example: 'ENV PORT=8080\nEXPOSE 8080\n\n$ docker run -d -p 80:8080 my-app',
    },
    objectives: [
      { label: 'The image sets ENV PORT=8080', test: (w) => Object.values(w.images).some((i) => i.built?.config.env.PORT === '8080') },
      { label: 'The image EXPOSEs 8080', test: (w) => Object.values(w.images).some((i) => i.built?.config.expose.includes(8080)) },
      { label: 'curl localhost:80 reaches the API', test: (w) => curlOk(w, 80, /Cargo API/) },
    ],
    bonus: { label: 'Add a LABEL describing the image', test: (w) => Object.values(w.images).some((i) => Object.keys(i.built?.config.labels || {}).length > 0) },
    hints: ['Add ENV PORT=8080 and EXPOSE 8080 before CMD, then rebuild.', 'Publish with -p 80:8080 (dock port 80, container port 8080).', 'docker build -t cargo-api:1.1 . && docker run -d -p 80:8080 cargo-api:1.1 && curl localhost:80'],
    solution: {
      files: { Dockerfile: 'FROM node:20-alpine\nLABEL org.opencontainers.image.title="cargo-api"\nWORKDIR /app\nCOPY . .\nRUN npm ci\nENV PORT=8080\nEXPOSE 8080\nCMD ["node", "server.js"]\n' },
      commands: ['docker build -t cargo-api:1.1 .', 'docker run -d -p 80:8080 --name api cargo-api:1.1', 'curl localhost:80'],
    },
  },
  {
    id: '2-4',
    title: 'Drop Anchor Gently',
    client: 'Engine room',
    brief: "Every time we stop the API it hangs for ten seconds, then gets killed mid-write. The engineers blame the CMD line. Rebuild the image so docker stop is instant, run it as api, and stop it to prove it.",
    files: { Dockerfile: 'FROM node:20-alpine\nWORKDIR /app\nCOPY . .\nRUN npm ci\nCMD node server.js\n', '.dockerignore': GOOD_IGNORE },
    editable: ['Dockerfile'],
    readonlyFiles: ['.dockerignore'],
    context: CARGO_CTX,
    app: CARGO_APP,
    lesson: {
      title: 'Exec form vs shell form',
      body: [
        'CMD node server.js (shell form) really runs /bin/sh -c "node server.js". The shell becomes PID 1, and it does not pass SIGTERM on to node.',
        'docker stop sends SIGTERM, waits 10 seconds, then SIGKILLs. With a shell in the way, your app never hears the polite request.',
        'CMD ["node", "server.js"] (exec form, a JSON array with double quotes) makes node itself PID 1, so it shuts down cleanly.',
      ],
      example: '# shell form (avoid)\nCMD node server.js\n# exec form\nCMD ["node", "server.js"]',
    },
    objectives: [
      { label: 'The Dockerfile uses exec form for CMD', test: (w) => dockerfile(w).last('CMD')?.rest.trim().startsWith('[') },
      { label: 'A container called api ran the rebuilt image', test: (w) => !!ctr(w, 'api') && img(w, ctr(w, 'api').image)?.built?.config.cmd?.exec },
      { label: 'docker stop api finished instantly', test: (w) => w.stops.some((s) => s.name === 'api' && !s.slow) },
    ],
    bonus: { label: 'Look at PID 1 with docker top api first', test: (w) => ran(w, /docker top api/) },
    hints: ['Change CMD node server.js into the JSON array form.', 'CMD ["node", "server.js"], then rebuild with a new tag.', 'docker build -t cargo-api:1.2 . && docker run -d --name api cargo-api:1.2 && docker top api && docker stop api'],
    solution: {
      files: { Dockerfile: 'FROM node:20-alpine\nWORKDIR /app\nCOPY . .\nRUN npm ci\nCMD ["node", "server.js"]\n' },
      commands: ['docker build -t cargo-api:1.2 .', 'docker run -d --name api cargo-api:1.2', 'docker top api', 'docker stop api'],
    },
  },
  {
    id: '2-5',
    title: 'Ship to the Registry',
    big: true,
    client: 'Meridian Shipping Co.',
    brief: "Our sister port in Valparaíso needs the cargo API. Images travel through a registry: build it, tag it into our meridian namespace as meridian/cargo-api:1.0, log in, and push it. Push latest too, so their dockhands get it by default.",
    files: { Dockerfile: 'FROM node:20-alpine\nWORKDIR /app\nCOPY . .\nRUN npm ci\nEXPOSE 3000\nCMD ["node", "server.js"]\n', '.dockerignore': GOOD_IGNORE },
    editable: ['Dockerfile'],
    readonlyFiles: ['.dockerignore'],
    context: CARGO_CTX,
    app: CARGO_APP,
    lesson: {
      title: 'Tags, registries and push',
      body: [
        'An image name is REGISTRY/NAMESPACE/REPO:TAG. Without a namespace (cargo-api) you cannot push: the registry does not know whose it is.',
        'docker tag SOURCE TARGET gives an existing image another name. No copy is made: both names point to the same image ID.',
        'docker login authenticates, docker push NAME:TAG uploads. latest is just a tag name, not magic: push it explicitly.',
      ],
      example: 'docker build -t app:1.0 .\ndocker tag app:1.0 acme/app:1.0\ndocker login\ndocker push acme/app:1.0',
    },
    objectives: [
      { label: 'meridian/cargo-api:1.0 exists locally', test: (w) => !!img(w, 'meridian/cargo-api:1.0')?.built },
      { label: 'Logged in to the registry', test: (w) => w.loggedIn },
      { label: 'meridian/cargo-api:1.0 is pushed', test: (w) => !!w.pushed['meridian/cargo-api:1.0'] },
    ],
    bonus: { label: 'Push meridian/cargo-api:latest too', test: (w) => !!w.pushed['meridian/cargo-api:latest'] },
    hints: ['You can build straight to the full name with -t meridian/cargo-api:1.0, or build and then docker tag.', 'Pushing needs docker login first.', 'docker build -t meridian/cargo-api:1.0 . && docker tag meridian/cargo-api:1.0 meridian/cargo-api:latest && docker login && docker push meridian/cargo-api:1.0 && docker push meridian/cargo-api:latest'],
    solution: { commands: ['docker build -t cargo-api:1.0 .', 'docker tag cargo-api:1.0 meridian/cargo-api:1.0', 'docker tag cargo-api:1.0 meridian/cargo-api:latest', 'docker login', 'docker push meridian/cargo-api:1.0', 'docker push meridian/cargo-api:latest'] },
  },
];

// ── Pier 3: Lean Cargo (build performance, size, security) ─────────
const siteCtx = [
  { path: 'package.json', size: 0.001, kind: 'manifest', note: '{ "scripts": { "build": "vite build" }, "devDependencies": { "vite": "^5" } }' },
  { path: 'package-lock.json', size: 0.4, kind: 'lock' },
  { path: 'index.html', size: 0.002, kind: 'source' },
  { path: 'src', size: 0.6, kind: 'source', dir: true },
  { path: 'node_modules', size: 280, kind: 'deps', dir: true },
  { path: '.git', size: 30, kind: 'vcs', dir: true },
];
const flaskCtx = [
  { path: 'app.py', size: 0.008, kind: 'source', note: 'from flask import Flask ... app.run(host="0.0.0.0", port=5000)' },
  { path: 'requirements.txt', size: 0.001, kind: 'manifest', note: 'flask==3.0.3\ngunicorn==23.0.0' },
  { path: 'templates', size: 0.05, kind: 'source', dir: true },
  { path: '.env', size: 0.001, kind: 'secret', note: 'CUSTOMS_API_KEY=...' },
  { path: '.venv', size: 120, kind: 'deps', dir: true },
];
const flaskApp = { lang: 'python', entry: 'app.py', start: ['python app.py', 'gunicorn'], port: 5000, needsDeps: true, depName: 'flask', banner: '🛃 Customs desk open: 3 ships awaiting clearance', health: '/health' };

const pier3 = [
  {
    id: '3-1',
    title: 'The Heavy Crate',
    client: 'Crane operator Lars Eriksen',
    brief: "Every build of the cargo API hauls 355 MB onto my crane before it even starts: your laptop's node_modules, the whole git history, and (I'm not joking) the .env file with our payment keys. Write a .dockerignore that keeps the build context under 1 MB, and make sure the image still runs.",
    files: { Dockerfile: 'FROM node:20-alpine\nWORKDIR /app\nCOPY . .\nRUN npm ci\nCMD ["node", "server.js"]\n', '.dockerignore': '# One pattern per line\n' },
    editable: ['.dockerignore', 'Dockerfile'],
    context: CARGO_CTX,
    app: CARGO_APP,
    lesson: {
      title: '.dockerignore and the build context',
      body: [
        'docker build . sends the whole folder (the build context) to the builder before the first instruction runs. Big folders make every build slow.',
        '.dockerignore lists paths to leave out, one pattern per line, like .gitignore: node_modules, .git, *.log.',
        'Secrets in the context end up in the image if you COPY . . — and anyone who pulls the image can read them.',
      ],
      example: '# .dockerignore\nnode_modules\n.git\n.env\n*.md',
    },
    objectives: [
      { label: 'Build context under 1 MB', test: (w) => { const b = lastBuild(w); return !!b?.ok && b.ctxMb < 1; } },
      { label: '.env never reaches the image', test: (w) => { const b = lastBuild(w); return !!b?.ok && !b.image.secrets; } },
      { label: 'The new image still answers on localhost:3000', test: (w) => curlOk(w, 3000, /Cargo API/) },
    ],
    bonus: { label: 'Exclude the README too (*.md)', test: (w) => /\*\.md|README/.test(w.files['.dockerignore'] || '') },
    hints: ['Look at ls -la: which entries are big or secret?', 'node_modules, .git and .env should all be ignored.', '.dockerignore: node_modules, .git, .env, *.md (one per line). Then docker build -t cargo-api:lean . && docker run -d -p 3000:3000 cargo-api:lean && curl localhost:3000'],
    solution: {
      files: { '.dockerignore': GOOD_IGNORE },
      commands: ['docker build -t cargo-api:lean .', 'docker run -d -p 3000:3000 cargo-api:lean', 'curl localhost:3000'],
    },
  },
  {
    id: '3-2',
    title: 'Cache the Crane',
    client: 'Crane operator Lars Eriksen',
    brief: "Better! But change one line of server.js and the crane reinstalls every dependency from scratch. Reorder the Dockerfile so dependency installation is cached: build once, touch server.js, build again, and the npm ci step must say CACHED.",
    files: { Dockerfile: 'FROM node:20-alpine\nWORKDIR /app\nCOPY . .\nRUN npm ci\nCMD ["node", "server.js"]\n', '.dockerignore': GOOD_IGNORE },
    editable: ['Dockerfile'],
    readonlyFiles: ['.dockerignore'],
    context: CARGO_CTX,
    app: CARGO_APP,
    lesson: {
      title: 'Layer caching',
      body: [
        'Each instruction is a cached layer. If an instruction and its inputs have not changed, the builder reuses the layer: CACHED.',
        'Once one layer changes, every layer after it is rebuilt. COPY . . changes whenever any file changes, so RUN npm ci after it reruns every time.',
        'Copy only the dependency manifests first, install, then copy the rest. Code changes no longer bust the dependency layer.',
      ],
      example: 'COPY package*.json ./\nRUN npm ci\nCOPY . .',
    },
    objectives: [
      { label: 'After touching server.js, the rebuild reuses the npm ci layer', test: (w) => w.builds.some((b, i) => b.ok && !b.setup && w.touchedAt !== undefined && i >= w.touchedAt && b.steps.some((s) => /npm (ci|install)/.test(s.text) && s.cached) && b.steps.some((s) => s.op === 'COPY' && !s.cached)) },
      { label: 'The rebuilt image runs and answers on 3000', test: (w) => curlOk(w, 3000, /Cargo API/) },
    ],
    bonus: { label: 'Install production dependencies only (npm ci --omit=dev)', test: (w) => dockerfile(w).ins.some((i) => i.op === 'RUN' && /--omit=dev|--production/.test(i.rest)) },
    hints: ['Build, then run touch server.js, then build again and watch which steps say CACHED.', 'Split the COPY: first package.json and package-lock.json, then RUN npm ci, then COPY . .', 'COPY package*.json ./ → RUN npm ci --omit=dev → COPY . . — build, touch server.js, build again, run with -p 3000:3000 and curl.'],
    solution: {
      files: { Dockerfile: 'FROM node:20-alpine\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci --omit=dev\nCOPY . .\nCMD ["node", "server.js"]\n' },
      commands: ['docker build -t cargo-api:2.0 .', 'touch server.js', 'docker build -t cargo-api:2.1 .', 'docker run -d -p 3000:3000 cargo-api:2.1', 'curl localhost:3000'],
    },
  },
  {
    id: '3-3',
    title: 'Slim the Hull',
    client: 'Fuel accountant Mei Lin',
    brief: "Every gigabyte we ship costs fuel. The cargo API image weighs over a gigabyte because it sails on the full node:20 hull. Get it under 250 MB without breaking it.",
    files: { Dockerfile: 'FROM node:20\nWORKDIR /app\nCOPY package*.json ./\nRUN npm install\nCOPY . .\nCMD ["node", "server.js"]\n', '.dockerignore': GOOD_IGNORE },
    editable: ['Dockerfile'],
    readonlyFiles: ['.dockerignore'],
    context: CARGO_CTX,
    app: CARGO_APP,
    lesson: {
      title: 'Choosing a base image',
      body: [
        'node:20 is Debian with compilers and tools: about 1.1 GB. node:20-slim drops most extras (~240 MB). node:20-alpine uses tiny Alpine Linux (~135 MB).',
        'Dev dependencies (test runners, linters) are not needed to run the app: npm ci --omit=dev skips them.',
        'docker images shows sizes; docker history IMAGE shows which layer is heavy.',
      ],
      example: 'FROM node:20-alpine\nRUN npm ci --omit=dev\n\n$ docker history my-app:1.0',
    },
    objectives: [
      { label: 'An image under 250 MB', test: (w) => Object.values(w.images).some((i) => i.built && i.size < 250) },
      { label: 'A container from that slim image answers on 3000', test: (w) => w.curls.some((c) => c.ok && c.port === 3000 && (() => { const k = w.containers.find((x) => x.name === c.container); return k && w.images[k.image]?.size < 250; })()) },
    ],
    bonus: { label: 'Under 200 MB', test: (w) => Object.values(w.images).some((i) => i.built && i.size < 200 && i.built.deps) },
    hints: ['docker images and docker history show where the weight is.', 'Switch FROM to node:20-alpine.', 'FROM node:20-alpine and RUN npm ci --omit=dev gets you to about 194 MB.'],
    solution: {
      files: { Dockerfile: 'FROM node:20-alpine\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci --omit=dev\nCOPY . .\nCMD ["node", "server.js"]\n' },
      commands: ['docker build -t cargo-api:slim .', 'docker run -d -p 3000:3000 cargo-api:slim', 'curl localhost:3000'],
    },
  },
  {
    id: '3-4',
    title: 'The Two-Stage Voyage',
    client: 'Tide office',
    brief: "The tide office's new website is a Vite app. You need Node to build it, but only nginx to serve the finished files. Write a multi-stage Dockerfile: build in a node stage, then copy just the dist folder into nginx. Serve it on port 8080 and keep the image under 60 MB.",
    files: { Dockerfile: '# Stage 1: build the site with Node\nFROM node:20-alpine AS build\nWORKDIR /app\n\n\n# Stage 2: serve dist/ with nginx\n' , '.dockerignore': 'node_modules\n.git\n' },
    editable: ['Dockerfile'],
    readonlyFiles: ['.dockerignore'],
    context: siteCtx,
    app: { static: true, banner: '🌊 Tide Tables · Port Meridian · Spring tides this week', start: ['nginx'] },
    lesson: {
      title: 'Multi-stage builds',
      body: [
        'A Dockerfile can have several FROM lines. Each starts a new stage; name one with FROM image AS name.',
        'COPY --from=name /path dest copies files out of an earlier stage. Only the last stage becomes the image, so compilers and node_modules stay behind.',
        'nginx serves whatever is in /usr/share/nginx/html.',
      ],
      example: 'FROM node:20-alpine AS build\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci\nCOPY . .\nRUN npm run build\n\nFROM nginx:alpine\nCOPY --from=build /app/dist /usr/share/nginx/html',
    },
    objectives: [
      { label: 'Two stages: a node build stage and an nginx final stage', test: (w) => { const f = dockerfile(w).froms; return f.length >= 2 && /node/.test(f[0].rest) && /nginx/.test(f[f.length - 1].rest); } },
      { label: 'The final image is under 60 MB', test: (w) => Object.values(w.images).some((i) => i.built?.config.base.startsWith('nginx') && i.size < 60) },
      { label: 'curl localhost:8080 shows the Tide Tables site', test: (w) => curlOk(w, 8080, /Tide Tables/) },
    ],
    bonus: { label: 'Cache dependencies: copy package*.json before the source', test: (w) => { const ins = dockerfile(w).ins; const a = ins.findIndex((i) => i.op === 'COPY' && /package/.test(i.rest)); const b = ins.findIndex((i) => i.op === 'RUN' && /npm ci/.test(i.rest)); const c = ins.findIndex((i, j) => j > b && i.op === 'COPY' && /^\.\s/.test(i.rest)); return a >= 0 && a < b && b < c; } },
    hints: ['Stage 1 installs deps (npm ci, with dev deps: Vite is one) and runs npm run build, which writes /app/dist.', 'Stage 2: FROM nginx:alpine, then COPY --from=build /app/dist /usr/share/nginx/html', 'Build with -t tides:1.0, run with -p 8080:80, curl localhost:8080'],
    solution: {
      files: { Dockerfile: 'FROM node:20-alpine AS build\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci\nCOPY . .\nRUN npm run build\n\nFROM nginx:alpine\nCOPY --from=build /app/dist /usr/share/nginx/html\n' },
      commands: ['docker build -t tides:1.0 .', 'docker run -d -p 8080:80 tides:1.0', 'curl localhost:8080'],
    },
  },
  {
    id: '3-5',
    title: 'Customs Inspection',
    big: true,
    client: 'Customs officer Rafael Duarte',
    brief: "Customs will not clear a crate that runs as root or can't report its own health. Containerise our Python customs desk: python:3.12-slim, dependencies installed without pip's cache, a non-root user, and a HEALTHCHECK that curls /health. Run it on port 5000 and show me it is healthy.",
    files: { Dockerfile: 'FROM python:3.12-slim\nWORKDIR /app\nCOPY . .\nRUN pip install -r requirements.txt\nCMD ["python", "app.py"]\n', '.dockerignore': '.venv\n.env\n' },
    editable: ['Dockerfile', '.dockerignore'],
    context: flaskCtx,
    app: flaskApp,
    lesson: {
      title: 'Non-root users and health checks',
      body: [
        'Containers run as root unless told otherwise. Create a user (RUN useradd --create-home sailor) and switch with USER sailor near the end.',
        'HEALTHCHECK CMD curl -f http://localhost:5000/health || exit 1 lets Docker mark the container healthy or unhealthy. The image must contain curl: slim images do not.',
        'Install OS packages and clean up in the same RUN: apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*',
      ],
      example: 'RUN apt-get update && apt-get install -y --no-install-recommends curl \\\n    && rm -rf /var/lib/apt/lists/*\nRUN useradd --create-home sailor\nUSER sailor\nHEALTHCHECK CMD curl -f http://localhost:5000/health || exit 1',
    },
    objectives: [
      { label: 'The image runs as a non-root user', test: (w) => Object.values(w.images).some((i) => i.built && i.built.config.user !== 'root' && i.built.config.user !== '0') },
      { label: 'A running container reports (healthy)', test: (w) => w.containers.some((c) => c.status === 'running' && c.health?.status === 'healthy') },
      { label: 'curl localhost:5000 reaches the customs desk', test: (w) => curlOk(w, 5000, /Customs/) },
    ],
    bonus: { label: 'Image under 230 MB (pip --no-cache-dir, apt lists removed)', test: (w) => Object.values(w.images).some((i) => i.built && i.size < 230 && i.built.config.healthcheck) },
    hints: ['A slim image has no curl: install it with apt-get (update and install in one RUN, with -y).', 'useradd --create-home sailor, then USER sailor before CMD. HEALTHCHECK CMD curl -f http://localhost:5000/health || exit 1', 'Use pip install --no-cache-dir -r requirements.txt and end the apt RUN with rm -rf /var/lib/apt/lists/*. Run with -p 5000:5000 and check docker ps for (healthy).'],
    solution: {
      files: { Dockerfile: 'FROM python:3.12-slim\nRUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY . .\nRUN useradd --create-home sailor\nUSER sailor\nEXPOSE 5000\nHEALTHCHECK CMD curl -f http://localhost:5000/health || exit 1\nCMD ["python", "app.py"]\n' },
      commands: ['docker build -t customs:1.0 .', 'docker run -d --name customs -p 5000:5000 customs:1.0', 'docker ps', 'curl localhost:5000'],
    },
  },
];

// ── Pier 4: Holds & Radios (volumes, networks, policies, limits) ──
const pier4 = [
  {
    id: '4-1',
    title: 'Cargo That Survives',
    client: 'Quartermaster Ada Okafor',
    brief: "When we replaced the ledger container last week, every record vanished with it. Data must live outside the container. Run postgres:16 as ledger-db with a named volume called ledger-data, create a manifests table and add a row, then destroy the container, start a fresh one on the same volume and prove the row survived.",
    lesson: {
      title: 'Named volumes',
      body: [
        'A container\'s own filesystem dies with the container. A volume is storage Docker manages separately, and it outlives containers.',
        '-v ledger-data:/var/lib/postgresql/data mounts the named volume ledger-data where Postgres keeps its files. Docker creates the volume if needed.',
        'docker exec ledger-db psql -U postgres -c "SQL" runs SQL inside the database container.',
      ],
      example: 'docker run -d --name db -e POSTGRES_PASSWORD=x -v db-data:/var/lib/postgresql/data postgres:16\ndocker exec db psql -U postgres -c "CREATE TABLE crates (id int)"',
    },
    objectives: [
      { label: 'ledger-db stores its data in the ledger-data volume', test: (w) => ctr(w, 'ledger-db')?.mounts.some((m) => m.source === 'ledger-data' && m.target === '/var/lib/postgresql/data') },
      { label: 'Inserted a row into manifests', test: (w) => w.writes.some((x) => x.table === 'manifests') },
      { label: 'A new container read that row back after the old one was removed', test: (w) => w.reads.some((r) => r.table === 'manifests' && r.rows > 0 && w.writes.length && !w.writes.some((x) => x.container === r.id)) },
    ],
    bonus: { label: 'Inspect the volume with docker volume inspect', test: (w) => ran(w, /docker volume inspect ledger-data/) },
    hints: ['Start with: docker run -d --name ledger-db -e POSTGRES_PASSWORD=harbor -v ledger-data:/var/lib/postgresql/data postgres:16', 'docker exec ledger-db psql -U postgres -c "CREATE TABLE manifests (id int)" then an INSERT INTO manifests VALUES (1)', 'docker rm -f ledger-db, run the same docker run again, then docker exec ledger-db psql -U postgres -c "SELECT count(*) FROM manifests"'],
    solution: { commands: ['docker run -d --name ledger-db -e POSTGRES_PASSWORD=harbor -v ledger-data:/var/lib/postgresql/data postgres:16', 'docker exec ledger-db psql -U postgres -c "CREATE TABLE manifests (id int)"', 'docker exec ledger-db psql -U postgres -c "INSERT INTO manifests VALUES (1)"', 'docker rm -f ledger-db', 'docker run -d --name ledger-db -e POSTGRES_PASSWORD=harbor -v ledger-data:/var/lib/postgresql/data postgres:16', 'docker exec ledger-db psql -U postgres -c "SELECT count(*) FROM manifests"', 'docker volume inspect ledger-data'] },
  },
  {
    id: '4-2',
    title: 'Radio Channels',
    client: 'Harbour pilot Kofi Mensah',
    brief: "The manifest API (meridian/api:1.4) must talk to the database container db, by name. Right now db sits on the default bridge, where nobody can find anyone. Create a network called harbor-net, put db on it, and run the API there as api with DB_HOST=db and DB_PASSWORD=harbor, published on port 3000.",
    setup: ['docker run -d --name db -e POSTGRES_PASSWORD=harbor postgres:16'],
    lesson: {
      title: 'User-defined networks',
      body: [
        'Containers on the default bridge network can only reach each other by IP address. There is no name lookup.',
        'docker network create NAME makes a user-defined network with built-in DNS: containers on it find each other by container name.',
        'docker run --network NAME joins at start; docker network connect NAME CONTAINER joins a running container.',
      ],
      example: 'docker network create backend\ndocker network connect backend db\ndocker run -d --name api --network backend -e DB_HOST=db my-api',
    },
    objectives: [
      { label: 'harbor-net exists and db is on it', test: (w) => !!w.networks['harbor-net'] && ctr(w, 'db')?.networks.includes('harbor-net') },
      { label: 'api runs on harbor-net and connected to db', test: (w) => running(w, 'api') && ctr(w, 'api').networks.includes('harbor-net') },
      { label: 'curl localhost:3000 answers', test: (w) => curlOk(w, 3000, /api/) },
    ],
    bonus: { label: 'Connect the running db with docker network connect (no restart)', test: (w) => ran(w, /docker network connect harbor-net db/) },
    hints: ['docker network create harbor-net', 'docker network connect harbor-net db puts the running database on the network.', 'docker run -d --name api --network harbor-net -e DB_HOST=db -e DB_PASSWORD=harbor -p 3000:3000 meridian/api:1.4'],
    solution: { commands: ['docker network create harbor-net', 'docker network connect harbor-net db', 'docker run -d --name api --network harbor-net -e DB_HOST=db -e DB_PASSWORD=harbor -p 3000:3000 meridian/api:1.4', 'curl localhost:3000'] },
  },
  {
    id: '4-3',
    title: 'Pin Up the Charts',
    client: 'Chart room',
    brief: "The chart room edits its navigation charts by hand in the charts folder and wants them live instantly, no rebuilds. Serve ./charts with nginx on port 8081 using a bind mount, read-only so nobody can scribble on them from inside.",
    context: [{ path: 'charts', size: 2.4, kind: 'source', dir: true, content: '<h1>Navigation Charts · Meridian Approach</h1>' }, { path: 'notes.txt', size: 0.001, kind: 'doc' }],
    lesson: {
      title: 'Bind mounts',
      body: [
        'A bind mount maps a folder from your machine into a container: -v ./charts:/usr/share/nginx/html. Edits on your machine show up immediately inside.',
        'Add :ro to make it read-only for the container.',
        'Volumes are for data Docker owns; bind mounts are for files you own (config, source code during development).',
      ],
      example: 'docker run -d -p 8081:80 -v ./site:/usr/share/nginx/html:ro nginx',
    },
    objectives: [
      { label: 'nginx serves ./charts through a bind mount', test: (w) => w.containers.some((c) => c.status === 'running' && c.mounts.some((m) => m.type === 'bind' && /charts/.test(m.source) && m.target === '/usr/share/nginx/html')) },
      { label: 'curl localhost:8081 shows the charts', test: (w) => curlOk(w, 8081, /Navigation Charts/) },
    ],
    bonus: { label: 'Mount it read-only (:ro)', test: (w) => w.containers.some((c) => c.mounts.some((m) => m.type === 'bind' && m.ro)) },
    hints: ['Bind mounts use a path that starts with ./ or /.', 'nginx serves /usr/share/nginx/html.', 'docker run -d --name charts -p 8081:80 -v ./charts:/usr/share/nginx/html:ro nginx && curl localhost:8081'],
    solution: { commands: ['docker run -d --name charts -p 8081:80 -v ./charts:/usr/share/nginx/html:ro nginx', 'curl localhost:8081'] },
  },
  {
    id: '4-4',
    title: 'Weather the Storm',
    client: 'Captain Ines Varga',
    brief: "A storm is coming, and storms reboot the dock. Last time the beacon and the radio stayed dark until morning. Give both a restart policy so they come back on their own, then ride out the storm with: harbor storm",
    setup: ['docker run -d --name beacon -p 8080:80 nginx', 'docker run -d --name radio redis:7'],
    lesson: {
      title: 'Restart policies',
      body: [
        '--restart decides what Docker does when a container stops or the daemon restarts: no (default), on-failure, always, unless-stopped.',
        'unless-stopped brings a container back after crashes and reboots, but respects a docker stop you did on purpose.',
        'docker update --restart unless-stopped NAME changes the policy of an existing container without recreating it.',
      ],
      example: 'docker run -d --restart unless-stopped nginx\ndocker update --restart unless-stopped my-web',
    },
    objectives: [
      { label: 'beacon and radio have a restart policy', test: (w) => ['beacon', 'radio'].every((n) => ['always', 'unless-stopped'].includes(ctr(w, n)?.restart)) },
      { label: 'Survived a storm: both are running afterwards', test: (w) => (w.flags.storm || 0) > 0 && running(w, 'beacon') && running(w, 'radio') },
    ],
    bonus: { label: 'Use docker update instead of recreating them', test: (w) => !!w.flags.updated },
    hints: ['Policies that survive a daemon restart: always or unless-stopped.', 'docker update --restart unless-stopped beacon radio', 'Then type harbor storm and check docker ps.'],
    solution: { commands: ['docker update --restart unless-stopped beacon radio', 'harbor storm', 'docker ps'] },
  },
  {
    id: '4-5',
    title: 'Ration the Engines',
    big: true,
    client: 'Engine room',
    brief: "The vessel tracker (meridian/tracker:1.0) once ate all the memory on the dock and took everything down with it. Run it as tracker on port 9000 with a memory cap between what it needs and 512 MB, and at most one CPU. Then sweep away unused images to free disk.",
    setup: ['docker pull httpd', 'docker pull ubuntu', 'docker pull node:20'],
    lesson: {
      title: 'Resource limits',
      body: [
        '-m 512m (--memory) caps a container\'s RAM. If the app needs more than the cap, the kernel kills it: OOMKilled, exit code 137.',
        '--cpus 0.5 limits it to half a CPU core.',
        'docker system prune -a removes stopped containers, unused networks and every image no container uses.',
      ],
      example: 'docker run -d -m 512m --cpus 1 my-app\ndocker inspect my-app --format "{{.State.OOMKilled}}"\ndocker system prune -a -f',
    },
    objectives: [
      { label: 'tracker runs with a memory limit of 512 MB or less', test: (w) => running(w, 'tracker') && ctr(w, 'tracker').memory > 0 && ctr(w, 'tracker').memory <= 512 },
      { label: 'tracker is limited to at most 1 CPU', test: (w) => running(w, 'tracker') && ctr(w, 'tracker').cpus > 0 && ctr(w, 'tracker').cpus <= 1 },
      { label: 'curl localhost:9000 shows the vessels', test: (w) => curlOk(w, 9000, /Tracker/) },
      { label: 'Unused images are pruned', test: (w) => !!w.flags.pruned && !w.images['node:20'] },
    ],
    bonus: { label: 'Never got OOMKilled', test: (w) => !w.flags.oom && running(w, 'tracker') },
    hints: ['The tracker needs about 300 MB: a cap below that kills it.', 'docker run -d --name tracker -p 9000:9000 -m 512m --cpus 1 meridian/tracker:1.0', 'Then docker system prune -a -f and curl localhost:9000'],
    solution: { commands: ['docker run -d --name tracker -p 9000:9000 -m 512m --cpus 1 meridian/tracker:1.0', 'docker system prune -a -f', 'curl localhost:9000'] },
  },
];

export const PIERS_A = [
  { n: 1, id: 'quay', name: 'The Quay', topic: 'docker run, ps, logs, exec', color: '#5EC8F2', levels: pier1 },
  { n: 2, id: 'manifest', name: 'The Manifest', topic: 'Dockerfiles: FROM, COPY, RUN, CMD', color: '#F2B134', levels: pier2 },
  { n: 3, id: 'lean', name: 'Lean Cargo', topic: 'Caching, slim images, multi-stage, security', color: '#3FB950', levels: pier3 },
  { n: 4, id: 'holds', name: 'Holds & Radios', topic: 'Volumes, networks, restarts, limits', color: '#B48EAD', levels: pier4 },
];
