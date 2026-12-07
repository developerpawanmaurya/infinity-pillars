import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Lock, Play, RotateCcw } from 'lucide-react';
import { OPS, MODE_LABEL } from '../data/ops.js';
import { levelOpen, opOpen, opStars, opSolved, opClosed } from '../state/progress.js';
import { Oriole, Seals } from './Bits.jsx';

// ── The card cabinet: eight drawers, one per operation ──
export function Cabinet({ progress, selected, onSelect }) {
  return (
    <div className="cr-cabinet" role="list" aria-label="Operations">
      <div className="cr-cabinet-crown"><span>Station Nine · Index of Operations</span></div>
      <div className="cr-cabinet-body">
        {OPS.map((o, i) => {
          const open = opOpen(progress, o);
          const solved = opSolved(progress, o);
          const closed = opClosed(progress, o);
          const sel = o.id === selected;
          return (
            <motion.button
              key={o.id}
              type="button"
              role="listitem"
              className={`cr-drawer-front${sel ? ' sel' : ''}${open ? '' : ' sealed'}${closed ? ' closed' : ''}`}
              onClick={() => onSelect(o.id)}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.04 * i, duration: 0.35 }}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.98 }}
              aria-pressed={sel}
              aria-label={`Operation ${o.n}, ${open ? o.city : 'sealed'}, ${solved} of ${o.levels.length} cracked`}
            >
              <span className="cr-drawer-label">
                <span className="cr-drawer-n">{String(o.n).padStart(2, '0')}</span>
                <span className="cr-drawer-city">{open ? o.city : 'Sealed'}</span>
                <span className="cr-drawer-topic">{open ? o.code : '· · ·'}</span>
              </span>
              <span className="cr-drawer-pull" aria-hidden="true" />
              <span className="cr-drawer-pips" aria-hidden="true">
                {o.levels.map((l) => <i key={l.id} className={progress.levels[l.id]?.solved ? 'on' : ''} />)}
              </span>
              {!open && <span className="cr-wax" aria-hidden="true">IX</span>}
              {closed && <span className="cr-drawer-done" aria-hidden="true">Closed</span>}
            </motion.button>
          );
        })}
      </div>
      <div className="cr-cabinet-feet" aria-hidden="true"><i /><i /></div>
    </div>
  );
}

// ── The pulled drawer: Oriole's note and six index cards ──
export function DrawerCards({ progress, opId, onOpenLevel }) {
  const o = OPS.find((x) => x.id === opId) || OPS[0];
  const open = opOpen(progress, o);
  return (
    <AnimatePresence mode="wait">
      <motion.div key={o.id} className="cr-cards" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.28 }}>
        <div className="cr-cards-head">
          <div>
            <div className="cr-cards-kicker">Operation {o.n} · {o.code}</div>
            <h2 className="cr-cards-title">{open ? o.city : 'Sealed drawer'}</h2>
            <p className="cr-cards-topic">{o.topic}</p>
          </div>
          <div className="cr-cards-score"><Seals n={Math.round(opStars(progress, o) / o.levels.length)} size={22} /><span>{opStars(progress, o)}/{o.levels.length * 3} seals</span></div>
        </div>
        {open ? (
          <>
            <div className="cr-note wide">
              <Oriole size={40} />
              <p>{o.intro}</p>
            </div>
            <ol className="cr-index">
              {o.levels.map((l, i) => {
                const lo = levelOpen(progress, l);
                const st = progress.levels[l.id];
                return (
                  <motion.li key={l.id} initial={{ opacity: 0, y: 18, rotate: 0 }} animate={{ opacity: 1, y: 0, rotate: ((i * 5) % 3) - 1 }} transition={{ delay: 0.05 * i + 0.1 }}>
                    <button type="button" disabled={!lo} className={`cr-indexcard${st?.solved ? ' solved' : ''}${l.big ? ' big' : ''}${lo ? '' : ' face-down'}`} onClick={() => onOpenLevel(l.id)}>
                      <span className="cr-indexcard-tab">{l.big ? 'Final' : `No. ${l.index + 1}`}</span>
                      {lo ? (
                        <>
                          <span className="cr-indexcard-title">{l.title}</span>
                          <span className="cr-indexcard-meta">{MODE_LABEL[l.mode]} · {l.lesson.title}</span>
                          <span className="cr-indexcard-end">
                            {st?.solved ? <><Seals n={st.stars} size={16} /><RotateCcw size={13} /></> : <><span>Set type</span><Play size={13} /></>}
                          </span>
                          {st?.solved && <span className="cr-indexcard-stamp">Decoded</span>}
                        </>
                      ) : (
                        <span className="cr-indexcard-back"><Lock size={16} /> Crack card {l.index} first</span>
                      )}
                    </button>
                  </motion.li>
                );
              })}
            </ol>
          </>
        ) : (
          <div className="cr-sealed-note">
            <span className="cr-wax big" aria-hidden="true">IX</span>
            <p>Sealed by order of Station Nine. Close Operation {OPS[o.n - 2].city} to break the seal.</p>
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
