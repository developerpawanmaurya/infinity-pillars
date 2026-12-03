// Saved progress for Data Noir Agency: XP, stars, reputation, badges and
// streaks, kept in localStorage so a learner can close the tab and come back.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ALL_CASES, CASE_BY_ID, DISTRICTS, caseXp } from '../data/cases.js';

export const STORAGE_KEY = 'ip-data-noir-v1';

export const RANKS = [
  { name: 'Rookie', xp: 0, perk: 'Trench coat and notebook' },
  { name: 'Patrolman', xp: 500, perk: 'Typewriter editor theme' },
  { name: 'Detective', xp: 1500, perk: 'Your own desk at the precinct' },
  { name: 'Senior Detective', xp: 3000, perk: 'Fedora and office decorations' },
  { name: 'Sergeant', xp: 5000, perk: 'Case history replay' },
  { name: 'Inspector', xp: 8000, perk: 'Corner office with the city view' },
  { name: 'Chief Inspector', xp: 11000, perk: 'Night Shift hard mode' },
  { name: 'Commissioner', xp: 15000, perk: 'Gold badge and certificate' },
];

export function rankFor(xp) {
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1].xp) i += 1;
  const cur = RANKS[i];
  const next = RANKS[i + 1] || null;
  const pct = next ? (xp - cur.xp) / (next.xp - cur.xp) : 1;
  return { index: i, rank: cur, next, pct };
}

const story = (id, name, how, caseId, xp, icon) => ({ id, name, kind: 'Story', how, xp, icon, test: (p) => !!p.cases[caseId]?.solved });

export const BADGES = [
  { id: 'first-clue', name: 'First Clue', kind: 'Story', how: 'Run your first query', xp: 50, icon: '🔎', test: (p) => p.stats.queries > 0 },
  story('badge-found', 'Badge Found', 'Solve The Missing Badge (District 1)', 'd1-big', 100, '🪪'),
  story('dockhand', 'Dockhand', 'Solve Ship 17 (District 2)', 'd2-big', 100, '⚓'),
  story('sharp-eye', 'Sharp Eye', 'Solve The Forger (District 3)', 'd3-big', 150, '🧾'),
  story('follow-money', 'Follow the Money', 'Solve The Vault Job (District 4)', 'd4-big', 150, '💰'),
  story('alibi-breaker', 'Alibi Breaker', 'Solve The Alibi (District 5)', 'd5-big', 200, '☎️'),
  story('clean-books', 'Clean Books', 'Solve Clean Books (District 6)', 'd6-big', 200, '📚'),
  story('org-chart', 'Org Chart', 'Solve The Org Chart (District 7)', 'd7-big', 250, '🕸️'),
  story('case-closed', 'Case Closed', 'Unmask the head of The Ledger', 'd8-big', 500, '🎩'),
  {
    id: 'by-the-book', name: 'By the Book', kind: 'Skill', how: '3 stars on every case in one district', xp: 150, icon: '⭐',
    test: (p) => DISTRICTS.some((d) => d.cases.every((c) => (p.cases[c.id]?.stars || 0) >= 3)),
  },
  {
    id: 'legend', name: 'Legend of Ashgrove', kind: 'Skill', how: '3 stars on every case', xp: 1000, icon: '🏆',
    test: (p) => ALL_CASES.every((c) => (p.cases[c.id]?.stars || 0) >= 3),
  },
  {
    id: 'no-snitches', name: 'No Snitches', kind: 'Skill', how: 'Clear a whole district without a hint', xp: 200, icon: '🤐',
    test: (p) => DISTRICTS.some((d) => d.cases.every((c) => p.cases[c.id]?.solved && p.cases[c.id]?.noHints)),
  },
  { id: 'dead-to-rights', name: 'Dead to Rights', kind: 'Skill', how: 'Prove 10 cases on the first try', xp: 100, icon: '🎯', test: (p) => p.stats.firstTry >= 10 },
  { id: 'red-string', name: 'Red String', kind: 'Skill', how: 'Join 5 tables in one correct query', xp: 150, icon: '🧶', test: (p) => !!p.flags.redString },
  { id: 'quick-draw', name: 'Quick Draw', kind: 'Skill', how: 'Solve any big case in under 2 minutes', xp: 150, icon: '⏱️', test: (p) => !!p.flags.quickDraw },
  { id: 'needle', name: 'Needle in a Haystack', kind: 'Skill', how: 'Speed up the switchboard with an index', xp: 200, icon: '🪡', test: (p) => !!p.cases['d8-4']?.solved },
  { id: 'lineup', name: 'Lineup', kind: 'Skill', how: 'Use 3 different window functions in one query', xp: 200, icon: '🧍', test: (p) => !!p.flags.lineup },
  { id: 'on-the-beat', name: 'On the Beat', kind: 'Habit', how: '3-day streak', xp: 50, icon: '🔥', test: (p) => p.streak.best >= 3 },
  { id: 'night-owl', name: 'Night Owl', kind: 'Habit', how: '14-day streak', xp: 250, icon: '🦉', test: (p) => p.streak.best >= 14 },
  { id: 'lifer', name: 'Lifer', kind: 'Habit', how: '100-day streak', xp: 1000, icon: '🎖️', test: (p) => p.streak.best >= 100 },
  { id: 'second-thoughts', name: 'Second Thoughts', kind: 'Secret', how: 'Undo a DELETE with ROLLBACK', xp: 75, icon: '↩️', test: (p) => !!p.flags.rollback },
  { id: 'fourth-wall', name: 'Fourth Wall', kind: 'Secret', how: "Find the detective's own file in the city records", xp: 75, icon: '🪞', test: (p) => !!p.flags.fourthWall },
];

