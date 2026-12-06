// A small, honest Git simulator for Timeline Breach. It keeps real commit
// objects (parents + a full snapshot of the files), branches, tags, HEAD, an
// index, a working tree, a reflog, a stash, an "origin" remote, and the
// in-progress states of merge, rebase, cherry-pick, revert and bisect.
// File merges are three-way per file: a file that both sides changed
// differently becomes a conflict with real <<<<<<< markers.
// Pure JS, no DOM: the level test script runs it in Node.

export class GitError extends Error {}
const fail = (msg) => { throw new GitError(msg); };

const START_TIME = Date.UTC(2087, 2, 14, 9, 0, 0);
const AUTHORS = ['Agent', 'Echo', 'Okafor', 'Lindqvist', 'Moreau', 'Tanaka'];

function fnv(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

const clone = (o) => JSON.parse(JSON.stringify(o));
const sameTree = (a, b) => {
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  return ka.every((k) => a[k] === b[k]);
};
const allPaths = (...trees) => [...new Set(trees.flatMap((t) => Object.keys(t || {})))].sort();
const firstLine = (m) => String(m || '').split('\n')[0];
const hasMarkers = (s) => typeof s === 'string' && /^(<<<<<<<|=======|>>>>>>>)/m.test(s);

// ── line diff (LCS), small files only ──
export function diffLines(a, b) {
  const A = a === undefined ? [] : String(a).split('\n');
  const B = b === undefined ? [] : String(b).split('\n');
  const n = A.length; const m = B.length;
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i -= 1) for (let j = m - 1; j >= 0; j -= 1) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out = [];
  let i = 0; let j = 0;
  while (i < n && j < m) {
    if (A[i] === B[j]) { out.push({ op: ' ', text: A[i] }); i += 1; j += 1; } else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push({ op: '-', text: A[i] }); i += 1; } else { out.push({ op: '+', text: B[j] }); j += 1; }
  }
  while (i < n) { out.push({ op: '-', text: A[i] }); i += 1; }
  while (j < m) { out.push({ op: '+', text: B[j] }); j += 1; }
  return out;
}

// Three-way merge of whole files. Returns the merged tree and the conflicts.
export function merge3(base, ours, theirs, oursLabel = 'HEAD', theirsLabel = 'theirs') {
  const tree = {};
  const conflicts = {};
  for (const p of allPaths(base, ours, theirs)) {
    const b = base[p]; const o = ours[p]; const t = theirs[p];
    let r;
    if (o === t) r = o;
    else if (b === o) r = t;
    else if (b === t) r = o;
    else {
      conflicts[p] = { base: b, ours: o, theirs: t };
      r = `<<<<<<< ${oursLabel}\n${o === undefined ? '' : o}\n=======\n${t === undefined ? '' : t}\n>>>>>>> ${theirsLabel}`;
    }
    if (r !== undefined) tree[p] = r;
  }
  return { tree, conflicts };
}

function fresh() {
  return {
    initialized: false,
    commits: {},
    n: 0,
    branches: {},
    tags: {},
    head: { branch: 'main' },
    index: {},
    work: {},
    conflicts: {},
    stash: [],
    reflog: [],
    remote: null,
    remoteRefs: {},
    upstream: {},
    op: null,
    bisect: null,
    used: {},
    author: 'Agent',
  };
}

const out = () => {
  const lines = [];
  const say = (text, tone = '') => { lines.push({ text: String(text), tone }); };
  return { lines, say };
};

export class Repo {
  constructor(state) {
    this.s = state ? clone(state) : fresh();
  }

  snapshot() { return clone(this.s); }

  // ───────────── basic lookups ─────────────
  get initialized() { return this.s.initialized; }
  headId() {
    const h = this.s.head;
    return h.branch ? this.s.branches[h.branch] || null : h.detached;
  }
  onBranch() { return this.s.head.branch || null; }
  commit(id) { return this.s.commits[id]; }
  tree(id) { return id ? this.s.commits[id].tree : {}; }
  headTree() { return this.tree(this.headId()); }
  parents(id) { return this.s.commits[id]?.parents || []; }

  ancestors(id) {
    const seen = new Set();
    const stack = id ? [id] : [];
    while (stack.length) {
      const c = stack.pop();
      if (seen.has(c)) continue;
      seen.add(c);
      for (const p of this.parents(c)) stack.push(p);
    }
    return seen;
  }
  isAncestor(a, b) { return !!a && !!b && this.ancestors(b).has(a); }
  mergeBase(a, b) {
    const A = this.ancestors(a);
    const common = [...this.ancestors(b)].filter((c) => A.has(c));
    const best = common.filter((c) => !common.some((d) => d !== c && this.isAncestor(c, d)));
    best.sort((x, y) => this.s.commits[y].n - this.s.commits[x].n);
    return best[0] || null;
  }

  // Resolve a revision such as HEAD~2, main^2, origin/main, v1.0, a1b2c3d, HEAD@{1}.
  resolve(rev) {
    const id = this.tryResolve(rev);
    if (!id) fail(`fatal: ambiguous argument '${rev}': unknown revision or path not in the working tree.`);
    return id;
  }
  tryResolve(rev) {
    if (!rev) return null;
    const m = /^(.*?)((?:[~^]\d*)*)$/.exec(rev);
    let base = m[1];
    const suffix = m[2];
    let id = null;
    const s = this.s;
    if (base === '' || base === 'HEAD' || base === '@') id = this.headId();
    else if (/^(HEAD|@)@\{\d+\}$/.test(base)) {
      const k = Number(/\{(\d+)\}/.exec(base)[1]);
      id = s.reflog[s.reflog.length - 1 - k]?.id || null;
    } else if (s.branches[base]) id = s.branches[base];
    else if (s.tags[base]) id = s.tags[base];
    else if (s.remoteRefs[base]) id = s.remoteRefs[base];
    else if (base.startsWith('refs/heads/') && s.branches[base.slice(11)]) id = s.branches[base.slice(11)];
    else if (s.op && base === 'ORIG_HEAD') id = s.op.origHead;
    else if (base === 'MERGE_HEAD' && s.op?.kind === 'merge') id = s.op.theirs;
    else if (/^[0-9a-f]{4,40}$/.test(base)) {
      const hits = Object.keys(s.commits).filter((c) => c.startsWith(base.slice(0, 7)) && base.startsWith(c.slice(0, Math.min(base.length, 7))));
      if (hits.length === 1) id = hits[0];
      else if (hits.length > 1) fail(`error: short object ID ${base} is ambiguous`);
    }
    if (!id) return null;
    const re = /([~^])(\d*)/g;
    let mm;
    while ((mm = re.exec(suffix))) {
      const k = mm[2] === '' ? 1 : Number(mm[2]);
      if (mm[1] === '~') {
        for (let i = 0; i < k; i += 1) {
          id = this.parents(id)[0];
          if (!id) return null;
        }
      } else if (k === 0) {
        // ^0 is the commit itself
      } else {
        id = this.parents(id)[k - 1];
        if (!id) return null;
      }
    }
    return id;
  }

  // Branch/tag labels on a commit, as `git log --decorate` shows them.
  decorations(id) {
    const s = this.s;
    const d = [];
    const hb = s.head.branch;
    if (!hb && s.head.detached === id) d.push('HEAD');
    for (const [b, c] of Object.entries(s.branches)) if (c === id) d.push(b === hb ? `HEAD -> ${b}` : b);
    for (const [r, c] of Object.entries(s.remoteRefs)) if (c === id) d.push(r);
    for (const [t, c] of Object.entries(s.tags)) if (c === id) d.push(`tag: ${t}`);
    return d;
  }

  // ───────────── status ─────────────
  status() {
    const head = this.headTree();
    const { index, work } = this.s;
    const staged = []; const unstaged = []; const untracked = [];
    for (const p of allPaths(head, index)) {
      if (this.s.conflicts[p]) continue;
      if (head[p] !== index[p]) staged.push({ path: p, kind: head[p] === undefined ? 'new file' : index[p] === undefined ? 'deleted' : 'modified' });
    }
    for (const p of allPaths(index, work)) {
      if (this.s.conflicts[p]) continue;
      if (index[p] === undefined) { if (work[p] !== undefined) untracked.push(p); continue; }
      if (index[p] !== work[p]) unstaged.push({ path: p, kind: work[p] === undefined ? 'deleted' : 'modified' });
    }
    return { staged, unstaged, untracked, conflicted: Object.keys(this.s.conflicts).sort() };
  }
  isClean({ untracked = true } = {}) {
    const st = this.status();
    return !st.staged.length && !st.unstaged.length && !st.conflicted.length && (!untracked || !st.untracked.length);
  }

  // ───────────── mutations ─────────────
  log(id, msg) {
    this.s.reflog.push({ id, msg });
    if (this.s.reflog.length > 60) { this.s.reflog.shift(); if (this.s.mark) this.s.mark -= 1; }
  }

  makeCommit(msg, parents, tree, author) {
    const s = this.s;
    s.n += 1;
    let id = '';
    let salt = 0;
    do {
      id = (fnv(`${s.n}|${msg}|${parents.join(',')}|${salt}`).toString(16).padStart(8, '0') + fnv(`${salt}|${msg}|${s.n}`).toString(16).padStart(8, '0')).slice(0, 7);
      salt += 1;
    } while (s.commits[id]);
    s.commits[id] = { id, parents: [...parents], msg, tree: { ...tree }, n: s.n, time: START_TIME + s.n * 37 * 60000, author: author || s.author };
    return id;
  }

  // Move HEAD (and the branch it is on) to a commit.
  moveHead(id, msg) {
    const s = this.s;
    if (s.head.branch) s.branches[s.head.branch] = id;
    else s.head.detached = id;
    this.log(id, msg);
  }

  // Switch HEAD to a target, carrying local changes like git does, or refusing.
  switchTo(targetId, headSpec, msg, { force = false } = {}) {
    const s = this.s;
    const cur = this.headTree();
    const tgt = this.tree(targetId);
    if (Object.keys(s.conflicts).length && !force) fail('error: you need to resolve your current index first');
    const newIndex = { ...tgt };
    const newWork = { ...tgt };
    const blocked = [];
    for (const p of allPaths(cur, s.index, s.work)) {
      const changedIdx = s.index[p] !== cur[p];
      const changedWork = s.work[p] !== cur[p];
      if (force) {
        if (cur[p] === undefined && s.index[p] === undefined && s.work[p] !== undefined && tgt[p] === undefined) newWork[p] = s.work[p];
        continue;
      }
      if ((changedIdx || changedWork) && tgt[p] !== cur[p] && !(s.work[p] === tgt[p] && s.index[p] === tgt[p])) {
        if (!(cur[p] === undefined && s.index[p] === undefined && s.work[p] === tgt[p])) blocked.push(p);
      }
      if (changedIdx) { if (s.index[p] === undefined) delete newIndex[p]; else newIndex[p] = s.index[p]; }
      if (changedWork) { if (s.work[p] === undefined) delete newWork[p]; else newWork[p] = s.work[p]; }
    }
    if (blocked.length) {
      fail(`error: Your local changes to the following files would be overwritten by checkout:\n\t${blocked.join('\n\t')}\nPlease commit your changes or stash them before you switch branches.`);
    }
    s.index = newIndex;
    s.work = newWork;
    s.head = headSpec;
    this.log(targetId, msg);
  }

