import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { colorFor, splitRef } from '../data/images.js';
import { kubeHelpers, endpointsOf, cpuOf } from '../engine/kube.js';
import { fmtSize } from '../engine/docker.js';
import { INK, PAPER, C, Box } from './Bits.jsx';

// The live port. Everything the player does in the console shows up here as
// physical cargo: containers set down by the gantry crane, ports as gates on
// the quay edge, networks as bunting, volumes as drums, builds as a stack of
// layers in the dry dock, and curl as a pilot boat that either docks or is
// turned away. Kubernetes levels swap the quay for the open sea: nodes are
// ships, pods are crates on deck, Services are lighthouses whose beams reach
// the pods they route to. Crates and pods are clickable.

const W = 1000;
const H = 360;
const NET_COLORS = [C.mustard, C.lilac, C.green, C.red, C.blue];
const tint = (hex) => hex || C.steel;

const statusOf = (c) => {
  if (c.status === 'running') return c.health?.status === 'unhealthy' ? 'unhealthy' : c.health?.status === 'starting' ? 'starting' : 'running';
  if (c.status === 'restarting') return 'restarting';
  if (c.status === 'exited') return c.exitCode === 0 ? 'done' : 'crashed';
  return 'created';
};
const LAMP = { running: C.green, starting: C.mustard, unhealthy: C.mustard, restarting: C.mustard, crashed: C.red, done: '#B9B2A4', created: '#B9B2A4' };

