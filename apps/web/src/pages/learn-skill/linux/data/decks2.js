// Decks 6–10: permissions, processes and services, power tools, the shell
// as a language, and remote machines.
import { buildBeacon, BEACON_KEY, ago } from './ship.js';

const C = { owner: 'cadet', group: 'cadet' };

function oxygen(world, broken = true) {
  const v = world.hosts.halcyon.vfs;
  v.put('/etc/oxygen/scrubber.conf.bak', '# CO2 scrubber\nmode=auto\nthreshold_ppm=5000\nbeds=2\n');
  if (!broken) v.put('/etc/oxygen/scrubber.conf', '# CO2 scrubber\nmode=auto\nthreshold_ppm=5000\nbeds=2\n');
  world.hosts.halcyon.services.oxygen = {
    desc: 'Oxygen generation and CO2 scrubbing', active: broken ? 'failed' : 'active', enabled: true, pid: broken ? 0 : 812,
    logs: broken ? [
      'Mar 14 03:58:04 halcyon systemd[1]: Started Oxygen generation and CO2 scrubbing.',
      'Mar 14 03:58:05 halcyon oxygen[812]: power bus fault, reloading config',
      'Mar 14 03:58:05 halcyon oxygen[812]: ERROR: cannot open /etc/oxygen/scrubber.conf: No such file or directory',
      'Mar 14 03:58:05 halcyon systemd[1]: oxygen.service: Main process exited, code=exited, status=1/FAILURE',
      "Mar 14 03:58:05 halcyon systemd[1]: oxygen.service: Failed with result 'exit-code'.",
    ] : ['Mar 14 06:20:00 halcyon systemd[1]: Started Oxygen generation and CO2 scrubbing.'],
    check: (sh) => (sh.world.hosts.halcyon.vfs.get('/etc/oxygen/scrubber.conf') ? null : 'ERROR: cannot open /etc/oxygen/scrubber.conf: No such file or directory'),
  };
}