  setTrees(tree) {
    this.s.index = { ...tree };
    // keep untracked files
    const untracked = {};
    for (const [p, c] of Object.entries(this.s.work)) if (this.s.index[p] === undefined && this.headTree()[p] === undefined && tree[p] === undefined) untracked[p] = c;
    this.s.work = { ...tree, ...untracked };
  }

  // ───────────── helpers for levels and objectives ─────────────
  tip(ref) { try { return this.tryResolve(ref); } catch { return null; } }
  msgOf(ref) { const id = this.tip(ref); return id ? firstLine(this.s.commits[id].msg) : null; }
  // First-parent messages from a ref back to the root, newest first.
  chain(ref) {
    const res = [];
    let id = this.tip(ref);
    while (id) { res.push(firstLine(this.s.commits[id].msg)); id = this.parents(id)[0]; }
    return res;
  }
  // Every commit message reachable from a ref.
  history(ref) {
    const id = this.tip(ref);
    if (!id) return [];
    return [...this.ancestors(id)].sort((a, b) => this.s.commits[b].n - this.s.commits[a].n).map((c) => firstLine(this.s.commits[c].msg));
  }
  has(ref, msg) { return this.history(ref).includes(msg); }
  count(ref) { const id = this.tip(ref); return id ? this.ancestors(id).size : 0; }
  idOf(msg) {
    const hits = Object.values(this.s.commits).filter((c) => firstLine(c.msg) === msg).sort((a, b) => b.n - a.n);
    return hits[0]?.id || null;
  }
  fileAt(ref, path) { const id = this.tip(ref); return id ? this.s.commits[id].tree[path] : undefined; }
  isMerge(ref) { const id = this.tip(ref); return !!id && this.parents(id).length > 1; }
  linear(ref) { const id = this.tip(ref); return !!id && [...this.ancestors(id)].every((c) => this.parents(c).length <= 1); }
  remoteTip(branch) { return this.s.remote?.branches[branch] || null; }
  remoteHistory(branch) { return this.history(this.remoteTip(branch)); }
  used(cmd) { return !!this.s.used[cmd]; }
  // Only what happened since the level began.
  reflogHas(re) { return this.s.reflog.slice(this.s.mark || 0).some((r) => re.test(r.msg)); }

  // Level setup: add a remote that mirrors the local branches.
  addRemote(name = 'origin') {
    const s = this.s;
    s.remote = { name, url: 'https://bureau.example/prime-timeline.git', branches: { ...s.branches }, tags: {} };
    for (const [b, id] of Object.entries(s.branches)) { s.remoteRefs[`${name}/${b}`] = id; s.upstream[b] = `${name}/${b}`; }
  }
  // Level setup: someone else pushes a commit to the remote.
  remoteCommit(branch, msg, changes, author = 'Okafor') {
    const s = this.s;
    const parent = s.remote.branches[branch];
    const tree = { ...this.tree(parent) };
    for (const [p, c] of Object.entries(changes)) { if (c === null) delete tree[p]; else tree[p] = c; }
    const id = this.makeCommit(msg, parent ? [parent] : [], tree, author);
    s.remote.branches[branch] = id;
    return id;
  }
  // Level setup: forget the in-level command usage after a scripted setup.
  resetUsage() { this.s.used = {}; this.s.reflog = this.s.reflog.slice(-12); this.s.mark = this.s.reflog.length; }

  // ───────────── the command line ─────────────
  // Runs one command line (with && chains). Returns { lines, ok, effects }.
  exec(line) {
    const parts = splitChain(line);
    const all = [];
    let ok = true;
    const effects = new Set();
    for (const part of parts) {
      const r = this.execOne(part);
      all.push(...r.lines);
      r.effects?.forEach((e) => effects.add(e));
      if (!r.ok) { ok = false; break; }
    }
    return { lines: all, ok, effects: [...effects] };
  }

  execOne(line) {
    const o = out();
    const effects = [];
    let args;
    try {
      args = tokenize(line);
    } catch (e) {
      o.say(e.message, 'err');
      return { lines: o.lines, ok: false };
    }
    if (!args.length) return { lines: [], ok: true };
    const before = this.snapshot();
    try {
      const cmd = args[0];
      if (cmd === 'git') {
        const sub = args[1];
        if (!sub) { o.say('usage: git <command> [<args>]   (try: git help)', 'dim'); return { lines: o.lines, ok: true }; }
        const fn = GIT[ALIASES[sub] || sub];
        if (!fn) fail(`git: '${sub}' is not a git command. See 'git help'.`);
        if (!this.s.initialized && !['init', 'help', 'version', 'config', '--version'].includes(sub)) fail('fatal: not a git repository (or any of the parent directories): .git');
        this.s.used[ALIASES[sub] || sub] = (this.s.used[ALIASES[sub] || sub] || 0) + 1;
        fn.call(this, args.slice(2), o, effects);
      } else if (SHELL[cmd]) {
        SHELL[cmd].call(this, args.slice(1), o, effects);
      } else {
        fail(`${cmd}: command not found. Type "help" for the commands this terminal knows.`);
      }
      return { lines: o.lines, ok: true, effects };
    } catch (e) {
      if (!(e instanceof GitError)) {
        this.s = before;
        o.say(`internal error: ${e.message}`, 'err');
        return { lines: o.lines, ok: false };
      }
      // a failed command never leaves half a change behind
      const used = this.s.used;
      this.s = before;
      this.s.used = used;
      for (const l of e.message.split('\n')) o.say(l, 'err');
      return { lines: o.lines, ok: false };
    }
  }

  // ───────────── sequencer: rebase, cherry-pick, revert ─────────────
  startSequence(kind, todo, extra = {}) {
    const s = this.s;
    s.op = { kind, todo: todo.map((t) => ({ ...t })), done: 0, total: todo.length, origHead: this.headId(), origBranch: s.head.branch || null, ...extra };
  }

  runSequence(o, effects) {
    const s = this.s;
    const op = s.op;
    while (op.todo.length) {
      const item = op.todo[0];
      const c = s.commits[item.id];
      if (item.action === 'drop') { op.todo.shift(); op.done += 1; continue; }
      const cur = this.headId();
      let base; let theirs;
      if (op.kind === 'revert') {
        base = c.tree;
        theirs = this.tree(c.parents[item.mainline ? item.mainline - 1 : 0]);
      } else {
        if (c.parents.length > 1 && !item.mainline) {
          op.todo.shift(); op.done += 1;
          o.say(`skipping merge commit ${item.id} ${firstLine(c.msg)}`, 'dim');
          continue;
        }
        base = this.tree(c.parents[item.mainline ? item.mainline - 1 : 0]);
        theirs = c.tree;
      }
      const label = `${item.id.slice(0, 7)} (${firstLine(c.msg)})`;
      const { tree, conflicts } = merge3(base, this.tree(cur), theirs, 'HEAD', label);
      if (Object.keys(conflicts).length) {
        s.conflicts = conflicts;
        const idx = { ...tree };
        for (const p of Object.keys(conflicts)) { if (conflicts[p].ours === undefined) delete idx[p]; else idx[p] = conflicts[p].ours; }
        s.index = idx;
        s.work = { ...tree, ...this.untrackedFiles(tree) };
        op.pending = item;
        for (const p of Object.keys(conflicts)) o.say(`CONFLICT (content): Merge conflict in ${p}`, 'err');
        const verb = op.kind === 'rebase' ? 'rebase' : op.kind;
        o.say(`error: could not apply ${item.id} ${firstLine(c.msg)}`, 'err');
        o.say(`hint: Resolve the conflict, then "git add <file>" and "git ${verb} --continue".`, 'warn');
        o.say(`hint: Or run "git ${verb} --abort" to go back to how things were.`, 'warn');
        effects.push('conflict');
        return false;
      }
      this.commitStep(item, tree, o);
      op.todo.shift();
      op.done += 1;
    }
    this.finishSequence(o, effects);
    return true;
  }

  untrackedFiles(exceptTree = {}) {
    const res = {};
    for (const [p, c] of Object.entries(this.s.work)) if (this.s.index[p] === undefined && this.headTree()[p] === undefined && exceptTree[p] === undefined) res[p] = c;
    return res;
  }

  commitStep(item, tree, o) {
    const s = this.s;
    const op = s.op;
    const c = s.commits[item.id];
    const cur = this.headId();
    const untracked = this.untrackedFiles(tree);
    if (item.action === 'squash' || item.action === 'fixup') {
      const prev = s.commits[cur];
      const msg = item.msg || (item.action === 'squash' ? prev.msg : prev.msg);
      const id = this.makeCommit(msg, prev.parents, tree, prev.author);
      this.moveHead(id, `rebase (${item.action}): ${firstLine(msg)}`);
      o.say(`[${op.origBranch ? 'detached HEAD' : 'HEAD'} ${id}] ${firstLine(msg)} (${item.action} of ${item.id})`, 'dim');
    } else if (sameTree(tree, this.tree(cur))) {
      o.say(`dropping ${item.id} ${firstLine(c.msg)} -- patch contents already upstream`, 'dim');
    } else {
      let msg = item.msg || c.msg;
      if (op.kind === 'revert') msg = `Revert "${firstLine(c.msg)}"\n\nThis reverts commit ${c.id}.`;
      const id = this.makeCommit(msg, cur ? [cur] : [], tree, op.kind === 'revert' ? s.author : c.author);
      this.moveHead(id, `${op.kind}: ${firstLine(msg)}`);
      if (op.kind !== 'rebase') o.say(`[${s.head.branch || 'detached HEAD'} ${id}] ${firstLine(msg)}`, 'ok');
    }
    s.index = { ...tree };
    s.work = { ...tree, ...untracked };
    s.conflicts = {};
  }

  finishSequence(o, effects) {
    const s = this.s;
    const op = s.op;
    if (op.kind === 'rebase') {
      const tipId = this.headId();
      if (op.origBranch) {
        s.branches[op.origBranch] = tipId;
        s.head = { branch: op.origBranch };
        this.log(tipId, `rebase (finish): returning to refs/heads/${op.origBranch}`);
      }
      o.say(`Successfully rebased and updated ${op.origBranch ? `refs/heads/${op.origBranch}` : 'detached HEAD'}.`, 'ok');
      effects.push('rebase');
    }
    if (op.kind === 'cherry-pick') effects.push('cherry-pick');
    if (op.kind === 'revert') effects.push('revert');
    s.op = null;
    s.conflicts = {};
  }

  abortOp(o) {
    const s = this.s;
    const op = s.op;
    s.conflicts = {};
    const untracked = this.untrackedFiles();
    if (op.origBranch) { s.branches[op.origBranch] = op.origHead; s.head = { branch: op.origBranch }; } else s.head = { detached: op.origHead };
    s.index = { ...this.tree(op.origHead) };
    s.work = { ...this.tree(op.origHead), ...untracked };
    this.log(op.origHead, `${op.kind} (abort)`);
    s.op = null;
    o.say(`${op.kind} aborted. You are back where you started.`, 'ok');
  }

