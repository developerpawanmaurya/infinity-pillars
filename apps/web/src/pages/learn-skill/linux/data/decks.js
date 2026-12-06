// The Halcyon: ten decks, five missions each (the fifth restores the deck's system).
import { DECKS_A } from './decks1.js';
import { DECKS_B } from './decks2.js';

const BASE_XP = [0, 50, 60, 70, 80, 90, 100, 110, 120, 130, 150];

export const DECKS = [...DECKS_A, ...DECKS_B].map((d) => ({
  ...d,
  missions: d.missions.map((m, index) => ({ ...m, deck: d.id, deckN: d.n, index })),
}));

export const ALL_MISSIONS = DECKS.flatMap((d) => d.missions);
export const MISSION_BY_ID = Object.fromEntries(ALL_MISSIONS.map((m) => [m.id, m]));
export const DECK_BY_ID = Object.fromEntries(DECKS.map((d) => [d.id, d]));
export const missionXp = (m) => (BASE_XP[m.deckN] || 100) * (m.big ? 3 : 1);
