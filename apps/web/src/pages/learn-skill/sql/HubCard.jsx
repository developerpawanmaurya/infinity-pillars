import React from 'react';
import { STORAGE_KEY, rankFor } from './state/progress.js';
import { ALL_CASES } from './data/cases.js';
import { HubFrame, CardLink, useSaved } from '../hub/HubFrame.jsx';

// Data Noir Agency on the /learn-skill hub: a case folder under a desk lamp,
// light through the blinds, an index card with the query that cracked it.
const typed = { fontFamily: "'Special Elite', 'Courier New', monospace" };
const GRAIN = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/></filter><rect width='100%25' height='100%25' filter='url(%23n)'/></svg>")`;
const display = { fontFamily: "'Playfair Display', Georgia, serif" };

export default function SqlHubCard({ className = '' }) {
  const p = useSaved(STORAGE_KEY, 'cases', 'solved', rankFor);
  const total = ALL_CASES.length;
  return (
    <HubFrame id="world-sql" className={`bg-[#120e0b] text-[#EDE6D6] min-h-[600px] ${className}`}>
      <CardLink to="/learn-skill/sql" label={`Play Data Noir Agency, the MySQL detective game${p ? `. ${p.done} of ${total} cases closed` : ''}`} />
      {/* lamp light and venetian-blind shadows */}
      <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_at_78%_-5%,rgba(255,206,140,0.34),transparent_58%),radial-gradient(ellipse_at_10%_110%,rgba(193,39,45,0.22),transparent_50%)]" />
      <div aria-hidden="true" className="absolute -inset-20 opacity-70 [background:repeating-linear-gradient(-24deg,rgba(255,214,160,0.075)_0_26px,transparent_26px_58px)] [mask-image:radial-gradient(ellipse_at_75%_20%,black,transparent_70%)]" />
      <div aria-hidden="true" className="absolute inset-0 opacity-[0.18] mix-blend-overlay" style={{ backgroundImage: GRAIN }} />

      <div className="relative z-10 h-full p-5 sm:p-8 md:p-10 flex flex-col">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-[#a39d90]" style={typed}>
          <span>Port Ashgrove P.D.</span>
          <span>MySQL · {total} cases</span>
        </div>

        {/* the case folder */}
        <div className="relative mt-6 md:mt-8 max-w-[560px] rotate-[-1.6deg] transition-transform duration-500 group-hover/card:rotate-[-0.4deg] group-hover/card:-translate-y-1">
          <div className="absolute -top-6 left-6 h-8 w-40 rounded-t-md bg-[#c9b07e] px-4 pt-1.5 text-[11px] tracking-[0.2em] text-[#5a4a30]" style={typed}>CASE FILE 1-6</div>
          <div className="relative bg-[#dcc699] text-[#2a2219] p-6 md:p-8 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.8)] [background-image:linear-gradient(180deg,rgba(255,255,255,0.18),transparent_40%),radial-gradient(ellipse_at_90%_100%,rgba(120,80,30,0.25),transparent_60%)]">
            {/* paper-clipped photo */}
            <div className="hidden sm:block absolute -right-6 top-6 w-28 rotate-[7deg] bg-[#f4efe4] p-1.5 pb-5 shadow-xl">
              <svg viewBox="0 0 100 100" className="block w-full bg-[#2b2b2b]" aria-hidden="true">
                <defs><radialGradient id="dnlamp" cx="0.5" cy="0.1" r="0.8"><stop offset="0" stopColor="#d8d2c4" /><stop offset="1" stopColor="#1d1d1d" /></radialGradient></defs>
                <rect width="100" height="100" fill="url(#dnlamp)" />
                <rect x="70" y="8" width="3" height="92" fill="#111" /><path d="M62 10 h19 l-4 7 h-11z" fill="#111" />
                <path d="M30 100 v-34 q0 -10 10 -12 l3 -1 q-6 -4 -6 -11 q0 -9 9 -9 q9 0 9 9 q0 7 -6 11 l3 1 q10 2 10 12 v34z" fill="#0c0c0c" />
                <path d="M33 34 h26 l-3 -2 q-1 -9 -10 -9 q-9 0 -10 9z" fill="#0c0c0c" />
              </svg>
              <div className="absolute -top-3 left-4 h-8 w-3 rounded-full border-2 border-[#9aa0a6]" />
              <div className="text-center text-[9px] text-[#55493a] mt-0.5" style={typed}>last seen, 11:40 pm</div>
            </div>

            <div className="text-[11px] tracking-[0.18em] uppercase text-[#7b6a4e]" style={typed}>The city, 1947 · A detective is dead</div>
            <h2 className="mt-3 text-[2.6rem] sm:text-6xl leading-[0.92] italic font-black tracking-tight" style={display}>Data Noir<br />Agency</h2>
            <p className="mt-5 text-[15px] leading-relaxed max-w-[34ch] sm:max-w-[40ch]" style={typed}>
              The records are the only witness that won't lie. Query police files, bank ledgers and phone logs across eight districts, and unmask The Ledger.
            </p>
            <div className="mt-5 pt-4 border-t border-dashed border-[#9a8562] text-[12px] text-[#5a4a30]" style={typed}>
              Evidence: SELECT · JOIN · GROUP BY · subqueries · CTEs · window functions · EXPLAIN
            </div>
          </div>
        </div>

        {/* index card with the query, and the stamp */}
        <div className="relative mt-auto pt-8 flex flex-wrap items-end justify-between gap-6">
          <div className="w-full sm:w-auto max-w-[360px] rotate-[1.4deg] bg-[#f3efe6] text-[#2a2520] p-4 pt-3 shadow-2xl [background-image:repeating-linear-gradient(180deg,transparent_0_21px,rgba(77,163,255,0.28)_21px_22px)] font-mono text-[13px] leading-[22px]">
            <div className="text-[#C1272D] text-[10px] tracking-[0.2em] uppercase" style={typed}>Who signed for the badge?</div>
            <div><b className="text-[#8a1c21]">SELECT</b> signed_by <b className="text-[#8a1c21]">FROM</b> evidence_log</div>
            <div><b className="text-[#8a1c21]">ORDER BY</b> logged_at <b className="text-[#8a1c21]">DESC</b></div>
            <div><b className="text-[#8a1c21]">LIMIT</b> 1;</div>
          </div>
          <div className="flex flex-col items-end gap-3">
            {p ? (
              <div className="text-right text-[13px] text-[#cfc6b4]" style={typed}>
                {p.rank} · {p.done}/{total} closed · {p.stars}★
              </div>
            ) : (
              <div className="rotate-[-8deg] border-[3px] border-[#C1272D] px-3 py-0.5 text-[#C1272D] text-xl tracking-[0.25em] opacity-90" style={typed}>UNSOLVED</div>
            )}
            <span className="inline-flex items-center gap-3 bg-[#C1272D] px-6 py-3.5 text-white text-[15px] tracking-[0.12em] uppercase shadow-[0_10px_30px_-8px_rgba(193,39,45,0.7)] transition-colors group-hover/card:bg-[#d6333a]" style={typed}>
              {p?.done ? 'Back to the case' : 'Take the case'} <span aria-hidden="true">→</span>
            </span>
          </div>
        </div>
      </div>
    </HubFrame>
  );
}
