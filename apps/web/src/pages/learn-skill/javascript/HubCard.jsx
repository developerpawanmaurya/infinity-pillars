import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowUpRight, Trophy, Star } from 'lucide-react';
import { STORAGE_KEY, rankFor } from './state/progress.js';
import { ALL_LEVELS, SHOPS } from './data/shops.js';
import { Facade } from './components/art.jsx';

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
    <div className="absolute inset-x-0 bottom-8 flex items-end justify-center gap-1 px-4" aria-hidden="true">
      {SHOPS.slice(0, 5).map((s, i) => (
        <div key={s.id} style={{ width: 150, flex: '0 1 150px' }}>
          <Facade shop={s} state={i < 2 ? 'fixed' : i < 4 ? 'broken' : 'locked'} solved={i < 2 ? 5 : i === 2 ? 2 : 0} uid={`hub-${s.id}`} />
        </div>
      ))}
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
        className="relative overflow-hidden border-[3px] border-[#1d1a2b] bg-[#f4ecdc] text-[#1d1a2b] grid lg:grid-cols-[1.1fr_1fr] shadow-[8px_8px_0_#1d1a2b]"
      >
        <div className="p-8 md:p-12 flex flex-col">
          <div className="flex items-center gap-3 mb-8 text-xs font-bold uppercase tracking-widest">
            <span className="bg-[#ff48b0] border-2 border-[#1d1a2b] px-2 py-0.5">JavaScript</span>
            <span className="text-[#5f5873]">Beginner to advanced · {ALL_LEVELS.length} repairs</span>
          </div>
          <h2 className="text-4xl md:text-6xl font-extrabold tracking-tighter leading-none" style={{ textShadow: '3px 2px 0 rgba(255,72,176,0.8)' }}>Byte Street</h2>
          <p className="mt-6 text-lg leading-relaxed text-[#3b3650] max-w-xl">
            The Glitch let bugs loose on every website of a hand-printed street of tiny shops. Squash them with real JavaScript on each shop's live page, pick elements right off the page, and watch the shutters roll up, from your first console.log to async dashboards, classes and a reactive store.
          </p>
          <ul className="mt-8 grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm text-[#3b3650]">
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
            <Link to="/learn-skill/javascript" className="inline-flex items-center gap-2 bg-[#ff48b0] hover:bg-[#ff63bd] text-[#1d1a2b] border-[3px] border-[#1d1a2b] shadow-[4px_4px_0_#1d1a2b] px-6 py-3.5 font-bold transition-colors">
              {js?.solved ? 'Back to Byte Street' : 'Start fixing'} <ArrowUpRight className="w-4 h-4" />
            </Link>
            {js && (
              <span className="inline-flex items-center gap-4 text-sm text-[#5f5873]">
                <span className="inline-flex items-center gap-1.5"><Trophy className="w-4 h-4 text-[#1d1a2b]" /> {js.rank}</span>
                <span className="inline-flex items-center gap-1.5"><Star className="w-4 h-4 text-[#1d1a2b]" /> {js.stars}</span>
                <span>{js.solved}/{ALL_LEVELS.length} repairs</span>
              </span>
            )}
          </div>
        </div>
        <div className="relative min-h-[320px] border-t-[3px] lg:border-t-0 lg:border-l-[3px] border-[#1d1a2b] bg-[#fbf4e4] bg-[radial-gradient(circle,rgba(0,120,191,0.16)_1.3px,transparent_1.6px)] bg-[length:9px_9px]">
          <MiniStreet />
        </div>
      </motion.article>
    </section>
  );
}
