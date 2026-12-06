// Saved progress for Cipher Room: XP, stars, badges, streaks and each level's
// draft pattern, kept in localStorage so a codebreaker can close the tab and
// come back to the exact intercept they were working on.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ALL_LEVELS, OPS, LEVEL_BY_ID, levelXp } from '../data/ops.js';

export const STORAGE_KEY = 'ip-cipher-room-v1';

export const RANKS = [
  { name: 'Recruit', xp: 0, perk: 'A headset and a chair by the window' },
  { name: 'Listener', xp: 500, perk: 'Your own receiver' },
  { name: 'Field Agent', xp: 1500, perk: 'A passport in a name that is not yours' },
  { name: 'Codebreaker', xp: 3000, perk: 'Access to the cipher vault' },
  { name: 'Cryptanalyst', xp: 5000, perk: 'Oriole calls you by your codename' },
  { name: 'Station Chief', xp: 7500, perk: 'Station Nine answers to you' },
  { name: 'Ghost', xp: 10500, perk: 'Your file is now blank' },
  { name: 'Spymaster', xp: 14000, perk: 'Every signal on Earth, on your desk' },
];

export function rankFor(xp) {
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1].xp) i += 1;
  const cur = RANKS[i];
  const next = RANKS[i + 1] || null;
  const pct = next ? (xp - cur.xp) / (next.xp - cur.xp) : 1;
  return { index: i, rank: cur, next, pct };
}

const opBadge = (n, name, icon, xp) => {
  const o = OPS[n - 1];
  const fin = o.levels[o.levels.length - 1];
  return { id: `op-${n}`, name, kind: 'Operation', how: `Close Operation ${o.city} (${fin.title})`, xp, icon, test: (p) => !!p.levels[fin.id]?.solved };
};

