import React, { useEffect, useState } from 'react';
import { STORAGE_KEY, rankFor } from './state/progress.js';
import { LEVELS } from './data/levels.js';
import { HubFrame, CardLink, useSaved, useReducedMotion } from '../hub/HubFrame.jsx';

// Hypergrowth on the /learn-skill hub: Glimmer's production dashboard, live.
// Users climb from 100 toward 100 million, the traffic graph scrolls, and
// requests flow through the architecture you will build.
const mono = { fontFamily: "'JetBrains Mono', ui-monospace, monospace" };
const grotesk = { fontFamily: "'Space Grotesk', system-ui, sans-serif" };
const BARS = 34;
const CYCLE = 14000; // ms from 100 users to 100M

function useTraffic(reduced) {
  const [t, setT] = useState(0.62);
  useEffect(() => {
    if (reduced) return undefined;
    const start = performance.now() - 0.3 * CYCLE;
    const id = setInterval(() => setT(((performance.now() - start) % CYCLE) / CYCLE), 120);
    return () => clearInterval(id);
  }, [reduced]);
  const users = Math.round(10 ** (2 + 6 * t));
  const bars = Array.from({ length: BARS }, (_, i) => {
    const tt = t - (BARS - 1 - i) * 0.012;
    const v = tt < 0 ? 0.08 : (2 + 6 * tt) / 8;
    const wobble = 0.05 * Math.sin(i * 1.7 + t * 40);
    return Math.max(0.06, Math.min(1, v + wobble));
  });
  const p95 = Math.round(80 + 40 * Math.sin(t * 22) + (t > 0.85 ? 260 * (t - 0.85) * 6 : 0));
  return { users, bars, p95, hot: p95 > 200 };
}

const NODES = [
  { x: 18, label: 'users', c: '#AFEA00' },
  { x: 86, label: 'LB', c: '#C792EA' },
  { x: 156, label: 'app×8', c: '#3BE8FF' },
  { x: 232, label: 'cache', c: '#F25F9A' },
  { x: 302, label: 'db', c: '#FFC857' },
];

export default function HypergrowthHubCard({ className = '' }) {
  const p = useSaved(STORAGE_KEY, 'levels', 'done', rankFor);
  const reduced = useReducedMotion();
  const { users, bars, p95, hot } = useTraffic(reduced);
  return (
    <HubFrame id="world-system-design" className={`bg-[#05080f] text-[#e6edf7] min-h-[600px] ${className}`}>
      <CardLink to="/learn-skill/system-design" label={`Play Hypergrowth, the system design game${p ? `. ${p.done} of ${LEVELS.length} levels done` : ''}`} />
      <div aria-hidden="true" className="absolute inset-0 opacity-40 [background-image:linear-gradient(rgba(59,232,255,0.07)_1px,transparent_1px),linear-gradient(90deg,rgba(59,232,255,0.07)_1px,transparent_1px)] [background-size:28px_28px]" />
      <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_at_100%_0%,rgba(175,234,0,0.14),transparent_50%)]" />

      <div className="relative z-10 flex h-full flex-col p-5 sm:p-8" style={mono}>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11px] text-[#8693ab]">
          <span className="inline-flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-[#AFEA00] shadow-[0_0_10px_#AFEA00] animate-pulse" /> glimmer-prod · LIVE</span>
          <span>system design · {LEVELS.length} levels</span>
        </div>

        <h2 className="mt-6 text-5xl sm:text-6xl font-bold tracking-[-0.04em] leading-none" style={grotesk}>Hyper<span className="text-[#AFEA00]">growth</span></h2>
        <p className="mt-4 text-[13px] leading-relaxed text-[#aab6cb] max-w-[44ch]">
          You're the CTO of a photo app that keeps going viral. Drag in servers, caches and queues, hit Launch, and survive what the internet throws at you.
        </p>

        <div className="mt-6 border border-[#1c2740] bg-[#070c17]/90 p-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <div className="text-[10px] uppercase tracking-[0.2em] text-[#5d6b86]">users online</div>
              <div className="text-3xl sm:text-4xl font-bold tabular-nums text-white">{users.toLocaleString('en-US')}</div>
            </div>
            <div className="text-right text-[11px] leading-5">
              <div className="text-[#5d6b86]">p95</div>
              <div className={`tabular-nums font-bold ${hot ? 'text-[#FF5C7A]' : 'text-[#AFEA00]'}`}>{p95} ms</div>
            </div>
          </div>
          <div className="mt-3 flex h-20 items-end gap-[3px]" aria-hidden="true">
            {bars.map((v, i) => (
              <div key={i} className="flex-1 rounded-t-[1px]" style={{ height: `${v * 100}%`, background: i === BARS - 1 ? '#AFEA00' : hot && i > BARS - 6 ? '#FF5C7A' : '#2d6b8a', opacity: 0.35 + 0.65 * (i / BARS) }} />
            ))}
          </div>
        </div>

        <svg viewBox="0 0 330 64" className="mt-5 w-full" aria-hidden="true">
          {NODES.slice(1).map((n, i) => (
            <g key={n.label}>
              <path id={`hgp${i}`} d={`M${NODES[i].x + 14} 30 L${n.x - 14} 30`} stroke="#283754" strokeWidth="1.5" strokeDasharray="3 3" />
              {!reduced && [0, 1].map((k) => (
                <circle key={k} r="2.6" fill={NODES[i].c}>
                  <animateMotion dur={`${0.9 + i * 0.15}s`} begin={`${k * 0.45}s`} repeatCount="indefinite" path={`M${NODES[i].x + 14} 30 L${n.x - 14} 30`} />
                </circle>
              ))}
            </g>
          ))}
          {NODES.map((n) => (
            <g key={n.label}>
              <rect x={n.x - 14} y="16" width="28" height="28" rx="6" fill={`${n.c}1f`} stroke={n.c} strokeWidth="1.2" />
              <circle cx={n.x} cy="30" r="3.5" fill={n.c} />
              <text x={n.x} y="58" textAnchor="middle" fontSize="8.5" fill="#8693ab" fontFamily="JetBrains Mono, monospace">{n.label}</text>
            </g>
          ))}
        </svg>

        <div className="mt-auto pt-6 flex flex-wrap items-center justify-between gap-4">
          <span className="inline-flex items-center gap-2 bg-[#AFEA00] px-5 py-3 text-[13px] font-bold uppercase tracking-[0.12em] text-[#0b1200] transition-transform group-hover/card:-translate-y-0.5">
            ▶ {p?.done ? 'Back to the war room' : 'Take the CTO job'}
          </span>
          <span className="text-[11px] text-[#8693ab]">{p ? `${p.rank} · ${p.done}/${LEVELS.length} · ${p.stars}★` : '100 → 100,000,000 users'}</span>
        </div>
      </div>
    </HubFrame>
  );
}