function Backdrop({ id, sea }) {
  return (
    <g aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F7EBD3" /><stop offset="1" stopColor={C.dusk} /></linearGradient>
        <linearGradient id={`${id}-sea`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={C.sea} /><stop offset="1" stopColor={C.seaDeep} /></linearGradient>
        <pattern id={`${id}-hatch`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="4" height="8" fill={INK} /><rect x="4" width="4" height="8" fill={C.mustard} /></pattern>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-sky)`} />
      <circle cx="868" cy="70" r="40" fill="#F4B26A" />
      <circle cx="868" cy="70" r="54" fill="#F4B26A" opacity="0.25" />
      <path d={`M0 ${sea - 24} l60 -18 l50 10 l70 -30 l60 22 l80 -12 l40 8 l70 -26 l90 20 l60 -8 l80 14 l70 -20 l90 18 l80 -6 l100 14 V${sea} H0z`} fill="#D8B48A" />
      <g fill="#C79C70">{[60, 170, 250, 380, 520, 640, 760, 900].map((x, i) => <rect key={x} x={x} y={sea - 22 - (i % 3) * 9} width={18 + (i % 2) * 10} height={22 + (i % 3) * 9} />)}</g>
      <rect y={sea} width={W} height={H - sea} fill={`url(#${id}-sea)`} />
      <g className="hb-swell" stroke={C.foam} strokeOpacity="0.45" strokeWidth="2" fill="none">
        {[0, 1, 2, 3].map((r) => <path key={r} d={Array.from({ length: 14 }, (_, i) => `M${i * 80 + (r % 2) * 40} ${sea + 14 + r * 26} q10 -5 20 0`).join(' ')} />)}
      </g>
    </g>
  );
}

// ── Docker quay ────────────────────────────────────────────────────
const QUAY_TOP = 268;
const QUAY_FRONT = 300;
const BOX_H = 56;

function layoutCrates(containers, hasBuild) {
  const left = 222;
  const right = hasBuild ? 800 : 950;
  const avail = right - left;
  const perRow = Math.max(1, Math.min(containers.length, Math.floor(avail / 112)));
  const w = Math.min(168, (avail - (perRow - 1) * 10) / perRow);
  return containers.map((c, i) => {
    const col = i % perRow;
    const tier = Math.floor(i / perRow);
    return { c, x: left + col * (w + 10), y: QUAY_TOP - BOX_H - tier * (BOX_H + 4), w, tier };
  });
}

function Smoke({ x, y }) {
  return (
    <g className="hb-smoke" aria-hidden="true">
      {[0, 1, 2].map((i) => <circle key={i} cx={x + i * 6} cy={y} r={7 + i * 2} fill="#6E6A64" opacity="0.5" style={{ animationDelay: `${i * 0.6}s` }} />)}
    </g>
  );
}

function Crate({ slot, onPick, nets, motionOn, isNew }) {
  const { c, x, y, w } = slot;
  const st = statusOf(c);
  const color = tint(c.color || colorFor(c.image));
  const img = c.image.replace(/:latest$/, '');
  const tilt = st === 'crashed' ? -3 : 0;
  const lbl = `${c.name}, ${img}, ${st}${c.ports.length ? `, ports ${c.ports.map((p) => `${p.host} to ${p.cont}`).join(', ')}` : ''}`;
  return (
    <motion.g
      initial={motionOn && isNew ? { y: -260, opacity: 1 } : false}
      animate={{ y: 0, opacity: 1 }}
      exit={motionOn ? { y: -260, opacity: 0, transition: { duration: 0.6, ease: 'easeIn' } } : { opacity: 0 }}
      transition={{ delay: isNew ? 0.55 : 0, type: 'spring', stiffness: 120, damping: 16 }}
    >
      <g
        className={`hb-crate hb-crate--${st}`}
        role="button"
        tabIndex={0}
        aria-label={lbl}
        onClick={() => onPick({ kind: 'container', name: c.name, st, x: (x + w / 2) / W, y: y / H })}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick({ kind: 'container', name: c.name, st, x: (x + w / 2) / W, y: y / H }); } }}
        transform={`rotate(${tilt} ${x} ${y + BOX_H})`}
      >
        <rect x={x - 4} y={y - 12} width={w + 8} height={BOX_H + 16} fill="transparent" />
        <Box x={x} y={y} w={w} h={BOX_H} color={color} label={c.name.replace(/^harbor[-_]/, '').replace(/-1$/, '')} sub={img} lamp={LAMP[st]} dim={st === 'done' || st === 'created'} doorsOpen={st === 'done'} />
        {c.restart && c.restart !== 'no' && <text x={x + w - 44} y={y + BOX_H - 9} className="hb-box-mark">↻</text>}
        {c.memory ? <text x={x + 8} y={y + 14} className="hb-box-mark hb-box-mark--sm">{Math.round(c.memory)}M</text> : null}
        {st === 'crashed' && (
          <g transform={`rotate(-6 ${x + w - 40} ${y + BOX_H + 4})`}>
            <rect x={x + w - 74} y={y + BOX_H - 8} width="64" height="20" fill={PAPER} stroke={C.red} strokeWidth="2.5" />
            <text x={x + w - 42} y={y + BOX_H + 7} className="hb-stamp">{c.oom ? 'OOM' : `EXIT ${c.exitCode}`}</text>
          </g>
        )}
        {(st === 'unhealthy' || st === 'restarting') && (
          <g transform={`translate(${x + w - 18} ${y - 20})`} className={st === 'restarting' ? 'hb-spin' : 'hb-blink'}>
            <path d="M0 -10 L11 9 H-11z" fill={C.mustard} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
            <text x="0" y="6" className="hb-warn-mark">!</text>
          </g>
        )}
        {nets.length > 0 && nets.map((n, i) => <rect key={n} x={x + 6 + i * 12} y={y - 8} width="9" height="9" fill={n} stroke={INK} strokeWidth="1.5" />)}
      </g>
      {st === 'crashed' && motionOn && <Smoke x={x + w * 0.35} y={y - 8} />}
    </motion.g>
  );
}

// Bunting for user-defined networks: a rope between every crate on the network.
function Bunting({ slots, net, color }) {
  const on = slots.filter((s) => s.c.networks.includes(net) && s.tier === 0);
  if (on.length < 2) return null;
  const pts = on.map((s) => [s.x + s.w / 2, s.y - 26]);
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  const flags = [];
  for (let i = 1; i < pts.length; i += 1) {
    const [x0, y0] = pts[i - 1]; const [x1, y1] = pts[i];
    d += ` Q${(x0 + x1) / 2} ${Math.max(y0, y1) + 22} ${x1} ${y1}`;
    for (let k = 1; k < 6; k += 1) {
      const t = k / 6;
      const fx = x0 + (x1 - x0) * t;
      const fy = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * (Math.max(y0, y1) + 22) + t * t * y1;
      flags.push(<path key={`${i}-${k}`} d={`M${fx - 5} ${fy} h10 l-5 10z`} fill={color} stroke={INK} strokeWidth="1.2" />);
    }
  }
  return (
    <g aria-hidden="true">
      <path d={d} fill="none" stroke={INK} strokeWidth="1.6" />
      {flags}
      <text x={pts[0][0] - 6} y={pts[0][1] - 6} className="hb-net-label" textAnchor="end">{net.replace(/^harbor_/, '')}</text>
    </g>
  );
}