  continueOp(kind, o, effects) {
    const s = this.s;
    const op = s.op;
    if (!op || op.kind !== kind) fail(`error: no ${kind} in progress`);
    if (Object.keys(s.conflicts).length) fail(`error: you must edit all merge conflicts and then\nmark them as resolved using git add\n  still conflicted: ${Object.keys(s.conflicts).join(', ')}`);
    const item = op.pending;
    if (item) {
      const marked = Object.entries(s.index).filter(([, c]) => hasMarkers(c)).map(([p]) => p);
      if (marked.length) o.say(`warning: ${marked.join(', ')} still contains conflict markers. Committing it anyway, like git would.`, 'warn');
      this.commitStep(item, { ...s.index }, o);
      op.todo.shift();
      op.done += 1;
      op.pending = null;
    }
    this.runSequence(o, effects);
  }

  // Bisect: the commits still under suspicion.
  bisectCandidates() {
    const b = this.s.bisect;
    if (!b.bad || !b.good.length) return null;
    const goodAnc = new Set();
    for (const g of b.good) for (const a of this.ancestors(g)) goodAnc.add(a);
    return [...this.ancestors(b.bad)].filter((c) => !goodAnc.has(c));
  }
  bisectStep(o, effects) {
    const b = this.s.bisect;
    const cands = this.bisectCandidates();
    if (!cands) {
      o.say(b.bad ? 'status: waiting for good commit(s), bad commit known' : 'status: waiting for both good and bad commits', 'dim');
      return;
    }
    if (cands.length <= 1) {
      const id = cands[0] || b.bad;
      b.found = id;
      const c = this.s.commits[id];
      o.say(`${id} is the first bad commit`, 'ok');
      o.say(`commit ${id}`, 'warn');
      o.say(`Author: ${c.author}`, 'dim');
      o.say(`    ${firstLine(c.msg)}`);
      effects.push('bisect-found');
      return;
    }
    const set = new Set(cands);
    const half = cands.length / 2;
    let best = cands[0]; let bestScore = Infinity;
    for (const c of cands) {
      const k = [...this.ancestors(c)].filter((a) => set.has(a)).length;
      const score = Math.abs(k - half);
      if (score < bestScore || (score === bestScore && this.s.commits[c].n < this.s.commits[best].n)) { best = c; bestScore = score; }
    }
    const steps = Math.ceil(Math.log2(cands.length)) - 1;
    this.switchTo(best, { detached: best }, `checkout: bisect ${best}`, { force: true });
    o.say(`Bisecting: ${cands.length - 1} revisions left to test after this (roughly ${Math.max(0, steps)} step${steps === 1 ? '' : 's'})`, 'info');
    o.say(`[${best}] ${firstLine(this.s.commits[best].msg)}`, 'warn');
  }
}

// ───────────── tokenizer ─────────────
export function splitChain(line) {
  const parts = [];
  let cur = ''; let q = null;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (q) { cur += ch; if (ch === q) q = null; continue; }
    if (ch === '"' || ch === "'") { q = ch; cur += ch; continue; }
    if (ch === '&' && line[i + 1] === '&') { parts.push(cur); cur = ''; i += 1; continue; }
    if (ch === ';') { parts.push(cur); cur = ''; continue; }
    cur += ch;
  }
  parts.push(cur);
  return parts.map((p) => p.trim()).filter(Boolean);
}

export function tokenize(line) {
  const toks = [];
  let cur = ''; let q = null; let has = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (q) {
      if (ch === q) q = null;
      else if (ch === '\\' && q === '"' && (line[i + 1] === '"' || line[i + 1] === '\\')) { cur += line[i + 1]; i += 1; } else cur += ch;
      continue;
    }
    if (ch === '"' || ch === "'") { q = ch; has = true; continue; }
    if (/\s/.test(ch)) { if (has || cur) toks.push(cur); cur = ''; has = false; continue; }
    if (ch === '>') {
      if (has || cur) toks.push(cur);
      cur = ''; has = false;
      if (line[i + 1] === '>') { toks.push('>>'); i += 1; } else toks.push('>');
      continue;
    }
    cur += ch;
  }
  if (q) throw new GitError('error: unclosed quote');
  if (has || cur) toks.push(cur);
  return toks;
}

// Split flags from positional arguments. `spec` names flags that take a value.
function parseArgs(args, valueFlags = []) {
  const flags = {};
  const pos = [];
  let afterDash = false;
  const paths = [];
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (afterDash) { paths.push(a); continue; }
    if (a === '--') { afterDash = true; continue; }
    if (a.startsWith('--') && a.includes('=')) { const [k, v] = a.slice(2).split(/=(.*)/s); flags[k] = v; continue; }
    if (a.startsWith('--')) {
      const k = a.slice(2);
      if (valueFlags.includes(k)) { flags[k] = args[i + 1]; i += 1; } else flags[k] = true;
      continue;
    }
    if (/^-\d+$/.test(a)) { flags.n = a.slice(1); continue; }
    if (a.startsWith('-') && a.length > 1) {
      const letters = a.slice(1).split('');
      for (let j = 0; j < letters.length; j += 1) {
        const L = letters[j];
        if (valueFlags.includes(L)) {
          const rest = a.slice(2 + j);
          const v = rest || args[i + 1];
          if (!rest) i += 1;
          if (L === 'm' && flags.m !== undefined) flags.m = `${flags.m}\n\n${v}`; else flags[L] = v;
          break;
        }
        flags[L] = true;
      }
      continue;
    }
    pos.push(a);
  }
  return { flags, pos, paths, afterDash };
}

const ALIASES = { co: 'checkout', br: 'branch', ci: 'commit', st: 'status', '--version': 'version' };

function pathsMatching(repo, spec) {
  const s = repo.s;
  const known = allPaths(s.work, s.index, repo.headTree());
  if (spec === '.' || spec === '*' || spec === ':/' || spec === '-A') return known;
  if (spec.endsWith('*')) return known.filter((p) => p.startsWith(spec.slice(0, -1)));
  if (spec.startsWith('*.')) return known.filter((p) => p.endsWith(spec.slice(1)));
  if (known.includes(spec)) return [spec];
  const dir = known.filter((p) => p.startsWith(`${spec.replace(/\/$/, '')}/`));
  return dir;
}

// ───────────── shell commands ─────────────
const SHELL = {
  help(args, o) {
    o.say('Terminal commands', 'info');
    o.say('  ls, cat <file>, echo "text" > file, echo "more" >> file, rm <file>, touch <file>, clear');
    o.say('Git commands the Bureau terminal understands', 'info');
    o.say('  init status add commit log show diff restore rm mv');
    o.say('  branch switch checkout merge rebase cherry-pick revert reset reflog');
    o.say('  tag stash bisect fetch pull push remote rev-parse clean');
    o.say('Tip: click any commit or label in the timeline to paste it here. Up arrow recalls commands. Tab completes.', 'dim');
  },
  ls(args, o) {
    const files = Object.keys(this.s.work).sort();
    if (!files.length) { o.say('(empty)', 'dim'); return; }
    const st = this.s.initialized ? this.status() : null;
    for (const f of files) {
      let tone = '';
      if (st) {
        if (st.conflicted.includes(f)) tone = 'err';
        else if (st.untracked.includes(f)) tone = 'del';
        else if (st.unstaged.some((x) => x.path === f)) tone = 'warn';
        else if (st.staged.some((x) => x.path === f)) tone = 'add';
      }
      o.say(f, tone);
    }
    if (this.s.initialized) o.say('.git/', 'dim');
  },
  cat(args, o) {
    if (!args.length) fail('cat: missing file name');
    for (const f of args) {
      if (this.s.work[f] === undefined) fail(`cat: ${f}: No such file or directory`);
      for (const l of this.s.work[f].split('\n')) o.say(l, /^(<<<<<<<|=======|>>>>>>>)/.test(l) ? 'err' : '');
    }
  },
  echo(args, o, effects) {
    const i = args.findIndex((a) => a === '>' || a === '>>');
    if (i === -1) { o.say(args.join(' ')); return; }
    const text = args.slice(0, i).join(' ');
    const file = args[i + 1];
    if (!file) fail('echo: missing file after >');
    if (args[i] === '>>' && this.s.work[file] !== undefined && this.s.work[file] !== '') this.s.work[file] = `${this.s.work[file]}\n${text}`;
    else this.s.work[file] = text;
    effects.push('write');
  },
  touch(args, o, effects) {
    if (!args.length) fail('touch: missing file name');
    for (const f of args) if (this.s.work[f] === undefined) this.s.work[f] = '';
    effects.push('write');
  },
  rm(args, o, effects) {
    const files = args.filter((a) => !a.startsWith('-'));
    if (!files.length) fail('rm: missing file name');
    for (const f of files) {
      if (this.s.work[f] === undefined) fail(`rm: cannot remove '${f}': No such file or directory`);
      delete this.s.work[f];
    }
    effects.push('write');
  },
  pwd(args, o) { o.say('/bureau/prime-timeline'); },
  whoami(args, o) { o.say('agent'); },
  mkdir() {},
  cd(args, o) { o.say('This mission stays in one folder: /bureau/prime-timeline', 'dim'); },
  vim(args, o) { o.say('No editors in the field. Write files with: echo "text" > file', 'warn'); },
  nano(args, o) { SHELL.vim.call(this, args, o); },
  code(args, o) { SHELL.vim.call(this, args, o); },
};

