// The control panel for whatever module is selected: a rotary size selector,
// thumbwheel counters, piano-key option buttons and flip switches.
import React from 'react';
import { TYPES, SIZES, WORKER_RATE, nodeCost } from '../engine/catalog.js';
import { fmtRps, hotShare } from '../engine/sim.js';
import { FACE, Glyph } from './Board.jsx';
import { Screws } from './Bits.jsx';

function Rotary({ value, options, onChange, disabled, sub }) {
  const i = Math.max(0, options.indexOf(value));
  const n = options.length;
  const spread = n > 1 ? 110 : 0;
  const angOf = (j) => -spread / 2 + (n > 1 ? (j * spread) / (n - 1) : 0);
  const step = () => !disabled && onChange(options[(i + 1) % n]);
  return (
    <div className={`hg-rotary${disabled ? ' is-disabled' : ''}`}>
      <div className="hg-rotary-dial">
        {options.map((o, j) => {
          const a = (angOf(j) * Math.PI) / 180;
          return (
            <button
              key={o}
              className={`hg-rotary-pos${o === value ? ' is-on' : ''}`}
              style={{ left: `${50 + Math.sin(a) * 47}%`, top: `${58 - Math.cos(a) * 52}%` }}
              disabled={disabled}
              onClick={() => onChange(o)}
              aria-pressed={o === value}
            >
              <b>{o}</b>{sub && <small>{sub(o)}</small>}
            </button>
          );
        })}
        <button className="hg-knob" style={{ '--a': `${angOf(i)}deg` }} onClick={step} disabled={disabled} aria-label={`Size ${value}, turn to change`}>
          <span className="hg-knob-pointer" />
        </button>
      </div>
    </div>
  );
}

function Thumbwheel({ value, min, max, onChange, disabled, label }) {
  const s = String(value).padStart(2, '0');
  return (
    <div className="hg-thumb" aria-label={label}>
      <button aria-label="Fewer" disabled={disabled || value <= min} onClick={() => onChange(Math.max(min, value - 1))}>−</button>
      <span className="hg-thumb-win">{s.split('').map((d, k) => <span key={k}>{d}</span>)}</span>
      <button aria-label="More" disabled={disabled || value >= max} onClick={() => onChange(Math.min(max, value + 1))}>+</button>
    </div>
  );
}

function Keys({ value, options, onChange, disabled, render }) {
  return (
    <div className="hg-keys" role="radiogroup">
      {options.map((o) => (
        <button key={String(o)} role="radio" aria-checked={value === o} className={value === o ? 'is-on' : ''} disabled={disabled} onClick={() => onChange(o)}>
          <i />{render ? render(o) : String(o)}
        </button>
      ))}
    </div>
  );
}

function Flip({ on, onChange, disabled, label }) {
  return (
    <button className={`hg-flip${on ? ' is-on' : ''}`} role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)}>
      <span className="hg-flip-plate"><em>OFF</em><em>ON</em></span>
      <span className="hg-flip-lever" />
    </button>
  );
}

const optLabel = (k, v) => {
  if (k === 'shardKey') return { user_id: 'hash(user_id)', country: 'country', created_at: 'created_at' }[v];
  return String(v);
};

