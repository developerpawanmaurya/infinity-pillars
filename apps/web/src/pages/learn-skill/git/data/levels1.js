// Chapters 1 to 4: the Academy, branching, paradoxes (conflicts) and the Undo Engine.
import { run, commit, write, bureau, TIMELINE } from './setup.js';

const clean = { label: 'Leave the working tree clean', test: (g) => g.isClean() };
const onMain = { label: 'End on the main branch', test: (g) => g.onBranch() === 'main' };

export const CHAPTERS_A = [
  {
    id: 'academy',
    name: 'The Academy',
    era: 'Year 0 · Bureau training ground',
    color: '#4FE3FF',
    blurb: 'Your first repository: init, add, commit, status, log, diff and restore.',
    levels: [
      {
        id: '1-1',
        title: 'Open the Archive',
        briefing: 'Welcome, Agent. Every timeline the Bureau protects is a Git repository. This folder holds your oath, but it is not protected yet: nothing here is being tracked. Turn it into a repository and seal the oath into its very first commit.',
        lesson: {
          title: 'Repositories and commits',
          text: [
            'A repository is a folder that Git watches. `git init` creates one (a hidden .git folder that stores the whole history).',
            'Saving a snapshot takes two steps. `git add` puts a file in the staging area: the list of changes that will go into the next commit. `git commit -m "message"` seals everything staged into a commit, a permanent moment in history with an id like a1b2c3d.',
            'Watch the timeline on the left: each commit appears as a glowing node.',
          ],
          cmds: [['git init', 'Start tracking this folder'], ['git add <file>', 'Stage a file for the next commit'], ['git commit -m "msg"', 'Seal the staged changes into a commit']],
        },
        setup: (g) => { write(g, { 'oath.txt': 'I will guard the Prime Timeline.' }); },
        objectives: [
          { label: 'Turn this folder into a repository', test: (g) => g.initialized },
          { label: 'Stage oath.txt', test: (g) => g.initialized && (g.s.index['oath.txt'] !== undefined) },
          { label: 'Seal oath.txt into a commit', test: (g) => g.fileAt('HEAD', 'oath.txt') !== undefined },
        ],
        hints: ['Start with git init.', 'Then git add oath.txt puts it in the staging area.', 'Finish with git commit -m "Take the oath".'],
        solution: ['git init', 'git add oath.txt', 'git commit -m "Take the oath"'],
      },
      {
        id: '1-2',
        title: 'Write a Moment',
        briefing: 'Your first field assignment. The archive is missing the Moon landing. Create a file called moon.txt that says 1969: Apollo 11 lands on the Moon, and commit it to history.',
        lesson: {
          title: 'Making changes',
          text: [
            'This terminal has a tiny shell. `echo "text" > file` writes a file (replacing it), `echo "text" >> file` adds a line, `cat file` prints it and `ls` lists files.',
            'New files start as untracked. Git ignores them until you add them.',
            '`git status` is your radar: it tells you what is untracked, what changed, and what is staged.',
          ],
          cmds: [['echo "text" > file', 'Write a file'], ['cat <file>', 'Read a file'], ['git status', 'See what changed and what is staged']],
        },
        setup: (g) => { bureau(g); g.s.ctx = { start: g.count('HEAD') }; },
        objectives: [
          { label: 'Create moon.txt about Apollo 11', test: (g) => /apollo 11/i.test(g.s.work['moon.txt'] || '') },
          { label: 'Commit it', test: (g) => /apollo 11/i.test(g.fileAt('HEAD', 'moon.txt') || '') },
          clean,
        ],
        hints: ['Write the file with echo "1969: Apollo 11 lands on the Moon" > moon.txt', 'Stage it with git add moon.txt (git status shows it moving from untracked to staged).', 'Then git commit -m "Record the Moon landing".'],
        solution: ['echo "1969: Apollo 11 lands on the Moon" > moon.txt', 'git add moon.txt', 'git commit -m "Record the Moon landing"'],
      },
      {
        id: '1-3',
        title: 'The Staging Bay',
        briefing: 'Two real fixes are waiting in clock.txt and map.txt. But the Revisionist slipped a file called bait.txt into your folder. Commit the two fixes, and only those. bait.txt must never enter history.',
        lesson: {
          title: 'Choosing what goes in a commit',
          text: [
            'The staging area lets you commit some changes and not others. `git add clock.txt map.txt` stages just those two files.',
            '`git add .` stages everything, which is exactly what you do not want here.',
            'Use `git status` before committing: green lines are staged, red ones are not.',
          ],
          cmds: [['git add <a> <b>', 'Stage several files'], ['git diff', 'Show changes you have not staged yet'], ['git status', 'Check before you commit']],
        },
        setup: (g) => {
          bureau(g, { 'clock.txt': 'Chronometer drift: 4 seconds', 'map.txt': 'Atlantis: unknown' });
          write(g, { 'clock.txt': 'Chronometer drift: 0 seconds', 'map.txt': 'Atlantis: 47N 12W', 'bait.txt': 'Commit me. Trust me. -R' });
        },
        objectives: [
          { label: 'Check the status first', test: (g) => g.used('status') },
          { label: 'Commit the fixes to clock.txt and map.txt', test: (g) => g.fileAt('HEAD', 'clock.txt') === 'Chronometer drift: 0 seconds' && g.fileAt('HEAD', 'map.txt') === 'Atlantis: 47N 12W' },
          { label: 'Keep bait.txt out of every commit', test: (g) => Object.values(g.s.commits).every((c) => c.tree['bait.txt'] === undefined) && g.s.index['bait.txt'] === undefined },
        ],
        hints: ['Run git status to see the three changed files.', 'Stage only the two fixes: git add clock.txt map.txt', 'Commit with git commit -m "Fix the clock and map". Do not use git add . here.'],
        solution: ['git status', 'git add clock.txt map.txt', 'git commit -m "Fix the clock and map"'],
      },
      {
        id: '1-4',
        title: 'Undo the Vandalism',
        briefing: 'Someone has been in your terminal. timeline.txt was scribbled over, and a file called propaganda.txt was staged, ready to slip into your next commit. Put timeline.txt back the way it was committed, and unstage propaganda.txt. Do not commit anything.',
        lesson: {
          title: 'Restoring files',
          text: [
            '`git restore <file>` throws away changes in the working tree and brings the file back to its last staged or committed version. Those edits are gone for good, so be sure.',
            '`git restore --staged <file>` takes a file out of the staging area. The file itself is not touched.',
            '`git diff` shows unstaged changes, and `git diff --staged` shows what is staged.',
          ],
          cmds: [['git restore <file>', 'Discard edits to a file'], ['git restore --staged <file>', 'Unstage a file'], ['git diff --staged', 'Show what is staged']],
        },
        setup: (g) => {
          bureau(g);
          write(g, { 'timeline.txt': ['1492: Columbus stays home', '1903: Nobody flies', '1969: The Moon is a hoax'], 'propaganda.txt': 'History is whatever I say it is.' });
          run(g, 'git add propaganda.txt');
          g.s.ctx = { tip: g.headId() };
        },
        objectives: [
          { label: 'Bring timeline.txt back to its committed version', test: (g) => g.s.work['timeline.txt'] === TIMELINE.join('\n') },
          { label: 'Unstage propaganda.txt', test: (g) => g.s.index['propaganda.txt'] === undefined },
          { label: 'Commit nothing new', test: (g) => g.headId() === g.s.ctx.tip },
        ],
        hints: ['git status lists both problems: one modified file, one staged file.', 'git restore timeline.txt discards the scribbles.', 'git restore --staged propaganda.txt unstages it (it stays in the folder as an untracked file, and that is fine).'],
        solution: ['git restore timeline.txt', 'git restore --staged propaganda.txt'],
      },
      {
        id: '1-5',
        title: 'Read the Logbook',
        briefing: 'The vault combination was changed last week and nobody admits to it. Every commit records who made it and what changed. Read the history, find the agent who changed vault.txt, and commit their name in a file called suspect.txt.',
        lesson: {
          title: 'Reading history',
          text: [
            '`git log` lists commits, newest first, with author, date and message. `git log --oneline` gives one line per commit.',
            '`git show <commit>` shows one commit and exactly what it changed. You can name commits by id, or relative to HEAD: `HEAD~1` is one commit back, `HEAD~2` two back.',
            '`git log --stat` shows which files each commit touched. Tip: click a commit in the timeline to paste its id.',
          ],
          cmds: [['git log', 'Full history'], ['git log --oneline', 'Compact history'], ['git show <commit>', 'What one commit changed'], ['git log --stat', 'Files touched per commit']],
        },
        setup: (g) => {
          bureau(g, { 'vault.txt': 'Combination: 31-07-1947' });
          commit(g, { 'roster.txt': ['Okafor', 'Lindqvist', 'Moreau', 'Tanaka'] }, 'Add the agent roster', 'Okafor');
          commit(g, { 'vault.txt': 'Combination: 09-11-1989', 'lunch.txt': 'Tuesday: soup' }, 'Routine maintenance', 'Moreau');
          commit(g, { 'roster.txt': ['Okafor', 'Lindqvist', 'Moreau', 'Tanaka', 'Agent (you)'] }, 'Welcome the new agent', 'Lindqvist');
          commit(g, { 'lunch.txt': 'Tuesday: soup\nFriday: noodles' }, 'Plan lunches', 'Tanaka');
        },
        objectives: [
          { label: 'Read the history with git log', test: (g) => g.used('log') },
          { label: 'Commit suspect.txt naming who changed vault.txt', test: (g) => /moreau/i.test(g.fileAt('HEAD', 'suspect.txt') || '') },
          { label: 'Name nobody innocent', test: (g) => !/okafor|lindqvist|tanaka/i.test(g.fileAt('HEAD', 'suspect.txt') || '') },
        ],
        hints: ['git log shows each commit\'s author. The messages are not honest, so check what each commit changed.', 'git log --stat lists the files each commit touched. Look for vault.txt.', 'It was the "Routine maintenance" commit by Moreau. echo "Moreau" > suspect.txt, then add and commit.'],
        solution: ['git log --stat', 'echo "Moreau" > suspect.txt', 'git add suspect.txt', 'git commit -m "Name the suspect"'],
      },
      {
        id: '1-6',
        title: 'Seal the Archive',
        big: true,
        briefing: 'Final exam of the Academy. Catalog two artifacts in artifacts.txt, one commit each: first the Antikythera mechanism, then the Rosetta Stone on a second line. Then delete draft.txt from the repository with Git itself, in its own commit.',
        lesson: {
          title: 'Shortcuts and deleting',
          text: [
            '`git commit -am "msg"` stages every change to files Git already tracks, then commits. It skips brand new files: those still need `git add`.',
            '`git rm <file>` deletes a file and stages the deletion in one go.',
            '`echo "line" >> file` adds a line to the end of a file.',
          ],
          cmds: [['git commit -am "msg"', 'Stage tracked changes and commit'], ['git rm <file>', 'Delete a file and stage it'], ['echo "x" >> file', 'Append a line']],
        },
        setup: (g) => { bureau(g, { 'draft.txt': 'scratch notes, do not keep' }); g.s.ctx = { start: g.count('HEAD') }; },
        objectives: [
          { label: 'Commit the Antikythera mechanism', test: (g) => Object.values(g.s.commits).some((c) => /antikythera/i.test(c.tree['artifacts.txt'] || '') && !/rosetta/i.test(c.tree['artifacts.txt'] || '') && g.isAncestor(c.id, g.headId())) },
          { label: 'Then commit the Rosetta Stone on a second line', test: (g) => /antikythera[^\n]*\n[^\n]*rosetta/i.test(g.fileAt('HEAD', 'artifacts.txt') || '') },
          { label: 'Delete draft.txt in a commit', test: (g) => g.fileAt('HEAD', 'draft.txt') === undefined && g.s.work['draft.txt'] === undefined },
          { label: 'Make at least three new commits', test: (g) => g.count('HEAD') >= g.s.ctx.start + 3 },
          clean,
        ],
        hints: ['echo "Antikythera mechanism" > artifacts.txt, git add it, and commit.', 'echo "Rosetta Stone" >> artifacts.txt adds a second line. git commit -am "..." stages and commits it in one step.', 'git rm draft.txt, then git commit -m "Remove the draft".'],
        solution: ['echo "Antikythera mechanism" > artifacts.txt', 'git add artifacts.txt', 'git commit -m "Catalog the Antikythera mechanism"', 'echo "Rosetta Stone" >> artifacts.txt', 'git commit -am "Catalog the Rosetta Stone"', 'git rm draft.txt', 'git commit -m "Remove the draft"'],
      },
    ],
  },
  {
    id: 'branches',
    name: 'Branching Paths',
    era: '1908 · The Tunguska fork',
    color: '#FF5FD2',
    blurb: 'Parallel timelines: branch, switch, fast-forward and three-way merges.',
    levels: [
      {
        id: '2-1',
        title: 'Fork the Timeline',
        briefing: 'A strange signal came from Siberia, 1908. Investigate it without touching the Prime Timeline: open a branch called scout, switch to it, and commit your report there. main must stay exactly as it is.',
        lesson: {
          title: 'Branches',
          text: [
            'A branch is just a movable label pointing at a commit. `git branch scout` creates one where you stand. `git switch scout` moves you onto it.',
            'HEAD means "where you are now". When you commit, the branch HEAD is on moves forward to the new commit. Other branches stay put.',
            'Watch the timeline split into a new lane as soon as scout gets its own commit.',
          ],
          cmds: [['git branch <name>', 'Create a branch here'], ['git switch <name>', 'Move onto a branch'], ['git branch', 'List branches']],
        },
        setup: (g) => { bureau(g); commit(g, { 'signals.txt': '1908: Unexplained flash over Tunguska' }, 'Log the Tunguska signal'); g.s.ctx = { main: g.headId() }; },
        objectives: [
          { label: 'Create a branch called scout', test: (g) => !!g.s.branches.scout },
          { label: 'Commit a report on scout', test: (g) => !!g.s.branches.scout && g.s.branches.scout !== g.s.ctx.main && g.isAncestor(g.s.ctx.main, g.s.branches.scout) },
          { label: 'Leave main untouched', test: (g) => g.s.branches.main === g.s.ctx.main },
        ],
        hints: ['git branch scout creates the branch. git switch scout moves you onto it.', 'Write something: echo "Meteor, not aliens" > scout.txt, then git add scout.txt.', 'git commit -m "Scout report" while on scout. main does not move.'],
        solution: ['git branch scout', 'git switch scout', 'echo "Meteor air burst, not aliens" > scout.txt', 'git add scout.txt', 'git commit -m "Scout report"'],
      },
      {
        id: '2-2',
        title: 'Jump Between Worlds',
        briefing: 'A sister branch, atlantis, holds the coordinates of the sunken city in coordinates.txt. They do not exist on main. Visit atlantis, read them, come back to main and commit them in a file called beacon.txt.',
        lesson: {
          title: 'Switching changes your files',
          text: [
            'When you switch branches, Git swaps the files in your folder to match that branch. Files that only exist on atlantis appear when you switch there, and vanish when you leave.',
            '`git switch -` jumps back to the branch you were just on.',
          ],
          cmds: [['git switch <branch>', 'Swap your folder to another branch'], ['git switch -', 'Go back to the previous branch'], ['ls', 'See which files exist here']],
        },
        setup: (g) => {
          bureau(g);
          run(g, 'git switch -c atlantis');
          commit(g, { 'coordinates.txt': '47N 12W' }, 'Locate Atlantis', 'Tanaka');
          run(g, 'git switch main');
          g.s.ctx = { atl: g.s.branches.atlantis };
          g.resetUsage();
        },
        objectives: [
          { label: 'Visit the atlantis branch', test: (g) => g.s.reflog.some((r) => /to atlantis$/.test(r.msg)) },
          { label: 'Commit the coordinates on main in beacon.txt', test: (g) => /47N 12W/i.test(g.fileAt('main', 'beacon.txt') || '') },
          { label: 'Leave atlantis unchanged', test: (g) => g.s.branches.atlantis === g.s.ctx.atl },
          onMain,
        ],
        hints: ['git switch atlantis, then ls and cat coordinates.txt.', 'git switch main takes you back. coordinates.txt disappears, which is expected.', 'echo "47N 12W" > beacon.txt, git add beacon.txt, git commit -m "Set the beacon".'],
        solution: ['git switch atlantis', 'cat coordinates.txt', 'git switch main', 'echo "47N 12W" > beacon.txt', 'git add beacon.txt', 'git commit -m "Set the beacon"'],
      },
      {
        id: '2-3',
        title: 'Fast-Forward',
        briefing: 'Agent Okafor fixed two glitches on a branch called hotfix while main stood still. Bring the fixes into main, then delete the hotfix branch: its job is done.',
        lesson: {
          title: 'Fast-forward merges',
          text: [
            '`git merge <branch>` brings another branch\'s work into the one you are on.',
            'If your branch has not moved since the other one split off, Git does not need a new commit: it simply slides your label forward. That is a fast-forward.',
            '`git branch -d <name>` deletes a branch that is already merged. The commits stay, only the label goes.',
          ],
          cmds: [['git merge <branch>', 'Merge a branch into the current one'], ['git branch -d <name>', 'Delete a merged branch']],
        },
        setup: (g) => {
          bureau(g);
          run(g, 'git switch -c hotfix');
          commit(g, { 'clock.txt': 'Drift: 0s' }, 'Fix clock drift', 'Okafor');
          commit(g, { 'radio.txt': 'Static filtered' }, 'Filter radio static', 'Okafor');
          run(g, 'git switch main');
          g.s.ctx = { hot: g.s.branches.hotfix };
          g.resetUsage();
        },
        objectives: [
          { label: 'Bring both fixes into main', test: (g) => g.s.branches.main === g.s.ctx.hot },
          { label: 'No merge commit needed (fast-forward)', test: (g) => !g.isMerge('main') },
          { label: 'Delete the hotfix branch', test: (g) => !g.s.branches.hotfix },
          onMain,
        ],
        hints: ['You are on main. Merging pulls another branch in.', 'git merge hotfix. Watch main\'s label slide forward.', 'git branch -d hotfix removes the label.'],
        solution: ['git merge hotfix', 'git branch -d hotfix'],
      },
      {
        id: '2-4',
        title: 'Where Rivers Meet',
        briefing: 'Two survey teams went east and west while the Bureau kept working on main. All three lines of history moved. Merge both east and west into main so the Prime Timeline holds everything.',
        lesson: {
          title: 'Three-way merges',
          text: [
            'When both branches have new commits, Git cannot just slide a label. It finds the common ancestor, combines both sides, and records a merge commit with two parents.',
            'In the timeline, a merge commit is where two lanes join.',
          ],
          cmds: [['git merge <branch>', 'Creates a merge commit when histories diverged'], ['git log --oneline --all', 'Every branch\'s commits']],
        },
        setup: (g) => {
          bureau(g);
          run(g, 'git switch -c east');
          commit(g, { 'east.txt': 'Silk Road mapped' }, 'Map the Silk Road', 'Tanaka');
          run(g, 'git switch main', 'git switch -c west');
          commit(g, { 'west.txt': 'Oregon Trail mapped' }, 'Map the Oregon Trail', 'Lindqvist');
          run(g, 'git switch main');
          commit(g, { 'bureau.txt': 'Headquarters: open' }, 'Open headquarters');
          g.resetUsage();
        },
        objectives: [
          { label: 'Merge east into main', test: (g) => g.isAncestor(g.s.branches.east, g.s.branches.main) },
          { label: 'Merge west into main', test: (g) => g.isAncestor(g.s.branches.west, g.s.branches.main) },
          { label: 'main has a merge commit', test: (g) => [...g.ancestors(g.s.branches.main)].some((c) => g.parents(c).length > 1) },
          onMain,
        ],
        hints: ['Make sure you are on main (git status).', 'git merge east creates a merge commit, since main moved too.', 'Then git merge west.'],
        solution: ['git merge east', 'git merge west'],
      },
      {
        id: '2-5',
        title: 'The Expedition',
        big: true,
        briefing: 'Lead your own expedition. Create a branch north and commit north.txt on it. Create a branch south from main and commit south.txt there. Merge both into main, then delete both branches.',
        lesson: {
          title: 'The branch workflow',
          text: [
            '`git switch -c <name>` creates a branch and moves onto it in one step (old style: `git checkout -b <name>`).',
            'Always switch back to main before creating the next branch, so it starts from main.',
            '`git branch -d a b` deletes several merged branches at once.',
          ],
          cmds: [['git switch -c <name>', 'Create and switch'], ['git checkout -b <name>', 'Same thing, older syntax'], ['git branch -d <a> <b>', 'Delete merged branches']],
        },
        setup: (g) => { bureau(g); g.s.ctx = { start: g.headId() }; },
        objectives: [
          { label: 'Commit north.txt on a branch called north', test: (g) => Object.values(g.s.commits).some((c) => c.tree['north.txt'] !== undefined && c.parents.length === 1 && c.tree['south.txt'] === undefined) },
          { label: 'Commit south.txt on a branch called south', test: (g) => Object.values(g.s.commits).some((c) => c.tree['south.txt'] !== undefined && c.parents.length === 1 && c.tree['north.txt'] === undefined) },
          { label: 'main has both north.txt and south.txt', test: (g) => g.fileAt('main', 'north.txt') !== undefined && g.fileAt('main', 'south.txt') !== undefined },
          { label: 'Delete both branches', test: (g) => !g.s.branches.north && !g.s.branches.south && g.reflogHas(/to north$/) && g.reflogHas(/to south$/) },
          onMain,
        ],
        hints: ['git switch -c north, write north.txt, add and commit. Then git switch main.', 'git switch -c south (from main), write south.txt, add and commit, git switch main.', 'git merge north, git merge south, git branch -d north south.'],
        solution: ['git switch -c north', 'echo "Ice shelf charted" > north.txt', 'git add north.txt', 'git commit -m "Map the north"', 'git switch main', 'git switch -c south', 'echo "Dunes charted" > south.txt', 'git add south.txt', 'git commit -m "Map the south"', 'git switch main', 'git merge north', 'git merge south', 'git branch -d north south'],
      },
    ],
  },
  {
    id: 'paradox',
    name: 'The Paradox Zone',
    era: '1969 · Two versions of the truth',
    color: '#FFC24F',
    blurb: 'Merge conflicts: read the markers, resolve, abort, ours and theirs.',
    levels: [
      {
        id: '3-1',
        title: 'First Paradox',
        briefing: 'Two archivists edited moon.txt at the same time and their versions disagree. Merge the archive-b branch into main. When Git reports a conflict, make moon.txt say exactly 1969-07-20: Apollo 11 lands on the Moon, then finish the merge.',
        lesson: {
          title: 'Merge conflicts',
          text: [
            'If both branches changed the same file differently, Git cannot choose. It stops and writes both versions into the file between markers: `<<<<<<<` your side (HEAD), `=======`, then their side, then `>>>>>>>`.',
            'To resolve: make the file say what it should (here: echo the right line into it, or use the buttons in the Files panel), then `git add` the file to mark it resolved, then `git commit` to finish the merge.',
          ],
          cmds: [['cat <file>', 'See the conflict markers'], ['git add <file>', 'Mark a conflict as resolved'], ['git commit', 'Finish the merge (message is filled in)']],
        },
        setup: (g) => {
          bureau(g, { 'moon.txt': '1969: Moon landing' });
          run(g, 'git switch -c archive-b');
          commit(g, { 'moon.txt': '1969-07-20: Moon landing' }, 'Add the exact date', 'Lindqvist');
          run(g, 'git switch main');
          commit(g, { 'moon.txt': '1969: Apollo 11 lands on the Moon' }, 'Name the mission');
          g.resetUsage();
        },
        objectives: [
          { label: 'Merge archive-b into main', test: (g) => g.isAncestor(g.s.branches['archive-b'], g.s.branches.main) && g.isMerge('main') },
          { label: 'moon.txt says: 1969-07-20: Apollo 11 lands on the Moon', test: (g) => (g.fileAt('main', 'moon.txt') || '').trim() === '1969-07-20: Apollo 11 lands on the Moon' },
          clean,
        ],
        hints: ['git merge archive-b, then cat moon.txt to see both versions inside the markers.', 'Replace the whole file: echo "1969-07-20: Apollo 11 lands on the Moon" > moon.txt', 'git add moon.txt, then git commit (no -m needed, the merge message is ready).'],
        solution: ['git merge archive-b', 'echo "1969-07-20: Apollo 11 lands on the Moon" > moon.txt', 'git add moon.txt', 'git commit'],
      },
      {
        id: '3-2',
        title: 'Abort Mission',
        briefing: 'Agent Moreau started merging the chaos branch, hit three conflicts and fled. You are standing in the middle of that merge. chaos is the Revisionist\'s work: abort the merge, then merge the rescue branch instead.',
        lesson: {
          title: 'Backing out of a merge',
          text: [
            '`git merge --abort` cancels a merge in progress and puts everything back as it was before it started.',
            '`git status` always tells you when you are in the middle of a merge, a rebase or a cherry-pick. The prompt shows it too.',
          ],
          cmds: [['git merge --abort', 'Cancel a merge in progress'], ['git status', 'Shows "You have unmerged paths" mid-merge']],
        },
        setup: (g) => {
          bureau(g, { 'crew.txt': 'Captain: Vega', 'ship.txt': 'Hull: steel', 'fuel.txt': 'Fuel: 80%' });
          run(g, 'git switch -c chaos');
          commit(g, { 'crew.txt': 'Captain: THE REVISIONIST', 'ship.txt': 'Hull: paper', 'fuel.txt': 'Fuel: 0%' }, 'Improve everything', 'Moreau');
          run(g, 'git switch main', 'git switch -c rescue');
          commit(g, { 'beacon.txt': 'Rescue beacon online' }, 'Light the rescue beacon', 'Okafor');
          run(g, 'git switch main');
          commit(g, { 'crew.txt': 'Captain: Vega (acting)', 'ship.txt': 'Hull: steel, patched', 'fuel.txt': 'Fuel: 75%' }, 'Daily log');
          g.exec('git merge chaos');
          g.resetUsage();
        },
        objectives: [
          { label: 'Abort the chaos merge', test: (g) => !g.s.op && !g.isAncestor(g.s.branches.chaos, g.s.branches.main) },
          { label: 'Merge rescue into main', test: (g) => g.isAncestor(g.s.branches.rescue, g.s.branches.main) },
          clean,
        ],
        hints: ['git status confirms you are mid-merge with three conflicts.', 'git merge --abort backs out completely.', 'Then git merge rescue.'],
        solution: ['git merge --abort', 'git merge rescue'],
      },
      {
        id: '3-3',
        title: 'Both Truths',
        briefing: 'The lab branch and main both added a discovery to discoveries.txt, on the same spot. Neither is wrong. Merge lab and keep all three lines: penicillin, then DNA, then ARPANET.',
        lesson: {
          title: 'Keeping both sides',
          text: [
            'Sometimes the right answer is both changes. Delete the markers and keep both sides\' lines.',
            'Here you can rebuild the file line by line with `>` for the first line and `>>` for the rest, or press "Keep both" in the Files panel.',
          ],
          cmds: [['echo "x" > file', 'First line (replaces the file)'], ['echo "y" >> file', 'Each extra line'], ['git add <file>', 'Mark resolved']],
        },
        setup: (g) => {
          bureau(g, { 'discoveries.txt': '1928: Penicillin' });
          run(g, 'git switch -c lab');
          commit(g, { 'discoveries.txt': '1928: Penicillin\n1969: ARPANET' }, 'Record ARPANET', 'Tanaka');
          run(g, 'git switch main');
          commit(g, { 'discoveries.txt': '1928: Penicillin\n1953: DNA double helix' }, 'Record the double helix');
          g.resetUsage();
        },
        objectives: [
          { label: 'Merge lab into main', test: (g) => g.isAncestor(g.s.branches.lab, g.s.branches.main) },
          { label: 'Keep all three discoveries, in date order', test: (g) => /^1928: Penicillin\n1953: DNA double helix\n1969: ARPANET$/.test((g.fileAt('main', 'discoveries.txt') || '').trim()) },
          clean,
        ],
        hints: ['git merge lab, then cat discoveries.txt.', 'echo "1928: Penicillin" > discoveries.txt, then >> for "1953: DNA double helix" and "1969: ARPANET".', 'git add discoveries.txt and git commit.'],
        solution: ['git merge lab', 'echo "1928: Penicillin" > discoveries.txt', 'echo "1953: DNA double helix" >> discoveries.txt', 'echo "1969: ARPANET" >> discoveries.txt', 'git add discoveries.txt', 'git commit'],
      },
      {
        id: '3-4',
        title: 'Ours and Theirs',
        briefing: 'The upgrade branch clashes with main in two files. Engineering says: keep our engine.txt, and take their fuel.txt. You do not need to retype anything.',
        lesson: {
          title: 'Picking one side',
          text: [
            'During a merge, "ours" is the branch you are on and "theirs" is the one coming in.',
            '`git checkout --ours <file>` keeps your version, `git checkout --theirs <file>` takes theirs. (Newer Git: `git restore --ours <file>`.) Then `git add` each file.',
          ],
          cmds: [['git checkout --ours <file>', 'Keep your side'], ['git checkout --theirs <file>', 'Take their side'], ['git add .', 'Mark everything resolved']],
        },
        setup: (g) => {
          bureau(g, { 'engine.txt': 'Engine: mark I', 'fuel.txt': 'Fuel: coal' });
          run(g, 'git switch -c upgrade');
          commit(g, { 'engine.txt': 'Engine: experimental warp coil', 'fuel.txt': 'Fuel: chroniton cells' }, 'Upgrade the ship', 'Lindqvist');
          run(g, 'git switch main');
          commit(g, { 'engine.txt': 'Engine: mark II (tested)', 'fuel.txt': 'Fuel: diesel' }, 'Service the ship');
          g.resetUsage();
        },
        objectives: [
          { label: 'Merge upgrade into main', test: (g) => g.isAncestor(g.s.branches.upgrade, g.s.branches.main) },
          { label: 'Keep our engine.txt', test: (g) => g.fileAt('main', 'engine.txt') === 'Engine: mark II (tested)' },
          { label: 'Take their fuel.txt', test: (g) => g.fileAt('main', 'fuel.txt') === 'Fuel: chroniton cells' },
          clean,
        ],
        hints: ['git merge upgrade gives two conflicts.', 'git checkout --ours engine.txt and git checkout --theirs fuel.txt.', 'git add . then git commit.'],
        solution: ['git merge upgrade', 'git checkout --ours engine.txt', 'git checkout --theirs fuel.txt', 'git add .', 'git commit'],
      },
      {
        id: '3-5',
        title: 'Paradox Storm',
        big: true,
        briefing: 'Two paradoxes at once. Merge alpha, where their crew.txt is right. Then merge beta: ship.txt must end up as Hull: titanium, patched (their material, our patch). No markers may survive.',
        lesson: {
          title: 'One conflict at a time',
          text: [
            'Finish one merge completely (resolve, add, commit) before you start the next.',
            'A file with leftover markers can still be committed by mistake, so `cat` it before you `git add` it.',
          ],
          cmds: [['git diff', 'During a conflict, shows the marked-up files'], ['git merge --continue', 'Same as git commit while merging']],
        },
        setup: (g) => {
          bureau(g, { 'crew.txt': 'Captain: Vega', 'ship.txt': 'Hull: steel' });
          run(g, 'git switch -c alpha');
          commit(g, { 'crew.txt': 'Captain: Vega Okafor' }, 'Full crew names', 'Okafor');
          run(g, 'git switch main', 'git switch -c beta');
          commit(g, { 'ship.txt': 'Hull: titanium' }, 'Titanium hull', 'Tanaka');
          run(g, 'git switch main');
          commit(g, { 'crew.txt': 'Captain: Vega (acting)', 'ship.txt': 'Hull: steel, patched' }, 'Patch the hull');
          g.resetUsage();
        },
        objectives: [
          { label: 'Merge alpha, keeping their crew.txt', test: (g) => g.isAncestor(g.s.branches.alpha, g.s.branches.main) && g.fileAt('main', 'crew.txt') === 'Captain: Vega Okafor' },
          { label: 'Merge beta: ship.txt is "Hull: titanium, patched"', test: (g) => g.isAncestor(g.s.branches.beta, g.s.branches.main) && (g.fileAt('main', 'ship.txt') || '').trim() === 'Hull: titanium, patched' },
          { label: 'No conflict markers anywhere', test: (g) => !Object.values(g.tree(g.s.branches.main)).some((c) => /^(<<<<<<<|=======|>>>>>>>)/m.test(c)) },
          clean,
        ],
        hints: ['git merge alpha, git checkout --theirs crew.txt, git add crew.txt, git commit.', 'git merge beta. Neither side is right on its own: write the file yourself.', 'echo "Hull: titanium, patched" > ship.txt, git add ship.txt, git commit.'],
        solution: ['git merge alpha', 'git checkout --theirs crew.txt', 'git add crew.txt', 'git commit', 'git merge beta', 'echo "Hull: titanium, patched" > ship.txt', 'git add ship.txt', 'git commit'],
      },
    ],
  },
  {
    id: 'undo',
    name: 'The Undo Engine',
    era: '1989 · Rewinding the clock',
    color: '#9DFF5C',
    blurb: 'Fixing mistakes: amend, reset (soft, mixed, hard), revert and the reflog.',
    levels: [
      {
        id: '4-1',
        title: 'Amend the Record',
        briefing: 'You just committed with a typo, "Calbrate the chronometer", and forgot to include chronometer.cfg. Fix the last commit instead of adding a new one.',
        lesson: {
          title: 'Amending the last commit',
          text: [
            '`git commit --amend` replaces the last commit with a new one that includes whatever is staged now. Add `-m` for a new message.',
            'The old commit does not change: Git makes a fresh one with a new id. Watch the old one fade into a ghost in the timeline.',
            'Only amend commits you have not shared yet.',
          ],
          cmds: [['git commit --amend -m "msg"', 'Redo the last commit with a new message'], ['git commit --amend --no-edit', 'Redo it, keep the message']],
        },
        setup: (g) => {
          bureau(g);
          commit(g, { 'chronometer.txt': 'Offset: +0.000s' }, 'Calbrate the chronometer');
          write(g, { 'chronometer.cfg': 'precision = atomic' });
          g.s.ctx = { count: g.count('HEAD'), typo: g.headId() };
        },
        objectives: [
          { label: 'Fix the message to "Calibrate the chronometer"', test: (g) => g.msgOf('main') === 'Calibrate the chronometer' },
          { label: 'Include chronometer.cfg in that commit', test: (g) => g.fileAt('main', 'chronometer.cfg') !== undefined },
          { label: 'Do not add an extra commit', test: (g) => g.count('main') === g.s.ctx.count && !g.isAncestor(g.s.ctx.typo, g.s.branches.main) },
        ],
        hints: ['First stage the forgotten file: git add chronometer.cfg', 'Then rewrite the last commit with --amend.', 'git commit --amend -m "Calibrate the chronometer"'],
        solution: ['git add chronometer.cfg', 'git commit --amend -m "Calibrate the chronometer"'],
      },
      {
        id: '4-2',
        title: 'Soft Landing',
        briefing: 'You built the time gate in three tiny commits: step 1, step 2, step 3. The Bureau wants one clean commit called Assemble the time gate. Fold them together without losing any work.',
        lesson: {
          title: 'git reset --soft',
          text: [
            '`git reset` moves your branch label back to an earlier commit. The flags decide what happens to the changes:',
            '`--soft` keeps them staged. `--mixed` (the default) keeps them in your files, unstaged. `--hard` throws them away.',
            'So `git reset --soft HEAD~3` then one `git commit` squashes three commits into one.',
          ],
          cmds: [['git reset --soft HEAD~3', 'Move back 3, keep changes staged'], ['git reset HEAD~1', 'Move back 1, keep changes unstaged'], ['git reset --hard HEAD~1', 'Move back 1, discard changes']],
        },
        setup: (g) => {
          bureau(g);
          g.s.ctx = { base: g.headId() };
          commit(g, { 'gate.txt': 'frame' }, 'step 1');
          commit(g, { 'gate.txt': 'frame + coils' }, 'step 2');
          commit(g, { 'gate.txt': 'frame + coils + crystal', 'gate.cfg': 'target = 1889' }, 'step 3');
        },
        objectives: [
          { label: 'main ends in one commit "Assemble the time gate"', test: (g) => g.msgOf('main') === 'Assemble the time gate' && g.tip('main~1') === g.s.ctx.base },
          { label: 'Keep all the work (gate.txt and gate.cfg)', test: (g) => g.fileAt('main', 'gate.txt') === 'frame + coils + crystal' && g.fileAt('main', 'gate.cfg') === 'target = 1889' },
          { label: 'No "step" commits left on main', test: (g) => !g.history('main').some((m) => /^step/.test(m)) },
          clean,
        ],
        hints: ['Three commits back from HEAD is HEAD~3.', 'git reset --soft HEAD~3 moves main back but keeps every change staged.', 'Then git commit -m "Assemble the time gate".'],
        solution: ['git reset --soft HEAD~3', 'git commit -m "Assemble the time gate"'],
      },
      {
        id: '4-3',
        title: 'Scorched Earth',
        briefing: 'The Revisionist made two commits on your main, "Erase 1969" and "Erase 1989", and left a mess in timeline.txt. None of it was shared. Wipe it all out: main must go back to "Secure the archive" with a clean folder.',
        lesson: {
          title: 'git reset --hard',
          text: [
            '`git reset --hard <commit>` moves your branch there and makes your files and staging area match it exactly. Uncommitted changes are destroyed.',
            'The commits you leave behind are not deleted at once. They become unreachable (ghosts in the timeline) and can be found in the reflog for a while.',
          ],
          cmds: [['git reset --hard HEAD~2', 'Drop the last two commits and all local changes'], ['git reset --hard <commit>', 'Jump the branch to any commit']],
        },
        setup: (g) => {
          bureau(g);
          commit(g, { 'archive.txt': 'sealed' }, 'Secure the archive');
          g.s.ctx = { good: g.headId() };
          commit(g, { 'timeline.txt': '1492: Columbus reaches the Americas\n1903: The Wright brothers fly' }, 'Erase 1969', 'Revisionist');
          commit(g, { 'wall.txt': '1989: nothing happened' }, 'Erase 1989', 'Revisionist');
          write(g, { 'timeline.txt': 'EVERYTHING IS FINE' });
        },
        objectives: [
          { label: 'main is back at "Secure the archive"', test: (g) => g.s.branches.main === g.s.ctx.good },
          { label: 'timeline.txt is whole again', test: (g) => g.s.work['timeline.txt'] === TIMELINE.join('\n') },
          clean,
        ],
        hints: ['The good commit is two back from HEAD.', 'You want to drop commits and the local mess: that is --hard.', 'git reset --hard HEAD~2'],
        solution: ['git reset --hard HEAD~2'],
      },
      {
        id: '4-4',
        title: 'Public Undo',
        briefing: 'A bad commit, "Delete the pyramids", is already in the shared history and other agents have built on top of it. Never rewrite shared history. Undo it with a new commit that reverses it.',
        lesson: {
          title: 'git revert',
          text: [
            '`git revert <commit>` creates a new commit that does the exact opposite of an old one. History is not rewritten, so it is safe on shared branches.',
            'Rule of thumb: reset for your own unpublished commits, revert for anything others already have.',
          ],
          cmds: [['git revert <commit>', 'Add a commit that undoes another'], ['git revert HEAD', 'Undo the last commit safely']],
        },
        setup: (g) => {
          bureau(g, { 'pyramids.txt': '2560 BC: Great Pyramid of Giza completed' });
          commit(g, { 'pyramids.txt': null }, 'Delete the pyramids', 'Revisionist');
          commit(g, { 'roads.txt': '312 BC: Appian Way built' }, 'Record Roman roads', 'Okafor');
          g.s.ctx = { count: g.count('HEAD'), tip: g.headId() };
          g.addRemote();
        },
        objectives: [
          { label: 'pyramids.txt is back', test: (g) => g.fileAt('main', 'pyramids.txt') === '2560 BC: Great Pyramid of Giza completed' },
          { label: 'Do it with a new commit (no rewriting)', test: (g) => g.isAncestor(g.s.ctx.tip, g.s.branches.main) && /^Revert/.test(g.msgOf('main') || '') },
          { label: 'Keep the Roman roads', test: (g) => g.fileAt('main', 'roads.txt') !== undefined },
        ],
        hints: ['git log --oneline: the bad commit is HEAD~1.', 'Click it in the timeline to paste its id, or just use HEAD~1.', 'git revert HEAD~1'],
        solution: ['git revert HEAD~1'],
      },
      {
        id: '4-5',
        title: 'Lost and Found',
        briefing: 'Disaster: someone ran a hard reset and the commit "Hide the formula" fell off main. No branch points to it any more. But Git remembers where HEAD has been. Find it and put a branch called recovered on it.',
        lesson: {
          title: 'The reflog',
          text: [
            '`git reflog` lists every place HEAD has pointed recently: commits, resets, switches. It is your safety net.',
            'Entries can be named `HEAD@{n}`. Once you have the id of a lost commit, `git branch <name> <id>` gives it a label again.',
            'In the timeline, unreachable commits show as faded ghosts. Click one to paste its id.',
          ],
          cmds: [['git reflog', 'Where HEAD has been'], ['git branch <name> <commit>', 'Put a branch on any commit'], ['git show HEAD@{2}', 'Look at an old position']],
        },
        setup: (g) => {
          bureau(g);
          commit(g, { 'formula.txt': 'Chroniton = Tachyon x Coffee' }, 'Hide the formula');
          run(g, 'git reset --hard HEAD~1');
          commit(g, { 'notes.txt': 'Meeting at noon' }, 'Write meeting notes');
          g.s.ctx = { main: g.headId() };
          g.resetUsage();
        },
        objectives: [
          { label: 'Look in the reflog', test: (g) => g.used('reflog') },
          { label: 'Branch recovered points at "Hide the formula"', test: (g) => g.msgOf('recovered') === 'Hide the formula' },
          { label: 'Leave main where it is', test: (g) => g.s.branches.main === g.s.ctx.main },
        ],
        hints: ['git reflog shows a "commit: Hide the formula" line.', 'Its id is on that line. You can also click the ghost commit in the timeline.', 'git branch recovered <that id>'],
        solution: ['git reflog', 'git branch recovered {Hide the formula}'],
      },
      {
        id: '4-6',
        title: 'Damage Control',
        big: true,
        briefing: 'Three problems. The shared commit "Remove the Rosetta Stone" must be undone safely. Your last commit, "junk: test", was never shared and must vanish. And a staged leak.txt must not survive. Keep "Add Sphinx notes".',
        lesson: {
          title: 'Choosing the right undo',
          text: [
            'Not shared and unwanted: `git reset`. Shared: `git revert`. Staged by mistake: `git restore --staged`, or a hard reset that drops it.',
            'Order matters: reset the local junk away first, then add the revert on top.',
          ],
          cmds: [['git reset --hard HEAD~1', 'Drop the local junk'], ['git revert <commit>', 'Undo a shared commit']],
        },
        setup: (g) => {
          bureau(g, { 'rosetta.txt': '196 BC: Rosetta Stone carved' });
          commit(g, { 'rosetta.txt': null }, 'Remove the Rosetta Stone', 'Revisionist');
          commit(g, { 'sphinx.txt': 'Nose: missing since the 1300s' }, 'Add Sphinx notes', 'Tanaka');
          g.addRemote();
          commit(g, { 'junk.txt': 'asdf' }, 'junk: test');
          write(g, { 'leak.txt': 'Bureau passwords' });
          run(g, 'git add leak.txt');
        },
        objectives: [
          { label: 'Remove "junk: test" from main', test: (g) => !g.has('main', 'junk: test') },
          { label: 'Revert "Remove the Rosetta Stone"', test: (g) => g.has('main', 'Remove the Rosetta Stone') && g.fileAt('main', 'rosetta.txt') === '196 BC: Rosetta Stone carved' && g.history('main').some((m) => /^Revert/.test(m)) },
          { label: 'Keep "Add Sphinx notes"', test: (g) => g.fileAt('main', 'sphinx.txt') !== undefined },
          { label: 'leak.txt is gone', test: (g) => g.s.index['leak.txt'] === undefined && g.s.work['leak.txt'] === undefined },
          clean,
        ],
        hints: ['git reset --hard HEAD~1 drops "junk: test" and the staged leak.txt in one go.', 'The Rosetta commit is shared, so revert it.', 'git revert <id of "Remove the Rosetta Stone"> (click it in the timeline).'],
        solution: ['git reset --hard HEAD~1', 'git revert {Remove the Rosetta Stone}'],
      },
    ],
  },
];
