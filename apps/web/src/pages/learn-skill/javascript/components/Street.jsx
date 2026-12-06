import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Lock, Check, X, ArrowRight } from 'lucide-react';
import { SHOPS } from '../data/shops.js';
import { shopOpen, shopFixed, levelOpen, shopStars, shopSolved } from '../state/progress.js';
import { Storefront, Stars } from './Bits.jsx';
import { Patch, OwnerStamp, inkOf, GlitchBug } from './art.jsx';

export function storeState(progress, shop) {
  if (!shopOpen(progress, shop)) return 'locked';
  return shopFixed(progress, shop) ? 'fixed' : 'broken';
}

// Two sides of the street, with the road between them. Patch hovers over
// the shop that needs you next.
export function StreetMap({ progress, selected, current, onSelect }) {
  const blocks = [SHOPS.slice(0, 5), SHOPS.slice(5)];
  return (
    <div className="bs-street">
      {blocks.map((block, bi) => (
        <React.Fragment key={bi}>
          <div className="bs-block-wrap">
            <div className="bs-block">
              {block.map((s, i) => {
                const state = storeState(progress, s);
                return (
                  <motion.div
                    key={s.id}
                    className="bs-lot"
                    initial={{ opacity: 0, y: 24, rotate: (i % 2 ? 1.5 : -1.5) }}
                    animate={{ opacity: 1, y: 0, rotate: 0 }}
                    transition={{ delay: (bi * 5 + i) * 0.06, type: 'spring', stiffness: 220, damping: 18 }}
                  >
                    {current === s.id && (
                      <motion.div className="bs-lot-patch" layoutId="street-patch">
                        <Patch size={44} mood="calm" />
                      </motion.div>
                    )}
                    <Storefront
                      shop={s}
                      state={state}
                      solved={shopSolved(progress, s)}
                      stars={shopStars(progress, s)}
                      selected={selected === s.id}
                      onClick={() => onSelect(s.id)}
                    />
                  </motion.div>
                );
              })}
            </div>
            <div className="bs-curb" aria-hidden="true" />
          </div>
          {bi === 0 && (
            <div className="bs-road" aria-hidden="true">
              <div className="bs-road-line" />
              <div className="bs-scooter"><span>🛵</span></div>
              <div className="bs-road-bug"><GlitchBug size={30} /></div>
            </div>
          )}
        </React.Fragment>
      ))}
    </div>
  );
}

// The shop's flyer: who runs it, what you'll learn, and the punch card of repairs.
export function ShopPanel({ progress, shopId, onOpenLevel, onClose }) {
  const shop = SHOPS.find((s) => s.id === shopId);
  return (
    <AnimatePresence mode="wait">
      {shop && (
        <motion.aside
          key={shop.id}
          className="bs-shop-panel"
          style={{ '--sc': inkOf(shop) }}
          initial={{ opacity: 0, y: 30, rotate: 2 }}
          animate={{ opacity: 1, y: 0, rotate: 0.6 }}
          exit={{ opacity: 0, y: 30, rotate: -2 }}
          transition={{ type: 'spring', stiffness: 260, damping: 22 }}
        >
          <span className="bs-pin" aria-hidden="true" />
          <div className="bs-shop-head">
            <OwnerStamp shop={shop} size={66} />
            <div>
              <div className="bs-kicker">Shop No. {shop.n} · {shop.domain}</div>
              <h2>{shop.name}</h2>
              <div className="bs-hand">{shop.owner} {shop.role}</div>
            </div>
            <button className="bs-icon-btn bs-panel-close" onClick={onClose} aria-label="Close"><X size={16} /></button>
          </div>
          <p className="bs-shop-intro">{shop.intro}</p>
          <div className="bs-topic"><span>On the syllabus</span>{shop.topic}</div>
          {!shopOpen(progress, shop) ? (
            <div className="bs-locked-note"><Lock size={16} /> Shuttered. Reopen {SHOPS[shop.n - 2].name} first: its Grand Reopening unlocks this shop.</div>
          ) : (
            <ol className="bs-level-list">
              {shop.levels.map((l) => {
                const open = levelOpen(progress, l);
                const rec = progress.levels[l.id];
                return (
                  <li key={l.id}>
                    <button className={`bs-level-row${rec?.solved ? ' is-done' : ''}${l.big ? ' is-big' : ''}${open && !rec?.solved ? ' is-next' : ''}`} disabled={!open} onClick={() => onOpenLevel(l.id)}>
                      <span className="bs-level-n">{rec?.solved ? <Check size={16} strokeWidth={3} /> : open ? `${shop.n}-${l.index + 1}` : <Lock size={13} />}</span>
                      <span className="bs-level-name">{l.title}{l.big && <em>Grand Reopening</em>}<small>{l.lesson.title} · {l.checks.length} bug{l.checks.length > 1 ? 's' : ''}</small></span>
                      {rec?.solved ? <Stars n={rec.stars} size={15} /> : open && <span className="bs-level-go">Fix it <ArrowRight size={14} /></span>}
                      {rec?.solved && <span className="bs-punch" aria-hidden="true" />}
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
