import React from 'react';
import { STORAGE_KEY, rankFor } from './state/progress.js';
import { ALL_LEVELS, CHAPTERS } from './data/levels.js';
import { HubFrame, CardLink, useSaved, useReducedMotion } from '../hub/HubFrame.jsx';

// Timeline Breach on the /learn-skill hub: the Chronology Bureau's timeline
// monitor. HEAD travels main, a rescue branch merges back, and the
// Revisionist's ghost branch flickers in and out of history.
const chakra = { fontFamily: "'Chakra Petch', system-ui, sans-serif" };
const MAIN = [40, 120, 200, 300, 400, 480, 560];

function Graph({ reduced }) {
  const node = (x, y, c, k, ghost) => (
    <g key={k}>
      <circle cx={x} cy={y} r="10" fill="#070b1c" stroke={c} strokeWidth="3" strokeDasharray={ghost ? '3 3' : undefined} />
      <circle cx={x} cy={y} r="4" fill={c} />
    </g>
  );
  const head = `M${MAIN[0]} 80 ${MAIN.map((x) => `L${x} 80`).join(' ')}`;
  return (
    <svg viewBox="0 0 600 230" className="w-full" aria-hidden="true">
      <defs>
        <filter id="tbglow" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="4" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      </defs>
      <path d={`M40 80 H560`} stroke="#4FE3FF" strokeWidth="3.5" filter="url(#tbglow)" />
      <path d="M120 80 C160 80 150 150 200 150 H300 C350 150 350 80 400 80" stroke="#FF5FD2" strokeWidth="3.5" fill="none" filter="url(#tbglow)" />
      <g className="tb-ghost">
        <path d="M200 80 C230 80 220 205 270 205 H420" stroke="#8a91b4" strokeWidth="2" strokeDasharray="6 6" fill="none" />
        {[270, 345, 420].map((x) => node(x, 205, '#8a91b4', `g${x}`, true))}
        <text x="440" y="209" fontSize="12" fill="#8a91b4" fontFamily="Chakra Petch, sans-serif" letterSpacing="2">REVISIONIST?</text>
      </g>
      {MAIN.map((x) => node(x, 80, '#4FE3FF', `m${x}`))}
      {[200, 250, 300].map((x) => node(x, 150, '#FF5FD2', `r${x}`))}
      <text x="250" y="182" textAnchor="middle" fontSize="12" fill="#FF5FD2" fontFamily="JetBrains Mono, monospace">rescue</text>
      <g>
        {!reduced && <animateMotion dur="7s" repeatCount="indefinite" path={head} keyPoints="0;1;1" keyTimes="0;0.8;1" calcMode="linear" />}
        <g transform={reduced ? `translate(${MAIN[MAIN.length - 1]} 0)` : undefined}>
          <path d="M0 -12 l-7 -12 h14z" fill="#FFC24F" transform="translate(0 0)" />
          <rect x="-26" y="-48" width="52" height="20" rx="3" fill="#FFC24F" />
          <text y="-34" textAnchor="middle" fontSize="12" fontWeight="700" fill="#141005" fontFamily="JetBrains Mono, monospace">HEAD</text>
        </g>
      </g>
    </svg>
  );
}

export default function GitHubCard({ className = '' }) {
  const p = useSaved(STORAGE_KEY, 'levels', 'solved', rankFor);
  const reduced = useReducedMotion();
  const eras = CHAPTERS.slice(0, 4).map((c) => (c.era || c.name || '').split('·')[0].trim()).filter(Boolean);
  return (
    <HubFrame id="world-git" className={`bg-[#050817] text-[#E6ECFF] min-h-[560px] ${className}`}>
      <CardLink to="/learn-skill/git" label={`Play Timeline Breach, the Git time travel game${p ? `. ${p.done} of ${ALL_LEVELS.length} missions done` : ''}`} />
      <style>{`
        @keyframes tb-glitch {
          0%, 88%, 100% { text-shadow: 0 0 18px rgba(79,227,255,.45); transform: none }
          89% { text-shadow: -4px 0 #FF5FD2, 4px 0 #4FE3FF; transform: translateX(2px) skewX(-6deg) }
          91% { text-shadow: 3px 0 #FF5FD2, -3px 0 #4FE3FF; transform: translateX(-3px) }
          93% { text-shadow: 0 0 18px rgba(79,227,255,.45); transform: none }
        }
        @keyframes tb-ghost { 0%, 100% { opacity: .15 } 45%, 55% { opacity: .9 } 50% { opacity: .3 } }
        @keyframes tb-spin { to { transform: rotate(360deg) } }
        .tb-title { animation: tb-glitch 4.5s infinite; }
        .tb-ghost { animation: tb-ghost 3.6s ease-in-out infinite; }
        .tb-spin { animation: tb-spin 60s linear infinite; }
      `}</style>
      {/* time vortex rings */}
      <div aria-hidden="true" className="tb-spin absolute -left-40 -bottom-56 h-[560px] w-[560px] rounded-full opacity-50 [background:repeating-conic-gradient(from_0deg,rgba(79,227,255,0.12)_0_2deg,transparent_2deg_12deg)] [mask-image:radial-gradient(circle,transparent_30%,black_31%,black_60%,transparent_70%)]" />
      <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_at_85%_0%,rgba(255,95,210,0.2),transparent_50%),radial-gradient(ellipse_at_0%_100%,rgba(79,227,255,0.18),transparent_55%)]" />

      <div className="relative z-10 flex h-full flex-col p-5 sm:p-8" style={chakra}>
        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.3em] text-[#8F9BC4]">
          <span><span className="hidden sm:inline">Chronology Bureau · </span>Git</span><span>{ALL_LEVELS.length} missions</span>
        </div>
        <div className="mt-6 grid gap-6 sm:grid-cols-[auto_1fr] sm:items-end">
          <h2 className="tb-title text-5xl sm:text-6xl font-bold uppercase leading-[0.88] text-white">Timeline<br /><span className="text-[#4FE3FF]">Breach</span></h2>
          <p className="max-w-[44ch] text-[15px] leading-relaxed text-[#cdd6f6] font-sans sm:justify-self-end">
            The Revisionist is rewriting history one commit at a time. Type real Git and watch timelines split, merge and rewrite themselves, from your first commit to interactive rebase.
          </p>
        </div>

        <div className="mt-6 flex-1 flex flex-col justify-center">
          <Graph reduced={reduced} />
          {eras.length > 0 && (
            <div className="mt-1 grid gap-2 text-[10px] uppercase tracking-[0.18em] text-[#6d78a3]" style={{ gridTemplateColumns: `repeat(${eras.length}, minmax(0, 1fr))` }}>
              {eras.map((e) => <span key={e} className="truncate border-t border-[#24305a] pt-2">{e}</span>)}
            </div>
          )}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <span className="inline-flex items-center gap-2 [clip-path:polygon(10px_0,100%_0,calc(100%-10px)_100%,0_100%)] bg-[#4FE3FF] px-7 py-3 text-sm font-bold uppercase tracking-[0.18em] text-[#031018] transition-colors group-hover/card:bg-[#8AF0FF]">
            {p?.done ? 'Back to the Bureau' : 'Repair the timeline'}
          </span>
          <span className="text-xs text-[#8F9BC4]">{p ? `${p.rank} · ${p.done}/${ALL_LEVELS.length} · ${p.stars}★` : `${CHAPTERS.length} eras of history`}</span>
        </div>
      </div>
    </HubFrame>
  );
}
