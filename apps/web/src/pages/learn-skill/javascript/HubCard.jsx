import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowUpRight, Trophy, Star } from 'lucide-react';
import { STORAGE_KEY, rankFor } from './state/progress.js';
import { ALL_LEVELS, SHOPS } from './data/shops.js';

// The Byte Street card on the /learn-skill hub. It lives beside the game so the
// hub page only needs one import and one line.
function useJsProgress() {
  return useMemo(() => {
    try {
      const p = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (!p) return null;
      const levels = Object.values(p.levels || {});
      return { solved: levels.filter((t) => t.solved).length, stars: levels.reduce((s, t) => s + (t.stars || 0), 0), rank: rankFor(p.xp || 0).rank.name };
    } catch {
      return null;
    }
  }, []);
}

function MiniStreet() {
  return (
    <div className="absolute inset-0 flex items-end justify-center gap-2 px-6 pb-10" aria-hidden="true">
      {SHOPS.slice(0, 5).map((s, i) => {
        const lit = i < 2;
        return (
          <div key={s.id} className="flex flex-col items-center" style={{ width: 70 }}>
            <div className="w-full text-center text-[10px] font-bold uppercase tracking-wider py-1 border truncate" style={{ color: lit ? s.color : '#4b4f7a', borderColor: lit ? s.color : '#2c2f5c', textShadow: lit ? `0 0 8px ${s.color}` : 'none', boxShadow: lit ? `0 0 12px ${s.color}55` : 'none' }}>{s.name}</div>
            <div className="w-full" style={{ height: 10, background: `repeating-linear-gradient(90deg, ${lit ? s.color : '#2c2f5c'} 0 8px, #11132a 8px 16px)` }} />
            <div className="w-full flex items-center justify-center font-mono text-[10px]" style={{ height: 90 + (i % 2) * 24, background: '#15172f', border: '1px solid #2c2f5c', color: lit ? '#7CFF4F' : '#FF5C7A' }}>
              <span style={{ fontSize: 22 }}>{s.emoji}</span>
            </div>
            <div className="mt-1 font-mono text-[9px]" style={{ color: lit ? '#7CFF4F' : '#FF5C7A' }}>{lit ? 'OPEN' : 'ERR'}</div>
          </div>
        );
      })}
    </div>
  );
}

export default function JavaScriptHubCard() {
  const js = useJsProgress();
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10">
      <motion.article
        initial={{ opacity: 0, y: 32 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.3 }}
        className="relative overflow-hidden border border-border bg-[#0A0B1A] text-[#E6E8FF] grid lg:grid-cols-[1.1fr_1fr]"
      >
        <div className="p-8 md:p-12 flex flex-col">
          <div className="flex items-center gap-3 mb-8 text-xs font-bold uppercase tracking-widest">
            <span className="text-[#FFE14F]">JavaScript</span>
            <span className="text-[#9AA0D6]">Beginner to advanced · {ALL_LEVELS.length} repairs</span>
          </div>
          <h2 className="text-4xl md:text-6xl font-bold tracking-tighter leading-none">Byte Street</h2>
          <p className="mt-6 text-lg leading-relaxed text-[#c9ccf2] max-w-xl">
            A glitch scrambled every website on a neon street of tiny shops. Fix them with real JavaScript on their real pages, and watch each storefront light back up, from your first console.log to async dashboards, classes and a reactive store.
          </p>
          <ul className="mt-8 grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm text-[#c9ccf2]">
            <li>· Variables, strings, functions</li>
            <li>· Conditions and loops</li>
            <li>· Arrays and objects</li>
            <li>· The DOM and events</li>
            <li>· map, filter, reduce</li>
            <li>· Promises, async/await, fetch</li>
            <li>· Classes and private fields</li>
            <li>· Closures, debounce, the event loop</li>
          </ul>
          <div className="mt-10 flex flex-wrap items-center gap-4">
            <Link to="/learn-skill/javascript" className="inline-flex items-center gap-2 bg-[#FFE14F] hover:bg-[#fff07a] text-[#17140a] px-6 py-3.5 font-bold transition-colors">
              {js?.solved ? 'Back to Byte Street' : 'Start fixing'} <ArrowUpRight className="w-4 h-4" />
            </Link>
            {js && (
              <span className="inline-flex items-center gap-4 text-sm text-[#9AA0D6]">
                <span className="inline-flex items-center gap-1.5"><Trophy className="w-4 h-4 text-[#FFE14F]" /> {js.rank}</span>
                <span className="inline-flex items-center gap-1.5"><Star className="w-4 h-4 text-[#FFE14F]" /> {js.stars}</span>
                <span>{js.solved}/{ALL_LEVELS.length} repairs</span>
              </span>
            )}
          </div>
        </div>
        <div className="relative min-h-[320px] border-t lg:border-t-0 lg:border-l border-[#2c2f5c] bg-[radial-gradient(ellipse_at_50%_0%,rgba(255,79,216,0.18),transparent_60%),radial-gradient(ellipse_at_50%_100%,rgba(125,249,255,0.14),transparent_55%)]">
          <MiniStreet />
        </div>
      </motion.article>
    </section>
  );
}
