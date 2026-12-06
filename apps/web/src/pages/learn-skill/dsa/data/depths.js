// The dungeon: eleven depths, five rooms each (six at the very bottom).
// The last room of each depth is its guardian (a boss).
import { DEPTHS_A } from './depths1.js';
import { DEPTHS_B } from './depths2.js';
import { roomMoves } from '../engine/mechanics.js';

const BASE_XP = [0, 50, 60, 70, 85, 100, 115, 130, 150, 170, 190, 220];

export const DEPTHS = [...DEPTHS_A, ...DEPTHS_B].map((d) => ({
  ...d,
  rooms: d.rooms.map((r, index) => ({ ...r, depth: d.id, depthN: d.n, index })),
}));
export const ALL_ROOMS = DEPTHS.flatMap((d) => d.rooms);
export const ROOM_BY_ID = Object.fromEntries(ALL_ROOMS.map((r) => [r.id, r]));
export const DEPTH_BY_ID = Object.fromEntries(DEPTHS.map((d) => [d.id, d]));

export const roomXp = (r) => (BASE_XP[r.depthN] || 100) * (r.boss ? 2.5 : 1);

const hpCache = {};
export const roomHp = (r) => (hpCache[r.id] ??= roomMoves(r));

// Every data structure a "pick the relic" question can offer.
export const STRUCTS = {
  array: { name: 'Array', icon: '🗡️' },
  stack: { name: 'Stack', icon: '🛡️' },
  queue: { name: 'Queue', icon: '🚶' },
  hash: { name: 'Hash map / set', icon: '🔮' },
  list: { name: 'Linked list', icon: '⛓️' },
  tree: { name: 'Tree', icon: '🌳' },
  heap: { name: 'Heap', icon: '👑' },
  graph: { name: 'Graph', icon: '🗺️' },
};