export const DECKS_B = [
  {
    id: 'd6', n: 6, name: 'Engineering', system: 'Reactor', color: '#F97316',
    blurb: 'Locked panels and root-only switches. Master owners, permissions and sudo.',
    missions: [
      {
        id: '6-1', title: 'Permission Denied',
        brief: 'Engineering. The reactor specs are in /ship/engineering/specs.txt, but when you try to read it you will hit Permission denied. Every file has an owner, a group and permission bits. Find out who owns specs.txt and submit that user name.',
        learn: ['ls -l permissions', 'id'],
        lesson: {
          title: 'rwx for user, group and others',
          body: ['In `-rw-r----- 1 engineer engineer specs.txt` the 9 letters after the type are three sets of **r**ead **w**rite e**x**ecute: for the **owner**, the **group**, and **everyone else**.', 'Here the owner can read and write, the group can read, others get nothing. You are cadet, in groups cadet and crew (check with `id`), so you are "others".'],
          examples: [['ls -l specs.txt', 'who may do what'], ['id', 'your user and groups']],
        },
        start: '/ship/engineering',
        setup(world) {
          const v = world.hosts.halcyon.vfs;
          v.put('/ship/engineering/specs.txt', 'REACTOR SPECS (restricted)\n', { owner: 'engineer', group: 'engineer', mode: 0o640 });
          v.put('/ship/engineering/notice.txt', 'Engineering crew only beyond this point.\n');
        },
        answers: [['engineer']],
        objectives: [
          { label: 'Look at the permissions of specs.txt', test: (w) => w.ran('ls', (c) => w.flag(c, '-l')) },
          { label: 'Submit the owner of specs.txt', test: (w) => w.answered('engineer') },
        ],
        hints: ['cat specs.txt fails. ls -l shows why.', 'The third column of ls -l is the owner.', 'ls -l specs.txt, then submit engineer'],
        solution: ['cat specs.txt', 'ls -l specs.txt', 'submit engineer'],
      },
      {
        id: '6-2', title: 'Make It Run',
        brief: 'I wrote you a diagnostic script, ~/tools/scan.sh, but it came through the damaged bus without its execute permission, so the shell refuses to run it. Give it execute permission and run it.',
        learn: ['chmod +x'],
        lesson: {
          title: 'Execute permission',
          body: ['A file needs the **x** bit before you can run it as a program.', '`chmod +x FILE` adds execute for everyone; `chmod u+x FILE` only for its owner (u=user, g=group, o=others, a=all).'],
          examples: [['chmod +x scan.sh', 'make it runnable'], ['./scan.sh', 'run it']],
        },
        start: '/home/cadet/tools',
        setup(world) {
          world.hosts.halcyon.vfs.put('/home/cadet/tools/scan.sh', '#!/bin/bash\necho "Scanning reactor bus..."\necho "  coolant loop: degraded"\necho "  core temp: 412 K (cold)"\necho "Scan complete."\n', { ...C, mode: 0o644, dirOwner: 'cadet' });
        },
        objectives: [
          { label: 'Give scan.sh execute permission', test: (w) => ((w.node('/home/cadet/tools/scan.sh')?.mode || 0) & 0o100) !== 0 },
          { label: 'Run scan.sh', test: (w) => w.calls.some((c) => c.script === '/home/cadet/tools/scan.sh' && c.code === 0) },
        ],
        hints: ['./scan.sh says Permission denied: the x bit is missing.', 'chmod +x scan.sh adds it.', 'chmod +x scan.sh, then ./scan.sh'],
        solution: ['./scan.sh', 'chmod +x scan.sh', './scan.sh'],
      },
      {
        id: '6-3', title: 'Lock It Down',
        brief: 'The reactor\'s ignition key is in ~/keys/reactor.key, and right now anyone aboard could read it. Lock the file so only you can read and write it (600), and the keys directory so only you can enter it (700). Numbers are faster than letters here.',
        learn: ['chmod 600', 'octal modes'],
        lesson: {
          title: 'Octal permissions',
          body: ['Each set of rwx is a digit: **r=4, w=2, x=1**, added up. rw- = 6, r-x = 5, rwx = 7, --- = 0.', 'Three digits: owner, group, others. `chmod 600 f` is rw-------; `chmod 755 d` is rwxr-xr-x; `chmod 700 d` is rwx------.'],
          examples: [['chmod 600 reactor.key', 'only you read/write'], ['chmod 700 keys', 'only you can enter']],
        },
        start: '/home/cadet',
        setup(world) {
          const v = world.hosts.halcyon.vfs;
          v.mkdirp('/home/cadet/keys', C).mode = 0o755;
          v.put('/home/cadet/keys/reactor.key', 'IGNITION KEY 9f2c-77ab-reactor\n', { ...C, mode: 0o644 });
        },
        objectives: [
          { label: 'reactor.key is 600 (rw-------)', test: (w) => (w.node('/home/cadet/keys/reactor.key')?.mode & 0o777) === 0o600 },
          { label: 'keys directory is 700 (rwx------)', test: (w) => (w.node('/home/cadet/keys')?.mode & 0o777) === 0o700 },
        ],
        hints: ['6 = read + write. 0 = nothing.', 'chmod 600 for the file, 700 for the directory.', 'chmod 600 keys/reactor.key, then chmod 700 keys'],
        solution: ['chmod 600 keys/reactor.key', 'chmod 700 keys', 'ls -la keys'],
      },
      {
        id: '6-4', title: 'Root Access',
        brief: 'The reactor override code is in /root/override.txt. Only root, the administrator, can read anything under /root. As the only conscious crew member you have been granted sudo: put sudo in front of a command to run it as root. Read the code and submit it.',
        learn: ['sudo'],
        lesson: {
          title: 'sudo: borrowing root',
          body: ['**root** is the superuser and ignores permissions. Normal users borrow that power one command at a time with `sudo COMMAND`.', 'Power cuts both ways: `sudo rm` can wreck a system. Read twice before you press Enter.'],
          examples: [['sudo cat /root/override.txt', 'read a root-only file'], ['sudo ls /root', 'list a root-only directory']],
        },
        setup(world) {
          world.hosts.halcyon.vfs.put('/root/override.txt', 'Reactor manual override\ncode: RX-2287-OMEGA\n', { mode: 0o600 });
        },
        answers: [['RX-2287-OMEGA']],
        objectives: [
          { label: 'Read /root/override.txt with sudo', test: (w) => w.ran('cat', (c) => c.user === 'root' && w.touches(c, '/root/override.txt')) },
          { label: 'Submit the override code', test: (w) => w.answered('RX-2287-OMEGA') },
        ],
        hints: ['cat /root/override.txt fails: Permission denied.', 'Put sudo in front of the same command.', 'sudo cat /root/override.txt, then submit RX-2287-OMEGA'],
        solution: ['sudo cat /root/override.txt', 'submit RX-2287-OMEGA'],
      },
      {
        id: '6-5', title: 'Ignition', big: true,
        brief: 'Time to light the reactor. In /ship/engineering/reactor, coolant.conf must belong to the engineer user and the crew group, with mode 664, or the coolant pumps will not read it. ignite.sh needs to be executable. Both files are root\'s, so you will need sudo for all of it. Then run ignite.sh as root.',
        learn: ['chown', 'sudo chmod'],
        lesson: {
          title: 'Changing owners',
          body: ['`chown USER:GROUP FILE` hands a file to another user and group. Only root may do it, so: `sudo chown engineer:crew coolant.conf`.', 'Files owned by root also need sudo for chmod.'],
          examples: [['sudo chown engineer:crew coolant.conf', 'new owner and group'], ['sudo chmod 664 coolant.conf', 'rw-rw-r--'], ['sudo ./ignite.sh', 'run as root']],
        },
        start: '/ship/engineering/reactor',
        setup(world) {
          const v = world.hosts.halcyon.vfs;
          v.put('/ship/engineering/reactor/coolant.conf', 'loop=primary\nflow=0.82\n', { mode: 0o600 });
          v.put('/ship/engineering/reactor/ignite.sh', `#!/bin/bash
if [ "$(whoami)" != "root" ]; then echo "ignite: must run as root"; exit 1; fi
echo "Pre-ignition checks..."
echo "  coolant config ... ok"
echo "Containment field ... stable"
echo "IGNITION. REACTOR ONLINE. 1.21 GW and rising."
`, { mode: 0o644 });
        },
        objectives: [
          { label: 'coolant.conf owned by engineer:crew', test: (w) => { const n = w.node('/ship/engineering/reactor/coolant.conf'); return n?.owner === 'engineer' && n?.group === 'crew'; } },
          { label: 'coolant.conf mode 664', test: (w) => (w.node('/ship/engineering/reactor/coolant.conf')?.mode & 0o777) === 0o664 },
          { label: 'ignite.sh is executable', test: (w) => ((w.node('/ship/engineering/reactor/ignite.sh')?.mode || 0) & 0o100) !== 0 },
          {
            label: 'Run ignite.sh as root',
            test: (w) => {
              const n = w.node('/ship/engineering/reactor/coolant.conf');
              return n?.owner === 'engineer' && (n.mode & 0o777) === 0o664 && w.calls.some((c) => c.script === '/ship/engineering/reactor/ignite.sh' && c.user === 'root' && c.code === 0);
            },
          },
        ],
        hints: ['Three changes, each with sudo in front: chown, chmod, chmod.', 'sudo chown engineer:crew coolant.conf; sudo chmod 664 coolant.conf; sudo chmod +x ignite.sh', 'Then: sudo ./ignite.sh'],
        solution: ['sudo chown engineer:crew coolant.conf', 'sudo chmod 664 coolant.conf', 'sudo chmod +x ignite.sh', 'sudo ./ignite.sh'],
      },
    ],
  },
  {
    id: 'd7', n: 7, name: 'Life Support', system: 'Life support', color: '#4ADE80',
    blurb: 'Air is getting thin. Hunt down processes and bring failed services back.',
    missions: [
      {
        id: '7-1', title: 'What Is Eating the Air?',
        brief: 'The scrubbers are starved of power because something is burning nearly all the CPU. List every running process with its CPU use and find the hog. Submit its PID, the process ID number.',
        learn: ['ps aux', 'top'],
        lesson: {
          title: 'Processes',
          body: ['Every running program is a **process** with a number, its **PID**.', '`ps aux` lists them all: owner, PID, %CPU, %MEM, command. `top` shows the busiest first.', 'Pipe it: `ps aux | sort -k3 -nr | head` sorts by the CPU column.'],
          examples: [['ps aux', 'all processes'], ['top', 'busiest first']],
        },
        setup(world) {
          world.hosts.halcyon.procs.push(
            { pid: 2210, user: 'root', cpu: 0.8, mem: 1.1, cmd: '/usr/sbin/heaterd' },
            { pid: 3105, user: 'medic', cpu: 0.2, mem: 0.4, cmd: '/usr/bin/medmon --bay 1' },
            { pid: 4012, user: 'engineer', cpu: 96.7, mem: 12.3, cmd: '/home/engineer/.cache/orbit-miner --threads 8', ignoreTerm: true },
            { pid: 4100, user: 'root', cpu: 0.1, mem: 0.2, cmd: '/usr/sbin/sshd -D' },
          );
        },
        answers: [['4012']],
        objectives: [
          { label: 'List all processes', test: (w) => w.ran('ps', (c) => c.argv.slice(1).some((a) => /a|e|x/.test(a))) || w.ran('top') },
          { label: 'Submit the PID of the CPU hog', test: (w) => w.answered('4012') },
        ],
        hints: ['ps aux shows every process with %CPU.', 'Look for a %CPU near 100.', 'orbit-miner has PID 4012. submit 4012'],
        solution: ['ps aux', 'submit 4012'],
      },
      {
        id: '7-2', title: 'Stop the Miner',
        brief: 'Someone left a cryptocurrency miner running: orbit-miner, PID 4012. Kill it. Careful: it belongs to the engineer, not you, and it has been written to shrug off a polite stop. You may need root, and the signal that cannot be ignored.',
        learn: ['kill', 'kill -9'],
        lesson: {
          title: 'Signals',
          body: ['`kill PID` sends SIGTERM (15): a polite request to stop. Well-behaved programs exit.', '`kill -9 PID` sends SIGKILL, which cannot be caught or ignored. Use it when a polite kill does nothing.', 'You can only signal your own processes, unless you use sudo.'],
          examples: [['kill 4012', 'polite'], ['sudo kill -9 4012', 'forceful, as root'], ['ps aux | grep miner', 'check it is gone']],
        },
        setup(world) {
          world.hosts.halcyon.procs.push({ pid: 4012, user: 'engineer', cpu: 96.7, mem: 12.3, cmd: '/home/engineer/.cache/orbit-miner --threads 8', ignoreTerm: true });
        },
        objectives: [
          { label: 'orbit-miner (4012) is no longer running', test: (w) => !w.proc(4012) },
        ],
        hints: ['kill 4012 says Operation not permitted: it is not your process.', 'sudo kill 4012 runs but the miner ignores SIGTERM. Check with ps aux.', 'sudo kill -9 4012'],
        solution: ['kill 4012', 'sudo kill 4012', 'sudo kill -9 4012', 'ps aux'],
      },
      {
        id: '7-3', title: 'Read the Logs',
        brief: 'The oxygen service crashed during the impact. Ask systemd for its status, then read its full log with journalctl. The log names a file it could not open. Submit that file\'s full path.',
        learn: ['systemctl status', 'journalctl -u'],
        lesson: {
          title: 'Services and their logs',
          body: ['Long-running background programs are **services**, managed by systemd.', '`systemctl status NAME` says whether a service runs, and shows its last log lines.', '`journalctl -u NAME` prints that service\'s whole log. When something fails, the reason is almost always in the log.'],
          examples: [['systemctl status oxygen', 'is it running?'], ['journalctl -u oxygen', 'why not?'], ['systemctl list-units --failed', 'everything broken']],
        },
        setup(world) { oxygen(world, true); },
        answers: [['/etc/oxygen/scrubber.conf']],
        objectives: [
          { label: 'Check the status of oxygen', test: (w) => w.ran('systemctl', (c) => c.argv.includes('status'), { ok: false }) },
          { label: 'Read the oxygen service log', test: (w) => w.ran('journalctl', (c) => c.argv.join(' ').includes('oxygen')) },
          { label: 'Submit the missing file', test: (w) => w.answered('/etc/oxygen/scrubber.conf') },
        ],
        hints: ['systemctl status oxygen shows it failed.', 'journalctl -u oxygen shows an ERROR line.', 'submit /etc/oxygen/scrubber.conf'],
        solution: ['systemctl status oxygen', 'journalctl -u oxygen', 'submit /etc/oxygen/scrubber.conf'],
      },
      {
        id: '7-4', title: 'Breathe Again',
        brief: 'Good news: a backup exists, /etc/oxygen/scrubber.conf.bak. Restore it as /etc/oxygen/scrubber.conf (that directory is root\'s), then restart the oxygen service and confirm it is running.',
        learn: ['systemctl restart'],
        lesson: {
          title: 'Fix, restart, verify',
          body: ['The loop of every sysadmin: read the log, fix the cause, restart the service, check the status.', '`sudo systemctl restart NAME` stops and starts it. If the cause is still there it fails again, and the log says why.'],
          examples: [['sudo cp a.bak a', 'restore a backup'], ['sudo systemctl restart oxygen', 'try again'], ['systemctl status oxygen', 'verify']],
        },
        setup(world) { oxygen(world, true); },
        objectives: [
          { label: 'Restore /etc/oxygen/scrubber.conf', test: (w) => w.exists('/etc/oxygen/scrubber.conf') },
          { label: 'oxygen is active (running)', test: (w) => w.svc('oxygen')?.active === 'active' },
        ],
        hints: ['cp the .bak file to the real name, with sudo.', 'sudo cp /etc/oxygen/scrubber.conf.bak /etc/oxygen/scrubber.conf', 'Then sudo systemctl restart oxygen'],
        solution: ['sudo cp /etc/oxygen/scrubber.conf.bak /etc/oxygen/scrubber.conf', 'sudo systemctl restart oxygen', 'systemctl status oxygen'],
      },
      {
        id: '7-5', title: 'Life Support Online', big: true,
        brief: 'Two more services failed: heater and water. Find them with systemctl, read their logs, fix what each log complains about, and start them. Then enable both so they come back on their own after the next power cut.',
        learn: ['systemctl --failed', 'systemctl enable', 'sed -i (preview)'],
        lesson: {
          title: 'Triage',
          body: ['`systemctl list-units --failed` lists every failed service.', '`journalctl -u NAME` tells you why each one died.', '`sudo systemctl enable NAME` makes a service start automatically at boot. Start and enable are separate.'],
          examples: [['systemctl list-units --failed', 'what is broken'], ['sudo systemctl enable --now heater', 'enable and start (or do it in two steps)']],
        },
        setup(world) {
          const v = world.hosts.halcyon.vfs;
          oxygen(world, false);
          v.put('/var/lib/heater/heater.lock', 'pid=2210\n');
          v.put('/etc/water/water.conf', '# water reclamation\nmode=off\nfilters=4\n');
          const svcs = world.hosts.halcyon.services;
          svcs.heater = {
            desc: 'Cabin heating', active: 'failed', enabled: false,
            logs: ['Mar 14 03:58:06 halcyon heater[2210]: power lost, exiting uncleanly', 'Mar 14 06:13:10 halcyon heater[2299]: ERROR: lock file /var/lib/heater/heater.lock exists. Is another heater running? Remove the stale lock to continue.', "Mar 14 06:13:10 halcyon systemd[1]: heater.service: Failed with result 'exit-code'."],
            check: (sh) => (sh.vfs.get('/var/lib/heater/heater.lock') ? 'ERROR: lock file /var/lib/heater/heater.lock exists. Is another heater running? Remove the stale lock to continue.' : null),
          };
          svcs.water = {
            desc: 'Water reclamation', active: 'failed', enabled: false,
            logs: ['Mar 14 06:13:11 halcyon water[2301]: config /etc/water/water.conf: mode=off, refusing to run. Set mode=recycle.', "Mar 14 06:13:11 halcyon systemd[1]: water.service: Failed with result 'exit-code'."],
            check: (sh) => (/^mode=recycle$/m.test(sh.vfs.read('/etc/water/water.conf') || '') ? null : 'config /etc/water/water.conf: mode is not recycle, refusing to run. Set mode=recycle.'),
          };
        },
        objectives: [
          { label: 'List the failed services', test: (w) => w.ran('systemctl', (c) => c.argv.includes('--failed')) },
          { label: 'heater is running', test: (w) => w.svc('heater')?.active === 'active' },
          { label: 'water is running', test: (w) => w.svc('water')?.active === 'active' },
          { label: 'Both are enabled at boot', test: (w) => w.svc('heater')?.enabled && w.svc('water')?.enabled },
        ],
        hints: ['journalctl -u heater and journalctl -u water each name one problem.', 'heater: sudo rm the stale lock file. water: change mode=off to mode=recycle with sudo sed -i \'s/mode=off/mode=recycle/\' /etc/water/water.conf (or sudo nano).', 'sudo systemctl start heater water, then sudo systemctl enable heater water'],
        solution: ['systemctl list-units --failed', 'journalctl -u heater', 'sudo rm /var/lib/heater/heater.lock', 'journalctl -u water', "sudo sed -i 's/mode=off/mode=recycle/' /etc/water/water.conf", 'sudo systemctl start heater water', 'sudo systemctl enable heater water'],
      },
    ],
  },
  {
    id: 'd8', n: 8, name: 'Navigation', system: 'Navigation', color: '#38BDF8',
    blurb: 'Lost charts and corrupted routes. Find anything, change everything.',
    missions: [
      {
        id: '8-1', title: 'Lost Star Chart',
        brief: 'The chart for our sector, sector-7.chart, was moved somewhere during the crash. I have no idea where. Search the whole filesystem by name, then copy it into /ship/nav/charts/. Tip: send find\'s permission complaints to /dev/null with 2>/dev/null.',
        learn: ['find -name', '2>/dev/null'],
        lesson: {
          title: 'Finding files',
          body: ['`find WHERE -name PATTERN` walks every directory under WHERE and prints matching paths. Quote patterns with wildcards: `-name "*.chart"`.', 'Errors go to a separate stream, **stderr**. `2>/dev/null` throws them away, and /dev/null swallows anything.'],
          examples: [['find / -name "*.chart" 2>/dev/null', 'search everywhere, quietly'], ['find /ship -type d -name nav', 'only directories']],
        },
        setup(world) {
          const v = world.hosts.halcyon.vfs;
          v.mkdirp('/ship/nav/charts', { owner: 'cadet', group: 'crew' });
          v.put('/ship/nav/charts/sector-6.chart', 'SECTOR 6\n');
          v.put('/mnt/backup/old/tmp-2387/sector-7.chart', 'SECTOR 7 STAR CHART\nKOI-7016 · Kepler-442 · home vector 271.4\n');
          v.put('/var/cache/nav/sector-7.chart.part', 'incomplete download\n');
        },
        objectives: [
          { label: 'Search with find -name', test: (w) => w.ran('find', (c) => c.argv.includes('-name') || c.argv.includes('-iname'), { ok: false }) },
          { label: 'Copy sector-7.chart into /ship/nav/charts/', test: (w) => w.text('/ship/nav/charts/sector-7.chart') === w.text('/mnt/backup/old/tmp-2387/sector-7.chart') },
        ],
        hints: ['find / -name "sector-7.chart" 2>/dev/null', 'It is at /mnt/backup/old/tmp-2387/sector-7.chart', 'cp /mnt/backup/old/tmp-2387/sector-7.chart /ship/nav/charts/'],
        solution: ['find / -name "sector-7.chart" 2>/dev/null', 'cp /mnt/backup/old/tmp-2387/sector-7.chart /ship/nav/charts/'],
      },
      {
        id: '8-2', title: 'Purge the Dumps',
        brief: 'The nav computer crashed so many times its cache filled up with core dumps. Delete every file bigger than 1 MB under /ship/nav/cache, at any depth, and leave the small tile files alone. find can test sizes and delete what it finds, or hand its results to xargs.',
        learn: ['find -size', '-delete', 'xargs'],
        lesson: {
          title: 'Acting on what find finds',
          body: ['`-size +1M` matches files bigger than 1 MB (`-size -10k` smaller than 10 KB).', 'Run find without an action first to preview. Then add `-delete`, or pipe into `xargs rm`, which turns lines of input into arguments.'],
          examples: [['find cache -type f -size +1M', 'preview'], ['find cache -type f -size +1M -delete', 'delete them'], ['find cache -size +1M | xargs rm', 'same, with xargs']],
        },
        start: '/ship/nav',
        setup(world) {
          const v = world.hosts.halcyon.vfs;
          const own = { owner: 'cadet', group: 'crew' };
          v.mkdirp('/ship/nav/cache/old', own);
          v.put('/ship/nav/cache/core.4113', '', { ...own, size: 5_400_000, bin: false });
          v.put('/ship/nav/cache/core.4180', '', { ...own, size: 3_100_000 });
          v.put('/ship/nav/cache/old/core.3990', '', { ...own, size: 2_200_000 });
          v.put('/ship/nav/cache/tile-a.dat', 'tile\n', { ...own, size: 200_000 });
          v.put('/ship/nav/cache/old/tile-b.dat', 'tile\n', { ...own, size: 12_000 });
          v.chownTree('/ship/nav/cache', 'cadet', 'crew');
        },
        objectives: [
          { label: 'No file over 1 MB is left in the cache', test: (w) => !['core.4113', 'core.4180', 'old/core.3990'].some((f) => w.exists(`/ship/nav/cache/${f}`)) },
          { label: 'The small tile files are untouched', test: (w) => w.exists('/ship/nav/cache/tile-a.dat') && w.exists('/ship/nav/cache/old/tile-b.dat') && !w.exists('/ship/nav/cache/core.4113') && !w.exists('/ship/nav/cache/old/core.3990') },
        ],
        hints: ['find cache -type f -size +1M lists the big ones, including one in old/.', 'Add -delete to the end of the same command.', 'find cache -type f -size +1M -delete'],
        solution: ['find cache -type f -size +1M', 'find cache -type f -size +1M -delete', 'ls -lR cache'],
      },
      {
        id: '8-3', title: 'Needle in the Logs',
        brief: 'Somewhere in the hundreds of files under /ship/nav/logs, the nav computer recorded our HOME VECTOR before it crashed. Search every file in that tree at once for that phrase and submit the vector value after the colon.',
        learn: ['grep -r'],
        lesson: {
          title: 'Searching a whole tree',
          body: ['`grep -r PATTERN DIR` searches every file under DIR and prints `file:line` for each match.', 'Add `-l` to list only the file names, `-n` for line numbers.'],
          examples: [['grep -r "HOME VECTOR" /ship/nav/logs', 'search everything'], ['grep -rl error /var/log', 'which files mention error']],
        },
        setup(world) {
          const v = world.hosts.halcyon.vfs;
          for (let d = 1; d <= 6; d += 1) {
            for (let f = 1; f <= 8; f += 1) {
              const lines = [];
              for (let k = 0; k < 12; k += 1) lines.push(`t+${d * 1000 + f * 10 + k}s attitude ok drift ${(0.01 * k).toFixed(2)}`);
              if (d === 4 && f === 6) lines.splice(7, 0, 'HOME VECTOR: 271.4/+12.9 (locked before fault)');
              v.put(`/ship/nav/logs/day-${d}/run-${f}.log`, `${lines.join('\n')}\n`);
            }
          }
        },
        answers: [['271.4/+12.9']],
        objectives: [
          { label: 'Search the log tree recursively', test: (w) => w.ran('grep', (c) => w.flag(c, '-r') || w.flag(c, '-R')) },
          { label: 'Submit the home vector', test: (w) => w.answered('271.4/+12.9') },
        ],
        hints: ['grep has an option to search directories.', 'grep -r "HOME VECTOR" /ship/nav/logs', 'submit 271.4/+12.9'],
        solution: ['grep -r "HOME VECTOR" /ship/nav/logs', 'submit 271.4/+12.9'],
      },
      {
        id: '8-4', title: 'Fix the Route',
        brief: 'The route file /ship/nav/route.cfg says Kepler-22b in several places. That is a typo: it must be Kepler-442b everywhere. Fix every occurrence in one command with sed, editing the file in place. Do not open an editor.',
        learn: ['sed s///g', 'sed -i'],
        lesson: {
          title: 'Find and replace with sed',
          body: ['`sed \'s/OLD/NEW/\' FILE` prints FILE with the first OLD on each line replaced. Add `g` to replace every one: `s/OLD/NEW/g`.', 'By default sed prints the result and leaves the file alone. `-i` edits the file in place. Preview first, then add -i.'],
          examples: [["sed 's/22b/442b/g' route.cfg", 'preview'], ["sed -i 's/Kepler-22b/Kepler-442b/g' route.cfg", 'apply']],
        },
        start: '/ship/nav',
        setup(world) {
          world.hosts.halcyon.vfs.put('/ship/nav/route.cfg', '# Halcyon return route\nwaypoint1=KOI-7016\nwaypoint2=Kepler-22b  # slingshot\nwaypoint3=Kepler-442b\nfuel_stop=Kepler-22b, Kepler-22b orbit\nfinal=Sol\n', { owner: 'cadet', group: 'crew' });
        },
        objectives: [
          { label: 'No Kepler-22b left in route.cfg', test: (w) => !(w.text('/ship/nav/route.cfg') || 'Kepler-22b').includes('Kepler-22b') },
          { label: 'Every waypoint now says Kepler-442b (4 in total)', test: (w) => ((w.text('/ship/nav/route.cfg') || '').match(/Kepler-442b/g) || []).length === 4 },
        ],
        hints: ["sed 's/Kepler-22b/Kepler-442b/' replaces only the first per line.", 'Add g at the end, and -i to write the file.', "sed -i 's/Kepler-22b/Kepler-442b/g' route.cfg"],
        solution: ["sed 's/Kepler-22b/Kepler-442b/g' route.cfg", "sed -i 's/Kepler-22b/Kepler-442b/g' route.cfg"],
      },
      {
        id: '8-5', title: 'Plot a Course', big: true,
        brief: 'Last nav task. /ship/nav/beacons.csv lists refuelling beacons: name,distance_ly,fuel_t,status. Find the nearest beacon whose status is active, and the total fuel (fuel_t) of all active beacons. awk splits lines into fields and can filter and add. Submit both answers.',
        learn: ['awk'],
        lesson: {
          title: 'awk, the column calculator',
          body: ["`awk -F, '{print $1}'` prints field 1 of comma-separated lines. $2 is field 2, NR is the line number.", "Put a condition before the braces: `awk -F, '$4 == \"active\"'` keeps matching lines.", "Sum a column: `awk -F, '{s += $3} END {print s}'`. END runs after the last line."],
          examples: [["awk -F, '$4==\"active\" {print $1, $2}' beacons.csv", 'active beacons'], ["awk -F, 'NR>1 {s+=$3} END {print s}' beacons.csv", 'a total, skipping the header']],
        },
        start: '/ship/nav',
        setup(world) {
          const rows = ['name,distance_ly,fuel_t,status', 'Ardent,4.2,120,offline', 'Bastion,6.8,95,active', 'Corvid,3.1,140,offline', 'Daybreak,5.5,60,active', 'Ember,9.9,210,active', 'Fathom,2.4,80,damaged', 'Gloam,7.7,45,active'];
          world.hosts.halcyon.vfs.put('/ship/nav/beacons.csv', `${rows.join('\n')}\n`);
        },
        answers: [['Daybreak'], ['410']],
        objectives: [
          { label: 'Use awk on beacons.csv', test: (w) => w.ran('awk') },
          { label: 'Submit the nearest active beacon', test: (w) => w.answered('Daybreak') },
          { label: 'Submit the total fuel of active beacons', test: (w) => w.answered('410') },
        ],
        hints: ["awk -F, '$4==\"active\"' beacons.csv shows only active ones.", "Sort those by distance: ... | sort -t, -k2 -n | head -1. For fuel: awk -F, '$4==\"active\" {s+=$3} END {print s}' beacons.csv", 'submit Daybreak, then submit 410'],
        solution: ["awk -F, '$4==\"active\"' beacons.csv | sort -t, -k2 -n | head -n 1", "awk -F, '$4==\"active\" {s+=$3} END {print s}' beacons.csv", 'submit Daybreak', 'submit 410'],
      },
    ],
  },
  {
    id: 'd9', n: 9, name: 'Bridge', system: 'Bridge', color: '#FACC15',
    blurb: 'The command deck. Variables, PATH, aliases, and your first scripts.',
    missions: [
      {
        id: '9-1', title: 'Ship Mode',
        brief: 'The bridge consoles read an environment variable called SHIP_MODE to decide how to behave. Set it to rescue and export it so the programs you start can see it. Then print it to confirm.',
        learn: ['variables', 'export', 'echo $VAR'],
        lesson: {
          title: 'Variables',
          body: ['`NAME=value` sets a shell variable (no spaces around =). `$NAME` reads it.', '`export NAME` (or `export NAME=value`) puts it in the **environment**, so programs and scripts you run inherit it.', '`env` lists the environment. `$HOME`, `$USER` and `$PATH` are variables too.'],
          examples: [['export SHIP_MODE=rescue', 'set and export'], ['echo $SHIP_MODE', 'read it'], ['env | grep SHIP', 'find it in the environment']],
        },
        objectives: [
          { label: 'SHIP_MODE is rescue and exported', test: (w) => w.sh.vars.SHIP_MODE === 'rescue' && w.sh.exported.has('SHIP_MODE') },
          { label: 'Print it with echo', test: (w) => w.ran('echo') && w.out.includes('rescue') },
        ],
        hints: ['export NAME=value, no spaces around the =.', 'export SHIP_MODE=rescue', 'Then echo $SHIP_MODE'],
        solution: ['export SHIP_MODE=rescue', 'echo $SHIP_MODE'],
      },
      {
        id: '9-2', title: 'Command Not Found',
        brief: 'The impact scrambled your PATH, the list of directories the shell searches for programs. Now even ls says command not found. Look at PATH, then fix it so it includes /usr/local/bin, /usr/bin and /bin again. Prove it by running ls.',
        learn: ['PATH', 'which'],
        lesson: {
          title: 'How the shell finds programs',
          body: ['When you type `ls`, the shell looks through each directory in `$PATH` (separated by colons) for a file called ls.', 'Programs still work by full path: `/bin/ls`. `which ls` shows which file would run.', 'Fix it: `export PATH=/usr/local/bin:/usr/bin:/bin`. To add a directory: `export PATH="$PATH:/new/dir"`.'],
          examples: [['echo $PATH', 'see it'], ['/bin/ls', 'run by full path'], ['which ls', 'where ls lives']],
        },
        setup(world, sh) { sh.vars.PATH = '/opt/vesta/bin'; },
        objectives: [
          { label: 'PATH includes /usr/bin and /bin', test: (w) => { const p = (w.sh.vars.PATH || '').split(':'); return p.includes('/bin') && p.includes('/usr/bin'); } },
          { label: 'ls works again', test: (w) => w.ran('ls', (c) => !!c.path) },
        ],
        hints: ['echo $PATH shows only /opt/vesta/bin.', 'export PATH=/usr/local/bin:/usr/bin:/bin', 'Then run ls'],
        solution: ['echo $PATH', 'export PATH=/usr/local/bin:/usr/bin:/bin', 'ls'],
      },
      {
        id: '9-3', title: 'Shortcuts',
        brief: 'You will be going back and forth to the bridge a lot. Create an alias called bridge that runs cd /ship/bridge, then use it.',
        learn: ['alias'],
        lesson: {
          title: 'Aliases',
          body: ["`alias NAME='COMMAND'` makes NAME a shortcut. Quote the command when it has spaces.", '`alias` alone lists them. Put aliases in `~/.bashrc` to keep them for every new shell.'],
          examples: [["alias ll='ls -la'", 'a classic'], ["alias bridge='cd /ship/bridge'", 'jump to the bridge']],
        },
        setup(world) { world.hosts.halcyon.vfs.put('/ship/bridge/captains-chair.txt', 'Do not sit here, cadet. (Fine. Sit here.)\n'); },
        objectives: [
          { label: 'Create the alias bridge', test: (w) => /^cd\s+\/ship\/bridge\/?$/.test((w.sh.aliases.bridge || '').trim()) },
          { label: 'Use it to reach /ship/bridge', test: (w) => w.cwd === '/ship/bridge' && !!w.sh.aliases.bridge },
        ],
        hints: ["alias name='command' with quotes because of the space.", "alias bridge='cd /ship/bridge'", 'Then type bridge'],
        solution: ["alias bridge='cd /ship/bridge'", 'bridge', 'pwd'],
      },
      {
        id: '9-4', title: 'Your First Script',
        brief: 'A script is just commands saved in a file. Write ~/golive.sh, starting with the #!/bin/bash line, that prints ALL DECKS GO. Use nano (Ctrl+O saves, Ctrl+X exits) or a here-document. Make it executable and run it.',
        learn: ['nano', 'shebang #!', 'heredoc <<EOF'],
        lesson: {
          title: 'Writing a script',
          body: ['The first line `#!/bin/bash` (the **shebang**) says which program runs the file.', '`nano golive.sh` opens an editor. Or write it straight from the shell with a here-document:', '`cat > golive.sh <<\'EOF\'` then your lines, then a line with just `EOF`.', 'Then `chmod +x golive.sh` and `./golive.sh`.'],
          examples: [['nano golive.sh', 'edit in the terminal'], ['chmod +x golive.sh && ./golive.sh', 'make runnable and run']],
        },
        objectives: [
          { label: 'Create ~/golive.sh with a #!/bin/bash line', test: (w) => /^#!\s*\/bin\/(ba)?sh/.test(w.text('/home/cadet/golive.sh') || '') },
          { label: 'Make it executable', test: (w) => ((w.node('/home/cadet/golive.sh')?.mode || 0) & 0o100) !== 0 },
          { label: 'Run it and see ALL DECKS GO', test: (w) => w.calls.some((c) => c.script === '/home/cadet/golive.sh' && c.code === 0) && w.out.includes('ALL DECKS GO') },
        ],
        hints: ['Two lines: #!/bin/bash and echo "ALL DECKS GO".', "cat > golive.sh <<'EOF' then the two lines then EOF (or use nano golive.sh).", 'chmod +x golive.sh, then ./golive.sh'],
        solution: ["cat > golive.sh <<'EOF'\n#!/bin/bash\necho \"ALL DECKS GO\"\nEOF", 'chmod +x golive.sh', './golive.sh'],
      },
      {
        id: '9-5', title: 'Bridge Online', big: true,
        brief: 'Six bridge consoles each have a .cfg file in /ship/bridge/consoles saying state=offline. Switch every one to state=online, and for each console append a line "NAME online" to ~/bridge.log, where NAME is the file name without .cfg. A for loop does it all in one go.',
        learn: ['for loops', '$(command)', 'basename'],
        lesson: {
          title: 'Loops',
          body: ['`for f in *.cfg; do ...; done` runs the commands once per file, with `$f` set to each name.', '`$(command)` inserts a command\'s output: `$(basename $f .cfg)` turns `nav.cfg` into `nav`.', 'Write it on one line with semicolons, or press Enter after `do` and the shell waits for `done`.'],
          examples: [['for f in *.cfg; do echo $f; done', 'one line per file'], ['for f in *.cfg; do echo "$(basename $f .cfg) online" >> ~/bridge.log; done', 'build a log']],
        },
        start: '/ship/bridge/consoles',
        setup(world) {
          const v = world.hosts.halcyon.vfs;
          v.mkdirp('/ship/bridge/consoles', { owner: 'cadet', group: 'crew' });
          for (const n of ['helm', 'nav', 'comms', 'tactical', 'science', 'engineering']) v.put(`/ship/bridge/consoles/${n}.cfg`, `console=${n}\nstate=offline\nbrightness=70\n`, { owner: 'cadet', group: 'crew' });
        },
        objectives: [
          { label: 'Every console says state=online', test: (w) => ['helm', 'nav', 'comms', 'tactical', 'science', 'engineering'].every((n) => /^state=online$/m.test(w.text(`/ship/bridge/consoles/${n}.cfg`) || '')) },
          { label: '~/bridge.log has a line for each console', test: (w) => { const t = w.text('/home/cadet/bridge.log') || ''; return ['helm', 'nav', 'comms', 'tactical', 'science', 'engineering'].every((n) => t.split('\n').includes(`${n} online`)); } },
          { label: 'Use a for loop', test: (w) => /\bfor\b/.test(w.sh.history[w.sh.history.length - 1] || '') && w.res.code === 0 },
        ],
        hints: ["for f in *.cfg; do ...; done visits each file. Inside: sed -i 's/state=offline/state=online/' $f", 'Also inside: echo "$(basename $f .cfg) online" >> ~/bridge.log', "for f in *.cfg; do sed -i 's/state=offline/state=online/' $f; echo \"$(basename $f .cfg) online\" >> ~/bridge.log; done"],
        solution: ["for f in *.cfg; do sed -i 's/state=offline/state=online/' $f; echo \"$(basename $f .cfg) online\" >> ~/bridge.log; done", 'cat ~/bridge.log'],
      },
    ],
  },
  {
    id: 'd10', n: 10, name: 'Distress Beacon', system: 'Beacon', color: '#F43F5E',
    blurb: 'One shot at rescue. Archives, links, SSH to a remote machine, and a scheduled signal home.',
    missions: [
      {
        id: '10-1', title: 'The Black Box',
        brief: 'Rescue teams need the ship\'s logs. Pack everything in /var/log/ship into a single compressed archive at ~/blackbox.tar.gz. tar does the packing; z compresses it.',
        learn: ['tar -czf', 'tar -tf'],
        lesson: {
          title: 'Archives',
          body: ['`tar -czf OUT.tar.gz FILES...` creates (c) a gzip-compressed (z) archive file (f).', '`tar -tf OUT.tar.gz` lists what is inside; `tar -xzf OUT.tar.gz` extracts it.', 'Remember the letters: **c**reate, e**x**tract, lis**t**, **z** for gzip, **f** for file, **v** for verbose.'],
          examples: [['tar -czf blackbox.tar.gz /var/log/ship', 'pack'], ['tar -tzf blackbox.tar.gz', 'check what went in']],
        },
        setup(world) {
          const v = world.hosts.halcyon.vfs;
          for (const f of ['impact.log', 'power.log', 'cryo.log', 'nav.log']) v.put(`/var/log/ship/${f}`, `${f}: recorded ${f.length * 13} events\n`);
        },
        objectives: [
          { label: 'Create ~/blackbox.tar.gz with tar', test: (w) => { const n = w.node('/home/cadet/blackbox.tar.gz'); return n?.arch?.kind === 'tar' && n.arch.gz; } },
          { label: 'It contains the ship logs', test: (w) => (w.node('/home/cadet/blackbox.tar.gz')?.arch?.entries || []).some((e) => /var\/log\/ship\/impact\.log$/.test(e.path)) },
        ],
        hints: ['tar -czf NAME.tar.gz WHAT', 'tar -czf ~/blackbox.tar.gz /var/log/ship', 'Check with tar -tzf ~/blackbox.tar.gz'],
        solution: ['tar -czf ~/blackbox.tar.gz /var/log/ship', 'tar -tzf ~/blackbox.tar.gz'],
      },
      {
        id: '10-2', title: 'A Shortcut to the Outbox',
        brief: 'Everything to be transmitted goes into /ship/beacon/outbox, which is a mouthful. Make a symbolic link called outbox in your home that points to it, so ~/outbox leads straight there.',
        learn: ['ln -s'],
        lesson: {
          title: 'Symbolic links',
          body: ['`ln -s TARGET LINKNAME` creates a link: a tiny file that points at TARGET. Opening the link opens the target.', 'Order matters: the real thing first, then the name of the shortcut. `ls -l` shows links as `name -> target`.'],
          examples: [['ln -s /ship/beacon/outbox ~/outbox', 'create'], ['ls -l ~/outbox', 'see where it points']],
        },
        setup(world) { world.hosts.halcyon.vfs.put('/ship/beacon/outbox/.keep', '', { owner: 'cadet', group: 'crew' }); world.hosts.halcyon.vfs.get('/ship/beacon/outbox').owner = 'cadet'; },
        objectives: [
          { label: '~/outbox is a symbolic link', test: (w) => w.nodeNoFollow('/home/cadet/outbox')?.t === 'l' },
          { label: 'It leads to /ship/beacon/outbox', test: (w) => w.nodeNoFollow('/home/cadet/outbox')?.t === 'l' && w.node('/home/cadet/outbox') === w.node('/ship/beacon/outbox') },
        ],
        hints: ['ln -s TARGET LINK: target first.', 'ln -s /ship/beacon/outbox ~/outbox', 'ls -l ~ to see the arrow.'],
        solution: ['ln -s /ship/beacon/outbox ~/outbox', 'ls -l ~'],
      },
      {
        id: '10-3', title: 'The Key',
        brief: 'The beacon is a separate little computer drifting off our bow, host name beacon. Log in to it as relay with SSH, using the key ~/.ssh/beacon_key. ssh will refuse the key at first. Read its complaint, fix what it asks, and log in.',
        learn: ['ssh', 'ssh -i', 'key permissions'],
        lesson: {
          title: 'Logging in to another machine',
          body: ['`ssh USER@HOST` opens a shell on another computer. Your prompt changes to show the remote host. `exit` comes back.', '`-i KEYFILE` picks a private key. ssh refuses private keys that other users could read: they must be `chmod 600`.'],
          examples: [['ssh -i ~/.ssh/beacon_key relay@beacon', 'log in with a key'], ['chmod 600 ~/.ssh/beacon_key', 'protect the key']],
        },
        setup(world) { setupBeacon(world, { keyMode: 0o644 }); },
        objectives: [
          { label: 'Protect the key (chmod 600)', test: (w) => (w.node('/home/cadet/.ssh/beacon_key')?.mode & 0o777) === 0o600 },
          { label: 'Log in to beacon as relay', test: (w) => w.host === 'beacon' && w.user === 'relay' },
        ],
        hints: ['ssh -i ~/.ssh/beacon_key relay@beacon. Read the warning.', 'The key is mode 0644: too open. chmod 600 it.', 'chmod 600 ~/.ssh/beacon_key, then ssh -i ~/.ssh/beacon_key relay@beacon'],
        solution: ['ssh -i ~/.ssh/beacon_key relay@beacon', 'chmod 600 ~/.ssh/beacon_key', 'ssh -i ~/.ssh/beacon_key relay@beacon', 'hostname'],
      },
      {
        id: '10-4', title: 'Upload',
        brief: 'Now send the black box across. scp copies files between machines over SSH, with the same key. Copy ~/blackbox.tar.gz into /outbox on the beacon, logged in as relay. Run scp from the Halcyon, not from inside the beacon.',
        learn: ['scp'],
        lesson: {
          title: 'Copying across machines',
          body: ['`scp SOURCE DEST` works like cp, but one side is `USER@HOST:PATH`.', '`scp -i KEY file relay@beacon:/outbox/` uploads; swap the two to download.'],
          examples: [['scp -i ~/.ssh/beacon_key ~/blackbox.tar.gz relay@beacon:/outbox/', 'upload'], ['ssh -i ~/.ssh/beacon_key relay@beacon ls /outbox', 'check, without staying logged in']],
        },
        setup(world) {
          setupBeacon(world, { keyMode: 0o600 });
          const n = world.hosts.halcyon.vfs.put('/home/cadet/blackbox.tar.gz', '', { ...C });
          n.arch = { kind: 'tar', gz: true, entries: [{ path: 'var/log/ship', t: 'd' }, { path: 'var/log/ship/impact.log', t: 'f', c: 'impact\n', mode: 0o644 }] };
          n.size = 4096;
        },
        objectives: [
          { label: 'blackbox.tar.gz is in /outbox on the beacon', test: (w) => !!w.node('/outbox/blackbox.tar.gz', 'beacon') },
          { label: 'Sent with scp', test: (w) => w.ran('scp') },
        ],
        hints: ['scp -i KEY LOCALFILE USER@HOST:REMOTEDIR', 'The remote side is relay@beacon:/outbox/', 'scp -i ~/.ssh/beacon_key ~/blackbox.tar.gz relay@beacon:/outbox/'],
        solution: ['scp -i ~/.ssh/beacon_key ~/blackbox.tar.gz relay@beacon:/outbox/'],
      },
      {
        id: '10-5', title: 'Signal Home', big: true,
        brief: 'Final step. Log in to the beacon. Write /outbox/report.txt containing the word Halcyon and today\'s date, inserted with $(date +%F) so it is always current. Then schedule /opt/beacon/broadcast.sh to run every 5 minutes with cron, so the beacon keeps calling until someone answers. Then we wait for rescue together.',
        learn: ['$(command)', 'crontab', 'cron syntax'],
        lesson: {
          title: 'Scheduling with cron',
          body: ['A crontab line is five time fields then a command: `MIN HOUR DAY MONTH WEEKDAY COMMAND`. `*` means every; `*/5` in the minute field means every 5 minutes.', 'Write the line into a file, then install it: `crontab FILE`. `crontab -l` shows what is scheduled.', '`$(date +%F)` inside double quotes inserts the date into text.'],
          examples: [['echo "Halcyon alive $(date +%F)" > /outbox/report.txt', 'a dated report'], ["echo '*/5 * * * * /opt/beacon/broadcast.sh' > jobs", 'one schedule line'], ['crontab jobs && crontab -l', 'install and check']],
        },
        setup(world) { setupBeacon(world, { keyMode: 0o600 }); },
        objectives: [
          { label: 'Log in to the beacon', test: (w) => w.host === 'beacon' },
          { label: '/outbox/report.txt mentions Halcyon and today\'s date', test: (w) => { const t = w.text('/outbox/report.txt', 'beacon') || ''; return t.includes('Halcyon') && t.includes('2387-03-14'); } },
          { label: 'relay\'s crontab runs broadcast.sh every 5 minutes', test: (w) => /^\s*\*\/5\s+\*\s+\*\s+\*\s+\*\s+\/opt\/beacon\/broadcast\.sh\s*$/m.test(w.world.hosts.beacon.crontabs?.relay || '') },
        ],
        hints: ['ssh -i ~/.ssh/beacon_key relay@beacon first.', 'echo "Halcyon survivors: 6. $(date +%F)" > /outbox/report.txt', "echo '*/5 * * * * /opt/beacon/broadcast.sh' > jobs.txt; crontab jobs.txt"],
        solution: ['ssh -i ~/.ssh/beacon_key relay@beacon', 'echo "Halcyon survivors: 6. Report $(date +%F)" > /outbox/report.txt', "echo '*/5 * * * * /opt/beacon/broadcast.sh' > jobs.txt", 'crontab jobs.txt', 'crontab -l'],
      },
    ],
  },
];

function setupBeacon(world, { keyMode }) {
  const v = world.hosts.halcyon.vfs;
  v.mkdirp('/home/cadet/.ssh', C).mode = 0o700;
  v.put('/home/cadet/.ssh/beacon_key', `-----BEGIN OPENSSH PRIVATE KEY-----\n${BEACON_KEY}\n-----END OPENSSH PRIVATE KEY-----\n`, { ...C, mode: keyMode });
  v.put('/home/cadet/.ssh/known_hosts', 'beacon ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIBeacon\n', C);
  world.hosts.beacon = { name: 'beacon', vfs: buildBeacon(), procs: [{ pid: 1, user: 'root', cpu: 0, mem: 0.1, cmd: '/sbin/init', protect: true }], services: {}, crontabs: {}, accounts: { relay: { key: BEACON_KEY } }, motd: 'HALCYON-B1 DISTRESS BEACON · solar trickle charge · uplink idle\nLast login: never' };
  world.net.beacon = { ip: '10.7.0.99', up: true, ms: 0.9 };
}

export { ago };
