import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { colorFor, splitRef } from '../data/images.js';
import { kubeHelpers, endpointsOf, cpuOf } from '../engine/kube.js';
import { fmtSize } from '../engine/docker.js';

const statusOf = (c) => {
  if (c.status === 'running') return c.health?.status === 'unhealthy' ? 'unhealthy' : 'running';
  if (c.status === 'restarting') return 'restarting';
  if (c.status === 'exited') return c.exitCode === 0 ? 'done' : 'crashed';
  return 'created';
};

function Crate({ c, motionOn }) {
  const st = statusOf(c);
  const net = c.networks.find((n) => n !== 'bridge');
  return (
    <motion.div
      layout={motionOn}
      initial={motionOn ? { y: -90, opacity: 0, rotate: -3 } : false}
      animate={{ y: 0, opacity: 1, rotate: 0 }}
      exit={motionOn ? { y: -90, opacity: 0, transition: { duration: 0.35 } } : { opacity: 0 }}
      transition={{ type: 'spring', stiffness: 220, damping: 18 }}
      className={`hb-crate hb-crate--${st}`}
      style={{ '--cc': c.color || colorFor(c.image) }}
      title={`${c.name} · ${c.image} · ${c.status}`}
    >
      <span className="hb-crate-light" />
      <span className="hb-crate-name">{c.name}</span>
      <span className="hb-crate-img">{c.image.replace(/:latest$/, '')}</span>
      <span className="hb-crate-tags">
        {c.ports.map((p) => <b key={p.host} className="hb-tag hb-tag--port">:{p.host}→{p.cont}</b>)}
        {net && <b className="hb-tag hb-tag--net">{net.replace(/^harbor_/, '⛓ ')}</b>}
        {c.health && <b className={`hb-tag hb-tag--${c.health.status}`}>{c.health.status}</b>}
        {c.restart && c.restart !== 'no' && <b className="hb-tag">↻ {c.restart}</b>}
        {c.memory ? <b className="hb-tag">{Math.round(c.memory)}M</b> : null}
      </span>
      {st === 'crashed' && <span className="hb-crate-stamp">{c.oom ? 'OOM' : `EXIT ${c.exitCode}`}</span>}
      {st === 'done' && <span className="hb-crate-stamp hb-crate-stamp--done">DONE</span>}
    </motion.div>
  );
}

