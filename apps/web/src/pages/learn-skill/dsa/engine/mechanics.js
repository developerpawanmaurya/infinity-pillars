// Every room is a list of stages. Each stage kind is a tiny state machine:
//   init(stage)             -> state
//   accept(stage, state)    -> the moves that are correct right now (strings)
//   apply(stage, state, a)  -> state after a correct move
//   done(stage, state)      -> cleared?
//   why(stage, state, a)    -> what to say after a wrong move (optional)
// A wrong move costs the delver a heart and leaves the state alone. Because
// the correct moves are computed, the oracle hint and the test script use the
// same code the player is judged by.
import {
  adjacency, bfsOrder, dfsOrder, dijkstraNext, topoNext, kruskalNext, wouldCycle, edgeId,
  bstFromInserts, bstInsertPath, treeOrder, bstSearchPath, parentOf, chainOrder,
  dpModel, dpCells, RPN_OPS, OPENERS, heapPath,
} from './algos.js';
import { MORE } from './more.js';

const num = (a) => String(a).trim().replace(/[,\s_]/g, '');

// ── order: tap things in the right order ──
export function orderItems(stage) {
  if (stage.layout === 'graph') {
    if (stage.rule === 'kruskal') return stage.graph.edges.map((e) => ({ id: edgeId(e), label: `${e[0]}–${e[1]} (${e[2]})` }));
    return Object.keys(stage.graph.nodes).map((n) => ({ id: n, label: n }));
  }
  if (stage.layout === 'tree') {
    const t = treeOf(stage);
    return Object.keys(t).map((p) => ({ id: p, label: String(t[p]) }));
  }
  if (stage.layout === 'chain') return Object.entries(stage.list.nodes).map(([id, n]) => ({ id, label: n.label }));
  return stage.items.map((it, i) => (typeof it === 'object' ? it : { id: String(i), label: String(it) }));
}

export function treeOf(stage) {
  if (stage.tree.heap) return Object.fromEntries(stage.tree.heap.map((v, i) => [heapPath(i), String(v)]));
  if (stage.tree.inserts) return bstFromInserts(stage.tree.inserts);
  return stage.tree.paths;
}

function orderSequence(stage) {
  const r = stage.rule;
  if (r === 'exact') return stage.sequence.map(String);
  if (r === 'bfs') return bfsOrder(stage.graph, stage.start);
  if (r === 'dfs') return dfsOrder(stage.graph, stage.start);
  if (r === 'chain') return chainOrder(stage.list);
  if (r === 'sorted') {
    const items = orderItems(stage);
    return [...items].sort((a, b) => (stage.desc ? -1 : 1) * (Number(a.label) - Number(b.label))).map((x) => x.id);
  }
  if (['preorder', 'inorder', 'postorder', 'levelorder'].includes(r)) return treeOrder(treeOf(stage), r);
  if (r === 'search') return bstSearchPath(treeOf(stage), stage.target);
  if (r === 'memo') {
    // preorder of the call tree, but a call whose answer is already memoized never starts
    const t = treeOf(stage);
    const seen = new Set();
    return treeOrder(t, 'preorder').filter((p) => (seen.has(t[p]) ? false : seen.add(t[p])));
  }
  return null; // open-ended rules work move by move
}

const order = {
  init: () => ({ seq: [] }),
  target(stage) {
    if (stage.rule === 'kruskal') return Object.keys(stage.graph.nodes).length - 1;
    if (stage.rule === 'topo') return Object.keys(stage.graph.nodes).length;
    if (stage.rule === 'set') return stage.targets.length;
    if (stage.rule === 'dijkstra') {
      // every node reachable from the start
      const seen = new Set([stage.start]);
      const adj = adjacency(stage.graph);
      const q = [stage.start];
      while (q.length) for (const [m] of adj[q.shift()]) if (!seen.has(m)) { seen.add(m); q.push(m); }
      return seen.size;
    }
    return orderSequence(stage).length;
  },
  accept(stage, st) {
    if (stage.rule === 'topo') return topoNext(stage.graph, st.seq);
    if (stage.rule === 'dijkstra') return dijkstraNext(stage.graph, stage.start, st.seq);
    if (stage.rule === 'kruskal') return kruskalNext(stage.graph, st.seq);
    if (stage.rule === 'set') return stage.targets.map(String).filter((x) => !st.seq.includes(x));
    const seq = orderSequence(stage);
    return seq.length > st.seq.length ? [seq[st.seq.length]] : [];
  },
  apply: (stage, st, a) => ({ seq: [...st.seq, a] }),
  done: (stage, st) => st.seq.length >= order.target(stage),
  why(stage, st, a) {
    if (st.seq.includes(a)) return 'Already taken. Pick something new.';
    if (stage.rule === 'kruskal') {
      const e = stage.graph.edges.find((x) => edgeId(x) === a);
      if (e && wouldCycle(stage.graph, st.seq, e)) return `${e[0]} and ${e[1]} are already connected. That edge would close a loop.`;
      return 'There is a cheaper edge that still joins two separate pieces.';
    }
    if (stage.rule === 'topo') return 'That one still has a prerequisite you have not taken yet.';
    if (stage.rule === 'dijkstra') return 'Some other unvisited node has a smaller tentative distance.';
    if (stage.rule === 'memo') return 'That answer is already in the memo, so the call returns at once and never starts its own children.';
    return stage.wrong || 'Not that one. Think about the rule again.';
  },
};

