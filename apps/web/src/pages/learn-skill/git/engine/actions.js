// Map gestures → real Git commands. Every hands-on move on the transit map
// (tapping a station, dragging a line sign, pressing a console lever) is
// translated into the exact command a developer would type, then run through
// the same engine as the terminal. The learner always sees the command it wrote.
//
// An action: { label, cmd, note?, danger?, ask?: { label, placeholder } }
// When `ask` is set, the command contains {name} and the UI asks for it first.
import { firstLine } from './git.js';

const short = (s, n = 26) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

// Tapping a station (a commit).
export function commitActions(repo, id) {
  const s = repo.s;
  const c = s.commits[id];
  if (!c) return [];
  const head = repo.headId();
  const cur = repo.onBranch();
  const isHead = id === head;
  const inHist = !!head && repo.isAncestor(id, head);
  const busy = !!s.op;
  const out = [];
  out.push({ label: 'Inspect this stop', cmd: `git show ${id}`, note: 'free look' });
  if (s.bisect && !s.bisect.found) {
    out.push({ label: 'Signal: this stop is good', cmd: `git bisect good ${id}` });
    out.push({ label: 'Signal: this stop is bad', cmd: `git bisect bad ${id}` });
  }
  if (busy) return out;
  if (!isHead) out.push({ label: 'Ride the train here (detached)', cmd: `git switch --detach ${id}` });
  out.push({ label: 'Open a new line from here…', cmd: isHead ? 'git switch -c {name}' : `git switch -c {name} ${id}`, ask: { label: 'Name the new line', placeholder: 'rescue' } });
  if (head && !inHist) out.push({ label: `Copy this stop onto ${cur || 'HEAD'}`, cmd: `git cherry-pick ${id}` });
  if (inHist && c.parents.length <= 1 && c.parents.length > 0) out.push({ label: 'Cancel it out with a new stop', cmd: `git revert ${id}` });
  if (cur && !isHead && inHist) {
    out.push({ label: `Pull ${cur} back here, keep changes staged`, cmd: `git reset --soft ${id}` });
    out.push({ label: `Pull ${cur} back here, keep changes in folder`, cmd: `git reset ${id}` });
    out.push({ label: `Pull ${cur} back here and scrap the rest`, cmd: `git reset --hard ${id}`, danger: true });
    out.push({ label: 'Rewrite every stop after this one…', cmd: `git rebase -i ${id}` });
  }
  if (cur && !isHead && !inHist) out.push({ label: `Move ${cur} onto this stop`, cmd: `git reset --hard ${id}`, danger: true });
  out.push({ label: 'Put up a tag sign…', cmd: `git tag {name} ${id}`, ask: { label: 'Tag name', placeholder: 'v1.0' } });
  return out;
}

