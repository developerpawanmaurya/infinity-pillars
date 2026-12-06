// Pure reference algorithms. The game never stores an answer it could get
// wrong: every "correct move" is computed from the room's own data here, and
// tools/test-dsa-rooms.mjs replays them.

// ── Graphs: { nodes: { A: [x, y] }, edges: [['A', 'B', w?]], directed? } ──
export const edgeId = (e) => `${e[0]}-${e[1]}`;

export function adjacency(g) {
  const adj = Object.fromEntries(Object.keys(g.nodes).map((n) => [n, []]));
  for (const [a, b, w = 1] of g.edges) {
    adj[a].push([b, w]);
    if (!g.directed) adj[b].push([a, w]);
  }
  for (const n of Object.keys(adj)) adj[n].sort((x, y) => (x[0] < y[0] ? -1 : 1));
  return adj;
}

export function bfsOrder(g, start) {
  const adj = adjacency(g);
  const seen = new Set([start]);
  const q = [start];
  const out = [];
  while (q.length) {
    const n = q.shift();
    out.push(n);
    for (const [m] of adj[n]) if (!seen.has(m)) { seen.add(m); q.push(m); }
  }
  return out;
}

// The queue as it stands after `visited` nodes have been taken out of it.
export function bfsQueue(g, start, visitedCount) {
  const adj = adjacency(g);
  const seen = new Set([start]);
  const q = [start];
  for (let i = 0; i < visitedCount && q.length; i += 1) {
    const n = q.shift();
    for (const [m] of adj[n]) if (!seen.has(m)) { seen.add(m); q.push(m); }
  }
  return q;
}

export function dfsOrder(g, start) {
  const adj = adjacency(g);
  const seen = new Set();
  const out = [];
  const go = (n) => {
    seen.add(n);
    out.push(n);
    for (const [m] of adj[n]) if (!seen.has(m)) go(m);
  };
  go(start);
  return out;
}

export function bfsDist(g, s, t) {
  const adj = adjacency(g);
  const dist = { [s]: 0 };
  const q = [s];
  while (q.length) {
    const n = q.shift();
    for (const [m] of adj[n]) if (dist[m] === undefined) { dist[m] = dist[n] + 1; q.push(m); }
  }
  return dist[t];
}

// Tentative distances after the nodes in `done` were finalized, in order.
export function dijkstraDist(g, s, done) {
  const adj = adjacency(g);
  const dist = Object.fromEntries(Object.keys(g.nodes).map((n) => [n, Infinity]));
  dist[s] = 0;
  for (const n of done) for (const [m, w] of adj[n]) if (dist[n] + w < dist[m]) dist[m] = dist[n] + w;
  return dist;
}

export function dijkstraNext(g, s, done) {
  const dist = dijkstraDist(g, s, done);
  const left = Object.keys(g.nodes).filter((n) => !done.includes(n) && dist[n] < Infinity);
  if (!left.length) return [];
  const best = Math.min(...left.map((n) => dist[n]));
  return left.filter((n) => dist[n] === best);
}

export function dijkstraAll(g, s) {
  const done = [];
  for (;;) {
    const nx = dijkstraNext(g, s, done);
    if (!nx.length) break;
    done.push(nx[0]);
  }
  return dijkstraDist(g, s, done);
}

export function topoNext(g, done) {
  const indeg = Object.fromEntries(Object.keys(g.nodes).map((n) => [n, 0]));
  for (const [a, b] of g.edges) if (!done.includes(a)) indeg[b] += 1;
  return Object.keys(g.nodes).filter((n) => !done.includes(n) && indeg[n] === 0).sort();
}

function findRoot(parent, x) {
  while (parent[x] !== x) x = parent[x];
  return x;
}
function components(g, chosen) {
  const parent = Object.fromEntries(Object.keys(g.nodes).map((n) => [n, n]));
  for (const e of g.edges) {
    if (!chosen.includes(edgeId(e))) continue;
    parent[findRoot(parent, e[0])] = findRoot(parent, e[1]);
  }
  return parent;
}
export const wouldCycle = (g, chosen, e) => {
  const p = components(g, chosen);
  return findRoot(p, e[0]) === findRoot(p, e[1]);
};