// ── swap: sort (or partition) bars by swapping ──
const sortedOf = (arr) => [...arr].sort((a, b) => a - b);
const swap = {
  init: (stage) => ({ arr: [...stage.values], swaps: 0 }),
  accept(stage, st) {
    const a = st.arr;
    const out = [];
    if (stage.mode === 'adjacent') {
      for (let i = 0; i + 1 < a.length; i += 1) if (a[i] > a[i + 1]) out.push(`${i},${i + 1}`);
    } else if (stage.mode === 'partition') {
      const k = a.filter((v) => v < stage.pivot).length;
      for (let i = 0; i < k; i += 1) for (let j = k; j < a.length; j += 1) if (a[i] >= stage.pivot && a[j] < stage.pivot) out.push(`${i},${j}`);
    } else {
      const t = sortedOf(a);
      for (let i = 0; i < a.length; i += 1) for (let j = i + 1; j < a.length; j += 1) {
        if (a[i] !== t[i] && (a[j] === t[i] || a[i] === t[j])) out.push(`${i},${j}`);
      }
    }
    return out;
  },
  apply(stage, st, a) {
    const [i, j] = a.split(',').map(Number);
    const arr = [...st.arr];
    [arr[i], arr[j]] = [arr[j], arr[i]];
    return { arr, swaps: st.swaps + 1 };
  },
  done(stage, st) {
    if (stage.mode === 'partition') {
      const k = st.arr.filter((v) => v < stage.pivot).length;
      return st.arr.every((v, i) => (i < k ? v < stage.pivot : v >= stage.pivot));
    }
    const t = sortedOf(st.arr);
    return st.arr.every((v, i) => v === t[i]);
  },
  why(stage, st, a) {
    const [i, j] = a.split(',').map(Number);
    if (stage.mode === 'adjacent') {
      if (j !== i + 1) return 'Bubble sort only swaps neighbours.';
      return `${st.arr[i]} and ${st.arr[j]} are already in order. Swap a pair that is out of order.`;
    }
    if (stage.mode === 'partition') return `Swap a big one (≥ ${stage.pivot}) on the left side with a small one (< ${stage.pivot}) on the right side.`;
    return 'That swap does not put either bar in its final place.';
  },
};

// ── probe: binary search ──
const probe = {
  init: (stage) => ({ lo: 0, hi: stage.values.length - 1, probes: [], found: null }),
  accept(stage, st) {
    if (stage.mode === 'first') return [String(Math.floor((st.lo + st.hi) / 2))];
    if (st.lo > st.hi) return ['absent'];
    const a = Math.floor((st.lo + st.hi) / 2);
    const b = Math.ceil((st.lo + st.hi) / 2);
    return a === b ? [String(a)] : [String(a), String(b)];
  },
  apply(stage, st, a) {
    if (a === 'absent') return { ...st, found: -1 };
    const m = Number(a);
    if (stage.mode === 'first') {
      // values are 1 (broken) or 0 (sound); the first broken one is the answer
      const next = stage.values[m] ? { ...st, hi: m } : { ...st, lo: m + 1 };
      next.probes = [...st.probes, m];
      if (next.lo >= next.hi) next.found = next.lo;
      return next;
    }
    const v = stage.values[m];
    const probes = [...st.probes, m];
    if (v === stage.target) return { ...st, probes, found: m };
    return v < stage.target ? { ...st, probes, lo: m + 1 } : { ...st, probes, hi: m - 1 };
  },
  done: (stage, st) => st.found !== null,
  why(stage, st, a) {
    if (a === 'absent') return 'Not yet. There is still unexplored ground between the markers.';
    const m = Number(a);
    if (m < st.lo || m > st.hi) return 'That tile is outside the markers. It was already ruled out.';
    if (stage.mode === 'first') return 'Test the middle of what is still unknown. Lower middle if there are two.';
    return 'Probe the middle of the remaining range. That halves it every time.';
  },
};

