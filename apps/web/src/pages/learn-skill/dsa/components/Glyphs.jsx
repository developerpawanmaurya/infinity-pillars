import React from 'react';
import {
  Droplet, Wind, Star, Feather, Flame, Zap, Gem, Sun, Lamp, Hand, Axe, Footprints, Swords, Award,
} from 'lucide-react';

// Hand-inked relic glyphs (one per depth) and the seals used for badges.
const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' };

const RELICS = {
  blade: <><path d="M5 19 L17 7 L19 3 L15 5 L3 17" {...P} /><path d="M3 15 L9 21 M4 20 L2 22" {...P} /></>,
  shield: <><path d="M12 3 L19 6 C19 13 16 18 12 21 C8 18 5 13 5 6 Z" {...P} /><path d="M8 9 H16 M8 12 H16 M9 15 H15" {...P} /></>,
  amulet: <><path d="M7 3 C8 7 10 8 12 8 C14 8 16 7 17 3" {...P} /><circle cx="12" cy="14" r="5" {...P} /><circle cx="12" cy="14" r="1.8" {...P} /></>,
  hammer: <><path d="M5 7 L11 3 L15 7 L9 11 Z" {...P} /><path d="M11 9 L20 18 L18 20 L9 11" {...P} /></>,
  compass: <><circle cx="12" cy="12" r="8.5" {...P} /><path d="M12 5 L14 12 L12 19 L10 12 Z" {...P} /><path d="M12 2 V3.5" {...P} /></>,
  whip: <><circle cx="7" cy="8" r="2.6" {...P} /><circle cx="11.5" cy="12" r="2.6" {...P} /><circle cx="16" cy="16" r="2.6" {...P} /><path d="M18 18 L21 21" {...P} /></>,
  staff: <><path d="M12 22 V9" {...P} /><path d="M12 9 C8 9 6 6 7 3 C9 5 11 5 12 7 C13 5 15 5 17 3 C18 6 16 9 12 9 Z" {...P} /><path d="M12 15 L9 12 M12 18 L15 15" {...P} /></>,
  crown: <><path d="M4 18 L3 7 L8 11 L12 4 L16 11 L21 7 L20 18 Z" {...P} /><path d="M4 21 H20" {...P} /></>,
  map: <><path d="M3 6 L9 4 L15 6 L21 4 V18 L15 20 L9 18 L3 20 Z" {...P} /><path d="M9 4 V18 M15 6 V20" {...P} /><path d="M5 12 L7 10 M17 11 l2 2 m0 -2 l-2 2" {...P} /></>,
  lantern: <><path d="M9 5 H15 M10 3 H14 M8 7 H16 L15 18 H9 Z" {...P} /><path d="M12 10 C10.5 12 11 14 12 15 C13 14 13.5 12 12 10 Z" {...P} /><path d="M8 21 H16 M12 18 V21" {...P} /></>,
  tome: <><path d="M4 5 C7 4 10 4 12 6 C14 4 17 4 20 5 V19 C17 18 14 18 12 20 C10 18 7 18 4 19 Z" {...P} /><path d="M12 6 V20 M7 9 H9.5 M7 12 H9.5 M14.5 9 H17" {...P} /></>,
};

export function RelicGlyph({ id, size = 22, className }) {
  return <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden="true">{RELICS[id] || RELICS.blade}</svg>;
}

const BADGE_ICONS = {
  'first-blood': Droplet, untouchable: Wind, 'flawless-depth': Star, 'no-hints-depth': Feather, phoenix: Flame,
  blitz: Zap, legend: Gem, 'streak-3': Flame, 'streak-7': Lamp, 'streak-30': Sun, poke: Hand, brute: Axe,
};

// A wax seal: earned seals are red, unearned ones are a blind emboss.
export function Seal({ badge, got, size = 52, hidden }) {
  const relic = badge.id.startsWith('relic-');
  const Icon = BADGE_ICONS[badge.id] || (badge.kind === 'Habit' ? Footprints : badge.kind === 'Secret' ? Award : Swords);
  return (
    <span className={`dg-seal${got ? ' is-got' : ''}${relic ? ' is-relic' : ''}`} style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 52 52" className="dg-seal-wax">
        <path d="M26 2 C31 4 34 1 38 5 C42 8 46 8 47 13 C49 18 52 20 50 26 C49 31 51 35 47 39 C44 43 44 47 39 48 C34 50 31 52 26 50 C21 51 17 51 13 48 C8 46 6 43 4 38 C2 33 0 30 2 25 C3 20 1 16 5 12 C8 8 10 4 15 3 C19 1 22 3 26 2 Z" />
        <circle cx="26" cy="26" r="17" className="dg-seal-ring" />
      </svg>
      <span className="dg-seal-icon">
        {hidden ? <span className="dg-seal-q">?</span> : relic ? <RelicGlyph id={badge.relicId} size={size * 0.42} /> : <Icon size={size * 0.36} strokeWidth={1.7} />}
      </span>
    </span>
  );
}

// A candle: one per heart. When it goes out it leaves a curl of smoke.
export function Candle({ lit, big }) {
  return (
    <svg viewBox="0 0 24 48" className={`dg-candle${lit ? ' is-lit' : ' is-out'}${big ? ' is-big' : ''}`} aria-hidden="true">
      {lit ? (
        <g className="dg-flame">
          <path d="M12 3 C15 8 16 11 15 14 C14 16.5 10 16.5 9 14 C8 11 9.5 8 12 3 Z" fill="#e9a23b" />
          <path d="M12 8 C13.5 10.5 13.6 12.5 13 13.6 C12.4 14.6 11.6 14.6 11 13.6 C10.4 12.5 10.6 10.5 12 8 Z" fill="#fff2c4" />
        </g>
      ) : (
        <path className="dg-smoke" d="M12 15 C9 12 15 10 12 7 C10 5 13 3 12 1" fill="none" stroke="#6b5a4a" strokeWidth="1.2" strokeLinecap="round" />
      )}
      <path d="M12 14 V18" stroke="#2a1d14" strokeWidth="1.2" />
      <path d="M7 18 H17 V42 H7 Z" fill="#efe3c6" stroke="#2a1d14" strokeWidth="1.4" />
      <path d="M7 22 C9 24 10 21 12 23 C13 25 15 22 17 23" fill="none" stroke="#2a1d14" strokeWidth="1" />
      <path d="M3 42 H21 L19 46 H5 Z" fill="#8a6a3a" stroke="#2a1d14" strokeWidth="1.3" />
    </svg>
  );
}
