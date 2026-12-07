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

// A tiny transit map: main, a feature line, an interchange, and a closed (reflog) spur.
function MiniGraph() {
  const stop = (x, y, ghost) => <circle key={`${x}-${y}`} cx={x} cy={y} r="9" fill="#FBF8F1" stroke={ghost ? '#A8A091' : '#16171B'} strokeWidth="3.5" strokeDasharray={ghost ? '3 3' : undefined} />;
  return (
    <svg viewBox="0 0 360 220" className="absolute inset-0 m-auto w-[88%] h-auto" aria-hidden="true">
      <path d="M20 70 H340" stroke="#1D5FC9" strokeWidth="11" strokeLinecap="round" />
      <path d="M90 70 L150 130 H230 L290 70" stroke="#DB3026" strokeWidth="11" fill="none" strokeLinejoin="round" />
      <path d="M150 130 L195 180 H250" stroke="#A8A091" strokeWidth="4" strokeDasharray="1 9" strokeLinecap="round" fill="none" />
      {[30, 90, 150, 210].map((x) => stop(x, 70))}
      {[150, 230].map((x) => stop(x, 130))}
      {[250].map((x) => stop(x, 180, true))}
      <rect x="276" y="58" width="28" height="24" rx="12" fill="#FBF8F1" stroke="#16171B" strokeWidth="4" />
      <circle cx="290" cy="70" r="20" fill="none" stroke="#DB3026" strokeWidth="2.5" />
      <g transform="translate(290 28)"><rect x="-34" y="-11" width="68" height="22" rx="4" fill="#16171B" /><text y="5" textAnchor="middle" fontFamily="monospace" fontSize="12" fontWeight="700" fill="#fff">main</text></g>
      <g transform="translate(230 100)"><rect x="-24" y="-11" width="48" height="22" rx="4" fill="#DB3026" stroke="#16171B" strokeWidth="1.5" /><text y="5" textAnchor="middle" fontFamily="monospace" fontSize="12" fontWeight="700" fill="#fff">lab</text></g>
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
        className="relative overflow-hidden border-[3px] border-[#16171B] bg-[#F3EEE3] text-[#16171B] grid lg:grid-cols-[1.1fr_1fr] shadow-[6px_6px_0_#16171B]"
      >
        <div className="p-8 md:p-12 flex flex-col">
          <div className="flex items-center gap-3 mb-8 text-xs font-bold uppercase tracking-widest">
            <span className="bg-[#DB3026] text-white px-2 py-0.5">Git</span>
            <span className="text-[#6F6A5F]">Beginner to advanced · {ALL_LEVELS.length} missions · {CHAPTERS.length} eras</span>
          </div>
          <h2 className="text-4xl md:text-6xl font-black uppercase tracking-tighter leading-none">Timeline Breach</h2>
          <p className="mt-6 text-lg leading-relaxed text-[#3B3C42] max-w-xl">
            The Revisionist is rewriting history one commit at a time. As the newest agent of the Chronology Bureau, you run the Bureau's time network: branches are lines, commits are stations, and every tap or drag on the map writes the real Git command. From your first commit to re-laying history with interactive rebase.
          </p>
          <ul className="mt-8 grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm text-[#3B3C42]">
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
            <Link to="/learn-skill/git" className="inline-flex items-center gap-2 bg-[#DB3026] hover:bg-[#E85A4F] text-white border-2 border-[#16171B] shadow-[3px_3px_0_#16171B] px-6 py-3.5 font-bold transition-colors">
              {git?.solved ? 'Back to the Bureau' : 'Repair the timeline'} <ArrowUpRight className="w-4 h-4" />
            </Link>
            {git && (
              <span className="inline-flex items-center gap-4 text-sm text-[#6F6A5F]">
                <span className="inline-flex items-center gap-1.5"><Trophy className="w-4 h-4 text-[#E8A400]" /> {git.rank}</span>
                <span className="inline-flex items-center gap-1.5"><Star className="w-4 h-4 text-[#E8A400]" /> {git.stars}</span>
                <span>{git.solved}/{ALL_LEVELS.length} missions</span>
              </span>
            )}
          </div>
        </div>
        <div className="relative min-h-[320px] border-t-[3px] lg:border-t-0 lg:border-l-[3px] border-[#16171B] bg-[#FBF8F1] bg-[radial-gradient(circle,#DED6C4_1px,transparent_1.3px)] bg-[length:22px_22px]">
          <MiniGraph />
        </div>
      </motion.article>
    </section>
  );
}
