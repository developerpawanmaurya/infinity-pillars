import React from 'react';
import { STORAGE_KEY, rankFor } from './state/progress.js';
import { ALL_LEVELS, SHOPS } from './data/shops.js';
import { HubFrame, CardLink, useSaved } from '../hub/HubFrame.jsx';

// Byte Street on the /learn-skill hub: a rainy neon street at night. The big
// sign buzzes with one dead letter, and half the shopfronts are glitched.
const neon = { fontFamily: "'Tilt Neon', system-ui, sans-serif" };
const glow = (c) => ({ color: c, textShadow: `0 0 4px ${c}, 0 0 14px ${c}, 0 0 34px ${c}88` });
const ERRORS = ['TypeError', 'undefined', 'NaN', '404'];

export default function JavaScriptHubCard({ className = '' }) {
  const p = useSaved(STORAGE_KEY, 'levels', 'solved', rankFor);
  const shops = SHOPS.slice(0, 4);
  return (
    <HubFrame id="world-javascript" className={`bg-[#090a18] text-[#E6E8FF] min-h-[560px] ${className}`}>
      <CardLink to="/learn-skill/javascript" label={`Play Byte Street, the JavaScript website repair game${p ? `. ${p.done} of ${ALL_LEVELS.length} repairs done` : ''}`} />
      <style>{`
        @keyframes bs-buzz { 0%, 18%, 22%, 62%, 64%, 100% { opacity: 1 } 20%, 63% { opacity: .15 } }
        @keyframes bs-dead { 0%, 70%, 74%, 100% { opacity: .18 } 72% { opacity: .9 } }
        @keyframes bs-rain { to { background-position: 0 220px } }
        @keyframes bs-glitch { 0%, 92%, 100% { transform: none } 93% { transform: translateX(-3px) skewX(8deg) } 95% { transform: translateX(3px) } }
        .bs-buzz { animation: bs-buzz 4s infinite; }
        .bs-dead { animation: bs-dead 3.2s infinite; }
        .bs-rain { animation: bs-rain .7s linear infinite; }
        .bs-glitch { animation: bs-glitch 2.8s infinite; }
      `}</style>
      <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_at_30%_10%,rgba(224,38,159,0.28),transparent_55%),radial-gradient(ellipse_at_80%_30%,rgba(125,249,255,0.16),transparent_50%)]" />
      <div aria-hidden="true" className="bs-rain absolute inset-0 opacity-30 [background-image:repeating-linear-gradient(100deg,transparent_0_22px,rgba(180,200,255,0.5)_22px_23px,transparent_23px_61px)] [background-size:100%_220px] [mask-image:linear-gradient(180deg,black,transparent_85%)]" />

      <div className="relative z-10 flex h-full flex-col p-5 sm:p-8">
        <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.25em] text-[#9AA0D6]">
          <span>JavaScript</span><span>{ALL_LEVELS.length} repairs</span>
        </div>

        {/* the street sign */}
        <div className="mt-6 self-start rounded-xl border-2 border-[#ff4fd8]/40 px-5 py-3 shadow-[0_0_30px_-4px_rgba(255,79,216,0.55),inset_0_0_24px_-6px_rgba(255,79,216,0.5)]">
          <h2 className="text-5xl sm:text-6xl leading-none tracking-wide" style={{ ...neon, ...glow('#ff6be0') }}>
            BYTE <span className="bs-buzz">ST</span><span className="bs-dead">R</span>EET
          </h2>
        </div>
        <p className="mt-5 max-w-[42ch] text-[15px] leading-relaxed text-[#c9ccf2]">
          A glitch scrambled every website on the street. Fix each shop's real page with real JavaScript and watch its sign come back on, from console.log to async and closures.
        </p>

        {/* shopfronts */}
        <div className="mt-auto pt-6 grid grid-cols-4 gap-2 sm:gap-3" aria-hidden="true">
          {shops.map((s, i) => {
            const lit = i % 2 === 0;
            return (
              <div key={s.id} className="flex flex-col">
                <div className={`truncate rounded border px-1 py-1.5 text-center text-[10px] sm:text-xs ${lit ? '' : 'bs-glitch'}`}
                  style={{ ...neon, borderColor: lit ? s.color : '#2c2f5c', ...(lit ? glow(s.color) : { color: '#4b4f7a' }) }}>
                  {s.name}
                </div>
                <div className="mt-1 h-2 rounded-t" style={{ background: `repeating-linear-gradient(90deg, ${lit ? s.color : '#2c2f5c'} 0 7px, #11132a 7px 14px)` }} />
                <div className="relative h-16 sm:h-20 border border-[#2c2f5c] bg-[#121429]">
                  <div className="absolute inset-2 rounded-sm" style={{ background: lit ? `linear-gradient(180deg, ${s.color}55, ${s.color}11)` : 'repeating-linear-gradient(0deg,#1a1d3a 0 3px,#121429 3px 6px)' }} />
                  <div className="absolute bottom-1 inset-x-0 text-center font-mono text-[9px] sm:text-[10px]" style={{ color: lit ? '#7CFF4F' : '#FF5C7A' }}>{lit ? 'OPEN' : ERRORS[i % ERRORS.length]}</div>
                </div>
                {/* wet-street reflection */}
                <div className="h-8 opacity-40 blur-[3px] [mask-image:linear-gradient(180deg,black,transparent)]" style={{ background: lit ? `linear-gradient(180deg, ${s.color}88, transparent)` : 'transparent' }} />
              </div>
            );
          })}
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
          <span className="inline-flex items-center gap-3 rounded-full border-2 border-[#FFE14F] px-6 py-2.5 text-xl transition-colors group-hover/card:bg-[#FFE14F]/10" style={{ ...neon, ...glow('#FFE14F') }}>
            {p?.done ? 'Back to the street' : 'Start fixing'} →
          </span>
          <span className="text-xs text-[#9AA0D6]">{p ? `${p.rank} · ${p.done}/${ALL_LEVELS.length} · ${p.stars}★` : `${SHOPS.length} shops waiting`}</span>
        </div>
      </div>
    </HubFrame>
  );
}
