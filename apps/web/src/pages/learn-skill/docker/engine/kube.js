// A small Kubernetes: manifests are validated like the API server does, and
// controllers reconcile after every command. Deployments own ReplicaSets that
// own Pods; Pods are scheduled onto three ships (nodes) by CPU and memory;
// images, env, probes and limits decide whether a Pod is Running, Ready,
// Pending, ImagePullBackOff or CrashLoopBackOff. Services pick Ready Pods by
// label, Ingress routes hostnames, HPAs react to traffic surges.
import { parseYamlAll, toYaml, YamlError } from './yaml.js';
import { registryLookup, normRef, colorFor } from '../data/images.js';
import { didYouMean, shortHash } from './dockerfile.js';
import { line, err, ok, dim, warn, table, parseFlags } from './util.js';

export function createCluster(opts = {}) {
  return {
    nodes: (opts.nodes || ['ship-alpha', 'ship-bravo', 'ship-charlie']).map((n, i) => ({ name: n, cpu: opts.nodeCpu || 2000, mem: opts.nodeMem || 4096, ip: `10.0.0.${11 + i}`, labels: { 'kubernetes.io/hostname': n, ...(opts.nodeLabels?.[n] || {}) } })),
    namespaces: ['default', 'kube-system', ...(opts.namespaces || [])],
    current: 'default',
    objects: {},
    seq: 0,
    load: {},
    forwards: [],
    events: [],
    uidSeq: 0,
  };
}

const KINDS = {
  Pod: { api: ['v1'], short: ['po', 'pod', 'pods'], ns: true },
  Deployment: { api: ['apps/v1'], short: ['deploy', 'deployment', 'deployments'], ns: true },
  ReplicaSet: { api: ['apps/v1'], short: ['rs', 'replicaset', 'replicasets'], ns: true },
  StatefulSet: { api: ['apps/v1'], short: ['sts', 'statefulset', 'statefulsets'], ns: true },
  DaemonSet: { api: ['apps/v1'], short: ['ds', 'daemonset', 'daemonsets'], ns: true },
  Service: { api: ['v1'], short: ['svc', 'service', 'services'], ns: true },
  ConfigMap: { api: ['v1'], short: ['cm', 'configmap', 'configmaps'], ns: true },
  Secret: { api: ['v1'], short: ['secret', 'secrets'], ns: true },
  Namespace: { api: ['v1'], short: ['ns', 'namespace', 'namespaces'], ns: false },
  Ingress: { api: ['networking.k8s.io/v1'], short: ['ing', 'ingress', 'ingresses'], ns: true },
  HorizontalPodAutoscaler: { api: ['autoscaling/v2', 'autoscaling/v1'], short: ['hpa', 'horizontalpodautoscaler', 'horizontalpodautoscalers'], ns: true },
  PersistentVolumeClaim: { api: ['v1'], short: ['pvc', 'persistentvolumeclaim', 'persistentvolumeclaims'], ns: true },
  Job: { api: ['batch/v1'], short: ['job', 'jobs'], ns: true },
  CronJob: { api: ['batch/v1'], short: ['cj', 'cronjob', 'cronjobs'], ns: true },
  NetworkPolicy: { api: ['networking.k8s.io/v1'], short: ['netpol', 'networkpolicy', 'networkpolicies'], ns: true },
  ServiceAccount: { api: ['v1'], short: ['sa', 'serviceaccount', 'serviceaccounts'], ns: true },
  Role: { api: ['rbac.authorization.k8s.io/v1'], short: ['role', 'roles'], ns: true },
  RoleBinding: { api: ['rbac.authorization.k8s.io/v1'], short: ['rolebinding', 'rolebindings'], ns: true },
  ClusterRole: { api: ['rbac.authorization.k8s.io/v1'], short: ['clusterrole', 'clusterroles'], ns: false },
  ClusterRoleBinding: { api: ['rbac.authorization.k8s.io/v1'], short: ['clusterrolebinding', 'clusterrolebindings'], ns: false },
  Node: { api: ['v1'], short: ['no', 'node', 'nodes'], ns: false, virtual: true },
  Endpoints: { api: ['v1'], short: ['ep', 'endpoints'], ns: true, virtual: true },
  Event: { api: ['v1'], short: ['ev', 'event', 'events'], ns: true, virtual: true },
};
const kindFor = (s) => Object.keys(KINDS).find((k) => KINDS[k].short.includes(String(s).toLowerCase()) || k.toLowerCase() === String(s).toLowerCase());

export const cpuOf = (v) => {
  if (v === undefined || v === null || v === '') return 0;
  const s = String(v);
  if (s.endsWith('m')) return parseFloat(s);
  return parseFloat(s) * 1000;
};
export const memOf = (v) => {
  if (v === undefined || v === null || v === '') return 0;
  const m = String(v).match(/^(\d+(?:\.\d+)?)(Ki|Mi|Gi|K|M|G|k)?$/);
  if (!m) return NaN;
  const n = parseFloat(m[1]);
  return { Ki: n / 1024, K: n / 1000, k: n / 1000, Mi: n, M: n * 0.954, Gi: n * 1024, G: n * 954 }[m[2]] ?? n / 1048576;
};

const key = (kind, ns, name) => `${kind}/${KINDS[kind]?.ns ? ns : '_'}/${name}`;
const list = (k8s, kind, ns) => Object.values(k8s.objects).filter((o) => o.kind === kind && (ns === '*' || !KINDS[kind].ns || o.metadata.namespace === ns));
const get = (k8s, kind, ns, name) => k8s.objects[key(kind, ns, name)];
const matches = (labels = {}, sel = {}) => Object.keys(sel).length > 0 && Object.entries(sel).every(([k, v]) => labels[k] === String(v));
const age = (k8s, o) => `${Math.max(1, k8s.seq - (o.metadata.created || 0)) * 7}s`;

function event(k8s, obj, type, reason, msg) {
  k8s.events.push({ ns: obj.metadata.namespace, obj: `${obj.kind.toLowerCase()}/${obj.metadata.name}`, type, reason, msg, seq: k8s.seq });
  if (k8s.events.length > 200) k8s.events.shift();
}

// ── Validation (what the API server would refuse) ─────────────────
function validate(o, k8s) {
  const errs = [];
  if (!o || typeof o !== 'object' || Array.isArray(o)) return ['a manifest must be a mapping with apiVersion, kind and metadata'];
  if (!o.kind) errs.push('Object \'Kind\' is missing');
  if (!o.apiVersion) errs.push('Object \'apiVersion\' is missing (e.g. apiVersion: apps/v1)');
  const kind = o.kind;
  if (kind && !KINDS[kind]) {
    const dm = didYouMean(kind, Object.keys(KINDS));
    errs.push(`no matches for kind "${kind}" in version "${o.apiVersion}"${dm ? ` (did you mean ${dm}?)` : ''}`);
    return errs;
  }
  if (kind && KINDS[kind].virtual) { errs.push(`${kind} objects are managed by the cluster; you cannot apply them`); return errs; }
  if (kind && o.apiVersion && !KINDS[kind].api.includes(o.apiVersion)) errs.push(`no matches for kind "${kind}" in version "${o.apiVersion}" (use apiVersion: ${KINDS[kind].api[0]})`);
  if (!o.metadata?.name) errs.push('metadata.name: Required value: name or generateName is required');
  else if (!/^[a-z0-9]([-a-z0-9.]*[a-z0-9])?$/.test(o.metadata.name)) errs.push(`metadata.name: Invalid value: "${o.metadata.name}": a lowercase RFC 1123 name must consist of lower case letters, digits, '-' or '.'`);
  const ns = o.metadata?.namespace;
  if (ns && KINDS[kind]?.ns && !k8s.namespaces.includes(ns)) errs.push(`namespaces "${ns}" not found (create it first: kubectl create namespace ${ns})`);
  const spec = o.spec || {};
  const checkPodSpec = (ps, path) => {
    if (!ps || !Array.isArray(ps.containers) || !ps.containers.length) { errs.push(`${path}.containers: Required value (a list of containers, each starting with "- name:")`); return; }
    ps.containers.forEach((c, i) => {
      if (!c || typeof c !== 'object') { errs.push(`${path}.containers[${i}]: must be a mapping`); return; }
      if (!c.name) errs.push(`${path}.containers[${i}].name: Required value`);
      if (!c.image) errs.push(`${path}.containers[${i}].image: Required value`);
      const known = ['name', 'image', 'ports', 'env', 'envFrom', 'resources', 'readinessProbe', 'livenessProbe', 'startupProbe', 'command', 'args', 'volumeMounts', 'imagePullPolicy', 'securityContext', 'workingDir', 'lifecycle'];
      for (const k of Object.keys(c)) if (!known.includes(k)) { const dm = didYouMean(k, known); errs.push(`unknown field "${path}.containers[${i}].${k}"${dm ? ` (did you mean ${dm}?)` : ''}`); }
      for (const [pk, p] of [['readinessProbe', c.readinessProbe], ['livenessProbe', c.livenessProbe]]) if (p && !p.httpGet && !p.tcpSocket && !p.exec && !p.grpc) errs.push(`${path}.containers[${i}].${pk}: must specify a handler type (httpGet, tcpSocket or exec)`);
      const r = c.resources || {};
      for (const part of ['requests', 'limits']) {
        if (r[part]?.cpu !== undefined && Number.isNaN(cpuOf(r[part].cpu))) errs.push(`${path}.containers[${i}].resources.${part}.cpu: Invalid value "${r[part].cpu}" (use 250m or 0.5)`);
        if (r[part]?.memory !== undefined && Number.isNaN(memOf(r[part].memory))) errs.push(`${path}.containers[${i}].resources.${part}.memory: Invalid value "${r[part].memory}" (use 128Mi or 1Gi)`);
      }
      if (r.requests && r.limits && cpuOf(r.requests.cpu) > cpuOf(r.limits.cpu) && r.limits.cpu !== undefined) errs.push(`${path}.containers[${i}].resources.requests: Invalid value: "${r.requests.cpu}": must be less than or equal to cpu limit`);
    });
  };
  if (['Deployment', 'ReplicaSet', 'StatefulSet', 'DaemonSet'].includes(kind)) {
    if (!spec.selector?.matchLabels) errs.push('spec.selector: Required value (spec.selector.matchLabels must list the labels of the pods this owns)');
    if (!spec.template?.metadata?.labels) errs.push('spec.template.metadata.labels: Required value');
    if (spec.selector?.matchLabels && spec.template?.metadata?.labels && !matches(spec.template.metadata.labels, spec.selector.matchLabels)) errs.push('spec.template.metadata.labels: Invalid value: `selector` does not match template `labels`');
    if (spec.replicas !== undefined && (typeof spec.replicas !== 'number' || spec.replicas < 0)) errs.push(`spec.replicas: Invalid value: "${spec.replicas}": must be a whole number`);
    checkPodSpec(spec.template?.spec, 'spec.template.spec');
    if (kind === 'StatefulSet' && !spec.serviceName) errs.push('spec.serviceName: Required value (the headless Service that gives pods stable names)');
    const known = ['replicas', 'selector', 'template', 'strategy', 'minReadySeconds', 'revisionHistoryLimit', 'serviceName', 'volumeClaimTemplates', 'updateStrategy', 'podManagementPolicy', 'progressDeadlineSeconds'];
    for (const k of Object.keys(spec)) if (!known.includes(k)) { const dm = didYouMean(k, known); errs.push(`unknown field "spec.${k}"${dm ? ` (did you mean ${dm}?)` : ''}`); }
  }
  if (kind === 'Pod') checkPodSpec(spec, 'spec');
  if (kind === 'Job') checkPodSpec(spec.template?.spec, 'spec.template.spec');
  if (kind === 'Job' && spec.template?.spec && !['Never', 'OnFailure'].includes(spec.template.spec.restartPolicy)) errs.push('spec.template.spec.restartPolicy: Required value: valid values: "OnFailure", "Never"');
  if (kind === 'CronJob') {
    if (!spec.schedule) errs.push('spec.schedule: Required value (a cron expression like "0 3 * * *")');
    else if (String(spec.schedule).trim().split(/\s+/).length !== 5 && !String(spec.schedule).startsWith('@')) errs.push(`spec.schedule: Invalid value: "${spec.schedule}": expected exactly 5 fields: minute hour day-of-month month day-of-week`);
    if (!spec.jobTemplate?.spec?.template) errs.push('spec.jobTemplate.spec.template: Required value');
    else {
      checkPodSpec(spec.jobTemplate.spec.template.spec, 'spec.jobTemplate.spec.template.spec');
      if (!['Never', 'OnFailure'].includes(spec.jobTemplate.spec.template.spec?.restartPolicy)) errs.push('spec.jobTemplate.spec.template.spec.restartPolicy: Required value: valid values: "OnFailure", "Never"');
    }
  }
  if (kind === 'Service') {
    if (!Array.isArray(spec.ports) || !spec.ports.length) errs.push('spec.ports: Required value');
    else spec.ports.forEach((p, i) => { if (!p || p.port === undefined) errs.push(`spec.ports[${i}].port: Required value`); if (p?.nodePort && (p.nodePort < 30000 || p.nodePort > 32767)) errs.push(`spec.ports[${i}].nodePort: Invalid value: ${p.nodePort}: provided port is not in the valid range. The range of valid ports is 30000-32767`); });
    if (spec.type && !['ClusterIP', 'NodePort', 'LoadBalancer', 'ExternalName'].includes(spec.type)) errs.push(`spec.type: Unsupported value: "${spec.type}": supported values: "ClusterIP", "ExternalName", "LoadBalancer", "NodePort"`);
  }
  if (kind === 'Secret' && o.data) {
    for (const [k, v] of Object.entries(o.data)) {
      if (!/^[A-Za-z0-9+/]*={0,2}$/.test(String(v)) || String(v).length % 4 !== 0) errs.push(`data[${k}]: Invalid value: illegal base64 data (values under data: must be base64: use stringData: for plain text)`);
    }
  }
  if (kind === 'Ingress') {
    if (!Array.isArray(spec.rules) || !spec.rules.length) errs.push('spec.rules: Required value');
    else spec.rules.forEach((r, i) => (r.http?.paths || []).forEach((p, j) => {
      if (!p.pathType) errs.push(`spec.rules[${i}].http.paths[${j}].pathType: Required value (Prefix or Exact)`);
      if (!p.backend?.service?.name) errs.push(`spec.rules[${i}].http.paths[${j}].backend.service.name: Required value`);
      if (!p.backend?.service?.port?.number && !p.backend?.service?.port?.name) errs.push(`spec.rules[${i}].http.paths[${j}].backend.service.port: Required value (port.number)`);
    }));
  }
  if (kind === 'HorizontalPodAutoscaler') {
    if (!spec.scaleTargetRef?.name) errs.push('spec.scaleTargetRef.name: Required value');
    if (!spec.maxReplicas) errs.push('spec.maxReplicas: Required value');
    if (spec.minReplicas && spec.maxReplicas && spec.minReplicas > spec.maxReplicas) errs.push('spec.minReplicas: must be less than or equal to maxReplicas');
  }
  if (kind === 'PersistentVolumeClaim') {
    if (!spec.accessModes) errs.push('spec.accessModes: Required value (e.g. [ReadWriteOnce])');
    if (!spec.resources?.requests?.storage) errs.push('spec.resources.requests.storage: Required value (e.g. 1Gi)');
  }
  if (kind === 'RoleBinding' || kind === 'ClusterRoleBinding') {
    if (!o.roleRef?.name || !o.roleRef?.kind) errs.push('roleRef: Required value (kind: Role, name: ...)');
    if (!Array.isArray(o.subjects) || !o.subjects.length) errs.push('subjects: Required value');
  }
  if (kind === 'Role' || kind === 'ClusterRole') {
    if (!Array.isArray(o.rules)) errs.push('rules: Required value');
  }
  return errs;
}