// Tapping a sign (branch, remote-tracking branch, tag or detached HEAD).
export function refActions(repo, ref) {
  const s = repo.s;
  const cur = repo.onBranch();
  const busy = !!s.op;
  const out = [];
  if (ref.kind === 'branch') {
    const n = ref.name;
    if (n === cur) {
      out.push({ label: `Read the ${n} timetable`, cmd: `git log --oneline ${n}`, note: 'free look' });
      if (!busy && repo.count('HEAD') > 2) out.push({ label: 'Rewrite the last few stops…', cmd: 'git rebase -i HEAD~{name}', ask: { label: 'How many stops back?', placeholder: '3' } });
      if (!busy) out.push({ label: 'Rename this line…', cmd: 'git branch -m {name}', ask: { label: 'New name', placeholder: n } });
      if (!busy && s.remote) out.push({ label: `Send ${n} to origin`, cmd: s.upstream[n] ? 'git push' : `git push -u origin ${n}` });
      return out;
    }
    if (busy) return [{ label: `Read the ${n} timetable`, cmd: `git log --oneline ${n}`, note: 'free look' }];
    out.push({ label: `Board the ${n} line`, cmd: `git switch ${n}` });
    if (cur) {
      out.push({ label: `Merge ${n} into ${cur}`, cmd: `git merge ${n}` });
      out.push({ label: `Re-route ${cur} to run after ${n}`, cmd: `git rebase ${n}` });
    }
    out.push({ label: `Compare with ${cur || 'HEAD'}`, cmd: `git diff ${cur || 'HEAD'} ${n}`, note: 'free look' });
    out.push({ label: `Close the ${n} line`, cmd: `git branch -d ${n}`, danger: true });
    return out;
  }
  if (ref.kind === 'remote') {
    const n = ref.name;
    const local = n.replace(/^origin\//, '');
    if (busy) return [];
    if (cur) {
      out.push({ label: `Merge ${n} into ${cur}`, cmd: `git merge ${n}` });
      out.push({ label: `Re-route ${cur} to run after ${n}`, cmd: `git rebase ${n}` });
    }
    if (!s.branches[local]) out.push({ label: `Start a local ${local} line from it`, cmd: `git switch ${local}` });
    out.push({ label: 'Read its timetable', cmd: `git log --oneline ${n}`, note: 'free look' });
    return out;
  }
  if (ref.kind === 'tag') {
    if (!busy) out.push({ label: `Ride the train to ${ref.name}`, cmd: `git switch --detach ${ref.name}` });
    out.push({ label: 'Take the sign down', cmd: `git tag -d ${ref.name}`, danger: true });
    return out;
  }
  if (ref.kind === 'head') {
    if (!busy) out.push({ label: 'Give this train a line of its own…', cmd: 'git switch -c {name}', ask: { label: 'Name the new line', placeholder: 'rescue' } });
    return out;
  }
  return out;
}

// Dragging a sign onto a station or another sign.
export function dropActions(repo, src, dst) {
  const s = repo.s;
  if (s.op) return [];
  const cur = repo.onBranch();
  const isCurrent = (r) => (r.kind === 'branch' && r.name === cur) || r.kind === 'head';
  // where the drop points
  const dstId = dst.kind === 'commit' ? dst.id : dst.kind === 'branch' ? s.branches[dst.name] : dst.kind === 'remote' ? s.remoteRefs[dst.name] : dst.kind === 'tag' ? s.tags[dst.name] : dst.kind === 'head' ? repo.headId() : null;
  if (!dstId) return [];
  const out = [];
  if (src.kind === 'commit') {
    // A stop dragged onto your train: copy it over.
    const head = repo.headId();
    if (isCurrent(dst) && head && !repo.isAncestor(src.id, head)) out.push({ label: `Copy ${src.id} onto ${cur || 'HEAD'}`, cmd: `git cherry-pick ${src.id}` });
    if (dst.kind === 'branch' && dst.name !== cur) out.push({ label: `Copy it onto ${dst.name} (switch there first)`, cmd: `git switch ${dst.name} && git cherry-pick ${src.id}` });
    return out;
  }
  if (isCurrent(src)) {
    // Moving your own train.
    if (dst.kind === 'branch' && dst.name !== cur) {
      out.push({ label: `Board the ${dst.name} line`, cmd: `git switch ${dst.name}` });
      if (cur) {
        out.push({ label: `Re-route ${cur} to run after ${dst.name}`, cmd: `git rebase ${dst.name}` });
        out.push({ label: `Merge ${dst.name} into ${cur}`, cmd: `git merge ${dst.name}` });
      }
      return out;
    }
    if (dst.kind === 'remote' && cur) {
      out.push({ label: `Merge ${dst.name} into ${cur}`, cmd: `git merge ${dst.name}` });
      out.push({ label: `Re-route ${cur} to run after ${dst.name}`, cmd: `git rebase ${dst.name}` });
      return out;
    }
    if (dstId === repo.headId()) return [];
    const ref = dst.kind === 'commit' ? dstId : dst.name;
    const inHist = repo.isAncestor(dstId, repo.headId());
    if (cur) {
      if (inHist) {
        out.push({ label: `Pull ${cur} back, keep changes staged`, cmd: `git reset --soft ${ref}` });
        out.push({ label: `Pull ${cur} back, keep changes in folder`, cmd: `git reset ${ref}` });
      }
      out.push({ label: `Move ${cur} here and scrap the rest`, cmd: `git reset --hard ${ref}`, danger: true });
    }
    out.push({ label: 'Ride the train here (detached)', cmd: `git switch --detach ${ref}` });
    return out;
  }
  if (src.kind === 'branch') {
    const n = src.name;
    // Another line dropped onto your train: bring it in.
    if (isCurrent(dst) && cur) {
      out.push({ label: `Merge ${n} into ${cur}`, cmd: `git merge ${n}` });
      out.push({ label: `Re-route ${cur} to run after ${n}`, cmd: `git rebase ${n}` });
      return out;
    }
    if (dst.kind === 'branch' && dst.name !== n) {
      out.push({ label: `Re-route ${n} to run after ${dst.name}`, cmd: `git rebase ${dst.name} ${n}`, note: `switches to ${n}` });
    }
    const ref = dst.kind === 'commit' ? dstId : dst.name;
    if (s.branches[n] !== dstId) out.push({ label: `Move the ${n} sign here`, cmd: `git branch -f ${n} ${ref}`, danger: true });
    return out;
  }
  if (src.kind === 'remote' && isCurrent(dst) && cur) {
    out.push({ label: `Merge ${src.name} into ${cur}`, cmd: `git merge ${src.name}` });
    out.push({ label: `Re-route ${cur} to run after ${src.name}`, cmd: `git rebase ${src.name}` });
  }
  return out;
}

// The dispatcher's console: levers that depend on what is going on right now.
export function consoleActions(repo) {
  const s = repo.s;
  if (!s.initialized) return [{ label: 'Open the network', cmd: 'git init', key: 'init', main: true }];
  const out = [];
  const op = s.op?.kind;
  if (op === 'merge') {
    out.push({ label: 'Finish the merge', cmd: 'git merge --continue', key: 'cont', main: true });
    out.push({ label: 'Abort the merge', cmd: 'git merge --abort', key: 'abort', danger: true });
  } else if (op === 'rebase' || op === 'cherry-pick' || op === 'revert') {
    out.push({ label: `Continue the ${op}`, cmd: `git ${op} --continue`, key: 'cont', main: true });
    if (op === 'rebase') out.push({ label: 'Skip this stop', cmd: 'git rebase --skip', key: 'skip' });
    out.push({ label: `Abort the ${op}`, cmd: `git ${op} --abort`, key: 'abort', danger: true });
  }
  if (s.bisect) {
    if (!s.bisect.found) {
      out.push({ label: 'This stop is good', cmd: 'git bisect good', key: 'good', main: true });
      out.push({ label: 'This stop is bad', cmd: 'git bisect bad', key: 'bad', danger: true });
    }
    out.push({ label: 'End the search', cmd: 'git bisect reset', key: 'breset' });
  }
  out.push({ label: 'Status', cmd: 'git status', key: 'status', free: true });
  out.push({ label: 'Timetable', cmd: 'git log --oneline --all', key: 'log', free: true });
  if (!op && !s.bisect) {
    const st = repo.status();
    const dirty = st.staged.length || st.unstaged.length;
    if (dirty) out.push({ label: 'Stash my changes', cmd: 'git stash', key: 'stash' });
    if (s.stash.length) out.push({ label: `Pop the stash (${s.stash.length})`, cmd: 'git stash pop', key: 'pop' });
    if (s.remote) {
      out.push({ label: 'Fetch', cmd: 'git fetch', key: 'fetch' });
      out.push({ label: 'Pull', cmd: 'git pull', key: 'pull' });
      out.push({ label: 'Push', cmd: 'git push', key: 'push' });
    }
  }
  return out;
}

export const describeCommit = (repo, id) => {
  const c = repo.s.commits[id];
  return c ? `${id} · ${short(firstLine(c.msg), 40)}` : id;
};