// Kruskal: the cheapest edges that join two different islands.
export function kruskalNext(g, chosen) {
  if (chosen.length >= Object.keys(g.nodes).length - 1) return [];
  const p = components(g, chosen);
  const ok = g.edges.filter((e) => !chosen.includes(edgeId(e)) && findRoot(p, e[0]) !== findRoot(p, e[1]));
  if (!ok.length) return [];
  const best = Math.min(...ok.map((e) => e[2]));
  return ok.filter((e) => e[2] === best).map(edgeId);
}

export function mstWeight(g) {
  const chosen = [];
  for (;;) {
    const nx = kruskalNext(g, chosen);
    if (!nx.length) break;
    chosen.push(nx[0]);
  }
  return g.edges.filter((e) => chosen.includes(edgeId(e))).reduce((s, e) => s + e[2], 0);
}

// ── Binary trees as { path: label } with paths '', 'L', 'LR', ... ──
export function bstFromInserts(values) {
  const t = {};
  for (const v of values) t[bstInsertPath(t, v)] = v;
  return t;
}

export function bstInsertPath(t, v) {
  let p = '';
  while (t[p] !== undefined) p += v < t[p] ? 'L' : 'R';
  return p;
}

export function treeOrder(t, kind) {
  const out = [];
  const go = (p) => {
    if (t[p] === undefined) return;
    if (kind === 'preorder') out.push(p);
    go(`${p}L`);
    if (kind === 'inorder') out.push(p);
    go(`${p}R`);
    if (kind === 'postorder') out.push(p);
  };
  if (kind === 'levelorder') {
    const q = [''];
    while (q.length) {
      const p = q.shift();
      if (t[p] === undefined) continue;
      out.push(p);
      q.push(`${p}L`, `${p}R`);
    }
    return out;
  }
  go('');
  return out;
}

export function bstSearchPath(t, target) {
  const out = [];
  let p = '';
  while (t[p] !== undefined) {
    out.push(p);
    if (t[p] === target) break;
    p += target < t[p] ? 'L' : 'R';
  }
  return out;
}

// Layout: x in [0,1] from the path, y = depth.
export function treeLayout(paths) {
  const pos = {};
  let depth = 0;
  for (const p of paths) {
    let lo = 0;
    let hi = 1;
    for (const c of p) {
      const mid = (lo + hi) / 2;
      if (c === 'L') hi = mid; else lo = mid;
    }
    pos[p] = [(lo + hi) / 2, p.length];
    depth = Math.max(depth, p.length);
  }
  return { pos, depth };
}

// ── Heaps (min-heap, array form) ──
export const parentOf = (i) => Math.floor((i - 1) / 2);
export function heapPath(i) {
  // index -> tree path, so heaps can reuse the tree drawing
  return (i + 1).toString(2).slice(1).replace(/0/g, 'L').replace(/1/g, 'R');
}

// ── Linked lists: { nodes: { id: { label, next } }, head } ──
export function chainOrder(list) {
  const out = [];
  let n = list.head;
  while (n && !out.includes(n)) { out.push(n); n = list.nodes[n].next; }
  return out;
}

