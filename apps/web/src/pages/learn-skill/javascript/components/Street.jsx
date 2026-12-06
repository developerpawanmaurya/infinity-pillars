import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Lock, Play, Check, X } from 'lucide-react';
import { SHOPS } from '../data/shops.js';
import { shopOpen, shopFixed, levelOpen, shopStars, shopSolved } from '../state/progress.js';
import { Storefront, Stars } from './Bits.jsx';

export function storeState(progress, shop) {
  if (!shopOpen(progress, shop)) return 'locked';
  return shopFixed(progress, shop) ? 'fixed' : 'broken';
}

// Two blocks of five shops, with the road between them.
export function StreetMap({ progress, selected, onSelect }) {
  const blocks = [SHOPS.slice(0, 5), SHOPS.slice(5)];
  return (
    <div className="bs-street">
      {blocks.map((block, bi) => (
        <React.Fragment key={bi}>
          <div className="bs-block">
            {block.map((s, i) => (
              <motion.div key={s.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: (bi * 5 + i) * 0.05 }}>
                <Storefront
                  shop={s}
                  state={storeState(progress, s)}
                  solved={shopSolved(progress, s)}
                  stars={shopStars(progress, s)}
                  selected={selected === s.id}
                  onClick={() => onSelect(s.id)}
                />
              </motion.div>
            ))}
          </div>
          <div className="bs-sidewalk" aria-hidden="true">{bi === 0 && <div className="bs-road"><span /></div>}</div>
        </React.Fragment>
      ))}
    </div>
  );
}

export function ShopPanel({ progress, shopId, onOpenLevel, onClose }) {
  const shop = SHOPS.find((s) => s.id === shopId);
  return (
    <AnimatePresence mode="wait">
      {shop && (
        <motion.aside
          key={shop.id}
          className="bs-shop-panel"
          style={{ '--sc': shop.color }}
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 24 }}
          transition={{ duration: 0.25 }}
        >
          <div className="bs-shop-head">
            <div className="bs-shop-emoji">{shop.emoji}</div>
            <div>
              <div className="bs-kicker">Shop {shop.n} · {shop.domain}</div>
              <h2>{shop.name}</h2>
              <div className="bs-dim bs-small">{shop.owner} {shop.role}</div>
            </div>
            <button className="bs-icon-btn bs-panel-close" onClick={onClose} aria-label="Close"><X size={16} /></button>
          </div>
          <p className="bs-shop-intro">{shop.intro}</p>
          <div className="bs-topic"><span>You'll learn</span> {shop.topic}</div>
          {!shopOpen(progress, shop) ? (
            <div className="bs-locked-note"><Lock size={16} /> Reopen {SHOPS[shop.n - 2].name} first. Its Grand Reopening unlocks this shop.</div>
          ) : (
            <ol className="bs-level-list">
              {shop.levels.map((l) => {
                const open = levelOpen(progress, l);
                const rec = progress.levels[l.id];
                return (
                  <li key={l.id}>
                    <button className={`bs-level-row${rec?.solved ? ' is-done' : ''}${l.big ? ' is-big' : ''}`} disabled={!open} onClick={() => onOpenLevel(l.id)}>
                      <span className="bs-level-n">{rec?.solved ? <Check size={14} /> : open ? shop.n + '-' + (l.index + 1) : <Lock size={13} />}</span>
                      <span className="bs-level-name">{l.title}{l.big && <em> Grand Reopening</em>}<small>{l.lesson.title}</small></span>
                      {rec?.solved ? <Stars n={rec.stars} size={13} /> : open && <Play size={15} className="bs-level-go" />}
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
