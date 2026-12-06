// Saved progress for Ghost Ship Halcyon: XP, stars, badges, streaks and the
// per-mission session (hints used, commands typed), in localStorage.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ALL_MISSIONS, DECKS, MISSION_BY_ID, missionXp } from '../data/decks.js';

export const STORAGE_KEY = 'ip-halcyon-v1';

export const RANKS = [
  { name: 'Stowaway', xp: 0, perk: 'A blanket and a blinking cursor' },
  { name: 'Cadet', xp: 400, perk: 'VESTA learns your name' },
  { name: 'Technician', xp: 1100, perk: 'A multitool and a headlamp' },
  { name: 'Systems Tech', xp: 2200, perk: 'Engineering door code' },
  { name: 'Engineer', xp: 3600, perk: 'Your own coffee mug in the galley' },
  { name: 'Lieutenant', xp: 5400, perk: 'A seat on the bridge' },
  { name: 'Commander', xp: 7600, perk: 'The captain\'s spare keycard' },
  { name: 'Captain', xp: 10000, perk: 'Your name on the hull plaque' },
];

export function rankFor(xp) {
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1].xp) i += 1;
  const cur = RANKS[i];
  const next = RANKS[i + 1] || null;
  return { index: i, rank: cur, next, pct: next ? (xp - cur.xp) / (next.xp - cur.xp) : 1 };
}

const system = (n, name, icon, xp) => {
  const d = DECKS[n - 1];
  const big = d.missions[d.missions.length - 1];
  return { id: `sys-${n}`, name, kind: 'System', how: `Restore ${d.system.toLowerCase()} (${big.title})`, xp, icon, test: (p) => !!p.missions[big.id]?.solved };
};

export const BADGES = [
  { id: 'first-cmd', name: 'Hello, World', kind: 'System', how: 'Run your first command', xp: 30, icon: '⌨️', test: (p) => p.stats.commands > 0 },
  system(1, 'Let There Be Light', '💡', 80),
  system(2, 'Doorman', '🚪', 90),
  system(3, 'Crane Operator', '🏗️', 100),
  system(4, 'Field Medic', '🩺', 110),
  system(5, 'Pipe Fitter', '📡', 120),
  system(6, 'Root of All Power', '⚛️', 140),
  system(7, 'Breathe Easy', '🫁', 150),
  system(8, 'Pathfinder', '🧭', 170),
  system(9, 'Script Kiddo', '📜', 190),
  system(10, 'Homeward Bound', '🛰️', 500),
  { id: 'clean', name: 'Clean Hands', kind: 'Skill', how: 'Finish 10 missions without a hint', xp: 150, icon: '🎯', test: (p) => p.stats.noHintSolves >= 10 },
  { id: 'deck-no-hints', name: 'Lone Wolf', kind: 'Skill', how: 'Clear a whole deck without a hint', xp: 200, icon: '🐺', test: (p) => DECKS.some((d) => d.missions.every((m) => p.missions[m.id]?.solved && p.missions[m.id]?.noHints)) },
  { id: 'flawless', name: 'Flawless Deck', kind: 'Skill', how: '3 stars on every mission of one deck', xp: 150, icon: '⭐', test: (p) => DECKS.some((d) => d.missions.every((m) => (p.missions[m.id]?.stars || 0) >= 3)) },
  { id: 'all-stars', name: 'Constellation', kind: 'Skill', how: '3 stars on every mission', xp: 1000, icon: '🌌', test: (p) => ALL_MISSIONS.every((m) => (p.missions[m.id]?.stars || 0) >= 3) },
  { id: 'speedrun', name: 'Hot Hands', kind: 'Skill', how: 'Restore a system in under 2 minutes', xp: 150, icon: '⚡', test: (p) => !!p.flags.speedrun },
  { id: 'one-liner', name: 'One-Liner', kind: 'Skill', how: 'Run a pipeline with 4 or more commands', xp: 100, icon: '🔗', test: (p) => !!p.flags.oneLiner },
  { id: 'tabber', name: 'Tab Tab Tab', kind: 'Skill', how: 'Use Tab completion 25 times', xp: 60, icon: '⇥', test: (p) => p.stats.tabs >= 25 },
  { id: 'reader', name: 'RTFM', kind: 'Skill', how: 'Read 10 different man pages', xp: 80, icon: '📖', test: (p) => Object.keys(p.flags.man || {}).length >= 10 },
  { id: 'explorer', name: 'Free Roamer', kind: 'Skill', how: 'Run 50 commands in the free terminal', xp: 100, icon: '🛸', test: (p) => p.stats.sandbox >= 50 },
  { id: 'hundred', name: 'Keyboard Warrior', kind: 'Habit', how: 'Run 500 commands', xp: 200, icon: '⌨', test: (p) => p.stats.commands >= 500 },
  { id: 'streak-3', name: 'Night Shift', kind: 'Habit', how: '3-day streak', xp: 50, icon: '🔥', test: (p) => p.streak.best >= 3 },
  { id: 'streak-14', name: 'Long Haul', kind: 'Habit', how: '14-day streak', xp: 250, icon: '🌗', test: (p) => p.streak.best >= 14 },
  { id: 'rmrf', name: 'Not Today', kind: 'Secret', how: 'Try to delete the whole ship', xp: 50, icon: '🛑', test: (p) => !!p.flags.rmrf },
  { id: 'vim', name: 'How Do I Exit', kind: 'Secret', how: 'Look for vim', xp: 40, icon: '🌀', test: (p) => !!p.flags.vim },
  { id: 'escape', name: 'No Way Out', kind: 'Secret', how: 'Try to exit into space', xp: 40, icon: '🚀', test: (p) => !!p.flags.space },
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
    missions: {},
    active: {},
    badges: {},
    flags: {},
    stats: { commands: 0, errors: 0, tabs: 0, sandbox: 0, noHintSolves: 0 },
    streak: { last: null, days: 0, best: 0 },
    settings: { sound: false, motion: true, crt: true },
    callsign: '',
    seenIntro: false,
  };
}

