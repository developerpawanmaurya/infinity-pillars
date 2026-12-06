// Saved progress for Depths of Log N: XP, stars, relics, badges and streaks,
// kept in localStorage so a delver can close the tab and come back later.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ALL_ROOMS, DEPTHS, ROOM_BY_ID, roomXp } from '../data/depths.js';

export const STORAGE_KEY = 'ip-depths-of-log-n-v1';

export const RANKS = [
  { name: 'Torchbearer', xp: 0, perk: 'A torch and a rough map' },
  { name: 'Tunnel Rat', xp: 500, perk: 'You stop bumping into walls' },
  { name: 'Delver', xp: 1500, perk: 'A proper lantern' },
  { name: 'Pathfinder', xp: 3000, perk: 'The guild lets you mark the maps' },
  { name: 'Rune Knight', xp: 5000, perk: 'Runes glow when you are near' },
  { name: 'Warden', xp: 8000, perk: 'The monsters know your name' },
  { name: 'Archon', xp: 11500, perk: 'Lesser foes flee on sight' },
  { name: 'Master of Log N', xp: 15000, perk: 'Your name carved into the Memory Throne' },
];

export function rankFor(xp) {
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1].xp) i += 1;
  const cur = RANKS[i];
  const next = RANKS[i + 1] || null;
  return { index: i, rank: cur, next, pct: next ? (xp - cur.xp) / (next.xp - cur.xp) : 1 };
}

const guardian = (d) => d.rooms[d.rooms.length - 1];
export const depthCleared = (p, d) => !!p.rooms[guardian(d).id]?.cleared;
export const depthOpen = (p, d) => d.n === 1 || depthCleared(p, DEPTHS[d.n - 2]);
export function roomOpen(p, r) {
  const d = DEPTHS[r.depthN - 1];
  if (!depthOpen(p, d)) return false;
  return r.index === 0 || !!p.rooms[d.rooms[r.index - 1].id]?.cleared || !!p.rooms[r.id]?.cleared;
}
export const depthStars = (p, d) => d.rooms.reduce((s, r) => s + (p.rooms[r.id]?.stars || 0), 0);
export const depthClearedCount = (p, d) => d.rooms.filter((r) => p.rooms[r.id]?.cleared).length;
export const totalStars = (p) => Object.values(p.rooms).reduce((s, r) => s + (r.stars || 0), 0);

const relicBadge = (d) => ({
  id: `relic-${d.id}`, relicId: d.relic.id, name: d.relic.name, kind: 'Relic', icon: d.relic.icon, xp: 80 + d.n * 20,
  how: `Defeat the guardian of ${d.name}`, test: (p) => depthCleared(p, d),
});

export const BADGES = [
  { id: 'first-blood', name: 'First Blood', kind: 'Feat', icon: '🩸', xp: 40, how: 'Clear your first room', test: (p) => Object.values(p.rooms).some((r) => r.cleared) },
  ...DEPTHS.map(relicBadge),
  { id: 'untouchable', name: 'Untouchable', kind: 'Feat', icon: '🌀', xp: 200, how: 'Clear 10 rooms without losing a heart', test: (p) => p.stats.flawlessRooms >= 10 },
  { id: 'flawless-depth', name: 'Clean Sweep', kind: 'Feat', icon: '⭐', xp: 200, how: '3 stars on every room of one depth', test: (p) => DEPTHS.some((d) => d.rooms.every((r) => (p.rooms[r.id]?.stars || 0) >= 3)) },
  { id: 'no-hints-depth', name: 'Lone Delver', kind: 'Feat', icon: '🕯️', xp: 200, how: 'Clear a whole depth without a single hint', test: (p) => DEPTHS.some((d) => d.rooms.every((r) => p.rooms[r.id]?.noHints)) },
  { id: 'phoenix', name: 'Phoenix', kind: 'Feat', icon: '🐦‍🔥', xp: 100, how: 'Clear a room right after being knocked out in it', test: (p) => !!p.flags.phoenix },
  { id: 'blitz', name: 'Blitz', kind: 'Feat', icon: '⚡', xp: 150, how: 'Defeat a guardian in under 60 seconds', test: (p) => !!p.flags.blitz },
  { id: 'legend', name: 'Legend of the Depths', kind: 'Feat', icon: '💎', xp: 1000, how: '3 stars on every room in the dungeon', test: (p) => ALL_ROOMS.every((r) => (p.rooms[r.id]?.stars || 0) >= 3) },
  { id: 'streak-3', name: 'Kindling', kind: 'Habit', icon: '🔥', xp: 50, how: '3-day streak', test: (p) => p.streak.best >= 3 },
  { id: 'streak-7', name: 'Torchkeeper', kind: 'Habit', icon: '🏮', xp: 150, how: '7-day streak', test: (p) => p.streak.best >= 7 },
  { id: 'streak-30', name: 'Undying Flame', kind: 'Habit', icon: '☀️', xp: 600, how: '30-day streak', test: (p) => p.streak.best >= 30 },
  { id: 'poke', name: 'Rude', kind: 'Secret', icon: '👉', xp: 30, how: 'Poke a monster ten times', test: (p) => !!p.flags.poke },
  { id: 'brute', name: 'Brute Force', kind: 'Secret', icon: '🪓', xp: 30, how: 'Get knocked out three times. Some approaches just do not scale.', test: (p) => p.stats.knockouts >= 3 },
];

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const dayDiff = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);

export function freshProgress() {
  return {
    v: 1,
    xp: 0,
    rooms: {},
    seen: {},
    badges: {},
    flags: {},
    stats: { moves: 0, mistakes: 0, knockouts: 0, hints: 0, oracles: 0, flawlessRooms: 0 },
    streak: { last: null, days: 0, best: 0 },
    settings: { sound: false, motion: true },
    name: '',
    seenIntro: false,
  };
}