// ───────────── git commands ─────────────
const GIT = {
  version(args, o) { o.say('git version 2.47.0 (Bureau field edition)'); },
  help(args, o) { SHELL.help.call(this, args, o); },
  config(args, o) {
    const { pos } = parseArgs(args);
    if (pos[0] === 'user.name' && pos[1]) { this.s.author = pos[1]; return; }
    if (pos.length === 1) { o.say(pos[0] === 'user.name' ? this.s.author : '', 'dim'); }
  },

  init(args, o, effects) {
    if (this.s.initialized) { o.say('Reinitialized existing Git repository in /bureau/prime-timeline/.git/'); return; }
    this.s.initialized = true;
    const { flags } = parseArgs(args, ['b']);
    if (flags.b) this.s.head = { branch: flags.b };
    o.say('Initialized empty Git repository in /bureau/prime-timeline/.git/', 'ok');
    effects.push('init');
  },

  status(args, o) {
    const s = this.s;
    const st = this.status();
    if (s.head.branch) o.say(`On branch ${s.head.branch}`);
    else o.say(`HEAD detached at ${s.head.detached}`, 'err');
    if (s.op?.kind === 'merge') o.say('You have unmerged paths.' + (st.conflicted.length ? '' : ' (all conflicts fixed: run "git commit")'), 'warn');
    if (s.op?.kind === 'rebase') o.say(`interactive rebase in progress; ${s.op.done}/${s.op.total} done. (fix conflicts, then "git rebase --continue")`, 'warn');
    if (s.op?.kind === 'cherry-pick' || s.op?.kind === 'revert') o.say(`You are currently ${s.op.kind === 'revert' ? 'reverting' : 'cherry-picking'} a commit.`, 'warn');
    if (s.bisect) o.say('You are currently bisecting.', 'warn');
    const br = s.head.branch;
    const up = br && s.upstream[br];
    if (up && s.remoteRefs[up] && s.branches[br]) {
      const L = s.branches[br]; const R = s.remoteRefs[up];
      const LA = this.ancestors(L); const RA = this.ancestors(R);
      const ahead = [...LA].filter((c) => !RA.has(c)).length;
      const behind = [...RA].filter((c) => !LA.has(c)).length;
      if (!ahead && !behind) o.say(`Your branch is up to date with '${up}'.`);
      else if (ahead && !behind) o.say(`Your branch is ahead of '${up}' by ${ahead} commit${ahead > 1 ? 's' : ''}.`, 'info');
      else if (!ahead && behind) o.say(`Your branch is behind '${up}' by ${behind} commit${behind > 1 ? 's' : ''}, and can be fast-forwarded.`, 'info');
      else o.say(`Your branch and '${up}' have diverged, and have ${ahead} and ${behind} different commits each.`, 'warn');
    }
    if (!this.headId()) o.say('\nNo commits yet');
    if (st.conflicted.length) {
      o.say('Unmerged paths:', 'err');
      for (const p of st.conflicted) o.say(`\tboth modified:   ${p}`, 'err');
    }
    if (st.staged.length) {
      o.say('Changes to be committed:');
      for (const x of st.staged) o.say(`\t${`${x.kind}:`.padEnd(12)}${x.path}`, 'add');
    }
    if (st.unstaged.length) {
      o.say('Changes not staged for commit:');
      for (const x of st.unstaged) o.say(`\t${`${x.kind}:`.padEnd(12)}${x.path}`, 'del');
    }
    if (st.untracked.length) {
      o.say('Untracked files:');
      for (const p of st.untracked) o.say(`\t${p}`, 'del');
    }
    if (!st.staged.length && !st.unstaged.length && !st.untracked.length && !st.conflicted.length) o.say('nothing to commit, working tree clean', 'dim');
  },

  add(args, o, effects) {
    const s = this.s;
    const { flags, pos, paths } = parseArgs(args);
    let specs = [...pos, ...paths];
    if (flags.A || flags.all) specs = ['.'];
    if (flags.u || flags.update) {
      for (const p of allPaths(s.index, s.work)) if (s.index[p] !== undefined) { if (s.work[p] === undefined) delete s.index[p]; else s.index[p] = s.work[p]; delete s.conflicts[p]; }
      effects.push('stage');
      return;
    }
    if (!specs.length) fail('Nothing specified, nothing added.\nhint: Maybe you wanted to say \'git add .\'?');
    const targets = new Set();
    for (const sp of specs) {
      const hit = pathsMatching(this, sp);
      if (!hit.length) fail(`fatal: pathspec '${sp}' did not match any files`);
      hit.forEach((h) => targets.add(h));
    }
    for (const p of targets) {
      if (s.work[p] === undefined) delete s.index[p]; else s.index[p] = s.work[p];
      if (s.conflicts[p]) {
        delete s.conflicts[p];
        if (hasMarkers(s.work[p])) o.say(`warning: ${p} still has conflict markers in it`, 'warn');
      }
    }
    effects.push('stage');
  },

  rm(args, o, effects) {
    const s = this.s;
    const { flags, pos, paths } = parseArgs(args);
    for (const p of [...pos, ...paths]) {
      if (s.index[p] === undefined) fail(`fatal: pathspec '${p}' did not match any files`);
      delete s.index[p];
      if (!flags.cached) delete s.work[p];
      o.say(`rm '${p}'`);
    }
    effects.push('stage');
  },

  mv(args, o, effects) {
    const s = this.s;
    const [a, b] = parseArgs(args).pos;
    if (!a || !b) fail('usage: git mv <source> <destination>');
    if (s.index[a] === undefined) fail(`fatal: not under version control, source=${a}, destination=${b}`);
    s.index[b] = s.index[a]; delete s.index[a];
    s.work[b] = s.work[a]; delete s.work[a];
    effects.push('stage');
  },

  commit(args, o, effects) {
    const s = this.s;
    const { flags } = parseArgs(args, ['m', 'message', 'F']);
    let msg = flags.m ?? flags.message;
    if (flags.a || flags.all) {
      for (const p of allPaths(s.index, s.work)) if (s.index[p] !== undefined) { if (s.work[p] === undefined) delete s.index[p]; else s.index[p] = s.work[p]; delete s.conflicts[p]; }
    }
    if (Object.keys(s.conflicts).length) fail(`error: Committing is not possible because you have unmerged files.\nhint: Fix them up in the work tree, and then use 'git add <file>'\n  unmerged: ${Object.keys(s.conflicts).join(', ')}`);
    if (s.op && s.op.kind !== 'merge') {
      if (s.op.pending) { GIT_CONT[s.op.kind].call(this, o, effects); return; }
      fail(`error: a ${s.op.kind} is in progress. Use "git ${s.op.kind} --continue" or "--abort".`);
    }
    const headId = this.headId();
    if (flags.amend) {
      if (!headId) fail('fatal: You have nothing to amend.');
      const old = s.commits[headId];
      if (msg === undefined) {
        if (!flags['no-edit']) o.say('(no -m given: keeping the old message, like --no-edit)', 'dim');
        msg = old.msg;
      }
      const id = this.makeCommit(msg, old.parents, s.index, old.author);
      this.moveHead(id, `commit (amend): ${firstLine(msg)}`);
      const st = this.status();
      o.say(`[${s.head.branch || 'detached HEAD'} ${id}] ${firstLine(msg)}`, 'ok');
      o.say(` Date: replaced ${headId} (the old commit is still in the reflog)`, 'dim');
      if (st.staged.length) o.say('', '');
      effects.push('commit', 'amend');
      return;
    }
    if (s.op?.kind === 'merge') {
      if (msg === undefined) msg = s.op.msg;
      const id = this.makeCommit(msg, [headId, s.op.theirs], s.index);
      this.moveHead(id, `commit (merge): ${firstLine(msg)}`);
      const marked = Object.entries(s.index).filter(([, c]) => hasMarkers(c)).map(([p]) => p);
      if (marked.length) o.say(`warning: committed ${marked.join(', ')} with conflict markers still inside`, 'warn');
      s.op = null;
      o.say(`[${s.head.branch || 'detached HEAD'} ${id}] ${firstLine(msg)}`, 'ok');
      effects.push('commit', 'merge-commit', 'resolved');
      return;
    }
    if (msg === undefined) fail('error: The Bureau terminal has no text editor.\nUse: git commit -m "your message"');
    if (!String(msg).trim()) fail('Aborting commit due to empty commit message.');
    const st = this.status();
    if (!st.staged.length && !flags['allow-empty']) {
      if (st.unstaged.length || st.untracked.length) fail(`no changes added to commit (use "git add" and/or "git commit -a")`);
      fail('nothing to commit, working tree clean');
    }
    const id = this.makeCommit(msg, headId ? [headId] : [], s.index);
    if (!s.head.branch && !s.head.detached) s.head = { branch: 'main' };
    this.moveHead(id, `commit${headId ? '' : ' (initial)'}: ${firstLine(msg)}`);
    o.say(`[${s.head.branch || 'detached HEAD'}${headId ? '' : ' (root-commit)'} ${id}] ${firstLine(msg)}`, 'ok');
    o.say(` ${st.staged.length} file${st.staged.length === 1 ? '' : 's'} changed`, 'dim');
    effects.push('commit');
  },

  log(args, o) {
    const s = this.s;
    const { flags, pos } = parseArgs(args, ['n', 'max-count', 'grep', 'author']);
    const oneline = flags.oneline || flags.pretty === 'oneline' || flags.format === 'oneline';
    let max = Number(flags.n || flags['max-count'] || 0) || Infinity;
    let set;
    const range = pos.find((p) => p.includes('..'));
    if (range) {
      const [a, b] = range.split('..');
      const A = this.ancestors(this.resolve(a || 'HEAD'));
      set = [...this.ancestors(this.resolve(b || 'HEAD'))].filter((c) => !A.has(c));
    } else if (flags.all) {
      set = new Set();
      for (const id of [...Object.values(s.branches), ...Object.values(s.tags), ...Object.values(s.remoteRefs), this.headId()]) for (const a of this.ancestors(id)) set.add(a);
      set = [...set];
    } else {
      const start = pos.length ? this.resolve(pos[0]) : this.headId();
      if (!start) fail(`fatal: your current branch '${s.head.branch}' does not have any commits yet`);
      set = [...this.ancestors(start)];
    }
    let list = set.map((id) => s.commits[id]).sort((a, b) => b.n - a.n);
    if (flags['first-parent']) {
      const chain = new Set();
      let id = pos.length ? this.resolve(pos[0]) : this.headId();
      while (id) { chain.add(id); id = this.parents(id)[0]; }
      list = list.filter((c) => chain.has(c.id));
    }
    if (flags.grep) list = list.filter((c) => c.msg.toLowerCase().includes(String(flags.grep).toLowerCase()));
    if (flags.author) list = list.filter((c) => c.author.toLowerCase().includes(String(flags.author).toLowerCase()));
    if (!list.length) { o.say('(no commits)', 'dim'); return; }
    for (const c of list) {
      if (max <= 0) break;
      max -= 1;
      const dec = this.decorations(c.id);
      const decStr = dec.length ? ` (${dec.join(', ')})` : '';
      if (oneline) {
        o.say(`${c.id}${decStr} ${firstLine(c.msg)}`, 'log');
        if (flags.stat || flags.p) printDiff(this.tree(c.parents[0]), c.tree, o, !!flags.stat);
      } else {
        o.say(`commit ${c.id}${decStr}`, 'warn');
        if (c.parents.length > 1) o.say(`Merge: ${c.parents.map((p) => p.slice(0, 7)).join(' ')}`);
        o.say(`Author: ${c.author}`, 'dim');
        o.say(`Date:   ${new Date(c.time).toUTCString().replace('GMT', '+0000')}`, 'dim');
        for (const l of c.msg.split('\n')) o.say(`    ${l}`);
        o.say('');
        if (flags.p || flags.patch || flags.stat) { printDiff(this.tree(c.parents[0]), c.tree, o, !!flags.stat); o.say(''); }
      }
    }
  },

  show(args, o) {
    const { pos, flags } = parseArgs(args);
    const rev = pos[0] || 'HEAD';
    if (rev.includes(':')) {
      const [r, p] = rev.split(':');
      const id = this.resolve(r || 'HEAD');
      const c = this.tree(id)[p];
      if (c === undefined) fail(`fatal: path '${p}' does not exist in '${r}'`);
      for (const l of c.split('\n')) o.say(l);
      return;
    }
    const id = this.resolve(rev);
    const c = this.s.commits[id];
    const dec = this.decorations(id);
    o.say(`commit ${id}${dec.length ? ` (${dec.join(', ')})` : ''}`, 'warn');
    o.say(`Author: ${c.author}`, 'dim');
    for (const l of c.msg.split('\n')) o.say(`    ${l}`);
    if (flags.stat || flags['name-only']) {
      printDiff(this.tree(c.parents[0]), c.tree, o, true);
      return;
    }
    o.say('');
    printDiff(this.tree(c.parents[0]), c.tree, o);
  },

  diff(args, o) {
    const s = this.s;
    const { flags, pos, paths } = parseArgs(args);
    let a; let b;
    const filter = paths.length ? paths : pos.filter((p) => !this.tryResolve(p.split('..')[0] || 'HEAD') && (s.work[p] !== undefined || s.index[p] !== undefined));
    const revs = pos.filter((p) => !filter.includes(p));
    if (revs.length === 1 && revs[0].includes('..')) {
      const [x, y] = revs[0].split('..');
      a = this.tree(this.resolve(x || 'HEAD')); b = this.tree(this.resolve(y || 'HEAD'));
    } else if (revs.length === 2) {
      a = this.tree(this.resolve(revs[0])); b = this.tree(this.resolve(revs[1]));
    } else if (revs.length === 1) {
      a = this.tree(this.resolve(revs[0])); b = flags.staged || flags.cached ? s.index : s.work;
    } else if (flags.staged || flags.cached) {
      a = this.headTree(); b = s.index;
    } else {
      a = s.index; b = {};
      for (const p of Object.keys(s.work)) if (s.index[p] !== undefined) b[p] = s.work[p];
      for (const p of Object.keys(s.index)) if (s.work[p] === undefined) delete b[p];
      if (Object.keys(s.conflicts).length) {
        for (const p of Object.keys(s.conflicts)) { o.say(`diff --cc ${p}`, 'info'); for (const l of String(s.work[p] || '').split('\n')) o.say(` ${l}`, /^(<<<<<<<|=======|>>>>>>>)/.test(l) ? 'err' : ''); }
      }
    }
    if (filter.length) {
      const keep = (t) => Object.fromEntries(Object.entries(t).filter(([p]) => filter.includes(p)));
      a = keep(a); b = keep(b);
    }
    if (!printDiff(a, b, o, flags.stat || flags['name-only'])) o.say('(no differences)', 'dim');
  },

  restore(args, o, effects) {
    const s = this.s;
    const { flags, pos, paths } = parseArgs(args, ['s', 'source']);
    const specs = [...pos, ...paths];
    if (!specs.length) fail('fatal: you must specify path(s) to restore');
    const source = flags.source || flags.s;
    const staged = flags.staged || flags.S;
    const worktree = flags.worktree || flags.W || !staged;
    const targets = new Set();
    for (const sp of specs) {
      const hit = pathsMatching(this, sp);
      if (!hit.length) fail(`error: pathspec '${sp}' did not match any file(s) known to git`);
      hit.forEach((h) => targets.add(h));
    }
    if (flags.ours || flags.theirs) {
      for (const p of targets) {
        const c = s.conflicts[p];
        if (!c) fail(`error: path '${p}' does not have ${flags.ours ? 'our' : 'their'} version`);
        const v = flags.ours ? c.ours : c.theirs;
        if (v === undefined) delete s.work[p]; else s.work[p] = v;
      }
      effects.push('write');
      return;
    }
    const srcTree = source ? this.tree(this.resolve(source)) : null;
    for (const p of targets) {
      if (staged) {
        const v = (srcTree || this.headTree())[p];
        if (v === undefined) delete s.index[p]; else s.index[p] = v;
      }
      if (worktree) {
        const v = srcTree ? srcTree[p] : s.index[p];
        if (v === undefined) { if (srcTree || s.index[p] === undefined) { if (this.headTree()[p] !== undefined || srcTree) delete s.work[p]; } } else s.work[p] = v;
        delete s.conflicts[p];
      }
    }
    effects.push(staged ? 'stage' : 'write');
  },

  branch(args, o, effects) {
    const s = this.s;
    const { flags, pos } = parseArgs(args, ['u', 'set-upstream-to']);
    const up = flags.u || flags['set-upstream-to'];
    if (up) {
      const br = pos[0] || s.head.branch;
      if (!s.remoteRefs[up]) fail(`error: the requested upstream branch '${up}' does not exist`);
      s.upstream[br] = up;
      o.say(`branch '${br}' set up to track '${up}'.`, 'ok');
      return;
    }
    if (flags.d || flags.D || flags.delete) {
      if (!pos.length) fail('fatal: branch name required');
      for (const b of pos) {
        if (!s.branches[b]) fail(`error: branch '${b}' not found.`);
        if (b === s.head.branch) fail(`error: Cannot delete branch '${b}' checked out at '/bureau/prime-timeline'`);
        const merged = this.isAncestor(s.branches[b], this.headId()) || Object.entries(s.upstream).some(([k, v]) => k === b && this.isAncestor(s.branches[b], s.remoteRefs[v]));
        if (!merged && !flags.D) fail(`error: The branch '${b}' is not fully merged.\nIf you are sure you want to delete it, run 'git branch -D ${b}'.`);
        o.say(`Deleted branch ${b} (was ${s.branches[b]}).`, 'ok');
        delete s.branches[b];
        delete s.upstream[b];
      }
      effects.push('branch');
      return;
    }
    if (flags.m || flags.M) {
      let [from, to] = pos;
      if (!to) { to = from; from = s.head.branch; }
      if (!from || !s.branches[from]) fail(`error: refname refs/heads/${from} not found`);
      if (s.branches[to] && !flags.M) fail(`fatal: a branch named '${to}' already exists`);
      s.branches[to] = s.branches[from];
      delete s.branches[from];
      if (s.upstream[from]) { s.upstream[to] = s.upstream[from]; delete s.upstream[from]; }
      if (s.head.branch === from) s.head = { branch: to };
      effects.push('branch');
      return;
    }
    if (!pos.length) {
      const names = Object.keys(s.branches).sort();
      if (!s.head.branch) o.say(`* (HEAD detached at ${s.head.detached})`, 'ok');
      for (const b of names) o.say(`${b === s.head.branch ? '* ' : '  '}${b}${flags.v || flags.vv ? ` ${s.branches[b]} ${firstLine(s.commits[s.branches[b]].msg)}` : ''}`, b === s.head.branch ? 'ok' : '');
      if (flags.a || flags.r) for (const r of Object.keys(s.remoteRefs).sort()) o.say(`  remotes/${r}`, 'del');
      return;
    }
    const [name, start] = pos;
    validName(name);
    if (s.branches[name] && !flags.f) fail(`fatal: a branch named '${name}' already exists`);
    if (flags.f && name === s.head.branch) fail(`fatal: cannot force update the branch '${name}' used by worktree at '/bureau/prime-timeline'`);
    const id = start ? this.resolve(start) : this.headId();
    if (!id) fail(`fatal: not a valid object name: '${s.head.branch || 'HEAD'}'`);
    s.branches[name] = id;
    if (start && s.remoteRefs[start]) { s.upstream[name] = start; o.say(`branch '${name}' set up to track '${start}'.`, 'ok'); }
    effects.push('branch');
  },

  switch(args, o, effects) {
    const s = this.s;
    const { flags, pos } = parseArgs(args, ['c', 'C', 'create']);
    const create = flags.c || flags.C || flags.create;
    if (create) {
      validName(create);
      if (s.branches[create] && !flags.C) fail(`fatal: a branch named '${create}' already exists`);
      const id = pos[0] ? this.resolve(pos[0]) : this.headId();
      this.switchTo(id, { branch: create }, `checkout: moving from ${s.head.branch || this.headId()} to ${create}`);
      s.branches[create] = id;
      if (pos[0] && s.remoteRefs[pos[0]]) s.upstream[create] = pos[0];
      o.say(`Switched to a new branch '${create}'`, 'ok');
      effects.push('branch', 'switch');
      return;
    }
    const target = pos[0];
    if (!target) fail('fatal: missing branch or commit argument');
    if (target === '-') { GIT.checkout.call(this, ['-'], o, effects); return; }
    if (flags.detach || flags.d) {
      const id = this.resolve(target);
      this.switchTo(id, { detached: id }, `checkout: moving from ${s.head.branch || this.headId()} to ${target}`);
      o.say(`HEAD is now at ${id} ${firstLine(s.commits[id].msg)}`, 'warn');
      effects.push('switch', 'detach');
      return;
    }
    if (!s.branches[target]) {
      if (s.remoteRefs[`origin/${target}`]) { GIT.switch.call(this, ['-c', target, `origin/${target}`], o, effects); return; }
      if (this.tryResolve(target)) fail(`fatal: a branch is expected, got commit '${target}'\nhint: If you want to detach HEAD at the commit, try again with the --detach option.`);
      fail(`fatal: invalid reference: ${target}`);
    }
    if (s.head.branch === target) { o.say(`Already on '${target}'`); return; }
    this.switchTo(s.branches[target], { branch: target }, `checkout: moving from ${s.head.branch || this.headId()} to ${target}`);
    o.say(`Switched to branch '${target}'`, 'ok');
    effects.push('switch');
  },

  checkout(args, o, effects) {
    const s = this.s;
    const { flags, pos, paths, afterDash } = parseArgs(args, ['b', 'B']);
    if (flags.ours || flags.theirs) { GIT.restore.call(this, [flags.ours ? '--ours' : '--theirs', ...pos, ...paths], o, effects); return; }
    if (flags.b || flags.B) { GIT.switch.call(this, [flags.B ? '-C' : '-c', flags.b || flags.B, ...pos], o, effects); return; }
    if (afterDash || (pos.length >= 1 && !this.tryResolve(pos[0]) && !s.branches[pos[0]] && pathsMatching(this, pos[0]).length)) {
      // file checkout: git checkout [rev] -- file
      const rev = afterDash ? pos[0] : null;
      const files = afterDash ? paths : pos;
      if (rev) GIT.restore.call(this, ['--source', rev, '--staged', '--worktree', ...files], o, effects);
      else GIT.restore.call(this, files, o, effects);
      return;
    }
    let target = pos[0];
    if (!target) fail('error: specify a branch or commit to check out');
    if (target === '-') {
      const prev = [...s.reflog].reverse().find((r) => /^checkout: moving from (\S+) to/.test(r.msg));
      const m = prev && /^checkout: moving from (\S+) to/.exec(prev.msg);
      if (!m) fail('error: no previous branch');
      target = m[1];
    }
    const from = s.head.branch || this.headId();
    if (s.branches[target]) {
      if (s.head.branch === target) { o.say(`Already on '${target}'`); return; }
      this.switchTo(s.branches[target], { branch: target }, `checkout: moving from ${from} to ${target}`);
      o.say(`Switched to branch '${target}'`, 'ok');
      effects.push('switch');
      return;
    }
    if (!this.tryResolve(target) && s.remoteRefs[`origin/${target}`]) { GIT.switch.call(this, ['-c', target, `origin/${target}`], o, effects); return; }
    const id = this.resolve(target);
    this.switchTo(id, { detached: id }, `checkout: moving from ${from} to ${target}`);
    o.say(`Note: switching to '${target}'.`, 'warn');
    o.say('You are in \'detached HEAD\' state. You can look around and make commits,', 'warn');
    o.say('but to keep them, create a branch: git switch -c <new-branch-name>', 'warn');
    o.say(`HEAD is now at ${id} ${firstLine(s.commits[id].msg)}`, 'warn');
    effects.push('switch', 'detach');
  },

  merge(args, o, effects) {
    const s = this.s;
    const { flags, pos } = parseArgs(args, ['m']);
    if (flags.abort) {
      if (s.op?.kind !== 'merge') fail('fatal: There is no merge to abort (MERGE_HEAD missing).');
      const untracked = this.untrackedFiles();
      s.index = { ...this.headTree() }; s.work = { ...this.headTree(), ...untracked }; s.conflicts = {}; s.op = null;
      o.say('Merge aborted. Back to the last commit.', 'ok');
      effects.push('abort');
      return;
    }
    if (flags.continue) {
      if (s.op?.kind !== 'merge') fail('fatal: There is no merge in progress (MERGE_HEAD missing).');
      GIT.commit.call(this, [], o, effects);
      return;
    }
    if (s.op) fail(`error: a ${s.op.kind} is already in progress. Finish it (--continue) or --abort it first.`);
    if (!pos.length) fail('fatal: No remote for the current branch. Name what to merge: git merge <branch>');
    const theirsName = pos[0];
    const theirs = this.resolve(theirsName);
    const ours = this.headId();
    if (!ours) fail('fatal: cannot merge into an empty branch');
    if (this.isAncestor(theirs, ours)) { o.say('Already up to date.'); return; }
    if (this.isAncestor(ours, theirs) && !flags['no-ff']) {
      if (flags.squash) {
        /* fall through to squash below */
      } else {
        this.switchTo(theirs, s.head.branch ? { branch: s.head.branch } : { detached: theirs }, `merge ${theirsName}: Fast-forward`);
        if (s.head.branch) s.branches[s.head.branch] = theirs; else s.head.detached = theirs;
        o.say(`Updating ${ours}..${theirs}`);
        o.say('Fast-forward', 'ok');
        effects.push('merge', 'ff');
        return;
      }
    }
    if (flags['ff-only']) fail('fatal: Not possible to fast-forward, aborting.');
    const st = this.status();
    if (st.staged.length || st.unstaged.length) fail('error: Your local changes would be overwritten by merge.\nPlease commit your changes or stash them before you merge.');
    const base = this.mergeBase(ours, theirs);
    const { tree, conflicts } = merge3(this.tree(base), this.tree(ours), this.tree(theirs), 'HEAD', theirsName);
    const msg = flags.m || `Merge ${s.branches[theirsName] ? 'branch' : 'commit'} '${theirsName}'${s.head.branch && s.head.branch !== 'main' ? ` into ${s.head.branch}` : ''}`;
    const untracked = this.untrackedFiles(tree);
    if (flags.squash) {
      if (Object.keys(conflicts).length) fail('error: squash merge hit conflicts; merge it normally instead');
      s.index = { ...tree }; s.work = { ...tree, ...untracked };
      o.say('Squash commit -- not updating HEAD. The changes are staged: run git commit.', 'ok');
      effects.push('stage');
      return;
    }
    if (Object.keys(conflicts).length) {
      s.op = { kind: 'merge', theirs, theirsName, msg, origHead: ours, origBranch: s.head.branch || null };
      s.conflicts = conflicts;
      const idx = { ...tree };
      for (const p of Object.keys(conflicts)) { if (conflicts[p].ours === undefined) delete idx[p]; else idx[p] = conflicts[p].ours; }
      s.index = idx;
      s.work = { ...tree, ...untracked };
      o.say(`Auto-merging ${Object.keys(conflicts).join(', ')}`);
      for (const p of Object.keys(conflicts)) o.say(`CONFLICT (content): Merge conflict in ${p}`, 'err');
      o.say('Automatic merge failed; fix conflicts and then commit the result.', 'err');
      effects.push('conflict');
      return;
    }
    const id = this.makeCommit(msg, [ours, theirs], tree);
    this.moveHead(id, `merge ${theirsName}: Merge made by the 'ort' strategy.`);
    s.index = { ...tree }; s.work = { ...tree, ...untracked };
    o.say("Merge made by the 'ort' strategy.", 'ok');
    printDiff(this.tree(ours), tree, o, true);
    effects.push('merge', 'merge-commit');
  },

  rebase(args, o, effects) {
    const s = this.s;
    const { flags, pos } = parseArgs(args, ['onto']);
    if (flags.abort) { if (s.op?.kind !== 'rebase') fail('fatal: No rebase in progress?'); this.abortOp(o); effects.push('abort'); return; }
    if (flags.continue) { this.continueOp('rebase', o, effects); return; }
    if (flags.skip) {
      if (s.op?.kind !== 'rebase') fail('fatal: No rebase in progress?');
      const untracked = this.untrackedFiles();
      s.conflicts = {}; s.index = { ...this.headTree() }; s.work = { ...this.headTree(), ...untracked };
      if (s.op.pending) { s.op.todo.shift(); s.op.done += 1; s.op.pending = null; }
      this.runSequence(o, effects);
      return;
    }
    if (s.op) fail(`error: a ${s.op.kind} is already in progress.`);
    if (!this.isClean({ untracked: false })) fail('error: cannot rebase: You have unstaged changes.\nerror: Please commit or stash them.');
    let [upstream, branch] = pos;
    if (!upstream) {
      upstream = s.head.branch && s.upstream[s.head.branch];
      if (!upstream) fail('fatal: There is no tracking information for the current branch.\nName the base: git rebase <branch>');
    }
    if (branch) GIT.checkout.call(this, [branch], o, effects);
    const upId = this.resolve(upstream);
    const ontoId = flags.onto ? this.resolve(flags.onto) : upId;
    const headId = this.headId();
    const upAnc = this.ancestors(upId);
    const list = [];
    let id = headId;
    while (id && !upAnc.has(id)) { list.push(id); id = this.parents(id)[0]; }
    list.reverse();
    const todo = list.filter((c) => this.parents(c).length <= 1).map((c) => ({ action: 'pick', id: c, msg: null }));
    if (flags.i || flags.interactive) {
      if (!todo.length) fail('error: nothing to rebase: there are no commits between that base and HEAD');
      s.op = { kind: 'rebase-plan', onto: ontoId, origHead: headId, origBranch: s.head.branch || null, todo };
      o.say(`Interactive rebase of ${todo.length} commit${todo.length > 1 ? 's' : ''} onto ${ontoId}. Edit the plan in the rebase editor, then press "Start rebase".`, 'info');
      effects.push('rebase-editor');
      return;
    }
    if (!flags.onto && this.isAncestor(headId, upId)) {
      // nothing of ours to replay: fast-forward
      this.switchTo(upId, s.head.branch ? { branch: s.head.branch } : { detached: upId }, `rebase: fast-forward to ${upstream}`);
      if (s.head.branch) s.branches[s.head.branch] = upId;
      o.say(`Successfully rebased and updated ${s.head.branch ? `refs/heads/${s.head.branch}` : 'HEAD'} (fast-forward).`, 'ok');
      effects.push('rebase');
      return;
    }
    if (!flags.onto && this.isAncestor(upId, headId)) { o.say('Current branch is up to date.'); return; }
    this.startSequence('rebase', todo, { onto: ontoId });
    const untracked = this.untrackedFiles();
    s.head = { detached: ontoId };
    s.index = { ...this.tree(ontoId) }; s.work = { ...this.tree(ontoId), ...untracked };
    this.log(ontoId, `rebase (start): checkout ${flags.onto || upstream}`);
    this.runSequence(o, effects);
  },

  'cherry-pick': function cherryPick(args, o, effects) {
    const s = this.s;
    const { flags, pos } = parseArgs(args, ['m']);
    if (flags.abort) { if (s.op?.kind !== 'cherry-pick') fail('error: no cherry-pick in progress'); this.abortOp(o); effects.push('abort'); return; }
    if (flags.continue) { this.continueOp('cherry-pick', o, effects); return; }
    if (flags.skip) { GIT.rebase.call(this, ['--skip'], o, effects); return; }
    if (s.op) fail(`error: a ${s.op.kind} is already in progress.`);
    if (!pos.length) fail('usage: git cherry-pick <commit>...');
    if (!this.isClean({ untracked: false })) fail('error: your local changes would be overwritten by cherry-pick.\nhint: commit your changes or stash them to proceed.');
    const ids = [];
    for (const p of pos) {
      if (p.includes('..')) {
        const [a, b] = p.split('..');
        const A = this.ancestors(this.resolve(a));
        const list = [...this.ancestors(this.resolve(b))].filter((c) => !A.has(c)).sort((x, y) => s.commits[x].n - s.commits[y].n);
        ids.push(...list);
      } else ids.push(this.resolve(p));
    }
    this.startSequence('cherry-pick', ids.map((id) => ({ action: 'pick', id, mainline: flags.m ? Number(flags.m) : null })));
    this.runSequence(o, effects);
  },

  revert(args, o, effects) {
    const s = this.s;
    const { flags, pos } = parseArgs(args, ['m']);
    if (flags.abort) { if (s.op?.kind !== 'revert') fail('error: no revert in progress'); this.abortOp(o); effects.push('abort'); return; }
    if (flags.continue) { this.continueOp('revert', o, effects); return; }
    if (s.op) fail(`error: a ${s.op.kind} is already in progress.`);
    if (!pos.length) fail('usage: git revert <commit>...');
    if (!this.isClean({ untracked: false })) fail('error: your local changes would be overwritten by revert.\nhint: commit your changes or stash them to proceed.');
    const ids = pos.map((p) => this.resolve(p));
    for (const id of ids) if (this.parents(id).length > 1 && !flags.m) fail(`error: commit ${id} is a merge but no -m option was given.`);
    this.startSequence('revert', ids.map((id) => ({ action: 'pick', id, mainline: flags.m ? Number(flags.m) : null })));
    this.runSequence(o, effects);
  },

  reset(args, o, effects) {
    const s = this.s;
    const { flags, pos, paths } = parseArgs(args);
    // path form: git reset [rev] -- files / git reset files
    const files = [...paths];
    const revs = [];
    for (const p of pos) {
      if (this.tryResolve(p) && !(s.index[p] !== undefined || s.work[p] !== undefined)) revs.push(p); else files.push(p);
    }
    if (files.length && !flags.hard && !flags.soft) {
      const src = this.tree(revs[0] ? this.resolve(revs[0]) : this.headId());
      for (const sp of files) {
        const hit = pathsMatching(this, sp);
        if (!hit.length) fail(`fatal: ambiguous argument '${sp}': unknown revision or path not in the working tree.`);
        for (const p of hit) { if (src[p] === undefined) delete s.index[p]; else s.index[p] = src[p]; }
      }
      o.say('Unstaged changes after reset:', 'dim');
      effects.push('stage');
      return;
    }
    const target = revs[0] ? this.resolve(revs[0]) : this.headId();
    if (!target) fail('fatal: Failed to resolve \'HEAD\' as a valid ref.');
    const mode = flags.hard ? 'hard' : flags.soft ? 'soft' : 'mixed';
    if (s.op && s.op.kind !== 'merge' && s.op.kind !== 'rebase-plan') fail(`error: a ${s.op.kind} is in progress. Use --abort instead.`);
    const untracked = this.untrackedFiles();
    const old = this.headId();
    if (s.head.branch) s.branches[s.head.branch] = target; else s.head.detached = target;
    this.log(target, `reset: moving to ${revs[0] || 'HEAD'}`);
    if (mode !== 'soft') s.index = { ...this.tree(target) };
    if (mode === 'hard') { s.work = { ...this.tree(target), ...untracked }; s.conflicts = {}; s.op = null; }
    if (mode === 'mixed' && s.op?.kind === 'merge') { s.conflicts = {}; s.op = null; }
    if (mode === 'hard') o.say(`HEAD is now at ${target} ${firstLine(s.commits[target].msg)}`, 'ok');
    else {
      const st = this.status();
      if (st.unstaged.length && mode === 'mixed') { o.say('Unstaged changes after reset:', 'dim'); for (const x of st.unstaged) o.say(`M\t${x.path}`, 'del'); }
      if (mode === 'soft' && st.staged.length) o.say(`HEAD moved to ${target}. ${st.staged.length} file${st.staged.length > 1 ? 's' : ''} still staged.`, 'ok');
    }
    if (old !== target) effects.push('reset', `reset-${mode}`);
  },

  reflog(args, o) {
    const r = this.s.reflog;
    if (!r.length) { o.say('(empty)', 'dim'); return; }
    for (let i = r.length - 1, k = 0; i >= 0 && k < 30; i -= 1, k += 1) o.say(`${r[i].id} HEAD@{${k}}: ${r[i].msg}`, k === 0 ? 'warn' : 'log');
  },

  tag(args, o, effects) {
    const s = this.s;
    const { flags, pos } = parseArgs(args, ['m']);
    if (flags.d || flags.delete) {
      for (const t of pos) { if (!s.tags[t]) fail(`error: tag '${t}' not found.`); o.say(`Deleted tag '${t}' (was ${s.tags[t]})`, 'ok'); delete s.tags[t]; }
      effects.push('tag');
      return;
    }
    if (!pos.length || flags.l) { for (const t of Object.keys(s.tags).sort()) o.say(t); if (!Object.keys(s.tags).length) o.say('(no tags)', 'dim'); return; }
    const [name, rev] = pos;
    validName(name);
    if (s.tags[name] && !flags.f) fail(`fatal: tag '${name}' already exists`);
    s.tags[name] = rev ? this.resolve(rev) : this.headId();
    if (!s.tags[name]) fail('fatal: Failed to resolve \'HEAD\' as a valid ref.');
    if (!s.tagNotes) s.tagNotes = {};
    if (flags.a || flags.m) s.tagNotes[name] = flags.m || '';
    effects.push('tag');
  },

  stash(args, o, effects) {
    const s = this.s;
    const sub = args[0] && !args[0].startsWith('-') ? args[0] : 'push';
    const rest = sub === args[0] ? args.slice(1) : args;
    const { flags, pos } = parseArgs(rest, ['m', 'message']);
    const pick = () => {
      const ref = pos[0] || 'stash@{0}';
      const m = /^(?:stash@\{)?(\d+)\}?$/.exec(ref);
      const k = m ? Number(m[1]) : 0;
      if (!s.stash[k]) fail(`error: stash@{${k}} is not a valid reference${s.stash.length ? '' : ' (the stash is empty)'}`);
      return k;
    };
    if (sub === 'push' || sub === 'save') {
      const head = this.headTree();
      const st = this.status();
      const includeUntracked = flags.u || flags['include-untracked'];
      if (!st.staged.length && !st.unstaged.length && !(includeUntracked && st.untracked.length)) { o.say('No local changes to save'); return; }
      const work = {};
      for (const p of allPaths(s.index, s.work, head)) {
        const tracked = s.index[p] !== undefined || head[p] !== undefined;
        if (tracked || includeUntracked) { if (s.work[p] !== undefined) work[p] = s.work[p]; }
      }
      const untrackedPaths = st.untracked;
      const msg = flags.m || flags.message || (sub === 'save' && pos.join(' '));
      const id = this.headId();
      const label = msg ? `On ${s.head.branch || '(no branch)'}: ${msg}` : `WIP on ${s.head.branch || '(no branch)'}: ${id} ${firstLine(s.commits[id].msg)}`;
      s.stash.unshift({ label, base: id, index: { ...s.index }, work, untracked: includeUntracked ? untrackedPaths : [] });
      const keep = {};
      if (!includeUntracked) for (const p of untrackedPaths) keep[p] = s.work[p];
      s.index = { ...head };
      s.work = { ...head, ...keep };
      o.say(`Saved working directory and index state ${label}`, 'ok');
      effects.push('stash');
      return;
    }
    if (sub === 'list') { s.stash.forEach((x, i) => o.say(`stash@{${i}}: ${x.label}`)); if (!s.stash.length) o.say('(the stash is empty)', 'dim'); return; }
    if (sub === 'show') {
      const k = pick(); const x = s.stash[k];
      printDiff(this.tree(x.base), x.work, o, !flags.p);
      return;
    }
    if (sub === 'drop') { const k = pick(); o.say(`Dropped stash@{${k}}`, 'ok'); s.stash.splice(k, 1); effects.push('stash'); return; }
    if (sub === 'clear') { s.stash = []; effects.push('stash'); return; }
    if (sub === 'pop' || sub === 'apply') {
      const k = pick();
      const x = s.stash[k];
      const baseTree = this.tree(x.base);
      const curWork = s.work;
      const blocked = [];
      const newWork = { ...curWork };
      const conflicts = {};
      for (const p of allPaths(baseTree, x.work)) {
        if (baseTree[p] === x.work[p] && !x.untracked.includes(p)) continue;
        const ours = curWork[p];
        if (x.untracked.includes(p) && ours !== undefined && ours !== x.work[p]) { blocked.push(p); continue; }
        if (ours === baseTree[p] || ours === x.work[p]) { if (x.work[p] === undefined) delete newWork[p]; else newWork[p] = x.work[p]; continue; }
        if (s.work[p] !== s.index[p]) { blocked.push(p); continue; }
        const r = merge3({ [p]: baseTree[p] }, { [p]: ours }, { [p]: x.work[p] }, 'Updated upstream', 'Stashed changes');
        if (r.conflicts[p]) conflicts[p] = r.conflicts[p];
        if (r.tree[p] === undefined) delete newWork[p]; else newWork[p] = r.tree[p];
      }
      if (blocked.length) fail(`error: Your local changes to the following files would be overwritten by merge:\n\t${blocked.join('\n\t')}\nThe stash entry is kept in case you need it again.`);
      s.work = newWork;
      // staged new files come back staged
      for (const p of Object.keys(x.index)) if (baseTree[p] === undefined && x.index[p] !== undefined && s.index[p] === undefined) s.index[p] = x.index[p];
      if (Object.keys(conflicts).length) {
        s.conflicts = { ...s.conflicts, ...conflicts };
        for (const p of Object.keys(conflicts)) o.say(`CONFLICT (content): Merge conflict in ${p}`, 'err');
        o.say('The stash entry is kept in case you need it again.', 'warn');
        effects.push('conflict');
        return;
      }
      if (sub === 'pop') { s.stash.splice(k, 1); o.say(`Dropped stash@{${k}}`, 'dim'); }
      GIT.status.call(this, [], o);
      effects.push('stash', 'unstash');
      return;
    }
    fail(`error: unknown stash subcommand: ${sub}`);
  },

  bisect(args, o, effects) {
    const s = this.s;
    const sub = args[0];
    const rest = args.slice(1);
    if (sub === 'start') {
      if (s.bisect) fail('error: already bisecting. Use git bisect reset to stop.');
      if (s.op) fail(`error: finish the ${s.op.kind} first`);
      s.bisect = { good: [], bad: null, origBranch: s.head.branch, origHead: this.headId(), found: null, steps: 0 };
      if (rest[0]) s.bisect.bad = this.resolve(rest[0]);
      for (const g of rest.slice(1)) s.bisect.good.push(this.resolve(g));
      o.say('status: waiting for both good and bad commits', 'dim');
      effects.push('bisect');
      if (s.bisect.bad && s.bisect.good.length) this.bisectStep(o, effects);
      return;
    }
    if (!s.bisect) fail('You need to start by "git bisect start"');
    if (sub === 'bad' || sub === 'new') {
      s.bisect.bad = this.resolve(rest[0] || 'HEAD');
      s.bisect.steps += 1;
      this.bisectStep(o, effects);
      effects.push('bisect');
      return;
    }
    if (sub === 'good' || sub === 'old') {
      for (const g of rest.length ? rest : ['HEAD']) s.bisect.good.push(this.resolve(g));
      s.bisect.steps += 1;
      this.bisectStep(o, effects);
      effects.push('bisect');
      return;
    }
    if (sub === 'reset') {
      const b = s.bisect;
      s.bisect = null;
      if (b.origBranch) this.switchTo(s.branches[b.origBranch], { branch: b.origBranch }, 'checkout: bisect reset', { force: true });
      else this.switchTo(b.origHead, { detached: b.origHead }, 'checkout: bisect reset', { force: true });
      o.say(`Previous HEAD position restored. Back on ${b.origBranch || b.origHead}.`, 'ok');
      effects.push('bisect');
      return;
    }
    if (sub === 'log') { o.say(`bad: ${s.bisect.bad || '-'}`); o.say(`good: ${s.bisect.good.join(' ') || '-'}`); return; }
    fail(`error: unknown bisect subcommand '${sub}'. Use start, good, bad or reset.`);
  },

  remote(args, o) {
    const s = this.s;
    if (!s.remote) { if (args[0] === 'add') fail('This mission has no network. The remote is set up for you in later chapters.'); return; }
    if (args[0] === '-v' || args[0] === '--verbose') { o.say(`${s.remote.name}\t${s.remote.url} (fetch)`); o.say(`${s.remote.name}\t${s.remote.url} (push)`); return; }
    if (args[0] === 'show') { o.say(`* remote ${s.remote.name}`); o.say(`  Fetch URL: ${s.remote.url}`); for (const b of Object.keys(s.remote.branches)) o.say(`    ${b}`); return; }
    o.say(s.remote.name);
  },

  fetch(args, o, effects) {
    const s = this.s;
    if (!s.remote) fail("fatal: 'origin' does not appear to be a git repository");
    let any = false;
    for (const [b, id] of Object.entries(s.remote.branches)) {
      const key = `${s.remote.name}/${b}`;
      const old = s.remoteRefs[key];
      if (old === id) continue;
      any = true;
      if (!old) o.say(` * [new branch]      ${b} -> ${key}`, 'ok');
      else o.say(`   ${old.slice(0, 7)}..${id.slice(0, 7)}  ${b} -> ${key}`, 'ok');
      s.remoteRefs[key] = id;
    }
    for (const key of Object.keys(s.remoteRefs)) {
      const b = key.slice(s.remote.name.length + 1);
      if (!s.remote.branches[b] && args.includes('--prune')) { delete s.remoteRefs[key]; o.say(` - [deleted]  ${key}`, 'dim'); }
    }
    for (const [t, id] of Object.entries(s.remote.tags || {})) if (!s.tags[t]) { s.tags[t] = id; o.say(` * [new tag]         ${t} -> ${t}`, 'ok'); any = true; }
    if (any) o.say(`From ${s.remote.url}`, 'dim');
    effects.push('fetch');
  },

  pull(args, o, effects) {
    const s = this.s;
    const { flags, pos } = parseArgs(args);
    if (!s.remote) fail('fatal: No remote repository specified.');
    const br = s.head.branch;
    if (!br) fail('You are not currently on a branch.');
    GIT.fetch.call(this, [], o, effects);
    const up = pos[1] ? `${s.remote.name}/${pos[1]}` : s.upstream[br];
    if (!up || !s.remoteRefs[up]) fail(`There is no tracking information for the current branch.\n  git branch --set-upstream-to=origin/<branch> ${br}`);
    if (flags.rebase || flags.r) { GIT.rebase.call(this, [up], o, effects); effects.push('pull'); return; }
    const L = this.headId(); const R = s.remoteRefs[up];
    if (!flags['ff-only'] && !flags.ff && L && R && !this.isAncestor(L, R) && !this.isAncestor(R, L) && !flags['no-rebase'] && !flags['no-ff'] && !flags.merge) {
      o.say('hint: You have divergent branches. This terminal merges by default (git pull --no-rebase).', 'dim');
      o.say('hint: Use "git pull --rebase" to replay your commits on top instead.', 'dim');
    }
    GIT.merge.call(this, [up, ...(flags['ff-only'] ? ['--ff-only'] : [])], o, effects);
    effects.push('pull');
  },

  push(args, o, effects) {
    const s = this.s;
    if (!s.remote) fail("fatal: No configured push destination.");
    const { flags, pos } = parseArgs(args);
    const remoteName = pos[0] || s.remote.name;
    if (remoteName !== s.remote.name) fail(`fatal: '${remoteName}' does not appear to be a git repository`);
    if (flags.tags) {
      for (const [t, id] of Object.entries(s.tags)) if (!s.remote.tags[t]) { s.remote.tags[t] = id; o.say(` * [new tag]         ${t} -> ${t}`, 'ok'); }
      effects.push('push');
      return;
    }
    if (flags.delete || flags.d) {
      const b = pos[1];
      if (!s.remote.branches[b]) fail(`error: unable to delete '${b}': remote ref does not exist`);
      delete s.remote.branches[b]; delete s.remoteRefs[`${remoteName}/${b}`];
      o.say(` - [deleted]         ${b}`, 'ok');
      effects.push('push');
      return;
    }
    let names = pos.slice(1);
    if (!names.length) {
      if (!s.head.branch) fail('fatal: You are not currently on a branch.');
      const up = s.upstream[s.head.branch];
      if (!up && !(flags.u || flags['set-upstream'])) fail(`fatal: The current branch ${s.head.branch} has no upstream branch.\nTo push the current branch and set the remote as upstream, use\n\n    git push -u origin ${s.head.branch}`);
      names = [s.head.branch];
    }
    o.say(`To ${s.remote.url}`, 'dim');
    for (const spec of names) {
      if (s.tags[spec] && !s.branches[spec]) { s.remote.tags[spec] = s.tags[spec]; o.say(` * [new tag]         ${spec} -> ${spec}`, 'ok'); continue; }
      const [src, dstRaw] = spec.split(':');
      const dst = dstRaw || src;
      const L = this.resolve(src);
      const R = s.remote.branches[dst];
      const key = `${remoteName}/${dst}`;
      if (R === L) { o.say('Everything up-to-date'); continue; }
      const force = flags.force || flags.f || spec.startsWith('+');
      const lease = flags['force-with-lease'];
      if (R && !this.isAncestor(R, L)) {
        if (lease) {
          if (s.remoteRefs[key] !== R) {
            fail(` ! [rejected]        ${src} -> ${dst} (stale info)\nerror: failed to push some refs\nhint: Someone pushed to ${dst} since your last fetch. --force-with-lease refused to overwrite their work.`);
          }
        } else if (!force) {
          const known = s.remoteRefs[key] === R;
          fail(` ! [rejected]        ${src} -> ${dst} (${known ? 'non-fast-forward' : 'fetch first'})\nerror: failed to push some refs to '${s.remote.url}'\nhint: Updates were rejected because the remote contains work that you do not\nhint: have locally. Integrate the remote changes (e.g. 'git pull ...')\nhint: before pushing again.`);
        }
        o.say(` + ${R.slice(0, 7)}...${L.slice(0, 7)} ${src} -> ${dst} (forced update)`, 'warn');
        effects.push('force-push');
      } else if (!R) o.say(` * [new branch]      ${src} -> ${dst}`, 'ok');
      else o.say(`   ${R.slice(0, 7)}..${L.slice(0, 7)}  ${src} -> ${dst}`, 'ok');
      s.remote.branches[dst] = L;
      s.remoteRefs[key] = L;
      if ((flags.u || flags['set-upstream']) && s.branches[src]) { s.upstream[src] = key; o.say(`branch '${src}' set up to track '${key}'.`, 'dim'); }
    }
    effects.push('push');
  },

  'rev-parse': function revParse(args, o) {
    const { flags, pos } = parseArgs(args);
    if (flags['abbrev-ref']) { o.say(this.s.head.branch || 'HEAD'); return; }
    for (const p of pos) o.say(this.resolve(p));
  },

  clean(args, o, effects) {
    const { flags } = parseArgs(args);
    const un = this.status().untracked;
    if (!flags.f && !flags.n) fail('fatal: clean.requireForce defaults to true; refusing to clean. Use -n to preview or -f to delete.');
    for (const p of un) { o.say(`${flags.n ? 'Would remove' : 'Removing'} ${p}`, flags.n ? 'dim' : 'del'); if (!flags.n) delete this.s.work[p]; }
    if (!un.length) o.say('(nothing to clean)', 'dim');
    if (!flags.n) effects.push('write');
  },

  blame(args, o) {
    const { pos } = parseArgs(args);
    const p = pos[0];
    if (!p) fail('usage: git blame <file>');
    let id = this.headId();
    const lines = (this.tree(id)[p] || '').split('\n');
    if (this.tree(id)[p] === undefined) fail(`fatal: no such path '${p}' in HEAD`);
    // For each line, walk first-parent history back to where it first appeared.
    for (const line of lines) {
      let who = id;
      let c = id;
      while (c) {
        const par = this.parents(c)[0];
        const prev = par ? (this.tree(par)[p] || '').split('\n') : [];
        if (!prev.includes(line)) { who = c; break; }
        c = par; who = c || who;
      }
      const cm = this.s.commits[who];
      o.say(`${who} (${cm.author.padEnd(10)}) ${line}`, 'log');
    }
  },

  shortlog(args, o) {
    const by = {};
    for (const c of [...this.ancestors(this.headId())].map((i) => this.s.commits[i])) (by[c.author] ||= []).push(firstLine(c.msg));
    for (const [a, list] of Object.entries(by)) { o.say(`${a} (${list.length}):`, 'info'); for (const m of list) o.say(`      ${m}`); }
  },
};

