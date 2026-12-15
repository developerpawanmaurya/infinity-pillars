// Saved progress for The Alchemist's Tower: XP, stars, badges, streaks and
// each trial's draft code, kept in localStorage so a learner can close the tab
// and come back to exactly where they were.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ALL_TRIALS, FLOORS, TRIAL_BY_ID, trialXp } from '../data/floors.js';

export const STORAGE_KEY = 'ip-alchemist-tower-v1';

export const RANKS = [
  { name: 'Apprentice', xp: 0, perk: 'A candle and a borrowed robe' },
  { name: 'Initiate', xp: 600, perk: 'Your own workbench' },
  { name: 'Adept', xp: 1800, perk: 'A key to the Library' },
  { name: 'Journeyman', xp: 3500, perk: 'Quill stops calling you "fledgling"' },
  { name: 'Alchemist', xp: 6000, perk: 'Gold trim on your robe' },
  { name: 'Magus', xp: 9000, perk: 'A seat in the Sanctum' },
  { name: 'Archmage', xp: 13000, perk: 'The Observatory key' },
  { name: 'Grand Alchemist', xp: 18000, perk: 'Your name carved over the tower door' },
];

export function rankFor(xp) {
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1].xp) i += 1;
  const cur = RANKS[i];
  const next = RANKS[i + 1] || null;
  const pct = next ? (xp - cur.xp) / (next.xp - cur.xp) : 1;
  return { index: i, rank: cur, next, pct };
}

const brazier = (floorN, name, icon, xp) => {
  const f = FLOORS[floorN - 1];
  const big = f.trials[f.trials.length - 1];
  return { id: `brazier-${floorN}`, name, kind: 'Brazier', how: `Light the brazier of ${f.name} (${big.title})`, xp, icon, test: (p) => !!p.trials[big.id]?.solved };
};

