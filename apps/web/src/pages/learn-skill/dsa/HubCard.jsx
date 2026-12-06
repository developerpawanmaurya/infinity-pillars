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
      <motion.article
        initial={{ opacity: 0, y: 32 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.3 }}
        className="relative overflow-hidden border border-border bg-[#0D0B0A] text-[#F1E6D6] grid lg:grid-cols-[1.1fr_1fr]"
      >
        <div className="p-8 md:p-12 flex flex-col">
          <div className="flex items-center gap-3 mb-8 text-xs font-bold uppercase tracking-widest">
            <span className="text-[#FF8A3D]">Data structures and algorithms</span>
            <span className="text-[#B3A390]">Beginner to advanced · {ALL_ROOMS.length} rooms</span>
          </div>
          <h2 className="text-4xl md:text-6xl font-bold tracking-tighter leading-none">Depths of Log N</h2>
          <p className="mt-6 text-lg leading-relaxed text-[#E3D5C1] max-w-xl">
            A dungeon crawler where every monster is a puzzle. Descend {DEPTHS.length} depths, pick the right data structure for each room, make the right moves and claim a relic from each guardian, all the way down to The Brute, who solves everything by trying everything.
          </p>
          <ul className="mt-8 grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm text-[#E3D5C1]">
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
            <Link to="/learn-skill/dsa" className="inline-flex items-center gap-2 bg-[#FF8A3D] hover:bg-[#FFA162] text-[#1E0D03] px-6 py-3.5 font-bold transition-colors">
              {g?.cleared ? 'Back into the dungeon' : 'Descend'} <ArrowUpRight className="w-4 h-4" />
            </Link>
            {g && (
              <span className="inline-flex items-center gap-4 text-sm text-[#B3A390]">
                <span className="inline-flex items-center gap-1.5"><Trophy className="w-4 h-4 text-[#F5C451]" /> {g.rank}</span>
                <span className="inline-flex items-center gap-1.5"><Star className="w-4 h-4 text-[#F5C451]" /> {g.stars}</span>
                <span>{g.cleared}/{ALL_ROOMS.length} rooms</span>
              </span>
            )}
          </div>
        </div>
        <div className="relative min-h-[320px] border-t lg:border-t-0 lg:border-l border-[#3A2F27] bg-[radial-gradient(ellipse_at_50%_100%,rgba(255,138,61,0.22),transparent_60%),repeating-linear-gradient(0deg,#15110F_0_38px,#1A1512_38px_40px)] flex items-end justify-center gap-2 pb-10">
          <Foe foe={{ body: 'slime', hue: 140 }} size={110} />
          <Foe foe={{ body: 'golem', hue: 0, horns: true }} boss size={190} />
          <Foe foe={{ body: 'ghost', hue: 275 }} size={110} />
        </div>
      </motion.article>
    </section>
  );
}
