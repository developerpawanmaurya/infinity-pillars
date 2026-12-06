import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { allPaths } from '../engine/git.js';

// Working folder → staging area → last commit, side by side, so learners see
// exactly where every change lives.
export function FilesPanel({ repo, version, onAction }) {
  const [open, setOpen] = useState(null);
  const s = repo.s;
  const data = useMemo(() => {
    const head = s.initialized ? repo.headTree() : {};
    const st = s.initialized ? repo.status() : { staged: [], unstaged: [], untracked: Object.keys(s.work), conflicted: [] };
    const stagedSet = Object.fromEntries(st.staged.map((x) => [x.path, x.kind]));
    const unstagedSet = Object.fromEntries(st.unstaged.map((x) => [x.path, x.kind]));
    const work = allPaths(s.work, unstagedSet).map((p) => ({
      p,
      tag: st.conflicted.includes(p) ? 'conflict' : st.untracked.includes(p) ? 'untracked' : unstagedSet[p] === 'deleted' ? 'deleted' : unstagedSet[p] ? 'modified' : 'clean',
    }));
    const index = s.initialized ? allPaths(s.index, stagedSet).map((p) => ({ p, tag: stagedSet[p] ? (stagedSet[p] === 'new file' ? 'new' : stagedSet[p]) : 'clean' })) : [];
    const commit = Object.keys(head).sort().map((p) => ({ p, tag: 'clean' }));
    return { work, index, commit, head };
  }, [repo, version]); // eslint-disable-line react-hooks/exhaustive-deps

  const conflict = open && s.conflicts[open.p] && open.where === 'work' ? s.conflicts[open.p] : null;
  const content = open ? (open.where === 'work' ? s.work[open.p] : open.where === 'index' ? s.index[open.p] : data.head[open.p]) : null;

  const col = (title, sub, list, where) => (
    <div className="tb-files-col">
      <div className="tb-files-head"><span>{title}</span><span className="tb-dim">{sub}</span></div>
      <div className="tb-files-list">
        <AnimatePresence initial={false}>
          {list.map((f) => (
            <motion.button
              layout
              key={`${where}-${f.p}`}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 8 }}
              className={`tb-file tag-${f.tag}${open?.p === f.p && open?.where === where ? ' is-open' : ''}`}
              onClick={() => setOpen(open?.p === f.p && open?.where === where ? null : { p: f.p, where })}
            >
              <span className="tb-file-name">{f.p}</span>
              {f.tag !== 'clean' && <span className="tb-file-tag">{f.tag}</span>}
            </motion.button>
          ))}
        </AnimatePresence>
        {!list.length && <div className="tb-files-none">empty</div>}
      </div>
    </div>
  );

  return (
    <div className="tb-files">
      <div className="tb-files-cols">
        {col('Working folder', 'your files', data.work, 'work')}
        <div className="tb-files-arrow" aria-hidden="true">git add →</div>
        {col('Staging area', 'next commit', data.index, 'index')}
        <div className="tb-files-arrow" aria-hidden="true">git commit →</div>
        {col('HEAD', s.head.branch ? `on ${s.head.branch}` : s.initialized ? 'detached' : 'no repo', data.commit, 'commit')}
      </div>
      <AnimatePresence>
        {open && content !== undefined && content !== null && (
          <motion.div className="tb-viewer" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
            <div className="tb-viewer-head">
              <span className="tb-mono">{open.p}</span>
              <span className="tb-dim">{open.where === 'work' ? 'in your folder' : open.where === 'index' ? 'as staged' : 'as committed at HEAD'}</span>
              <button className="tb-x" onClick={() => setOpen(null)} aria-label="Close file">×</button>
            </div>
            <pre className="tb-viewer-body">{String(content).split('\n').map((l, i) => (
              <div key={i} className={/^(<<<<<<<|>>>>>>>)/.test(l) ? 'is-marker' : /^=======/.test(l) ? 'is-sep' : ''}>{l || ' '}</div>
            ))}</pre>
            {conflict && (
              <div className="tb-resolve">
                <span className="tb-dim">Resolve this paradox:</span>
                <button className="tb-btn tb-btn--small" onClick={() => onAction(`git checkout --ours ${open.p}`)}>Keep ours (HEAD)</button>
                <button className="tb-btn tb-btn--small" onClick={() => onAction(`git checkout --theirs ${open.p}`)}>Keep theirs</button>
                <button className="tb-btn tb-btn--small" onClick={() => onAction({ both: open.p })}>Keep both</button>
                <span className="tb-dim tb-small">then run git add {open.p}</span>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