export const BADGES = [
  { id: 'first-words', name: 'First Words', kind: 'Brazier', how: 'Run your first spell', xp: 50, icon: '🕯️', test: (p) => p.stats.runs > 0 },
  brazier(1, 'Cellar Lamp', '🏮', 100),
  brazier(2, 'Green Thumb', '🌿', 100),
  brazier(3, 'Clockwork Heart', '⚙️', 120),
  brazier(4, 'Librarian', '📜', 120),
  brazier(5, 'Vault Key', '🗝️', 150),
  brazier(6, 'Spellsmith', '🔨', 150),
  brazier(7, 'Golem Maker', '🗿', 200),
  brazier(8, 'Transmuter', '⚗️', 200),
  brazier(9, 'Belt Master', '🎛️', 250),
  brazier(10, 'Enchanter', '🔮', 250),
  brazier(11, 'The Tower Whole', '🌟', 600),
  { id: 'clean-cast', name: 'Clean Cast', kind: 'Skill', how: 'Pass 10 trials on the first cast, without hints', xp: 150, icon: '🎯', test: (p) => p.stats.firstCast >= 10 },
  { id: 'no-familiar', name: 'Owl-less', kind: 'Skill', how: 'Clear a whole floor without asking Quill for a hint', xp: 200, icon: '🦉', test: (p) => FLOORS.some((f) => f.trials.every((t) => p.trials[t.id]?.solved && p.trials[t.id]?.noHints)) },
  { id: 'flawless', name: 'Flawless Floor', kind: 'Skill', how: '3 stars on every trial of one floor', xp: 150, icon: '⭐', test: (p) => FLOORS.some((f) => f.trials.every((t) => (p.trials[t.id]?.stars || 0) >= 3)) },
  { id: 'grand-alchemy', name: 'Philosopher\'s Stone', kind: 'Skill', how: '3 stars on every trial in the tower', xp: 1000, icon: '💎', test: (p) => ALL_TRIALS.every((t) => (p.trials[t.id]?.stars || 0) >= 3) },
  { id: 'quickcast', name: 'Quickcast', kind: 'Skill', how: 'Finish a Grand Work in under 3 minutes', xp: 150, icon: '⚡', test: (p) => !!p.flags.quickcast },
  { id: 'stubborn', name: 'Stubborn as a Golem', kind: 'Skill', how: 'Pass a trial after 5 or more failed casts', xp: 100, icon: '🪨', test: (p) => !!p.flags.stubborn },
  { id: 'gold-leaf', name: 'Gold Leaf', kind: 'Skill', how: 'Gild 5 trials: pass using no more reagents than the Archmage', xp: 150, icon: '🪙', test: (p) => Object.values(p.trials).filter((t) => t.gilded).length >= 5 },
  { id: 'illuminated', name: 'Illuminated Manuscript', kind: 'Skill', how: 'Gild 25 trials', xp: 500, icon: '📖', test: (p) => Object.values(p.trials).filter((t) => t.gilded).length >= 25 },
  { id: 'tinkerer', name: 'Tinkerer', kind: 'Skill', how: 'Run 25 experiments in the Scratch Cauldron', xp: 100, icon: '🧪', test: (p) => p.stats.sandbox >= 25 },
  { id: 'streak-3', name: 'Ember', kind: 'Habit', how: '3-day streak', xp: 50, icon: '🔥', test: (p) => p.streak.best >= 3 },
  { id: 'streak-14', name: 'Hearthkeeper', kind: 'Habit', how: '14-day streak', xp: 250, icon: '🏺', test: (p) => p.streak.best >= 14 },
  { id: 'streak-100', name: 'Eternal Flame', kind: 'Habit', how: '100-day streak', xp: 1000, icon: '☀️', test: (p) => p.streak.best >= 100 },
  { id: 'zen', name: 'The Zen of the Tower', kind: 'Secret', how: 'Ask Python for its own philosophy', xp: 75, icon: '🧘', test: (p) => !!p.flags.zen },
  { id: 'ouroboros', name: 'Ouroboros', kind: 'Secret', how: 'Cast a spell that never ends', xp: 50, icon: '🐍', test: (p) => !!p.flags.ouroboros },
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
    trials: {},
    active: {},
    drafts: {},
    badges: {},
    flags: {},
    stats: { runs: 0, casts: 0, failedCasts: 0, errors: 0, firstCast: 0, sandbox: 0 },
    streak: { last: null, days: 0, best: 0 },
    settings: { sound: false, motion: true },
    apprentice: '',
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

// ── Gating: floors open when the floor below is lit; trials go in order ──
export const floorLit = (p, f) => !!p.trials[f.trials[f.trials.length - 1].id]?.solved;
export function floorOpen(p, f) {
  if (f.n === 1) return true;
  return floorLit(p, FLOORS[f.n - 2]);
}
export function trialOpen(p, t) {
  const f = FLOORS[t.floorN - 1];
  if (!floorOpen(p, f)) return false;
  if (t.index === 0) return true;
  return !!p.trials[f.trials[t.index - 1].id]?.solved || !!p.trials[t.id]?.solved;
}
export const floorStars = (p, f) => f.trials.reduce((s, t) => s + (p.trials[t.id]?.stars || 0), 0);
export const floorSolved = (p, f) => f.trials.filter((t) => p.trials[t.id]?.solved).length;

export function computeStars({ hints, casts, revealed }) {
  if (revealed) return 1;
  if (hints === 0 && casts <= 2) return 3;
  if (hints <= 1) return 2;
  return 1;
}

export function computeXp(t, { stars, hints, revealed }, bonus = 0) {
  const base = trialXp(t);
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

const blankSession = () => ({ hints: 0, casts: 0, startedAt: Date.now(), revealed: false });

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

    // Every run (Run button, cast, or the scratch cauldron).
    recordRun(result, { sandbox = false } = {}) {
      return commit((p) => {
        const flags = { ...p.flags };
        if (result?.out && result.out.includes('Beautiful is better than ugly')) flags.zen = true;
        if (result?.timeout) flags.ouroboros = true;
        return {
          ...p,
          flags,
          stats: {
            ...p.stats,
            runs: p.stats.runs + 1,
            errors: p.stats.errors + (result?.error || result?.timeout ? 1 : 0),
            sandbox: p.stats.sandbox + (sandbox ? 1 : 0),
          },
        };
      });
    },

    session(trialId) {
      return ref.current.active[trialId] || { hints: 0, casts: 0, startedAt: null, revealed: false };
    },
    startTrial(trialId) {
      commit((p) => {
        const s = p.active[trialId];
        if (s && s.startedAt) return p;
        return { ...p, active: { ...p.active, [trialId]: { ...blankSession(), ...s, startedAt: Date.now() } } };
      });
    },
    useHint(trialId) {
      commit((p) => {
        const s = p.active[trialId] || blankSession();
        return { ...p, active: { ...p.active, [trialId]: { ...s, hints: s.hints + 1 } } };
      });
    },
    reveal(trialId) {
      commit((p) => {
        const s = p.active[trialId] || blankSession();
        return { ...p, active: { ...p.active, [trialId]: { ...s, revealed: true } } };
      });
    },
    failedCast(trialId) {
      commit((p) => {
        const s = p.active[trialId] || blankSession();
        return {
          ...p,
          active: { ...p.active, [trialId]: { ...s, casts: s.casts + 1 } },
          stats: { ...p.stats, casts: p.stats.casts + 1, failedCasts: p.stats.failedCasts + 1 },
        };
      });
    },
    // All checks passed. Returns the reward summary. reagents: how many the
    // passing spell used; par: the Archmage's count.
    solveTrial(trialId, { reagents = null, par = null } = {}) {
      const t = TRIAL_BY_ID[trialId];
      const before = ref.current;
      const s = before.active[trialId] || blankSession();
      const casts = s.casts + 1;
      const stars = computeStars({ hints: s.hints, casts, revealed: s.revealed });
      const elapsed = s.startedAt ? (Date.now() - s.startedAt) / 1000 : null;
      let reward = null;
      const { next, earned } = commit((p) => {
        const streak = touchStreak(p);
        const withStreak = { ...p, streak };
        const xp = computeXp(t, { stars, hints: s.hints, revealed: s.revealed }, streakBonus(withStreak));
        const prev = p.trials[trialId] || { stars: 0, bestXp: 0, solved: false };
        const gain = Math.max(0, xp - (prev.bestXp || 0));
        const firstCast = !s.revealed && s.casts === 0 && s.hints === 0;
        const flags = { ...p.flags };
        if (!s.revealed && t.big && elapsed !== null && elapsed < 180) flags.quickcast = true;
        if (!s.revealed && s.casts >= 5) flags.stubborn = true;
        const gilded = !s.revealed && reagents !== null && par !== null && reagents <= par;
        const bestReagents = reagents === null ? prev.bestReagents : Math.min(prev.bestReagents ?? Infinity, reagents);
        reward = { trialId, reagents, par, gilded, newlyGilded: gilded && !prev.gilded, bestReagents, stars, xp, gain, prevStars: prev.stars || 0, elapsed, revealed: s.revealed, hints: s.hints, casts, firstSolve: !prev.solved };
        const active = { ...p.active };
        delete active[trialId];
        return {
          ...withStreak,
          xp: p.xp + gain,
          flags,
          active,
          trials: {
            ...p.trials,
            [trialId]: {
              solved: true,
              stars: Math.max(prev.stars || 0, stars),
              bestXp: Math.max(prev.bestXp || 0, xp),
              noHints: prev.noHints || (!s.revealed && s.hints === 0),
              solvedAt: prev.solvedAt || Date.now(),
              bestTime: elapsed !== null && !s.revealed ? Math.min(prev.bestTime ?? Infinity, elapsed) : prev.bestTime,
              bestReagents: s.revealed ? prev.bestReagents : bestReagents,
              gilded: !!(prev.gilded || gilded),
            },
          },
          stats: { ...p.stats, casts: p.stats.casts + 1, firstCast: p.stats.firstCast + (firstCast ? 1 : 0) },
        };
      });
      return { ...reward, earned, rankAfter: rankFor(next.xp), rankBefore: rankFor(before.xp) };
    },
    resetSession(trialId) {
      commit((p) => {
        const active = { ...p.active };
        delete active[trialId];
        return { ...p, active };
      });
    },
    // Drafts save quietly (no badge checks), debounced.
    saveDraft(trialId, code) {
      clearTimeout(draftTimer.current);
      draftTimer.current = setTimeout(() => {
        const p = { ...ref.current, drafts: { ...ref.current.drafts, [trialId]: code } };
        ref.current = p;
        saveProgress(p);
        setProgress(p);
      }, 400);
    },
    setSetting(key, value) {
      commit((p) => ({ ...p, settings: { ...p.settings, [key]: value } }));
    },
    setApprentice(name) {
      commit((p) => ({ ...p, apprentice: name.slice(0, 24), seenIntro: true }));
    },
    resetAll() {
      const f = freshProgress();
      ref.current = f;
      saveProgress(f);
      setProgress(f);
    },
  };
}