export function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return freshProgress();
    const p = JSON.parse(raw);
    const base = freshProgress();
    return { ...base, ...p, stats: { ...base.stats, ...p.stats }, streak: { ...base.streak, ...p.streak }, settings: { ...base.settings, ...p.settings }, flags: { ...base.flags, ...p.flags } };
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
export const streakBonus = (p) => Math.min(0.5, Math.max(0, (p.streak.days - 1) * 0.05));

// ── Gating: a deck opens when the deck before it is restored; missions go in order ──
export const deckRestored = (p, d) => !!p.missions[d.missions[d.missions.length - 1].id]?.solved;
export const deckOpen = (p, d) => d.n === 1 || deckRestored(p, DECKS[d.n - 2]);
export function missionOpen(p, m) {
  const d = DECKS[m.deckN - 1];
  if (!deckOpen(p, d)) return false;
  if (m.index === 0) return true;
  return !!p.missions[d.missions[m.index - 1].id]?.solved || !!p.missions[m.id]?.solved;
}
export const deckStars = (p, d) => d.missions.reduce((s, m) => s + (p.missions[m.id]?.stars || 0), 0);
export const deckSolved = (p, d) => d.missions.filter((m) => p.missions[m.id]?.solved).length;

export function computeStars({ hints, revealed }) {
  if (revealed) return 1;
  if (hints === 0) return 3;
  if (hints === 1) return 2;
  return 1;
}

