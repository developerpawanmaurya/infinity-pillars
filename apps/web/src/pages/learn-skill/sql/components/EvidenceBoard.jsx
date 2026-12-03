import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Pin } from 'lucide-react';
import { fmt } from './Bits.jsx';

const CARD_H = 150;

// Pinned results become paper cards on a corkboard. Red string links any two
// cards that share a value, the way a JOIN links rows across tables.
export default function EvidenceBoard({ cards, onRemove, accent }) {
  const wrap = useRef(null);
  const [width, setWidth] = useState(300);
  useEffect(() => {
    if (!wrap.current) return undefined;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(wrap.current);
    return () => ro.disconnect();
  }, []);

  const cols = width > 520 ? 3 : width > 300 ? 2 : 1;
  const cardW = (width - 24 - (cols - 1) * 14) / cols;
  const layout = cards.map((c, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const tilt = ((c.id.charCodeAt(c.id.length - 1) % 7) - 3) * 0.9;
    return { x: 12 + col * (cardW + 14), y: 16 + row * (CARD_H + 26), tilt };
  });
  const height = cards.length ? 16 + Math.ceil(cards.length / cols) * (CARD_H + 26) + 10 : 220;

  const strings = useMemo(() => {
    const vals = cards.map((c) => new Set(c.rows.flat().filter((v) => v !== null && String(v).length > 1).map(String)));
    const out = [];
    for (let a = 0; a < cards.length; a += 1) {
      for (let b = a + 1; b < cards.length; b += 1) {
        const shared = [...vals[a]].find((v) => vals[b].has(v));
        if (shared) out.push({ a, b, label: shared });
      }
    }
    return out;
  }, [cards]);

  return (
    <div className="dn-board" ref={wrap} style={{ height }}>
      {!cards.length && (
        <div className="dn-board-empty">
          <Pin size={22} />
          <p>Pin a result to start your evidence board.</p>
          <p className="dn-dim">Cards that share a name, number or date get tied together with red string.</p>
        </div>
      )}
      <svg className="dn-strings" width={width} height={height} aria-hidden="true">
        {strings.map(({ a, b, label }) => {
          const p = layout[a]; const q = layout[b];
          const x1 = p.x + cardW / 2; const y1 = p.y + 10;
          const x2 = q.x + cardW / 2; const y2 = q.y + 10;
          const mx = (x1 + x2) / 2; const my = Math.max(y1, y2) + 40;
          return (
            <g key={`${a}-${b}`}>
              <motion.path
                d={`M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}`}
                fill="none" stroke="#C1272D" strokeWidth="2"
                initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.8 }}
              />
              <text x={mx} y={(y1 + y2) / 2 + 24} textAnchor="middle" className="dn-string-label">{label.length > 18 ? `${label.slice(0, 16)}…` : label}</text>
            </g>
          );
        })}
      </svg>
      <AnimatePresence>
        {cards.map((c, i) => (
          <motion.div
            key={c.id}
            className="dn-card"
            style={{ left: layout[i].x, top: layout[i].y, width: cardW, height: CARD_H, '--tilt': `${layout[i].tilt}deg`, '--accent': accent }}
            initial={{ y: -40, opacity: 0, rotate: layout[i].tilt - 8 }}
            animate={{ y: 0, opacity: 1, rotate: layout[i].tilt }}
            exit={{ scale: 0.8, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 18 }}
          >
            <span className="dn-pin" />
            <button className="dn-card-x" onClick={() => onRemove(c.id)} aria-label="Unpin card"><X size={12} /></button>
            <div className="dn-card-title">{c.title}</div>
            <div className="dn-card-body">
              <div className="dn-card-cols">{c.columns.join(' · ')}</div>
              {c.rows.slice(0, 4).map((r, j) => (
                <div key={j} className="dn-card-row">{r.map(fmt).join(' · ')}</div>
              ))}
              {c.total > 4 && <div className="dn-card-more">+{c.total - 4} more</div>}
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
