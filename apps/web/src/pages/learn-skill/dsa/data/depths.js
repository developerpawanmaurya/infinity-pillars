// The dungeon: eleven depths, five rooms each (six at the very bottom).
// The last room of each depth is its guardian (a boss).
import { DEPTHS_A } from './depths1.js';
import { DEPTHS_B } from './depths2.js';
import { roomMoves } from '../engine/mechanics.js';

const BASE_XP = [0, 50, 60, 70, 85, 100, 115, 130, 150, 170, 190, 220];

// Each depth is inked in its own pigment in the journal.
const PIGMENTS = ['#9a6b1f', '#3e7b67', '#6b4a86', '#a3311e', '#8a6a12', '#2d4f86', '#4f7a2a', '#b0431f', '#2f6f73', '#2b3f7a', '#9c7a1e'];

export const DEPTHS = [...DEPTHS_A, ...DEPTHS_B].map((d, i) => ({
  ...d,
  color: PIGMENTS[i] || d.color,
  rooms: d.rooms.map((r, index) => ({ ...r, depth: d.id, depthN: d.n, index })),
}));
export const ALL_ROOMS = DEPTHS.flatMap((d) => d.rooms);
export const ROOM_BY_ID = Object.fromEntries(ALL_ROOMS.map((r) => [r.id, r]));
export const DEPTH_BY_ID = Object.fromEntries(DEPTHS.map((d) => [d.id, d]));

export const roomXp = (r) => (BASE_XP[r.depthN] || 100) * (r.boss ? 2.5 : 1);

const hpCache = {};
export const roomHp = (r) => (hpCache[r.id] ??= roomMoves(r));