export function computeXp(m, { stars, hints, revealed }, bonus = 0) {
  const base = missionXp(m);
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

const blank = () => ({ hints: 0, commands: 0, startedAt: Date.now(), revealed: false });

export function useProgress() {
  const [progress, setProgress] = useState(loadProgress);
  const ref = useRef(progress);
  ref.current = progress;
  const [events, setEvents] = useState([]);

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

    // After every command line typed in any terminal.
    recordCommand(line, result, { missionId = null, sandbox = false } = {}) {
      commit((p) => {
        const flags = { ...p.flags };
        const calls = result?.calls || [];
        if (calls.some((c) => c.name === 'rm' && c.argv.some((a) => /^-.*r/.test(a)) && c.argv.some((a) => a === '/' || a === '/*'))) flags.rmrf = true;
        if (calls.some((c) => ['vi', 'vim', 'emacs'].includes(c.name))) flags.vim = true;
        if (/nowhere to go/.test(result?.err || '')) flags.space = true;
        if (/(\|[^|]+){3,}/.test(line.replace(/\|\|/g, ''))) flags.oneLiner = true;
        const mans = (result?.notes || []).filter((n) => n.startsWith('man:')).map((n) => n.slice(4));
        if (mans.length) flags.man = { ...(flags.man || {}), ...Object.fromEntries(mans.map((m) => [m, 1])) };
        const active = { ...p.active };
        if (missionId) { const s = active[missionId] || blank(); active[missionId] = { ...s, commands: s.commands + 1 }; }
        return {
          ...p,
          flags,
          active,
          stats: { ...p.stats, commands: p.stats.commands + 1, errors: p.stats.errors + (result?.code ? 1 : 0), sandbox: p.stats.sandbox + (sandbox ? 1 : 0) },
        };
      });
    },
    recordTab() {
      const p = { ...ref.current, stats: { ...ref.current.stats, tabs: ref.current.stats.tabs + 1 } };
      if (p.stats.tabs === 25) commit(() => p); else { ref.current = p; saveProgress(p); setProgress(p); }
    },

    session(id) { return ref.current.active[id] || { hints: 0, commands: 0, startedAt: null, revealed: false }; },
    startMission(id) {
      commit((p) => {
        const s = p.active[id];
        if (s && s.startedAt) return p;
        return { ...p, active: { ...p.active, [id]: { ...blank(), ...s, startedAt: Date.now() } } };
      });
    },
    useHint(id) {
      commit((p) => { const s = p.active[id] || blank(); return { ...p, active: { ...p.active, [id]: { ...s, hints: s.hints + 1 } } }; });
    },
    reveal(id) {
      commit((p) => { const s = p.active[id] || blank(); return { ...p, active: { ...p.active, [id]: { ...s, revealed: true } } }; });
    },
    solveMission(id) {
      const m = MISSION_BY_ID[id];
      const before = ref.current;
      const s = before.active[id] || blank();
      const stars = computeStars(s);
      const elapsed = s.startedAt ? (Date.now() - s.startedAt) / 1000 : null;
      let reward = null;
      const { next, earned } = commit((p) => {
        const streak = touchStreak(p);
        const withStreak = { ...p, streak };
        const xp = computeXp(m, { stars, hints: s.hints, revealed: s.revealed }, streakBonus(withStreak));
        const prev = p.missions[id] || { stars: 0, bestXp: 0, solved: false };
        const gain = Math.max(0, xp - (prev.bestXp || 0));
        const flags = { ...p.flags };
        if (!s.revealed && m.big && elapsed !== null && elapsed < 120) flags.speedrun = true;
        const noHint = !s.revealed && s.hints === 0;
        reward = { id, stars, xp, gain, prevStars: prev.stars || 0, elapsed, revealed: s.revealed, hints: s.hints, commands: s.commands, firstSolve: !prev.solved };
        const active = { ...p.active };
        delete active[id];
        return {
          ...withStreak,
          xp: p.xp + gain,
          flags,
          active,
          missions: {
            ...p.missions,
            [id]: {
              solved: true,
              stars: Math.max(prev.stars || 0, stars),
              bestXp: Math.max(prev.bestXp || 0, xp),
              noHints: prev.noHints || noHint,
              solvedAt: prev.solvedAt || Date.now(),
              bestTime: elapsed !== null && !s.revealed ? Math.min(prev.bestTime ?? Infinity, elapsed) : prev.bestTime,
            },
          },
          stats: { ...p.stats, noHintSolves: p.stats.noHintSolves + (noHint && !prev.solved ? 1 : 0) },
        };
      });
      return { ...reward, earned, rankAfter: rankFor(next.xp), rankBefore: rankFor(before.xp) };
    },
    resetSession(id) {
      commit((p) => { const active = { ...p.active }; delete active[id]; return { ...p, active }; });
    },
    setSetting(key, value) { commit((p) => ({ ...p, settings: { ...p.settings, [key]: value } })); },
    setCallsign(name) { commit((p) => ({ ...p, callsign: name.slice(0, 20), seenIntro: true })); },
    resetAll() { const f = freshProgress(); ref.current = f; saveProgress(f); setProgress(f); },
  };
}
