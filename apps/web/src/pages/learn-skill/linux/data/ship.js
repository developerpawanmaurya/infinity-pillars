// The ISV Halcyon: the filesystem, processes and services every mission
// starts from. Missions add their own files on top in setup().
import { VFS, SHIP_EPOCH } from '../engine/vfs.js';
import { BINARIES, COMMANDS } from '../engine/commands.js';

const DAY = 86400000;
const GAME_CMDS = ['status', 'submit'];

export const SYSTEMS = ['Lights', 'Doors', 'Cargo crane', 'Medbay', 'Comms', 'Reactor', 'Life support', 'Navigation', 'Bridge', 'Beacon'];

const PASSWD = `root:x:0:0:root:/root:/bin/bash
vesta:x:900:900:VESTA ship intelligence:/opt/vesta:/usr/sbin/nologin
cadet:x:1000:1000:Cadet:/home/cadet:/bin/bash
captain:x:1001:1001:Capt. Imani Okafor:/home/captain:/bin/bash
engineer:x:1002:1002:Chief Eng. Tomas Reyes:/home/engineer:/bin/bash
medic:x:1003:1003:Dr. Lena Sato:/home/medic:/bin/bash
`;

const GROUP = `root:x:0:
vesta:x:900:
cadet:x:1000:
captain:x:1001:
engineer:x:1002:
medic:x:1003:
crew:x:1100:cadet,captain,engineer,medic
officers:x:1200:captain
`;

export function buildHalcyon() {
  const v = new VFS();
  const own = (o, g = o) => ({ owner: o, group: g });
  // ── system directories ──
  for (const d of ['/bin', '/usr/bin', '/usr/local/bin', '/usr/sbin', '/etc', '/var/log', '/var/lib', '/opt', '/dev', '/proc', '/mnt']) v.mkdirp(d);
  v.mkdirp('/tmp').mode = 0o1777;
  const root = v.mkdirp('/root'); root.mode = 0o700;
  for (const b of BINARIES) {
    if (!COMMANDS[b]) continue;
    const dir = GAME_CMDS.includes(b) ? '/usr/local/bin' : ['ls', 'cat', 'echo', 'pwd', 'mkdir', 'rm', 'cp', 'mv', 'chmod', 'chown', 'date', 'touch', 'ln', 'grep', 'sed', 'tar', 'gzip', 'gunzip', 'zcat', 'ps', 'kill', 'uname', 'hostname', 'df', 'rmdir', 'readlink', 'sleep', 'true', 'false', 'test', '[', 'more', 'nano'].includes(b) ? '/bin' : '/usr/bin';
    v.put(`${dir}/${b}`, '', { mode: 0o755, bin: b, size: 30000 + (b.length * 7919) % 120000 });
  }
  v.put('/dev/null', '', { mode: 0o666 });
  v.put('/etc/hostname', 'halcyon\n');
  v.put('/etc/passwd', PASSWD);
  v.put('/etc/group', GROUP);
  v.put('/etc/shadow', 'root:$6$halcyon$Zq…:19800:0:99999:7:::\n', { mode: 0o640, group: 'root' });
  v.put('/etc/sudoers', '# Who may use sudo.\nroot     ALL=(ALL) ALL\n%officers ALL=(ALL) ALL\n# Emergency grant by VESTA, 2387-03-14: the only conscious crew member.\ncadet    ALL=(ALL) ALL\n', { mode: 0o440 });
  v.put('/etc/hosts', '127.0.0.1   localhost\n10.7.0.12   halcyon\n10.7.0.99   beacon\n10.0.0.1    earth-relay\n');
  v.put('/etc/motd', 'ISV HALCYON · deep-space survey vessel · 6 crew · 1 awake\n');
  v.put('/etc/os-release', 'NAME="HalcyonOS"\nVERSION="9.4 (Long Night)"\nID=halcyon\nPRETTY_NAME="HalcyonOS 9.4 (Long Night)"\n');
  v.put('/var/log/syslog', [
    'Mar 14 03:58:01 halcyon kernel: [MICROMETEOROID] hull breach sensor tripped, deck 3',
    'Mar 14 03:58:02 halcyon vesta[900]: emergency protocol 7 engaged',
    'Mar 14 03:58:02 halcyon power[311]: main bus fault, shedding non-essential load',
    'Mar 14 03:58:03 halcyon vesta[900]: crew cryo cycle extended: 5 of 6 pods',
    'Mar 14 03:58:03 halcyon vesta[900]: pod 07 (cadet) set to wake for manual recovery',
    'Mar 14 06:11:58 halcyon cryo[204]: pod 07 thaw complete',
    'Mar 14 06:12:00 halcyon login[1]: cadet logged in on tty1',
  ].join('\n') + '\n');

  // ── people ──
  v.mkdirp('/home', {});
  const home = v.mkdirp('/home/cadet', own('cadet')); home.mode = 0o755;
  v.put('/home/cadet/.bashrc', "# ~/.bashrc: run for every new shell\nalias ll='ls -la'\nexport EDITOR=nano\n", own('cadet'));
  v.put('/home/cadet/.profile', '# ~/.profile\n[ -f ~/.bashrc ] && . ~/.bashrc\n', own('cadet'));
  v.put('/home/cadet/welcome.txt', 'Welcome aboard the ISV Halcyon, Cadet.\n\nYou were the only one VESTA could wake. The ship is dark, cold and\nmostly broken, but her terminal still works, and so do you.\n\nType "help" if you get lost. Type "status" to see what is still offline.\n', own('cadet'));
  const cap = v.mkdirp('/home/captain', own('captain')); cap.mode = 0o750;
  v.put('/home/captain/log-2387-03-13.txt', 'Captain\'s log. Survey of KOI-7016 complete. Setting course for home.\nIf anything goes wrong, trust VESTA, and trust the cadet.\n', { ...own('captain'), mode: 0o600 });
  const eng = v.mkdirp('/home/engineer', own('engineer')); eng.mode = 0o750;
  v.put('/home/engineer/todo.txt', '- recalibrate coolant loop\n- stop leaving tools in the airlock\n', own('engineer'));
  v.mkdirp('/home/medic', own('medic')).mode = 0o750;
  v.mkdirp('/opt/vesta', own('vesta')).mode = 0o755;
  v.put('/opt/vesta/README', 'VESTA: Vessel Environment and Systems Tactical Assistant.\nI run the ship. Today I need your hands.\n', own('vesta'));
  v.put('/root/.bashrc', '# root\n', { mode: 0o600 });

  // ── the ship ──
  const decks = { cryo: 'Cryo bay: six pods, one open.', corridors: 'Corridors and doors.', cargo: 'Cargo hold and crane.', medbay: 'Medical bay.', comms: 'Communications array.', engineering: 'Reactor and engineering.', lifesupport: 'Oxygen, heat, water.', nav: 'Navigation computer and star charts.', bridge: 'Command deck.', beacon: 'Distress beacon uplink.' };
  for (const [d, about] of Object.entries(decks)) v.put(`/ship/${d}/README`, `${about}\n`);
  v.mkdirp('/ship', {}).mtime = SHIP_EPOCH - 3 * DAY;
  return v;
}

