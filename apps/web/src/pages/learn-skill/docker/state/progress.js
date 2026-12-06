// Saved progress for Harbor Command: XP, credits, stars, badges, port
// upgrades, streaks and each contract's draft (edited files and the commands
// typed so far, which are replayed to rebuild the simulated port on reload).
import { useCallback, useEffect, useRef, useState } from 'react';
import { ALL_LEVELS, PIERS, LEVEL_BY_ID, levelXp, levelPay } from '../data/levels.js';

export const STORAGE_KEY = 'ip-harbor-command-v1';

export const RANKS = [
  { name: 'Deckhand', xp: 0, perk: 'A hard hat and a whistle' },
  { name: 'Dockworker', xp: 500, perk: 'Your own locker on the quay' },
  { name: 'Crane Operator', xp: 1400, perk: 'The keys to crane no. 3' },
  { name: 'Stevedore', xp: 2800, perk: 'You choose which crates go first' },
  { name: 'Bosun', xp: 4500, perk: 'The crew answers to you' },
  { name: 'Harbour Pilot', xp: 6500, perk: 'You steer ships into port' },
  { name: 'Port Captain', xp: 9000, perk: 'An office with a view of the sea' },
  { name: 'Harbour Master', xp: 12000, perk: 'The whole port is yours' },
  { name: 'Admiral of the Fleet', xp: 15500, perk: 'Your name on the flagship' },
];

export function rankFor(xp) {
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1].xp) i += 1;
  const cur = RANKS[i];
  const next = RANKS[i + 1] || null;
  return { index: i, rank: cur, next, pct: next ? (xp - cur.xp) / (next.xp - cur.xp) : 1 };
}

export const UPGRADES = [
  { id: 'lights', name: 'Quay lights', cost: 150, icon: '💡', blurb: 'Strings of warm lights along the quay.' },
  { id: 'gulls', name: 'Resident gulls', cost: 100, icon: '🕊️', blurb: 'Every proper port has opinionated gulls.' },
  { id: 'tug', name: "Tugboat 'Little Kubelet'", cost: 300, icon: '🚤', blurb: 'Nudges big ships into their berths.' },
  { id: 'crane', name: 'Second gantry crane', cost: 450, icon: '🏗️', blurb: 'Twice the lifting, twice the clatter.' },
  { id: 'warehouse', name: 'Bonded warehouse', cost: 500, icon: '🏭', blurb: 'Where images wait to be shipped.' },
  { id: 'lighthouse', name: 'Breakwater lighthouse', cost: 600, icon: '🗼', blurb: 'A beam that sweeps the night sea.' },
  { id: 'fireworks', name: 'Fireworks barge', cost: 700, icon: '🎆', blurb: 'Celebrates every contract you deliver.' },
  { id: 'tower', name: 'Harbour control tower', cost: 800, icon: '📡', blurb: 'The bridge of the whole port.' },
  { id: 'ship', name: "Flagship 'Meridian Star'", cost: 900, icon: '🚢', blurb: 'A container giant on the horizon.' },
];

const pierDone = (n, name, icon, xp) => {
  const p = PIERS[n - 1];
  return { id: `pier-${n}`, name, kind: 'Pier', how: `Complete every contract on ${p.name}`, xp, icon, test: (s) => p.levels.every((l) => s.levels[l.id]?.solved) };
};