function Crane({ x, lift, motionOn, top }) {
  return (
    <g aria-hidden="true">
      {/* legs on rails */}
      <g stroke={INK} strokeWidth="2.5" fill={C.red} strokeLinejoin="round">
        <path d="M188 300 L202 62 H214 L206 300z" />
        <path d="M974 300 L960 62 H972 L990 300z" />
        <rect x="182" y="296" width="30" height="8" fill={INK} />
        <rect x="968" y="296" width="30" height="8" fill={INK} />
      </g>
      {/* boom truss */}
      <rect x="170" y="54" width="830" height="16" fill={C.red} stroke={INK} strokeWidth="2.5" />
      <path d={Array.from({ length: 40 }, (_, i) => `M${172 + i * 20.6} 68 l10.3 -12 l10.3 12`).join(' ')} stroke={INK} strokeWidth="1.4" fill="none" />
      <rect x="196" y="22" width="56" height="34" fill={C.mustard} stroke={INK} strokeWidth="2.5" />
      <rect x="204" y="29" width="18" height="12" fill="#BFE3E8" stroke={INK} strokeWidth="1.5" />
      <rect x="228" y="29" width="18" height="12" fill="#BFE3E8" stroke={INK} strokeWidth="1.5" />
      <text x="224" y="52" className="hb-crane-no">03</text>
      {/* trolley + spreader */}
      <motion.g animate={{ x }} initial={false} transition={motionOn ? { type: 'spring', stiffness: 50, damping: 14 } : { duration: 0 }}>
        <rect x="-18" y="68" width="36" height="14" fill={C.mustard} stroke={INK} strokeWidth="2.5" />
        <motion.line
          key={`c${lift}`}
          x1="0" y1="82" x2="0"
          initial={{ y2: 96 }}
          animate={motionOn && lift ? { y2: [96, top - 6, top - 6, 96] } : { y2: 96 }}
          transition={{ duration: 1.5, times: [0, 0.4, 0.7, 1] }}
          stroke={INK} strokeWidth="2"
        />
        <motion.g key={`s${lift}`} initial={{ y: 0 }} animate={motionOn && lift ? { y: [0, top - 102, top - 102, 0] } : { y: 0 }} transition={{ duration: 1.5, times: [0, 0.4, 0.7, 1] }}>
          <rect x="-30" y="96" width="60" height="7" fill={INK} />
          <rect x="-34" y="102" width="6" height="6" fill={INK} /><rect x="28" y="102" width="6" height="6" fill={INK} />
        </motion.g>
      </motion.g>
    </g>
  );
}

function Yard({ images, pushed }) {
  const shown = images.slice(0, 7);
  return (
    <g aria-hidden="true">
      <text x="20" y="126" className="hb-zone">Image yard</text>
      <rect x="12" y="132" width="168" height={QUAY_TOP - 132} fill={PAPER} fillOpacity="0.35" stroke={INK} strokeWidth="1.5" strokeDasharray="5 4" />
      {shown.map((i, k) => {
        const w = Math.max(44, Math.min(150, 30 + Math.log10(1 + i.size) * 42));
        const y = QUAY_TOP - 20 - k * 19;
        const { repo, tag } = splitRef(i.ref);
        return (
          <g key={i.ref}>
            <rect x="20" y={y} width={w} height="17" fill={tint(i.color || colorFor(i.ref))} stroke={INK} strokeWidth="1.6" />
            <text x="25" y={y + 12} className="hb-yard-txt">{`${repo.replace(/^meridian\//, 'm/')}:${tag}`.slice(0, Math.floor(w / 6.2))}</text>
            <text x={20 + w + 4 > 150 ? 184 : 26 + w} y={y + 12} className="hb-yard-size" textAnchor={20 + w + 4 > 150 ? 'end' : 'start'}>{20 + w + 4 > 150 ? '' : fmtSize(i.size)}</text>
            {pushed[i.ref] && <text x={18 + w} y={y + 1} className="hb-yard-push">▲</text>}
          </g>
        );
      })}
      {!shown.length && <text x="102" y="210" className="hb-empty-txt" textAnchor="middle">no images yet</text>}
      {images.length > 7 && <text x="22" y={QUAY_TOP - 20 - 7 * 19 + 10} className="hb-yard-size">+{images.length - 7} more</text>}
    </g>
  );
}