export function buildWorld() {
  const vfs = buildHalcyon();
  const world = {
    hosts: {
      halcyon: {
        name: 'halcyon',
        vfs,
        procs: [
          { pid: 1, user: 'root', cpu: 0.0, mem: 0.1, cmd: '/sbin/init', protect: true },
          { pid: 204, user: 'root', cpu: 0.4, mem: 0.6, cmd: '/usr/sbin/cryod --pods 6' , protect: true },
          { pid: 311, user: 'root', cpu: 1.2, mem: 0.3, cmd: '/usr/sbin/powerd --bus main', protect: true },
          { pid: 900, user: 'vesta', cpu: 3.1, mem: 4.2, cmd: '/opt/vesta/bin/vesta --mode emergency', protect: true },
          { pid: 1337, user: 'cadet', cpu: 0.0, mem: 0.1, cmd: '-bash', tty: 'tty1' },
        ],
        services: {},
        crontabs: {},
        disks: [{ fs: '/dev/nvme0n1p2', size: 64 * 1024 ** 3, used: 21 * 1024 ** 3, mount: '/' }],
        mem: { total: 16384, used: 6100 },
      },
    },
    net: { halcyon: { ip: '10.7.0.12', up: true }, 'earth-relay': { ip: '10.0.0.1', up: false } },
    systems: Object.fromEntries(SYSTEMS.map((s) => [s, false])),
    submitted: [],
  };
  return world;
}

export const ago = (days) => SHIP_EPOCH - days * DAY;

// A small second machine: the distress beacon drifting 40 km off the bow.
export function buildBeacon() {
  const v = buildHalcyon();
  delete v.root.ch.ship;
  for (const u of ['captain', 'engineer', 'medic', 'cadet']) delete v.root.ch.home.ch[u];
  v.put('/etc/hostname', 'beacon\n');
  v.put('/etc/motd', 'HALCYON-B1 DISTRESS BEACON · solar trickle charge · uplink idle\n');
  v.mkdirp('/home/relay', { owner: 'relay', group: 'relay' });
  v.put('/home/relay/README', 'Beacon relay account. Reports go in /outbox. The broadcaster is /opt/beacon/broadcast.sh.\n', { owner: 'relay', group: 'relay' });
  v.mkdirp('/outbox', { owner: 'relay', group: 'relay' });
  v.put('/opt/beacon/broadcast.sh', '#!/bin/bash\n# Transmit everything in /outbox toward Earth relay\nfor f in /outbox/*; do echo "TX $f"; done\n', { mode: 0o755 });
  return v;
}

export const BEACON_KEY = 'b3BlbnNzaC1rZXktdjEAAAAABG5vbmUAAAAEbm9uZQ-halcyon-beacon-7f3a';
