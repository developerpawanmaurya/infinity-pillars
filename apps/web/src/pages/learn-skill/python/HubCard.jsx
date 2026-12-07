import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowUpRight, Trophy, Star } from 'lucide-react';
import { STORAGE_KEY, rankFor } from './state/progress.js';
import { ALL_TRIALS, FLOORS } from './data/floors.js';

// The Alchemist's Tower card on the /learn-skill hub. It lives here, beside the
// game, so the hub page only needs one import and one line.
function usePythonProgress() {
  return useMemo(() => {
    try {
      const p = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (!p) return null;
      const trials = Object.values(p.trials || {});
      return { solved: trials.filter((t) => t.solved).length, stars: trials.reduce((s, t) => s + (t.stars || 0), 0), rank: rankFor(p.xp || 0).rank.name };
    } catch {
      return null;
    }
  }, []);
}

function MiniTower() {
  const colors = FLOORS.map((f) => f.color);
  return (
    <svg viewBox="0 0 220 300" className="absolute inset-0 m-auto h-[86%] w-auto" aria-hidden="true">
      <defs>
        <filter id="hubglow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      </defs>
      <circle cx="182" cy="34" r="16" fill="#E9C46A" stroke="#2B1D12" />
      <circle cx="189" cy="30" r="14" fill="#F1E6CF" />
      <path d="M70 58 a40 40 0 0 1 80 0 z" fill="#E8DCC0" stroke="#2B1D12" />
      <path d="M108 30 l26 -20 l4 5 l-26 19 z" fill="#B8862B" stroke="#2B1D12" />
      {colors.map((c, i) => {
        const n = colors.length - i;
        const w = 120 - (n - 1) * 4;
        const x = 110 - w / 2;
        const y = 58 + i * 21;
        const lit = n <= 4;
        return (
          <g key={c}>
            <rect x={x} y={y} width={w} height="21" fill={lit ? c : "#E2D3B0"} fillOpacity={lit ? 0.35 : 1} stroke="#2B1D12" />
            {[0, 1, 2].map((k) => (
              <rect key={k} x={x + (w / 4) * (k + 1) - 4} y={y + 6} width="8" height="10" rx="4" fill={lit ? '#F5D78A' : '#CFC1A0'} stroke="#2B1D12" strokeWidth="0.8" />
            ))}
          </g>
        );
      })}
    </svg>
  );
}

export default function PythonHubCard() {
  const py = usePythonProgress();
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10">
      <motion.article
        initial={{ opacity: 0, y: 32 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.25 }}
        className="relative overflow-hidden border-2 border-[#2B1D12] bg-[#F8F1E1] text-[#2B1D12] grid lg:grid-cols-[1.1fr_1fr]"
      >
        <div className="p-8 md:p-12 flex flex-col">
          <div className="flex items-center gap-3 mb-8 text-xs font-bold uppercase tracking-widest">
            <span className="text-[#C2412D]">Python</span>
            <span className="text-[#8A7356]">Beginner to advanced · {ALL_TRIALS.length} trials</span>
          </div>
          <h2 className="text-4xl md:text-6xl tracking-tight leading-none" style={{ fontFamily: "'IM Fell English', Georgia, serif" }}>The Alchemist's Tower</h2>
          <p className="mt-6 text-lg leading-relaxed text-[#5A4430] max-w-xl">
            The Archmage has vanished and a grey silence has snuffed out every light in her tower. Write real Python spells for the customers of its eleven floors, watch every variable appear on the shelf as your spell runs, running right in your browser, from your first print() to async magic in the Observatory.
          </p>
          <ul className="mt-8 grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm text-[#5A4430]">
            <li>· print, variables, strings</li>
            <li>· if/elif, loops, break</li>
            <li>· Lists, tuples, dicts, sets</li>
            <li>· Functions, *args, recursion</li>
            <li>· Classes, inheritance, properties</li>
            <li>· Comprehensions and exceptions</li>
            <li>· Generators and iterators</li>
            <li>· Decorators and async/await</li>
          </ul>
          <div className="mt-10 flex flex-wrap items-center gap-4">
            <Link to="/learn-skill/python" className="inline-flex items-center gap-2 bg-[#C2412D] hover:bg-[#d24c36] text-[#FFF6E6] border-2 border-[#2B1D12] shadow-[3px_4px_0_#2B1D12] px-6 py-3.5 font-bold transition-colors">
              {py?.solved ? 'Back to the tower' : 'Climb the tower'} <ArrowUpRight className="w-4 h-4" />
            </Link>
            {py && (
              <span className="inline-flex items-center gap-4 text-sm text-[#8A7356]">
                <span className="inline-flex items-center gap-1.5"><Trophy className="w-4 h-4 text-[#B8862B]" /> {py.rank}</span>
                <span className="inline-flex items-center gap-1.5"><Star className="w-4 h-4 text-[#B8862B]" /> {py.stars}</span>
                <span>{py.solved}/{ALL_TRIALS.length} trials</span>
              </span>
            )}
          </div>
        </div>
        <div className="relative min-h-[320px] border-t lg:border-t-0 lg:border-l border-[#2B1D12] bg-[#F1E6CF]">
          <MiniTower />
        </div>
      </motion.article>
    </section>
  );
}