function DryDock({ build, motionOn }) {
  const steps = build.steps.slice(-8);
  return (
    <g aria-label={`Last build: ${build.ok ? `${fmtSize(build.size)}` : 'failed'}`}>
      <text x="814" y="118" className="hb-zone">Dry dock · {build.ok ? fmtSize(build.size) : 'build failed'}</text>
      <rect x="810" y="124" width="146" height={QUAY_TOP - 124} fill={PAPER} fillOpacity="0.35" stroke={INK} strokeWidth="1.5" strokeDasharray="5 4" />
      {steps.map((s, i) => {
        const w = Math.max(50, Math.min(138, 40 + Math.log10(1 + s.size) * 36));
        const y = QUAY_TOP - 18 - i * 17;
        return (
          <motion.g key={`${i}-${s.text}`} initial={motionOn ? { y: -40, opacity: 0 } : false} animate={{ y: 0, opacity: 1 }} transition={{ delay: i * 0.08 }}>
            <rect x={883 - w / 2} y={y} width={w} height="15" fill={s.cached ? '#CFE6D6' : C.mustard} stroke={INK} strokeWidth="1.5" />
            <text x={883 - w / 2 + 4} y={y + 11} className="hb-layer-txt">{s.text.slice(0, Math.floor((w - 8) / 5.6))}</text>
            {s.cached && <text x={883 + w / 2 - 3} y={y + 11} className="hb-layer-cached" textAnchor="end">✓</text>}
          </motion.g>
        );
      })}
      {!build.ok && <g><rect x="828" y={QUAY_TOP - 18 - steps.length * 17} width="110" height="15" fill={C.red} stroke={INK} strokeWidth="1.5" /><text x="883" y={QUAY_TOP - 7 - steps.length * 17} className="hb-layer-txt hb-layer-txt--bad" textAnchor="middle">✗ build stopped</text></g>}
    </g>
  );
}

function Quay({ slots, onPick }) {
  return (
    <g>
      <path d={`M0 ${QUAY_TOP} H${W} V${QUAY_FRONT} H0z`} fill={C.concrete} stroke={INK} strokeWidth="2.5" />
      <rect x="0" y={QUAY_TOP + 4} width={W} height="4" fill={C.mustard} opacity="0.9" />
      <path d={`M0 ${QUAY_FRONT} H${W} V${QUAY_FRONT + 26} H0z`} fill="#8E8576" stroke={INK} strokeWidth="2.5" />
      {Array.from({ length: 21 }, (_, i) => <rect key={i} x={i * 50 + 10} y={QUAY_FRONT + 6} width="8" height="14" fill={INK} opacity="0.55" />)}
      {[60, 340, 620, 900].map((x) => <path key={x} d={`M${x} ${QUAY_TOP} v-8 h12 v8`} fill={INK} />)}
      {/* published ports: gate plates on the quay edge, under their crate */}
      {slots.filter((s) => s.tier === 0).map((s) => (
        <g key={s.c.id}>
          {s.c.ports.slice(0, 2).map((p, k) => (
            <g key={`${p.host}-${p.cont}`} className="hb-gate" role="button" tabIndex={-1} onClick={() => onPick({ kind: 'port', name: s.c.name, port: p.host, x: (s.x + 30 + k * 64) / W, y: QUAY_FRONT / H })}>
              <rect x={s.x + 4 + k * 64} y={QUAY_FRONT + 4} width="60" height="18" fill={C.mustard} stroke={INK} strokeWidth="2" />
              <text x={s.x + 34 + k * 64} y={QUAY_FRONT + 17} className="hb-gate-txt" textAnchor="middle">:{p.host}→{p.cont}</text>
            </g>
          ))}
          {s.c.mounts?.filter((m) => m.type === 'volume' || m.type === 'bind').slice(0, 2).map((m, k) => (
            <g key={m.source + m.target} transform={`translate(${s.x + s.w - 22 - k * 20} ${QUAY_TOP - 2})`} aria-hidden="true">
              <rect x="-8" y="-20" width="16" height="20" rx="3" fill={m.type === 'bind' ? C.lilac : C.blue} stroke={INK} strokeWidth="1.8" />
              <line x1="-8" y1="-13" x2="8" y2="-13" stroke={INK} strokeWidth="1.2" /><line x1="-8" y1="-7" x2="8" y2="-7" stroke={INK} strokeWidth="1.2" />
            </g>
          ))}
        </g>
      ))}
    </g>
  );
}

