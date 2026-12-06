// Helpers that build each level's starting repository with real commands,
// so every starting state is one the engine itself could have produced.

export function run(g, ...cmds) {
  for (const c of cmds) {
    const r = g.exec(c);
    if (!r.ok) throw new Error(`level setup failed at "${c}": ${r.lines.map((l) => l.text).join(' / ')}`);
  }
}

// Write files (null deletes), stage them and commit.
export function commit(g, files, msg, author) {
  for (const [p, c] of Object.entries(files)) {
    if (c === null) { delete g.s.work[p]; } else g.s.work[p] = Array.isArray(c) ? c.join('\n') : c;
  }
  if (author) g.s.author = author;
  run(g, `git add ${Object.keys(files).join(' ')}`, `git commit -m "${msg}"`);
  g.s.author = 'Agent';
  return g.headId();
}

export function write(g, files) {
  for (const [p, c] of Object.entries(files)) {
    if (c === null) delete g.s.work[p]; else g.s.work[p] = Array.isArray(c) ? c.join('\n') : c;
  }
}

export const TIMELINE = [
  '1492: Columbus reaches the Americas',
  '1903: The Wright brothers fly',
  '1969: Apollo 11 lands on the Moon',
];

// The usual start: a repository with the Bureau's founding commit.
export function bureau(g, extra = {}) {
  run(g, 'git init');
  commit(g, { 'timeline.txt': TIMELINE, ...extra }, 'Found the Bureau');
}

// Fill in {Commit message} placeholders with the id of that commit.
export function fillIds(cmd, g) {
  return cmd.replace(/\{([^}]+)\}/g, (m, msg) => g.idOf(msg) || m);
}
