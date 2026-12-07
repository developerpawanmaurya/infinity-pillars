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

const SLUG = 'inline-flex items-center justify-center h-11 min-w-[36px] px-3 pb-1 rounded-[3px] font-mono text-[17px] text-[#F3EBDA] bg-[linear-gradient(180deg,#575E66,#33383E_48%,#1D2024)] shadow-[inset_0_1px_0_rgba(255,255,255,.22),inset_0_-5px_0_rgba(0,0,0,.28),0_2px_0_#0e1012]';
const STICK = [['(', '#9BE3B9'], ['.', '#FF9E8E'], [')', '#9BE3B9'], ['\\1', '#FFC594']];

export default function RegexHubCard() {
  const rx = useRegexProgress();
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10">
      <motion.article
        initial={{ opacity: 0, y: 32 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.35 }}
        className="relative overflow-hidden border-2 border-[#1E1B18] bg-[#F1E9D7] text-[#1E1B18] grid lg:grid-cols-[1.1fr_1fr]"
      >
        <div className="absolute -right-24 -top-24 w-80 h-80 rounded-full bg-[#F4C23D] mix-blend-multiply opacity-80 pointer-events-none" aria-hidden="true" />
        <div className="relative p-8 md:p-12 flex flex-col">
          <div className="flex items-center gap-3 mb-8 text-xs font-bold uppercase tracking-widest">
            <span className="text-[#E2412E]">Regex</span>
            <span className="text-[#7D7366]">Beginner to advanced · {ALL_LEVELS.length} cards</span>
          </div>
          <h2 className="text-5xl md:text-7xl font-black tracking-tighter leading-none" style={{ fontFamily: 'Fraunces, Georgia, serif' }}>
            <span className="text-[#E2412E]" style={{ textShadow: '4px -2px 0 rgba(45,87,200,.75)' }}>Cipher</span> <i>Room</i>
          </h2>
          <p className="mt-6 text-lg leading-relaxed text-[#4A433B] max-w-xl">
            A spy ring hides orders in ordinary telegrams. In the back room of a print shop, set regular expressions by hand from a drawer of metal type, then pull the press to sort, ink and rewrite the intercepts, across eight drawers from Berlin to Station Zero.
          </p>
          <ul className="mt-8 grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm text-[#4A433B]">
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
            <Link to="/learn-skill/regex" className="inline-flex items-center gap-2 bg-[#E2412E] text-[#FFF8EF] border-2 border-[#1E1B18] shadow-[3px_3px_0_#1E1B18] hover:shadow-[5px_5px_0_#1E1B18] hover:-translate-x-0.5 hover:-translate-y-0.5 px-6 py-3.5 font-bold transition-all">
              {rx?.solved ? 'Back to the press' : 'Set your first pattern'} <ArrowUpRight className="w-4 h-4" />
            </Link>
            {rx && (
              <span className="inline-flex items-center gap-4 text-sm text-[#4A433B]">
                <span className="inline-flex items-center gap-1.5"><Trophy className="w-4 h-4 text-[#E2412E]" /> {rx.rank}</span>
                <span className="inline-flex items-center gap-1.5"><Star className="w-4 h-4 text-[#E2412E]" /> {rx.stars}</span>
                <span>{rx.solved}/{ALL_LEVELS.length} cards</span>
              </span>
            )}
          </div>
        </div>
        <div className="relative min-h-[320px] border-t-2 lg:border-t-0 lg:border-l-2 border-[#1E1B18] bg-[#6A4026] p-8 md:p-10 flex flex-col justify-center gap-5">
          <div className="bg-[#FFF6D9] p-4 font-mono text-[15px] tracking-wide shadow-md rotate-[-0.8deg]">TTHHEE  AARRCCHHIIVVIISSTT  IISS  IINN  PPRRAAGGUUEE</div>
          <div className="flex items-center gap-2 p-2.5 rounded-[5px] w-fit bg-[linear-gradient(180deg,#E7C77C,#B48A3C_40%,#7A5A22)] shadow-[0_3px_0_#4a360f]">
            {STICK.map(([t, c]) => <span key={t} className={SLUG} style={{ color: c }}>{t}</span>)}
            <span className="font-mono text-[#1E1B18] text-lg px-2">→</span>
            <span className={SLUG} style={{ color: '#FFC594' }}>$1</span>
          </div>
          <div className="bg-[#FBF6EA] p-4 font-mono text-xl tracking-widest shadow-md rotate-[0.6deg] relative">
            THE ARCHIVIST IS IN PRAGUE
            <span className="absolute -right-2 -top-4 rotate-[-9deg] border-[3px] border-double border-[#E2412E] text-[#E2412E] text-sm font-black uppercase px-2" style={{ fontFamily: 'Fraunces, Georgia, serif' }}>Decoded</span>
          </div>
        </div>
      </motion.article>
    </section>
  );
}
