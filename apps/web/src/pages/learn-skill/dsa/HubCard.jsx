import React from 'react';
import { STORAGE_KEY, rankFor } from './state/progress.js';
import { ALL_ROOMS, DEPTHS } from './data/depths.js';
import Foe from './components/Foe.jsx';
import { HubFrame, CardLink, useSaved } from '../hub/HubFrame.jsx';

// Depths of Log N on the /learn-skill hub: a torch-lit stone hall, the
// guardians waiting on the flagstones, and a depth gauge down the side.
const gothic = { fontFamily: "'Pirata One', Georgia, serif" };

function Torch({ side }) {
  return (
    <div aria-hidden="true" className={`absolute top-24 ${side === 'l' ? 'left-5' : 'right-5'} flex flex-col items-center`}>
      <div className="absolute -top-28 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(255,138,61,0.35),transparent_65%)] dsa-glow" />
      <div className="dsa-flame relative h-9 w-5 rounded-[50%_50%_45%_45%/65%_65%_35%_35%] bg-[radial-gradient(ellipse_at_50%_80%,#FFF3B0,#FFB347_45%,#FF5E1A_80%)] shadow-[0_0_24px_8px_rgba(255,120,40,0.55)]" />
      <div className="h-3 w-7 rounded-sm bg-[#4a3424]" />
      <div className="h-12 w-2 bg-[#2e2017]" />
    </div>
  );
}

export default function DsaHubCard({ className = '' }) {
  const p = useSaved(STORAGE_KEY, 'rooms', 'cleared', rankFor);
  return (
    <HubFrame id="world-dsa" className={`bg-[#100c0a] text-[#F1E6D6] min-h-[560px] ${className}`}>
      <CardLink to="/learn-skill/dsa" label={`Play Depths of Log N, the data structures and algorithms dungeon${p ? `. ${p.done} of ${ALL_ROOMS.length} rooms cleared` : ''}`} />
      <style>{`
        @keyframes dsa-flick { 0%,100% { transform: scale(1,1) rotate(-2deg) } 25% { transform: scale(.92,1.08) rotate(2deg) } 50% { transform: scale(1.06,.94) rotate(-1deg) } 75% { transform: scale(.96,1.05) rotate(3deg) } }
        @keyframes dsa-glow { 0%,100% { opacity: .85 } 40% { opacity: 1 } 60% { opacity: .7 } }
        @keyframes dsa-bob { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-6px) } }
        .dsa-flame { animation: dsa-flick .5s ease-in-out infinite; transform-origin: 50% 100%; }
        .dsa-glow { animation: dsa-glow 1.3s ease-in-out infinite; }
        .dsa-bob { animation: dsa-bob 2.6s ease-in-out infinite; }
      `}</style>
      {/* stone wall, flagstone floor */}
      <div aria-hidden="true" className="absolute inset-0 [background-image:linear-gradient(#0c0907_2px,transparent_2px),linear-gradient(90deg,#0c0907_2px,transparent_2px),linear-gradient(90deg,#0c0907_2px,transparent_2px)] [background-size:100%_34px,68px_68px,68px_68px] [background-position:0_0,0_0,34px_34px] bg-[#241b16] opacity-90" />
      <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_35%,transparent_20%,rgba(8,5,4,0.9)_75%)]" />
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-36 bg-[linear-gradient(180deg,transparent,#0a0706_35%)] [mask-image:linear-gradient(180deg,transparent,black_30%)]" />
      <Torch side="l" />
      <Torch side="r" />

      <div className="relative z-10 flex h-full flex-col items-center px-6 pt-8 pb-6 sm:px-14 text-center">
        <div className="text-[11px] uppercase tracking-[0.35em] text-[#B3A390]">Data structures & algorithms</div>
        <h2 className="mt-2 text-6xl sm:text-7xl leading-[0.9] text-[#FFB067] [text-shadow:0_2px_0_#3a1d08,0_0_30px_rgba(255,138,61,0.45)]" style={gothic}>Depths of Log&nbsp;N</h2>
        <p className="mt-4 max-w-[40ch] text-[15px] leading-relaxed text-[#E3D5C1]">
          Every monster is a puzzle. Pick the right structure, make the right moves, and fight down {DEPTHS.length} depths to The Brute, who solves everything by trying everything.
        </p>

        <div className="mt-auto flex items-end justify-center gap-1 sm:gap-3 pt-4">
          <div className="dsa-bob" style={{ animationDelay: '0.3s' }}><Foe foe={{ body: 'slime', hue: 140 }} size={96} /></div>
          <div className="dsa-bob"><Foe foe={{ body: 'golem', hue: 0, horns: true }} boss size={170} /></div>
          <div className="dsa-bob" style={{ animationDelay: '0.8s' }}><Foe foe={{ body: 'ghost', hue: 275 }} size={96} /></div>
        </div>
        <div aria-hidden="true" className="h-3 w-3/4 rounded-[50%] bg-black/60 blur-md -mt-3" />

        <div className="mt-5 flex flex-wrap items-center justify-center gap-4">
          <span className="inline-flex items-center gap-2 border-y-2 border-[#FF8A3D] bg-[linear-gradient(180deg,#3a2a20,#1d1410)] px-7 py-2.5 text-2xl text-[#FFB067] shadow-[0_0_24px_-6px_rgba(255,138,61,0.6)] transition-transform group-hover/card:translate-y-0.5" style={gothic}>
            {p?.done ? 'Back into the dark' : 'Descend'} ↓
          </span>
          <span className="text-sm text-[#B3A390]">{p ? `${p.rank} · ${p.done}/${ALL_ROOMS.length} rooms · ${p.stars}★` : `${ALL_ROOMS.length} rooms · arrays to DP`}</span>
        </div>
      </div>
    </HubFrame>
  );
}