export const BADGE_BY_ID = Object.fromEntries(BADGES.map((b) => [b.id, b]));

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const dayDiff = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);

export function freshProgress() {
  return {
    v: 1,
    xp: 0,
    rep: 100,
    cases: {},
    active: {},
    badges: {},
    flags: {},
    stats: { queries: 0, errors: 0, accusations: 0, wrong: 0, firstTry: 0, sandbox: 0 },
    streak: { last: null, days: 0, best: 0 },
    settings: { sound: false, atmosphere: true, motion: true },
    detective: '',
    seenIntro: false,
    pins: {},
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

// Mark today as played; returns the streak bonus multiplier (5% a day, capped at +50%).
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

// ── District / case gating ──
export const districtStars = (p, d) => d.cases.filter((c) => !c.big).reduce((s, c) => s + (p.cases[c.id]?.stars || 0), 0);
export const bigCaseNeed = (d) => d.cases.filter((c) => !c.big).length * 2;
export function districtUnlocked(p, d) {
  if (d.n === 1) return true;
  const prev = DISTRICTS[d.n - 2];
  return !!p.cases[prev.cases[prev.cases.length - 1].id]?.solved;
}
export const districtCleared = (p, d) => !!p.cases[d.cases[d.cases.length - 1].id]?.solved;
export function caseUnlocked(p, c) {
  const d = DISTRICTS[c.districtN - 1];
  if (!districtUnlocked(p, d)) return false;
  if (c.big) return districtStars(p, d) >= bigCaseNeed(d) || !!p.cases[c.id]?.solved;
  if (c.index === 0) return true;
  return !!p.cases[d.cases[c.index - 1].id]?.solved;
}

export function computeStars({ hints, accusations, gaveUp }) {
  if (gaveUp) return 1;
  if (hints > 0) return 1;
  return accusations <= 2 ? 3 : 2;
}

export function computeXp(c, { stars, hints, gaveUp }, bonus = 0) {
  const base = caseXp(c);
  if (gaveUp) return Math.round(base * 0.25);
  return Math.round(base * (1 + 0.2 * stars) * Math.max(0.1, 1 - 0.15 * hints) * (1 + bonus));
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

const WINDOW_FNS = ['ROW_NUMBER', 'RANK', 'DENSE_RANK', 'LAG', 'LEAD', 'NTILE', 'FIRST_VALUE', 'LAST_VALUE', 'NTH_VALUE', 'PERCENT_RANK', 'CUME_DIST'];

export function useProgress() {
  const [progress, setProgress] = useState(loadProgress);
  const ref = useRef(progress);
  ref.current = progress;
  const [events, setEvents] = useState([]); // badge / rank toasts

  useEffect(() => { saveProgress(progress); }, [progress]);

  const commit = useCallback((updater) => {
    const before = ref.current;
    let next = updater(before);
    const { p, earned } = awardBadges(next);
    next = p;
    ref.current = next;
    saveProgress(next); // save right away so a quick reload never loses a solve
    setProgress(next);
    const out = earned.map((b) => ({ type: 'badge', badge: b, id: `${b.id}-${Date.now()}` }));
    const r0 = rankFor(before.xp).index;
    const r1 = rankFor(next.xp).index;
    if (r1 > r0) out.push({ type: 'rank', rank: RANKS[r1], id: `rank-${r1}` });
    if (out.length) setEvents((e) => [...e, ...out]);
    return { next, earned };
  }, []);

  const api = {
    progress,
    events,
    dismissEvent: (id) => setEvents((e) => e.filter((x) => x.id !== id)),
    clearEvents: () => setEvents([]),
    update: (fn) => commit(fn),

    // Every query run, in a case or in the records room.
    recordQuery(sql, result, { sandbox = false } = {}) {
      return commit((p) => {
        const flags = { ...p.flags };
        const text = String(sql || '');
        if (!result.error && /\bDELETE\b/i.test(text) && /\bROLLBACK\b/i.test(text) && text.search(/\bDELETE\b/i) < text.search(/\bROLLBACK\b/i)) flags.rollback = true;
        const found = new Set(WINDOW_FNS.filter((f) => new RegExp(`\\b${f}\\s*\\(`, 'i').test(text)));
        if (!result.error && found.size >= 3 && /\bOVER\b/i.test(text)) flags.lineup = true;
        if (!result.error && (result.rows || []).some((r) => r.some((v) => typeof v === 'string' && v.includes('Watch them')))) flags.fourthWall = true;
        return {
          ...p,
          flags,
          stats: { ...p.stats, queries: p.stats.queries + 1, errors: p.stats.errors + (result.error ? 1 : 0), sandbox: p.stats.sandbox + (sandbox ? 1 : 0) },
        };
      });
    },

    // The per-case attempt in progress (hints used, accusations made, start time).
    session(caseId) {
      return ref.current.active[caseId] || { hints: 0, accusations: 0, startedAt: null, gaveUp: false };
    },
    startCase(caseId) {
      commit((p) => {
        const s = p.active[caseId];
        if (s && s.startedAt) return p;
        return { ...p, active: { ...p.active, [caseId]: { hints: 0, accusations: 0, gaveUp: false, ...s, startedAt: Date.now() } } };
      });
    },
    useHint(caseId) {
      commit((p) => {
        const s = p.active[caseId] || { hints: 0, accusations: 0, startedAt: Date.now() };
        return { ...p, active: { ...p.active, [caseId]: { ...s, hints: s.hints + 1 } } };
      });
    },
    wrongAccusation(caseId) {
      commit((p) => {
        const s = p.active[caseId] || { hints: 0, accusations: 0, startedAt: Date.now() };
        return {
          ...p,
          rep: Math.max(0, p.rep - 10),
          active: { ...p.active, [caseId]: { ...s, accusations: s.accusations + 1 } },
          stats: { ...p.stats, accusations: p.stats.accusations + 1, wrong: p.stats.wrong + 1 },
        };
      });
    },
    // Correct proof (or giving up and asking the chief). Returns the reward summary.
    solveCase(caseId, { sql = '', gaveUp = false } = {}) {
      const c = CASE_BY_ID[caseId];
      const before = ref.current;
      const s = before.active[caseId] || { hints: 0, accusations: 0, startedAt: Date.now() };
      const accusations = s.accusations + (gaveUp ? 0 : 1);
      const stars = computeStars({ hints: s.hints, accusations, gaveUp });
      const elapsed = s.startedAt ? (Date.now() - s.startedAt) / 1000 : null;
      let reward = null;
      const { next, earned } = commit((p) => {
        const streak = touchStreak(p);
        const withStreak = { ...p, streak };
        const xp = computeXp(c, { stars, hints: s.hints, gaveUp }, streakBonus(withStreak));
        const prev = p.cases[caseId] || { stars: 0, bestXp: 0, solved: false };
        const gain = Math.max(0, xp - (prev.bestXp || 0));
        const firstTry = !gaveUp && s.accusations === 0 && s.hints === 0;
        const joins = (sql.match(/\bJOIN\b/gi) || []).length;
        const flags = { ...p.flags };
        if (!gaveUp && joins >= 4) flags.redString = true;
        if (!gaveUp && c.big && elapsed !== null && elapsed < 120) flags.quickDraw = true;
        reward = { caseId, stars, xp, gain, prevStars: prev.stars || 0, elapsed, gaveUp, hints: s.hints, accusations, firstSolve: !prev.solved };
        const active = { ...p.active };
        delete active[caseId];
        return {
          ...withStreak,
          xp: p.xp + gain,
          rep: gaveUp ? p.rep : Math.min(100, p.rep + 5),
          flags,
          active,
          cases: {
            ...p.cases,
            [caseId]: {
              solved: true,
              stars: Math.max(prev.stars || 0, stars),
              bestXp: Math.max(prev.bestXp || 0, xp),
              noHints: prev.noHints || (!gaveUp && s.hints === 0),
              solvedAt: prev.solvedAt || Date.now(),
              bestTime: elapsed !== null && !gaveUp ? Math.min(prev.bestTime ?? Infinity, elapsed) : prev.bestTime,
            },
          },
          stats: {
            ...p.stats,
            accusations: p.stats.accusations + (gaveUp ? 0 : 1),
            firstTry: p.stats.firstTry + (firstTry ? 1 : 0),
          },
        };
      });
      return { ...reward, earned, rankAfter: rankFor(next.xp), rankBefore: rankFor(before.xp) };
    },
    giveUp(caseId) {
      commit((p) => {
        const s = p.active[caseId] || { hints: 0, accusations: 0, startedAt: Date.now() };
        return { ...p, active: { ...p.active, [caseId]: { ...s, gaveUp: true } } };
      });
    },
    // Replay: start the attempt fresh.
    resetSession(caseId) {
      commit((p) => {
        const active = { ...p.active };
        delete active[caseId];
        return { ...p, active };
      });
    },
    pin(caseId, card) {
      commit((p) => ({ ...p, pins: { ...p.pins, [caseId]: [...(p.pins[caseId] || []), card].slice(-8) } }));
    },
    unpin(caseId, cardId) {
      commit((p) => ({ ...p, pins: { ...p.pins, [caseId]: (p.pins[caseId] || []).filter((x) => x.id !== cardId) } }));
    },
    setSetting(key, value) {
      commit((p) => ({ ...p, settings: { ...p.settings, [key]: value } }));
    },
    setDetective(name) {
      commit((p) => ({ ...p, detective: name.slice(0, 24), seenIntro: true }));
    },
    resetAll() {
      const f = freshProgress();
      ref.current = f;
      saveProgress(f);
      setProgress(f);
    },
  };
  return api;
}
