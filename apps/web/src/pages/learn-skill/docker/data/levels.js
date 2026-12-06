// All piers and contracts, plus lookups and the solution-macro resolver.
import { PIERS_A } from './piers1.js';
import { PIERS_B } from './piers2.js';

export const PIERS = [...PIERS_A, ...PIERS_B].map((p) => ({
  ...p,
  levels: p.levels.map((l, i) => ({ ...l, pier: p.n, pierId: p.id, index: i })),
}));
export const ALL_LEVELS = PIERS.flatMap((p) => p.levels);
export const LEVEL_BY_ID = Object.fromEntries(ALL_LEVELS.map((l) => [l.id, l]));

// Pay (credits) and XP grow with the pier.
export const levelXp = (l) => 80 + l.pier * 30 + (l.big ? 120 : 0);
export const levelPay = (l) => 40 + l.pier * 20 + (l.big ? 100 : 0);

export const isKube = (l) => !!l.kube;
export const levelKind = (l) => (l.kube ? 'kubernetes' : l.files && Object.keys(l.files).some((f) => /compose/.test(f)) ? 'compose' : l.files?.Dockerfile ? 'dockerfile' : 'cli');

// A few solution steps depend on generated names (pod names, IPs). They are
// written as "@macro args" and resolved against the live world.
export function resolveStep(w, step) {
  if (!step.startsWith('@')) return step;
  const [macro, ...args] = step.slice(1).split(' ');
  const pods = (app, ns = 'default') => Object.values(w.kube?.objects || {}).filter((o) => o.kind === 'Pod' && o.metadata.namespace === ns && o.metadata.labels?.app === app);
  if (macro === 'delete-first-pod') { const p = pods(args[0])[0]; return `kubectl delete pod ${p?.metadata.name}`; }
  if (macro === 'logs-crashing') { const p = pods(args[0]).find((x) => x.status.reason === 'CrashLoopBackOff'); return `kubectl logs ${p?.metadata.name}`; }
  if (macro === 'curl-lb') { const s = Object.values(w.kube?.objects || {}).find((o) => o.kind === 'Service' && o.metadata.namespace === args[0] && o.metadata.name === args[1]); return `curl http://${s?.status?.lb}`; }
  return step;
}

export function stepLabel(step) {
  if (!step.startsWith('@')) return step;
  const [macro, ...args] = step.slice(1).split(' ');
  if (macro === 'delete-first-pod') return `kubectl delete pod <one of the ${args[0]} pods>`;
  if (macro === 'logs-crashing') return `kubectl logs <the CrashLoopBackOff ${args[0]} pod>`;
  if (macro === 'curl-lb') return `curl http://<EXTERNAL-IP of ${args[1]}>`;
  return step;
}
