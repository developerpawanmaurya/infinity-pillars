import React, { useEffect, useState } from 'react';
import { STORAGE_KEY, rankFor } from './state/progress.js';
import { ALL_LEVELS } from './data/ops.js';
import { HubFrame, CardLink, useSaved, useReducedMotion } from '../hub/HubFrame.jsx';

// Cipher Room on the /learn-skill hub: a listening station. The radar sweeps,
// the title decrypts itself, and a pattern lights up the hidden orders.
const tech = { fontFamily: "'Share Tech Mono', ui-monospace, monospace" };
const TITLE = 'CIPHER ROOM';
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&@$';

function useDecrypt(reduced) {
  const [text, setText] = useState(TITLE);
  useEffect(() => {
    if (reduced) return undefined;
    let f = 0;
    const id = setInterval(() => {
      f = (f + 1) % 90; // ~4.5s loop: scramble, resolve, hold
      const solved = Math.min(TITLE.length, Math.max(0, f - 6) / 2);
      setText(TITLE.split('').map((ch, i) => (ch === ' ' || i < solved ? ch : GLYPHS[(i * 7 + f * 3) % GLYPHS.length])).join(''));
    }, 50);
    return () => clearInterval(id);
  }, [reduced]);
  return text;
}

// The intercept, split into noise and matches of /[A-Z]{4,}-\d+/g.
const INTERCEPT = [
  'xq7 lk2 ', { m: 'BRIDGE-9' }, ' 0300 zzv pp1 mm4 ', { m: 'ORCHID-4' }, ' rr0 ',
  'vk5 wq0 tq3 ', { m: 'PRAGUE-2' }, ' nn8 wait for the signal 77x',
];

export default function RegexHubCard({ className = '' }) {
  const p = useSaved(STORAGE_KEY, 'levels', 'solved', rankFor);
  const reduced = useReducedMotion();
  const title = useDecrypt(reduced);
  return (
    <HubFrame id="world-regex" className={`bg-[#030807] text-[#d8ffe9] min-h-[560px] ${className}`}>
      <CardLink to="/learn-skill/regex" label={`Play Cipher Room, the regex spy game${p ? `. ${p.done} of ${ALL_LEVELS.length} intercepts cracked` : ''}`} />
      <style>{`
        @keyframes cr-sweep { to { transform: rotate(360deg) } }
        @keyframes cr-blip { 0%, 100% { opacity: 0; transform: scale(.6) } 10% { opacity: 1; transform: scale(1.3) } 40% { opacity: .6; transform: scale(1) } }
        @keyframes cr-hit { 0%, 25% { background: transparent; color: #4f8f70 } 35%, 100% { background: rgba(57,255,136,.18); color: #39FF88; box-shadow: 0 0 0 1px #39FF88 } }
        .cr-sweep { animation: cr-sweep 4s linear infinite; }
        .cr-blip { animation: cr-blip 4s ease-out infinite; }
        .cr-hit { animation: cr-hit 4s ease-out infinite alternate; }
      `}</style>
      {/* radar */}
      <div aria-hidden="true" className="absolute -right-24 -top-24 h-80 w-80 rounded-full border border-[#1d5a3d] [background:repeating-radial-gradient(circle,transparent_0_38px,rgba(57,255,136,0.18)_38px_39px)]">
        <div className="cr-sweep absolute inset-0 rounded-full [background:conic-gradient(from_0deg,rgba(57,255,136,0.45),transparent_22%)]" />
        <div className="absolute left-1/2 top-0 h-full w-px bg-[#1d5a3d]" /><div className="absolute top-1/2 left-0 w-full h-px bg-[#1d5a3d]" />
        <div className="cr-blip absolute left-[30%] top-[62%] h-2.5 w-2.5 rounded-full bg-[#39FF88] shadow-[0_0_12px_#39FF88]" />
        <div className="cr-blip absolute left-[58%] top-[74%] h-2 w-2 rounded-full bg-[#FF3B5C] shadow-[0_0_12px_#FF3B5C]" style={{ animationDelay: '1.4s' }} />
      </div>
      <div aria-hidden="true" className="absolute inset-0 [background:repeating-linear-gradient(180deg,rgba(57,255,136,0.035)_0_1px,transparent_1px_3px)]" />

      <div className="relative z-10 flex h-full flex-col p-5 sm:p-8" style={tech}>
        <div className="text-[11px] tracking-[0.25em] text-[#FF3B5C]">● INTERCEPT LIVE</div>
        <div className="mt-1 text-[11px] tracking-[0.25em] text-[#6fa88a]">REGEX · {ALL_LEVELS.length} INTERCEPTS</div>
        <h2 className="mt-6 text-5xl sm:text-[3.6rem] leading-none tracking-[0.06em] text-[#39FF88] [text-shadow:0_0_16px_rgba(57,255,136,0.55)]" aria-label="Cipher Room">{title}</h2>
        <p className="mt-4 max-w-[38ch] text-[14px] leading-relaxed text-[#a9d9c0]">
          A network is hiding orders in the noise. From a listening station, crack each intercept with real regular expressions and find out who is running it.
        </p>

        <div className="relative mt-6 border border-[#1d5a3d] bg-black/60 p-4">
          <div className="absolute -top-2.5 left-3 bg-[#030807] px-2 text-[10px] tracking-[0.2em] text-[#6fa88a]">PATTERN</div>
          <div className="text-lg">
            <span className="text-[#4f8f70]">/</span><span className="text-[#FF5FA2]">[A-Z]</span><span className="text-[#FFB000]">{'{4,}'}</span><span className="text-white">-</span><span className="text-[#7CF0D0]">\d+</span><span className="text-[#4f8f70]">/</span><span className="text-[#FFB000]">g</span>
          </div>
          <div className="mt-3 text-[13px] leading-7 break-words text-[#2f5c47]">
            {INTERCEPT.map((s, i) => (typeof s === 'string'
              ? <span key={i}>{s}</span>
              : <span key={i} className="cr-hit rounded-sm px-0.5" style={{ animationDelay: `${i * 0.25}s` }}>{s.m}</span>))}
          </div>
          <div className="mt-2 text-[12px] text-[#39FF88]">3 matches · 0.2 ms</div>
        </div>

        <div className="relative mt-3 flex items-center gap-2 text-[11px] text-[#6fa88a]">
          <span className="h-3 w-24 bg-[#d8ffe9]/80" /><span>CLEARANCE</span><span className="h-3 w-12 bg-[#d8ffe9]/80" />
        </div>

        <div className="mt-auto pt-6 flex flex-wrap items-center justify-between gap-4">
          <span className="inline-flex items-center gap-2 bg-[#39FF88] px-5 py-3 text-sm tracking-[0.18em] text-[#02140b] transition-shadow group-hover/card:shadow-[0_0_24px_#39FF88]">
            ▸ {p?.done ? 'BACK TO THE STATION' : 'START LISTENING'}
          </span>
          <span className="text-[11px] text-[#6fa88a]">{p ? `${p.rank} · ${p.done}/${ALL_LEVELS.length} · ${p.stars}★` : 'Berlin → Station Zero'}</span>
        </div>
      </div>
    </HubFrame>
  );
}