function PilotBoat({ curl, slots, motionOn }) {
  if (!curl) return null;
  const target = curl.container ? slots.find((s) => s.c.name === curl.container) : null;
  const tx = target ? target.x + target.w / 2 : 600;
  const ok = curl.ok;
  const y = 336;
  return (
    <motion.g key={curl.n} initial={motionOn ? { x: -80 } : { x: tx }} animate={{ x: tx }} transition={{ duration: motionOn ? 1.1 : 0, ease: 'easeOut' }} aria-hidden="true">
      <g className="hb-bob">
        <path d={`M-26 ${y - 6} h52 l-8 14 h-38z`} fill={PAPER} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        <rect x="-10" y={y - 18} width="18" height="12" fill={C.red} stroke={INK} strokeWidth="2" />
        <rect x="-6" y={y - 15} width="6" height="5" fill="#BFE3E8" />
      </g>
      <motion.g initial={motionOn ? { opacity: 0, y: 8 } : false} animate={{ opacity: 1, y: 0 }} transition={{ delay: motionOn ? 1.1 : 0 }}>
        <rect x="18" y={y - 46} width={ok ? 70 : 96} height="22" rx="3" fill={ok ? C.green : C.red} stroke={INK} strokeWidth="2" />
        <text x={ok ? 53 : 66} y={y - 31} className="hb-bubble" textAnchor="middle">{ok ? `:${curl.port} ✓` : `:${curl.port} refused`}</text>
      </motion.g>
    </motion.g>
  );
}

function DockerScene({ w, motionOn, onPick }) {
  const images = Object.values(w.images).filter((i) => !i.ref.startsWith('<none>')).sort((a, b) => b.created - a.created);
  const build = [...w.builds].reverse().find((b) => !b.setup);
  const slots = layoutCrates(w.containers, !!build);
  const userNets = Object.values(w.networks).filter((n) => !n.builtin).map((n) => n.name);
  const netColor = Object.fromEntries(userNets.map((n, i) => [n, NET_COLORS[i % NET_COLORS.length]]));
  // Crane follows the newest crate.
  const seen = useRef(null);
  const [lift, setLift] = useState(0);
  const newest = slots.reduce((a, s) => (!a || s.c.created > a.c.created ? s : a), null);
  const fresh = useMemo(() => new Set(), []);
  if (seen.current === null) { seen.current = new Set(w.containers.map((c) => c.id)); }
  const newIds = w.containers.filter((c) => !seen.current.has(c.id)).map((c) => c.id);
  newIds.forEach((id) => fresh.add(id));
  useEffect(() => {
    if (newIds.length) { newIds.forEach((id) => seen.current.add(id)); setLift((n) => n + 1); }
  });
  const craneX = newest ? newest.x + newest.w / 2 : 520;
  const last = w.curls.length ? { ...w.curls[w.curls.length - 1], n: w.curls.length } : null;

  return (
    <>
      <Backdrop id="hbd" sea={150} />
      <Yard images={images} pushed={w.pushed} />
      {build && <DryDock build={build} motionOn={motionOn} />}
      <Quay slots={slots} onPick={onPick} />
      {userNets.map((n) => <Bunting key={n} slots={slots} net={n} color={netColor[n]} />)}
      <AnimatePresence initial={false}>
        {slots.map((s) => <Crate key={s.c.id} slot={s} onPick={onPick} motionOn={motionOn} isNew={fresh.has(s.c.id)} nets={s.c.networks.filter((n) => netColor[n]).map((n) => netColor[n])} />)}
      </AnimatePresence>
      {!slots.length && (
        <g aria-hidden="true">
          <rect x="420" y={QUAY_TOP - BOX_H} width="180" height={BOX_H} fill="none" stroke={INK} strokeWidth="2" strokeDasharray="7 6" opacity="0.6" />
          <text x="510" y={QUAY_TOP - 22} className="hb-empty-txt" textAnchor="middle">empty berth</text>
        </g>
      )}
      <Crane x={craneX} lift={lift} motionOn={motionOn} top={newest ? newest.y : 200} />
      <PilotBoat curl={last} slots={slots} motionOn={motionOn} />
    </>
  );
}

