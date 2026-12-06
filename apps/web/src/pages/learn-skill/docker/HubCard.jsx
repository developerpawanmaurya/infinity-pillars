import React from 'react';
import { STORAGE_KEY, rankFor } from './state/progress.js';
import { ALL_LEVELS } from './data/levels.js';
import { HubFrame, CardLink, useSaved, useReducedMotion } from '../hub/HubFrame.jsx';

// Harbor Command on the /learn-skill hub: Port Meridian at dusk. A gantry
// crane lowers a container onto a ship that rides the swell, with the
// container yard stacked behind.
const stencil = { fontFamily: "'Saira Stencil One', Impact, sans-serif" };
const BOXES = [
  { c: '#E5534B', t: 'nginx' }, { c: '#F2B134', t: 'redis' }, { c: '#22B5A3', t: 'api' }, { c: '#5EC8F2', t: 'web' },
  { c: '#8E7CC3', t: 'worker' }, { c: '#3FB950', t: 'db' }, { c: '#E58E26', t: 'cache' }, { c: '#B48EAD', t: 'queue' },
];

function Box({ x, y, b, w = 92, h = 34 }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width={w} height={h} fill={b.c} />
      {Array.from({ length: Math.floor(w / 9) }, (_, i) => <rect key={i} x={5 + i * 9} y="4" width="3" height={h - 8} fill="#000" opacity="0.16" />)}
      <rect width={w} height={h} fill="none" stroke="#000" strokeOpacity="0.35" />
      <text x={w / 2} y={h / 2 + 5} textAnchor="middle" fontSize="13" fill="#fff" fillOpacity="0.9" fontFamily="Saira Stencil One, Impact, sans-serif">{b.t}</text>
    </g>
  );
}

function Harbor({ reduced }) {
  return (
    <svg viewBox="0 0 1200 440" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="hcsky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#081a33" /><stop offset="0.45" stopColor="#2b2f5e" /><stop offset="0.72" stopColor="#a8526a" /><stop offset="0.86" stopColor="#f29a4a" />
        </linearGradient>
        <linearGradient id="hcsea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1d3d63" /><stop offset="1" stopColor="#06182c" /></linearGradient>
      </defs>
      <rect width="1200" height="340" fill="url(#hcsky)" />
      <circle cx="840" cy="336" r="58" fill="#ffc46b" opacity="0.9" />
      {/* distant cranes and yard */}
      <g fill="#1a1d3d" opacity="0.85">
        {[560, 660, 1010, 1110].map((x) => <path key={x} d={`M${x} 336 v-120 h6 v120z M${x - 30} 222 h110 v6 h-110z M${x + 40} 228 l20 30 h-4 l-20 -30z`} />)}
        <rect x="900" y="300" width="300" height="40" />
      </g>
      {/* sea */}
      <rect y="336" width="1200" height="104" fill="url(#hcsea)" />
      <rect x="760" y="338" width="160" height="4" fill="#ffc46b" opacity="0.55" /><rect x="790" y="350" width="100" height="3" fill="#ffc46b" opacity="0.35" /><rect x="815" y="362" width="50" height="2" fill="#ffc46b" opacity="0.25" />
      <g opacity="0.5">
        <path d="M0 380 q30 -8 60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0" stroke="#5EC8F2" strokeWidth="2" fill="none">
          {!reduced && <animateTransform attributeName="transform" type="translate" from="0 0" to="-120 0" dur="5s" repeatCount="indefinite" />}
        </path>
        <path d="M0 410 q40 -9 80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0" stroke="#5EC8F2" strokeWidth="1.5" fill="none" opacity="0.6">
          {!reduced && <animateTransform attributeName="transform" type="translate" from="-160 0" to="0 0" dur="7s" repeatCount="indefinite" />}
        </path>
      </g>
      {/* quay with container stacks */}
      <rect x="980" y="318" width="220" height="30" fill="#2a3448" />
      <rect x="980" y="318" width="220" height="4" fill="#FFB547" />
      <Box x={995} y={284} b={BOXES[4]} /><Box x={1090} y={284} b={BOXES[5]} />
      <Box x={1040} y={250} b={BOXES[6]} />
      {/* the ship */}
      <g>
        {!reduced && <animateTransform attributeName="transform" type="translate" values="0 0; 0 4; 0 0" dur="4s" repeatCount="indefinite" />}
        <path d="M520 330 h420 l-34 52 h-358z" fill="#14324A" stroke="#5EC8F2" strokeWidth="1.5" />
        <rect x="520" y="330" width="420" height="6" fill="#E5534B" />
        <rect x="880" y="262" width="46" height="68" fill="#E6EEF5" /><rect x="886" y="272" width="34" height="12" fill="#1D63ED" /><rect x="898" y="244" width="8" height="18" fill="#E6EEF5" />
        <Box x={560} y={296} b={BOXES[0]} /><Box x={656} y={296} b={BOXES[1]} /><Box x={752} y={296} b={BOXES[2]} />
        <Box x={608} y={262} b={BOXES[3]} />
      </g>
      {/* gantry crane, trolley and the container it lowers */}
      <g>
        <rect x="494" y="70" width="12" height="270" fill="#FFB547" /><rect x="960" y="70" width="12" height="250" fill="#FFB547" />
        <rect x="460" y="62" width="560" height="14" fill="#FFB547" />
        <path d="M500 76 l40 40 M966 76 l-40 40" stroke="#FFB547" strokeWidth="5" />
        <rect x="985" y="30" width="40" height="32" fill="#E6EEF5" /><rect x="991" y="38" width="28" height="10" fill="#1D63ED" />
        <g>
          {!reduced && <animateTransform attributeName="transform" type="translate" values="0 0; 0 0; 0 116; 0 116; 0 0" keyTimes="0; 0.2; 0.55; 0.75; 1" dur="7s" repeatCount="indefinite" />}
          <rect x="770" y="76" width="54" height="12" fill="#2a3448" />
          <path d="M786 88 v58 M808 88 v58" stroke="#C7D3DE" strokeWidth="2" />
          <rect x="772" y="140" width="50" height="6" fill="#2a3448" />
          <Box x={751} y={146} b={{ c: '#1D63ED', t: 'your-app' }} />
        </g>
      </g>
    </svg>
  );
}

