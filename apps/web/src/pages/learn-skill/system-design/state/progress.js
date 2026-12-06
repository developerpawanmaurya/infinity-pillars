// Saved progress for Hypergrowth: XP, stars, ranks, badges, streaks and each
// level's board, kept in localStorage so a player can close the tab and come back.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ACTS, LEVELS, LEVEL_BY_ID, levelsInAct } from '../data/levels.js';

export const STORAGE_KEY = 'ip-hypergrowth-v1';

export const RANKS = [
  { name: 'Intern', xp: 0, perk: 'A laptop and a dream' },
  { name: 'Junior Engineer', xp: 400, perk: 'Pager duty (sorry)' },
  { name: 'Engineer', xp: 1200, perk: 'Your own corner of the office' },
  { name: 'Senior Engineer', xp: 2500, perk: 'People ask you about outages' },
  { name: 'Staff Engineer', xp: 4200, perk: 'You draw the boxes others build' },
  { name: 'Principal Engineer', xp: 6500, perk: 'A glass-walled office' },
  { name: 'Chief Architect', xp: 9000, perk: 'Your name on the architecture doc' },
  { name: 'CTO', xp: 12000, perk: 'The keys to everything' },
];

export function rankFor(xp) {
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1].xp) i += 1;
  const cur = RANKS[i];
  const next = RANKS[i + 1] || null;
  return { index: i, rank: cur, next, pct: next ? (xp - cur.xp) / (next.xp - cur.xp) : 1 };
}

const actDone = (p, n) => levelsInAct(n).every((l) => p.levels[l.id]?.done);
const act = (n, id, name, icon, xp) => ({ id, name, kind: 'Story', how: `Finish ${ACTS[n - 1].name}`, xp, icon, test: (p) => actDone(p, n) });
const chaosLevels = LEVELS.filter((l) => l.events.some((e) => e.kind !== 'spike'));