// ── Kubernetes fleet ───────────────────────────────────────────────
function podState(p) {
  const s = p.status || {};
  if (s.phase === 'Succeeded') return 'done';
  if (s.phase === 'Failed' || ['CrashLoopBackOff', 'OOMKilled', 'ImagePullBackOff', 'CreateContainerConfigError', 'ErrImagePull'].includes(s.reason)) return 'crashed';
  if (s.phase === 'Running' && s.ready) return 'running';
  if (s.phase === 'Running') return 'unready';
  return 'pending';
}
const POD_LAMP = { running: C.green, unready: C.mustard, pending: '#B9B2A4', crashed: C.red, done: '#B9B2A4' };
const SHORT = { CrashLoopBackOff: 'CRASH', OOMKilled: 'OOM', ImagePullBackOff: 'PULL', ErrImagePull: 'PULL', CreateContainerConfigError: 'CFG' };

function PodBox({ p, x, y, w, h, onPick, motionOn }) {
  const st = podState(p);
  const img = p.spec.containers[0]?.image || '';
  const app = p.metadata.labels?.app || p.metadata.name.split('-')[0];
  const pick = () => onPick({ kind: 'pod', name: p.metadata.name, ns: p.metadata.namespace, st, x: (x + w / 2) / W, y: y / H });
  return (
    <motion.g
      initial={motionOn ? { y: -120, opacity: 0 } : false}
      animate={{ y: 0, opacity: st === 'done' ? 0.55 : 1 }}
      exit={motionOn ? { y: 40, opacity: 0 } : { opacity: 0 }}
      transition={{ type: 'spring', stiffness: 140, damping: 15 }}
    >
      <g className={`hb-crate hb-pod--${st}`} role="button" tabIndex={0} aria-label={`pod ${p.metadata.name}, ${p.status?.reason || p.status?.phase}`} onClick={pick} onKeyDown={(e) => { if (e.key === 'Enter') pick(); }}>
        <rect x={x} y={y} width={w} height={h} fill={tint(colorFor(img))} stroke={INK} strokeWidth="2" />
        <line x1={x + w - 6} y1={y + 3} x2={x + w - 6} y2={y + h - 3} stroke={INK} strokeWidth="1.3" />
        <text x={x + 3} y={y + h / 2 + 3.5} className="hb-pod-txt">{app.slice(0, Math.floor((w - 8) / 5.4))}</text>
        <circle cx={x + w - 6} cy={y - 3} r="3.4" fill={POD_LAMP[st]} stroke={INK} strokeWidth="1.4" className={st === 'unready' || st === 'pending' ? 'hb-blink' : ''} />
        {st === 'crashed' && <text x={x + w / 2} y={y - 6} className="hb-pod-flag" textAnchor="middle">{SHORT[p.status?.reason] || 'FAIL'}</text>}
      </g>
    </motion.g>
  );
}

function ShipNode({ n, i, x, w, pods, podPos, onPick, motionOn }) {
  const used = pods.reduce((s, p) => s + (p.spec.containers || []).reduce((a, c) => a + cpuOf(c.resources?.requests?.cpu), 0), 0);
  const load = Math.min(1, used / n.cpu);
  const water = 300;
  const sink = load * 14;
  const deck = water - 34 + sink;
  return (
    <g className="hb-ship" style={{ '--bob': `${i * 0.8}s` }}>
      <g>
        {/* superstructure */}
        <rect x={x + w - 62} y={deck - 46} width="44" height="46" fill={PAPER} stroke={INK} strokeWidth="2.5" />
        {[0, 1, 2].map((k) => <rect key={k} x={x + w - 56 + k * 12} y={deck - 38} width="8" height="7" fill="#BFE3E8" stroke={INK} strokeWidth="1.2" />)}
        <rect x={x + w - 46} y={deck - 66} width="14" height="20" fill={C.red} stroke={INK} strokeWidth="2.5" />
        {/* hull */}
        <path d={`M${x} ${deck} H${x + w} L${x + w - 22} ${water + 22} H${x + 18}z`} fill={C.blue} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        <path d={`M${x + 9} ${water + 6 - sink * 0.2} H${x + w - 11} L${x + w - 22} ${water + 22} H${x + 18}z`} fill={C.red} opacity="0.9" />
        <text x={x + 26} y={deck + 18} className="hb-hull-name">{n.name}</text>
        <text x={x + w - 26} y={deck + 18} className="hb-hull-cpu" textAnchor="end">{Math.round(used)}/{n.cpu}m</text>
      </g>
      <AnimatePresence initial={false}>
        {pods.map((p) => { const pos = podPos[p.metadata.uid ?? p.metadata.name]; return <PodBox key={`${p.metadata.namespace}/${p.metadata.name}`} p={p} {...pos} onPick={onPick} motionOn={motionOn} />; })}
      </AnimatePresence>
    </g>
  );
}

