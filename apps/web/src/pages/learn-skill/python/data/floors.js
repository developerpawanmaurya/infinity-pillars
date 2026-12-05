// The tower: eleven floors, five trials each (the fifth is the Grand Work).
import { FLOORS_A } from './floors1.js';
import { FLOORS_B } from './floors2.js';

const BASE_XP = [0, 60, 80, 100, 120, 140, 170, 200, 230, 260, 300, 340];

export const FLOORS = [...FLOORS_A, ...FLOORS_B].map((f) => ({
  ...f,
  trials: f.trials.map((t, index) => ({ ...t, floor: f.id, floorN: f.n, index })),
}));

export const ALL_TRIALS = FLOORS.flatMap((f) => f.trials);
export const TRIAL_BY_ID = Object.fromEntries(ALL_TRIALS.map((t) => [t.id, t]));
export const FLOOR_BY_ID = Object.fromEntries(FLOORS.map((f) => [f.id, f]));

export const trialXp = (t) => (BASE_XP[t.floorN] || 100) * (t.big ? 3 : 1);

// The starter shown in the editor, with the given values as a comment header.
export function givenLines(t) {
  return Object.entries(t.given || {}).map(([k, v]) => `${k} = ${v}`);
}