export default function DockerHubCard({ className = '' }) {
  const p = useSaved(STORAGE_KEY, 'levels', 'solved', rankFor);
  const reduced = useReducedMotion();
  return (
    <HubFrame id="world-docker" className={`bg-[#06182c] text-[#E6EEF5] md:min-h-[480px] flex flex-col ${className}`}>
      <CardLink to="/learn-skill/docker" label={`Play Harbor Command, the Docker and Kubernetes game${p ? `. ${p.done} of ${ALL_LEVELS.length} contracts done` : ''}`} />
      <div aria-hidden="true" className="hidden md:block absolute inset-0"><Harbor reduced={reduced} /></div>
      <div aria-hidden="true" className="hidden md:block absolute inset-0 bg-[linear-gradient(90deg,#081a33_0%,rgba(8,26,51,0.92)_34%,transparent_60%)]" />

      <div className="relative z-10 flex h-full max-w-[520px] flex-col p-5 sm:p-8 md:p-10">
        <div className="flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.25em]">
          <span className="text-[#5EC8F2]">Docker + Kubernetes</span><span className="text-[#8DA4B8]">{ALL_LEVELS.length} contracts</span>
        </div>
        <h2 className="mt-5 text-[3.3rem] sm:text-7xl leading-[0.86] uppercase text-[#FFB547] [text-shadow:0_3px_0_#5a3608]" style={stencil}>Harbor<br />Command</h2>
        <p className="mt-5 max-w-[42ch] text-[15px] leading-relaxed text-[#C9D8E4]">
          Run Port Meridian. Load containers onto the quay, build your own images, wire a convoy with Compose, then command a whole fleet with Kubernetes. Every command and every line of YAML is real.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          {/* shipping-label CTA */}
          <span className="inline-flex items-stretch bg-[#F3EEDF] text-[#1B1206] shadow-[0_12px_30px_-10px_rgba(0,0,0,0.8)] transition-transform group-hover/card:-rotate-1">
            <span className="flex items-center bg-[#FFB547] px-3 text-lg" style={stencil}>→</span>
            <span className="flex flex-col justify-center px-4 py-2">
              <span className="text-[9px] font-bold uppercase tracking-[0.25em] text-[#7a6a50]">Destination: Port Meridian</span>
              <span className="text-lg uppercase" style={stencil}>{p?.done ? 'Back to the port' : 'Take the helm'}</span>
            </span>
            <span aria-hidden="true" className="w-10 my-2 mr-3 [background:repeating-linear-gradient(90deg,#1B1206_0_2px,transparent_2px_4px,#1B1206_4px_5px,transparent_5px_8px)]" />
          </span>
          <span className="text-xs text-[#8DA4B8]">{p ? `${p.rank} · ${p.done}/${ALL_LEVELS.length} · ${p.stars}★` : 'docker run → RBAC'}</span>
        </div>
      </div>
      <div aria-hidden="true" className="md:hidden relative h-64 -mt-6"><Harbor reduced={reduced} /></div>
    </HubFrame>
  );
}