export const BADGES = [
  { id: 'liftoff', name: 'Liftoff', kind: 'Story', how: 'Launch your first design', xp: 50, icon: '🚀', test: (p) => p.stats.launches > 0 },
  { id: 'postmortem', name: 'Blameless Postmortem', kind: 'Story', how: 'Have a launch fail. Everyone does.', xp: 25, icon: '📝', test: (p) => p.stats.fails > 0 },
  act(1, 'garage', 'Out of the Garage', '🏠', 100),
  act(2, 'seed', 'Seed Funded', '🌱', 150),
  act(3, 'series-a', 'Series A', '📈', 200),
  act(4, 'hypergrowth', 'Hypergrowth', '⚡', 250),
  act(5, 'global', 'Global Citizen', '🌍', 300),
  act(6, 'hired', 'Hired as CTO', '👑', 500),
  { id: 'five-nines', name: 'Five Nines', kind: 'Skill', how: 'Survive a level with failures and zero errors', xp: 150, icon: '🛡️', test: (p) => !!p.flags.fiveNines },
  { id: 'chaos-monkey', name: 'Chaos Monkey', kind: 'Skill', how: `Survive all ${chaosLevels.length} levels with outages`, xp: 250, icon: '🐒', test: (p) => chaosLevels.every((l) => p.levels[l.id]?.done) },
  { id: 'frugal', name: 'Frugal Founder', kind: 'Skill', how: '3 stars on 5 levels', xp: 150, icon: '💸', test: (p) => Object.values(p.levels).filter((x) => x.stars >= 3).length >= 5 },
  { id: 'architect', name: 'Grand Architect', kind: 'Skill', how: '3 stars on every level', xp: 1000, icon: '🏛️', test: (p) => LEVELS.every((l) => (p.levels[l.id]?.stars || 0) >= 3) },
  { id: 'no-hints', name: 'No Hand-holding', kind: 'Skill', how: 'Finish a whole act without hints', xp: 200, icon: '🧠', test: (p) => ACTS.some((a) => levelsInAct(a.n).every((l) => p.levels[l.id]?.done && p.levels[l.id]?.noHints)) },
  { id: 'speed-of-light', name: 'Speed of Light', kind: 'Skill', how: 'p95 under 100 ms at 10,000+ requests a second', xp: 150, icon: '⚡', test: (p) => !!p.flags.speedOfLight },
  { id: 'bouncer', name: 'The Bouncer', kind: 'Skill', how: 'Turn away 1 million bot requests in total', xp: 100, icon: '🚫', test: (p) => p.stats.botsBlocked >= 1e6 },
  { id: 'first-try', name: 'Ship It', kind: 'Skill', how: 'Pass 5 levels on the first launch', xp: 150, icon: '🎯', test: (p) => p.stats.firstTry >= 5 },
  { id: 'on-call', name: 'On Call', kind: 'Habit', how: '3-day streak', xp: 50, icon: '🔥', test: (p) => p.streak.best >= 3 },
  { id: 'reliable', name: 'Reliable', kind: 'Habit', how: '14-day streak', xp: 250, icon: '📟', test: (p) => p.streak.best >= 14 },
  { id: 'over-engineered', name: 'Over-engineered', kind: 'Secret', how: 'Launch a design with 15 or more parts', xp: 75, icon: '🧩', test: (p) => !!p.flags.overEngineered },
  { id: 'big-spender', name: 'Big Spender', kind: 'Secret', how: 'Pass a level at more than triple the budget', xp: 50, icon: '🤑', test: (p) => !!p.flags.bigSpender },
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
    boards: {},
    hints: {},
    attempts: {},
    badges: {},
    flags: {},
    stats: { launches: 0, fails: 0, firstTry: 0, botsBlocked: 0 },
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

export const levelUnlocked = (p, l) => l.index === 0 || !!p.levels[LEVELS[l.index - 1].id]?.done;
export const actUnlocked = (p, a) => levelUnlocked(p, levelsInAct(a.n)[0]);

export function computeXp(level, stars, hints, bonus = 0) {
  return Math.round(level.xp * (0.6 + 0.2 * stars) * Math.max(0.4, 1 - 0.15 * hints) * (1 + bonus));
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

  useEffect(() => { saveProgress(progress); }, [progress]);

  const commit = useCallback((updater) => {
    const before = ref.current;
    const { p: next, earned } = awardBadges(updater(before));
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
    update: (fn) => commit(fn),
    clearEvents: () => setEvents([]),

    saveBoard(levelId, graph) {
      commit((p) => ({ ...p, boards: { ...p.boards, [levelId]: graph } }));
    },
    resetBoard(levelId) {
      commit((p) => { const boards = { ...p.boards }; delete boards[levelId]; return { ...p, boards }; });
    },
    useHint(levelId) {
      commit((p) => ({ ...p, hints: { ...p.hints, [levelId]: (p.hints[levelId] || 0) + 1 } }));
    },

    // A finished launch, pass or fail. Returns the reward summary for the results screen.
    recordLaunch(levelId, summary, graph) {
      const level = LEVEL_BY_ID[levelId];
      const before = ref.current;
      let reward = null;
      const { next, earned } = commit((p) => {
        const attempts = (p.attempts[levelId] || 0) + 1;
        const flags = { ...p.flags };
        if (graph.nodes.length >= 15) flags.overEngineered = true;
        const stats = {
          ...p.stats,
          launches: p.stats.launches + 1,
          fails: p.stats.fails + (summary.pass ? 0 : 1),
          botsBlocked: p.stats.botsBlocked + Math.round(summary.blocked || 0),
        };
        const base = { ...p, flags, stats, attempts: { ...p.attempts, [levelId]: attempts } };
        if (!summary.pass) { reward = { pass: false, stars: 0, gain: 0, xp: 0 }; return base; }
        const hints = p.hints[levelId] || 0;
        const streak = touchStreak(p);
        const xp = computeXp(level, summary.stars, hints, streakBonus({ ...p, streak }));
        const prev = p.levels[levelId] || { stars: 0, bestXp: 0, done: false };
        const gain = Math.max(0, xp - (prev.bestXp || 0));
        if (level.events.some((e) => e.kind !== 'spike') && summary.errRate < 1e-4) flags.fiveNines = true;
        if (summary.p95 < 100 && level.traffic.peak >= 10000) flags.speedOfLight = true;
        if (summary.cost > level.budget * 3) flags.bigSpender = true;
        if (attempts === 1 && !prev.done) stats.firstTry += 1;
        reward = { pass: true, stars: summary.stars, xp, gain, prevStars: prev.stars || 0, hints, firstClear: !prev.done };
        return {
          ...base,
          streak,
          flags,
          stats,
          xp: p.xp + gain,
          levels: {
            ...p.levels,
            [levelId]: {
              done: true,
              stars: Math.max(prev.stars || 0, summary.stars),
              bestXp: Math.max(prev.bestXp || 0, xp),
              bestCost: Math.min(prev.bestCost ?? Infinity, summary.cost),
              noHints: prev.noHints || hints === 0,
              doneAt: prev.doneAt || Date.now(),
            },
          },
        };
      });
      return { ...reward, earned, rankAfter: rankFor(next.xp), rankBefore: rankFor(before.xp) };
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
      saveProgress(f);
      setProgress(f);
    },
  };
}