export const BADGES = [
  { id: 'first-crate', name: 'First Crate', kind: 'Pier', how: 'Deliver your first contract', xp: 50, icon: '📦', test: (s) => Object.values(s.levels).some((l) => l.solved) },
  pierDone(1, "Deckhand's Knot", '🪢', 100),
  pierDone(2, 'Manifest Writer', '📜', 120),
  pierDone(3, 'Lean Machine', '⚖️', 150),
  pierDone(4, 'Holdmaster', '🛢️', 150),
  pierDone(5, 'Convoy Captain', '🚛', 200),
  pierDone(6, 'Fleet Commander', '⛴️', 250),
  pierDone(7, 'Fleet Operator', '🧭', 250),
  pierDone(8, "Admiral's Seal", '🎖️', 600),
  { id: 'clean-hands', name: 'Clean Hands', kind: 'Skill', how: 'Deliver 5 contracts without a hint', xp: 150, icon: '🧤', test: (s) => Object.values(s.levels).filter((l) => l.noHints).length >= 5 },
  { id: 'gold-seal', name: 'Gold Seal', kind: 'Skill', how: 'Earn 10 bonus seals', xp: 200, icon: '🏅', test: (s) => Object.values(s.levels).filter((l) => l.bonus).length >= 10 },
  { id: 'perfect-pier', name: 'Perfect Pier', kind: 'Skill', how: '3 stars on every contract of one pier', xp: 200, icon: '⭐', test: (s) => PIERS.some((p) => p.levels.every((l) => (s.levels[l.id]?.stars || 0) >= 3)) },
  { id: 'grand-admiral', name: 'Grand Admiral', kind: 'Skill', how: '3 stars on all 40 contracts', xp: 1000, icon: '👑', test: (s) => ALL_LEVELS.every((l) => (s.levels[l.id]?.stars || 0) >= 3) },
  { id: 'fast-turnaround', name: 'Fast Turnaround', kind: 'Skill', how: 'Deliver a big contract in under 4 minutes', xp: 150, icon: '⏱️', test: (s) => !!s.flags.fast },
  { id: 'barnacle', name: 'Stubborn Barnacle', kind: 'Skill', how: 'Deliver a contract after 10 or more failed commands', xp: 100, icon: '🐚', test: (s) => !!s.flags.barnacle },
  { id: 'tycoon', name: 'Tycoon', kind: 'Port', how: 'Earn 3,000 credits in total', xp: 150, icon: '💰', test: (s) => s.stats.earned >= 3000 },
  { id: 'shipwright', name: 'Shipwright', kind: 'Port', how: 'Buy 3 port upgrades', xp: 100, icon: '🔧', test: (s) => Object.keys(s.upgrades).length >= 3 },
  { id: 'full-harbour', name: 'Full Harbour', kind: 'Port', how: 'Buy every port upgrade', xp: 400, icon: '🌃', test: (s) => UPGRADES.every((u) => s.upgrades[u.id]) },
  { id: 'streak-3', name: 'Regular', kind: 'Habit', how: '3-day streak', xp: 50, icon: '🔥', test: (s) => s.streak.best >= 3 },
  { id: 'streak-14', name: 'Old Salt', kind: 'Habit', how: '14-day streak', xp: 250, icon: '⚓', test: (s) => s.streak.best >= 14 },
  { id: 'streak-60', name: 'Lifer', kind: 'Habit', how: '60-day streak', xp: 800, icon: '🌅', test: (s) => s.streak.best >= 60 },
  { id: 'whale', name: 'Whale Watcher', kind: 'Secret', how: 'Ask the whale to say something', xp: 75, icon: '🐳', test: (s) => !!s.flags.whale },
  { id: 'mutiny', name: 'Attempted Mutiny', kind: 'Secret', how: 'Try to scuttle the port itself', xp: 50, icon: '🏴‍☠️', test: (s) => !!s.flags.mutiny },
  { id: 'sudo', name: 'Nice Try', kind: 'Secret', how: 'Reach for powers you do not need', xp: 30, icon: '🙅', test: (s) => !!s.flags.sudo },
  { id: 'storm-chaser', name: 'Storm Chaser', kind: 'Secret', how: 'Summon 5 storms', xp: 75, icon: '⛈️', test: (s) => (s.stats.storms || 0) >= 5 },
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
    credits: 0,
    levels: {},
    active: {},
    drafts: {},
    badges: {},
    upgrades: {},
    flags: {},
    stats: { commands: 0, errors: 0, earned: 0, storms: 0, delivered: 0 },
    streak: { last: null, days: 0, best: 0 },
    settings: { sound: false, motion: true },
    captain: '',
    seenIntro: false,
  };
}

export function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return freshProgress();
    const p = JSON.parse(raw);
    const base = freshProgress();
    return { ...base, ...p, stats: { ...base.stats, ...p.stats }, streak: { ...base.streak, ...p.streak }, settings: { ...base.settings, ...p.settings }, upgrades: { ...p.upgrades } };
  } catch {
    return freshProgress();
  }
}

function saveProgress(p) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(p)); } catch { /* private mode */ }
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

// ── Gating: piers open in order; contracts open in order inside a pier ──
export const pierDoneP = (p, pier) => pier.levels.every((l) => p.levels[l.id]?.solved);
export function pierOpen(p, pier) {
  if (pier.n === 1) return true;
  const prev = PIERS[pier.n - 2];
  // A pier opens once the previous pier's big contract is delivered.
  return !!p.levels[prev.levels[prev.levels.length - 1].id]?.solved;
}
export function levelOpen(p, l) {
  const pier = PIERS[l.pier - 1];
  if (!pierOpen(p, pier)) return false;
  if (l.index === 0) return true;
  return !!p.levels[pier.levels[l.index - 1].id]?.solved || !!p.levels[l.id]?.solved;
}
export const pierStars = (p, pier) => pier.levels.reduce((s, l) => s + (p.levels[l.id]?.stars || 0), 0);