export default function Inspector({ graph, selected, onChange, onSelect, running, regions, info }) {
  if (selected?.edge) {
    const [a, b] = selected.edge.split('>');
    const na = graph.nodes.find((n) => n.id === a);
    const nb = graph.nodes.find((n) => n.id === b);
    if (!na || !nb) return null;
    return (
      <div className="hg-panel hg-ctl">
        <Screws />
        <div className="hg-ctl-plate"><span>PATCH CABLE</span></div>
        <p className="hg-ctl-blurb">{TYPES[na.type].label} → {TYPES[nb.type].label}{na.type === 'db' ? '. The replica receives every change the primary makes.' : '.'}</p>
        {!running && (
          <button className="hg-btn hg-btn--danger" onClick={() => { onChange({ ...graph, edges: graph.edges.filter(([x, y]) => `${x}>${y}` !== selected.edge) }); onSelect(null); }}>
            Unplug cable
          </button>
        )}
      </div>
    );
  }
  const n = selected?.node && graph.nodes.find((m) => m.id === selected.node);
  if (!n) return null;
  const T = TYPES[n.type];
  const c = n.cfg;
  const set = (patch) => onChange({ ...graph, nodes: graph.nodes.map((m) => (m.id === n.id ? { ...m, cfg: { ...m.cfg, ...patch } } : m)) });
  const lock = running;

  return (
    <div className="hg-panel hg-ctl" style={{ '--face': FACE[n.type].bg, '--ink': FACE[n.type].ink }}>
      <Screws />
      <div className="hg-ctl-plate"><Glyph type={n.type} size={18} /><span>{T.label}</span></div>
      <p className="hg-ctl-blurb">{T.blurb}</p>

      {info && !info.down && n.type !== 'users' && info.load > 0 && (
        <div className="hg-ctl-live">
          <span>{fmtRps(info.load)}/s</span>
          <span className={info.u > 1 ? 'is-bad' : info.u > 0.8 ? 'is-warn' : 'is-ok'}>{Math.round((info.u || 0) * 100)}% load</span>
          {info.hit != null && <span>{Math.round(info.hit * 100)}% hits</span>}
          {info.delay > 0 && <span>{Number.isFinite(info.delay) ? `${info.delay.toFixed(1)} s behind` : 'never drains'}</span>}
        </div>
      )}
      {info?.wasted && <p className="hg-ctl-warn">Only 1 of these {c.count} servers gets traffic. Nothing is splitting requests between them.</p>}
      {info?.orphan && <p className="hg-ctl-warn">This replica isn't fed by a primary database, so it has no data.</p>}

      {T.sizes && (
        <div className="hg-field">
          <label>Size</label>
          <Rotary
            value={c.size}
            options={SIZES.filter((s) => T.sizes[s])}
            disabled={lock}
            onChange={(size) => set({ size })}
            sub={(s) => (T.sizes[s].cap ? fmtRps(T.sizes[s].cap) : `${Math.round(T.sizes[s].hit * 100)}%`)}
          />
          <div className="hg-field-help">
            {n.type === 'cache' ? 'Hit rate per size.' : n.type === 'app' ? 'Requests per second, per server.' : 'Units per second (a read is 1, a write is 3).'}
            {' '}Prices: {SIZES.filter((s) => T.sizes[s]).map((s) => `${s} $${T.sizes[s].cost}`).join(' · ')}
          </div>
        </div>
      )}

      {(n.type === 'app' || n.type === 'replica' || n.type === 'worker') && (
        <div className="hg-field hg-field--row">
          <label>{n.type === 'app' && c.autoscale ? 'Min servers' : n.type === 'worker' ? 'Workers' : 'Copies'}</label>
          <Thumbwheel label="count" value={c.count} min={1} max={T.maxCount} disabled={lock} onChange={(count) => set({ count, ...(n.type === 'app' ? { max: Math.max(c.max || count, count) } : {}) })} />
          {n.type === 'worker' && <div className="hg-field-help">{fmtRps(c.count * WORKER_RATE)} writes/s in total.</div>}
        </div>
      )}

      {n.type === 'app' && c.autoscale && (
        <div className="hg-field hg-field--row">
          <label>Max servers</label>
          <Thumbwheel label="max" value={c.max} min={c.count} max={T.maxCount} disabled={lock} onChange={(max) => set({ max })} />
        </div>
      )}

      {n.type === 'db' && (
        <div className="hg-field hg-field--row">
          <label>Shards</label>
          <Thumbwheel label="shards" value={c.shards || 1} min={1} max={T.maxShards} disabled={lock} onChange={(shards) => set({ shards })} />
          {(c.shards || 1) > 1 && <div className="hg-field-help">Hottest shard takes {Math.round(hotShare(c) * 100)}% of the load.</div>}
        </div>
      )}

      {Object.entries(T.options || {}).map(([k, o]) => {
        if (k === 'shardKey' && (c.shards || 1) < 2) return null;
        const bool = o.values.length === 2 && typeof o.values[0] === 'boolean';
        return (
          <div className={`hg-field${bool ? ' hg-field--row' : ''}`} key={k}>
            <label>{o.label}</label>
            {bool
              ? <Flip on={!!c[k]} disabled={lock} label={o.label} onChange={(v) => set({ [k]: v })} />
              : <Keys value={c[k]} options={o.values} disabled={lock} onChange={(v) => set({ [k]: v })} render={(v) => optLabel(k, v)} />}
            <div className="hg-field-help">{o.help}</div>
          </div>
        );
      })}

      {regions && T.regional && (
        <div className="hg-field">
          <label>Region</label>
          <Keys value={c.region} options={['us', 'eu']} disabled={lock} onChange={(region) => set({ region })} render={(r) => (r === 'us' ? 'US East' : 'Europe')} />
        </div>
      )}

      {n.type !== 'users' && (
        <div className="hg-ctl-foot">
          <span className="hg-tag">${nodeCost(n).toLocaleString()}<small>/mo{n.type === 'app' && c.autoscale ? ' at min' : ''}</small></span>
          {!lock && !n.locked && (
            <button className="hg-btn hg-btn--small hg-btn--danger" onClick={() => { onChange({ nodes: graph.nodes.filter((m) => m.id !== n.id), edges: graph.edges.filter(([a, b]) => a !== n.id && b !== n.id) }); onSelect(null); }}>
              Pull module
            </button>
          )}
        </div>
      )}
    </div>
  );
}
