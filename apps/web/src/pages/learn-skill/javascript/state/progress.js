// Saved progress for Byte Street: XP, stars, badges, streaks and
// each level's draft code, kept in localStorage so a learner can close the tab
// and come back to exactly where they were.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ALL_LEVELS, SHOPS, LEVEL_BY_ID, levelXp } from '../data/shops.js';

export const STORAGE_KEY = 'ip-byte-street-v1';

export const RANKS = [
  { name: 'Intern', xp: 0, perk: 'A lanyard and a borrowed laptop' },
  { name: 'Junior Dev', xp: 700, perk: 'Your own desk on Byte Street' },
  { name: 'Developer', xp: 2000, perk: 'Shop owners say hello back' },
  { name: 'Senior Dev', xp: 4000, perk: 'Patch stops double-checking your code' },
  { name: 'Tech Lead', xp: 7000, perk: 'A neon sign with your name on it' },
  { name: 'Staff Engineer', xp: 10500, perk: 'The key to the Signal Tower' },
  { name: 'Principal', xp: 15000, perk: 'Shops call you before they call support' },
  { name: 'Webmaster Legend', xp: 21000, perk: 'Your name in every page footer on the street' },
];

export function rankFor(xp) {
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1].xp) i += 1;
  const cur = RANKS[i];
  const next = RANKS[i + 1] || null;
  const pct = next ? (xp - cur.xp) / (next.xp - cur.xp) : 1;
  return { index: i, rank: cur, next, pct };
}

const reopen = (n, name, icon, xp) => {
  const s = SHOPS[n - 1];
  const big = s.levels[s.levels.length - 1];
  return { id: `reopen-${n}`, name, kind: 'Reopening', how: `Reopen ${s.name} (${big.title})`, xp, icon, test: (p) => !!p.levels[big.id]?.solved };
};

export const BADGES = [
  { id: 'hello', name: 'Hello, Street', kind: 'Reopening', how: 'Run your first line of JavaScript', xp: 50, icon: '👋', test: (p) => p.stats.runs > 0 },
  reopen(1, 'First Espresso', '☕', 100),
  reopen(2, 'Recipe Writer', '🧁', 100),
  reopen(3, 'Decision Maker', '🕹️', 120),
  reopen(4, 'Loop de Loop', '🍜', 120),
  reopen(5, 'Object Permanence', '🎬', 150),
  reopen(6, 'Good Listener', '🌸', 150),
  reopen(7, 'Map Maker', '💿', 200),
  reopen(8, 'Promise Keeper', '☁️', 220),
  reopen(9, 'Class Act', '🏦', 250),
  reopen(10, 'Back on the Air', '📡', 600),
  { id: 'clean-ship', name: 'Ship It', kind: 'Skill', how: 'Pass 10 repairs on the first ship, without hints', xp: 150, icon: '🚀', test: (p) => p.stats.firstShip >= 10 },
  { id: 'no-patch', name: 'Solo Fixer', kind: 'Skill', how: 'Reopen a whole shop without asking Patch for a hint', xp: 200, icon: '🛠️', test: (p) => SHOPS.some((f) => f.levels.every((t) => p.levels[t.id]?.solved && p.levels[t.id]?.noHints)) },
  { id: 'flawless', name: 'Five-Star Review', kind: 'Skill', how: '3 stars on every repair in one shop', xp: 150, icon: '⭐', test: (p) => SHOPS.some((f) => f.levels.every((t) => (p.levels[t.id]?.stars || 0) >= 3)) },
  { id: 'perfect-street', name: 'Zero Bugs', kind: 'Skill', how: '3 stars on every repair on Byte Street', xp: 1000, icon: '💎', test: (p) => ALL_LEVELS.every((t) => (p.levels[t.id]?.stars || 0) >= 3) },
  { id: 'hotfix', name: 'Hotfix', kind: 'Skill', how: 'Finish a Grand Reopening in under 3 minutes', xp: 150, icon: '⚡', test: (p) => !!p.flags.quickcast },
  { id: 'stubborn', name: 'Works on My Machine', kind: 'Skill', how: 'Pass a repair after 5 or more failed ships', xp: 100, icon: '🧱', test: (p) => !!p.flags.stubborn },
  { id: 'tinkerer', name: 'Tinkerer', kind: 'Skill', how: 'Run 25 experiments in the Playground', xp: 100, icon: '🧪', test: (p) => p.stats.sandbox >= 25 },
  { id: 'streak-3', name: 'Warm Cache', kind: 'Habit', how: '3-day streak', xp: 50, icon: '🔥', test: (p) => p.streak.best >= 3 },
  { id: 'streak-14', name: 'Uptime', kind: 'Habit', how: '14-day streak', xp: 250, icon: '📈', test: (p) => p.streak.best >= 14 },
  { id: 'streak-100', name: 'Five Nines', kind: 'Habit', how: '100-day streak', xp: 1000, icon: '☀️', test: (p) => p.streak.best >= 100 },
  { id: 'hello-world', name: 'Tradition', kind: 'Secret', how: 'Log the most famous words in programming', xp: 75, icon: '🌍', test: (p) => !!p.flags.helloWorld },
  { id: 'loop', name: 'Infinite Scroll', kind: 'Secret', how: 'Write a loop that never ends (the page catches it)', xp: 50, icon: '♾️', test: (p) => !!p.flags.looped },
  { id: 'nan', name: 'NaN Hunter', kind: 'Secret', how: 'Log something that is Not a Number', xp: 50, icon: '🦆', test: (p) => !!p.flags.nan },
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
    levels: {},
    active: {},
    drafts: {},
    badges: {},
    flags: {},
    stats: { runs: 0, ships: 0, failedShips: 0, errors: 0, firstShip: 0, sandbox: 0 },
    streak: { last: null, days: 0, best: 0 },
    settings: { sound: false, motion: true },
    fixer: '',
    seenIntro: false,
  };
}

