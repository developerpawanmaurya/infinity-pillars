import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowUpRight, Trophy, Star } from 'lucide-react';
import { STORAGE_KEY, rankFor } from './state/progress.js';
import { ALL_LEVELS } from './data/ops.js';

// The Cipher Room card on the /learn-skill hub. It lives beside the game so
// the hub page needs only one import and one line.
function useRegexProgress() {
  return useMemo(() => {
    try {
      const p = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (!p) return null;
      const levels = Object.values(p.levels || {});
      return { solved: levels.filter((l) => l.solved).length, stars: levels.reduce((s, l) => s + (l.stars || 0), 0), rank: rankFor(p.xp || 0).rank.name };
    } catch {
      return null;
    }
  }, []);
}

export default function RegexHubCard() {
  const rx = useRegexProgress();
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10">
      <motion.article
        initial={{ opacity: 0, y: 32 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.35 }}
        className="relative overflow-hidden border border-border bg-[#030807] text-[#d8ffe9] grid lg:grid-cols-[1.1fr_1fr]"
      >
        <div className="p-8 md:p-12 flex flex-col">
          <div className="flex items-center gap-3 mb-8 text-xs font-bold uppercase tracking-widest">
            <span className="text-[#39FF88]">Regex</span>
            <span className="text-[#7fb79b]">Beginner to advanced · {ALL_LEVELS.length} intercepts</span>
          </div>
          <h2 className="text-4xl md:text-6xl font-bold tracking-tighter leading-none">Cipher Room</h2>
          <p className="mt-6 text-lg leading-relaxed text-[#c8ead8] max-w-xl">
            A network called HALCYON is hiding orders in the noise. From a listening station, crack intercepted messages with real regular expressions across eight operations, from Berlin to Station Zero, and find out who is running it.
          </p>
          <ul className="mt-8 grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm text-[#c8ead8]">
            <li>· Literals, classes, escapes</li>
            <li>· Quantifiers and \d \w \s</li>
            <li>· Anchors, \b and flags</li>
            <li>· Capture and named groups</li>
            <li>· Greedy vs lazy</li>
            <li>· Replace with $1 and \1</li>
            <li>· Lookahead and lookbehind</li>
            <li>· Unicode and backtracking traps</li>
          </ul>
          <div className="mt-10 flex flex-wrap items-center gap-4">
            <Link to="/learn-skill/regex" className="inline-flex items-center gap-2 bg-[#39FF88] hover:bg-[#7dffb0] text-[#02140b] px-6 py-3.5 font-bold transition-colors">
              {rx?.solved ? 'Back to the station' : 'Start listening'} <ArrowUpRight className="w-4 h-4" />
            </Link>
            {rx && (
              <span className="inline-flex items-center gap-4 text-sm text-[#7fb79b]">
                <span className="inline-flex items-center gap-1.5"><Trophy className="w-4 h-4 text-[#FFB000]" /> {rx.rank}</span>
                <span className="inline-flex items-center gap-1.5"><Star className="w-4 h-4 text-[#FFB000]" /> {rx.stars}</span>
                <span>{rx.solved}/{ALL_LEVELS.length} intercepts</span>
              </span>
            )}
          </div>
        </div>
        <div className="relative min-h-[320px] border-t lg:border-t-0 lg:border-l border-[#163a2a] bg-[radial-gradient(ellipse_at_50%_50%,rgba(57,255,136,0.14),transparent_65%)] font-mono">
          <div className="absolute inset-0 p-8 md:p-10 flex flex-col justify-center gap-4 text-[14px]">
            <div className="text-[11px] tracking-[0.2em] text-[#FF3B5C]">● INTERCEPT 6-6 · DOUBLE VISION</div>
            <div className="bg-[#020605] border border-[#22553e] p-4 text-[#7fb79b] break-all">TTHHEE  AARRCCHHIIVVIISSTT  IISS  IINN  PPRRAAGGUUEE</div>
            <div className="bg-[#020605] border border-[#39FF88] p-4 text-lg">
              <span className="text-[#7fb79b]">/</span><span className="text-white font-bold">(</span><span className="text-[#FF5FA2] font-bold">.</span><span className="text-white font-bold">)</span><span className="text-[#7CF0D0] font-bold underline">\1</span><span className="text-[#7fb79b]">/</span><span className="text-[#FFB000]">g</span>
              <span className="text-[#FFB000] ml-3">→ $1</span>
            </div>
            <div className="text-[#39FF88] text-xl tracking-widest" style={{ textShadow: '0 0 10px rgba(57,255,136,0.6)' }}>THE ARCHIVIST IS IN PRAGUE</div>
          </div>
        </div>
      </motion.article>
    </section>
  );
}