// ── bucket: hash table insertion ──
export function hashOf(stage, key) {
  if (stage.hash === 'first') return (key.toLowerCase().charCodeAt(0) - 96) % stage.size;
  if (stage.hash === 'len') return key.length % stage.size;
  return key % stage.size;
}
function prefilled(stage) {
  const table = Array.from({ length: stage.size }, () => []);
  for (const k of stage.prefill || []) table[hashOf(stage, k)].push(k);
  return table;
}
const bucketKeys = (stage) => stage.lookups || stage.keys;
const bucket = {
  init: (stage) => ({ table: prefilled(stage), i: 0, peeks: [] }),
  accept(stage, st) {
    if (st.i >= bucketKeys(stage).length) return [];
    if (stage.lookups) return [String(hashOf(stage, stage.lookups[st.i]))];
    let h = hashOf(stage, stage.keys[st.i]);
    if (stage.collide === 'linear') while (st.table[h].length) h = (h + 1) % stage.size;
    return [String(h)];
  },
  apply(stage, st, a) {
    if (stage.lookups) return { ...st, i: st.i + 1, peeks: [...st.peeks, Number(a)] };
    const table = st.table.map((b) => [...b]);
    table[Number(a)].push(stage.keys[st.i]);
    return { ...st, table, i: st.i + 1 };
  },
  done: (stage, st) => st.i >= bucketKeys(stage).length,
  why(stage, st, a) {
    if (stage.lookups) return `Hash it: ${stage.lookups[st.i]} % ${stage.size}. Only that one vault can hold it.`;
    const h = hashOf(stage, stage.keys[st.i]);
    if (Number(a) !== h && (stage.collide !== 'linear' || !st.table[h].length)) return 'Work out the hash again: that is not where this key lands.';
    if (stage.collide === 'linear') return 'Linear probing: if the slot is taken, step right (wrapping around) to the next empty one.';
    return 'With chaining, a key always goes to its own bucket, even if something is already there.';
  },
};

// ── bst: insert values by tapping the empty slot ──
const bst = {
  init: () => ({ tree: {}, i: 0 }),
  accept: (stage, st) => (st.i < stage.inserts.length ? [`@${bstInsertPath(st.tree, stage.inserts[st.i])}`] : []),
  apply: (stage, st, a) => ({ tree: { ...st.tree, [a.slice(1)]: stage.inserts[st.i] }, i: st.i + 1 }),
  done: (stage, st) => st.i >= stage.inserts.length,
  why: () => 'Start at the root: smaller goes left, bigger goes right, until you hit an empty spot.',
};

// ── heap: run push/pop ops on a min-heap by doing the sifts yourself ──
function heapBegin(stage, st) {
  // start the next op (or finish)
  let { heap, op, popped } = st;
  if (op >= stage.ops.length) return { ...st, phase: null, cur: null };
  const [kind, v] = stage.ops[op];
  heap = [...heap];
  if (kind === 'push') {
    heap.push(v);
    return { ...st, heap, phase: 'up', cur: heap.length - 1 };
  }
  popped = [...popped, heap[0]];
  const last = heap.pop();
  if (!heap.length) return heapBegin(stage, { ...st, heap, popped, op: op + 1 });
  heap[0] = last;
  return { ...st, heap, popped, phase: 'down', cur: 0 };
}
function heapMove(st) {
  const { heap, cur, phase } = st;
  if (phase === 'up') {
    if (cur > 0 && heap[cur] < heap[parentOf(cur)]) return String(parentOf(cur));
    return 'settle';
  }
  const l = cur * 2 + 1;
  const r = l + 1;
  let m = cur;
  if (l < heap.length && heap[l] < heap[m]) m = l;
  if (r < heap.length && heap[r] < heap[m]) m = r;
  return m === cur ? 'settle' : String(m);
}
const heap = {
  init: (stage) => heapBegin(stage, { heap: [...stage.init], op: 0, popped: [], phase: null, cur: null }),
  accept: (stage, st) => (st.phase ? [heapMove(st)] : []),
  apply(stage, st, a) {
    if (a === 'settle') return heapBegin(stage, { ...st, op: st.op + 1 });
    const j = Number(a);
    const h = [...st.heap];
    [h[st.cur], h[j]] = [h[j], h[st.cur]];
    return { ...st, heap: h, cur: j };
  },
  done: (stage, st) => st.op >= stage.ops.length,
  why(stage, st, a) {
    const m = heapMove(st);
    if (a === 'settle') return st.phase === 'up' ? 'Not settled: it is smaller than its parent.' : 'Not settled: a child is smaller than it.';
    if (m === 'settle') return 'It is already in a good spot. Press Settled.';
    return st.phase === 'up' ? 'Sifting up only ever swaps with the parent.' : 'Sifting down swaps with the SMALLER child.';
  },
};