export function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return freshProgress();
    const p = JSON.parse(raw);
    const base = freshProgress();
    return { ...base, ...p, stats: { ...base.stats, ...p.stats }, streak: { ...base.streak, ...p.streak }, settings: { ...base.settings, ...p.settings } };
  } catch {
    return freshProgress();
  }
}

function saveProgress(p) {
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

// ── Gating: a shop opens when the one before it reopens; repairs go in order ──
export const shopFixed = (p, f) => !!p.levels[f.levels[f.levels.length - 1].id]?.solved;
export function shopOpen(p, f) {
  if (f.n === 1) return true;
  return shopFixed(p, SHOPS[f.n - 2]);
}
export function levelOpen(p, t) {
  const f = SHOPS[t.shopN - 1];
  if (!shopOpen(p, f)) return false;
  if (t.index === 0) return true;
  return !!p.levels[f.levels[t.index - 1].id]?.solved || !!p.levels[t.id]?.solved;
}
export const shopStars = (p, f) => f.levels.reduce((s, t) => s + (p.levels[t.id]?.stars || 0), 0);
export const shopSolved = (p, f) => f.levels.filter((t) => p.levels[t.id]?.solved).length;

export function computeStars({ hints, ships, revealed }) {
  if (revealed) return 1;
  if (hints === 0 && ships <= 2) return 3;
  if (hints <= 1) return 2;
  return 1;
}

export function computeXp(t, { stars, hints, revealed }, bonus = 0) {
  const base = levelXp(t);
  if (revealed) return Math.round(base * 0.25);
  return Math.round(base * (1 + 0.2 * stars) * Math.max(0.4, 1 - 0.15 * hints) * (1 + bonus));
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

const blankSession = () => ({ hints: 0, ships: 0, startedAt: Date.now(), revealed: false });

export function useProgress() {
  const [progress, setProgress] = useState(loadProgress);
  const ref = useRef(progress);
  ref.current = progress;
  const [events, setEvents] = useState([]);
  const draftTimer = useRef(null);

  useEffect(() => { saveProgress(progress); }, [progress]);

  const commit = useCallback((updater) => {
    const before = ref.current;
    let next = updater(before);
    const { p, earned } = awardBadges(next);
    next = p;
    ref.current = next;
    saveProgress(next);
    setProgress(next);
    const out = earned.map((b) => ({ type: 'badge', badge: b, id: `${b.id}-${Date.now()}` }));
    const r0 = rankFor(before.xp).index;
    const r1 = rankFor(next.xp).index;
    if (r1 > r0) out.push({ type: 'rank', rank: RANKS[r1], id: `rank-${r1}` });
    if (out.length) setEvents((e) => [...e, ...out]);
    return { next, earned };
  }, []);

  return {
    progress,
    events,
    dismissEvent: (id) => setEvents((e) => e.filter((x) => x.id !== id)),
    clearEvents: () => setEvents([]),

    // Every run (Run, Ship, or the Playground).
    recordRun(result, { sandbox = false } = {}) {
      return commit((p) => {
        const flags = { ...p.flags };
        const texts = (result?.logs || []).map((l) => l.text);
        if (texts.some((t) => /^hello,? world!?$/i.test(t.trim()))) flags.helloWorld = true;
        if (texts.some((t) => /(^|\s)NaN($|\s)/.test(t))) flags.nan = true;
        if (result?.looped) flags.looped = true;
        return {
          ...p,
          flags,
          stats: {
            ...p.stats,
            runs: p.stats.runs + 1,
            errors: p.stats.errors + (result?.error ? 1 : 0),
            sandbox: p.stats.sandbox + (sandbox ? 1 : 0),
          },
        };
      });
    },

    session(levelId) {
      return ref.current.active[levelId] || { hints: 0, ships: 0, startedAt: null, revealed: false };
    },
    startLevel(levelId) {
      commit((p) => {
        const s = p.active[levelId];
        if (s && s.startedAt) return p;
        return { ...p, active: { ...p.active, [levelId]: { ...blankSession(), ...s, startedAt: Date.now() } } };
      });
    },
    useHint(levelId) {
      commit((p) => {
        const s = p.active[levelId] || blankSession();
        return { ...p, active: { ...p.active, [levelId]: { ...s, hints: s.hints + 1 } } };
      });
    },
    reveal(levelId) {
      commit((p) => {
        const s = p.active[levelId] || blankSession();
        return { ...p, active: { ...p.active, [levelId]: { ...s, revealed: true } } };
      });
    },
    failedShip(levelId) {
      commit((p) => {
        const s = p.active[levelId] || blankSession();
        return {
          ...p,
          active: { ...p.active, [levelId]: { ...s, ships: s.ships + 1 } },
          stats: { ...p.stats, ships: p.stats.ships + 1, failedShips: p.stats.failedShips + 1 },
        };
      });
    },
    // All checks passed. Returns the reward summary.
    solveLevel(levelId) {
      const t = LEVEL_BY_ID[levelId];
      const before = ref.current;
      const s = before.active[levelId] || blankSession();
      const ships = s.ships + 1;
      const stars = computeStars({ hints: s.hints, ships, revealed: s.revealed });
      const elapsed = s.startedAt ? (Date.now() - s.startedAt) / 1000 : null;
      let reward = null;
      const { next, earned } = commit((p) => {
        const streak = touchStreak(p);
        const withStreak = { ...p, streak };
        const xp = computeXp(t, { stars, hints: s.hints, revealed: s.revealed }, streakBonus(withStreak));
        const prev = p.levels[levelId] || { stars: 0, bestXp: 0, solved: false };
        const gain = Math.max(0, xp - (prev.bestXp || 0));
        const firstShip = !s.revealed && s.ships === 0 && s.hints === 0;
        const flags = { ...p.flags };
        if (!s.revealed && t.big && elapsed !== null && elapsed < 180) flags.quickcast = true;
        if (!s.revealed && s.ships >= 5) flags.stubborn = true;
        reward = { levelId, stars, xp, gain, prevStars: prev.stars || 0, elapsed, revealed: s.revealed, hints: s.hints, ships, firstSolve: !prev.solved };
        const active = { ...p.active };
        delete active[levelId];
        return {
          ...withStreak,
          xp: p.xp + gain,
          flags,
          active,
          levels: {
            ...p.levels,
            [levelId]: {
              solved: true,
              stars: Math.max(prev.stars || 0, stars),
              bestXp: Math.max(prev.bestXp || 0, xp),
              noHints: prev.noHints || (!s.revealed && s.hints === 0),
              solvedAt: prev.solvedAt || Date.now(),
              bestTime: elapsed !== null && !s.revealed ? Math.min(prev.bestTime ?? Infinity, elapsed) : prev.bestTime,
            },
          },
          stats: { ...p.stats, ships: p.stats.ships + 1, firstShip: p.stats.firstShip + (firstShip ? 1 : 0) },
        };
      });
      return { ...reward, earned, rankAfter: rankFor(next.xp), rankBefore: rankFor(before.xp) };
    },
    resetSession(levelId) {
      commit((p) => {
        const active = { ...p.active };
        delete active[levelId];
        return { ...p, active };
      });
    },
    // Drafts save quietly (no badge checks), debounced.
    saveDraft(levelId, code) {
      clearTimeout(draftTimer.current);
      draftTimer.current = setTimeout(() => {
        const p = { ...ref.current, drafts: { ...ref.current.drafts, [levelId]: code } };
        ref.current = p;
        saveProgress(p);
        setProgress(p);
      }, 400);
    },
    setSetting(key, value) {
      commit((p) => ({ ...p, settings: { ...p.settings, [key]: value } }));
    },
    setFixer(name) {
      commit((p) => ({ ...p, fixer: name.slice(0, 24), seenIntro: true }));
    },
    resetAll() {
      const f = freshProgress();
      ref.current = f;
      saveProgress(f);
      setProgress(f);
    },
  };
}
