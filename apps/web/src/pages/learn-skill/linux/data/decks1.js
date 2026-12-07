// Decks 1–5: navigating, files, reading, pipes.
import { ago } from './ship.js';

const C = { owner: 'cadet', group: 'cadet' };
const pad = (n) => String(n).padStart(2, '0');
const isCadetHome = (c) => c.cwd === '/home/cadet';

export const DECKS_A = [
  {
    id: 'd1', n: 1, name: 'Cryo Bay', system: 'Lights', color: '#5EEAD4',
    blurb: 'You wake in pod 07 to darkness and a blinking cursor. Learn to see where you are.',
    missions: [
      {
        id: '1-1', title: 'First Breath',
        brief: 'Cadet? Your pulse is steady. Good. I am VESTA, the Halcyon\'s ship intelligence. A micrometeoroid hit us four hours ago and most of my systems are dark. I can still talk to you through this terminal. Before anything else: find out where you are, and who the ship thinks you are.',
        learn: ['pwd', 'whoami', 'help'],
        lesson: {
          title: 'The prompt and your first commands',
          body: [
            'The line ending in `$` is the **prompt**: it shows your user, the machine, and the directory you are in (`~` means your home).',
            'Type a command and press **Enter**. `pwd` (print working directory) prints the full path of where you are. `whoami` prints your user name.',
          ],
          examples: [['pwd', 'where am I?'], ['whoami', 'who am I?']],
        },
        objectives: [
          { label: 'Print your working directory', test: (w) => w.ran('pwd') },
          { label: 'Ask the system who you are', test: (w) => w.ran('whoami') },
        ],
        hints: ['Two commands, one at a time. The first one is three letters.', 'pwd stands for "print working directory".', 'Type pwd and press Enter, then type whoami and press Enter.'],
        solution: ['pwd', 'whoami'],
      },
      {
        id: '1-2', title: 'Eyes Open',
        brief: 'You are cadet, in /home/cadet: your home directory. I left you a note there before the power failed. Look at what is in this directory, then read the note.',
        learn: ['ls', 'cat', 'clear'],
        lesson: {
          title: 'Listing and reading files',
          body: ['`ls` lists the files in the current directory.', '`cat FILE` prints a file to the screen. File names are case sensitive: `Notes.txt` and `notes.txt` are different files.', 'Screen getting full? `clear` (or Ctrl+L) wipes it.'],
          examples: [['ls', 'what is here'], ['cat welcome.txt', 'read a file']],
        },
        objectives: [
          { label: 'List the files in your home directory', test: (w) => w.ran('ls', (c) => (isCadetHome(c) && c.argv.slice(1).every((a) => a.startsWith('-'))) || w.touches(c, '/home/cadet')) },
          { label: 'Read welcome.txt', test: (w) => w.ran('cat', (c) => w.touches(c, '/home/cadet/welcome.txt')) },
        ],
        hints: ['First see what files exist with a two-letter command.', 'ls lists files. Then use cat followed by the file name.', 'ls, then: cat welcome.txt'],
        solution: ['ls', 'cat welcome.txt'],
      },
      {
        id: '1-3', title: 'The Pod Bay',
        brief: 'Five of your crewmates are still frozen. I copied each pod\'s status into a folder called cryo, inside your home. One pod reported a fault before my sensors went dark. Go into that folder and find which pod it is. Then tell me with submit, like: submit 01',
        learn: ['cd', 'submit'],
        lesson: {
          title: 'Moving between directories',
          body: ['Directories (folders) hold files and other directories. `ls` shows them in blue.', '`cd NAME` changes directory into NAME. Your prompt changes to show where you are.', 'When a mission asks for an answer, send it with `submit ANSWER`.'],
          examples: [['cd cryo', 'go into the cryo directory'], ['ls', 'look around in there'], ['cat pod-01.txt', 'read one pod\'s status']],
        },
        setup(world) {
          const v = world.hosts.halcyon.vfs;
          const crew = ['Capt. Imani Okafor', 'Chief Eng. Tomas Reyes', 'Dr. Lena Sato', 'Pilot Juno Achterberg', 'Botanist Ravi Menon', 'Cadet (you)'];
          for (let i = 1; i <= 6; i += 1) {
            const fault = i === 4;
            const st = i === 6 ? 'OPEN (thawed 06:11)' : fault ? 'FAULT: coolant pressure dropping' : 'STABLE';
            v.put(`/home/cadet/cryo/pod-${pad(i === 6 ? 7 : i)}.txt`, `POD ${pad(i === 6 ? 7 : i)}\noccupant: ${crew[i - 1]}\ntemp: ${fault ? '-171.4' : '-196.0'} C\nstatus: ${st}\n`, C);
          }
          v.get('/home/cadet/cryo').owner = 'cadet';
        },
        answers: [['04', '4', 'pod-04', 'pod 04', 'pod04', 'pod-04.txt']],
        objectives: [
          { label: 'Change into the cryo directory', test: (w) => w.cwd === '/home/cadet/cryo' || w.ran('cd', (c) => w.touches(c, '/home/cadet/cryo')) },
          { label: 'Submit the number of the faulty pod', test: (w) => w.answered('04', '4', 'pod-04', 'pod 04', 'pod04', 'pod-04.txt') },
        ],
        hints: ['cd cryo takes you into the folder. Then ls to see the pods.', 'Read each pod file with cat. You can read them all at once: cat pod-*.txt', 'Pod 04 says FAULT. Type: submit 04'],
        solution: ['cd cryo', 'ls', 'cat pod-*.txt', 'submit 04'],
      },
      {
        id: '1-4', title: 'Hidden in Plain Sight',
        brief: 'To bring the lights back I need my override phrase, and I hid it from intruders in your home directory. Plain ls will not show it: files whose names start with a dot are hidden. Find the hidden file and submit the phrase inside.',
        learn: ['ls -a'],
        lesson: {
          title: 'Hidden files and options',
          body: ['Most commands take **options** that start with a dash. `ls -a` shows all files, including hidden ones whose names begin with `.`.', 'You will also see `.` (this directory) and `..` (the one above it).', '`cd` with no name takes you home from anywhere.'],
          examples: [['ls -a', 'show hidden files too'], ['cat .bashrc', 'read a hidden file']],
        },
        setup(world) {
          world.hosts.halcyon.vfs.put('/home/cadet/.vesta-core', '# VESTA core override\n# Speak this phrase to restore lighting control.\nphrase: LUMEN-7\n', C);
        },
        answers: [['LUMEN-7']],
        objectives: [
          { label: 'List hidden files in your home', test: (w) => w.ran('ls', (c) => (w.flag(c, '-a') || w.flag(c, '-A'))) },
          { label: 'Submit VESTA\'s override phrase', test: (w) => w.answered('LUMEN-7') },
        ],
        hints: ['The file name starts with a dot. ls has an option that shows those.', 'Run ls -a in your home directory (cd takes you home).', 'cat .vesta-core shows the phrase. Then: submit LUMEN-7'],
        solution: ['ls -a', 'cat .vesta-core', 'submit LUMEN-7'],
      },
      {
        id: '1-5', title: 'Let There Be Light', big: true,
        brief: 'Phrase accepted. The lighting controller lives at /ship/cryo/lights. That path starts with /, so it works from anywhere: it is an absolute path. Go there, read the README, and run the restore program. Programs in the current directory are run with ./ in front of their name.',
        learn: ['absolute paths', './program'],
        lesson: {
          title: 'Absolute paths and running programs',
          body: ['An **absolute path** starts at the root `/` and works from anywhere: `/ship/cryo/lights`.', 'A **relative path** starts from where you are: `cryo` means "cryo inside this directory".', 'To run a program in the current directory, type `./name`. The `./` means "right here".'],
          examples: [['cd /ship/cryo/lights', 'jump straight there'], ['./restore.sh', 'run a program in this directory']],
        },
        setup(world) {
          const v = world.hosts.halcyon.vfs;
          v.put('/ship/cryo/lights/README', 'LIGHTING CONTROLLER\nRun ./restore.sh from this directory to bring the light bus back.\n');
          v.put('/ship/cryo/lights/restore.sh', '#!/bin/bash\necho "Restoring light bus..."\necho "  deck 1 ........ OK"\necho "  deck 2 ........ OK"\necho "  deck 3 ........ OK"\necho "LIGHTS ONLINE. Hello, cadet. You look cold."\n', { mode: 0o755 });
        },
        objectives: [
          { label: 'Go to /ship/cryo/lights with an absolute path', test: (w) => w.ran('cd', (c) => c.argv[1]?.startsWith('/') && w.touches(c, '/ship/cryo/lights')) },
          { label: 'Read the README', test: (w) => w.ran('cat', (c) => w.touches(c, '/ship/cryo/lights/README')) },
          { label: 'Run restore.sh', test: (w) => w.calls.some((c) => c.script === '/ship/cryo/lights/restore.sh' && c.code === 0) },
        ],
        hints: ['cd accepts a full path that starts with /.', 'cd /ship/cryo/lights, then cat README.', 'Run the program with ./restore.sh'],
        solution: ['cd /ship/cryo/lights', 'cat README', './restore.sh'],
      },
    ],
  },
  {
    id: 'd2', n: 2, name: 'Corridors', system: 'Doors', color: '#60A5FA',
    blurb: 'Bulkheads sealed, junctions dark. Learn to find your way through any directory tree.',
    missions: [
      {
        id: '2-1', title: 'Up and Back',
        brief: 'The lights are back, but the doors are sealed and you are standing in a dead-end junction. Every directory has a parent, written as two dots. Climb up to the main corridor at /ship/corridors, then go home, then use the shortcut that jumps back to where you just were.',
        learn: ['cd ..', 'cd ~', 'cd -'],
        lesson: {
          title: 'Parent, home and back',
          body: ['`..` is the parent directory. `cd ..` goes up one level; `cd ../..` goes up two.', '`~` is your home directory, and plain `cd` also goes home.', '`cd -` jumps back to the directory you were in before.'],
          examples: [['cd ..', 'up one level'], ['cd ../..', 'up two'], ['cd ~', 'home'], ['cd -', 'back again']],
        },
        start: '/ship/corridors/deck-2/junction-b',
        setup(world) {
          const v = world.hosts.halcyon.vfs;
          v.put('/ship/corridors/deck-2/junction-b/sign.txt', 'JUNCTION B · DECK 2\nMain corridor: two levels up.\n');
          v.mkdirp('/ship/corridors/deck-1/junction-a');
        },
        objectives: [
          { label: 'Climb up to /ship/corridors using ..', test: (w) => w.cwd === '/ship/corridors' && w.ran('cd', (c) => c.argv[1]?.includes('..')) },
          { label: 'Go to your home directory', test: (w) => w.cwd === '/home/cadet' },
          { label: 'Jump back with cd -', test: (w) => w.ran('cd', (c) => c.argv[1] === '-') },
        ],
        hints: ['You are two levels below /ship/corridors.', 'cd ../.. climbs two levels. Then cd ~ (or just cd) goes home.', 'cd ../..  then  cd ~  then  cd -'],
        solution: ['cd ../..', 'cd ~', 'cd -'],
      },
      {
        id: '2-2', title: 'The Long List',
        brief: 'Each door has a control file in /ship/corridors/doors. The captain locked one of them personally before going under, and I need to know which. Plain ls only shows names. Ask for the long listing, which shows who owns each file, and submit the name of the captain\'s door.',
        learn: ['ls -l'],
        lesson: {
          title: 'Reading ls -l',
          body: ['`ls -l` shows one file per line with details:', '`-rw-r--r-- 1 captain crew 512 Mar 14 06:12 door-C3`', 'From left: type and permissions, link count, **owner**, **group**, size in bytes, last change time, name. A `d` first means directory.', 'Options combine: `ls -la` is long format with hidden files.'],
          examples: [['ls -l', 'long listing'], ['ls -lh', 'human-readable sizes']],
        },
        start: '/ship/corridors',
        setup(world) {
          const v = world.hosts.halcyon.vfs;
          const doors = [['door-A1', 'vesta'], ['door-A2', 'vesta'], ['door-B1', 'engineer'], ['door-B4', 'vesta'], ['door-C3', 'captain'], ['door-D2', 'medic'], ['door-E5', 'vesta']];
          doors.forEach(([d, o], i) => v.put(`/ship/corridors/doors/${d}`, `state=SEALED\nzone=${d.slice(5, 6)}\n${'#'.repeat(i * 37)}\n`, { owner: o, group: 'crew', mtime: ago(i) }));
        },
        answers: [['door-C3', 'C3']],
        objectives: [
          { label: 'Show the long listing of the doors directory', test: (w) => w.ran('ls', (c) => w.flag(c, '-l') && (w.touches(c, '/ship/corridors/doors') || c.cwd === '/ship/corridors/doors')) },
          { label: 'Submit the door owned by the captain', test: (w) => w.answered('door-C3', 'C3') },
        ],
        hints: ['ls -l followed by a directory lists that directory in long format.', 'The third column is the owner. Look for "captain".', 'ls -l doors, then submit door-C3'],
        solution: ['ls -l doors', 'submit door-C3'],
      },
      {
        id: '2-3', title: 'Relative Bearings',
        brief: 'You are in junction A. The keypad code for the deck 2 bulkhead is on a panel file in junction B, next door. Read it without leaving where you are, using a relative path that climbs up with .. and back down. Then submit the code.',
        learn: ['relative paths'],
        lesson: {
          title: 'Relative paths with ..',
          body: ['A path can climb and descend in one go: `../junction-b/panel.txt` means "up one level, into junction-b, the file panel.txt".', 'Relative paths never start with `/`. They are shorter, and they still work if the whole tree moves.'],
          examples: [['ls ../junction-b', 'peek into a sibling directory'], ['cat ../junction-b/panel.txt', 'read a file there']],
        },
        start: '/ship/corridors/deck-2/junction-a',
        setup(world) {
          const v = world.hosts.halcyon.vfs;
          v.put('/ship/corridors/deck-2/junction-a/sign.txt', 'JUNCTION A · DECK 2\n');
          v.put('/ship/corridors/deck-2/junction-b/panel.txt', 'BULKHEAD 2 KEYPAD\ncode: 7-ALPHA-9\n');
        },
        answers: [['7-ALPHA-9']],
        objectives: [
          { label: 'Read panel.txt with a relative path (stay in junction A)', test: (w) => w.ran('cat', (c) => c.cwd === '/ship/corridors/deck-2/junction-a' && c.argv.slice(1).some((a) => a.startsWith('..')) && w.touches(c, '/ship/corridors/deck-2/junction-b/panel.txt')) },
          { label: 'Submit the keypad code', test: (w) => w.answered('7-ALPHA-9') },
        ],
        hints: ['junction-a and junction-b share the same parent directory.', 'Go up with .. and then down into junction-b.', 'cat ../junction-b/panel.txt, then submit 7-ALPHA-9'],
        solution: ['ls ..', 'cat ../junction-b/panel.txt', 'submit 7-ALPHA-9'],
      },
      {
        id: '2-4', title: 'Tab, Tab, Tab',
        brief: 'Whoever named the bulkhead override panel was paid by the letter. Do not type it all. Type the first few letters and press Tab: I will finish the name for you. Get into that directory, then list the commands you have typed so far with history.',
        learn: ['Tab completion', 'history'],
        lesson: {
          title: 'Let the shell type for you',
          body: ['Press **Tab** while typing a name and the shell completes it. If several names match, press Tab twice to see them.', '**↑ and ↓** walk back through commands you already typed. `history` lists them all with numbers.'],
          examples: [['cd /ship/corridors/emer⇥', 'Tab completes the rest'], ['history', 'everything you typed']],
        },
        start: '/ship/corridors',
        setup(world) {
          const v = world.hosts.halcyon.vfs;
          v.put('/ship/corridors/emergency-bulkhead-override-panel-seven/lever.txt', 'Pull to open. (You pulled it.)\n');
          v.mkdirp('/ship/corridors/elevator-shaft');
        },
        objectives: [
          { label: 'Enter emergency-bulkhead-override-panel-seven', test: (w) => w.cwd === '/ship/corridors/emergency-bulkhead-override-panel-seven' },
          { label: 'Show your command history', test: (w) => w.ran('history') },
        ],
        hints: ['Type cd em and press Tab.', 'Tab fills in the long name. Press Enter to go there.', 'cd emergency-bulkhead-override-panel-seven, then history'],
        solution: ['cd emergency-bulkhead-override-panel-seven', 'history'],
      },
      {
        id: '2-5', title: 'Through the Maze', big: true,
        brief: 'Last step for the doors: the master override program is somewhere in the maintenance maze under /ship/corridors/maze. I lost track of which vent. List the whole tree at once with the recursive option, find override.sh, and run it.',
        learn: ['ls -R'],
        lesson: {
          title: 'Seeing a whole tree',
          body: ['`ls -R` lists a directory and every directory inside it, recursively.', 'You can run a program anywhere by its path, without going there: `./path/to/prog` or `/full/path/to/prog`.'],
          examples: [['ls -R maze', 'the entire maze'], ['maze/a/b/run.sh', 'run a program by its path']],
        },
        start: '/ship/corridors',
        setup(world) {
          const v = world.hosts.halcyon.vfs;
          for (const d of ['north/vent-1', 'north/vent-2/grate', 'east/vent-4', 'west/vent-5/fan', 'south/vent-3/shaft', 'south/vent-6']) v.mkdirp(`/ship/corridors/maze/${d}`);
          v.put('/ship/corridors/maze/north/vent-2/grate/dust.txt', 'just dust\n');
          v.put('/ship/corridors/maze/west/vent-5/fan/rat.txt', 'there is no rat. probably.\n');
          v.put('/ship/corridors/maze/south/vent-3/shaft/override.sh', '#!/bin/bash\necho "MASTER OVERRIDE: releasing bulkhead clamps"\nfor d in A B C D E; do echo "  door $d ... OPEN"; done\necho "DOORS ONLINE"\n', { mode: 0o755 });
        },
        objectives: [
          { label: 'List the whole maze recursively', test: (w) => w.ran('ls', (c) => w.flag(c, '-R')) },
          { label: 'Run override.sh', test: (w) => w.calls.some((c) => c.script === '/ship/corridors/maze/south/vent-3/shaft/override.sh' && c.code === 0) },
        ],
        hints: ['ls -R maze lists everything under the maze.', 'Look for the directory heading that contains override.sh.', 'Run: maze/south/vent-3/shaft/override.sh'],
        solution: ['ls -R maze', 'maze/south/vent-3/shaft/override.sh'],
      },
    ],
  },
  {
    id: 'd3', n: 3, name: 'Cargo Hold', system: 'Cargo crane', color: '#F59E0B',
    blurb: 'Crates everywhere, a crane frozen mid-lift. Create, copy, move and delete.',
    missions: [
      {
        id: '3-1', title: 'Make Room',
        brief: 'We will need spare parts. Make yourself a salvage directory in your home, and inside it an empty inventory file to keep track of what you find.',
        learn: ['mkdir', 'touch'],
        lesson: {
          title: 'Creating directories and files',
          body: ['`mkdir NAME` makes a new directory.', '`touch FILE` creates an empty file (or updates the time of an existing one).', 'Paths work here too: `touch salvage/inventory.txt` creates the file inside salvage without going there.'],
          examples: [['mkdir salvage', 'a new directory'], ['touch salvage/inventory.txt', 'an empty file inside it']],
        },
        objectives: [
          { label: 'Create the directory ~/salvage', test: (w) => w.node('/home/cadet/salvage')?.t === 'd' },
          { label: 'Create ~/salvage/inventory.txt', test: (w) => w.node('/home/cadet/salvage/inventory.txt')?.t === 'f' },
        ],
        hints: ['Make the directory first, then the file in it.', 'mkdir salvage, then touch with the path to the file.', 'mkdir salvage && touch salvage/inventory.txt'],
        solution: ['mkdir salvage', 'touch salvage/inventory.txt'],
      },
      {
        id: '3-2', title: 'Copy That',
        brief: 'The cargo manifest and the crane blueprints are in /ship/cargo. Copy the manifest into your salvage directory, and copy the whole blueprints directory there too. A directory needs the recursive option.',
        learn: ['cp', 'cp -r'],
        lesson: {
          title: 'Copying',
          body: ['`cp SOURCE DEST` copies a file. If DEST is a directory, the copy goes inside it with the same name.', 'Directories need `cp -r` (recursive) so everything inside comes along.'],
          examples: [['cp /ship/cargo/manifest.txt ~/salvage/', 'copy a file into a directory'], ['cp -r /ship/cargo/blueprints ~/salvage/', 'copy a directory']],
        },
        setup(world) {
          const v = world.hosts.halcyon.vfs;
          v.mkdirp('/home/cadet/salvage', C);
          v.put('/ship/cargo/manifest.txt', 'CRATE  CONTENTS            MASS\n01     ration packs          220kg\n02     hull patches          140kg\n03     drone spares           60kg\n04     coolant cells          310kg\n');
          for (const b of ['crane', 'drone', 'hull-patch']) v.put(`/ship/cargo/blueprints/${b}.bp`, `BLUEPRINT ${b.toUpperCase()}\nrev 7\n`);
        },
        start: '/home/cadet',
        objectives: [
          { label: 'Copy manifest.txt into ~/salvage', test: (w) => w.text('/home/cadet/salvage/manifest.txt') === w.text('/ship/cargo/manifest.txt') },
          { label: 'Copy the blueprints directory into ~/salvage', test: (w) => w.node('/home/cadet/salvage/blueprints/drone.bp')?.t === 'f' && w.node('/home/cadet/salvage/blueprints/crane.bp')?.t === 'f' },
        ],
        hints: ['cp source destination. The destination can be the salvage directory.', 'For the blueprints directory, add -r.', 'cp /ship/cargo/manifest.txt salvage/  then  cp -r /ship/cargo/blueprints salvage/'],
        solution: ['cp /ship/cargo/manifest.txt salvage/', 'cp -r /ship/cargo/blueprints salvage/'],
      },
      {
        id: '3-3', title: 'Shuffle the Crates',
        brief: 'The bay is a mess. Crate 17 is mislabelled as a temp file: rename crate_17.tmp to crate_17.dat. And every ration pack ending in .food belongs in the pantry directory. A star matches any characters, so you can move them all in one go.',
        learn: ['mv', 'wildcards *'],
        lesson: {
          title: 'Moving, renaming and wildcards',
          body: ['`mv OLD NEW` renames. `mv FILE DIR/` moves a file into a directory. It is the same command.', 'A **wildcard** `*` matches any characters: `*.food` means every name ending in .food. The shell expands it into the list of names before the command runs.'],
          examples: [['mv crate_17.tmp crate_17.dat', 'rename'], ['mv *.food pantry/', 'move every .food file']],
        },
        start: '/ship/cargo/bay',
        setup(world) {
          const v = world.hosts.halcyon.vfs;
          const own = { owner: 'cadet', group: 'crew' };
          v.mkdirp('/ship/cargo/bay', own);
          v.mkdirp('/ship/cargo/bay/pantry', own);
          v.put('/ship/cargo/bay/crate_17.tmp', 'drone spares\n', own);
          v.put('/ship/cargo/bay/crate_18.dat', 'coolant\n', own);
          for (const f of ['rations-a', 'rations-b', 'coffee']) v.put(`/ship/cargo/bay/${f}.food`, 'edible\n', own);
        },
        objectives: [
          { label: 'Rename crate_17.tmp to crate_17.dat', test: (w) => w.exists('/ship/cargo/bay/crate_17.dat') && !w.exists('/ship/cargo/bay/crate_17.tmp') },
          { label: 'Move every .food file into pantry/', test: (w) => ['rations-a', 'rations-b', 'coffee'].every((f) => w.exists(`/ship/cargo/bay/pantry/${f}.food`) && !w.exists(`/ship/cargo/bay/${f}.food`)) },
        ],
        hints: ['mv does both renaming and moving.', 'mv crate_17.tmp crate_17.dat renames. For the food, use *.food.', 'mv crate_17.tmp crate_17.dat  then  mv *.food pantry/'],
        solution: ['mv crate_17.tmp crate_17.dat', 'mv *.food pantry/'],
      },
      {
        id: '3-4', title: 'Jettison the Junk',
        brief: 'The junk corner is blocking the crane rails. Delete every .tmp file there, but keep keep-me.dat. Remove the empty old-shelf directory, and the broken-drone directory with everything in it. Careful: rm has no undo.',
        learn: ['rm', 'rm -r', 'rmdir'],
        lesson: {
          title: 'Deleting, carefully',
          body: ['`rm FILE` deletes a file forever. There is no trash can.', '`rmdir DIR` removes an empty directory. `rm -r DIR` removes a directory and everything in it.', 'Check a wildcard first with `ls *.tmp` before you `rm *.tmp`.'],
          examples: [['ls *.tmp', 'preview what a wildcard matches'], ['rm *.tmp', 'delete them'], ['rm -r broken-drone', 'delete a whole directory']],
        },
        start: '/ship/cargo/junk',
        setup(world) {
          const v = world.hosts.halcyon.vfs;
          const own = { owner: 'cadet', group: 'crew' };
          v.mkdirp('/ship/cargo/junk', own);
          for (const f of ['scan-001.tmp', 'scan-002.tmp', 'autosave.tmp']) v.put(`/ship/cargo/junk/${f}`, 'temporary\n', own);
          v.put('/ship/cargo/junk/keep-me.dat', 'the crane calibration. do not delete.\n', own);
          v.mkdirp('/ship/cargo/junk/old-shelf', own);
          v.put('/ship/cargo/junk/broken-drone/arm.part', 'bent\n', own);
          v.put('/ship/cargo/junk/broken-drone/rotor.part', 'cracked\n', own);
          v.chownTree('/ship/cargo/junk', 'cadet', 'crew');
        },
        objectives: [
          { label: 'Delete every .tmp file', test: (w) => !['scan-001.tmp', 'scan-002.tmp', 'autosave.tmp'].some((f) => w.exists(`/ship/cargo/junk/${f}`)) },
          { label: 'Remove the empty old-shelf directory', test: (w) => !w.exists('/ship/cargo/junk/old-shelf') },
          { label: 'Remove broken-drone and its contents', test: (w) => !w.exists('/ship/cargo/junk/broken-drone') },
          { label: 'keep-me.dat is still there', test: (w) => w.exists('/ship/cargo/junk/keep-me.dat') && !w.exists('/ship/cargo/junk/scan-001.tmp') && !w.exists('/ship/cargo/junk/broken-drone') && !w.exists('/ship/cargo/junk/old-shelf') },
        ],
        hints: ['rm *.tmp deletes only the files ending in .tmp.', 'rmdir old-shelf works because it is empty. broken-drone is not empty.', 'rm *.tmp; rmdir old-shelf; rm -r broken-drone'],
        solution: ['rm *.tmp', 'rmdir old-shelf', 'rm -r broken-drone'],
      },
      {
        id: '3-5', title: 'Crane Online', big: true,
        brief: 'The crane controller wants a working directory before it will boot: ~/crane with config and logs inside, the crane.conf from /ship/cargo copied into config, and an empty boot.log in logs. One mkdir can build the whole structure. Then run /ship/cargo/crane-init.sh and it will check your work.',
        learn: ['mkdir -p', 'brace expansion {a,b}'],
        lesson: {
          title: 'Building structures fast',
          body: ['`mkdir -p a/b/c` creates every missing directory along the path, and does not complain if one exists.', '**Brace expansion** writes many names at once: `crane/{config,logs}` becomes `crane/config crane/logs`.'],
          examples: [['mkdir -p crane/{config,logs}', 'two nested directories at once'], ['echo file-{1,2,3}', 'file-1 file-2 file-3']],
        },
        setup(world) {
          const v = world.hosts.halcyon.vfs;
          v.put('/ship/cargo/crane.conf', 'max_load=4000kg\nrail=port\nspeed=0.4\n');
          v.put('/ship/cargo/crane-init.sh', `#!/bin/bash
echo "Crane controller self-test"
ok=1
for d in ~/crane/config ~/crane/logs; do
  if [ -d "$d" ]; then echo "  [ok] $d"; else echo "  [missing] $d"; ok=0; fi
done
if [ -f ~/crane/config/crane.conf ]; then echo "  [ok] config"; else echo "  [missing] ~/crane/config/crane.conf"; ok=0; fi
if [ -f ~/crane/logs/boot.log ]; then echo "  [ok] boot.log"; else echo "  [missing] ~/crane/logs/boot.log"; ok=0; fi
if [ $ok = 1 ]; then echo "CARGO CRANE ONLINE"; else echo "Self-test failed."; exit 1; fi
`, { mode: 0o755 });
        },
        objectives: [
          { label: 'Create ~/crane/config and ~/crane/logs', test: (w) => w.node('/home/cadet/crane/config')?.t === 'd' && w.node('/home/cadet/crane/logs')?.t === 'd' },
          { label: 'Copy crane.conf into ~/crane/config', test: (w) => w.text('/home/cadet/crane/config/crane.conf') === w.text('/ship/cargo/crane.conf') },
          { label: 'Create an empty ~/crane/logs/boot.log', test: (w) => w.node('/home/cadet/crane/logs/boot.log')?.t === 'f' },
          { label: 'Pass the crane self-test', test: (w) => w.calls.some((c) => c.script === '/ship/cargo/crane-init.sh' && c.code === 0) },
        ],
        hints: ['mkdir -p crane/{config,logs} builds both directories.', 'cp the conf into crane/config/, touch crane/logs/boot.log.', 'Then run /ship/cargo/crane-init.sh'],
        solution: ['mkdir -p crane/{config,logs}', 'cp /ship/cargo/crane.conf crane/config/', 'touch crane/logs/boot.log', '/ship/cargo/crane-init.sh'],
      },
    ],
  },
  {
    id: 'd4', n: 4, name: 'Medbay', system: 'Medbay', color: '#F472B6',
    blurb: 'Charts, vitals, a pump alarm. Learn to read big files without drowning in them.',
    missions: [
      {
        id: '4-1', title: 'The Chart Header',
        brief: 'Medbay is waking up. Before I can unlock the drug cabinet I need the name of the duty physician, which is in the header of the crew chart: /ship/medbay/chart.txt. The file is long. You only need its first few lines. Submit the physician\'s surname.',
        learn: ['head'],
        lesson: {
          title: 'The top of a file',
          body: ['`head FILE` prints the first 10 lines. `head -n 3 FILE` prints the first 3.', 'Great for big files, where `cat` would scroll past everything.'],
          examples: [['head /ship/medbay/chart.txt', 'first ten lines'], ['head -n 5 chart.txt', 'first five']],
        },
        start: '/ship/medbay',
        setup(world) {
          const ls = ['HALCYON MEDICAL CHART', 'vessel: ISV Halcyon', 'duty physician: Dr. Lena Sato', 'updated: 2387-03-13', '------------------------------'];
          for (let i = 0; i < 80; i += 1) ls.push(`${String(i + 1).padStart(3, '0')}  routine scan  crew-${(i % 6) + 1}  nominal`);
          world.hosts.halcyon.vfs.put('/ship/medbay/chart.txt', `${ls.join('\n')}\n`);
        },
        answers: [['Sato', 'Dr. Sato', 'Lena Sato', 'Dr. Lena Sato']],
        objectives: [
          { label: 'Show just the beginning of chart.txt', test: (w) => w.ran('head', (c) => w.touches(c, '/ship/medbay/chart.txt')) },
          { label: 'Submit the duty physician\'s surname', test: (w) => w.answered('Sato', 'Dr. Sato', 'Lena Sato', 'Dr. Lena Sato') },
        ],
        hints: ['cat would print all 85 lines. There is a command for the top only.', 'head chart.txt shows the first 10 lines.', 'head chart.txt, then submit Sato'],
        solution: ['head chart.txt', 'submit Sato'],
      },
      {
        id: '4-2', title: 'Latest Vitals',
        brief: 'Your vitals monitor appends a reading every minute to /ship/medbay/vitals.log, so the newest reading is at the very end. What is your current blood oxygen percentage? Submit the number.',
        learn: ['tail'],
        lesson: {
          title: 'The end of a file',
          body: ['`tail FILE` prints the last 10 lines; `tail -n 1 FILE` just the last one.', 'Logs grow at the bottom, so tail shows the newest entries. On a live system `tail -f` keeps following new lines.'],
          examples: [['tail -n 3 vitals.log', 'the three newest readings']],
        },
        start: '/ship/medbay',
        setup(world) {
          const ls = [];
          for (let i = 0; i < 90; i += 1) ls.push(`06:${String(i % 60).padStart(2, '0')} hr=${58 + (i % 7)} spo2=${i === 89 ? 93 : 84 + (i % 5)}% temp=${(35.1 + i * 0.01).toFixed(1)}C`);
          world.hosts.halcyon.vfs.put('/ship/medbay/vitals.log', `${ls.join('\n')}\n`);
        },
        answers: [['93', '93%']],
        objectives: [
          { label: 'Show the end of vitals.log', test: (w) => w.ran('tail', (c) => w.touches(c, '/ship/medbay/vitals.log')) },
          { label: 'Submit your latest blood oxygen (spo2)', test: (w) => w.answered('93', '93%') },
        ],
        hints: ['The newest line is the last line.', 'tail -n 1 vitals.log prints only the last line.', 'tail -n 1 vitals.log shows spo2=93%. submit 93'],
        solution: ['tail -n 1 vitals.log', 'submit 93'],
      },
      {
        id: '4-3', title: 'Count the Doses',
        brief: 'The dispenser logged one line per dose of anti-frost serum in /ship/medbay/doses.txt. I need the total to know whether there is enough to thaw the others. Count the lines and submit the number.',
        learn: ['wc'],
        lesson: {
          title: 'Counting',
          body: ['`wc FILE` prints lines, words and bytes. `wc -l FILE` prints just the line count.', 'Counting lines is one of the most common jobs in a shell.'],
          examples: [['wc -l doses.txt', 'how many lines'], ['wc -w notes.txt', 'how many words']],
        },
        start: '/ship/medbay',
        setup(world) {
          const ls = [];
          for (let i = 0; i < 37; i += 1) ls.push(`dose ${i + 1}: 20ml anti-frost serum, batch ${100 + (i % 4)}`);
          world.hosts.halcyon.vfs.put('/ship/medbay/doses.txt', `${ls.join('\n')}\n`);
        },
        answers: [['37']],
        objectives: [
          { label: 'Count the lines in doses.txt', test: (w) => w.ran('wc', (c) => w.touches(c, '/ship/medbay/doses.txt') || c.argv.length <= 2) },
          { label: 'Submit the number of doses', test: (w) => w.answered('37') },
        ],
        hints: ['wc counts lines, words and bytes.', 'wc -l counts only lines.', 'wc -l doses.txt prints 37. submit 37'],
        solution: ['wc -l doses.txt', 'submit 37'],
      },
      {
        id: '4-4', title: 'The Allergy',
        brief: 'Thawing uses a drug called NeuroGel. One crew member is allergic to it, and the records in /ship/medbay/records.txt were typed by six different people with six different ideas about capital letters. Search for the drug ignoring case and submit the surname of the allergic crew member.',
        learn: ['grep', 'grep -i'],
        lesson: {
          title: 'Searching inside files',
          body: ['`grep WORD FILE` prints only the lines that contain WORD.', 'It is case sensitive: `grep -i` ignores case, so `neurogel` also finds `NeuroGel` and `NEUROGEL`.'],
          examples: [['grep allergy records.txt', 'lines mentioning allergy'], ['grep -i neurogel records.txt', 'any capitalisation']],
        },
        start: '/ship/medbay',
        setup(world) {
          const recs = [
            'Okafor, Imani | blood O- | allergies: none',
            'Reyes, Tomas | blood A+ | allergies: penicillin, NEUROGEL (severe)',
            'Sato, Lena | blood B+ | allergies: latex',
            'Achterberg, Juno | blood O+ | allergies: none; tolerates neurogel-lite',
            'Menon, Ravi | blood AB+ | allergies: pollen',
            'Cadet | blood O+ | allergies: none on file',
          ];
          world.hosts.halcyon.vfs.put('/ship/medbay/records.txt', `${recs.join('\n')}\n`);
        },
        answers: [['Reyes', 'Tomas Reyes']],
        objectives: [
          { label: 'Search records.txt for the drug, ignoring case', test: (w) => w.ran('grep', (c) => w.flag(c, '-i')) },
          { label: 'Submit the surname of the allergic crew member', test: (w) => w.answered('Reyes', 'Tomas Reyes') },
        ],
        hints: ['grep prints matching lines. Without an option it misses NEUROGEL.', 'grep -i neurogel records.txt. Read carefully: one line is not an allergy.', 'Reyes is allergic (severe). submit Reyes'],
        solution: ['grep -i neurogel records.txt', 'submit Reyes'],
      },
      {
        id: '4-5', title: 'Pump Alarm', big: true,
        brief: 'Medbay\'s log, /var/log/medbay.log, is full of chatter. An IV pump has been throwing CRITICAL errors. Tell me two numbers: how many CRITICAL lines there are, and the line number of the very first one. grep can count, and it can number lines. Submit each number separately.',
        learn: ['grep -c', 'grep -n', 'grep -v'],
        lesson: {
          title: 'grep, sharpened',
          body: ['`grep -c WORD FILE` counts the matching lines instead of printing them.', '`grep -n` prefixes each match with its line number.', '`grep -v` inverts the search: every line that does NOT match. Useful for hiding noise like DEBUG.'],
          examples: [['grep -c ERROR app.log', 'how many errors'], ['grep -n ERROR app.log', 'where they are'], ['grep -v DEBUG app.log', 'everything but debug noise']],
        },
        setup(world) {
          const ls = [];
          let first = 0;
          for (let i = 1; i <= 120; i += 1) {
            let l;
            if ([23, 41, 42, 77, 101, 118].includes(i)) { l = `06:${String(i % 60).padStart(2, '0')} CRITICAL iv-pump-3: occlusion detected, flow 0 ml/h`; if (!first) first = i; } else if (i % 3 === 0) l = `06:${String(i % 60).padStart(2, '0')} DEBUG sensor poll ok`;
            else l = `06:${String(i % 60).padStart(2, '0')} INFO bay temperature ${(18 + (i % 4) * 0.3).toFixed(1)}C`;
            ls.push(l);
          }
          world.hosts.halcyon.vfs.put('/var/log/medbay.log', `${ls.join('\n')}\n`);
        },
        answers: [['6'], ['23']],
        objectives: [
          { label: 'Count the CRITICAL lines with grep -c', test: (w) => w.ran('grep', (c) => w.flag(c, '-c')) },
          { label: 'Submit how many CRITICAL lines there are', test: (w) => w.answered('6') },
          { label: 'Submit the line number of the first CRITICAL', test: (w) => w.answered('23') },
        ],
        hints: ['grep -c CRITICAL /var/log/medbay.log counts them.', 'grep -n CRITICAL /var/log/medbay.log shows line numbers on the left.', 'submit 6, then submit 23'],
        solution: ['grep -c CRITICAL /var/log/medbay.log', 'grep -n CRITICAL /var/log/medbay.log', 'submit 6', 'submit 23'],
      },
    ],
  },
  {
    id: 'd5', n: 5, name: 'Comms', system: 'Comms', color: '#A78BFA',
    blurb: 'Static, signals, a hundred voices. Chain commands with pipes and capture output in files.',
    missions: [
      {
        id: '5-1', title: 'Write It Down',
        brief: 'Comms can transmit any text file. Write our distress message into ~/distress.txt: the first line must be MAYDAY MAYDAY MAYDAY and the second line ISV Halcyon requests assistance. One arrow writes a file, two arrows add to its end.',
        learn: ['> redirect', '>> append'],
        lesson: {
          title: 'Sending output into files',
          body: ['`>` sends a command\'s output into a file instead of the screen. It **replaces** the file.', '`>>` **appends** to the end of the file.', 'Quote text with spaces: `echo "two words" > f.txt`.'],
          examples: [['echo "line one" > note.txt', 'create or overwrite'], ['echo "line two" >> note.txt', 'add a line'], ['cat note.txt', 'check it']],
        },
        objectives: [
          { label: 'First line: MAYDAY MAYDAY MAYDAY', test: (w) => (w.text('/home/cadet/distress.txt') || '').split('\n')[0] === 'MAYDAY MAYDAY MAYDAY' },
          { label: 'Second line: ISV Halcyon requests assistance', test: (w) => (w.text('/home/cadet/distress.txt') || '').split('\n')[1] === 'ISV Halcyon requests assistance' && (w.text('/home/cadet/distress.txt') || '').split('\n')[0] === 'MAYDAY MAYDAY MAYDAY' },
        ],
        hints: ['echo prints text. > puts it in a file.', 'Use > for the first line and >> for the second, or the first line gets overwritten.', 'echo "MAYDAY MAYDAY MAYDAY" > distress.txt  then  echo "ISV Halcyon requests assistance" >> distress.txt'],
        solution: ['echo "MAYDAY MAYDAY MAYDAY" > distress.txt', 'echo "ISV Halcyon requests assistance" >> distress.txt', 'cat distress.txt'],
      },
      {
        id: '5-2', title: 'Pipe Dream',
        brief: 'The comms buffer /ship/comms/comms.log holds every message received since the impact. How many came from EARTH? Do it in one line: let grep find the lines and pipe them into wc to count. Submit the count.',
        learn: ['| pipe'],
        lesson: {
          title: 'Pipes',
          body: ['The pipe `|` connects commands: the output of the left one becomes the input of the right one.', 'Small tools, chained: `grep EARTH comms.log | wc -l` finds lines, then counts them.', 'Most text commands read from a pipe when you give them no file name.'],
          examples: [['ls | wc -l', 'how many files here'], ['grep ERROR log | head -3', 'the first three errors']],
        },
        start: '/ship/comms',
        setup(world) {
          const srcs = ['EARTH', 'BEACON-9', 'MARS-RELAY', 'EARTH', 'NOISE', 'EARTH', 'TITAN', 'EARTH'];
          const ls = [];
          let earth = 0;
          for (let i = 0; i < 52; i += 1) {
            const s = srcs[(i * 5) % srcs.length];
            const from = s === 'EARTH' && earth >= 14 ? 'MARS-RELAY' : s;
            if (from === 'EARTH') earth += 1;
            ls.push(`[04:${String(i).padStart(2, '0')}] FROM:${from} ${from === 'NOISE' ? '~~~~~~~~' : `packet ${1000 + i} received`}`);
          }
          world.hosts.halcyon.vfs.put('/ship/comms/comms.log', `${ls.join('\n')}\n`);
        },
        answers: [['14']],
        objectives: [
          { label: 'Count with grep piped into wc, in one command', test: (w) => w.ran('grep') && w.ran('wc') },
          { label: 'Submit how many messages came from EARTH', test: (w) => w.answered('14') },
        ],
        hints: ['grep EARTH comms.log shows the lines. Counting them by eye is slow.', 'Put | wc -l after the grep.', 'grep EARTH comms.log | wc -l, then submit 14'],
        solution: ['grep EARTH comms.log | wc -l', 'submit 14'],
      },
      {
        id: '5-3', title: 'Strongest Signal',
        brief: 'To aim the dish I need the frequency with the strongest signal. /ship/comms/signals.csv has one line per frequency: frequency,strength. Sort it by the strength column as numbers and take the top one. Submit that frequency.',
        learn: ['sort', 'sort -n -t -k'],
        lesson: {
          title: 'Sorting',
          body: ['`sort` sorts lines alphabetically. `sort -n` sorts as numbers (so 9 comes before 10). `-r` reverses.', 'For columns: `-t,` says fields are separated by commas, `-k2` sorts by the second field.'],
          examples: [['sort -n numbers.txt', 'smallest first'], ['sort -t, -k2 -n data.csv | tail -1', 'the row with the biggest column 2']],
        },
        start: '/ship/comms',
        setup(world) {
          const rows = [['1420.405', 97], ['121.500', 41], ['406.025', 63], ['2250.000', 88], ['8450.100', 12], ['137.100', 9], ['1575.420', 79], ['243.000', 55], ['3100.750', 93], ['960.000', 23]];
          world.hosts.halcyon.vfs.put('/ship/comms/signals.csv', `${rows.map((r) => r.join(',')).join('\n')}\n`);
        },
        answers: [['1420.405']],
        objectives: [
          { label: 'Sort the signals numerically', test: (w) => w.ran('sort', (c) => w.flag(c, '-n') || c.argv.some((a) => /^-k\d+n/.test(a))) },
          { label: 'Submit the strongest frequency', test: (w) => w.answered('1420.405') },
        ],
        hints: ['Strength is the second comma-separated field.', 'sort -t, -k2 -n signals.csv sorts weakest to strongest.', 'sort -t, -k2 -n signals.csv | tail -n 1, then submit 1420.405'],
        solution: ['sort -t, -k2 -n signals.csv | tail -n 1', 'submit 1420.405'],
      },
      {
        id: '5-4', title: 'Who Keeps Calling?',
        brief: 'Someone has been hailing us over and over. /ship/comms/calls.csv logs each call as caller,channel,time. Cut out the caller column, then sort and count duplicates to find the most frequent caller. Submit its name.',
        learn: ['cut', 'uniq -c'],
        lesson: {
          title: 'Columns and counting',
          body: ['`cut -d, -f1` keeps only field 1 of comma-separated lines.', '`uniq -c` collapses repeated **adjacent** lines and counts them, so sort first.', 'The classic counting pipeline: `cut ... | sort | uniq -c | sort -rn`.'],
          examples: [['cut -d, -f1 calls.csv', 'just the callers'], ['cut -d, -f1 calls.csv | sort | uniq -c | sort -rn', 'callers, most frequent first']],
        },
        start: '/ship/comms',
        setup(world) {
          const callers = ['BEACON-9', 'MARS-RELAY', 'BEACON-9', 'TITAN-OPS', 'EARTH-CTRL', 'BEACON-9', 'MARS-RELAY', 'BEACON-9', 'EARTH-CTRL', 'BEACON-9', 'TITAN-OPS', 'MARS-RELAY', 'BEACON-9'];
          const ch = ['alpha', 'bravo', 'delta', 'alpha', 'echo', 'bravo'];
          const rows = callers.map((c, i) => `${c},${ch[i % ch.length]},04:${String(i * 3).padStart(2, '0')}`);
          world.hosts.halcyon.vfs.put('/ship/comms/calls.csv', `${rows.join('\n')}\n`);
        },
        answers: [['BEACON-9']],
        objectives: [
          { label: 'Count callers with uniq -c', test: (w) => w.ran('uniq', (c) => w.flag(c, '-c')) },
          { label: 'Submit the most frequent caller', test: (w) => w.answered('BEACON-9') },
        ],
        hints: ['cut -d, -f1 calls.csv lists the callers.', 'Pipe that into sort, then uniq -c.', 'cut -d, -f1 calls.csv | sort | uniq -c | sort -rn, then submit BEACON-9'],
        solution: ['cut -d, -f1 calls.csv | sort | uniq -c | sort -rn', 'submit BEACON-9'],
      },
      {
        id: '5-5', title: 'Open Channels', big: true,
        brief: 'Last step to bring comms online: the array needs a channel list. Build ~/channels.txt holding every channel that appears in /ship/comms/calls.csv (the second column), sorted alphabetically, each one once. One pipeline, ending in a redirect.',
        learn: ['sort -u', 'pipelines into files'],
        lesson: {
          title: 'Pipelines that write files',
          body: ['A pipeline can end with `>` to save its final output.', '`sort -u` sorts and drops duplicates in one step (same as `sort | uniq`).'],
          examples: [['cut -d, -f2 calls.csv | sort -u', 'unique channels'], ['... | sort -u > ~/channels.txt', 'save them']],
        },
        start: '/ship/comms',
        setup(world) {
          const rows = ['BEACON-9,alpha,04:01', 'TITAN-OPS,delta,04:03', 'MARS-RELAY,bravo,04:07', 'BEACON-9,alpha,04:09', 'EARTH-CTRL,echo,04:12', 'TITAN-OPS,charlie,04:15', 'BEACON-9,bravo,04:20', 'EARTH-CTRL,echo,04:22', 'MARS-RELAY,foxtrot,04:30'];
          world.hosts.halcyon.vfs.put('/ship/comms/calls.csv', `${rows.join('\n')}\n`);
        },
        objectives: [
          { label: 'Create ~/channels.txt', test: (w) => w.exists('/home/cadet/channels.txt') },
          { label: 'It lists each channel once, sorted', test: (w) => w.text('/home/cadet/channels.txt') === 'alpha\nbravo\ncharlie\ndelta\necho\nfoxtrot\n' },
        ],
        hints: ['cut -d, -f2 calls.csv gives the channel column.', 'Pipe into sort -u to sort and de-duplicate.', 'cut -d, -f2 calls.csv | sort -u > ~/channels.txt'],
        solution: ['cut -d, -f2 calls.csv | sort -u > ~/channels.txt', 'cat ~/channels.txt'],
      },
    ],
  },
];
