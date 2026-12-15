// Lays a repository's commit graph out as timelines: time runs left to right
// (x = longest path from the root), each branch gets its own lane (y).
// Commits that no ref can reach any more, but the reflog still remembers, come
// back as faded "ghost" timelines so learners can see what reset/amend/rebase left behind.
import { firstLine } from './git.js';

export const LANE_COLORS = ['#1D5FC9', '#DB3026', '#E8A400', '#178A4C', '#7A3F9E', '#EE6A1B', '#0E8C8C', '#C21A6B'];
export const GHOST = '#A8A091';

function refList(repo) {
  const s = repo.s;
  const refs = [];
  const names = Object.keys(s.branches).sort((a, b) => {
    const rank = (n) => (n === 'main' || n === 'master' ? 0 : 1);
    return rank(a) - rank(b) || a.localeCompare(b);
  });
  for (const b of names) refs.push({ name: b, id: s.branches[b], kind: 'branch' });
  if (!s.head.branch && s.head.detached) refs.push({ name: 'HEAD', id: s.head.detached, kind: 'head' });
  for (const r of Object.keys(s.remoteRefs).sort()) refs.push({ name: r, id: s.remoteRefs[r], kind: 'remote' });
  for (const t of Object.keys(s.tags).sort()) refs.push({ name: t, id: s.tags[t], kind: 'tag' });
  if (s.op?.origHead) refs.push({ name: 'ORIG_HEAD', id: s.op.origHead, kind: 'hidden' });
  if (s.op?.kind === 'merge') refs.push({ name: 'MERGE_HEAD', id: s.op.theirs, kind: 'hidden' });
  return refs;
}

export function layoutGraph(repo, { refs: given, ghosts = true, maxGhost = 14 } = {}) {
  const s = repo.s;
  const refs = (given || refList(repo)).filter((r) => r.id && s.commits[r.id]);
  const live = new Set();
  for (const r of refs) for (const a of repo.ancestors(r.id)) live.add(a);
  const ghostSet = new Set();
  if (ghosts && !given) {
    const recent = s.reflog.slice(-maxGhost).map((r) => r.id);
    for (const g of [...s.stash.map((x) => x.base), ...recent]) {
      if (!g || !s.commits[g]) continue;
      for (const a of repo.ancestors(g)) if (!live.has(a)) ghostSet.add(a);
    }
  }
  const all = [...live, ...ghostSet];
  const depth = {};
  const byN = [...all].sort((a, b) => s.commits[a].n - s.commits[b].n);
  for (const id of byN) {
    const ps = s.commits[id].parents.filter((p) => depth[p] !== undefined);
    depth[id] = ps.length ? Math.max(...ps.map((p) => depth[p])) + 1 : 0;
  }

  // Lanes: walk each ref's first-parent chain and claim the commits nobody owns yet.
  const lane = {};
  const lanes = [];
  const claim = (tip, ghost) => {
    const mine = [];
    let id = tip;
    while (id && lane[id] === undefined && (ghost ? ghostSet.has(id) : live.has(id))) { mine.push(id); id = s.commits[id].parents[0]; }
    if (!mine.length) return;
    const xs = mine.map((c) => depth[c]);
    const lo = Math.min(...xs) - 1; const hi = Math.max(...xs) + 1;
    let row = lanes.findIndex((occ, i) => i > 0 && occ.every(([a, b]) => hi < a || lo > b));
    if (row === -1) { row = lanes.length; lanes.push([]); }
    lanes[row].push([lo, hi]);
    for (const c of mine) lane[c] = { row, ghost };
  };
  for (const r of refs) claim(r.id, false);
  // any live commit still unclaimed (e.g. second parents of merges whose branch was deleted)
  for (const id of [...live].sort((a, b) => s.commits[b].n - s.commits[a].n)) if (lane[id] === undefined) claim(id, false);
  for (const id of [...ghostSet].sort((a, b) => s.commits[b].n - s.commits[a].n)) if (lane[id] === undefined) claim(id, true);

  const rowColor = {};
  const nodes = all.map((id) => {
    const c = s.commits[id];
    const L = lane[id];
    if (rowColor[L.row] === undefined) rowColor[L.row] = L.row;
    return { id, x: depth[id], y: L.row, msg: firstLine(c.msg), full: c.msg, author: c.author, ghost: !!L.ghost, color: L.ghost ? GHOST : LANE_COLORS[L.row % LANE_COLORS.length], parents: c.parents, n: c.n };
  });
  const pos = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const edges = [];
  for (const n of nodes) {
    n.parents.forEach((p, i) => {
      if (!pos[p]) return;
      edges.push({ id: `${p}-${n.id}`, from: pos[p], to: n, ghost: n.ghost, color: i === 0 ? n.color : pos[p].ghost ? GHOST : n.color, merge: i > 0 });
    });
  }
  const labels = {};
  for (const r of refs) if (r.kind !== 'hidden') (labels[r.id] ||= []).push(r);
  const width = nodes.length ? Math.max(...nodes.map((n) => n.x)) + 1 : 0;
  const height = lanes.length;
  return { nodes, edges, labels, width, height, head: s.head };
}

// Layout of the remote's own branches (for the "origin" panel).
export function layoutRemote(repo) {
  const s = repo.s;
  if (!s.remote) return null;
  const refs = Object.keys(s.remote.branches).sort((a, b) => (a === 'main' ? -1 : b === 'main' ? 1 : a.localeCompare(b))).map((b) => ({ name: b, id: s.remote.branches[b], kind: 'branch' }));
  for (const [t, id] of Object.entries(s.remote.tags || {})) refs.push({ name: t, id, kind: 'tag' });
  return layoutGraph(repo, { refs, ghosts: false });
}