// ── Pods ────────────────────────────────────────────────────────────
function imageInfo(w, ref) {
  const n = normRef(ref);
  if (w.pushed?.[n]) {
    const p = w.pushed[n];
    return { ok: true, app: p.built ? { kind: 'web', port: p.appSpec?.port, banner: p.appSpec?.banner, health: p.appSpec?.health } : p.app };
  }
  const look = registryLookup(n);
  if (look.error) return { ok: false, msg: look.error === 'tag' ? `manifest for ${n} not found: manifest unknown` : `pull access denied for ${n.split(':')[0]}, repository does not exist` };
  return { ok: true, app: look.app };
}

function resolveEnv(k8s, ns, c) {
  const env = {};
  for (const e of c.env || []) {
    if (e.value !== undefined) env[e.name] = String(e.value);
    else if (e.valueFrom?.configMapKeyRef) {
      const r = e.valueFrom.configMapKeyRef;
      const cm = get(k8s, 'ConfigMap', ns, r.name);
      if (!cm) return { error: `configmap "${r.name}" not found` };
      if (!(r.key in (cm.data || {}))) return { error: `couldn't find key ${r.key} in ConfigMap ${ns}/${r.name}` };
      env[e.name] = String(cm.data[r.key]);
    } else if (e.valueFrom?.secretKeyRef) {
      const r = e.valueFrom.secretKeyRef;
      const s = get(k8s, 'Secret', ns, r.name);
      if (!s) return { error: `secret "${r.name}" not found` };
      const data = secretData(s);
      if (!(r.key in data)) return { error: `couldn't find key ${r.key} in Secret ${ns}/${r.name}` };
      env[e.name] = data[r.key];
    }
  }
  for (const ef of c.envFrom || []) {
    if (ef.configMapRef) { const cm = get(k8s, 'ConfigMap', ns, ef.configMapRef.name); if (!cm) return { error: `configmap "${ef.configMapRef.name}" not found` }; Object.assign(env, cm.data || {}); }
    if (ef.secretRef) { const s = get(k8s, 'Secret', ns, ef.secretRef.name); if (!s) return { error: `secret "${ef.secretRef.name}" not found` }; Object.assign(env, secretData(s)); }
  }
  return { env };
}

function secretData(s) {
  const out = {};
  for (const [k, v] of Object.entries(s.data || {})) { try { out[k] = atob(String(v)); } catch { out[k] = ''; } }
  for (const [k, v] of Object.entries(s.stringData || {})) out[k] = String(v);
  return out;
}

const podRequests = (ps) => (ps.containers || []).reduce((a, c) => ({ cpu: a.cpu + cpuOf(c.resources?.requests?.cpu), mem: a.mem + memOf(c.resources?.requests?.memory) }), { cpu: 0, mem: 0 });

function schedule(k8s, pod) {
  const req = podRequests(pod.spec);
  const used = Object.fromEntries(k8s.nodes.map((n) => [n.name, { cpu: 0, mem: 0, n: 0 }]));
  for (const p of list(k8s, 'Pod', '*')) if (p !== pod && p.spec.nodeName && p.status.phase !== 'Succeeded') { const r = podRequests(p.spec); used[p.spec.nodeName].cpu += r.cpu; used[p.spec.nodeName].mem += r.mem; used[p.spec.nodeName].n += 1; }
  const sel = pod.spec.nodeSelector || {};
  const fits = k8s.nodes.filter((n) => Object.entries(sel).every(([k, v]) => n.labels[k] === String(v))).filter((n) => used[n.name].cpu + req.cpu <= n.cpu && used[n.name].mem + req.mem <= n.mem);
  if (!fits.length) {
    const why = Object.keys(sel).length && !k8s.nodes.some((n) => Object.entries(sel).every(([k, v]) => n.labels[k] === String(v))) ? `${k8s.nodes.length} node(s) didn't match Pod's node affinity/selector` : `${k8s.nodes.length} Insufficient ${k8s.nodes.every((n) => used[n.name].cpu + req.cpu > n.cpu) ? 'cpu' : 'memory'}`;
    return { error: `0/${k8s.nodes.length} nodes are available: ${why}.` };
  }
  fits.sort((a, b) => (used[a.name].n - used[b.name].n) || ((a.cpu - used[a.name].cpu) < (b.cpu - used[b.name].cpu) ? 1 : -1));
  return { node: fits[0].name };
}

function probeOk(probe, c, app) {
  if (!probe) return { ok: true };
  const ports = Object.fromEntries((c.ports || []).filter((p) => p.name).map((p) => [p.name, p.containerPort]));
  const portOf = (p) => (typeof p === 'string' ? ports[p] : p);
  if (probe.httpGet) {
    const port = portOf(probe.httpGet.port);
    if (port !== app.port) return { ok: false, msg: `Get "http://10.244.0.7:${port}${probe.httpGet.path || '/'}": dial tcp 10.244.0.7:${port}: connect: connection refused` };
    const path = probe.httpGet.path || '/';
    if (app.health && path !== app.health && path !== '/') return { ok: false, msg: `HTTP probe failed with statuscode: 404 (the app's health endpoint is ${app.health})` };
    return { ok: true };
  }
  if (probe.tcpSocket) {
    const port = portOf(probe.tcpSocket.port);
    if (port !== app.port) return { ok: false, msg: `dial tcp 10.244.0.7:${port}: connect: connection refused` };
  }
  return { ok: true };
}

