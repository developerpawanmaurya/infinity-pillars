import React from 'react';
import { STORAGE_KEY, rankFor } from './state/progress.js';
import { ALL_TRIALS, FLOORS } from './data/floors.js';
import { HubFrame, CardLink, useSaved } from '../hub/HubFrame.jsx';

// The Alchemist's Tower on the /learn-skill hub: a dark tower under the stars
// whose floors light up one by one, the way the player relights them.
const cinzel = { fontFamily: "'Cinzel', Georgia, serif" };
const cormorant = { fontFamily: "'Cormorant Garamond', Georgia, serif" };

// Fixed pseudo-random stars so the sky is the same on every render.
const STARS = Array.from({ length: 46 }, (_, i) => ({
  x: (i * 73.3) % 100,
  y: (i * 41.7) % 58,
  r: i % 7 === 0 ? 1.6 : i % 3 === 0 ? 1.1 : 0.7,
  d: (i * 0.37) % 4,
}));

function Tower({ floors }) {
  const n = floors.length;
  return (
    <svg viewBox="0 0 220 360" className="h-full w-auto overflow-visible" aria-hidden="true">
      <defs>
        <filter id="atwglow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="3.2" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        <linearGradient id="atwstone" x1="0" x2="1"><stop offset="0" stopColor="#1a1533" /><stop offset="0.55" stopColor="#2a2350" /><stop offset="1" stopColor="#151129" /></linearGradient>
      </defs>
      <path d="M78 70 L110 8 L142 70 Z" fill="#231d44" stroke="#4b4280" strokeWidth="1.2" />
      <circle cx="110" cy="8" r="3" fill="#F5C76B" filter="url(#atwglow)" className="atw-tip" />
      {floors.map((f, i) => {
        const y = 70 + i * (270 / n);
        const h = 270 / n;
        const w = 64 + i * 3.2;
        const x = 110 - w / 2;
        const lvl = n - i; // floor number, 1 at the bottom
        return (
          <g key={f.id || i}>
            <rect x={x} y={y} width={w} height={h} fill="url(#atwstone)" stroke="#3b3366" strokeWidth="0.8" />
            {[0.3, 0.7].map((k) => (
              <rect key={k} x={x + w * k - 4} y={y + h * 0.28} width="8" height={h * 0.48} rx="4"
                fill={f.color} className="atw-win" filter="url(#atwglow)"
                style={{ animationDelay: `${(lvl - 1) * 0.45}s`, '--atw-c': f.color }} />
            ))}
          </g>
        );
      })}
      <rect x="66" y="340" width="88" height="10" fill="#120e25" stroke="#3b3366" strokeWidth="0.8" />
      <path d="M100 340 v-14 a10 10 0 0 1 20 0 v14z" fill="#F5C76B" opacity="0.85" filter="url(#atwglow)" />
    </svg>
  );
}

export default function PythonHubCard({ className = '' }) {
  const p = useSaved(STORAGE_KEY, 'trials', 'solved', rankFor);
  return (
    <HubFrame id="world-python" className={`text-[#EDE7FF] min-h-[640px] bg-[linear-gradient(180deg,#07051a_0%,#1b1145_55%,#2d1a52_100%)] ${className}`}>
      <CardLink to="/learn-skill/python" label={`Play The Alchemist's Tower, the Python game${p ? `. ${p.done} of ${ALL_TRIALS.length} trials solved` : ''}`} />
      <style>{`
        @keyframes atw-lit { 0%, 8% { fill: #2a2450; opacity: .55 } 14%, 82% { fill: var(--atw-c); opacity: 1 } 92%, 100% { fill: #2a2450; opacity: .55 } }
        @keyframes atw-tw { 0%, 100% { opacity: .25 } 50% { opacity: 1 } }
        @keyframes atw-float { 0%, 100% { transform: translateY(0) rotate(-3deg) } 50% { transform: translateY(-8px) rotate(-1deg) } }
        .atw-win { animation: atw-lit 9s ease-in-out infinite; }
        .atw-star { animation: atw-tw 3.5s ease-in-out infinite; }
        .atw-scroll { animation: atw-float 6s ease-in-out infinite; }
      `}</style>
      <svg className="absolute inset-0 h-full w-full" aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 100 100">
        {STARS.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r * 0.22} fill="#fff" className="atw-star" style={{ animationDelay: `${s.d}s` }} />)}
      </svg>
      <div aria-hidden="true" className="absolute right-6 top-[44%] h-12 w-12 rounded-full bg-[#F6E7B8] shadow-[0_0_60px_10px_rgba(246,231,184,0.25)]">
        <div className="absolute left-3 -top-1 h-12 w-12 rounded-full bg-[#150d36]" />
      </div>
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-40 bg-[radial-gradient(ellipse_at_50%_100%,rgba(245,199,107,0.22),transparent_70%)]" />

      <div className="relative z-10 flex h-full flex-col items-center p-6 sm:p-8 text-center">
        <div className="text-[11px] uppercase tracking-[0.35em] text-[#A49CC9]" style={cinzel}>Python · {FLOORS.length} floors</div>
        <h2 className="mt-4 text-[2.15rem] sm:text-[2.6rem] leading-[1] font-black text-[#F5E3B5] [text-shadow:0_0_30px_rgba(245,199,107,0.35)]" style={cinzel}>The Alchemist's Tower</h2>
        <p className="mt-3 text-lg leading-snug text-[#d8d0f0] max-w-[30ch] italic" style={cormorant}>
          The Archmage is gone and her tower has gone dark. Relight it floor by floor, one spell of real Python at a time.
        </p>

        <div className="relative mt-4 flex-1 min-h-[250px] w-full flex justify-center">
          <div className="h-full max-h-[310px] translate-x-6"><Tower floors={FLOORS} /></div>
          <div className="atw-scroll absolute left-0 top-2 rounded-sm border border-[#F5C76B]/50 bg-[#120c2a]/90 px-3 py-2 text-left font-mono text-[11.5px] leading-5 text-[#d8d0f0] shadow-[0_0_30px_-6px_rgba(245,199,107,0.5)]">
            <div><span className="text-[#C792EA]">for</span> floor <span className="text-[#C792EA]">in</span> tower:</div>
            <div className="pl-4">floor.<span className="text-[#F5C76B]">light</span>()</div>
          </div>
        </div>

        <span className="mt-4 inline-flex items-center gap-3 border border-[#F5C76B] px-6 py-3 text-[13px] font-bold tracking-[0.2em] uppercase text-[#F5C76B] transition-colors group-hover/card:bg-[#F5C76B] group-hover/card:text-[#1B1206]" style={cinzel}>
          {p?.done ? 'Return to the tower' : 'Climb the tower'}
        </span>
        <div className="mt-3 text-sm italic text-[#A49CC9]" style={cormorant}>
          {p ? `${p.rank} · ${p.done} of ${ALL_TRIALS.length} spells cast · ${p.stars}★` : `${ALL_TRIALS.length} trials, from print() to async`}
        </div>
      </div>
    </HubFrame>
  );
}