// ── Dynamic programming tables ──
// Returns { rows, cols, value(r,c), deps(r,c), pre(r,c) } for a grid stage.
export function dpModel(s) {
  if (s.rule === 'stairs') {
    const n = s.n;
    const v = [];
    for (let i = 1; i <= n; i += 1) v.push(i <= 2 ? i : v[i - 2] + v[i - 3]);
    return { rows: 1, cols: n, value: (r, c) => v[c], deps: (r, c) => (c >= 2 ? [[0, c - 1], [0, c - 2]] : []), pre: (r, c) => c < 2, colLabels: v.map((_, i) => `n=${i + 1}`), rowLabels: ['ways'] };
  }
  if (s.rule === 'paths') {
    const R = s.rows;
    const C = s.cols;
    const rock = new Set(s.rocks.map(([r, c]) => `${r},${c}`));
    const t = Array.from({ length: R }, () => Array(C).fill(0));
    for (let r = 0; r < R; r += 1) for (let c = 0; c < C; c += 1) {
      if (rock.has(`${r},${c}`)) t[r][c] = 0;
      else if (r === 0 && c === 0) t[r][c] = 1;
      else t[r][c] = (r > 0 ? t[r - 1][c] : 0) + (c > 0 ? t[r][c - 1] : 0);
    }
    return { rows: R, cols: C, value: (r, c) => t[r][c], deps: (r, c) => [r > 0 && [r - 1, c], c > 0 && [r, c - 1]].filter(Boolean), pre: (r, c) => (r === 0 && c === 0) || rock.has(`${r},${c}`), rock: (r, c) => rock.has(`${r},${c}`) };
  }
  if (s.rule === 'coins') {
    const v = [0];
    for (let a = 1; a <= s.amount; a += 1) v.push(1 + Math.min(...s.coins.filter((c) => c <= a).map((c) => v[a - c])));
    return { rows: 1, cols: s.amount + 1, value: (r, c) => v[c], deps: (r, c) => s.coins.filter((k) => k <= c).map((k) => [0, c - k]), pre: (r, c) => c === 0, colLabels: v.map((_, i) => `${i}`), rowLabels: ['coins'] };
  }
  if (s.rule === 'lcs') {
    const A = s.a;
    const B = s.b;
    const t = Array.from({ length: A.length + 1 }, () => Array(B.length + 1).fill(0));
    for (let i = 1; i <= A.length; i += 1) for (let j = 1; j <= B.length; j += 1) {
      t[i][j] = A[i - 1] === B[j - 1] ? t[i - 1][j - 1] + 1 : Math.max(t[i - 1][j], t[i][j - 1]);
    }
    return {
      rows: A.length + 1,
      cols: B.length + 1,
      value: (r, c) => t[r][c],
      deps: (r, c) => (r && c ? (A[r - 1] === B[c - 1] ? [[r - 1, c - 1]] : [[r - 1, c], [r, c - 1]]) : []),
      pre: (r, c) => r === 0 || c === 0,
      rowLabels: ['', ...A],
      colLabels: ['', ...B],
      match: (r, c) => r > 0 && c > 0 && A[r - 1] === B[c - 1],
    };
  }
  if (s.rule === 'knap') {
    const W = s.cap;
    const it = s.items;
    const t = Array.from({ length: it.length + 1 }, () => Array(W + 1).fill(0));
    for (let i = 1; i <= it.length; i += 1) for (let c = 0; c <= W; c += 1) {
      const { w, v } = it[i - 1];
      t[i][c] = Math.max(t[i - 1][c], w <= c ? v + t[i - 1][c - w] : 0);
    }
    return {
      rows: it.length + 1,
      cols: W + 1,
      value: (r, c) => t[r][c],
      deps: (r, c) => (r ? [[r - 1, c], ...(it[r - 1].w <= c ? [[r - 1, c - it[r - 1].w]] : [])] : []),
      pre: (r, c) => r === 0 || c === 0,
      rowLabels: ['none', ...it.map((x) => `${x.name} (${x.w}kg, ${x.v}g)`)],
      colLabels: Array.from({ length: W + 1 }, (_, i) => `${i}kg`),
    };
  }
  throw new Error(`unknown dp rule ${s.rule}`);
}

export function dpCells(s) {
  const m = dpModel(s);
  const cells = [];
  for (let r = 0; r < m.rows; r += 1) for (let c = 0; c < m.cols; c += 1) if (!m.pre(r, c)) cells.push([r, c]);
  return cells;
}

// ── Postfix (RPN) ──
export const RPN_OPS = { '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => Math.trunc(a / b) };
export const OPENERS = { '(': ')', '[': ']', '{': '}' };
