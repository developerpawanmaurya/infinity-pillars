import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowUpRight, Trophy, Star } from 'lucide-react';
import { STORAGE_KEY, rankFor } from './state/progress.js';
import { ALL_ROOMS, DEPTHS } from './data/depths.js';
import Foe from './components/Foe.jsx';

// The Depths of Log N card on the /learn-skill hub. It lives beside the game
// so the hub page only needs one import and one line.
function useDsaProgress() {
  return useMemo(() => {
    try {
      const p = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (!p) return null;
      const rooms = Object.values(p.rooms || {});
      return { cleared: rooms.filter((r) => r.cleared).length, stars: rooms.reduce((s, r) => s + (r.stars || 0), 0), rank: rankFor(p.xp || 0).rank.name };
    } catch {
      return null;
    }
  }, []);
}

export default function DsaHubCard() {
  const g = useDsaProgress();
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10">
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=EB+Garamond:ital@0;1&family=UnifrakturMaguntia&display=swap" />
      <motion.article
        initial={{ opacity: 0, y: 32 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.3 }}
        className="relative overflow-hidden border border-[#B99A64] bg-[#EFE4CB] text-[#2A1D14] grid lg:grid-cols-[1.1fr_1fr] shadow-[inset_0_0_60px_rgba(120,78,30,0.28)]"
        style={{ fontFamily: "'EB Garamond', Georgia, serif" }}
      >
        <div className="p-8 md:p-12 flex flex-col">
          <div className="flex items-center gap-3 mb-8 text-xs font-bold uppercase tracking-widest">
            <span className="text-[#A3311E]">Data structures and algorithms</span>
            <span className="text-[#7D6750]">Beginner to advanced · {ALL_ROOMS.length} rooms</span>
          </div>
          <h2 className="text-4xl md:text-6xl leading-none" style={{ fontFamily: "'UnifrakturMaguntia', 'IM Fell English', serif" }}>Depths of <span className="text-[#A3311E]">Log N</span></h2>
          <p className="mt-6 text-lg leading-relaxed text-[#4E3C2D] max-w-xl">
            A delver's field journal of {DEPTHS.length} depths. Every monster is a hands-on trial: ink the strikes of a nested loop, cleave a wraith in half until log n is obvious, sift a heap, run a stack, pay a cursed purse, chase a hare round a cycle. No quizzes. All the way down to The Brute, who solves everything by trying everything.
          </p>
          <ul className="mt-8 grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm text-[#4E3C2D] italic">
            <li>· Arrays and Big-O</li>
            <li>· Stacks, queues, hash maps</li>
            <li>· Sorting and binary search</li>
            <li>· Linked lists and trees</li>
            <li>· Heaps and priority queues</li>
            <li>· BFS, DFS, topological sort</li>
            <li>· Dijkstra and spanning trees</li>
            <li>· Dynamic programming</li>
          </ul>
          <div className="mt-10 flex flex-wrap items-center gap-4">
            <Link to="/learn-skill/dsa" className="inline-flex items-center gap-2 bg-[#A3311E] hover:bg-[#C4492E] text-[#FBEFD9] px-6 py-3.5 font-bold transition-colors shadow-[2px_2px_0_#5E1A0E]">
              {g?.cleared ? 'Back into the dungeon' : 'Descend'} <ArrowUpRight className="w-4 h-4" />
            </Link>
            {g && (
              <span className="inline-flex items-center gap-4 text-sm text-[#7D6750]">
                <span className="inline-flex items-center gap-1.5"><Trophy className="w-4 h-4 text-[#B8892E]" /> {g.rank}</span>
                <span className="inline-flex items-center gap-1.5"><Star className="w-4 h-4 text-[#B8892E]" /> {g.stars}</span>
                <span>{g.cleared}/{ALL_ROOMS.length} rooms</span>
              </span>
            )}
          </div>
        </div>
        <div className="relative min-h-[320px] border-t lg:border-t-0 lg:border-l border-[#B99A64] m-4 lg:m-6 outline outline-1 outline-[#2A1D14] outline-offset-4 bg-[repeating-linear-gradient(0deg,rgba(42,29,20,0.16)_0_1px,transparent_1px_7px)] flex items-end justify-center gap-2 pb-10">
          <Foe foe={{ body: 'slime', hue: 140 }} size={110} />
          <Foe foe={{ body: 'golem', hue: 0, horns: true }} boss size={190} />
          <Foe foe={{ body: 'ghost', hue: 275 }} size={110} />
        </div>
      </motion.article>
    </section>
  );
}