export function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return freshProgress();
    const p = JSON.parse(raw);
    const b = freshProgress();
    return { ...b, ...p, stats: { ...b.stats, ...p.stats }, streak: { ...b.streak, ...p.streak }, settings: { ...b.settings, ...p.settings } };
  } catch {
    return freshProgress();
  }
}

function save(p) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(p)); } catch { /* private mode: keep playing */ }
}

function touchStreak(p) {
  const t = today();
  const s = { ...p.streak };
  if (s.last !== t) {
    s.days = s.last && dayDiff(s.last, t) === 1 ? s.days + 1 : 1;
    s.last = t;
    s.best = Math.max(s.best, s.days);
  }
  return s;
}
export const streakBonus = (p) => Math.min(0.5, Math.max(0, (p.streak.days - 1) * 0.05));

export function computeStars({ mistakes, hints, oracle }) {
  if (oracle) return 1;
  if (mistakes === 0 && hints === 0) return 3;
  if (mistakes <= 1 && hints <= 1) return 2;
  return 1;
}

function awardBadges(p) {
  const earned = [];
  let next = p;
  for (const b of BADGES) {
    if (!next.badges[b.id] && b.test(next)) {
      next = { ...next, badges: { ...next.badges, [b.id]: Date.now() }, xp: next.xp + b.xp };
      earned.push(b);
    }
  }
  return { p: next, earned };
}

export function useProgress() {
  const [progress, setProgress] = useState(loadProgress);
  const ref = useRef(progress);
  ref.current = progress;
  const [events, setEvents] = useState([]);

  useEffect(() => { save(progress); }, [progress]);

  const commit = useCallback((updater, { quiet = false } = {}) => {
    const before = ref.current;
    let next = updater(before);
    const { p, earned } = awardBadges(next);
    next = p;
    ref.current = next;
    save(next);
    setProgress(next);
    const out = earned.map((b) => ({ type: 'badge', badge: b, id: `${b.id}-${Date.now()}` }));
    const r0 = rankFor(before.xp).index;
    const r1 = rankFor(next.xp).index;
    if (r1 > r0) out.push({ type: 'rank', rank: RANKS[r1], id: `rank-${r1}` });
    if (out.length && !quiet) setEvents((e) => [...e, ...out]);
    return { next, earned, ranked: r1 > r0 ? RANKS[r1] : null };
  }, []);

  return {
    progress,
    events,
    dismissEvent: (id) => setEvents((e) => e.filter((x) => x.id !== id)),
    clearEvents: () => setEvents([]),
    enterRoom(id) {
      if (ref.current.seen[id]) return;
      commit((p) => ({ ...p, seen: { ...p.seen, [id]: Date.now() } }));
    },
    countMove(ok) {
      commit((p) => ({ ...p, stats: { ...p.stats, moves: p.stats.moves + 1, mistakes: p.stats.mistakes + (ok ? 0 : 1) } }));
    },
    countHelp(kind) {
      commit((p) => ({ ...p, stats: { ...p.stats, [kind]: p.stats[kind] + 1 } }));
    },
    knockedOut() {
      commit((p) => ({ ...p, stats: { ...p.stats, knockouts: p.stats.knockouts + 1 } }));
    },
    poked() {
      commit((p) => (p.flags.poke ? p : { ...p, flags: { ...p.flags, poke: true } }));
    },
    // The foe is down. Returns the reward summary for the victory screen.
    clearRoom(id, { mistakes, hints, oracle, elapsed, wasKnocked }) {
      const room = ROOM_BY_ID[id];
      const stars = computeStars({ mistakes, hints, oracle });
      let reward = null;
      const { next, earned, ranked } = commit((p) => {
        const streak = touchStreak(p);
        const bonus = streakBonus({ ...p, streak });
        const xp = Math.round(roomXp(room) * (1 + 0.2 * stars) * (oracle ? 0.5 : 1) * (1 + bonus));
        const prev = p.rooms[id] || {};
        const gain = Math.max(0, xp - (prev.bestXp || 0));
        const flags = { ...p.flags };
        if (wasKnocked) flags.phoenix = true;
        if (room.boss && elapsed < 60) flags.blitz = true;
        reward = { stars, xp, gain, prevStars: prev.stars || 0, firstClear: !prev.cleared, elapsed, mistakes, hints, oracle, bonus };
        return {
          ...p,
          streak,
          xp: p.xp + gain,
          flags,
          rooms: {
            ...p.rooms,
            [id]: {
              cleared: true,
              stars: Math.max(prev.stars || 0, stars),
              bestXp: Math.max(prev.bestXp || 0, xp),
              noHints: prev.noHints || (!hints && !oracle),
              clearedAt: prev.clearedAt || Date.now(),
              bestTime: Math.min(prev.bestTime ?? Infinity, elapsed),
            },
          },
          stats: { ...p.stats, flawlessRooms: p.stats.flawlessRooms + (mistakes === 0 ? 1 : 0) },
        };
      }, { quiet: true });
      return { ...reward, earned, ranked, rank: rankFor(next.xp) };
    },
    setSetting(key, value) {
      commit((p) => ({ ...p, settings: { ...p.settings, [key]: value } }));
    },
    setName(name) {
      commit((p) => ({ ...p, name: name.slice(0, 24), seenIntro: true }));
    },
    resetAll() {
      const f = freshProgress();
      ref.current = f;
      save(f);
      setProgress(f);
    },
  };
}
