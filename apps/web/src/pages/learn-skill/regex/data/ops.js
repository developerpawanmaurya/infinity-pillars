// Cipher Room: eight operations, six intercepts each (the sixth is the final).
import { OPS_A } from './ops1.js';
import { OPS_B } from './ops2.js';

const BASE_XP = [0, 60, 80, 100, 130, 160, 200, 240, 280];

export const OPS = [...OPS_A, ...OPS_B].map((o) => ({
  ...o,
  levels: o.levels.map((l, index) => ({ ...l, op: o.id, opN: o.n, index })),
}));

export const ALL_LEVELS = OPS.flatMap((o) => o.levels);
export const LEVEL_BY_ID = Object.fromEntries(ALL_LEVELS.map((l) => [l.id, l]));
export const OP_BY_ID = Object.fromEntries(OPS.map((o) => [o.id, o]));

export const levelXp = (l) => (BASE_XP[l.opN] || 100) * (l.big ? 3 : 1);

export const MODE_LABEL = {
  match: 'Filter',
  extract: 'Extract',
  replace: 'Decrypt',
};
