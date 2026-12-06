// Small helpers that level objectives use to inspect the simulated world.
import { normRef } from '../data/images.js';
import { parseDockerfile } from './dockerfile.js';
import { parseYamlAll } from './yaml.js';
import { kubeHelpers, endpointsOf } from './kube.js';
import { loadCompose } from './compose.js';

export const ctr = (w, name) => w.containers.find((c) => c.name === name);
export const running = (w, name) => ctr(w, name)?.status === 'running';
export const runningFrom = (w, ref) => w.containers.filter((c) => c.status === 'running' && c.image === normRef(ref));
export const img = (w, ref) => w.images[normRef(ref)];
export const ran = (w, re) => w.history.some((h) => re.test(h.text));
export const ranOk = (w, re) => w.history.some((h) => h.ok && re.test(h.text));
export const curlOk = (w, port, re) => w.curls.some((c) => c.ok && (port === undefined || c.port === port) && (!re || re.test(c.body || '')));
export const lastBuild = (w) => [...w.builds].reverse().find((b) => !b.setup);
export const exited = (w) => w.containers.filter((c) => c.status === 'exited' || c.status === 'created');
export const portOf = (c, host) => c?.ports.find((p) => p.host === host);

export function dockerfile(w, file = 'Dockerfile') {
  const p = parseDockerfile(w.files[file] || '');
  const ins = p.ins;
  const last = (op) => [...ins].reverse().find((i) => i.op === op);
  return { ins, errors: p.errors, last, has: (op) => ins.some((i) => i.op === op), froms: ins.filter((i) => i.op === 'FROM') };
}

export function yamlDocs(w, file) {
  try { return parseYamlAll(w.files[file] || ''); } catch { return []; }
}

export function compose(w) {
  const r = loadCompose(w);
  return r.errors?.length ? null : r.doc;
}

// ── Kubernetes ──
const { list, get, matches } = kubeHelpers;
export const k = {
  get: (w, kind, name, ns = 'default') => (w.kube ? get(w.kube, kind, ns, name) : null),
  list: (w, kind, ns = 'default') => (w.kube ? list(w.kube, kind, ns) : []),
  pods: (w, sel, ns = 'default') => (w.kube ? list(w.kube, 'Pod', ns).filter((p) => matches(p.metadata.labels, sel)) : []),
  ready: (w, sel, ns = 'default') => k.pods(w, sel, ns).filter((p) => p.status.ready),
  deployReady: (w, name, n, ns = 'default') => {
    const d = k.get(w, 'Deployment', name, ns);
    if (!d) return false;
    const pods = k.pods(w, d.spec.selector.matchLabels, ns);
    const ready = pods.filter((p) => p.status.ready);
    return ready.length >= (n ?? d.spec.replicas ?? 1) && (d.spec.replicas ?? 1) >= (n ?? 1) && !d.status?.stuck;
  },
  endpoints: (w, name, ns = 'default') => { const s = k.get(w, 'Service', name, ns); return s ? endpointsOf(w.kube, s) : []; },
  container: (w, name, ns = 'default') => k.get(w, 'Deployment', name, ns)?.spec.template.spec.containers[0],
};