export const BADGES = [
  { id: 'first-signal', name: 'First Signal', kind: 'Operation', how: 'Transmit your first pattern', xp: 40, icon: '📡', test: (p) => p.stats.transmits > 0 },
  opBadge(1, 'Berlin Wall', '🧱', 100),
  opBadge(2, 'Numbers Game', '🔢', 100),
  opBadge(3, 'Edge Runner', '🌊', 130),
  opBadge(4, 'Night Train', '🚂', 130),
  opBadge(5, 'Green Umbrella', '☂️', 160),
  opBadge(6, 'Mirror Garden', '🪞', 160),
  opBadge(7, 'Glass Walls', '🔭', 200),
  opBadge(8, 'Last Signal', '🕊️', 600),
  { id: 'under-par-10', name: 'Economist', kind: 'Skill', how: 'Crack 10 intercepts at or under par', xp: 150, icon: '✂️', test: (p) => Object.values(p.levels).filter((l) => l.underPar).length >= 10 },
  { id: 'golfer', name: 'Pattern Golfer', kind: 'Skill', how: 'Beat par by 3 or more characters', xp: 150, icon: '⛳', test: (p) => !!p.flags.golfer },
  { id: 'clean-op', name: 'Radio Silence', kind: 'Skill', how: 'Close a whole operation without asking Oriole for a hint', xp: 200, icon: '🤫', test: (p) => OPS.some((o) => o.levels.every((l) => p.levels[l.id]?.solved && p.levels[l.id]?.noHints)) },
  { id: 'flawless-op', name: 'Flawless Operation', kind: 'Skill', how: '3 stars on every intercept of one operation', xp: 200, icon: '⭐', test: (p) => OPS.some((o) => o.levels.every((l) => (p.levels[l.id]?.stars || 0) >= 3)) },
  { id: 'full-clearance', name: 'Full Clearance', kind: 'Skill', how: '3 stars on every intercept', xp: 1000, icon: '💎', test: (p) => ALL_LEVELS.every((l) => (p.levels[l.id]?.stars || 0) >= 3) },
  { id: 'first-try', name: 'One Shot', kind: 'Skill', how: 'Crack 10 intercepts on the first transmission, without hints', xp: 150, icon: '🎯', test: (p) => p.stats.firstTry >= 10 },
  { id: 'quick', name: 'Quick Draw', kind: 'Skill', how: 'Crack a final intercept in under 2 minutes', xp: 150, icon: '⚡', test: (p) => !!p.flags.quick },
  { id: 'stubborn', name: 'Persistent', kind: 'Skill', how: 'Crack an intercept after 5 or more rejected transmissions', xp: 100, icon: '🪨', test: (p) => !!p.flags.stubborn },
  { id: 'lab-rat', name: 'Lab Rat', kind: 'Skill', how: 'Try 25 patterns in the Cipher Lab', xp: 100, icon: '🧪', test: (p) => p.stats.lab >= 25 },
  { id: 'streak-3', name: 'On Shift', kind: 'Habit', how: '3-day streak', xp: 50, icon: '🔥', test: (p) => p.streak.best >= 3 },
  { id: 'streak-14', name: 'Night Watch', kind: 'Habit', how: '14-day streak', xp: 250, icon: '🌙', test: (p) => p.streak.best >= 14 },
  { id: 'streak-60', name: 'Lifer', kind: 'Habit', how: '60-day streak', xp: 1000, icon: '🎖️', test: (p) => p.streak.best >= 60 },
  { id: 'meltdown', name: 'Meltdown', kind: 'Secret', how: 'Write a pattern so slow the decoder has to be shut down', xp: 75, icon: '☢️', test: (p) => !!p.flags.meltdown },
  { id: 'quine', name: 'Mirror, Mirror', kind: 'Secret', how: 'In the Lab, write a pattern that matches its own text exactly', xp: 100, icon: '♾️', test: (p) => !!p.flags.quine },
  { id: 'owl', name: 'Graveyard Shift', kind: 'Secret', how: 'Crack an intercept between midnight and 5 a.m.', xp: 50, icon: '🦉', test: (p) => !!p.flags.owl },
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
    stats: { transmits: 0, rejected: 0, firstTry: 0, lab: 0, timeouts: 0 },
    streak: { last: null, days: 0, best: 0 },
    settings: { sound: false, motion: true },
    codename: '',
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

// ── Gating: an operation opens when the previous one is closed; levels go in order ──
export const opClosed = (p, o) => !!p.levels[o.levels[o.levels.length - 1].id]?.solved;
export function opOpen(p, o) {
  if (o.n === 1) return true;
  return opClosed(p, OPS[o.n - 2]);
}
export function levelOpen(p, l) {
  const o = OPS[l.opN - 1];
  if (!opOpen(p, o)) return false;
  if (l.index === 0) return true;
  return !!p.levels[o.levels[l.index - 1].id]?.solved || !!p.levels[l.id]?.solved;
}
export const opStars = (p, o) => o.levels.reduce((s, l) => s + (p.levels[l.id]?.stars || 0), 0);
export const opSolved = (p, o) => o.levels.filter((l) => p.levels[l.id]?.solved).length;

// Three separate objectives: crack it, no hints, at or under par.
export function computeStars({ hints, revealed, length, par }) {
  if (revealed) return { stars: 1, cracked: true, noHints: false, underPar: false };
  const noHints = hints === 0;
  const underPar = length <= par;
  return { stars: 1 + (noHints ? 1 : 0) + (underPar ? 1 : 0), cracked: true, noHints, underPar };
}

export function computeXp(l, { stars, revealed }, bonus = 0) {
  const base = levelXp(l);
  if (revealed) return Math.round(base * 0.25);
  return Math.round(base * (0.5 + 0.25 * (stars - 1)) * (1 + bonus));
}

function awardBadges(p) {
  const earned = [];
  let xp = p.xp;
  const badges = { ...p.badges };
  for (const b of BADGES) {
    if (!badges[b.id] && b.test(p)) {
      badges[b.id] = Date.now();
      xp += b.xp;
      earned.push(b);
    }
  }
  return { p: earned.length ? { ...p, badges, xp } : p, earned };
}

const blankSession = () => ({ hints: 0, transmits: 0, startedAt: Date.now(), revealed: false });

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

    flag(name) {
      if (ref.current.flags[name]) return;
      commit((p) => ({ ...p, flags: { ...p.flags, [name]: true } }));
    },
    meltdown() {
      commit((p) => ({ ...p, flags: { ...p.flags, meltdown: true }, stats: { ...p.stats, timeouts: p.stats.timeouts + 1 } }));
    },
    labRun({ quine = false } = {}) {
      commit((p) => ({ ...p, flags: quine ? { ...p.flags, quine: true } : p.flags, stats: { ...p.stats, lab: p.stats.lab + 1 } }));
    },

    session(levelId) {
      return ref.current.active[levelId] || { hints: 0, transmits: 0, startedAt: null, revealed: false };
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
    rejected(levelId) {
      commit((p) => {
        const s = p.active[levelId] || blankSession();
        return {
          ...p,
          active: { ...p.active, [levelId]: { ...s, transmits: s.transmits + 1 } },
          stats: { ...p.stats, transmits: p.stats.transmits + 1, rejected: p.stats.rejected + 1 },
        };
      });
    },
    // The level is cracked. Returns the reward summary.
    crack(levelId, pattern) {
      const l = LEVEL_BY_ID[levelId];
      const before = ref.current;
      const s = before.active[levelId] || blankSession();
      const res = computeStars({ hints: s.hints, revealed: s.revealed, length: pattern.length, par: l.par });
      const elapsed = s.startedAt ? (Date.now() - s.startedAt) / 1000 : null;
      let reward = null;
      const { next, earned } = commit((p) => {
        const streak = touchStreak(p);
        const withStreak = { ...p, streak };
        const xp = computeXp(l, { stars: res.stars, revealed: s.revealed }, streakBonus(withStreak));
        const prev = p.levels[levelId] || { stars: 0, bestXp: 0, solved: false };
        const gain = Math.max(0, xp - (prev.bestXp || 0));
        const firstTry = !s.revealed && s.transmits === 0 && s.hints === 0;
        const flags = { ...p.flags };
        if (!s.revealed && l.big && elapsed !== null && elapsed < 120) flags.quick = true;
        if (!s.revealed && s.transmits >= 5) flags.stubborn = true;
        if (!s.revealed && pattern.length <= l.par - 3) flags.golfer = true;
        const hour = new Date().getHours();
        if (hour < 5) flags.owl = true;
        reward = { levelId, ...res, xp, gain, prevStars: prev.stars || 0, elapsed, revealed: s.revealed, hints: s.hints, length: pattern.length, firstSolve: !prev.solved };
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
              stars: Math.max(prev.stars || 0, res.stars),
              bestXp: Math.max(prev.bestXp || 0, xp),
              noHints: prev.noHints || res.noHints,
              underPar: prev.underPar || res.underPar,
              best: prev.best && prev.best.length <= pattern.length ? prev.best : (s.revealed ? prev.best : pattern),
              solvedAt: prev.solvedAt || Date.now(),
              bestTime: elapsed !== null && !s.revealed ? Math.min(prev.bestTime ?? Infinity, elapsed) : prev.bestTime,
            },
          },
          stats: { ...p.stats, transmits: p.stats.transmits + 1, firstTry: p.stats.firstTry + (firstTry ? 1 : 0) },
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
    saveDraft(levelId, draft) {
      clearTimeout(draftTimer.current);
      draftTimer.current = setTimeout(() => {
        const p = { ...ref.current, drafts: { ...ref.current.drafts, [levelId]: draft } };
        ref.current = p;
        saveProgress(p);
        setProgress(p);
      }, 400);
    },
    setSetting(key, value) {
      commit((p) => ({ ...p, settings: { ...p.settings, [key]: value } }));
    },
    setCodename(name) {
      commit((p) => ({ ...p, codename: name.slice(0, 20), seenIntro: true }));
    },
    resetAll() {
      const f = freshProgress();
      ref.current = f;
      saveProgress(f);
      setProgress(f);
    },
  };
}