function Lighthouse({ x, y, lit, name, sub }) {
  return (
    <g>
      <path d={`M${x - 11} ${y + 70} L${x - 7} ${y + 14} H${x + 7} L${x + 11} ${y + 70}z`} fill={PAPER} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
      <path d={`M${x - 9.5} ${y + 30} H${x + 9.5} L${x + 10.2} ${y + 40} H${x - 10.2}z M${x - 8.4} ${y + 52} H${x + 8.4} L${x + 9.2} ${y + 60} H${x - 9.2}z`} fill={C.red} />
      <rect x={x - 9} y={y} width="18" height="14" fill={lit ? '#FFE08A' : '#8C877D'} stroke={INK} strokeWidth="2.2" className={lit ? 'hb-glow' : ''} />
      <path d={`M${x - 11} ${y} L${x} ${y - 9} L${x + 11} ${y}z`} fill={INK} />
      <text x={x} y={y + 86} className="hb-lh-name" textAnchor="middle">{name}</text>
      {sub && <text x={x} y={y + 97} className="hb-lh-sub" textAnchor="middle">{sub}</text>}
    </g>
  );
}

function KubeScene({ w, motionOn, onPick }) {
  const k8s = w.kube;
  const pods = kubeHelpers.list(k8s, 'Pod', '*');
  const svcs = kubeHelpers.list(k8s, 'Service', '*');
  const ings = kubeHelpers.list(k8s, 'Ingress', '*');
  const hpas = kubeHelpers.list(k8s, 'HorizontalPodAutoscaler', '*');
  const pending = pods.filter((p) => !p.spec.nodeName);
  const nodes = k8s.nodes;
  const seaLeft = 20; const seaRight = 770;
  const sw = Math.min(250, (seaRight - seaLeft) / nodes.length - 14);
  const shipX = (i) => seaLeft + i * (sw + 14);
  // Pod positions on each deck.
  const podPos = {};
  const loads = {};
  nodes.forEach((n, i) => {
    const onboard = pods.filter((p) => p.spec.nodeName === n.name);
    const used = onboard.reduce((s, p) => s + (p.spec.containers || []).reduce((a, c) => a + cpuOf(c.resources?.requests?.cpu), 0), 0);
    loads[n.name] = Math.min(1, used / n.cpu);
    const deck = 300 - 34 + loads[n.name] * 14;
    const cols = Math.max(1, Math.floor((sw - 76) / 46));
    const pw = Math.min(44, (sw - 76) / Math.min(cols, Math.max(1, onboard.length)) - 3);
    onboard.forEach((p, k) => {
      const col = k % cols; const tier = Math.floor(k / cols);
      podPos[p.metadata.uid ?? p.metadata.name] = { x: shipX(i) + 12 + col * (pw + 3), y: deck - 26 - tier * 28, w: pw, h: 24 };
    });
  });
  pending.forEach((p, k) => { podPos[p.metadata.uid ?? p.metadata.name] = { x: 26 + k * 46, y: 110, w: 42, h: 24 }; });
  const lhX = (i) => 810 + (i % 4) * 46;
  const lhY = (i) => 128 + Math.floor(i / 4) * 0;
  const shownSvcs = svcs.slice(0, 4);

  return (
    <>
      <Backdrop id="hbk" sea={140} />
      {/* breakwater for the lighthouses */}
      <path d="M780 252 Q880 236 1000 244 V262 H780z" fill="#8E8576" stroke={INK} strokeWidth="2.5" />
      {/* beams: Service -> each ready endpoint pod */}
      <g aria-hidden="true">
        {shownSvcs.map((s, i) => endpointsOf(k8s, s).map((e) => {
          const pos = podPos[e.pod.metadata.uid ?? e.pod.metadata.name];
          if (!pos) return null;
          return <line key={`${s.metadata.name}-${e.pod.metadata.name}`} x1={lhX(i)} y1={lhY(i) + 7} x2={pos.x + pos.w / 2} y2={pos.y} className="hb-beam" />;
        }))}
      </g>
      {shownSvcs.map((s, i) => {
        const eps = endpointsOf(k8s, s).length;
        return (
          <g key={`${s.metadata.namespace}/${s.metadata.name}`} role="button" tabIndex={0} className="hb-crate" aria-label={`Service ${s.metadata.name}, ${eps} endpoints`} onClick={() => onPick({ kind: 'svc', name: s.metadata.name, ns: s.metadata.namespace, x: lhX(i) / W, y: lhY(i) / H })}>
            <Lighthouse x={lhX(i)} y={lhY(i)} lit={eps > 0} name={s.metadata.name.slice(0, 9)} sub={`${eps} ep · ${s.spec.type === 'LoadBalancer' ? 'LB' : s.spec.type === 'NodePort' ? 'NP' : s.spec.clusterIP === 'None' ? 'hdls' : 'CIP'}`} />
          </g>
        );
      })}
      {svcs.length > 4 && <text x="990" y="120" className="hb-lh-sub" textAnchor="end">+{svcs.length - 4} more services</text>}
      {!svcs.length && <text x="885" y="226" className="hb-empty-txt" textAnchor="middle">no Services: no light</text>}
      {nodes.map((n, i) => (
        <ShipNode key={n.name} n={n} i={i} x={shipX(i)} w={sw} pods={pods.filter((p) => p.spec.nodeName === n.name)} podPos={podPos} onPick={onPick} motionOn={motionOn} />
      ))}
      {pending.length > 0 && (
        <g>
          <rect x="18" y="104" width={Math.min(560, 16 + pending.length * 46)} height="36" fill={`url(#hbk-hatch)`} stroke={INK} strokeWidth="2" opacity="0.9" />
          <text x="22" y="98" className="hb-zone hb-zone--warn">Pending · no ship will take these</text>
          <AnimatePresence initial={false}>
            {pending.map((p) => <PodBox key={`${p.metadata.namespace}/${p.metadata.name}`} p={p} {...podPos[p.metadata.uid ?? p.metadata.name]} onPick={onPick} motionOn={motionOn} />)}
          </AnimatePresence>
        </g>
      )}
      {(ings.length > 0 || hpas.length > 0) && (
        <g>
          {ings.slice(0, 1).map((g) => (
            <g key={g.metadata.name} aria-label={`Ingress ${g.metadata.name}`}>
              <path d="M600 92 v-40 q40 -26 80 0 v40" fill="none" stroke={INK} strokeWidth="6" />
              <path d="M600 92 v-40 q40 -26 80 0 v40" fill="none" stroke={C.mustard} strokeWidth="3" />
              <text x="640" y="44" className="hb-lh-name" textAnchor="middle">{(g.spec.rules?.[0]?.host || g.metadata.name).slice(0, 18)}</text>
              <text x="640" y="106" className="hb-lh-sub" textAnchor="middle">ingress gate</text>
            </g>
          ))}
          {hpas.slice(0, 1).map((h) => {
            const cur = h.status?.current ?? 0; const tgt = h.status?.target ?? 50;
            const a = Math.PI * (1 - Math.min(1.5, cur / 100) / 1.5);
            return (
              <g key={h.metadata.name} aria-label={`Autoscaler ${h.metadata.name}: ${cur}% of ${tgt}%`}>
                <path d="M700 92 a30 30 0 0 1 60 0" fill={PAPER} stroke={INK} strokeWidth="2.5" />
                <line x1="730" y1="92" x2={730 + Math.cos(a) * 24} y2={92 - Math.sin(a) * 24} stroke={C.red} strokeWidth="3" strokeLinecap="round" style={{ transition: 'all .6s' }} />
                <text x="730" y="106" className="hb-lh-sub" textAnchor="middle">autopilot {cur}%/{tgt}%</text>
                <text x="730" y="56" className="hb-lh-name" textAnchor="middle">{h.spec.minReplicas ?? 1}–{h.spec.maxReplicas}</text>
              </g>
            );
          })}
        </g>
      )}
    </>
  );
}

export default function DockScene({ world, motionOn, onPick = () => {} }) {
  if (!world) return null;
  const kube = !!world.kube;
  const count = kube ? kubeHelpers.list(world.kube, 'Pod', '*').length : world.containers.length;
  return (
    <div className={`hb-scene${kube ? ' hb-scene--fleet' : ''}${motionOn ? '' : ' is-still'}`}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={kube ? `The fleet: ${world.kube.nodes.length} ships, ${count} pods` : `The quay: ${count} containers`} preserveAspectRatio="xMidYMid meet">
        {kube ? <KubeScene w={world} motionOn={motionOn} onPick={onPick} /> : <DockerScene w={world} motionOn={motionOn} onPick={onPick} />}
      </svg>
    </div>
  );
}
