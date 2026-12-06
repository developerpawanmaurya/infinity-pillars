// Builds the "view" a mission objective tests against after each command,
// and runs a mission's setup on a fresh ship.
import { normalize } from './vfs.js';
import { Shell } from './shell.js';
import { buildWorld } from '../data/ship.js';

export function makeView(sh, res) {
  const world = sh.world;
  const vfs = world.hosts.halcyon.vfs;
  const calls = res?.calls || [];
  const resolves = (c, path) => c.argv.slice(1).some((a) => !a.startsWith('-') && normalize(a, c.cwd) === path);
  return {
    sh,
    world,
    res: res || { out: '', err: '', code: 0, calls: [] },
    out: res?.out || '',
    calls,
    cwd: sh.cwd,
    host: sh.host,
    user: sh.user.name,
    vfs,
    node: (p, host = 'halcyon') => world.hosts[host].vfs.get(p),
    nodeNoFollow: (p, host = 'halcyon') => world.hosts[host].vfs.get(p, '/', { follow: false }),
    text: (p, host = 'halcyon') => world.hosts[host].vfs.read(p),
    exists: (p, host = 'halcyon') => !!world.hosts[host].vfs.get(p),
    // Did this command line run NAME successfully (optionally matching pred)?
    ran: (name, pred, { ok = true } = {}) => calls.some((c) => c.name === name && (!ok || c.code === 0) && (!pred || pred(c))),
    flag: (c, f) => c.argv.slice(1).some((a) => (a.startsWith('--') ? a === f : a.startsWith('-') && !a.startsWith('--') && f.length === 2 && a.includes(f[1]))),
    touches: resolves,
    answered: (...answers) => (world.submitted || []).some((s) => answers.some((a) => norm(s) === norm(a))),
    svc: (name, host = 'halcyon') => world.hosts[host].services?.[name],
    proc: (pid, host = 'halcyon') => world.hosts[host].procs?.find((p) => p.pid === pid),
  };
}

export const norm = (s) => String(s).trim().toLowerCase().replace(/^["']|["']$/g, '').replace(/\s+/g, ' ');

// A fresh world + shell for a mission (or the free terminal when mission is null).
export function startMission(mission) {
  const world = buildWorld();
  const sh = new Shell(world, { cwd: mission?.start || '/home/cadet' });
  if (mission?.setup) mission.setup(world, sh);
  if (mission?.answers) {
    const answers = mission.answers.flat();
    world.checkAnswer = (ans) => answers.some((a) => norm(a) === norm(ans));
  }
  // Systems restored by earlier decks show as online.
  return { world, sh };
}

// Evaluate objectives, latching ones already met.
export function evaluate(mission, sh, res, done = []) {
  const view = makeView(sh, res);
  return mission.objectives.map((o, i) => {
    if (done[i]) return true;
    try { return !!o.test(view); } catch { return false; }
  });
}
