import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';

// Shared plumbing for the /learn-skill hub cards. The look of each card is its
// own; this only gives them the same reveal, anchor and saved-progress reader.

export function HubFrame({ id, className = '', style, children }) {
  return (
    <motion.article
      id={id}
      initial={{ opacity: 0, y: 36 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      className={`group/card relative isolate overflow-hidden rounded-[6px] ${className}`}
      style={style}
    >
      {children}
    </motion.article>
  );
}

// Reads a game's save from localStorage. `items` is the key of the per-level
// map (cases, levels, trials...); `done` is the flag that marks one finished.
export function useSaved(storageKey, items, done, rankFor) {
  return useMemo(() => {
    try {
      const p = JSON.parse(localStorage.getItem(storageKey) || 'null');
      if (!p) return null;
      const list = Object.values(p[items] || {});
      return {
        done: list.filter((l) => l[done]).length,
        stars: list.reduce((s, l) => s + (l.stars || 0), 0),
        rank: rankFor(p.xp || 0).rank.name,
      };
    } catch {
      return null;
    }
  }, [storageKey, items, done, rankFor]);
}

export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const m = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!m) return undefined;
    setReduced(m.matches);
    const on = () => setReduced(m.matches);
    m.addEventListener?.('change', on);
    return () => m.removeEventListener?.('change', on);
  }, []);
  return reduced;
}

// One link over the whole card, so the card is one big target. The visible
// button inside each card is decoration styled in that game's world.
export function CardLink({ to, label }) {
  return <Link to={to} aria-label={label} className="absolute inset-0 z-30 rounded-[6px] focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-[#AFEA00]" />;
}
