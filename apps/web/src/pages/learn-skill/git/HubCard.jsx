import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowUpRight, Trophy, Star } from 'lucide-react';
import { STORAGE_KEY, rankFor } from './state/progress.js';
import { ALL_LEVELS, CHAPTERS } from './data/levels.js';

// Timeline Breach card on the /learn-skill hub. It lives beside the game so the
// hub page only needs one import and one line.
function useGitProgress() {
  return useMemo(() => {
    try {
      const p = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (!p) return null;
      const ls = Object.values(p.levels || {});
      return { solved: ls.filter((l) => l.solved).length, stars: ls.reduce((s, l) => s + (l.stars || 0), 0), rank: rankFor(p.xp || 0).rank.name };
    } catch {
      return null;
    }
  }, []);
}

// A tiny static commit graph: main, a feature branch, a merge, and a ghost.
function MiniGraph() {
  const node = (x, y, c, ghost) => (
    <g key={`${x}-${y}`}>
      <circle cx={x} cy={y} r="9" fill="#0A0F22" stroke={c} strokeWidth="3" strokeDasharray={ghost ? '3 3' : undefined} opacity={ghost ? 0.5 : 1} filter={ghost ? undefined : 'url(#hubglow2)'} />
      <circle cx={x} cy={y} r="3.5" fill={c} opacity={ghost ? 0.5 : 1} />
    </g>
  );
  return (
    <svg viewBox="0 0 360 220" className="absolute inset-0 m-auto w-[88%] h-auto" aria-hidden="true">
      <defs>
        <filter id="hubglow2" filterUnits="userSpaceOnUse" x="-40" y="-40" width="440" height="300"><feGaussianBlur stdDeviation="3" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      </defs>
      <path d="M30 70 H330" stroke="#4FE3FF" strokeWidth="3" filter="url(#hubglow2)" />
      <path d="M90 70 C120 70 110 130 150 130 H240 C280 130 270 70 300 70" stroke="#FF5FD2" strokeWidth="3" fill="none" filter="url(#hubglow2)" />
      <path d="M150 70 C175 70 170 185 200 185 H250" stroke="#6b7393" strokeWidth="2" strokeDasharray="5 6" fill="none" />
      {[30, 90, 150, 210, 300].map((x) => node(x, 70, '#4FE3FF'))}
      {[150, 195, 240].map((x) => node(x, 130, '#FF5FD2'))}
      {[200, 250].map((x) => node(x, 185, '#6b7393', true))}
      <g transform="translate(300 42)"><rect x="-44" y="-11" width="88" height="20" rx="10" fill="#4FE3FF" /><text y="4" textAnchor="middle" fontFamily="monospace" fontSize="11" fontWeight="700" fill="#05070f">HEAD → main</text></g>
      <g transform="translate(240 158)"><rect x="-30" y="-11" width="60" height="20" rx="10" fill="#101834" stroke="#FF5FD2" /><text y="4" textAnchor="middle" fontFamily="monospace" fontSize="11" fill="#FF5FD2">rescue</text></g>
    </svg>
  );
}

export default function GitHubCard() {
  const git = useGitProgress();
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10">
      <motion.article
        initial={{ opacity: 0, y: 32 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.3 }}
        className="relative overflow-hidden border border-border bg-[#060914] text-[#E6ECFF] grid lg:grid-cols-[1.1fr_1fr]"
      >
        <div className="p-8 md:p-12 flex flex-col">
          <div className="flex items-center gap-3 mb-8 text-xs font-bold uppercase tracking-widest">
            <span className="text-[#4FE3FF]">Git</span>
            <span className="text-[#8F9BC4]">Beginner to advanced · {ALL_LEVELS.length} missions · {CHAPTERS.length} eras</span>
          </div>
          <h2 className="text-4xl md:text-6xl font-bold tracking-tighter leading-none">Timeline Breach</h2>
          <p className="mt-6 text-lg leading-relaxed text-[#cdd6f6] max-w-xl">
            The Revisionist is rewriting history one commit at a time. As the newest agent of the Chronology Bureau, you type real Git commands and watch the timelines split, merge and rewrite themselves live, from your first commit to rebuilding the past with interactive rebase.
          </p>
          <ul className="mt-8 grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm text-[#cdd6f6]">
            <li>· init, add, commit, status, log</li>
            <li>· Branches, switch, merges</li>
            <li>· Merge conflicts, ours and theirs</li>
            <li>· amend, reset, revert, reflog</li>
            <li>· rebase, cherry-pick, rebase -i</li>
            <li>· fetch, pull, push, force-with-lease</li>
            <li>· stash, tags, bisect</li>
            <li>· rebase --onto and more</li>
          </ul>
          <div className="mt-10 flex flex-wrap items-center gap-4">
            <Link to="/learn-skill/git" className="inline-flex items-center gap-2 bg-[#4FE3FF] hover:bg-[#8AF0FF] text-[#031018] px-6 py-3.5 font-bold transition-colors">
              {git?.solved ? 'Back to the Bureau' : 'Repair the timeline'} <ArrowUpRight className="w-4 h-4" />
            </Link>
            {git && (
              <span className="inline-flex items-center gap-4 text-sm text-[#8F9BC4]">
                <span className="inline-flex items-center gap-1.5"><Trophy className="w-4 h-4 text-[#FFC24F]" /> {git.rank}</span>
                <span className="inline-flex items-center gap-1.5"><Star className="w-4 h-4 text-[#FFC24F]" /> {git.stars}</span>
                <span>{git.solved}/{ALL_LEVELS.length} missions</span>
              </span>
            )}
          </div>
        </div>
        <div className="relative min-h-[320px] border-t lg:border-t-0 lg:border-l border-[#1f2a4a] bg-[radial-gradient(ellipse_at_30%_20%,rgba(79,227,255,0.16),transparent_55%),radial-gradient(ellipse_at_80%_90%,rgba(255,95,210,0.16),transparent_50%)]">
          <MiniGraph />
        </div>
      </motion.article>
    </section>
  );
}
