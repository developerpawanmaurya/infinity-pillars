// Checks every room of Depths of Log N: each stage can be cleared by its
// computed correct moves, a wrong move is refused, and the hand-written
// data (hints, lessons, stage shapes) is well formed. No room may be a quiz:
// every stage is something the delver does with the structure itself.
// Usage: node tools/test-dsa-rooms.mjs [--verbose] [room-id ...]
import { ALL_ROOMS, DEPTHS, roomHp } from '../src/pages/learn-skill/dsa/data/depths.js';
import { MECH, initStage, tryMove, solveStage, orderItems } from '../src/pages/learn-skill/dsa/engine/mechanics.js';

const args = process.argv.slice(2);
const verbose = args.includes('--verbose');
const only = args.filter((a) => !a.startsWith('--'));
let failed = 0;

// A move that should be refused, for each kind.
function wrongMove(stage, st) {
  const good = MECH[stage.kind].accept(stage, st);
  const pool = {
    order: () => orderItems(stage).map((x) => x.id),
    paint: () => { const out = []; for (let r = 0; r < 9; r += 1) for (let c = 0; c < 9; c += 1) out.push(`${r},${c}`); return out; },
    cleave: () => Array.from({ length: stage.n }, (_, i) => String(i)),
    ops: () => [...new Set(stage.script.flatMap((o) => (Array.isArray(o) ? o.slice(1) : [o])))],
    merge: () => ['L', 'R'],
    floyd: () => stage.labels.map((_, i) => String(i)),
    change: () => stage.coins.map(String),
    grid: () => ['-1'],
    swap: () => { const out = []; for (let i = 0; i < stage.values.length; i += 1) for (let j = i + 1; j < stage.values.length; j += 1) out.push(`${i},${j}`); return out; },
    probe: () => ['absent', ...stage.values.map((_, i) => String(i))],
    bucket: () => Array.from({ length: stage.size }, (_, i) => String(i)),
    bst: () => ['@', '@L', '@R', '@LL', '@LR', '@RL', '@RR', '@RRR'],
    heap: () => ['settle', ...Array.from({ length: 12 }, (_, i) => String(i))],
    twoptr: () => ['L', 'R', 'found'],
    stack: () => ['push', 'pop', 'reject', 'accept'],
  }[stage.kind]();
  return pool.find((a) => !good.includes(a));
}

for (const room of ALL_ROOMS) {
  if (only.length && !only.includes(room.id)) continue;
  const problems = [];
  if (!room.hints || room.hints.length !== 2) problems.push('needs 2 hints');
  if (!room.lesson?.title || !room.lesson?.text) problems.push('lesson missing');
  room.stages.forEach((stage, si) => {
    const tag = `stage ${si + 1} (${stage.kind})`;
    if (!MECH[stage.kind]) { problems.push(`${tag}: unknown kind`); return; }
    if (!stage.prompt) problems.push(`${tag}: no prompt`);
    if (stage.kind === 'paint' && !stage.code) problems.push(`${tag}: paint needs the code it traces`);
    if (stage.kind === 'cleave' && (stage.n & (stage.n - 1))) problems.push(`${tag}: n must be a power of two`);
    if (stage.kind === 'merge' && [stage.left, stage.right].some((r) => r.some((v, i) => i && v < r[i - 1]))) problems.push(`${tag}: runs must be sorted`);
    if (stage.kind === 'swap' && new Set(stage.values).size !== stage.values.length) problems.push(`${tag}: values must be distinct`);
    let moves;
    try { moves = solveStage(stage); } catch (e) { problems.push(`${tag}: ${e.message}`); return; }
    if (!moves.length) problems.push(`${tag}: already solved at start`);
    // Replay through the same door the player uses.
    let st = initStage(stage);
    let wrongChecked = false;
    for (const m of moves) {
      if (!wrongChecked) {
        const w = wrongMove(stage, st);
        if (w !== undefined) {
          const r = tryMove(stage, st, w);
          if (r.ok) problems.push(`${tag}: wrong move ${w} accepted`);
          else if (!r.msg) problems.push(`${tag}: wrong move has no message`);
          wrongChecked = true;
        }
      }
      const r = tryMove(stage, st, m);
      if (!r.ok) { problems.push(`${tag}: reference move ${m} refused`); break; }
      st = r.st;
    }
    if (!MECH[stage.kind].done(stage, st)) problems.push(`${tag}: not cleared after reference moves`);
    if (verbose) console.log(`      ${tag}: ${moves.join(' ')}`);
  });
  if (problems.length) failed += 1;
  console.log(`${problems.length ? 'FAIL' : 'ok  '} ${room.id.padEnd(5)} ${room.title.padEnd(30)} hp=${String(roomHp(room)).padEnd(3)} ${problems.join(' | ')}`);
}
const bosses = DEPTHS.filter((d) => d.rooms[d.rooms.length - 1].boss).length;
if (bosses !== DEPTHS.length) { console.log('every depth must end with a boss'); failed += 1; }
console.log(failed ? `\n${failed} room(s) failed` : `\nAll ${only.length || ALL_ROOMS.length} rooms pass`);
process.exit(failed ? 1 : 0);
