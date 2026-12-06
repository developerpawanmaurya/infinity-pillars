// Chapters 5 to 7: rewriting history, remotes, and the hunt for the Revisionist.
import { run, commit, write, bureau } from './setup.js';

const clean = { label: 'Leave the working tree clean', test: (g) => g.isClean() };
const onMain = { label: 'End on the main branch', test: (g) => g.onBranch() === 'main' };

function linearMain(g, n, prefix = 'Entry') {
  bureau(g);
  for (let i = 1; i <= n; i += 1) commit(g, { [`log-${i}.txt`]: `${prefix} ${i}` }, `${prefix} ${i}`);
}

export const CHAPTERS_B = [
  {
    id: 'rewrite',
    name: 'Rewriting History',
    era: '1889 · The Exposition Universelle',
    color: '#7A3F9E',
    blurb: 'Relative refs, detached HEAD, rebase, cherry-pick and interactive rebase.',
    levels: [
      {
        id: '5-1',
        title: 'Relative Coordinates',
        briefing: 'Time travellers navigate by relative coordinates. Visit the commit five steps back from main (you will be in detached HEAD, floating between branches), return to main, then plant a branch called checkpoint exactly three commits back from main.',
        lesson: {
          title: 'HEAD~n, ^ and detached HEAD',
          text: [
            '`HEAD~3` means three commits back along the first parent. `main^` is the parent of main, `main^^` two back. `^2` picks a merge commit\'s second parent.',
            'Checking out a commit instead of a branch puts you in "detached HEAD": you are on no branch. You can look around, then `git switch main` to come home.',
            '`git branch <name> <where>` creates a branch anywhere, without moving you.',
          ],
          cmds: [['git checkout main~5', 'Visit a commit (detached HEAD)'], ['git branch <name> main~3', 'Create a branch at a past commit'], ['git rev-parse HEAD~2', 'Print the id a ref points to']],
        },
        setup: (g) => { linearMain(g, 6, 'Expo day'); },
        objectives: [
          { label: 'Visit main~5 in detached HEAD', test: (g) => g.s.reflog.slice(g.s.mark || 0).some((r) => r.id === g.tip('main~5') && /checkout/.test(r.msg)) },
          { label: 'Plant checkpoint at main~3', test: (g) => !!g.s.branches.checkpoint && g.s.branches.checkpoint === g.tip('main~3') },
          onMain,
        ],
        hints: ['git checkout main~5 detaches HEAD on that commit. The timeline shows HEAD floating there.', 'git switch main brings you home.', 'git branch checkpoint main~3'],
        solution: ['git checkout main~5', 'git switch main', 'git branch checkpoint main~3'],
      },
      {
        id: '5-2',
        title: 'Move the Flags',
        briefing: 'Two signal flags are planted in the wrong era. Move the beacon branch to the commit just before main, and the relay branch onto main itself. Stay on main the whole time.',
        lesson: {
          title: 'Forcing a branch to move',
          text: [
            'A branch is only a pointer, so you can move it. `git branch -f <name> <commit>` forces an existing branch to point somewhere else.',
            'You cannot force-move the branch you are standing on this way. Use reset for that.',
          ],
          cmds: [['git branch -f <name> <commit>', 'Move a branch'], ['git branch -v', 'Branches with their commits']],
        },
        setup: (g) => {
          linearMain(g, 4, 'Expo day');
          run(g, 'git branch beacon HEAD~3', 'git switch -c relay HEAD~2');
          commit(g, { 'stray.txt': 'lost' }, 'Stray experiment');
          run(g, 'git switch main');
        },
        objectives: [
          { label: 'beacon points at main^ (one before main)', test: (g) => g.s.branches.beacon === g.tip('main^') },
          { label: 'relay points at main', test: (g) => g.s.branches.relay === g.s.branches.main },
          onMain,
        ],
        hints: ['You can name the target with main^ or HEAD~1.', 'git branch -f beacon main^', 'git branch -f relay main'],
        solution: ['git branch -f beacon main^', 'git branch -f relay main'],
      },
      {
        id: '5-3',
        title: 'Straighten the Timeline',
        briefing: 'The expedition branch started two days ago, and main moved on since. The Bureau wants a straight line, not a merge knot. Replay expedition on top of main, then fast-forward main to it.',
        lesson: {
          title: 'git rebase',
          text: [
            '`git rebase main` (while on a feature branch) lifts your branch\'s commits off and replays them, one by one, on top of main. The result looks as if you had started from the latest main.',
            'The replayed commits are new commits with new ids. The originals become ghosts.',
            'After the rebase, main is directly behind your branch, so merging is a fast-forward and history stays linear.',
          ],
          cmds: [['git rebase <base>', 'Replay the current branch onto base'], ['git rebase --abort', 'Give up and go back']],
        },
        setup: (g) => {
          bureau(g);
          run(g, 'git switch -c expedition');
          commit(g, { 'tower.txt': 'Eiffel Tower: 300 m' }, 'Measure the tower', 'Moreau');
          commit(g, { 'gallery.txt': 'Galerie des machines: open' }, 'Survey the gallery', 'Moreau');
          run(g, 'git switch main');
          commit(g, { 'tickets.txt': '32 million visitors' }, 'Count the visitors');
          commit(g, { 'press.txt': 'Le Figaro: magnifique' }, 'File the press clippings');
          g.resetUsage();
        },
        objectives: [
          { label: 'Rebase expedition onto main', test: (g) => g.used('rebase') && g.isAncestor(g.idOf('File the press clippings'), g.s.branches.expedition) },
          { label: 'main has every commit, in one straight line', test: (g) => g.linear('main') && g.has('main', 'Measure the tower') && g.has('main', 'Survey the gallery') && g.has('main', 'File the press clippings') },
          { label: 'main and expedition point at the same commit', test: (g) => g.s.branches.main === g.s.branches.expedition },
          onMain,
        ],
        hints: ['git switch expedition first.', 'git rebase main replays your two commits on top of main.', 'git switch main, then git merge expedition (a fast-forward).'],
        solution: ['git switch expedition', 'git rebase main', 'git switch main', 'git merge expedition'],
      },
      {
        id: '5-4',
        title: 'Cherry-Pick the Cure',
        briefing: 'The lab branch is a mess, but one commit in it is gold: "Cure the time-flu". Bring that one commit to main. Nothing else from lab may follow it.',
        lesson: {
          title: 'git cherry-pick',
          text: [
            '`git cherry-pick <commit>` copies one commit\'s change onto where you are, as a new commit.',
            'You can pick several at once: `git cherry-pick a b c`.',
          ],
          cmds: [['git cherry-pick <commit>', 'Copy a commit here'], ['git log lab --oneline', 'List another branch\'s commits']],
        },
        setup: (g) => {
          bureau(g);
          run(g, 'git switch -c lab');
          commit(g, { 'theory.txt': 'Time is a flat circle' }, 'Wild theory', 'Tanaka');
          commit(g, { 'cure.txt': 'Two drops of chroniton serum' }, 'Cure the time-flu', 'Tanaka');
          commit(g, { 'lab.txt': 'BOOM' }, 'Explode the lab', 'Tanaka');
          run(g, 'git switch main');
          g.resetUsage();
        },
        objectives: [
          { label: 'main has the cure', test: (g) => g.fileAt('main', 'cure.txt') !== undefined && g.has('main', 'Cure the time-flu') },
          { label: 'Nothing else from lab', test: (g) => !g.has('main', 'Wild theory') && !g.has('main', 'Explode the lab') },
          onMain,
        ],
        hints: ['git log lab --oneline lists lab\'s commits with their ids.', 'Click "Cure the time-flu" in the timeline to paste its id.', 'git cherry-pick <id>'],
        solution: ['git cherry-pick {Cure the time-flu}'],
      },
      {
        id: '5-5',
        title: 'Squash the Noise',
        briefing: 'Your last four commits read "Start the gate", "wip", "fix typo", "wip again". Embarrassing. Turn them into one commit called Build the time gate, right on top of "Found the Bureau".',
        lesson: {
          title: 'Interactive rebase',
          text: [
            '`git rebase -i HEAD~4` opens a plan for your last four commits. For each one, choose:',
            'pick (keep it), reword (keep it, new message), squash (melt it into the commit above, you can edit the message), fixup (melt it in, keep the message above), drop (delete it). You can also reorder lines.',
            'Here the plan opens in a visual editor. Press Start rebase when it is ready.',
          ],
          cmds: [['git rebase -i HEAD~4', 'Rewrite the last 4 commits'], ['squash / fixup', 'Fold a commit into the one before'], ['reword', 'Change a message']],
        },
        setup: (g) => {
          bureau(g);
          commit(g, { 'gate.txt': 'ring' }, 'Start the gate');
          commit(g, { 'gate.txt': 'ring + core' }, 'wip');
          commit(g, { 'gate.txt': 'ring + core + crystal', 'notes.txt': 'crystal from 1889' }, 'fix typo');
          commit(g, { 'gate.txt': 'ring + core + crystal + dial' }, 'wip again');
          g.s.ctx = { base: g.tip('HEAD~4') };
        },
        objectives: [
          { label: 'One commit "Build the time gate" on top of "Found the Bureau"', test: (g) => g.msgOf('main') === 'Build the time gate' && g.tip('main~1') === g.s.ctx.base },
          { label: 'Keep the finished gate', test: (g) => g.fileAt('main', 'gate.txt') === 'ring + core + crystal + dial' && g.fileAt('main', 'notes.txt') !== undefined },
          onMain,
        ],
        hints: ['git rebase -i HEAD~4 opens the plan.', 'Keep the first line as pick (and reword it), set the other three to squash or fixup.', 'Give the result the message Build the time gate, then Start rebase.'],
        solution: [{ cmd: 'git rebase -i HEAD~4', plan: [{ msg: 'Start the gate', action: 'reword', newMsg: 'Build the time gate' }, { msg: 'wip', action: 'fixup' }, { msg: 'fix typo', action: 'fixup' }, { msg: 'wip again', action: 'fixup' }] }],
      },
      {
        id: '5-6',
        title: 'Drop the Saboteur',
        briefing: 'The mission plan on main is out of order, and the Revisionist hid a commit called "Revisionist backdoor" in it. Reorder the last four commits to Plot course, Fuel up, Launch (oldest to newest), and drop the backdoor.',
        lesson: {
          title: 'Reorder and drop',
          text: [
            'In an interactive rebase, the plan runs top to bottom: the first line becomes the oldest commit. Move lines to reorder history.',
            'Set a line to drop to erase that commit and its change.',
          ],
          cmds: [['git rebase -i HEAD~4', 'Open the plan'], ['drop', 'Remove a commit from history']],
        },
        setup: (g) => {
          bureau(g);
          commit(g, { 'launch.txt': 'T-minus 0' }, 'Launch');
          commit(g, { 'course.txt': 'Heading: 1889, Paris' }, 'Plot course');
          commit(g, { 'backdoor.txt': 'open sesame' }, 'Revisionist backdoor', 'Revisionist');
          commit(g, { 'fuel.txt': 'Tanks full' }, 'Fuel up');
          g.s.ctx = { base: g.tip('HEAD~4') };
        },
        objectives: [
          { label: 'Order is Plot course, Fuel up, Launch', test: (g) => g.chain('main').slice(0, 3).join('|') === 'Launch|Fuel up|Plot course' && g.tip('main~3') === g.s.ctx.base },
          { label: 'The backdoor is gone', test: (g) => !g.has('main', 'Revisionist backdoor') && g.fileAt('main', 'backdoor.txt') === undefined },
          onMain,
        ],
        hints: ['git rebase -i HEAD~4', 'Move "Launch" to the bottom of the plan (the newest), and set the backdoor to drop.', 'Top to bottom: Plot course, Fuel up, Launch. Backdoor: drop.'],
        solution: [{ cmd: 'git rebase -i HEAD~4', plan: [{ msg: 'Plot course', action: 'pick' }, { msg: 'Fuel up', action: 'pick' }, { msg: 'Launch', action: 'pick' }, { msg: 'Revisionist backdoor', action: 'drop' }] }],
      },
      {
        id: '5-7',
        title: 'Rebase Through the Storm',
        big: true,
        briefing: 'Rebase the restoration branch onto main. One of its commits clashes with main in timeline.txt. When the rebase stops, the true line is 1889: The Eiffel Tower opens. Finish the rebase, then bring main up to restoration.',
        lesson: {
          title: 'Conflicts during a rebase',
          text: [
            'A rebase replays commits one at a time, so it can stop on any of them with a conflict.',
            'Fix the file, `git add` it, then `git rebase --continue` (not commit). `git rebase --skip` drops the commit being replayed, `git rebase --abort` gives up.',
          ],
          cmds: [['git rebase --continue', 'Carry on after resolving'], ['git rebase --skip', 'Drop the stuck commit'], ['git rebase --abort', 'Undo the whole rebase']],
        },
        setup: (g) => {
          bureau(g, { 'timeline.txt': '1889: A tower is built' });
          run(g, 'git switch -c restoration');
          commit(g, { 'timeline.txt': '1889: The Eiffel Tower opens to the public' }, 'Restore the tower entry', 'Okafor');
          commit(g, { 'lights.txt': '20,000 gas lamps' }, 'Restore the lights', 'Okafor');
          run(g, 'git switch main');
          commit(g, { 'timeline.txt': '1889: The Eiffel Tower opens' }, 'Name the tower');
          g.resetUsage();
        },
        objectives: [
          { label: 'restoration is rebased onto main', test: (g) => !g.s.op && g.isAncestor(g.idOf('Name the tower'), g.s.branches.restoration) && g.linear('restoration') },
          { label: 'timeline.txt says 1889: The Eiffel Tower opens', test: (g) => (g.fileAt('restoration', 'timeline.txt') || '').trim() === '1889: The Eiffel Tower opens' },
          { label: 'main includes the restored lights, in a straight line', test: (g) => g.has('main', 'Restore the lights') && g.linear('main') },
          onMain,
          clean,
        ],
        hints: ['git switch restoration, then git rebase main. It stops on "Restore the tower entry".', 'echo "1889: The Eiffel Tower opens" > timeline.txt, git add timeline.txt, git rebase --continue.', 'git switch main, git merge restoration.'],
        solution: ['git switch restoration', 'git rebase main', 'echo "1889: The Eiffel Tower opens" > timeline.txt', 'git add timeline.txt', 'git rebase --continue', 'git switch main', 'git merge restoration'],
      },
    ],
  },
  {
    id: 'remote',
    name: 'Parallel Worlds',
    era: '2001 · Bureau Central comes online',
    color: '#EE6A1B',
    blurb: 'Working with others: fetch, pull, push, rejected pushes, tracking and force-with-lease.',
    levels: [
      {
        id: '6-1',
        title: 'Sync with Central',
        briefing: 'Your repository is a copy of Bureau Central (the remote called origin). Agent Okafor pushed two new commits there overnight. Bring them into your main.',
        lesson: {
          title: 'Remotes, fetch and pull',
          text: [
            'A remote is another copy of the repository, usually on a server. `origin` is the usual name.',
            '`git fetch` downloads new commits and moves remote-tracking labels like origin/main. It never touches your own branches.',
            '`git pull` is fetch plus merge: it brings origin/main into your branch. The right-hand Origin panel shows what the server has.',
          ],
          cmds: [['git fetch', 'Download new commits'], ['git pull', 'Fetch and merge'], ['git status', 'Ahead/behind your upstream']],
        },
        setup: (g) => {
          bureau(g);
          g.addRemote();
          g.remoteCommit('main', 'Log the Y2K non-event', { 'y2k.txt': '2000: Nothing broke' });
          g.remoteCommit('main', 'Archive the first wiki', { 'wiki.txt': '2001: An encyclopedia anyone can edit' });
        },
        objectives: [
          { label: 'main has Okafor\'s two commits', test: (g) => g.has('main', 'Log the Y2K non-event') && g.has('main', 'Archive the first wiki') },
          { label: 'main matches origin/main', test: (g) => g.s.branches.main === g.remoteTip('main') },
          clean,
        ],
        hints: ['git fetch first if you want to look before you merge (git log origin/main).', 'git pull does fetch and merge in one go.', 'Your main has nothing new, so it is a fast-forward.'],
        solution: ['git pull'],
      },
      {
        id: '6-2',
        title: 'File Your Report',
        briefing: 'Central needs your field report. Write report.txt with what you saw in 1908, commit it, and push it to origin.',
        lesson: {
          title: 'git push',
          text: [
            '`git push` sends your branch\'s new commits to its upstream on the remote, and moves the remote branch forward.',
            'Watch the Origin panel: your commit appears on the server.',
          ],
          cmds: [['git push', 'Upload commits to the upstream'], ['git push origin main', 'Name the remote and branch']],
        },
        setup: (g) => { bureau(g); g.addRemote(); },
        objectives: [
          { label: 'Commit report.txt', test: (g) => g.fileAt('main', 'report.txt') !== undefined },
          { label: 'Push it to origin', test: (g) => g.remoteTip('main') && g.tree(g.remoteTip('main'))['report.txt'] !== undefined },
          clean,
        ],
        hints: ['echo "1908: air burst over Tunguska" > report.txt', 'git add report.txt and git commit -m "Field report".', 'git push'],
        solution: ['echo "1908: air burst over Tunguska" > report.txt', 'git add report.txt', 'git commit -m "Field report"', 'git push'],
      },
      {
        id: '6-3',
        title: 'Rejected!',
        briefing: 'You committed a fix, but while you worked, Agent Lindqvist pushed to Central too. Your push will bounce. Get her work, combine it with yours, and push again.',
        lesson: {
          title: 'When a push is rejected',
          text: [
            'Git refuses a push that would throw away commits on the server ("rejected, fetch first"). This protects other people\'s work.',
            'The fix: `git pull` to bring their commits in (this makes a merge commit), then `git push`.',
          ],
          cmds: [['git pull', 'Merge the remote work in'], ['git push', 'Try again']],
        },
        setup: (g) => {
          bureau(g);
          g.addRemote();
          commit(g, { 'clock.txt': 'Synced to atomic time' }, 'Sync the clocks');
          g.remoteCommit('main', 'Repair the radio', { 'radio.txt': 'Static gone' }, 'Lindqvist');
        },
        objectives: [
          { label: 'Central has your commit', test: (g) => g.remoteHistory('main').includes('Sync the clocks') },
          { label: 'Central still has Lindqvist\'s commit', test: (g) => g.remoteHistory('main').includes('Repair the radio') },
          { label: 'Your main matches Central', test: (g) => g.s.branches.main === g.remoteTip('main') },
          clean,
        ],
        hints: ['Try git push and read the error.', 'git pull brings Lindqvist\'s commit in with a merge.', 'Then git push.'],
        solution: ['git pull', 'git push'],
      },
      {
        id: '6-4',
        title: 'Keep It Linear',
        briefing: 'Same situation as before, but Central has a new rule: no merge commits on main. Get Tanaka\'s work under yours with a rebase, then push.',
        lesson: {
          title: 'git pull --rebase',
          text: [
            '`git pull --rebase` fetches, then replays your local commits on top of the remote branch instead of merging. History stays one straight line.',
            'Because your commits get new ids, only do this with commits you have not pushed yet.',
          ],
          cmds: [['git pull --rebase', 'Fetch, then rebase onto the remote'], ['git log --oneline', 'Check the line is straight']],
        },
        setup: (g) => {
          bureau(g);
          g.addRemote();
          commit(g, { 'map.txt': 'New route to 2001' }, 'Chart a route to 2001');
          g.remoteCommit('main', 'Update the codebook', { 'codes.txt': 'Phrase of the day: tempus fugit' }, 'Tanaka');
        },
        objectives: [
          { label: 'Central has both commits', test: (g) => g.remoteHistory('main').includes('Chart a route to 2001') && g.remoteHistory('main').includes('Update the codebook') },
          { label: 'No merge commits on Central\'s main', test: (g) => g.remoteTip('main') && g.linear(g.remoteTip('main')) },
          { label: 'Your main matches Central', test: (g) => g.s.branches.main === g.remoteTip('main') },
        ],
        hints: ['A plain git pull would create a merge commit.', 'git pull --rebase puts your commit on top of Tanaka\'s.', 'Then git push.'],
        solution: ['git pull --rebase', 'git push'],
      },
      {
        id: '6-5',
        title: 'Open a New Front',
        briefing: 'Start a new line of investigation on a branch called recon, commit your notes in recon.txt, and publish the branch to Central so the team can follow it. Set it to track origin/recon.',
        lesson: {
          title: 'Publishing a branch',
          text: [
            'A new local branch has no upstream yet, so a bare `git push` does not know where to go.',
            '`git push -u origin recon` creates recon on the server and remembers it as the upstream, so later a plain `git push` or `git pull` just works.',
          ],
          cmds: [['git push -u origin <branch>', 'Publish and track'], ['git branch -vv', 'See branches']],
        },
        setup: (g) => { bureau(g); g.addRemote(); },
        objectives: [
          { label: 'Commit recon.txt on a branch called recon', test: (g) => g.fileAt('recon', 'recon.txt') !== undefined },
          { label: 'Central has recon', test: (g) => !!g.remoteTip('recon') && g.remoteTip('recon') === g.s.branches.recon },
          { label: 'recon tracks origin/recon', test: (g) => g.s.upstream.recon === 'origin/recon' },
        ],
        hints: ['git switch -c recon', 'echo "Signal source: Atlantis" > recon.txt, add and commit.', 'git push -u origin recon'],
        solution: ['git switch -c recon', 'echo "Signal source: Atlantis" > recon.txt', 'git add recon.txt', 'git commit -m "Recon notes"', 'git push -u origin recon'],
      },
      {
        id: '6-6',
        title: 'Force with Care',
        briefing: 'You pushed your own branch, survey, with a typo: "Surveey the ruins". Nobody else uses survey. Fix the message and update Central. A plain push will be rejected, because you rewrote history: use the safe kind of force.',
        lesson: {
          title: 'Force-pushing safely',
          text: [
            'After amend or rebase, your branch and the server disagree about history, so push is rejected.',
            '`git push --force` overwrites the server no matter what, which can destroy a teammate\'s work.',
            '`git push --force-with-lease` only overwrites if the server is still where you last saw it. Prefer it every time.',
          ],
          cmds: [['git commit --amend -m "msg"', 'Fix the message'], ['git push --force-with-lease', 'Overwrite only your own last push']],
        },
        setup: (g) => {
          bureau(g);
          run(g, 'git switch -c survey');
          commit(g, { 'ruins.txt': 'Pompeii, 79 AD' }, 'Surveey the ruins');
          g.addRemote();
        },
        objectives: [
          { label: 'The commit says "Survey the ruins"', test: (g) => g.msgOf('survey') === 'Survey the ruins' },
          { label: 'Central\'s survey matches yours', test: (g) => g.remoteTip('survey') === g.s.branches.survey },
          { label: 'The typo is gone from Central', test: (g) => !g.remoteHistory('survey').includes('Surveey the ruins') },
        ],
        hints: ['git commit --amend -m "Survey the ruins"', 'git push will be rejected now. That is expected.', 'git push --force-with-lease'],
        solution: ['git commit --amend -m "Survey the ruins"', 'git push --force-with-lease'],
      },
      {
        id: '6-7',
        title: 'Central Command',
        big: true,
        briefing: 'Release day. Central\'s main moved since you last synced, and you have a local commit on main. Get main up to date without a merge commit and push it. Tag that main as v2.0 and push the tag. Finally publish your relay branch, tracking origin/relay.',
        lesson: {
          title: 'Tags travel separately',
          text: [
            '`git tag v2.0` marks the current commit with a permanent name. Tags are not pushed with branches: `git push origin v2.0` (or `git push --tags`) sends them.',
          ],
          cmds: [['git tag <name>', 'Tag the current commit'], ['git push origin <tag>', 'Publish a tag'], ['git push --tags', 'Publish all tags']],
        },
        setup: (g) => {
          bureau(g);
          g.addRemote();
          run(g, 'git switch -c relay');
          commit(g, { 'relay.txt': 'Relay station: 2001' }, 'Build the relay');
          run(g, 'git switch main');
          commit(g, { 'release.txt': 'v2.0 notes' }, 'Write release notes');
          g.remoteCommit('main', 'Patch the firewall', { 'firewall.txt': 'Revisionist blocked' }, 'Okafor');
        },
        objectives: [
          { label: 'Central\'s main has both commits, with no merge', test: (g) => g.remoteHistory('main').includes('Write release notes') && g.remoteHistory('main').includes('Patch the firewall') && g.linear(g.remoteTip('main')) },
          { label: 'Tag v2.0 on that main, pushed to Central', test: (g) => g.s.remote.tags['v2.0'] && g.s.remote.tags['v2.0'] === g.remoteTip('main') },
          { label: 'Publish relay, tracking origin/relay', test: (g) => g.remoteTip('relay') === g.s.branches.relay && g.s.upstream.relay === 'origin/relay' },
        ],
        hints: ['git pull --rebase, then git push.', 'git tag v2.0, then git push origin v2.0.', 'git push -u origin relay (you do not need to switch to it).'],
        solution: ['git pull --rebase', 'git push', 'git tag v2.0', 'git push origin v2.0', 'git push -u origin relay'],
      },
    ],
  },
  {
    id: 'revisionist',
    name: 'The Revisionist',
    era: '2087 · Bureau headquarters',
    color: '#C21A6B',
    blurb: 'Stash, tags, bisect, rebase --onto, and the final repair of the Prime Timeline.',
    levels: [
      {
        id: '7-1',
        title: 'Pocket Dimension',
        briefing: 'You are halfway through tuning engine.txt on the engine branch when the alarm on main sounds: alarm.txt says OFF and must say ON. Your half-done work cannot come along and is not ready to commit. Park it, fix main, then come back and pick up exactly where you left off.',
        lesson: {
          title: 'git stash',
          text: [
            '`git stash` saves your uncommitted changes in a pocket and cleans your folder, so you can switch branches.',
            '`git stash pop` brings the latest stash back and removes it from the pocket. `git stash list` shows what is in there.',
          ],
          cmds: [['git stash', 'Park uncommitted changes'], ['git stash pop', 'Bring them back'], ['git stash list', 'See parked changes']],
        },
        setup: (g) => {
          bureau(g, { 'alarm.txt': 'ALARM: OFF', 'engine.txt': 'Engine: idle' });
          run(g, 'git switch -c engine');
          commit(g, { 'engine.txt': 'Engine: warming up' }, 'Warm up the engine');
          write(g, { 'engine.txt': 'Engine: warming up\nThrottle: 40% (testing)' });
          g.resetUsage();
        },
        objectives: [
          { label: 'main has a commit setting alarm.txt to ALARM: ON', test: (g) => g.fileAt('main', 'alarm.txt') === 'ALARM: ON' },
          { label: 'Back on engine with your unfinished change', test: (g) => g.onBranch() === 'engine' && g.s.work['engine.txt'] === 'Engine: warming up\nThrottle: 40% (testing)' && g.fileAt('engine', 'engine.txt') === 'Engine: warming up' },
          { label: 'The stash is empty again', test: (g) => g.used('stash') && g.s.stash.length === 0 },
        ],
        hints: ['git switch main is refused while engine.txt has changes. git stash parks them.', 'git switch main, echo "ALARM: ON" > alarm.txt, git commit -am "Turn the alarm on".', 'git switch engine, then git stash pop.'],
        solution: ['git stash', 'git switch main', 'echo "ALARM: ON" > alarm.txt', 'git commit -am "Turn the alarm on"', 'git switch engine', 'git stash pop'],
      },
      {
        id: '7-2',
        title: 'Anchor Points',
        briefing: 'Mark two moments so nobody can lose them: tag the commit "Launch Bureau v1" as v1.0, and the current main as v2.0.',
        lesson: {
          title: 'Tags',
          text: [
            'A tag is a label that never moves, perfect for releases. `git tag v1.0 <commit>` tags any commit, `git tag v2.0` tags where you are.',
            '`git tag -a v2.0 -m "notes"` makes an annotated tag with a message.',
          ],
          cmds: [['git tag <name> [commit]', 'Create a tag'], ['git tag', 'List tags'], ['git tag -d <name>', 'Delete a tag']],
        },
        setup: (g) => {
          bureau(g);
          commit(g, { 'v1.txt': 'Bureau v1' }, 'Launch Bureau v1');
          commit(g, { 'fix.txt': 'patched' }, 'Patch the portal');
          commit(g, { 'v2.txt': 'Bureau v2' }, 'Launch Bureau v2');
        },
        objectives: [
          { label: 'v1.0 is on "Launch Bureau v1"', test: (g) => g.msgOf('v1.0') === 'Launch Bureau v1' && !!g.s.tags['v1.0'] },
          { label: 'v2.0 is on main', test: (g) => g.s.tags['v2.0'] === g.s.branches.main },
        ],
        hints: ['"Launch Bureau v1" is main~2.', 'git tag v1.0 main~2', 'git tag v2.0'],
        solution: ['git tag v1.0 main~2', 'git tag v2.0'],
      },
      {
        id: '7-3',
        title: 'Hunt the Paradox',
        briefing: 'core.txt now contains the word PARADOX, and the core is unstable. It was fine at "Found the Bureau", fifteen commits ago, and nobody knows which commit broke it. Let Git binary-search for you. Tag the first bad commit paradox, then end the search.',
        lesson: {
          title: 'git bisect',
          text: [
            '`git bisect start`, then `git bisect bad` (the current commit is broken) and `git bisect good <commit>` (one that worked).',
            'Git checks out a commit halfway between. Test it (here: `cat core.txt`), then say `git bisect good` or `git bisect bad`. Each answer halves the suspects, until Git names the first bad commit.',
            '`git bisect reset` takes you back to where you started.',
          ],
          cmds: [['git bisect start', 'Begin'], ['git bisect good|bad', 'Judge the current commit'], ['git bisect reset', 'Stop and go home']],
        },
        setup: (g) => {
          bureau(g, { 'core.txt': 'Core: stable' });
          const names = ['Polish the dials', 'Tune the flux', 'Oil the gears', 'Rewire the console', 'Paint the hull', 'Calibrate the lens', 'Update the manual', 'Swap the fuses', 'Clean the vents', 'Reboot the oracle', 'Align the mirrors', 'Test the siren', 'Refill the coolant', 'Sort the archive', 'Sweep the hangar'];
          names.forEach((n, i) => {
            const files = { [`task-${i + 1}.txt`]: n };
            if (i === 9) files['core.txt'] = 'Core: stable\nPARADOX';
            commit(g, files, n, ['Okafor', 'Tanaka', 'Moreau', 'Lindqvist'][i % 4]);
          });
        },
        objectives: [
          { label: 'Tag the first bad commit as paradox', test: (g) => g.msgOf('paradox') === 'Reboot the oracle' && !!g.s.tags.paradox },
          { label: 'Use git bisect to find it', test: (g) => g.used('bisect') },
          { label: 'End the bisect, back on main', test: (g) => !g.s.bisect && g.onBranch() === 'main' },
        ],
        hints: ['git bisect start, git bisect bad, git bisect good main~15', 'At each stop: cat core.txt. PARADOX present means git bisect bad, otherwise git bisect good.', 'When Git names the culprit: git tag paradox <id>, then git bisect reset.'],
        par: 9,
        solution: ['git bisect start', 'git bisect bad', 'git bisect good main~15', { repeat: (g) => (g.s.bisect && !g.s.bisect.found ? (/PARADOX/.test(g.s.work['core.txt'] || '') ? 'git bisect bad' : 'git bisect good') : null) }, { dyn: (g) => `git tag paradox ${g.s.bisect.found}` }, 'git bisect reset'],
      },
      {
        id: '7-4',
        title: 'Graft',
        briefing: 'Your sidequest branch was started from detour, a branch that will never ship. Move only sidequest\'s own two commits onto main, leaving detour\'s commits behind.',
        lesson: {
          title: 'git rebase --onto',
          text: [
            '`git rebase --onto <newbase> <oldbase> <branch>` takes the commits of branch that come after oldbase, and replays them onto newbase.',
            'It is how you transplant a branch that grew from the wrong place.',
          ],
          cmds: [['git rebase --onto main detour sidequest', 'Move sidequest\'s own commits onto main']],
        },
        setup: (g) => {
          bureau(g);
          run(g, 'git switch -c detour');
          commit(g, { 'detour.txt': 'scenic route' }, 'Take the scenic route');
          run(g, 'git switch -c sidequest');
          commit(g, { 'relic.txt': 'Found the relic' }, 'Find the relic');
          commit(g, { 'map.txt': 'Relic room mapped' }, 'Map the relic room');
          run(g, 'git switch main');
          commit(g, { 'hq.txt': 'HQ upgraded' }, 'Upgrade HQ');
          g.resetUsage();
        },
        objectives: [
          { label: 'sidequest sits on top of main', test: (g) => g.isAncestor(g.s.branches.main, g.s.branches.sidequest) },
          { label: 'It keeps its two commits', test: (g) => g.has('sidequest', 'Find the relic') && g.has('sidequest', 'Map the relic room') },
          { label: 'detour\'s commit is left behind', test: (g) => !g.has('sidequest', 'Take the scenic route') },
        ],
        hints: ['A plain rebase onto main would carry detour\'s commit along.', 'You want: onto main, starting after detour, for sidequest.', 'git rebase --onto main detour sidequest'],
        solution: ['git rebase --onto main detour sidequest'],
      },
      {
        id: '7-5',
        title: 'Restore the Prime Timeline',
        big: true,
        briefing: 'This is it. The Revisionist pushed "Erase the Moon landing" to Central. Agent Okafor pushed a fix to Central since, and the archive key you need sits on your local vault branch as "Restore the archive key". Sync with Central without a merge commit, undo the erasure without rewriting shared history, bring over the key, tag the result prime, and push main and the tag.',
        lesson: {
          title: 'Everything together',
          text: [
            'Shared history: revert, never reset. Single commits from elsewhere: cherry-pick. Staying linear with the server: pull --rebase. Milestones: tags, pushed explicitly.',
          ],
          cmds: [['git pull --rebase', 'Sync'], ['git revert <commit>', 'Undo shared damage'], ['git cherry-pick <commit>', 'Bring one commit over'], ['git push origin <tag>', 'Publish a tag']],
        },
        setup: (g) => {
          bureau(g, { 'moon.txt': '1969: Apollo 11 lands on the Moon' });
          run(g, 'git switch -c vault');
          commit(g, { 'vault.txt': 'decoy' }, 'Set a decoy');
          commit(g, { 'key.txt': 'Archive key: 7-20-1969' }, 'Restore the archive key');
          run(g, 'git switch main');
          commit(g, { 'moon.txt': null }, 'Erase the Moon landing', 'Revisionist');
          g.addRemote();
          g.remoteCommit('main', 'Seal the breach', { 'breach.txt': 'Sealed' }, 'Okafor');
          g.resetUsage();
        },
        objectives: [
          { label: 'moon.txt is back, by a revert', test: (g) => g.fileAt('main', 'moon.txt') === '1969: Apollo 11 lands on the Moon' && g.has('main', 'Erase the Moon landing') && g.history('main').some((m) => /^Revert "Erase the Moon landing"/.test(m)) },
          { label: 'main has the archive key, and not the decoy', test: (g) => g.fileAt('main', 'key.txt') !== undefined && !g.has('main', 'Set a decoy') },
          { label: 'Okafor\'s fix is in, with no merge commits', test: (g) => g.has('main', 'Seal the breach') && g.linear('main') },
          { label: 'Tag prime on main, pushed', test: (g) => g.s.tags.prime === g.s.branches.main && g.s.remote.tags.prime === g.s.branches.main },
          { label: 'Central\'s main matches yours', test: (g) => g.remoteTip('main') === g.s.branches.main },
        ],
        hints: ['Start with git pull --rebase.', 'git revert <Erase the Moon landing> and git cherry-pick <Restore the archive key>. Click the commits to paste their ids.', 'git tag prime, git push, git push origin prime.'],
        solution: ['git pull --rebase', 'git revert {Erase the Moon landing}', 'git cherry-pick {Restore the archive key}', 'git tag prime', 'git push', 'git push origin prime'],
      },
    ],
  },
];