const GIT_CONT = {
  'cherry-pick': function c(o, effects) { this.continueOp('cherry-pick', o, effects); },
  revert(o, effects) { this.continueOp('revert', o, effects); },
  rebase(o, effects) { this.continueOp('rebase', o, effects); },
};

function validName(name) {
  if (!name || /[\s~^:?*[\\]|\.\.|^-|\/$|\.lock$|^@$/.test(name)) fail(`fatal: '${name}' is not a valid branch name`);
}

function printDiff(a, b, o, statOnly = false) {
  let any = false;
  for (const p of allPaths(a, b)) {
    if (a[p] === b[p]) continue;
    any = true;
    if (statOnly) {
      const d = diffLines(a[p], b[p]);
      const plus = d.filter((x) => x.op === '+').length; const minus = d.filter((x) => x.op === '-').length;
      o.say(` ${p.padEnd(18)} | ${plus + minus} ${'+'.repeat(plus)}${'-'.repeat(minus)}`, 'dim');
      continue;
    }
    o.say(`diff --git a/${p} b/${p}`, 'info');
    if (a[p] === undefined) o.say('new file', 'dim');
    if (b[p] === undefined) o.say('deleted file', 'dim');
    o.say(`--- ${a[p] === undefined ? '/dev/null' : `a/${p}`}`, 'dim');
    o.say(`+++ ${b[p] === undefined ? '/dev/null' : `b/${p}`}`, 'dim');
    for (const d of diffLines(a[p], b[p])) o.say(`${d.op}${d.text}`, d.op === '+' ? 'add' : d.op === '-' ? 'del' : '');
  }
  return any;
}

// Interactive rebase: the UI edits the plan, then calls this.
export function applyRebasePlan(repo, todo) {
  const s = repo.s;
  const plan = s.op;
  if (!plan || plan.kind !== 'rebase-plan') throw new GitError('error: no interactive rebase waiting for a plan');
  const o = out();
  const effects = [];
  const before = repo.snapshot();
  try {
    const items = todo.map((t) => ({ action: t.action, id: t.id, msg: t.msg || null }));
    const firstKept = items.findIndex((t) => t.action !== 'drop');
    if (firstKept !== -1 && (items[firstKept].action === 'squash' || items[firstKept].action === 'fixup')) throw new GitError(`error: cannot '${items[firstKept].action}' without a previous commit`);
    s.op = null;
    repo.startSequence('rebase', items, { onto: plan.onto, origHead: plan.origHead, origBranch: plan.origBranch });
    const untracked = repo.untrackedFiles();
    s.head = { detached: plan.onto };
    s.index = { ...repo.tree(plan.onto) }; s.work = { ...repo.tree(plan.onto), ...untracked };
    repo.log(plan.onto, 'rebase -i (start)');
    repo.runSequence(o, effects);
    s.used.rebase = (s.used.rebase || 0) + 1;
    s.used['rebase-i'] = (s.used['rebase-i'] || 0) + 1;
    return { lines: o.lines, ok: true, effects };
  } catch (e) {
    repo.s = before;
    o.say(e.message, 'err');
    return { lines: o.lines, ok: false, effects: [] };
  }
}

export function cancelRebasePlan(repo) {
  if (repo.s.op?.kind === 'rebase-plan') repo.s.op = null;
}

export { firstLine, hasMarkers, allPaths };

// Does a command change anything? Looking around (status, log, diff, ...) is
// free: only commands that change the repository count toward par.
export function countsTowardPar(cmd) {
  const c = cmd.trim().replace(/\s+/g, ' ');
  if (!/^git /.test(c)) return false;
  if (/^git (status|st|log|show|diff|reflog|help|version|--version|rev-parse|blame|shortlog|remote|config)\b/.test(c)) return false;
  if (/^git (branch|br)( -(v|vv|a|r|av|-all|-list))*$/.test(c)) return false;
  if (/^git stash (list|show)\b/.test(c)) return false;
  if (/^git tag( -l)?$/.test(c)) return false;
  if (/^git bisect log$/.test(c)) return false;
  return true;
}
