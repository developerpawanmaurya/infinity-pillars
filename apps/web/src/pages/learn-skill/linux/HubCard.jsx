import React, { useEffect, useState } from 'react';
import { STORAGE_KEY, rankFor } from './state/progress.js';
import { ALL_MISSIONS } from './data/decks.js';
import { HubFrame, CardLink, useSaved, useReducedMotion } from '../hub/HubFrame.jsx';

// Ghost Ship Halcyon on the /learn-skill hub: a riveted bulkhead with the
// ship's last working CRT, booting into an emergency shell.
const vt = { fontFamily: "'VT323', ui-monospace, monospace" };

const SCRIPT = [
  { t: 'HALCYON SURVEY VESSEL  //  EMERGENCY CONSOLE', c: '#7FF5E3' },
  { t: 'cryo-bay: 1 of 14 crew awake', c: '#6E8FA8' },
  { t: '[ FAIL ] oxygen.service', c: '#FF6B6B' },
  { t: '[ FAIL ] navigation.service', c: '#FF6B6B' },
  { t: '[  OK  ] terminal.service', c: '#4ADE80' },
  { t: 'cadet@halcyon:~$ sudo systemctl restart oxygen', c: '#E4F7F3', prompt: true },
  { t: '[  OK  ] oxygen.service  ·  O2 21%', c: '#4ADE80' },
  { t: 'cadet@halcyon:~$ ', c: '#E4F7F3', prompt: true, cursor: true },
];
const FULL = SCRIPT.reduce((n, l) => n + l.t.length, 0);

function useTyping(reduced) {
  const [n, setN] = useState(FULL);
  useEffect(() => {
    if (reduced) { setN(FULL); return undefined; }
    let i = 0;
    const id = setInterval(() => { i = i >= FULL + 60 ? 0 : i + 2; setN(Math.min(i, FULL)); }, 45);
    return () => clearInterval(id);
  }, [reduced]);
  let left = n;
  return SCRIPT.map((l) => { const shown = l.t.slice(0, Math.max(0, left)); left -= l.t.length; return { ...l, shown, started: shown.length > 0 }; });
}