export function computeStars({ hints, revealed, bonus }) {
  if (revealed) return 1;
  return Math.min(3, 1 + (hints === 0 ? 1 : 0) + (bonus ? 1 : 0));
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

const blankSession = () => ({ hints: 0, revealed: false, startedAt: Date.now(), errors: 0 });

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

    session(id) { return ref.current.active[id] || { hints: 0, revealed: false, startedAt: null, errors: 0 }; },
    startLevel(id) {
      commit((p) => {
        const s = p.active[id];
        if (s && s.startedAt) return p;
        return { ...p, active: { ...p.active, [id]: { ...blankSession(), ...s, startedAt: Date.now() } } };
      });
    },
    useHint(id) {
      commit((p) => { const s = p.active[id] || blankSession(); return { ...p, active: { ...p.active, [id]: { ...s, hints: Math.min(3, s.hints + 1) } } }; });
    },
    reveal(id) {
      commit((p) => { const s = p.active[id] || blankSession(); return { ...p, active: { ...p.active, [id]: { ...s, revealed: true } } }; });
    },
    // Called after every command typed in a contract. worldFlags are the simulated world's flags.
    recordCommand(id, { error, worldFlags = {} }) {
      commit((p) => {
        const s = p.active[id] || blankSession();
        const flags = { ...p.flags };
        if (worldFlags.whale) flags.whale = true;
        if (worldFlags.mutiny) flags.mutiny = true;
        if (worldFlags.sudo) flags.sudo = true;
        return {
          ...p,
          flags,
          active: { ...p.active, [id]: { ...s, errors: s.errors + (error ? 1 : 0) } },
          stats: { ...p.stats, commands: p.stats.commands + 1, errors: p.stats.errors + (error ? 1 : 0), storms: p.stats.storms + (worldFlags.stormNow ? 1 : 0) },
        };
      });
    },
    deliver(id, { bonus }) {
      const l = LEVEL_BY_ID[id];
      const before = ref.current;
      const s = before.active[id] || blankSession();
      const stars = computeStars({ hints: s.hints, revealed: s.revealed, bonus });
      const elapsed = s.startedAt ? (Date.now() - s.startedAt) / 1000 : null;
      let reward = null;
      const { next, earned } = commit((p) => {
        const streak = touchStreak(p);
        const streakBonus = Math.min(0.5, Math.max(0, (streak.days - 1) * 0.05));
        const mult = s.revealed ? 0.25 : (1 + 0.2 * stars) * (1 + streakBonus);
        const xp = Math.round(levelXp(l) * mult);
        const pay = Math.round(levelPay(l) * (s.revealed ? 0.3 : 0.6 + 0.2 * stars));
        const prev = p.levels[id] || { stars: 0, bestXp: 0, bestPay: 0, solved: false };
        const gain = Math.max(0, xp - (prev.bestXp || 0));
        const payGain = Math.max(0, pay - (prev.bestPay || 0));
        const flags = { ...p.flags };
        if (!s.revealed && l.big && elapsed !== null && elapsed < 240) flags.fast = true;
        if (!s.revealed && s.errors >= 10) flags.barnacle = true;
        reward = { id, stars, xp, gain, pay, payGain, prevStars: prev.stars || 0, elapsed, revealed: s.revealed, hints: s.hints, bonus, firstSolve: !prev.solved };
        const active = { ...p.active };
        delete active[id];
        const drafts = { ...p.drafts };
        delete drafts[id];
        return {
          ...p,
          streak,
          xp: p.xp + gain,
          credits: p.credits + payGain,
          flags,
          active,
          drafts,
          levels: {
            ...p.levels,
            [id]: {
              solved: true,
              stars: Math.max(prev.stars || 0, stars),
              bestXp: Math.max(prev.bestXp || 0, xp),
              bestPay: Math.max(prev.bestPay || 0, pay),
              noHints: prev.noHints || (!s.revealed && s.hints === 0),
              bonus: prev.bonus || (!s.revealed && bonus),
              solvedAt: prev.solvedAt || Date.now(),
              bestTime: elapsed !== null && !s.revealed ? Math.min(prev.bestTime ?? Infinity, elapsed) : prev.bestTime,
            },
          },
          stats: { ...p.stats, earned: p.stats.earned + payGain, delivered: p.stats.delivered + 1 },
        };
      });
      return { ...reward, earned, rankAfter: rankFor(next.xp), rankBefore: rankFor(before.xp) };
    },
    resetLevel(id) {
      commit((p) => {
        const active = { ...p.active };
        delete active[id];
        const drafts = { ...p.drafts };
        delete drafts[id];
        return { ...p, active, drafts };
      });
    },
    // Drafts (edited files + typed commands) save quietly, debounced.
    saveDraft(id, draft) {
      clearTimeout(draftTimer.current);
      draftTimer.current = setTimeout(() => {
        const p = { ...ref.current, drafts: { ...ref.current.drafts, [id]: draft } };
        ref.current = p;
        saveProgress(p);
        setProgress(p);
      }, 300);
    },
    buy(upgradeId) {
      const u = UPGRADES.find((x) => x.id === upgradeId);
      if (!u || ref.current.upgrades[u.id] || ref.current.credits < u.cost) return false;
      commit((p) => ({ ...p, credits: p.credits - u.cost, upgrades: { ...p.upgrades, [u.id]: Date.now() } }));
      return true;
    },
    setSetting(key, value) { commit((p) => ({ ...p, settings: { ...p.settings, [key]: value } })); },
    setCaptain(name) { commit((p) => ({ ...p, captain: name.slice(0, 24), seenIntro: true })); },
    resetAll() { const f = freshProgress(); ref.current = f; saveProgress(f); setProgress(f); },
  };
}