// ── twoptr: two pointers on a sorted array ──
const twoptr = {
  init: (stage) => ({ l: 0, r: stage.values.length - 1, moves: 0, found: false }),
  accept(stage, st) {
    const s = stage.values[st.l] + stage.values[st.r];
    if (s === stage.target) return ['found'];
    return [s < stage.target ? 'L' : 'R'];
  },
  apply(stage, st, a) {
    if (a === 'found') return { ...st, found: true };
    return a === 'L' ? { ...st, l: st.l + 1, moves: st.moves + 1 } : { ...st, r: st.r - 1, moves: st.moves + 1 };
  },
  done: (stage, st) => st.found,
  why(stage, st, a) {
    const s = stage.values[st.l] + stage.values[st.r];
    if (a === 'found') return `${stage.values[st.l]} + ${stage.values[st.r]} = ${s}, not ${stage.target}.`;
    return s < stage.target ? 'The sum is too small. Which move makes it bigger?' : 'The sum is too big. Which move makes it smaller?';
  },
};

// ── stack: bracket matching or postfix evaluation ──
const stack = {
  init: () => ({ i: 0, stack: [], verdict: null }),
  accept(stage, st) {
    const tk = stage.tokens;
    if (st.i >= tk.length) {
      if (stage.mode === 'rpn') return ['accept'];
      return [st.stack.length ? 'reject' : 'accept'];
    }
    const t = tk[st.i];
    if (stage.mode === 'rpn') return [RPN_OPS[t] ? 'pop' : 'push'];
    if (OPENERS[t]) return ['push'];
    const top = st.stack[st.stack.length - 1];
    return [top !== undefined && OPENERS[top] === t ? 'pop' : 'reject'];
  },
  apply(stage, st, a) {
    if (a === 'accept' || a === 'reject') return { ...st, verdict: a };
    const t = stage.tokens[st.i];
    const s = [...st.stack];
    if (a === 'push') s.push(stage.mode === 'rpn' ? Number(t) : t);
    else if (stage.mode === 'rpn') {
      const b = s.pop();
      const x = s.pop();
      s.push(RPN_OPS[t](x, b));
    } else s.pop();
    return { ...st, i: st.i + 1, stack: s };
  },
  done: (stage, st) => st.verdict !== null,
  why(stage, st, a) {
    const t = stage.tokens[st.i];
    if (st.i >= stage.tokens.length) {
      if (stage.mode === 'rpn') return 'All tokens are read. The answer is the one value left on the stack.';
      return st.stack.length ? 'Look at the stack: something was opened and never closed.' : 'Every opener found its closer.';
    }
    if (stage.mode === 'rpn') return RPN_OPS[t] ? 'An operator pops two values and pushes the result.' : 'Numbers wait on the stack until an operator needs them.';
    if (OPENERS[t]) return 'Openers go onto the stack to wait for their closer.';
    if (a === 'push') return 'Closers never go on the stack. They must match the top.';
    return 'Compare the closer with the top of the stack.';
  },
};

// ── grid: fill a DP table cell by cell ──
const grid = {
  init: () => ({ k: 0, filled: {} }),
  accept(stage, st) {
    const cells = dpCells(stage);
    if (st.k >= cells.length) return [];
    const [r, c] = cells[st.k];
    return [String(dpModel(stage).value(r, c))];
  },
  normalize: num,
  apply(stage, st, a) {
    const [r, c] = dpCells(stage)[st.k];
    return { k: st.k + 1, filled: { ...st.filled, [`${r},${c}`]: Number(a) } };
  },
  done: (stage, st) => st.k >= dpCells(stage).length,
  why(stage, st, a) {
    const n = Number(num(a));
    if (Number.isNaN(n)) return 'Type a number.';
    return stage.cellHelp || 'Check the highlighted cells it depends on.';
  },
};

export const MECH = { order, swap, probe, bucket, bst, heap, twoptr, stack, grid, ...MORE };

export const initStage = (stage) => MECH[stage.kind].init(stage);

export function tryMove(stage, st, raw) {
  const m = MECH[stage.kind];
  const a = m.normalize ? m.normalize(raw) : String(raw);
  if (m.accept(stage, st).includes(a)) {
    const next = m.apply(stage, st, a);
    return { ok: true, st: next, done: m.done(stage, next) };
  }
  return { ok: false, st, msg: m.why ? m.why(stage, st, a) : 'Not quite.' };
}

export const oracle = (stage, st) => MECH[stage.kind].accept(stage, st)[0];

// Plays a stage perfectly. Used for the monster's health bar and the tests.
export function solveStage(stage) {
  const m = MECH[stage.kind];
  let st = m.init(stage);
  const moves = [];
  for (let guard = 0; !m.done(stage, st); guard += 1) {
    const a = m.accept(stage, st)[0];
    if (a === undefined || guard > 500) throw new Error(`stage stuck (${stage.kind})`);
    moves.push(a);
    st = m.apply(stage, st, a);
  }
  return moves;
}

export const roomMoves = (room) => room.stages.reduce((s, st) => s + solveStage(st).length, 0);