export default function LinuxHubCard({ className = '' }) {
  const p = useSaved(STORAGE_KEY, 'missions', 'solved', rankFor);
  const reduced = useReducedMotion();
  const lines = useTyping(reduced);
  return (
    <HubFrame id="world-linux" className={`bg-[#141a21] text-[#E4EEFB] min-h-[640px] ${className}`}>
      <CardLink to="/learn-skill/linux" label={`Play Ghost Ship Halcyon, the Linux terminal game${p ? `. ${p.done} of ${ALL_MISSIONS.length} missions done` : ''}`} />
      <style>{`
        @keyframes gsh-flicker { 0%, 100% { opacity: 1 } 47% { opacity: .96 } 48% { opacity: .78 } 49% { opacity: .97 } }
        @keyframes gsh-roll { from { transform: translateY(-30%) } to { transform: translateY(130%) } }
        @keyframes gsh-blink { 50% { opacity: 0 } }
        @keyframes gsh-alarm { 0%, 100% { opacity: .15 } 50% { opacity: .55 } }
        .gsh-screen { animation: gsh-flicker 5s infinite; }
        .gsh-roll { animation: gsh-roll 6s linear infinite; }
        .gsh-cursor { animation: gsh-blink 1s steps(1) infinite; }
        .gsh-alarm { animation: gsh-alarm 2.4s ease-in-out infinite; }
      `}</style>
      {/* bulkhead plating, rivets, hazard stripe, red alarm wash */}
      <div aria-hidden="true" className="absolute inset-0 [background-image:radial-gradient(circle,#3a4654_1.6px,transparent_2px),linear-gradient(90deg,transparent_49.6%,#0b1016_49.6%,#0b1016_50.4%,transparent_50.4%)] [background-size:44px_44px,50%_100%] [background-position:22px_22px,0_0] opacity-60" />
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-3 [background:repeating-linear-gradient(-45deg,#F5B700_0_14px,#111_14px_28px)]" />
      <div aria-hidden="true" className="gsh-alarm absolute inset-0 bg-[radial-gradient(ellipse_at_100%_0%,rgba(255,59,59,0.35),transparent_45%)]" />

      <div className="relative z-10 grid h-full gap-8 p-5 pt-9 sm:p-8 sm:pt-11 md:grid-cols-[0.85fr_1.25fr] md:items-center">
        <div className="flex flex-col">
          <div className="text-lg tracking-[0.2em] text-[#5EEAD4]" style={vt}>LINUX · {ALL_MISSIONS.length} MISSIONS</div>
          <h2 className="mt-3 text-[3.6rem] sm:text-7xl leading-[0.8] text-[#E4F7F3] [text-shadow:0_0_24px_rgba(94,234,212,0.35)]" style={vt}>GHOST<br />SHIP<br /><span className="text-[#5EEAD4]">HALCYON</span></h2>
          <p className="mt-5 text-[15px] leading-relaxed text-[#B5C4D6] max-w-[36ch]">
            You're the only one awake on a dead survey ship, and the terminal is the only thing that still works. Pipe, grep, chmod and script your way to a rescue call.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-2 border-2 border-[#5EEAD4] bg-[#5EEAD4]/10 px-4 py-1.5 text-2xl text-[#5EEAD4] transition-colors group-hover/card:bg-[#5EEAD4] group-hover/card:text-[#04201B]" style={vt}>
              $ {p?.done ? './resume --shift' : './wake --crew'}
            </span>
          </div>
          <div className="mt-3 text-lg text-[#6E8FA8]" style={vt}>{p ? `${p.rank} · ${p.done}/${ALL_MISSIONS.length} · ${p.stars}★` : 'shell runs in your browser'}</div>
        </div>

        {/* the CRT */}
        <div className="rounded-[22px] bg-[linear-gradient(160deg,#3a3f45,#1d2126)] p-3 sm:p-4 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.9),inset_0_2px_0_rgba(255,255,255,0.08)]">
          <div className="gsh-screen relative overflow-hidden rounded-[18px/26px] bg-[#04110f] p-4 sm:p-5 min-h-[260px] shadow-[inset_0_0_60px_rgba(0,0,0,0.9),inset_0_0_12px_rgba(94,234,212,0.25)]">
            <div className="relative z-10 text-[17px] sm:text-[20px] leading-[1.2]" style={vt}>
              {lines.map((l, i) => (
                <div key={i} className="min-h-[1.2em] whitespace-pre-wrap break-words" style={{ color: l.c, textShadow: `0 0 6px ${l.c}99` }}>
                  {l.prompt && l.started ? <><span className="text-[#4ADE80]">{l.shown.slice(0, 15)}</span>{l.shown.slice(15)}</> : l.shown}
                  {l.cursor && l.started && <span className="gsh-cursor">█</span>}
                </div>
              ))}
            </div>
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 [background:repeating-linear-gradient(180deg,rgba(0,0,0,0.28)_0_2px,transparent_2px_4px)]" />
            <div aria-hidden="true" className="gsh-roll pointer-events-none absolute inset-x-0 top-0 z-20 h-24 bg-[linear-gradient(180deg,transparent,rgba(94,234,212,0.07),transparent)]" />
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(0,0,0,0.6))]" />
          </div>
          <div className="mt-2.5 flex items-center justify-between px-2 text-[13px] text-[#8a939c]" style={vt}>
            <span>HALCYON-TTY1</span>
            <span className="inline-flex gap-2"><span className="h-2 w-2 rounded-full bg-[#4ADE80] shadow-[0_0_6px_#4ADE80]" /><span className="h-2 w-2 rounded-full bg-[#FF6B6B] shadow-[0_0_6px_#FF6B6B]" /></span>
          </div>
        </div>
      </div>
    </HubFrame>
  );
}