function evaluatePod(w, k8s, pod) {
  const ns = pod.metadata.namespace;
  const st = { phase: 'Pending', ready: false, reason: 'ContainerCreating', restarts: pod.status?.restarts || 0, message: '' };
  if (!pod.spec.nodeName) {
    const s = schedule(k8s, pod);
    if (s.error) { st.reason = 'Pending'; st.message = s.error; pod.status = st; return; }
    pod.spec.nodeName = s.node;
  }
  for (const v of pod.spec.volumes || []) {
    if (v.persistentVolumeClaim) {
      const pvc = get(k8s, 'PersistentVolumeClaim', ns, v.persistentVolumeClaim.claimName);
      if (!pvc) { st.reason = 'Pending'; st.message = `persistentvolumeclaim "${v.persistentVolumeClaim.claimName}" not found`; pod.status = st; return; }
      if (pvc.status?.phase !== 'Bound') { st.reason = 'Pending'; st.message = `pod has unbound immediate PersistentVolumeClaims`; pod.status = st; return; }
    }
    if (v.configMap && !get(k8s, 'ConfigMap', ns, v.configMap.name)) { st.reason = 'ContainerCreating'; st.message = `MountVolume.SetUp failed for volume "${v.name}" : configmap "${v.configMap.name}" not found`; pod.status = st; return; }
    if (v.secret && !get(k8s, 'Secret', ns, v.secret.secretName)) { st.reason = 'ContainerCreating'; st.message = `MountVolume.SetUp failed for volume "${v.name}" : secret "${v.secret.secretName}" not found`; pod.status = st; return; }
  }
  const c = pod.spec.containers[0];
  const img = imageInfo(w, c.image);
  if (!img.ok) { st.reason = 'ImagePullBackOff'; st.message = `Failed to pull image "${c.image}": ${img.msg}`; pod.status = st; return; }
  const envR = resolveEnv(k8s, ns, c);
  if (envR.error) { st.reason = 'CreateContainerConfigError'; st.message = `Error: ${envR.error}`; pod.status = st; return; }
  const app = img.app || { kind: 'none' };
  const env = envR.env;
  const restartNever = ['Never', 'OnFailure'].includes(pod.spec.restartPolicy);
  const crash = (msg) => {
    if (restartNever) { st.phase = 'Failed'; st.reason = 'Error'; st.message = msg; st.logs = [msg]; pod.status = st; return; }
    st.phase = 'Running'; st.reason = 'CrashLoopBackOff'; st.restarts = Math.max(3, st.restarts + 1); st.message = msg; st.logs = Array.isArray(msg) ? msg : [msg]; pod.status = st;
  };
  const cmd = [...(c.command || []), ...(c.args || [])].join(' ');
  let kind = app.kind;
  let logs = app.logs || [];
  if (cmd) {
    if (/sleep|tail -f|while true/.test(cmd)) kind = 'idle';
    else if (/^(echo|sh -c|\/bin\/sh -c|date|printf)/.test(cmd) || app.kind === 'shell') { kind = 'oneshot'; logs = [cmd.replace(/^(sh|\/bin\/sh) -c\s*/, '').replace(/^echo\s*/, '').replace(/["']/g, '')]; }
  }
  if (kind === 'shell' || kind === 'none') { kind = 'oneshot'; logs = []; }
  if (kind === 'oneshot') {
    if (restartNever) { st.phase = 'Succeeded'; st.reason = 'Completed'; st.logs = app.output && !cmd ? app.output : logs; pod.status = st; return; }
    st.logs = app.output || logs;
    crash(['(the container finished its work and exited; a Deployment restarts it forever, so it shows CrashLoopBackOff: use a Job for run-to-completion work)']);
    return;
  }
  if (kind === 'idle') { st.phase = 'Running'; st.reason = 'Running'; st.ready = true; st.logs = []; pod.status = st; return; }
  if (app.crash) { crash(app.crash); return; }
  const missing = (app.needsEnv || []).filter((k) => !env[k]);
  if (missing.length) { crash(app.failLogs || `FATAL: environment variable ${missing[0]} is required`); return; }
  if (app.connectsEnv) {
    const host = env[app.connectsEnv];
    if (!host) { crash(`FATAL: environment variable ${app.connectsEnv} is required`); return; }
    const svcName = host.split('.')[0];
    const svcNs = host.split('.')[1] || ns;
    const svc = get(k8s, 'Service', svcNs, svcName);
    if (!svc) { crash(`Error: getaddrinfo ENOTFOUND ${host}  (no Service called "${svcName}" in namespace ${svcNs})`); return; }
  }
  const limMem = memOf(c.resources?.limits?.memory);
  if (app.mem && limMem && limMem < app.mem) { crash(`OOMKilled: the container needs about ${app.mem}Mi but its memory limit is ${c.resources.limits.memory}`); st.reason = 'OOMKilled'; st.lastState = 'OOMKilled'; return; }
  const live = probeOk(c.livenessProbe, c, app);
  if (!live.ok) { crash(`Liveness probe failed: ${live.msg}`); st.message = `Liveness probe failed: ${live.msg}`; return; }
  const ready = probeOk(c.readinessProbe, c, app);
  st.phase = 'Running';
  st.reason = 'Running';
  st.ready = ready.ok;
  st.message = ready.ok ? '' : `Readiness probe failed: ${ready.msg}`;
  st.logs = logs.length ? logs : [`listening on :${app.port}`];
  st.app = { port: app.port, banner: app.banner, health: app.health, proto: app.proto };
  pod.status = st;
}

function newPod(k8s, ns, name, template, owner) {
  k8s.uidSeq += 1;
  return {
    kind: 'Pod',
    apiVersion: 'v1',
    metadata: { name, namespace: ns, labels: { ...(template.metadata?.labels || {}) }, created: k8s.seq, owner, uid: k8s.uidSeq },
    spec: JSON.parse(JSON.stringify(template.spec || {})),
    status: { phase: 'Pending' },
  };
}

const suffix = (k8s, s) => shortHash(`${s}:${k8s.uidSeq}:${k8s.seq}`).replace(/[^a-z0-9]/g, 'x').slice(0, 5);

// ── Controllers ─────────────────────────────────────────────────────
function reconcile(w) {
  const k8s = w.kube;
  for (let pass = 0; pass < 6; pass += 1) {
    // Deployments → ReplicaSets
    for (const d of list(k8s, 'Deployment', '*')) {
      const ns = d.metadata.namespace;
      const desired = d.spec.replicas ?? 1;
      const hash = shortHash(JSON.stringify(d.spec.template)).slice(0, 10).replace(/[^a-z0-9]/g, 'x');
      const owned = list(k8s, 'ReplicaSet', ns).filter((r) => r.metadata.owner === `Deployment/${d.metadata.name}`);
      let cur = owned.find((r) => r.metadata.hash === hash);
      if (!cur) {
        const rev = Math.max(0, ...owned.map((r) => r.metadata.revision || 0)) + 1;
        cur = { kind: 'ReplicaSet', apiVersion: 'apps/v1', metadata: { name: `${d.metadata.name}-${hash}`, namespace: ns, labels: { ...(d.spec.template.metadata?.labels || {}) }, owner: `Deployment/${d.metadata.name}`, hash, revision: rev, created: k8s.seq, cause: d.metadata.changeCause }, spec: { replicas: 0, selector: d.spec.selector, template: JSON.parse(JSON.stringify(d.spec.template)) }, status: {} };
        k8s.objects[key('ReplicaSet', ns, cur.metadata.name)] = cur;
        if (owned.length) event(k8s, d, 'Normal', 'ScalingReplicaSet', `Scaled up replica set ${cur.metadata.name}`);
      }
      // Is the new template healthy? Probe one pod's fate without creating it.
      const probePod = newPod(k8s, ns, '__probe', d.spec.template, null);
      probePod.spec.nodeName = k8s.nodes[0].name;
      evaluatePod(w, k8s, probePod);
      const healthy = probePod.status.ready;
      const others = owned.filter((r) => r !== cur);
      const othersHaveReady = others.some((r) => (r.spec.replicas || 0) > 0);
      if (healthy || !othersHaveReady || d.spec.strategy?.type === 'Recreate' || d.metadata.paused) {
        if (!d.metadata.paused) {
          cur.spec.replicas = desired;
          others.forEach((r) => { r.spec.replicas = 0; });
        }
        d.status = { stuck: !healthy && othersHaveReady, newRs: cur.metadata.name };
      } else {
        cur.spec.replicas = Math.min(desired, Math.max(1, Math.ceil(desired * 0.25)));
        const old = others.find((r) => (r.spec.replicas || 0) > 0);
        if (old) old.spec.replicas = desired;
        others.filter((r) => r !== old).forEach((r) => { r.spec.replicas = 0; });
        d.status = { stuck: true, newRs: cur.metadata.name, reason: probePod.status.reason, message: probePod.status.message };
      }
      d.metadata.revision = cur.metadata.revision;
    }
    // ReplicaSets → Pods
    for (const r of list(k8s, 'ReplicaSet', '*')) {
      const ns = r.metadata.namespace;
      const pods = list(k8s, 'Pod', ns).filter((p) => p.metadata.owner === `ReplicaSet/${r.metadata.name}`);
      const want = r.spec.replicas ?? 1;
      for (let i = pods.length; i < want; i += 1) {
        k8s.uidSeq += 1;
        const name = `${r.metadata.name}-${suffix(k8s, r.metadata.name + i)}`;
        k8s.objects[key('Pod', ns, name)] = newPod(k8s, ns, name, r.spec.template, `ReplicaSet/${r.metadata.name}`);
      }
      if (pods.length > want) {
        const extra = [...pods].sort((a, b) => (a.status?.ready === b.status?.ready ? b.metadata.uid - a.metadata.uid : a.status?.ready ? 1 : -1)).slice(0, pods.length - want);
        extra.forEach((p) => delete k8s.objects[key('Pod', ns, p.metadata.name)]);
      }
    }
    // StatefulSets → Pods + PVCs
    for (const s of list(k8s, 'StatefulSet', '*')) {
      const ns = s.metadata.namespace;
      const want = s.spec.replicas ?? 1;
      for (let i = 0; i < want; i += 1) {
        const name = `${s.metadata.name}-${i}`;
        for (const t of s.spec.volumeClaimTemplates || []) {
          const pn = `${t.metadata?.name}-${name}`;
          if (!get(k8s, 'PersistentVolumeClaim', ns, pn)) k8s.objects[key('PersistentVolumeClaim', ns, pn)] = { kind: 'PersistentVolumeClaim', apiVersion: 'v1', metadata: { name: pn, namespace: ns, created: k8s.seq, owner: `StatefulSet/${s.metadata.name}` }, spec: JSON.parse(JSON.stringify(t.spec || {})), status: {} };
        }
        if (!get(k8s, 'Pod', ns, name)) {
          const pod = newPod(k8s, ns, name, s.spec.template, `StatefulSet/${s.metadata.name}`);
          pod.spec.volumes = [...(pod.spec.volumes || []), ...(s.spec.volumeClaimTemplates || []).map((t) => ({ name: t.metadata?.name, persistentVolumeClaim: { claimName: `${t.metadata?.name}-${name}` } }))];
          k8s.objects[key('Pod', ns, name)] = pod;
        }
      }
      for (const p of list(k8s, 'Pod', ns).filter((x) => x.metadata.owner === `StatefulSet/${s.metadata.name}`)) {
        const idx = parseInt(p.metadata.name.split('-').pop(), 10);
        if (idx >= want) delete k8s.objects[key('Pod', ns, p.metadata.name)];
      }
    }
    // DaemonSets → one Pod per node
    for (const d of list(k8s, 'DaemonSet', '*')) {
      const ns = d.metadata.namespace;
      for (const n of k8s.nodes) {
        const name = `${d.metadata.name}-${shortHash(n.name).slice(0, 5)}`;
        if (!get(k8s, 'Pod', ns, name)) { const p = newPod(k8s, ns, name, d.spec.template, `DaemonSet/${d.metadata.name}`); p.spec.nodeName = n.name; k8s.objects[key('Pod', ns, name)] = p; }
      }
    }
    // Jobs → Pod
    for (const j of list(k8s, 'Job', '*')) {
      const ns = j.metadata.namespace;
      const pods = list(k8s, 'Pod', ns).filter((p) => p.metadata.owner === `Job/${j.metadata.name}`);
      if (!pods.length) { const name = `${j.metadata.name}-${suffix(k8s, j.metadata.name)}`; k8s.objects[key('Pod', ns, name)] = newPod(k8s, ns, name, j.spec.template, `Job/${j.metadata.name}`); }
    }
    // PVCs bind if the storage class exists.
    for (const pvc of list(k8s, 'PersistentVolumeClaim', '*')) {
      const sc = pvc.spec.storageClassName ?? 'standard';
      pvc.status = sc === 'standard' || sc === 'fast-ssd' ? { phase: 'Bound', volume: `pvc-${shortHash(pvc.metadata.name)}` } : { phase: 'Pending', message: `storageclass.storage.k8s.io "${sc}" not found` };
    }
    // Evaluate pods
    for (const p of list(k8s, 'Pod', '*')) evaluatePod(w, k8s, p);
    // Jobs status
    for (const j of list(k8s, 'Job', '*')) {
      const pods = list(k8s, 'Pod', j.metadata.namespace).filter((p) => p.metadata.owner === `Job/${j.metadata.name}`);
      j.status = { succeeded: pods.filter((p) => p.status.phase === 'Succeeded').length, failed: pods.filter((p) => p.status.phase === 'Failed').length };
    }
    // HPAs
    let changed = false;
    for (const h of list(k8s, 'HorizontalPodAutoscaler', '*')) {
      const ns = h.metadata.namespace;
      const t = get(k8s, h.spec.scaleTargetRef.kind || 'Deployment', ns, h.spec.scaleTargetRef.name);
      if (!t) { h.status = { message: `deployments/scale.apps "${h.spec.scaleTargetRef.name}" not found` }; continue; }
      const target = h.spec.metrics?.find((m) => m.resource?.name === 'cpu')?.resource?.target?.averageUtilization ?? h.spec.targetCPUUtilizationPercentage ?? 80;
      const req = cpuOf(t.spec.template.spec.containers[0].resources?.requests?.cpu);
      const min = h.spec.minReplicas ?? 1;
      const max = h.spec.maxReplicas;
      const pods = list(k8s, 'Pod', ns).filter((p) => matches(p.metadata.labels, t.spec.selector.matchLabels) && p.status.ready);
      if (!req) { h.status = { current: null, target, replicas: t.spec.replicas, message: 'failed to get cpu utilization: missing request for cpu in container' }; continue; }
      const load = k8s.load[t.metadata.name] ?? pods.length * 40;
      const util = pods.length ? Math.round((load / pods.length / req) * 100) : 0;
      let desired = pods.length ? Math.ceil(pods.length * (util / target)) : min;
      if (Math.abs(util / target - 1) <= 0.1) desired = pods.length;
      desired = Math.max(min, Math.min(max, desired));
      h.status = { current: util, target, replicas: t.spec.replicas, desired };
      if (desired !== t.spec.replicas) { t.spec.replicas = desired; changed = true; event(k8s, h, 'Normal', 'SuccessfulRescale', `New size: ${desired}; reason: cpu resource utilization above target`); }
    }
    if (!changed && pass > 0) break;
  }
}

// ── apply ───────────────────────────────────────────────────────────
function applyDocs(w, text, out, { create = false, fileName = '' } = {}) {
  const k8s = w.kube;
  let docs;
  try { docs = parseYamlAll(text); } catch (e) {
    if (e instanceof YamlError) { out.push(err(`error: error parsing ${fileName}: error converting YAML to JSON: yaml: ${e.message}`)); w.applyErrors.push({ file: fileName, line: e.line, msg: e.message }); return false; }
    throw e;
  }
  if (!docs.length) { out.push(err(`error: no objects passed to apply (${fileName} is empty)`)); return false; }
  let okAll = true;
  for (const o of docs) {
    const errs = validate(o, k8s);
    if (errs.length) {
      okAll = false;
      out.push(err(`The ${o?.kind || 'object'} "${o?.metadata?.name || '?'}" is invalid:`));
      errs.forEach((e) => out.push(err(`* ${e}`)));
      w.applyErrors.push({ file: fileName, msg: errs[0] });
      continue;
    }
    const kind = o.kind;
    const ns = KINDS[kind].ns ? (o.metadata.namespace || k8s.current) : undefined;
    const k = key(kind, ns, o.metadata.name);
    const prev = k8s.objects[k];
    if (prev && create) { out.push(err(`Error from server (AlreadyExists): ${kind.toLowerCase()}s "${o.metadata.name}" already exists`)); okAll = false; continue; }
    const obj = JSON.parse(JSON.stringify(o));
    obj.metadata = { ...obj.metadata, namespace: ns, created: prev?.metadata.created ?? k8s.seq, labels: obj.metadata.labels || {} };
    if (kind === 'Namespace') { if (!k8s.namespaces.includes(o.metadata.name)) k8s.namespaces.push(o.metadata.name); }
    if (kind === 'Service') {
      obj.spec.type = obj.spec.type || 'ClusterIP';
      obj.spec.clusterIP = obj.spec.clusterIP === 'None' ? 'None' : prev?.spec.clusterIP || `10.96.${(k8s.seq * 7) % 250}.${(k8s.seq * 13 + 10) % 250}`;
      obj.spec.ports = obj.spec.ports.map((p, i) => ({ ...p, targetPort: p.targetPort ?? p.port, nodePort: obj.spec.type !== 'ClusterIP' ? p.nodePort || prev?.spec.ports?.[i]?.nodePort || 30000 + ((k8s.seq * 37 + i * 101) % 2700) : undefined }));
      if (obj.spec.type === 'LoadBalancer') obj.status = { lb: prev?.status?.lb || `203.0.113.${10 + Object.values(k8s.objects).filter((x) => x.kind === 'Service').length}` };
    }
    if (kind === 'Deployment' && prev) {
      obj.metadata.changeCause = obj.metadata.annotations?.['kubernetes.io/change-cause'];
      if (JSON.stringify(prev.spec.template) === JSON.stringify(obj.spec.template) && prev.spec.replicas === obj.spec.replicas) { k8s.objects[k] = { ...prev, ...obj, status: prev.status }; out.push(line(`${kind.toLowerCase()}.apps/${o.metadata.name} unchanged`)); continue; }
    }
    k8s.objects[k] = obj;
    const group = { Deployment: '.apps', ReplicaSet: '.apps', StatefulSet: '.apps', DaemonSet: '.apps', Ingress: '.networking.k8s.io', NetworkPolicy: '.networking.k8s.io', HorizontalPodAutoscaler: '.autoscaling', Job: '.batch', CronJob: '.batch', Role: '.rbac.authorization.k8s.io', RoleBinding: '.rbac.authorization.k8s.io', ClusterRole: '.rbac.authorization.k8s.io', ClusterRoleBinding: '.rbac.authorization.k8s.io' }[kind] || '';
    out.push(ok(`${kind.toLowerCase()}${group}/${o.metadata.name} ${create ? 'created' : prev ? 'configured' : 'created'}`));
    w.applied.push({ kind, name: o.metadata.name, ns, file: fileName });
  }
  reconcile(w);
  return okAll;
}

// ── get ─────────────────────────────────────────────────────────────
function podStatusText(p) {
  const s = p.status || {};
  if (s.phase === 'Succeeded') return 'Completed';
  if (s.phase === 'Failed') return 'Error';
  if (s.reason === 'Running') return 'Running';
  return s.reason || s.phase;
}

function rowsFor(w, kind, objs, wide, showLabels) {
  const k8s = w.kube;
  const labelsCol = (o) => Object.entries(o.metadata.labels || {}).map(([a, b]) => `${a}=${b}`).join(',') || '<none>';
  switch (kind) {
    case 'Pod': return { head: ['NAME', 'READY', 'STATUS', 'RESTARTS', 'AGE', ...(wide ? ['NODE'] : []), ...(showLabels ? ['LABELS'] : [])], rows: objs.map((p) => [p.metadata.name, `${p.status.ready ? 1 : 0}/1`, podStatusText(p), p.status.restarts || 0, age(k8s, p), ...(wide ? [p.spec.nodeName || '<none>'] : []), ...(showLabels ? [labelsCol(p)] : [])]) };
    case 'Deployment': return { head: ['NAME', 'READY', 'UP-TO-DATE', 'AVAILABLE', 'AGE', ...(wide ? ['IMAGES'] : [])], rows: objs.map((d) => { const pods = list(k8s, 'Pod', d.metadata.namespace).filter((p) => p.metadata.owner?.startsWith(`ReplicaSet/${d.metadata.name}-`)); const ready = pods.filter((p) => p.status.ready).length; const upd = pods.filter((p) => p.metadata.owner === `ReplicaSet/${d.status?.newRs}`).length; return [d.metadata.name, `${ready}/${d.spec.replicas ?? 1}`, upd, ready, age(k8s, d), ...(wide ? [d.spec.template.spec.containers.map((c) => c.image).join(',')] : [])]; }) };
    case 'ReplicaSet': return { head: ['NAME', 'DESIRED', 'CURRENT', 'READY', 'AGE'], rows: objs.map((r) => { const pods = list(k8s, 'Pod', r.metadata.namespace).filter((p) => p.metadata.owner === `ReplicaSet/${r.metadata.name}`); return [r.metadata.name, r.spec.replicas, pods.length, pods.filter((p) => p.status.ready).length, age(k8s, r)]; }) };
    case 'StatefulSet': return { head: ['NAME', 'READY', 'AGE'], rows: objs.map((s) => { const pods = list(k8s, 'Pod', s.metadata.namespace).filter((p) => p.metadata.owner === `StatefulSet/${s.metadata.name}`); return [s.metadata.name, `${pods.filter((p) => p.status.ready).length}/${s.spec.replicas ?? 1}`, age(k8s, s)]; }) };
    case 'DaemonSet': return { head: ['NAME', 'DESIRED', 'CURRENT', 'READY'], rows: objs.map((d) => { const pods = list(k8s, 'Pod', d.metadata.namespace).filter((p) => p.metadata.owner === `DaemonSet/${d.metadata.name}`); return [d.metadata.name, k8s.nodes.length, pods.length, pods.filter((p) => p.status.ready).length]; }) };
    case 'Service': return { head: ['NAME', 'TYPE', 'CLUSTER-IP', 'EXTERNAL-IP', 'PORT(S)', 'AGE', ...(wide ? ['SELECTOR'] : [])], rows: objs.map((s) => [s.metadata.name, s.spec.type, s.spec.clusterIP, s.spec.type === 'LoadBalancer' ? s.status?.lb : '<none>', s.spec.ports.map((p) => `${p.port}${p.nodePort ? `:${p.nodePort}` : ''}/TCP`).join(','), age(k8s, s), ...(wide ? [Object.entries(s.spec.selector || {}).map(([a, b]) => `${a}=${b}`).join(',') || '<none>'] : [])]) };
    case 'Endpoints': return { head: ['NAME', 'ENDPOINTS'], rows: objs.map((s) => [s.metadata.name, endpointsOf(k8s, s).map((e) => `${e.ip}:${e.port}`).join(',') || '<none>']) };
    case 'ConfigMap': return { head: ['NAME', 'DATA', 'AGE'], rows: objs.map((c) => [c.metadata.name, Object.keys(c.data || {}).length, age(k8s, c)]) };
    case 'Secret': return { head: ['NAME', 'TYPE', 'DATA', 'AGE'], rows: objs.map((c) => [c.metadata.name, c.type || 'Opaque', Object.keys(secretData(c)).length, age(k8s, c)]) };
    case 'Namespace': return { head: ['NAME', 'STATUS', 'AGE'], rows: k8s.namespaces.map((n) => [n, 'Active', '9d']) };
    case 'Node': return { head: ['NAME', 'STATUS', 'ROLES', 'AGE', 'VERSION'], rows: k8s.nodes.map((n) => [n.name, 'Ready', '<none>', '9d', 'v1.31.2']) };
    case 'Ingress': return { head: ['NAME', 'CLASS', 'HOSTS', 'ADDRESS', 'PORTS'], rows: objs.map((i) => [i.metadata.name, i.spec.ingressClassName || 'nginx', i.spec.rules.map((r) => r.host || '*').join(','), '203.0.113.80', '80']) };
    case 'HorizontalPodAutoscaler': return { head: ['NAME', 'REFERENCE', 'TARGETS', 'MINPODS', 'MAXPODS', 'REPLICAS'], rows: objs.map((h) => [h.metadata.name, `Deployment/${h.spec.scaleTargetRef.name}`, `cpu: ${h.status?.current ?? '<unknown>'}${h.status?.current !== null && h.status?.current !== undefined ? '%' : ''}/${h.status?.target ?? '?'}%`, h.spec.minReplicas ?? 1, h.spec.maxReplicas, get(k8s, 'Deployment', h.metadata.namespace, h.spec.scaleTargetRef.name)?.spec.replicas ?? 0]) };
    case 'PersistentVolumeClaim': return { head: ['NAME', 'STATUS', 'VOLUME', 'CAPACITY', 'ACCESS MODES', 'STORAGECLASS'], rows: objs.map((p) => [p.metadata.name, p.status?.phase || 'Pending', p.status?.volume || '', p.spec.resources?.requests?.storage || '', (p.spec.accessModes || []).map((m) => ({ ReadWriteOnce: 'RWO', ReadWriteMany: 'RWX', ReadOnlyMany: 'ROX' }[m] || m)).join(','), p.spec.storageClassName ?? 'standard']) };
    case 'Job': return { head: ['NAME', 'STATUS', 'COMPLETIONS', 'AGE'], rows: objs.map((j) => [j.metadata.name, j.status?.succeeded ? 'Complete' : j.status?.failed ? 'Failed' : 'Running', `${j.status?.succeeded || 0}/1`, age(k8s, j)]) };
    case 'CronJob': return { head: ['NAME', 'SCHEDULE', 'SUSPEND', 'ACTIVE', 'LAST SCHEDULE'], rows: objs.map((c) => [c.metadata.name, c.spec.schedule, String(!!c.spec.suspend), 0, '<none>']) };
    case 'Event': return { head: ['TYPE', 'REASON', 'OBJECT', 'MESSAGE'], rows: k8s.events.slice(-20).map((e) => [e.type, e.reason, e.obj, e.msg]) };
    default: return { head: ['NAME', 'AGE'], rows: objs.map((o) => [o.metadata.name, age(k8s, o)]) };
  }
}

export function endpointsOf(k8s, svc) {
  if (!svc.spec.selector) return [];
  return list(k8s, 'Pod', svc.metadata.namespace).filter((p) => matches(p.metadata.labels, svc.spec.selector) && p.status.ready).map((p, i) => {
    const tp = svc.spec.ports[0].targetPort;
    const named = typeof tp === 'string' ? p.spec.containers[0].ports?.find((x) => x.name === tp)?.containerPort : tp;
    return { pod: p, ip: `10.244.${k8s.nodes.findIndex((n) => n.name === p.spec.nodeName) + 1}.${(p.metadata.uid * 7 + i) % 250}`, port: named };
  });
}

function findPod(k8s, ns, ref) {
  if (!ref) return null;
  if (ref.includes('/')) {
    const [k, n] = ref.split('/');
    const kind = kindFor(k);
    if (kind === 'Pod') return get(k8s, 'Pod', ns, n);
    const o = get(k8s, kind, ns, n);
    if (!o) return null;
    if (kind === 'Job') return list(k8s, 'Pod', ns).find((p) => p.metadata.owner === `Job/${n}`) || null;
    const sel = o.spec.selector?.matchLabels || o.spec.selector;
    return list(k8s, 'Pod', ns).find((p) => matches(p.metadata.labels, sel) && p.status.phase === 'Running') || list(k8s, 'Pod', ns).find((p) => matches(p.metadata.labels, sel)) || null;
  }
  return get(k8s, 'Pod', ns, ref);
}

// HTTP into the cluster: from a pod (exec) or from outside (ingress / NodePort / LB / port-forward).
function serviceHttp(k8s, svc, port, path, fromPod) {
  const sp = svc.spec.ports.find((p) => p.port === port) || (port === undefined ? svc.spec.ports[0] : null);
  if (!sp) return { ok: false, msg: `Failed to connect to ${svc.metadata.name} port ${port}: Connection refused (the Service exposes ${svc.spec.ports.map((p) => p.port).join(', ')})` };
  const eps = endpointsOf(k8s, svc);
  if (!eps.length) {
    const any = list(k8s, 'Pod', svc.metadata.namespace).filter((p) => matches(p.metadata.labels, svc.spec.selector || {}));
    return { ok: false, msg: `Connection refused (service "${svc.metadata.name}" has no ready endpoints${any.length ? ': its pods are not Ready' : ': its selector matches no pods; check the labels'})` };
  }
  if (fromPod) {
    const deny = policyBlocks(k8s, fromPod, eps[0].pod);
    if (deny) return { ok: false, msg: 'Connection timed out (a NetworkPolicy blocks this traffic)', blocked: true };
  }
  const ep = eps[(k8s.rr = (k8s.rr || 0) + 1) % eps.length];
  const app = ep.pod.status.app;
  const tport = typeof sp.targetPort === 'string' ? ep.pod.spec.containers[0].ports?.find((x) => x.name === sp.targetPort)?.containerPort : sp.targetPort;
  if (tport !== app.port) return { ok: false, msg: `Connection refused (targetPort ${tport} but the container listens on ${app.port})` };
  if (app.proto) return { ok: false, msg: `Empty reply from server (${app.proto} is not HTTP)`, reached: true, pod: ep.pod.metadata.name };
  return { ok: true, body: path === app.health ? '{"status":"ok"}' : `${app.banner}  ← ${ep.pod.metadata.name}`, pod: ep.pod.metadata.name };
}

function policyBlocks(k8s, from, to) {
  const pols = list(k8s, 'NetworkPolicy', to.metadata.namespace).filter((np) => {
    const sel = np.spec.podSelector?.matchLabels || {};
    const all = !Object.keys(sel).length;
    return (all || matches(to.metadata.labels, sel)) && (np.spec.policyTypes || ['Ingress']).includes('Ingress');
  });
  if (!pols.length) return false;
  for (const np of pols) {
    for (const rule of np.spec.ingress || []) {
      for (const f of rule.from || []) {
        const ps = f.podSelector?.matchLabels;
        if (ps && matches(from.metadata.labels, ps) && from.metadata.namespace === to.metadata.namespace) return false;
        if (f.podSelector && !ps && Object.keys(f.podSelector).length === 0) return false;
      }
      if (!rule.from) return false;
    }
  }
  return true;
}

export function kubeCurl(w, url, out, fromPod) {
  const k8s = w.kube;
  const m = String(url).match(/^(?:https?:\/\/)?([\w.-]+)(?::(\d+))?(\/\S*)?$/);
  if (!m) { out.push(err('curl: (3) URL rejected')); return; }
  const [, host, portS, path = '/'] = m;
  const port = portS ? parseInt(portS, 10) : undefined;
  const rec = { url, ok: false, host, path, from: fromPod?.metadata.name };
  w.curls.push(rec);
  if (fromPod) {
    const [svcName, svcNs] = host.split('.');
    const svc = get(k8s, 'Service', svcNs || fromPod.metadata.namespace, svcName);
    if (!svc) { out.push(err(`curl: (6) Could not resolve host: ${host}`)); if (!svcNs && list(k8s, 'Service', '*').some((s) => s.metadata.name === svcName)) out.push(dim(`  (that Service lives in another namespace: use ${svcName}.<namespace>)`)); return; }
    const r = serviceHttp(k8s, svc, port ?? svc.spec.ports[0].port, path, fromPod);
    if (!r.ok) { out.push(err(`curl: (7) ${r.msg}`)); rec.blocked = r.blocked; return; }
    out.push(line(r.body)); rec.ok = true; rec.body = r.body; rec.svc = svc.metadata.name; return;
  }
  // port-forward
  if (host === 'localhost' || host === '127.0.0.1') {
    const f = k8s.forwards.find((x) => x.local === (port ?? 80));
    if (!f) { out.push(err(`curl: (7) Failed to connect to localhost port ${port ?? 80}: Connection refused`), dim('  (cluster Services are not on your laptop: use kubectl port-forward, a NodePort, or an Ingress)')); return; }
    const svc = get(k8s, 'Service', f.ns, f.svc);
    if (svc) { const r = serviceHttp(k8s, svc, f.remote, path); if (!r.ok) { out.push(err(`curl: (52) ${r.msg}`)); return; } out.push(line(r.body)); rec.ok = true; rec.body = r.body; rec.svc = svc.metadata.name; rec.via = 'port-forward'; return; }
    const pod = get(k8s, 'Pod', f.ns, f.pod);
    if (pod?.status.app?.port === f.remote) { out.push(line(pod.status.app.banner)); rec.ok = true; rec.via = 'port-forward'; return; }
    out.push(err('curl: (52) Empty reply from server')); return;
  }
  // NodePort on a node IP
  const node = k8s.nodes.find((n) => n.ip === host || n.name === host);
  if (node) {
    const svc = list(k8s, 'Service', '*').find((s) => s.spec.ports.some((p) => p.nodePort === port));
    if (!svc) { out.push(err(`curl: (7) Failed to connect to ${host} port ${port}: Connection refused`)); return; }
    const r = serviceHttp(k8s, svc, svc.spec.ports.find((p) => p.nodePort === port).port, path);
    if (!r.ok) { out.push(err(`curl: (7) ${r.msg}`)); return; }
    out.push(line(r.body)); rec.ok = true; rec.body = r.body; rec.svc = svc.metadata.name; rec.via = 'nodeport'; return;
  }
  // LoadBalancer IP
  const lb = list(k8s, 'Service', '*').find((s) => s.status?.lb === host);
  if (lb) {
    const r = serviceHttp(k8s, lb, port ?? lb.spec.ports[0].port, path);
    if (!r.ok) { out.push(err(`curl: (7) ${r.msg}`)); return; }
    out.push(line(r.body)); rec.ok = true; rec.body = r.body; rec.svc = lb.metadata.name; rec.via = 'lb'; return;
  }
  // Ingress by host
  const ings = list(k8s, 'Ingress', '*');
  for (const ing of ings) {
    for (const rule of ing.spec.rules) {
      if (rule.host && rule.host !== host) continue;
      const paths = [...(rule.http?.paths || [])].sort((a, b) => (b.path || '/').length - (a.path || '/').length);
      const hit = paths.find((p) => (p.pathType === 'Exact' ? path === (p.path || '/') : path.startsWith((p.path || '/').replace(/\/$/, '')) || (p.path || '/') === '/'));
      if (!hit) continue;
      const svc = get(k8s, 'Service', ing.metadata.namespace, hit.backend.service.name);
      if (!svc) { out.push(line('<html><head><title>503 Service Temporarily Unavailable</title></head></html>', 'err'), dim(`  (the Ingress points at a Service "${hit.backend.service.name}" that does not exist)`)); return; }
      const r = serviceHttp(k8s, svc, hit.backend.service.port.number, path);
      if (!r.ok) { out.push(line('<html><head><title>502 Bad Gateway</title></head></html>', 'err'), dim(`  (${r.msg})`)); return; }
      out.push(line(r.body)); rec.ok = true; rec.body = r.body; rec.svc = svc.metadata.name; rec.via = 'ingress'; return;
    }
  }
  if (ings.length) { out.push(line('404 page not found', 'err'), dim(`  (no Ingress rule matches host ${host})`)); return; }
  out.push(err(`curl: (6) Could not resolve host: ${host}`));
}

// ── kubectl ─────────────────────────────────────────────────────────
const SPEC = {
  valueFlags: new Set(['filename', 'namespace', 'output', 'selector', 'replicas', 'image', 'port', 'target-port', 'type', 'name', 'from-literal', 'cpu-percent', 'min', 'max', 'to-revision', 'container', 'as', 'restart', 'from', 'tail', 'schedule', 'context', 'cluster', 'timeout', 'from-file', 'labels']),
  aliases: { f: 'filename', n: 'namespace', o: 'output', l: 'selector', A: 'all-namespaces', c: 'container', it: 'it', i: 'stdin', t: 'tty', w: 'watch', p: 'previous' },
  multi: new Set(['filename', 'from-literal']),
};

function nsOf(k8s, flags) { return flags['all-namespaces'] ? '*' : flags.namespace || k8s.current; }

function parseTarget(pos) {
  // "deployment/web" or "deployment web"
  if (pos[0]?.includes('/')) { const [k, n] = pos[0].split('/'); return { kind: kindFor(k), name: n, rest: pos.slice(1), raw: k }; }
  return { kind: kindFor(pos[0]), name: pos[1], rest: pos.slice(2), raw: pos[0] };
}

function describe(w, kind, o, out) {
  const k8s = w.kube;
  out.push(line(`Name:         ${o.metadata.name}`), line(`Namespace:    ${o.metadata.namespace || ''}`), line(`Labels:       ${Object.entries(o.metadata.labels || {}).map(([a, b]) => `${a}=${b}`).join(', ') || '<none>'}`));
  if (kind === 'Pod') {
    const c = o.spec.containers[0];
    out.push(line(`Node:         ${o.spec.nodeName || '<none>'}`), line(`Status:       ${podStatusText(o)}`), line('Containers:'), line(`  ${c.name}:`), line(`    Image:      ${c.image}`), line(`    Ready:      ${o.status.ready}`), line(`    Restart Count: ${o.status.restarts || 0}`));
    if (c.resources) out.push(line(`    Requests:   cpu ${c.resources.requests?.cpu ?? '-'}, memory ${c.resources.requests?.memory ?? '-'}`), line(`    Limits:     cpu ${c.resources.limits?.cpu ?? '-'}, memory ${c.resources.limits?.memory ?? '-'}`));
    if (o.status.lastState) out.push(line(`    Last State: Terminated`), line(`      Reason:   ${o.status.lastState}`));
    out.push(line('Events:'));
    if (o.status.message) out.push(warn(`  Warning  ${o.status.reason === 'Pending' ? 'FailedScheduling' : o.status.reason === 'Running' ? 'Unhealthy' : o.status.reason}  ${o.status.message}`));
    else out.push(dim(`  Normal  Started  Started container ${c.name}`));
    return;
  }
  if (kind === 'Deployment') {
    const c = o.spec.template.spec.containers;
    out.push(line(`Replicas:     ${o.spec.replicas ?? 1} desired`), line(`StrategyType: ${o.spec.strategy?.type || 'RollingUpdate'}`), line(`Selector:     ${Object.entries(o.spec.selector.matchLabels).map(([a, b]) => `${a}=${b}`).join(',')}`), line('Pod Template:'));
    c.forEach((x) => out.push(line(`  ${x.name}:  image ${x.image}`)));
    if (o.status?.stuck) out.push(warn(`Conditions:   Progressing False: new pods are ${o.status.reason || 'not ready'}${o.status.message ? ` (${o.status.message})` : ''}`));
    return;
  }
  if (kind === 'Service') {
    out.push(line(`Type:         ${o.spec.type}`), line(`Selector:     ${Object.entries(o.spec.selector || {}).map(([a, b]) => `${a}=${b}`).join(',') || '<none>'}`), line(`Port:         ${o.spec.ports.map((p) => `${p.port}/TCP`).join(', ')}`), line(`TargetPort:   ${o.spec.ports.map((p) => p.targetPort).join(', ')}`), line(`Endpoints:    ${endpointsOf(k8s, o).map((e) => `${e.ip}:${e.port}`).join(',') || '<none>'}`));
    return;
  }
  if (kind === 'HorizontalPodAutoscaler') {
    out.push(line(`Reference:    Deployment/${o.spec.scaleTargetRef.name}`), line(`Metrics:      cpu ${o.status?.current ?? '<unknown>'}% / ${o.status?.target}%`), line(`Min/Max:      ${o.spec.minReplicas ?? 1} / ${o.spec.maxReplicas}`));
    if (o.status?.message) out.push(warn(`Conditions:   ScalingActive False: ${o.status.message}`));
    return;
  }
  if (kind === 'PersistentVolumeClaim') { out.push(line(`Status:       ${o.status?.phase}`)); if (o.status?.message) out.push(warn(`Events:       ProvisioningFailed: ${o.status.message}`)); return; }
  out.push(...toYaml({ spec: o.spec, data: o.data }).trimEnd().split('\n').map((l) => line(l)));
}

function rbacAllows(k8s, subject, verb, resource, ns) {
  const binds = [...list(k8s, 'RoleBinding', ns), ...list(k8s, 'ClusterRoleBinding', '*')];
  for (const b of binds) {
    const hit = (b.subjects || []).some((s) => (s.kind === 'ServiceAccount' && subject === `system:serviceaccount:${s.namespace || b.metadata.namespace}:${s.name}`) || (s.kind === 'User' && subject === s.name));
    if (!hit) continue;
    const role = b.roleRef.kind === 'ClusterRole' ? get(k8s, 'ClusterRole', undefined, b.roleRef.name) : get(k8s, 'Role', b.metadata.namespace, b.roleRef.name);
    if (!role) continue;
    for (const r of role.rules || []) {
      const res = (r.resources || []).map(String);
      const verbs = (r.verbs || []).map(String);
      if ((res.includes(resource) || res.includes('*')) && (verbs.includes(verb) || verbs.includes('*'))) return true;
    }
  }
  return false;
}

export function kubectl(w, args, out) {
  const k8s = w.kube;
  if (!k8s) { out.push(err('The connection to the server localhost:8080 was refused - did you specify the right host or port?'), dim('  (the fleet is not commissioned until the Kubernetes piers)')); return; }
  k8s.seq += 1;
  const [sub, ...rest] = args;
  const { flags, pos } = parseFlags(rest, SPEC);
  const ns = nsOf(k8s, flags);
  w.kubectlCmds.push(args.join(' '));
  switch (sub) {
    case undefined: case 'help': case '--help':
      out.push(line('kubectl controls the Kubernetes cluster manager.'), dim('Basic: create, expose, run, set, get, explain, edit, delete'), dim('Deploy: rollout, scale, autoscale'), dim('Debug: describe, logs, exec, port-forward, top, auth'), dim('Advanced: apply, label'));
      return;
    case 'version': out.push(line('Client Version: v1.31.2'), line('Server Version: v1.31.2')); return;
    case 'cluster-info': out.push(ok('Kubernetes control plane is running at https://meridian-fleet:6443'), line('CoreDNS is running at https://meridian-fleet:6443/api/v1/namespaces/kube-system/services/kube-dns:dns/proxy')); return;
    case 'apply': case 'create': {
      if (sub === 'create' && !flags.filename) return kubectlCreate(w, pos, flags, out, ns);
      const files = flags.filename || [];
      if (!files.length) { out.push(err('error: must specify one of -f and -k')); return; }
      for (const f of files) {
        const targets = f === '.' || f === './' ? Object.keys(w.files).filter((x) => /\.ya?ml$/.test(x) && !/compose/.test(x)) : [f.replace(/^\.\//, '')];
        for (const t of targets) {
          if (w.files[t] === undefined) { out.push(err(`error: the path "${f}" does not exist`)); continue; }
          const text = flags.namespace ? w.files[t] : w.files[t];
          applyDocs(w, text, out, { create: sub === 'create', fileName: t });
        }
      }
      return;
    }
    case 'get': {
      if (!pos.length) { out.push(err('You must specify the type of resource to get.'), dim('Use "kubectl get pods", "kubectl get deploy", "kubectl get svc", "kubectl get all" ...')); return; }
      const types = pos[0] === 'all' ? ['Pod', 'Service', 'Deployment', 'ReplicaSet', 'StatefulSet'] : pos[0].split(',').map((t) => (t.includes('/') ? kindFor(t.split('/')[0]) : kindFor(t)));
      const nameFilter = pos[0].includes('/') ? pos[0].split('/')[1] : pos[1];
      for (let i = 0; i < types.length; i += 1) {
        const kind = types[i];
        if (!kind) { out.push(err(`error: the server doesn't have a resource type "${pos[0].split(',')[i]}"`)); continue; }
        let objs;
        if (kind === 'Endpoints') objs = list(k8s, 'Service', ns);
        else if (KINDS[kind].virtual) objs = [];
        else objs = list(k8s, kind, ns);
        if (flags.selector) {
          const sel = Object.fromEntries(String(flags.selector).split(',').map((x) => x.split('=')));
          objs = objs.filter((o) => matches(o.metadata.labels, sel));
        }
        if (nameFilter) {
          objs = objs.filter((o) => o.metadata.name === nameFilter);
          if (!objs.length && !KINDS[kind].virtual) { out.push(err(`Error from server (NotFound): ${kind.toLowerCase()}s "${nameFilter}" not found${ns !== 'default' && ns !== '*' ? ` in namespace "${ns}"` : ''}`)); continue; }
        }
        if (flags.output === 'yaml' || flags.output === 'json') {
          for (const o of objs) {
            const clean = { apiVersion: o.apiVersion, kind: o.kind, metadata: { name: o.metadata.name, namespace: o.metadata.namespace, labels: o.metadata.labels }, spec: o.spec, ...(o.data ? { data: o.data } : {}), status: o.kind === 'Pod' ? { phase: o.status.phase } : undefined };
            if (flags.output === 'json') out.push(...JSON.stringify(clean, null, 2).split('\n').map((l) => line(l)));
            else out.push(...toYaml(clean).trimEnd().split('\n').map((l) => line(l)));
          }
          continue;
        }
        if (flags.output === 'name') { objs.forEach((o) => out.push(line(`${kind.toLowerCase()}/${o.metadata.name}`))); continue; }
        if (!objs.length && !['Node', 'Namespace', 'Event'].includes(kind)) { if (types.length === 1) out.push(dim(`No resources found in ${ns === '*' ? 'any' : ns} namespace.`)); continue; }
        const { head, rows } = rowsFor(w, kind, objs, flags.output === 'wide', flags['show-labels']);
        if (types.length > 1 && rows.length) { out.push(line('')); }
        const prefix = types.length > 1 ? `${kind.toLowerCase()}/` : '';
        out.push(...table(ns === '*' ? ['NAMESPACE', ...head] : head, rows.map((r, j) => { const rr = [...r]; rr[0] = prefix + rr[0]; return ns === '*' ? [objs[j]?.metadata.namespace || '', ...rr] : rr; })));
      }
      w.flags.gets = (w.flags.gets || 0) + 1;
      return;
    }
    case 'describe': {
      const t = parseTarget(pos);
      if (!t.kind) { out.push(err(`error: the server doesn't have a resource type "${t.raw}"`)); return; }
      const objs = list(k8s, t.kind, ns).filter((o) => !t.name || o.metadata.name === t.name || o.metadata.name.startsWith(t.name));
      if (!objs.length) { out.push(err(`Error from server (NotFound): ${t.kind.toLowerCase()}s "${t.name}" not found`)); return; }
      objs.slice(0, 3).forEach((o, i) => { if (i) out.push(line('')); describe(w, t.kind, o, out); });
      w.flags.described = true;
      return;
    }
    case 'delete': {
      if (flags.filename) {
        for (const f of flags.filename) {
          const text = w.files[f.replace(/^\.\//, '')];
          if (text === undefined) { out.push(err(`error: the path "${f}" does not exist`)); continue; }
          let docs = [];
          try { docs = parseYamlAll(text); } catch (e) { out.push(err(e.message)); continue; }
          for (const o of docs) { const k = key(o.kind, o.metadata?.namespace || ns, o.metadata?.name); if (k8s.objects[k]) { cascadeDelete(k8s, k8s.objects[k]); out.push(line(`${o.kind.toLowerCase()} "${o.metadata.name}" deleted`)); } }
        }
        reconcile(w);
        return;
      }
      const t = parseTarget(pos);
      if (!t.kind) { out.push(err('error: you must specify the type of resource to delete, e.g. kubectl delete pod web-abc12')); return; }
      if (t.kind === 'Namespace' && ['kube-system', 'default'].includes(t.name)) { out.push(err(`Error from server (Forbidden): namespaces "${t.name}" is forbidden: this namespace may not be deleted`), warn('  ⚓ Captain Varga: "Scuttling the engine room? Not on my watch, sailor."')); w.flags.mutiny = true; return; }
      const names = [t.name, ...t.rest].filter(Boolean);
      if (!names.length && !flags.all) { out.push(err('error: resource(s) were provided, but no name was specified')); return; }
      const targets = flags.all ? list(k8s, t.kind, ns) : names.map((n) => (t.kind === 'Namespace' ? { kind: 'Namespace', metadata: { name: n } } : get(k8s, t.kind, ns, n)));
      targets.forEach((o, i) => {
        if (!o) { out.push(err(`Error from server (NotFound): ${t.kind.toLowerCase()}s "${names[i]}" not found`)); return; }
        if (o.kind === 'Namespace') { k8s.namespaces = k8s.namespaces.filter((n) => n !== o.metadata.name); Object.values(k8s.objects).filter((x) => x.metadata.namespace === o.metadata.name).forEach((x) => delete k8s.objects[key(x.kind, x.metadata.namespace, x.metadata.name)]); }
        else cascadeDelete(k8s, o);
        out.push(line(`${t.kind.toLowerCase()} "${o.metadata.name}" deleted`));
        w.deleted.push({ kind: t.kind, name: o.metadata.name });
      });
      reconcile(w);
      return;
    }
    case 'scale': {
      const t = parseTarget(pos);
      const d = t.kind && get(k8s, t.kind, ns, t.name);
      if (!d) { out.push(err(`Error from server (NotFound): ${t.raw || 'deployment'} "${t.name || ''}" not found`)); return; }
      if (flags.replicas === undefined) { out.push(err('error: --replicas=COUNT is required')); return; }
      d.spec.replicas = parseInt(flags.replicas, 10);
      out.push(ok(`${t.kind.toLowerCase()}.apps/${d.metadata.name} scaled`));
      w.scaled.push({ name: d.metadata.name, replicas: d.spec.replicas });
      reconcile(w);
      return;
    }
    case 'set': {
      if (pos[0] !== 'image') { out.push(err('kubectl set supports "image" here: kubectl set image deployment/web web=nginx:1.27')); return; }
      const t = parseTarget(pos.slice(1));
      const d = t.kind && get(k8s, t.kind, ns, t.name);
      if (!d) { out.push(err(`Error from server (NotFound): deployments.apps "${t.name || ''}" not found`)); return; }
      for (const pair of t.rest) {
        const [cn, img] = pair.split('=');
        const c = d.spec.template.spec.containers.find((x) => x.name === cn);
        if (!c) { out.push(err(`error: unable to find container named "${cn}" (containers: ${d.spec.template.spec.containers.map((x) => x.name).join(', ')})`)); return; }
        c.image = img;
      }
      d.metadata.changeCause = `kubectl set image ${t.rest.join(' ')}`;
      out.push(ok(`deployment.apps/${d.metadata.name} image updated`));
      reconcile(w);
      w.rollouts.push({ name: d.metadata.name, image: d.spec.template.spec.containers[0].image, stuck: !!d.status?.stuck });
      return;
    }
    case 'rollout': {
      const [action, ...more] = pos;
      const t = parseTarget(more);
      const d = t.kind && get(k8s, t.kind, ns, t.name);
      if (!d) { out.push(err(`Error from server (NotFound): deployments.apps "${t.name || ''}" not found`)); return; }
      const rsList = list(k8s, 'ReplicaSet', ns).filter((r) => r.metadata.owner === `Deployment/${d.metadata.name}`).sort((a, b) => a.metadata.revision - b.metadata.revision);
      if (action === 'status') {
        if (d.status?.stuck) { out.push(warn(`Waiting for deployment "${d.metadata.name}" rollout to finish: 1 out of ${d.spec.replicas} new replicas have been updated...`), err(`error: deployment "${d.metadata.name}" exceeded its progress deadline`), dim(`  (new pods: ${d.status.reason}${d.status.message ? ` · ${String(d.status.message).slice(0, 90)}` : ''})`)); w.flags.sawStuck = true; return; }
        out.push(ok(`deployment "${d.metadata.name}" successfully rolled out`));
        return;
      }
      if (action === 'history') {
        out.push(line(`deployment.apps/${d.metadata.name}`), ...table(['REVISION', 'CHANGE-CAUSE'], rsList.map((r) => [r.metadata.revision, r.metadata.cause || '<none>'])));
        w.flags.history = true;
        return;
      }
      if (action === 'undo') {
        const cur = rsList.find((r) => r.metadata.hash === get(k8s, 'ReplicaSet', ns, d.status?.newRs)?.metadata.hash) || rsList[rsList.length - 1];
        const target = flags['to-revision'] ? rsList.find((r) => r.metadata.revision === parseInt(flags['to-revision'], 10)) : [...rsList].reverse().find((r) => r !== cur);
        if (!target) { out.push(err('error: no rollout history found for deployment')); return; }
        d.spec.template = JSON.parse(JSON.stringify(target.spec.template));
        // Rolling back re-labels the old ReplicaSet as the newest revision.
        target.metadata.revision = Math.max(...rsList.map((r) => r.metadata.revision)) + 1;
        out.push(ok(`deployment.apps/${d.metadata.name} rolled back`));
        w.flags.undone = (w.flags.undone || 0) + 1;
        reconcile(w);
        return;
      }
      if (action === 'restart') {
        d.spec.template.metadata.annotations = { ...(d.spec.template.metadata.annotations || {}), 'kubectl.kubernetes.io/restartedAt': `2026-12-05T21:${String(k8s.seq % 60).padStart(2, '0')}:00Z` };
        out.push(ok(`deployment.apps/${d.metadata.name} restarted`));
        reconcile(w);
        return;
      }
      if (action === 'pause' || action === 'resume') { d.metadata.paused = action === 'pause'; out.push(ok(`deployment.apps/${d.metadata.name} ${action}d`)); if (action === 'resume') reconcile(w); return; }
      out.push(err(`error: unknown rollout action "${action}" (status, history, undo, restart)`));
      return;
    }
    case 'logs': {
      const p = findPod(k8s, ns, pos[0]);
      if (!p) { out.push(err(`Error from server (NotFound): pods "${pos[0] || ''}" not found`)); return; }
      if (p.status.reason === 'Pending' || p.status.reason === 'ContainerCreating' || p.status.reason === 'ImagePullBackOff' || p.status.reason === 'CreateContainerConfigError') { out.push(err(`Error from server (BadRequest): container "${p.spec.containers[0].name}" in pod "${p.metadata.name}" is waiting to start: ${p.status.reason}`)); return; }
      (p.status.logs || []).forEach((l) => out.push(line(l)));
      if (!(p.status.logs || []).length) out.push(dim('(no output)'));
      w.flags.kubeLogs = true;
      return;
    }
    case 'exec': {
      const p = findPod(k8s, ns, pos[0]);
      if (!p) { out.push(err(`Error from server (NotFound): pods "${pos[0] || ''}" not found`)); return; }
      if (p.status.phase !== 'Running') { out.push(err(`error: unable to upgrade connection: container not found ("${p.spec.containers[0].name}")`)); return; }
      const cmd = pos.slice(1);
      if (!cmd.length) { out.push(err('error: you must specify at least one command for the container (kubectl exec POD -- COMMAND)')); return; }
      w.flags.kubeExec = true;
      if (cmd[0] === 'curl' || cmd[0] === 'wget') { const url = cmd.find((a) => !a.startsWith('-') && a !== cmd[0]); kubeCurl(w, url, out, p); return; }
      if (cmd[0] === 'env' || cmd[0] === 'printenv') { const r = resolveEnv(k8s, p.metadata.namespace, p.spec.containers[0]); Object.entries(r.env || {}).forEach(([a, b]) => out.push(line(`${a}=${b}`))); out.push(line(`HOSTNAME=${p.metadata.name}`)); return; }
      if (cmd[0] === 'hostname') { out.push(line(p.metadata.name)); return; }
      if (cmd[0] === 'cat') { const mnt = (p.spec.containers[0].volumeMounts || []).find((m) => cmd[1]?.startsWith(m.mountPath)); if (mnt) { const v = (p.spec.volumes || []).find((x) => x.name === mnt.name); const cm = v?.configMap ? get(k8s, 'ConfigMap', p.metadata.namespace, v.configMap.name) : null; const file = cmd[1].slice(mnt.mountPath.length).replace(/^\//, ''); if (cm && cm.data?.[file] !== undefined) { String(cm.data[file]).split('\n').forEach((l) => out.push(line(l))); w.flags.readMount = true; return; } } out.push(err(`cat: ${cmd[1]}: No such file or directory`)); return; }
      out.push(dim(`(ran "${cmd.join(' ')}" in ${p.metadata.name})`));
      return;
    }
    case 'expose': {
      const t = parseTarget(pos);
      const d = t.kind && get(k8s, t.kind, ns, t.name);
      if (!d) { out.push(err(`Error from server (NotFound): ${t.raw || 'deployment'} "${t.name || ''}" not found`)); return; }
      if (!flags.port) { out.push(err("error: couldn't find port via --port flag or introspection")); return; }
      const svc = { apiVersion: 'v1', kind: 'Service', metadata: { name: flags.name || d.metadata.name, namespace: ns }, spec: { type: flags.type || 'ClusterIP', selector: { ...(d.spec.selector?.matchLabels || d.metadata.labels) }, ports: [{ port: parseInt(flags.port, 10), targetPort: flags['target-port'] ? parseInt(flags['target-port'], 10) : parseInt(flags.port, 10) }] } };
      applyDocs(w, toYaml(svc), [], { fileName: '(expose)' });
      out.push(ok(`service/${svc.metadata.name} exposed`));
      return;
    }
    case 'port-forward': {
      const target = pos[0];
      const [local, remote] = String(pos[1] || '').split(':').map((x) => parseInt(x, 10));
      if (!target || !local) { out.push(err('error: TYPE/NAME and list of ports are required for port-forward (kubectl port-forward svc/web 8080:80)')); return; }
      const [k, n] = target.includes('/') ? target.split('/') : ['pod', target];
      const kind = kindFor(k);
      if (!get(k8s, kind, ns, n)) { out.push(err(`Error from server (NotFound): ${k} "${n}" not found`)); return; }
      k8s.forwards = k8s.forwards.filter((f) => f.local !== local);
      k8s.forwards.push({ local, remote: remote || local, ns, svc: kind === 'Service' ? n : null, pod: kind === 'Pod' ? n : null });
      out.push(line(`Forwarding from 127.0.0.1:${local} -> ${remote || local}`), dim('(the forward stays open in the background of this simulator: try curl localhost:' + local + ')'));
      return;
    }
    case 'label': {
      const t = parseTarget(pos);
      const o = t.kind && get(k8s, t.kind, ns, t.name);
      if (!o) { out.push(err(`Error from server (NotFound): ${t.raw} "${t.name}" not found`)); return; }
      for (const kv of t.rest) { if (kv.endsWith('-')) delete o.metadata.labels[kv.slice(0, -1)]; else { const [a, b] = kv.split('='); o.metadata.labels[a] = b; } }
      out.push(ok(`${t.kind.toLowerCase()}/${o.metadata.name} labeled`));
      reconcile(w);
      return;
    }
    case 'config': {
      if (pos[0] === 'set-context') { if (flags.namespace) { if (!k8s.namespaces.includes(flags.namespace)) out.push(warn(`(namespace ${flags.namespace} does not exist yet)`)); k8s.current = flags.namespace; } out.push(ok('Context "meridian-fleet" modified.')); return; }
      if (pos[0] === 'current-context') { out.push(line('meridian-fleet')); return; }
      if (pos[0] === 'get-contexts') { out.push(...table(['CURRENT', 'NAME', 'CLUSTER', 'NAMESPACE'], [['*', 'meridian-fleet', 'meridian-fleet', k8s.current]])); return; }
      if (pos[0] === 'view') { out.push(line(`current-context: meridian-fleet`), line(`namespace: ${k8s.current}`)); return; }
      out.push(err('kubectl config: try set-context --current --namespace=NAME, get-contexts, current-context'));
      return;
    }
    case 'autoscale': {
      const t = parseTarget(pos);
      const d = t.kind && get(k8s, t.kind, ns, t.name);
      if (!d) { out.push(err(`Error from server (NotFound): deployments.apps "${t.name || ''}" not found`)); return; }
      const h = { apiVersion: 'autoscaling/v2', kind: 'HorizontalPodAutoscaler', metadata: { name: d.metadata.name, namespace: ns }, spec: { scaleTargetRef: { apiVersion: 'apps/v1', kind: 'Deployment', name: d.metadata.name }, minReplicas: parseInt(flags.min || '1', 10), maxReplicas: parseInt(flags.max || '0', 10), metrics: [{ type: 'Resource', resource: { name: 'cpu', target: { type: 'Utilization', averageUtilization: parseInt(flags['cpu-percent'] || '80', 10) } } }] } };
      if (!h.spec.maxReplicas) { out.push(err('error: --max=MAXPODS is required and must be at least 1')); return; }
      applyDocs(w, toYaml(h), [], { fileName: '(autoscale)' });
      out.push(ok(`horizontalpodautoscaler.autoscaling/${d.metadata.name} autoscaled`));
      return;
    }
    case 'auth': {
      if (pos[0] !== 'can-i') { out.push(err('kubectl auth: try can-i VERB RESOURCE')); return; }
      const [, verb, resource] = pos;
      const as = flags.as;
      const res = (kindFor(resource) ? KINDS[kindFor(resource)].short.find((s) => s.endsWith('s')) || resource : resource);
      const allowed = !as ? true : rbacAllows(k8s, as, verb, res, ns === '*' ? 'default' : ns);
      out.push(allowed ? ok('yes') : err('no'));
      w.canI.push({ as, verb, resource: res, ns, allowed });
      return;
    }
    case 'top': {
      const kind = kindFor(pos[0] || 'pods');
      if (kind === 'Node') { out.push(...table(['NAME', 'CPU(cores)', 'MEMORY(bytes)'], k8s.nodes.map((n) => { const ps = list(k8s, 'Pod', '*').filter((p) => p.spec.nodeName === n.name); return [n.name, `${ps.length * 60 + 120}m`, `${ps.length * 64 + 900}Mi`]; }))); return; }
      out.push(...table(['NAME', 'CPU(cores)', 'MEMORY(bytes)'], list(k8s, 'Pod', ns).filter((p) => p.status.phase === 'Running').map((p) => { const d = list(k8s, 'Deployment', p.metadata.namespace).find((x) => matches(p.metadata.labels, x.spec.selector.matchLabels)); const l = d ? k8s.load[d.metadata.name] : null; const ready = d ? list(k8s, 'Pod', p.metadata.namespace).filter((q) => matches(q.metadata.labels, d.spec.selector.matchLabels) && q.status.ready).length : 1; return [p.metadata.name, `${l ? Math.round(l / Math.max(1, ready)) : 12}m`, '48Mi']; })));
      return;
    }
    case 'run': {
      const name = pos[0];
      if (!name || !flags.image) { out.push(err('error: NAME and --image are required: kubectl run NAME --image=IMAGE')); return; }
      const cmd = pos.slice(1);
      const pod = { apiVersion: 'v1', kind: 'Pod', metadata: { name, namespace: ns, labels: { run: name } }, spec: { restartPolicy: flags.restart || 'Always', containers: [{ name, image: flags.image, ...(cmd.length ? { command: cmd } : {}) }] } };
      if (get(k8s, 'Pod', ns, name)) { out.push(err(`Error from server (AlreadyExists): pods "${name}" already exists`)); return; }
      applyDocs(w, toYaml(pod), [], { fileName: '(run)' });
      out.push(ok(`pod/${name} created`));
      return;
    }
    case 'explain': out.push(dim(`(see the Logbook for ${pos[0] || 'resources'}: it explains each field you need on this pier)`)); return;
    default: {
      const dm = didYouMean(sub, ['apply', 'get', 'describe', 'delete', 'scale', 'rollout', 'logs', 'exec', 'expose', 'create', 'set', 'port-forward', 'label', 'config', 'autoscale', 'auth', 'top', 'run']);
      out.push(err(`error: unknown command "${sub}" for "kubectl"${dm ? `\n\nDid you mean this?\n        ${dm}` : ''}`));
    }
  }
}

function kubectlCreate(w, pos, flags, out, ns) {
  const k8s = w.kube;
  const [what, name] = pos;
  if (what === 'namespace' || what === 'ns') {
    if (!name) { out.push(err('error: exactly one NAME is required')); return; }
    if (k8s.namespaces.includes(name)) { out.push(err(`Error from server (AlreadyExists): namespaces "${name}" already exists`)); return; }
    k8s.namespaces.push(name);
    out.push(ok(`namespace/${name} created`));
    return;
  }
  if (what === 'deployment' || what === 'deploy') {
    if (!name || !flags.image) { out.push(err('error: required flag(s) "image" not set: kubectl create deployment NAME --image=IMAGE')); return; }
    const d = { apiVersion: 'apps/v1', kind: 'Deployment', metadata: { name, namespace: ns, labels: { app: name } }, spec: { replicas: parseInt(flags.replicas || '1', 10), selector: { matchLabels: { app: name } }, template: { metadata: { labels: { app: name } }, spec: { containers: [{ name: String(flags.image).split('/').pop().split(':')[0], image: flags.image }] } } } };
    applyDocs(w, toYaml(d), out, { create: true, fileName: '(create)' });
    return;
  }
  if (what === 'configmap' || what === 'cm' || (what === 'secret' && pos[1] === 'generic')) {
    const isSecret = what === 'secret';
    const n = isSecret ? pos[2] : name;
    if (!n) { out.push(err('error: exactly one NAME is required')); return; }
    const data = {};
    for (const kv of flags['from-literal'] || []) { const i = kv.indexOf('='); data[kv.slice(0, i)] = kv.slice(i + 1); }
    const o = isSecret ? { apiVersion: 'v1', kind: 'Secret', metadata: { name: n, namespace: ns }, type: 'Opaque', data: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, btoa(v)])) } : { apiVersion: 'v1', kind: 'ConfigMap', metadata: { name: n, namespace: ns }, data };
    if (get(k8s, o.kind, ns, n)) { out.push(err(`Error from server (AlreadyExists): ${o.kind.toLowerCase()}s "${n}" already exists`)); return; }
    applyDocs(w, toYaml(o), [], { fileName: '(create)' });
    out.push(ok(`${o.kind.toLowerCase()}/${n} created`));
    return;
  }
  if (what === 'job' && flags.from) {
    const cj = get(k8s, 'CronJob', ns, String(flags.from).split('/')[1]);
    if (!cj) { out.push(err(`Error from server (NotFound): cronjobs.batch "${String(flags.from).split('/')[1]}" not found`)); return; }
    const j = { apiVersion: 'batch/v1', kind: 'Job', metadata: { name, namespace: ns }, spec: JSON.parse(JSON.stringify(cj.spec.jobTemplate.spec)) };
    applyDocs(w, toYaml(j), [], { fileName: '(create)' });
    out.push(ok(`job.batch/${name} created`));
    w.flags.cronTested = true;
    return;
  }
  out.push(err(`error: create ${what || ''}: use -f FILE, or create namespace|deployment|configmap|secret generic|job`));
}

function cascadeDelete(k8s, o) {
  const ns = o.metadata.namespace;
  delete k8s.objects[key(o.kind, ns, o.metadata.name)];
  const ownerTag = `${o.kind}/${o.metadata.name}`;
  for (const x of Object.values(k8s.objects)) if (x.metadata.owner === ownerTag && x.metadata.namespace === ns && x.kind !== 'PersistentVolumeClaim') cascadeDelete(k8s, x);
}

// Game helper: traffic surge for HPA levels.
export function surge(w, name, mcpu, out) {
  const k8s = w.kube;
  if (!k8s) return;
  const d = Object.values(k8s.objects).find((o) => o.kind === 'Deployment' && o.metadata.name === name);
  if (!d) { out.push(err(`no deployment called ${name} to send traffic to`)); return; }
  k8s.load[name] = mcpu;
  out.push(warn(`🌊 Cargo surge! ${name} now needs ${(mcpu / 1000).toFixed(1)} CPU cores of work.`));
  reconcile(w);
  const h = list(k8s, 'HorizontalPodAutoscaler', '*').find((x) => x.spec.scaleTargetRef.name === name);
  if (h) out.push(h.status?.message ? err(`  HPA ${h.metadata.name}: ${h.status.message}`) : ok(`  HPA ${h.metadata.name}: cpu ${h.status.current}% of ${h.status.target}% → ${d.spec.replicas} replicas`));
  else out.push(err(`  No autoscaler watches ${name}: ${d.spec.replicas} pod(s) are drowning.`));
  w.surges.push({ name, mcpu, replicas: d.spec.replicas });
}

export const kubeHelpers = { list, get, matches, reconcile, podRequests, applyDocs, cpuOf, memOf };