function DockerScene({ w, motionOn }) {
  const images = Object.values(w.images).filter((i) => !i.ref.startsWith('<none>')).sort((a, b) => b.created - a.created);
  const vols = Object.values(w.volumes);
  const build = [...w.builds].reverse().find((b) => !b.setup);
  return (
    <div className="hb-scene-dock">
      <div className="hb-quay">
        <div className="hb-quay-label">Quay · {w.containers.filter((c) => c.status === 'running').length} running / {w.containers.length} on the dock</div>
        <div className="hb-crates">
          <AnimatePresence initial={false}>
            {w.containers.map((c) => <Crate key={c.id} c={c} motionOn={motionOn} />)}
          </AnimatePresence>
          {!w.containers.length && <div className="hb-empty">The quay is empty. Start a container and the crane will set it down here.</div>}
        </div>
      </div>
      <div className="hb-yard">
        <div className="hb-yard-col">
          <div className="hb-quay-label">Image yard</div>
          {images.length ? images.slice(0, 6).map((i) => (
            <div key={i.ref} className="hb-yard-row">
              <i style={{ background: i.color || colorFor(i.ref) }} />
              <span className="hb-yard-name">{splitRef(i.ref).repo}<em>:{splitRef(i.ref).tag}</em></span>
              <span className="hb-yard-size" style={{ '--w': `${Math.min(100, 8 + Math.log10(1 + i.size) * 30)}%` }}>{fmtSize(i.size)}</span>
              {w.pushed[i.ref] && <b className="hb-tag hb-tag--net">pushed</b>}
            </div>
          )) : <div className="hb-empty hb-empty--sm">No images yet</div>}
          {images.length > 6 && <div className="hb-empty hb-empty--sm">+{images.length - 6} more</div>}
        </div>
        {(vols.length > 0 || Object.keys(w.networks).length > 3) && (
          <div className="hb-yard-col">
            <div className="hb-quay-label">Holds &amp; radios</div>
            {vols.map((v) => <div key={v.name} className="hb-barrel" title="volume"><span>🛢</span>{v.name}</div>)}
            {Object.values(w.networks).filter((n) => !n.builtin).map((n) => <div key={n.name} className="hb-barrel hb-barrel--net"><span>📻</span>{n.name}</div>)}
          </div>
        )}
        {build && (
          <div className="hb-yard-col hb-build">
            <div className="hb-quay-label">Last build {build.ok ? `· ${fmtSize(build.size)}` : '· failed'}{build.ctxMb !== undefined ? ` · context ${fmtSize(build.ctxMb)}` : ''}</div>
            <div className="hb-layers">
              {build.steps.slice(-7).map((s, i) => (
                // eslint-disable-next-line react/no-array-index-key
                <div key={i} className={`hb-layer${s.cached ? ' hb-layer--cached' : ''}`} style={{ '--lw': `${Math.min(100, 18 + Math.log10(1 + s.size) * 32)}%` }}>
                  <span>{s.text.slice(0, 34)}</span><em>{s.cached ? 'CACHED' : fmtSize(s.size)}</em>
                </div>
              ))}
              {!build.ok && <div className="hb-layer hb-layer--fail"><span>build stopped</span><em>✗</em></div>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function podState(p) {
  const s = p.status || {};
  if (s.phase === 'Succeeded') return 'done';
  if (s.phase === 'Failed' || s.reason === 'CrashLoopBackOff' || s.reason === 'OOMKilled') return 'crashed';
  if (s.reason === 'ImagePullBackOff' || s.reason === 'CreateContainerConfigError') return 'crashed';
  if (s.phase === 'Running' && s.ready) return 'running';
  if (s.phase === 'Running') return 'unready';
  return 'pending';
}

function Pod({ p, motionOn }) {
  const st = podState(p);
  const img = p.spec.containers[0]?.image || '';
  return (
    <motion.div
      layout={motionOn}
      initial={motionOn ? { scale: 0.2, opacity: 0, y: -30 } : false}
      animate={{ scale: 1, opacity: 1, y: 0 }}
      exit={motionOn ? { scale: 0.2, opacity: 0, y: 20 } : { opacity: 0 }}
      transition={{ type: 'spring', stiffness: 260, damping: 20 }}
      className={`hb-pod hb-pod--${st}`}
      style={{ '--cc': colorFor(img) }}
      title={`${p.metadata.name} · ${img} · ${p.status?.reason || p.status?.phase}`}
    >
      <span>{p.metadata.labels?.app || p.metadata.name.split('-')[0]}</span>
      {st === 'crashed' && <em>{p.status.reason === 'CrashLoopBackOff' ? 'crash' : p.status.reason === 'OOMKilled' ? 'oom' : p.status.reason === 'ImagePullBackOff' ? 'pull' : 'cfg'}</em>}
    </motion.div>
  );
}

function KubeScene({ w, motionOn }) {
  const k8s = w.kube;
  const pods = kubeHelpers.list(k8s, 'Pod', '*');
  const svcs = kubeHelpers.list(k8s, 'Service', '*');
  const ings = kubeHelpers.list(k8s, 'Ingress', '*');
  const hpas = kubeHelpers.list(k8s, 'HorizontalPodAutoscaler', '*');
  const pending = pods.filter((p) => !p.spec.nodeName);
  return (
    <div className="hb-scene-fleet">
      <div className="hb-ships">
        {k8s.nodes.map((n, i) => {
          const onboard = pods.filter((p) => p.spec.nodeName === n.name);
          const used = onboard.reduce((s, p) => s + (p.spec.containers || []).reduce((a, c) => a + cpuOf(c.resources?.requests?.cpu), 0), 0);
          return (
            <div key={n.name} className="hb-ship" style={{ '--bob': `${i * 0.7}s` }}>
              <div className="hb-ship-deck">
                <AnimatePresence initial={false}>
                  {onboard.map((p) => <Pod key={p.metadata.name} p={p} motionOn={motionOn} />)}
                </AnimatePresence>
              </div>
              <div className="hb-ship-hull"><span>{n.name}</span></div>
              <div className="hb-ship-cpu" title={`${used}m of ${n.cpu}m CPU requested`}><i style={{ width: `${Math.min(100, (used / n.cpu) * 100)}%` }} /><em>cpu {Math.round(used)}/{n.cpu}m</em></div>
            </div>
          );
        })}
      </div>
      <div className="hb-fleet-side">
        {pending.length > 0 && (
          <div className="hb-fleet-box hb-fleet-box--warn">
            <div className="hb-quay-label">Waiting on the dock (Pending)</div>
            <div className="hb-ship-deck">{pending.map((p) => <Pod key={p.metadata.name} p={p} motionOn={motionOn} />)}</div>
          </div>
        )}
        <div className="hb-fleet-box">
          <div className="hb-quay-label">Lighthouses (Services)</div>
          {svcs.length ? svcs.map((s) => {
            const eps = endpointsOf(k8s, s).length;
            return (
              <div key={`${s.metadata.namespace}/${s.metadata.name}`} className={`hb-svc${eps ? '' : ' hb-svc--dark'}`}>
                <span className="hb-svc-beam" />
                <b>{s.metadata.name}</b>
                <em>{s.spec.type}{s.status?.lb ? ` · ${s.status.lb}` : ''}{s.spec.clusterIP === 'None' ? ' · headless' : ''}</em>
                <span className="hb-svc-eps">{eps} endpoint{eps === 1 ? '' : 's'}</span>
              </div>
            );
          }) : <div className="hb-empty hb-empty--sm">No Services yet</div>}
          {ings.map((i) => <div key={i.metadata.name} className="hb-svc hb-svc--gate"><span>⛩</span><b>{i.metadata.name}</b><em>{i.spec.rules.map((r) => r.host || '*').join(', ')}</em></div>)}
          {hpas.map((h) => <div key={h.metadata.name} className="hb-svc hb-svc--hpa"><span>⚙</span><b>autopilot {h.spec.scaleTargetRef.name}</b><em>cpu {h.status?.current ?? '?'}% / {h.status?.target}% · {h.spec.minReplicas ?? 1}–{h.spec.maxReplicas}</em></div>)}
        </div>
      </div>
    </div>
  );
}

export default function DockScene({ world, motionOn }) {
  if (!world) return null;
  return (
    <div className={`hb-scene${world.kube ? ' hb-scene--fleet' : ''}`}>
      <div className="hb-scene-sea" aria-hidden="true"><i /><i /><i /></div>
      {world.kube ? <KubeScene w={world} motionOn={motionOn} /> : <DockerScene w={world} motionOn={motionOn} />}
    </div>
  );
}
