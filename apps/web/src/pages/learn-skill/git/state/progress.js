// Saved progress for Timeline Breach: XP, stars, badges, streak, and each
// level's repository in progress (so a learner can close the tab mid-merge and
// come back to the same conflict). Kept in localStorage.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ALL_LEVELS, CHAPTERS, LEVEL_BY_ID, levelXp } from '../data/levels.js';
import { countsTowardPar } from '../engine/git.js';

export const STORAGE_KEY = 'ip-timeline-breach-v1';

export const RANKS = [
  { name: 'Cadet', xp: 0, perk: 'A badge and a borrowed chronometer' },
  { name: 'Field Agent', xp: 700, perk: 'Clearance for the branching corridors' },
  { name: 'Timekeeper', xp: 1800, perk: 'Your own paradox suppressor' },
  { name: 'Chronicler', xp: 3400, perk: 'ECHO stops calling you "cadet"' },
  { name: 'Rewriter', xp: 5600, perk: 'Licence to rebase' },
  { name: 'Warden', xp: 8200, perk: 'A seat at Bureau Central' },
  { name: 'Archon of Time', xp: 11500, perk: 'Your name etched into the Prime Timeline' },
];

export function rankFor(xp) {
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1].xp) i += 1;
  const cur = RANKS[i];
  const next = RANKS[i + 1] || null;
  return { index: i, rank: cur, next, pct: next ? (xp - cur.xp) / (next.xp - cur.xp) : 1 };
}

const chapterBadge = (n, name, icon, xp) => {
  const c = CHAPTERS[n - 1];
  const last = c.levels[c.levels.length - 1];
  return { id: `chapter-${n}`, name, kind: 'Chapter', how: `Complete ${c.name}`, xp, icon, test: (p) => !!p.levels[last.id]?.solved };
};

export const BADGES = [
  { id: 'first-commit', name: 'First Moment', kind: 'Chapter', how: 'Make your first commit', xp: 50, icon: '⏺', test: (p) => !!p.flags.commit },
  chapterBadge(1, 'Academy Graduate', '🎓', 120),
  chapterBadge(2, 'Pathfinder', '🧭', 150),
  chapterBadge(3, 'Paradox Breaker', '⚡', 180),
  chapterBadge(4, 'Rewinder', '⏪', 200),
  chapterBadge(5, 'History Weaver', '🧵', 250),
  chapterBadge(6, 'Diplomat of Worlds', '🛰️', 280),
  chapterBadge(7, 'Guardian of the Prime Timeline', '🛡️', 600),
  { id: 'par-10', name: 'On Par', kind: 'Skill', how: 'Finish 10 levels within par and without hints', xp: 150, icon: '🎯', test: (p) => Object.values(p.levels).filter((l) => l.stars >= 3).length >= 10 },
  { id: 'no-hints', name: 'Solo Operative', kind: 'Skill', how: 'Clear a whole chapter without a single hint', xp: 200, icon: '🕶️', test: (p) => CHAPTERS.some((c) => c.levels.every((l) => p.levels[l.id]?.solved && p.levels[l.id]?.noHints)) },
  { id: 'flawless', name: 'Flawless Era', kind: 'Skill', how: '3 stars on every level of one chapter', xp: 150, icon: '⭐', test: (p) => CHAPTERS.some((c) => c.levels.every((l) => (p.levels[l.id]?.stars || 0) >= 3)) },
  { id: 'all-stars', name: 'Master of Time', kind: 'Skill', how: '3 stars on every level', xp: 1000, icon: '💎', test: (p) => ALL_LEVELS.every((l) => (p.levels[l.id]?.stars || 0) >= 3) },
  { id: 'speedrun', name: 'Speed of Light', kind: 'Skill', how: 'Finish a chapter finale in under 3 minutes', xp: 150, icon: '💨', test: (p) => !!p.flags.speedrun },
  { id: 'stubborn', name: 'Unbreakable', kind: 'Skill', how: 'Finish a level after 5 or more failed commands', xp: 100, icon: '🪨', test: (p) => !!p.flags.stubborn },
  { id: 'resolver', name: 'Peacemaker', kind: 'Skill', how: 'Resolve 5 merge conflicts', xp: 120, icon: '🕊️', test: (p) => (p.stats.resolved || 0) >= 5 },
  { id: 'sandbox', name: 'Free Agent', kind: 'Skill', how: 'Run 30 commands in the Free Timeline sandbox', xp: 100, icon: '🧪', test: (p) => p.stats.sandbox >= 30 },
  { id: 'streak-3', name: 'Steady Hands', kind: 'Habit', how: '3-day streak', xp: 50, icon: '🔥', test: (p) => p.streak.best >= 3 },
  { id: 'streak-14', name: 'Clockwork', kind: 'Habit', how: '14-day streak', xp: 250, icon: '⏱️', test: (p) => p.streak.best >= 14 },
  { id: 'streak-100', name: 'Eternal Loop', kind: 'Habit', how: '100-day streak', xp: 1000, icon: '♾️', test: (p) => p.streak.best >= 100 },
  { id: 'force', name: 'Force Majeure', kind: 'Secret', how: 'Force-push without a lease. Dangerous.', xp: 50, icon: '💥', test: (p) => !!p.flags.force },
  { id: 'markers', name: 'Scar Tissue', kind: 'Secret', how: 'Commit a file with conflict markers still in it', xp: 50, icon: '🩹', test: (p) => !!p.flags.markers },
  { id: 'nuke', name: 'Nice Try, Revisionist', kind: 'Secret', how: 'Try to delete everything with rm -rf', xp: 50, icon: '☢️', test: (p) => !!p.flags.nuke },
  { id: 'detached', name: 'Untethered', kind: 'Secret', how: 'Commit while in detached HEAD', xp: 75, icon: '🎈', test: (p) => !!p.flags.detachedCommit },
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
    saves: {},
    sandbox: null,
    badges: {},
    flags: {},
    stats: { commands: 0, gitCommands: 0, failed: 0, resolved: 0, sandbox: 0 },
    streak: { last: null, days: 0, best: 0 },
    settings: { sound: false, motion: true },
    agent: '',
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
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(p)); } catch { /* storage full or private mode: keep playing */ }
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

