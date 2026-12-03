import React from 'react';
import { Trash2, Minus, Plus, Link2 } from 'lucide-react';
import { TYPES, SIZES, WORKER_RATE, nodeCost } from '../engine/catalog.js';
import { fmtRps, hotShare } from '../engine/sim.js';
import { ICONS } from './Board.jsx';

function Seg({ value, options, onChange, disabled, render }) {
  return (
    <div className="hg-seg" role="radiogroup">
      {options.map((o) => (
        <button key={String(o)} role="radio" aria-checked={value === o} className={value === o ? 'is-on' : ''} disabled={disabled} onClick={() => onChange(o)}>
          {render ? render(o) : String(o)}
        </button>
      ))}
    </div>
  );
}

function Stepper({ value, min, max, onChange, disabled, suffix }) {
  return (
    <div className="hg-stepper">
      <button aria-label="Fewer" disabled={disabled || value <= min} onClick={() => onChange(Math.max(min, value - 1))}><Minus size={14} /></button>
      <span className="hg-mono">{value}{suffix}</span>
      <button aria-label="More" disabled={disabled || value >= max} onClick={() => onChange(Math.min(max, value + 1))}><Plus size={14} /></button>
    </div>
  );
}

const optLabel = (k, v) => {
  if (v === true) return 'On';
  if (v === false) return 'Off';
  if (k === 'shardKey') return { user_id: 'hash(user_id)', country: 'country', created_at: 'created_at' }[v];
  return v;
};

export default function Inspector({ graph, selected, onChange, onSelect, running, regions, info }) {
  if (selected?.edge) {
    const [a, b] = selected.edge.split('>');
    const na = graph.nodes.find((n) => n.id === a);
    const nb = graph.nodes.find((n) => n.id === b);
    if (!na || !nb) return null;
    return (
      <div className="hg-inspector">
        <div className="hg-insp-title"><Link2 size={16} /> Connection</div>
        <p className="hg-dim">{TYPES[na.type].label} → {TYPES[nb.type].label}{na.type === 'db' ? ': the replica receives every change from the primary.' : ''}</p>
        {!running && (
          <button className="hg-btn hg-btn--danger" onClick={() => { onChange({ ...graph, edges: graph.edges.filter(([x, y]) => `${x}>${y}` !== selected.edge) }); onSelect(null); }}>
            <Trash2 size={14} /> Remove connection
          </button>
        )}
      </div>
    );
  }
  const n = selected?.node && graph.nodes.find((m) => m.id === selected.node);
  if (!n) return null;
  const T = TYPES[n.type];
  const Icon = ICONS[n.type];
  const c = n.cfg;
  const set = (patch) => onChange({ ...graph, nodes: graph.nodes.map((m) => (m.id === n.id ? { ...m, cfg: { ...m.cfg, ...patch } } : m)) });
  const lock = running;

  return (
    <div className="hg-inspector" style={{ '--c': T.color }}>
      <div className="hg-insp-title"><span className="hg-insp-icon"><Icon size={16} /></span> {T.label}</div>
      <p className="hg-dim hg-small">{T.blurb}</p>

      {info && !info.down && n.type !== 'users' && info.load > 0 && (
        <div className="hg-insp-live">
          <span>{fmtRps(info.load)}/s</span>
          <span className={info.u > 1 ? 'is-bad' : info.u > 0.8 ? 'is-warn' : 'is-ok'}>{Math.round((info.u || 0) * 100)}% load</span>
          {info.hit != null && <span>{Math.round(info.hit * 100)}% hits</span>}
          {info.delay > 0 && <span>{Number.isFinite(info.delay) ? `${info.delay.toFixed(1)} s behind` : 'never drains'}</span>}
        </div>
      )}
      {info?.wasted && <p className="hg-warn hg-small">Without a load balancer in front, only 1 of these {c.count} servers gets any traffic.</p>}
      {info?.orphan && <p className="hg-warn hg-small">This replica is not linked from a primary database, so it has no data.</p>}

      {T.sizes && (
        <div className="hg-field">
          <label>Size</label>
          <Seg
            value={c.size}
            options={SIZES.filter((s) => T.sizes[s])}
            disabled={lock}
            onChange={(size) => set({ size })}
            render={(s) => <><b>{s}</b><small>{T.sizes[s].cap ? fmtRps(T.sizes[s].cap) : `${Math.round(T.sizes[s].hit * 100)}%`}</small><small>${T.sizes[s].cost}</small></>}
          />
          <div className="hg-field-help">{n.type === 'cache' ? 'Hit rate and monthly cost.' : n.type === 'app' ? 'Requests per second and monthly cost, per server.' : 'Capacity units per second (a read is 1, a write is 3) and monthly cost.'}</div>
        </div>
      )}

      {(n.type === 'app' || n.type === 'replica' || n.type === 'worker') && (
        <div className="hg-field">
          <label>{n.type === 'app' && c.autoscale ? 'Min servers' : n.type === 'worker' ? 'Workers' : 'Count'}</label>
          <Stepper value={c.count} min={1} max={T.maxCount} disabled={lock} onChange={(count) => set({ count, ...(n.type === 'app' ? { max: Math.max(c.max || count, count) } : {}) })} />
          {n.type === 'worker' && <div className="hg-field-help">{fmtRps(c.count * WORKER_RATE)} writes/s in total.</div>}
        </div>
      )}

      {n.type === 'db' && (
        <div className="hg-field">
          <label>Shards</label>
          <Stepper value={c.shards || 1} min={1} max={T.maxShards} disabled={lock} onChange={(shards) => set({ shards })} />
          {(c.shards || 1) > 1 && <div className="hg-field-help">Hottest shard gets {Math.round(hotShare(c) * 100)}% of the traffic.</div>}
        </div>
      )}

      {Object.entries(T.options || {}).map(([k, o]) => {
        if (k === 'shardKey' && (c.shards || 1) < 2) return null;
        return (
          <div className="hg-field" key={k}>
            <label>{o.label}</label>
            <Seg value={c[k]} options={o.values} disabled={lock} onChange={(v) => set({ [k]: v })} render={(v) => optLabel(k, v)} />
            <div className="hg-field-help">{o.help}</div>
          </div>
        );
      })}

      {n.type === 'app' && c.autoscale && (
        <div className="hg-field">
          <label>Max servers</label>
          <Stepper value={c.max} min={c.count} max={T.maxCount} disabled={lock} onChange={(max) => set({ max })} />
        </div>
      )}

      {regions && T.regional && (
        <div className="hg-field">
          <label>Region</label>
          <Seg value={c.region} options={['us', 'eu']} disabled={lock} onChange={(region) => set({ region })} render={(r) => (r === 'us' ? 'US East' : 'Europe')} />
        </div>
      )}

      {n.type !== 'users' && (
        <div className="hg-insp-foot">
          <span className="hg-mono">${nodeCost(n).toLocaleString()}<span className="hg-dim">/mo{n.type === 'app' && c.autoscale ? ' at min' : ''}</span></span>
          {!lock && !n.locked && (
            <button className="hg-btn hg-btn--small hg-btn--danger" onClick={() => { onChange({ nodes: graph.nodes.filter((m) => m.id !== n.id), edges: graph.edges.filter(([a, b]) => a !== n.id && b !== n.id) }); onSelect(null); }}>
              <Trash2 size={13} /> Remove
            </button>
          )}
        </div>
      )}
    </div>
  );
}
