import React, { useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

// The shop counter. Every check on a trial is a customer with an order; when
// the apprentice serves the spell, they step up one at a time and either pay
// or hand the bottle back with a note saying what they wanted instead.

const NAMES = [
  'Widow Marchetti', 'Brother Aldous', 'Captain Ferro', 'Old Tamsin', 'Lady Wren', 'Master Oake', 'Nell the Tinker',
  'Sir Pellam', 'Goodwife Brask', 'Doctor Quine', 'Little Pim', 'Mother Hollis', 'The Ferryman', 'Abbess Morrow',
  'Baron Thistle', 'Ivo the Mason', 'Madame Sorel', 'Hob Ashdown', 'Rosalind Vane', 'Cousin Ebb',
];
const SKIN = ['#E8C39E', '#D7A67A', '#B9805A', '#8D5A3B', '#F0D2B4', '#C99470'];
const CLOTH = ['#34558F', '#6B8E3A', '#7B3F6E', '#B4505F', '#3F8A7A', '#8B5A2B', '#C98A2B'];

function rng(seed) {
  let s = 0;
  for (let i = 0; i < seed.length; i += 1) s = (s * 31 + seed.charCodeAt(i)) >>> 0;
  return () => { s = (s * 1103515245 + 12345) >>> 0; return (s >>> 8) / 16777216; };
}

export const isInspection = (c) => !c.out && !c.given && /\b(uses|calls|decorated)\(/.test(c.code || '');

export function Portrait({ seed, mood = 'wait', inspector = false, size = 64 }) {
  const p = useMemo(() => {
    const r = rng(seed);
    return {
      skin: SKIN[Math.floor(r() * SKIN.length)],
      cloth: CLOTH[Math.floor(r() * CLOTH.length)],
      hat: Math.floor(r() * 6),
      beard: r() > 0.62,
      hair: r() > 0.5,
      round: 0.85 + r() * 0.3,
      nose: Math.floor(r() * 3),
    };
  }, [seed]);
  const ink = '#2B1D12';
  const mouth = mood === 'happy' ? 'M27 45 q5 5 10 0' : mood === 'cross' ? 'M27 47 q5 -4 10 0' : 'M27 46 h10';
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={`at-portrait is-${mood}`} aria-hidden="true">
      <circle cx="32" cy="32" r="31" fill="#EADBB9" />
      <g filter="url(#at-rough)" stroke={ink} strokeWidth="1.3" strokeLinejoin="round">
        <path d="M10 64 c2 -12 10 -16 22 -16 c12 0 20 4 22 16 z" fill={inspector ? '#2B1D12' : p.cloth} opacity="0.85" />
        <ellipse cx="32" cy="36" rx={13 * p.round} ry="15" fill={p.skin} />
        {p.hair && !inspector && <path d="M19 30 c0 -10 6 -14 13 -14 c7 0 13 4 13 14 c-3 -5 -8 -7 -13 -7 c-5 0 -10 2 -13 7 z" fill="#5A4430" />}
        {p.beard && !inspector && <path d={`M${32 - 12 * p.round} 38 c0 12 6 16 12 16 c6 0 12 -4 12 -16 c-3 6 -7 7 -12 7 c-5 0 -9 -1 -12 -7 z`} fill="#6E5A44" />}
        {inspector ? (
          <>
            <path d="M16 22 h32 l-3 -12 h-26 z" fill="#2B1D12" />
            <path d="M12 22 h40" strokeWidth="2.2" />
          </>
        ) : p.hat === 0 ? <path d="M18 24 L32 2 L46 24 z" fill="#34558F" />
          : p.hat === 1 ? <path d="M20 22 h24 v-14 h-24 z M14 22 h36" fill="#2B1D12" />
            : p.hat === 2 ? <path d="M16 26 c0 -14 8 -20 16 -20 c8 0 16 6 16 20 c-6 -4 -10 -5 -16 -5 c-6 0 -10 1 -16 5 z" fill={p.cloth} />
              : p.hat === 3 ? <path d="M18 22 c2 -8 22 -10 28 -2 c-8 -1 -20 -1 -28 2 z" fill="#B4505F" />
                : p.hat === 4 ? <path d="M19 26 c0 -8 6 -12 13 -12 c7 0 13 4 13 12 l4 2 h-34 z" fill="#F4EAD3" /> : null}
      </g>
      <g stroke={ink} strokeWidth="1.3" fill="none" strokeLinecap="round">
        {mood === 'cross' ? <path d="M23 31 l5 2 M41 31 l-5 2" /> : null}
        <circle cx="27" cy="35" r="1.4" fill={ink} />
        <circle cx="37" cy="35" r="1.4" fill={ink} />
        {inspector && <circle cx="37" cy="35" r="4.2" />}
        {p.nose === 0 ? <path d="M32 36 v5 h-2" /> : p.nose === 1 ? <path d="M32 37 q-3 3 0 4" /> : <path d="M31 36 l-1 5 h3" />}
        <path d={mouth} />
      </g>
      {mood === 'happy' && <circle cx="22" cy="41" r="2.6" fill="#C2412D" opacity="0.25" />}
    </svg>
  );
}

function Slip({ res }) {
  if (!res || res.ok) return null;
  return (
    <div className="at-slip">
      {res.want !== undefined ? (
        <div className="at-slip-diff">
          <div><em>I asked for</em><pre>{res.want || '(nothing at all)'}</pre></div>
          <div><em>You gave me</em><pre>{res.got || '(nothing at all)'}</pre></div>
        </div>
      ) : <p>{res.msg}</p>}
    </div>
  );
}

export default function Counter({ checks, results, served, state, trialId }) {
  const names = useMemo(() => {
    const r = rng(trialId);
    const pool = [...NAMES];
    return checks.map(() => pool.splice(Math.floor(r() * pool.length), 1)[0] || 'A stranger');
  }, [checks, trialId]);
  const paid = results ? results.filter((c, i) => c.ok && i <= served).length : 0;
  const firstBad = results ? results.findIndex((c, i) => !c.ok && i <= served) : -1;
  return (
    <div className={`at-counter is-${state}`}>
      <div className="at-counter-head">
        <div>
          <span className="at-label">The shop counter</span>
          <span className="at-counter-sub">
            {results ? `${paid} of ${checks.length} paid` : `${checks.length} customer${checks.length === 1 ? '' : 's'} waiting. Serve the spell and each one tries it.`}
          </span>
        </div>
        {results && (
          <div className="at-coins" aria-hidden="true">
            {Array.from({ length: paid }, (_, i) => <motion.span key={i} initial={{ y: -30, opacity: 0, rotate: -90 }} animate={{ y: 0, opacity: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 400, damping: 18, delay: 0.05 * i }} />)}
          </div>
        )}
      </div>
      <ol className="at-queue">
        {checks.map((c, i) => {
          const res = results?.[i];
          const shown = res && served >= i;
          const insp = isInspection(c);
          const mood = shown ? (res.ok ? 'happy' : 'cross') : 'wait';
          const who = insp ? 'Guild Inspector' : names[i];
          return (
            <motion.li
              key={i}
              className={`at-customer${shown ? (res.ok ? ' is-paid' : ' is-returned') : ''}${state === 'serving' && served + 1 === i ? ' is-next' : ''}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.04 * i }}
            >
              <div className="at-customer-face"><Portrait seed={`${trialId}-${i}-${who}`} mood={mood} inspector={insp} size={54} /></div>
              <div className="at-customer-body">
                <div className="at-customer-name">{who}</div>
                <div className="at-customer-order">{c.label}</div>
              </div>
              <AnimatePresence>
                {shown && (
                  <motion.div
                    className={`at-stamp${res.ok ? ' is-ok' : ' is-bad'}`}
                    initial={{ scale: 2.2, opacity: 0, rotate: -24 }}
                    animate={{ scale: 1, opacity: 1, rotate: res.ok ? -8 : 6 }}
                    transition={{ type: 'spring', stiffness: 520, damping: 20 }}
                  >
                    {res.ok ? (insp ? 'Approved' : 'Paid') : (insp ? 'Rejected' : 'Returned')}
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.li>
          );
        })}
      </ol>
      <AnimatePresence>
        {firstBad >= 0 && (
          <motion.div className="at-complaint" initial={{ opacity: 0, y: 10, rotate: -0.6 }} animate={{ opacity: 1, y: 0, rotate: -0.6 }} exit={{ opacity: 0 }}>
            <div className="at-complaint-who">
              <Portrait seed={`${trialId}-${firstBad}-${isInspection(checks[firstBad]) ? 'Guild Inspector' : names[firstBad]}`} mood="cross" inspector={isInspection(checks[firstBad])} size={40} />
              <span><strong>{isInspection(checks[firstBad]) ? 'Guild Inspector' : names[firstBad]}</strong> sent it back: “{checks[firstBad].label}”</span>
            </div>
            <Slip res={results[firstBad]} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
