import React, { useMemo, useRef } from 'react';
import { Folder, FolderOpen, FileText, FileCode, Link2, Lock, Archive } from 'lucide-react';
import { can, modeString, splitPath } from '../engine/vfs.js';

// A live map of the filesystem around the shell's working directory: the
// path from / down to it, then everything inside it. Items that changed
// since the last command glow for a moment.
function iconFor(node, name) {
  if (node.t === 'd') return Folder;
  if (node.t === 'l') return Link2;
  if (node.arch || /\.(tar|gz|tgz)$/.test(name)) return Archive;
  if (node.mode & 0o111 || /\.sh$/.test(name)) return FileCode;
  return FileText;
}

export default function FsTree({ sh, version, onPick }) {
  const prev = useRef(new Map());
  const data = useMemo(() => {
    const segs = splitPath(sh.cwd);
    const chain = [{ name: '/', path: '/' }];
    let p = '';
    for (const s of segs) { p += `/${s}`; chain.push({ name: s, path: p }); }
    const dir = sh.vfs.get(sh.cwd);
    const readable = dir && dir.t === 'd' && can(dir, sh.user, 'r');
    const names = readable ? Object.keys(dir.ch) : [];
    const hiddenCount = names.filter((n) => n.startsWith('.')).length;
    const items = readable ? names.filter((n) => !n.startsWith('.')).sort((a, b) => (dir.ch[b].t === 'd') - (dir.ch[a].t === 'd') || a.localeCompare(b)).map((name) => {
      const node = dir.ch[name];
      const path = sh.cwd === '/' ? `/${name}` : `${sh.cwd}/${name}`;
      const sig = `${node.mtime}|${node.mode}|${node.owner}|${node.t === 'f' ? (node.c || '').length : node.t === 'd' ? Object.keys(node.ch).length : node.target}`;
      const before = prev.current.get(path);
      return { name, node, path, sig, fresh: before === undefined ? prev.current.size > 0 : before !== sig, locked: !can(node, sh.user, node.t === 'd' ? 'x' : 'r') };
    }) : [];
    const m = new Map(items.map((i) => [i.path, i.sig]));
    prev.current = m;
    return { chain, items, readable, hiddenCount, host: sh.host, user: sh.user.name };
    // version changes after every command
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sh, version, sh.cwd]);

  return (
    <div className="gh-fs">
      <div className="gh-panel-label">Ship filesystem · {data.user}@{data.host}</div>
      <ol className="gh-fs-chain">
        {data.chain.map((c, i) => (
          <li key={c.path} style={{ paddingLeft: i * 10 }}>
            <button onClick={() => onPick?.(`cd ${c.path}`)} title={`cd ${c.path}`}>
              <FolderOpen size={13} /> <span>{c.name}</span>
            </button>
          </li>
        ))}
      </ol>
      <ul className="gh-fs-items" style={{ paddingLeft: Math.min(data.chain.length, 8) * 10 + 10 }}>
        {!data.readable && <li className="gh-fs-empty"><Lock size={12} /> cannot read this directory</li>}
        {data.readable && !data.items.length && <li className="gh-fs-empty">(empty)</li>}
        {data.items.map((it) => {
          const Icon = iconFor(it.node, it.name);
                    return (
            <li key={it.path} className={`gh-fs-item is-${it.node.t}${it.fresh ? ' is-fresh' : ''}`}>
              <button
                onClick={() => onPick?.(it.node.t === 'd' ? `cd ${it.name}` : `cat ${it.name}`)}
                title={`${modeString(it.node)} ${it.node.owner}:${it.node.group}${it.node.t === 'l' ? ` → ${it.node.target}` : ''}`}
              >
                <Icon size={13} />
                <span className="gh-fs-name">{it.name}{it.node.t === 'd' ? '/' : ''}</span>
                {it.locked && <Lock size={11} className="gh-fs-lock" />}
                <span className="gh-fs-mode">{modeString(it.node)}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="gh-fs-foot">{data.hiddenCount ? `+ ${data.hiddenCount} hidden (ls -a). ` : ''}Click a name to type a command for it.</div>
    </div>
  );
}
