// Hands-on stage kinds added for the journal edition. Same contract as
// mechanics.js: init / accept / apply / done / why. Every correct move is
// computed from the stage's own data, so the oracle and the tests agree.

// ── paint: ink every cell a loop touches (tap or drag) ──
export function paintCells(stage) {
  const { shape, n } = stage;
  const out = [];
  if (shape === 'twoLoops') {
    for (let r = 0; r < 2; r += 1) for (let c = 0; c < n; c += 1) out.push(`${r},${c}`);
  } else if (shape === 'single') {
    for (let c = 0; c < n; c += 1) out.push(`0,${c}`);
  } else {
    for (let r = 0; r < n; r += 1) for (let c = 0; c < n; c += 1) if (shape !== 'tri' || c < r) out.push(`${r},${c}`);
  }
  return out;
}
export const paintDims = (stage) => (stage.shape === 'twoLoops' ? [2, stage.n] : stage.shape === 'single' ? [1, stage.n] : [stage.n, stage.n]);

const paint = {
  init: () => ({ inked: [] }),
  accept: (stage, st) => paintCells(stage).filter((k) => !st.inked.includes(k)),
  apply: (stage, st, a) => ({ inked: [...st.inked, a] }),
  done: (stage, st) => st.inked.length >= paintCells(stage).length,
  why(stage, st, a) {
    if (st.inked.includes(a)) return 'Already inked.';
    if (stage.shape === 'tri') return 'The inner loop is range(i): it stops BEFORE column i. Only cells left of the diagonal.';
    return 'The loops never reach that cell.';
  },
};

// ── cleave: cut the wraith exactly in half, again and again ──
const cleave = {
  init: (stage) => ({ lo: 0, hi: stage.n, cuts: 0 }),
  accept: (stage, st) => [String(st.lo + (st.hi - st.lo) / 2)],
  apply(stage, st, a) {
    const m = Number(a);
    return stage.core < m ? { lo: st.lo, hi: m, cuts: st.cuts + 1 } : { lo: m, hi: st.hi, cuts: st.cuts + 1 };
  },
  done: (stage, st) => st.hi - st.lo <= 1,
  why: (stage, st, a) => {
    const m = Number(a);
    if (m <= st.lo || m >= st.hi) return 'That part of the wraith has already dissolved.';
    return `Cut exactly in half: ${st.hi - st.lo} pieces means ${(st.hi - st.lo) / 2} on each side.`;
  },
};

// ── ops: run a stack, a queue or an LRU shelf. Arrivals happen on their own;
// the delver decides what LEAVES. ──
function opsAdvance(stage, st) {
  let { i, items } = st;
  items = [...items];
  const sc = stage.script;
  while (i < sc.length) {
    const op = sc[i];
    if (stage.struct === 'lru') {
      const at = items.indexOf(op);
      if (at >= 0) { items.splice(at, 1); items.unshift(op); i += 1; continue; }
      if (items.length < stage.cap) { items.unshift(op); i += 1; continue; }
      break; // full: someone must be evicted
    }
    if (op[0] === 'push') { items.push(op[1]); i += 1; continue; }
    break; // a pop: the delver acts
  }
  return { ...st, i, items };
}
const ops = {
  init: (stage) => opsAdvance(stage, { i: 0, items: [], out: [] }),
  accept(stage, st) {
    if (st.i >= stage.script.length) return [];
    if (stage.struct === 'queue') return [st.items[0]];
    return [st.items[st.items.length - 1]]; // stack top, or the LRU tail
  },
  apply(stage, st, a) {
    const items = st.items.filter((x) => x !== a);
    if (stage.struct === 'lru') {
      items.unshift(stage.script[st.i]);
      return opsAdvance(stage, { i: st.i + 1, items, out: [...st.out, a] });
    }
    return opsAdvance(stage, { i: st.i + 1, items, out: [...st.out, a] });
  },
  done: (stage, st) => st.i >= stage.script.length,
  why(stage) {
    if (stage.struct === 'queue') return 'A queue is fair: whoever has waited longest, at the front, leaves first.';
    if (stage.struct === 'lru') return 'Evict the item used longest ago. It sits at the far end of the shelf.';
    return 'Only the plate on top can come off.';
  },
};

// ── merge: two sorted runs, always take the smaller front card ──
function mergeFlush(stage, st) {
  const { left, right } = stage;
  if (st.i >= left.length) return { ...st, out: [...st.out, ...right.slice(st.j)], j: right.length };
  if (st.j >= right.length) return { ...st, out: [...st.out, ...left.slice(st.i)], i: left.length };
  return st;
}
const merge = {
  init: () => ({ i: 0, j: 0, out: [] }),
  accept(stage, st) {
    const { left, right } = stage;
    if (st.i >= left.length && st.j >= right.length) return [];
    return [left[st.i] <= right[st.j] ? 'L' : 'R'];
  },
  apply(stage, st, a) {
    const next = a === 'L'
      ? { i: st.i + 1, j: st.j, out: [...st.out, stage.left[st.i]] }
      : { i: st.i, j: st.j + 1, out: [...st.out, stage.right[st.j]] };
    return mergeFlush(stage, next);
  },
  done: (stage, st) => st.out.length >= stage.left.length + stage.right.length,
  why: (stage, st) => `Compare only the two front cards: ${stage.left[st.i]} and ${stage.right[st.j]}. The smaller one goes next.`,
};

// ── floyd: tortoise and hare on a list with a loop ──
const floyd = {
  init: () => ({ t: 0, h: 0, steps: 0, met: false, trail: [] }),
  accept: (stage, st) => (st.met ? [] : [String(stage.next[stage.next[st.h]])]),
  apply(stage, st, a) {
    const h = Number(a);
    const t = stage.next[st.t];
    return { t, h, steps: st.steps + 1, met: t === h, trail: [...st.trail, [t, h]] };
  },
  done: (stage, st) => st.met,
  why(stage, st, a) {
    const one = stage.next[st.h];
    if (Number(a) === one) return 'That is only one hop. The hare always jumps two.';
    return 'Follow the arrows from the hare: one hop, then another.';
  },
};

// ── change: pay an amount from a purse of coins ──
export function fewestCoins(coins, amount) {
  const best = [0];
  for (let a = 1; a <= amount; a += 1) {
    best[a] = Infinity;
    for (const c of coins) if (c <= a && best[a - c] + 1 < best[a]) best[a] = best[a - c] + 1;
  }
  return best;
}
const change = {
  init: (stage) => ({ left: stage.amount, paid: [] }),
  accept(stage, st) {
    if (!st.left) return [];
    if (stage.mode === 'greedy') return [String(Math.max(...stage.coins.filter((c) => c <= st.left)))];
    const best = fewestCoins(stage.coins, stage.amount);
    return stage.coins.filter((c) => c <= st.left && best[st.left - c] === best[st.left] - 1).map(String);
  },
  apply: (stage, st, a) => ({ left: st.left - Number(a), paid: [...st.paid, Number(a)] }),
  done: (stage, st) => st.left === 0,
  why(stage, st, a) {
    if (Number(a) > st.left) return `Only ${st.left} is still owed.`;
    if (stage.mode === 'greedy') return 'The greedy ghast always grabs the BIGGEST coin that still fits.';
    return 'That coin leaves an amount that needs more coins than another choice would. Think backwards from the table.';
  },
};

export const MORE = { paint, cleave, ops, merge, floyd, change };
