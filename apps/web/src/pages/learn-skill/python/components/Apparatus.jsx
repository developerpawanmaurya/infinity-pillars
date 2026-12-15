import React, { useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

// The Apparatus: the spell's variables drawn as things on the alchemist's
// shelf. A number is a flask, a string a paper label, a list a rack of vials
// with their index numbers, a dict a cabinet of labelled drawers, a bool a
// candle, an object a little golem with its attributes tagged on.

const INK = '#2B1D12';

function numFill(v) {
  const n = Math.abs(Number(v));
  if (!Number.isFinite(n)) return 0.95;
  return Math.max(0.08, Math.min(0.95, Math.log10(n + 1) / 4));
}

// A small inline token for values nested inside racks and drawers.
function Chip({ z }) {
  if (!z) return null;
  switch (z.t) {
    case 'num': return <span className={`at-chip at-chip--num${String(z.v).startsWith('-') ? ' is-neg' : ''}`}>{z.v}</span>;
    case 'str': return <span className="at-chip at-chip--str">“{z.v}{z.n > z.v.length ? '…' : ''}”</span>;
    case 'bool': return <span className={`at-chip at-chip--bool${z.v ? ' is-on' : ''}`}>{z.v ? 'True' : 'False'}</span>;
    case 'none': return <span className="at-chip at-chip--none">None</span>;
    case 'list': case 'tuple': case 'set':
      return (
        <span className={`at-chip at-chip--coll is-${z.t}`}>
          {z.t === 'list' ? '[' : z.t === 'tuple' ? '(' : '{'}
          {z.items.slice(0, 4).map((x, i) => <React.Fragment key={i}>{i > 0 && ', '}<Chip z={x} /></React.Fragment>)}
          {z.n > 4 && ', …'}
          {z.t === 'list' ? ']' : z.t === 'tuple' ? ')' : '}'}
        </span>
      );
    case 'dict': return <span className="at-chip at-chip--coll">{'{'}{z.n} key{z.n === 1 ? '' : 's'}{'}'}</span>;
    case 'obj': return <span className="at-chip at-chip--obj">{z.cls}</span>;
    case 'fn': return <span className="at-chip at-chip--fn">{z.name}()</span>;
    default: return <span className="at-chip">{z.r || z.cls || '…'}</span>;
  }
}

function FlaskArt({ v, float }) {
  const fill = numFill(v);
  const neg = String(v).startsWith('-');
  const top = 54 - fill * 40;
  const color = neg ? '#C2412D' : float ? '#3F8A7A' : '#34558F';
  const cid = `fl-${React.useId().replace(/:/g, '')}`;
  return (
    <svg viewBox="0 0 48 60" className="at-art at-art--flask" aria-hidden="true">
      <defs><clipPath id={cid}><path d="M19 6 h10 v14 l12 22 a9 9 0 0 1 -8 13 h-18 a9 9 0 0 1 -8 -13 l12 -22 z" /></clipPath></defs>
      <g clipPath={`url(#${cid})`}>
        <motion.rect x="0" width="48" height="60" fill={color} opacity="0.62" initial={false} animate={{ y: top }} transition={{ type: 'spring', stiffness: 120, damping: 14 }} />
        <rect width="48" height="60" fill="url(#at-hatch)" opacity="0.25" />
      </g>
      <path d="M19 6 h10 v14 l12 22 a9 9 0 0 1 -8 13 h-18 a9 9 0 0 1 -8 -13 l12 -22 z" fill="none" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" filter="url(#at-rough)" />
      <rect x="17" y="2" width="14" height="5" rx="1" fill="#A47148" stroke={INK} strokeWidth="1" />
    </svg>
  );
}

function CandleArt({ on }) {
  return (
    <svg viewBox="0 0 40 60" className={`at-art at-art--candle${on ? ' is-on' : ''}`} aria-hidden="true">
      {on ? (
        <g className="at-flame">
          <ellipse cx="20" cy="12" rx="11" ry="12" fill="#F2C14E" opacity="0.25" />
          <path d="M20 4 c-6 7 -5 12 0 15 c5 -3 6 -8 0 -15 z" fill="#E9A23B" stroke={INK} strokeWidth="0.9" />
          <path d="M20 10 c-2 3 -2 5 0 7 c2 -2 2 -4 0 -7 z" fill="#FFF3C4" />
        </g>
      ) : (
        <path className="at-smoke" d="M20 18 c-4 -4 4 -6 0 -10 c-3 -3 2 -5 1 -8" stroke="#8A7356" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      )}
      <path d="M20 18 v4" stroke={INK} strokeWidth="1.3" />
      <path d="M13 22 h14 v30 h-14 z" fill="#F4EAD3" stroke={INK} strokeWidth="1.4" filter="url(#at-rough)" />
      <path d="M13 26 q3 3 5 0" stroke={INK} strokeWidth="0.8" fill="none" opacity="0.6" />
      <path d="M7 52 h26 l-3 5 h-20 z" fill="#B8862B" stroke={INK} strokeWidth="1.3" />
    </svg>
  );
}

function GolemArt() {
  return (
    <svg viewBox="0 0 48 52" className="at-art at-art--golem" aria-hidden="true">
      <g filter="url(#at-rough)" stroke={INK} strokeWidth="1.4" strokeLinejoin="round">
        <rect x="14" y="4" width="20" height="16" rx="3" fill="#C9A26B" />
        <rect x="9" y="21" width="30" height="20" rx="4" fill="#B48A55" />
        <path d="M9 25 h-5 v12 M39 25 h5 v12" fill="none" />
        <path d="M16 41 v8 h6 v-8 M26 41 v8 h6 v-8" fill="#B48A55" />
      </g>
      <circle cx="20" cy="12" r="2" fill="#C2412D" className="at-golem-eye" />
      <circle cx="28" cy="12" r="2" fill="#C2412D" className="at-golem-eye" />
      <path d="M18 30 l6 -4 l6 4 l-6 4 z" fill="none" stroke={INK} strokeWidth="1" />
    </svg>
  );
}

function Item({ name, z, changed, scope }) {
  let body;
  let kind = z.t;
  switch (z.t) {
    case 'num':
      body = (
        <div className="at-item-flask">
          <FlaskArt v={z.v} float={z.f} />
          <span className="at-item-val">{z.v}</span>
        </div>
      );
      break;
    case 'str':
      body = (
        <div className="at-item-scroll">
          <span className="at-scroll-text">“{z.v}{z.n > z.v.length ? '…' : ''}”</span>
          <span className="at-scroll-len">{z.n} char{z.n === 1 ? '' : 's'}</span>
        </div>
      );
      break;
    case 'bool':
      body = (<div className="at-item-candle"><CandleArt on={z.v} /><span className="at-item-val">{z.v ? 'True' : 'False'}</span></div>);
      break;
    case 'none':
      body = <div className="at-item-none">None<span>an empty jar</span></div>;
      break;
    case 'list': case 'tuple': case 'set':
      body = (
        <div className={`at-rack is-${z.t}`}>
          <div className="at-rack-slots">
            {z.items.length === 0 && <span className="at-rack-empty">empty</span>}
            {z.items.map((x, i) => (
              <span key={i} className="at-rack-slot">
                <Chip z={x} />
                {z.t !== 'set' && <span className="at-rack-i">{i}</span>}
              </span>
            ))}
            {z.n > z.items.length && <span className="at-rack-more">+{z.n - z.items.length}</span>}
          </div>
          <div className="at-rack-shelf" />
          {z.t === 'tuple' && <span className="at-rack-seal" title="A tuple is sealed: it can't be changed">sealed</span>}
        </div>
      );
      break;
    case 'range':
      body = <div className="at-rod"><span>{z.r}</span><span className="at-rod-ticks">{Array.from({ length: Math.min(z.n, 14) }, (_, i) => <i key={i} />)}</span></div>;
      break;
    case 'dict':
      body = (
        <div className="at-cabinet">
          {z.items.length === 0 && <span className="at-rack-empty">no drawers yet</span>}
          {z.items.map(([k, x], i) => (
            <div key={i} className="at-drawer">
              <span className="at-drawer-key">{k}</span>
              <span className="at-drawer-knob" />
              <Chip z={x} />
            </div>
          ))}
          {z.n > z.items.length && <div className="at-rack-more">+{z.n - z.items.length} drawers</div>}
        </div>
      );
      break;
    case 'fn':
      kind = 'fn';
      body = <div className="at-recipe"><span className="at-recipe-kw">{z.async ? 'async def' : 'def'}</span> {z.name}<span className="at-dim">{z.sig}</span></div>;
      break;
    case 'class':
      body = (
        <div className="at-blueprint">
          <div className="at-blueprint-name">class {z.name}{z.bases?.length ? `(${z.bases.join(', ')})` : ''}</div>
          <div className="at-blueprint-ms">{z.methods.map((m) => <span key={m}>{m}</span>)}</div>
        </div>
      );
      break;
    case 'obj':
      body = (
        <div className="at-golem">
          <GolemArt />
          <div>
            <div className="at-golem-cls">{z.cls}</div>
            {z.attrs.map(([k, x]) => <div key={k} className="at-golem-attr"><span>.{k}</span> <Chip z={x} /></div>)}
          </div>
        </div>
      );
      break;
    case 'gen':
      body = <div className="at-spool"><span className="at-spool-wheel" />{z.name}<span className="at-dim"> · {z.state}</span></div>;
      break;
    default:
      body = <div className="at-crate">{z.r}</div>;
  }
  return (
    <motion.div
      layout
      className={`at-item at-item--${kind}${changed ? ' is-changed' : ''}${z.given ? ' is-given' : ''}`}
      initial={{ opacity: 0, y: -14, rotate: -2 }}
      animate={{ opacity: 1, y: 0, rotate: 0 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{ type: 'spring', stiffness: 260, damping: 22 }}
    >
      <div className="at-item-tag">
        <span className="at-item-name">{name}</span>
        {z.given && <span className="at-item-given">given</span>}
        {scope && <span className="at-item-scope">{scope}</span>}
      </div>
      {body}
      {changed && <span className="at-item-splash" aria-hidden="true" />}
    </motion.div>
  );
}

// The shelf for one scope (the module, or a function that is running).
export function Shelf({ stack, prevStack, emptyNote }) {
  const scopes = stack || [];
  const prev = useMemo(() => {
    const m = new Map();
    (prevStack || []).forEach((s) => s.vars.forEach(([k, z]) => m.set(`${s.name}:${k}`, JSON.stringify(z))));
    return m;
  }, [prevStack]);
  if (!scopes.length || scopes.every((s) => !s.vars.length)) {
    return <div className="at-shelf-empty">{emptyNote || 'Nothing on the shelf yet. Run your spell and every variable it makes appears here.'}</div>;
  }
  return (
    <div className="at-shelves">
      {scopes.map((s, si) => (
        <div key={`${s.name}-${si}`} className={`at-shelf${s.name === '<module>' ? '' : ' is-call'}`}>
          {s.name !== '<module>' && <div className="at-shelf-label">inside <code>{s.name}()</code>{si === 0 ? ' · running now' : ''}</div>}
          <div className="at-shelf-items">
            <AnimatePresence initial={false}>
              {s.vars.map(([k, z]) => {
                const key = `${s.name}:${k}`;
                const changed = prevStack && prev.get(key) !== JSON.stringify(z);
                return <Item key={key} name={k} z={z} changed={changed} />;
              })}
            </AnimatePresence>
          </div>
          <div className="at-shelf-plank" />
        </div>
      ))}
    </div>
  );
}

// What the spell printed, written into the ledger line by line.
export function Ledger({ text, error, note, placeholder }) {
  const lines = text ? text.replace(/\n$/, '').split('\n') : [];
  return (
    <div className="at-ledger" aria-live="polite">
      {lines.length === 0 && !error && <div className="at-ledger-empty">{placeholder}</div>}
      <ol>
        {lines.map((l, i) => (
          <motion.li key={`${i}-${l}`} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25 }}>
            <span>{l || ' '}</span>
          </motion.li>
        ))}
      </ol>
      {error}
      {note}
    </div>
  );
}