// ── Gating: a chapter opens when the one before is finished; levels go in order ──
export const chapterDone = (p, c) => !!p.levels[c.levels[c.levels.length - 1].id]?.solved;
export const chapterOpen = (p, c) => c.n === 1 || chapterDone(p, CHAPTERS[c.n - 2]);
export function levelOpen(p, l) {
  const c = CHAPTERS[l.chapterN - 1];
  if (!chapterOpen(p, c)) return false;
  if (l.index === 0) return true;
  return !!p.levels[c.levels[l.index - 1].id]?.solved || !!p.levels[l.id]?.solved;
}
export const chapterStars = (p, c) => c.levels.reduce((s, l) => s + (p.levels[l.id]?.stars || 0), 0);
export const chapterSolved = (p, c) => c.levels.filter((l) => p.levels[l.id]?.solved).length;

export function computeStars(level, { hints, gitCmds, revealed }) {
  if (revealed) return 1;
  if (hints === 0 && gitCmds <= level.par) return 3;
  if (hints <= 1 && gitCmds <= level.par * 2 + 2) return 2;
  return 1;
}

export function computeXp(level, { stars, hints, revealed }, bonus = 0) {
  const base = levelXp(level);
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

const blank = () => ({ hints: 0, gitCmds: 0, failed: 0, startedAt: Date.now(), revealed: false });

export function useProgress() {
  const [progress, setProgress] = useState(loadProgress);
  const ref = useRef(progress);
  ref.current = progress;
  const [events, setEvents] = useState([]);
  const saveTimer = useRef(null);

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

    session(levelId) { return ref.current.active[levelId] || { hints: 0, gitCmds: 0, failed: 0, startedAt: null, revealed: false }; },

    // Every command typed in a level (levelId) or the sandbox (levelId null).
    recordCommand(levelId, line, result, info = {}) {
      return commit((p) => {
        const isGit = /^\s*git\s/.test(line);
        const gitCount = result.ok ? line.split(/&&|;/).filter((x) => countsTowardPar(x)).length : 0;
        const flags = { ...p.flags };
        const eff = result.effects || [];
        if (eff.includes('commit')) flags.commit = true;
        if (eff.includes('commit') && info.detached) flags.detachedCommit = true;
        if (eff.includes('force-push') && !/force-with-lease/.test(line)) flags.force = true;
        if (/rm\s+-[a-z]*r[a-z]*f|rm\s+-[a-z]*f[a-z]*r/.test(line)) flags.nuke = true;
        if (result.lines?.some((l) => /with conflict markers still inside|still contains conflict markers/.test(l.text))) flags.markers = true;
        const stats = {
          ...p.stats,
          commands: p.stats.commands + 1,
          gitCommands: p.stats.gitCommands + (isGit ? 1 : 0),
          failed: p.stats.failed + (result.ok ? 0 : 1),
          resolved: (p.stats.resolved || 0) + (info.resolved || 0),
          sandbox: p.stats.sandbox + (levelId ? 0 : 1),
        };
        let active = p.active;
        if (levelId) {
          const s = p.active[levelId] || blank();
          active = { ...p.active, [levelId]: { ...s, startedAt: s.startedAt || Date.now(), gitCmds: s.gitCmds + gitCount, failed: s.failed + (result.ok ? 0 : 1) } };
        }
        return { ...p, flags, stats, active };
      });
    },
    useHint(levelId) {
      commit((p) => {
        const s = p.active[levelId] || blank();
        return { ...p, active: { ...p.active, [levelId]: { ...s, hints: s.hints + 1 } } };
      });
    },
    reveal(levelId) {
      commit((p) => {
        const s = p.active[levelId] || blank();
        return { ...p, active: { ...p.active, [levelId]: { ...s, revealed: true } } };
      });
    },
    // The repository in progress, saved quietly and debounced.
    saveRepo(levelId, state, lines) {
      clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        const cur = ref.current;
        const p = levelId
          ? { ...cur, saves: { ...cur.saves, [levelId]: { state, lines: lines.slice(-160) } } }
          : { ...cur, sandbox: { state, lines: lines.slice(-160) } };
        ref.current = p;
        saveProgress(p);
        setProgress(p);
      }, 350);
    },
    clearSave(levelId) {
      clearTimeout(saveTimer.current);
      commit((p) => {
        if (!levelId) return { ...p, sandbox: null };
        const saves = { ...p.saves };
        delete saves[levelId];
        const active = { ...p.active };
        delete active[levelId];
        return { ...p, saves, active };
      });
    },
    // Every objective is met. Returns the reward summary.
    solveLevel(levelId) {
      clearTimeout(saveTimer.current);
      const level = LEVEL_BY_ID[levelId];
      const before = ref.current;
      const s = before.active[levelId] || blank();
      const stars = computeStars(level, s);
      const elapsed = s.startedAt ? (Date.now() - s.startedAt) / 1000 : null;
      let reward = null;
      const { next, earned } = commit((p) => {
        const streak = touchStreak(p);
        const withStreak = { ...p, streak };
        const xp = computeXp(level, { stars, hints: s.hints, revealed: s.revealed }, streakBonus(withStreak));
        const prev = p.levels[levelId] || { stars: 0, bestXp: 0, solved: false };
        const gain = Math.max(0, xp - (prev.bestXp || 0));
        const flags = { ...p.flags };
        if (!s.revealed && level.big && elapsed !== null && elapsed < 180) flags.speedrun = true;
        if (!s.revealed && s.failed >= 5) flags.stubborn = true;
        reward = { levelId, stars, xp, gain, prevStars: prev.stars || 0, elapsed, revealed: s.revealed, hints: s.hints, gitCmds: s.gitCmds, par: level.par, firstSolve: !prev.solved };
        const active = { ...p.active };
        delete active[levelId];
        const saves = { ...p.saves };
        delete saves[levelId];
        return {
          ...withStreak,
          xp: p.xp + gain,
          flags,
          active,
          saves,
          levels: {
            ...p.levels,
            [levelId]: {
              solved: true,
              stars: Math.max(prev.stars || 0, stars),
              bestXp: Math.max(prev.bestXp || 0, xp),
              noHints: prev.noHints || (!s.revealed && s.hints === 0),
              bestCmds: !s.revealed ? Math.min(prev.bestCmds ?? Infinity, s.gitCmds) : prev.bestCmds,
              solvedAt: prev.solvedAt || Date.now(),
            },
          },
        };
      });
      return { ...reward, earned, rankAfter: rankFor(next.xp), rankBefore: rankFor(before.xp) };
    },
    setSetting(key, value) { commit((p) => ({ ...p, settings: { ...p.settings, [key]: value } })); },
    setAgent(name) { commit((p) => ({ ...p, agent: name.slice(0, 24), seenIntro: true })); },
    resetAll() {
      const f = freshProgress();
      ref.current = f;
      saveProgress(f);
      setProgress(f);
    },
  };
}
