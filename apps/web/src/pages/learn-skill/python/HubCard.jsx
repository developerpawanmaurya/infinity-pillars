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
      <circle cx="182" cy="34" r="16" fill="#F6E7B8" opacity="0.9" />
      <circle cx="189" cy="30" r="14" fill="#100C24" />
      <path d="M70 58 a40 40 0 0 1 80 0 z" fill="#2c2550" stroke="#4b4268" />
      <path d="M108 30 l26 -20 l4 5 l-26 19 z" fill="#6b5f9e" />
      {colors.map((c, i) => {
        const n = colors.length - i;
        const w = 120 - (n - 1) * 4;
        const x = 110 - w / 2;
        const y = 58 + i * 21;
        const lit = n <= 4;
        return (
          <g key={c}>
            <rect x={x} y={y} width={w} height="21" fill="#1f1a3c" stroke="#3b3355" />
            {[0, 1, 2].map((k) => (
              <rect key={k} x={x + (w / 4) * (k + 1) - 4} y={y + 6} width="8" height="10" rx="4" fill={lit ? c : '#2a2450'} filter={lit ? 'url(#hubglow)' : undefined} />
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
        className="relative overflow-hidden border border-border bg-[#0B0A1A] text-[#EDE7FF] grid lg:grid-cols-[1.1fr_1fr]"
      >
        <div className="p-8 md:p-12 flex flex-col">
          <div className="flex items-center gap-3 mb-8 text-xs font-bold uppercase tracking-widest">
            <span className="text-[#F5C76B]">Python</span>
            <span className="text-[#A49CC9]">Beginner to advanced · {ALL_TRIALS.length} trials</span>
          </div>
          <h2 className="text-4xl md:text-6xl font-bold tracking-tighter leading-none">The Alchemist's Tower</h2>
          <p className="mt-6 text-lg leading-relaxed text-[#d8d0f0] max-w-xl">
            The Archmage has vanished and a grey silence has snuffed out every light in her tower. Relight its eleven floors by casting spells in real Python, running right in your browser, from your first print() to async magic in the Observatory.
          </p>
          <ul className="mt-8 grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm text-[#d8d0f0]">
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
            <Link to="/learn-skill/python" className="inline-flex items-center gap-2 bg-[#F5C76B] hover:bg-[#FFD88A] text-[#1B1206] px-6 py-3.5 font-bold transition-colors">
              {py?.solved ? 'Back to the tower' : 'Climb the tower'} <ArrowUpRight className="w-4 h-4" />
            </Link>
            {py && (
              <span className="inline-flex items-center gap-4 text-sm text-[#A49CC9]">
                <span className="inline-flex items-center gap-1.5"><Trophy className="w-4 h-4 text-[#F5C76B]" /> {py.rank}</span>
                <span className="inline-flex items-center gap-1.5"><Star className="w-4 h-4 text-[#F5C76B]" /> {py.stars}</span>
                <span>{py.solved}/{ALL_TRIALS.length} trials</span>
              </span>
            )}
          </div>
        </div>
        <div className="relative min-h-[320px] border-t lg:border-t-0 lg:border-l border-[#2E2752] bg-[radial-gradient(ellipse_at_50%_0%,rgba(124,58,237,0.28),transparent_60%),radial-gradient(ellipse_at_50%_100%,rgba(245,199,107,0.12),transparent_55%)]">
          <MiniTower />
        </div>
      </motion.article>
    </section>
  );
}
