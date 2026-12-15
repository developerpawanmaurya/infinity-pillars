import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Pencil, Plus, Undo2, ArrowRight, ArrowLeft, Send, X, Check } from 'lucide-react';
import { allPaths } from '../engine/git.js';

// The depot: platform (working folder) → carriage (staging area) → departed
// (the commit HEAD points at). Files are luggage: load them into the carriage
// and send it off as a commit. Every button runs the real command.

const TAG = { untracked: 'new', modified: 'edited', deleted: 'deleted', conflict: 'conflict', new: 'new', 'new file': 'new' };

// Split a conflicted file into plain text and conflict hunks.
export function parseConflict(text) {
  const out = [];
  let buf = [];
  let mode = null; let ours = []; let theirs = []; let oursLabel = ''; let theirsLabel = '';
  for (const line of String(text).split('\n')) {
    if (mode === null && line.startsWith('<<<<<<<')) { if (buf.length) out.push({ type: 'text', lines: buf }); buf = []; mode = 'ours'; ours = []; theirs = []; oursLabel = line.slice(8).trim() || 'HEAD'; continue; }
    if (mode === 'ours' && line.startsWith('=======')) { mode = 'theirs'; continue; }
    if (mode === 'theirs' && line.startsWith('>>>>>>>')) { theirsLabel = line.slice(8).trim() || 'theirs'; out.push({ type: 'conflict', ours, theirs, oursLabel, theirsLabel }); mode = null; continue; }
    if (mode === 'ours') ours.push(line); else if (mode === 'theirs') theirs.push(line); else buf.push(line);
  }
  if (buf.length) out.push({ type: 'text', lines: buf });
  return out;
}

function Junction({ path, text, onWrite, onRun }) {
  const parts = useMemo(() => parseConflict(text), [text]);
  const hunks = parts.filter((p) => p.type === 'conflict');
  // For each clash, the lines laid on the result track, in the order picked.
  const [laid, setLaid] = useState(() => hunks.map(() => null));
  const [manual, setManual] = useState(null);
  const setHunk = (k, v) => setLaid((all) => all.map((x, i) => (i === k ? v : x)));
  const toggle = (k, side, i) => {
    const cur = laid[k] || [];
    const has = cur.some((x) => x.side === side && x.i === i);
    setHunk(k, has ? cur.filter((x) => !(x.side === side && x.i === i)) : [...cur, { side, i }]);
  };
  const lineOf = (h, x) => (x.side === 'ours' ? h.ours[x.i] : h.theirs[x.i]);
  const compose = () => parts.map((p) => {
    if (p.type === 'text') return p.lines;
    const k = hunks.indexOf(p);
    return (laid[k] || []).map((x) => lineOf(p, x));
  }).flat().join('\n');
  const ready = laid.every(Boolean);
  const all = (h, side) => (side === 'ours' ? h.ours : h.theirs).map((_, i) => ({ side, i }));
  if (!hunks.length) return null;
  return (
    <div className="tm-junction">
      <div className="tm-junction-head">
        <span className="tm-signal" aria-hidden="true"><i /><i /><i /></span>
        <div>
          <div className="tm-kicker">Signal fault at {path}</div>
          <div className="tm-junction-title">Two trains want the same track. Tap lines from either side to lay the track you want, in order.</div>
        </div>
      </div>
      {manual === null ? (
        <>
          {hunks.map((h, k) => {
            const cur = laid[k] || [];
            return (
              <div key={k} className="tm-clash">
                <div className="tm-clash-n">Clash {k + 1} of {hunks.length}</div>
                <div className="tm-clash-tracks">
                  {[['ours', h.ours, `ours · ${h.oursLabel}`], ['theirs', h.theirs, `theirs · ${h.theirsLabel}`]].map(([side, lines, label]) => (
                    <div key={side} className={`tm-track tm-track--${side}`}>
                      <span className="tm-track-label">{label}</span>
                      {lines.length ? lines.map((l, i) => {
                        const pos = cur.findIndex((x) => x.side === side && x.i === i);
                        return (
                          <button key={i} className={`tm-track-line${pos >= 0 ? ' is-on' : ''}`} onClick={() => toggle(k, side, i)}>
                            <span className="tm-track-n">{pos >= 0 ? pos + 1 : '+'}</span>{l || ' '}
                          </button>
                        );
                      }) : <div className="tm-track-line is-empty">(nothing on this side)</div>}
                    </div>
                  ))}
                </div>
                <div className="tm-result">
                  <span className="tm-result-k">Result track</span>
                  {laid[k] === null ? <span className="tm-result-none">tap lines above, or use a shortcut</span> : cur.length ? cur.map((x, n) => <code key={n}>{lineOf(h, x)}</code>) : <span className="tm-result-none">empty: both sides dropped</span>}
                  <span className="tm-result-quick">
                    <button className="tm-chip" onClick={() => setHunk(k, all(h, 'ours'))}>all ours</button>
                    <button className="tm-chip" onClick={() => setHunk(k, all(h, 'theirs'))}>all theirs</button>
                    <button className="tm-chip" onClick={() => setHunk(k, [...all(h, 'ours'), ...all(h, 'theirs')])}>ours, then theirs</button>
                    {laid[k] !== null && <button className="tm-chip" onClick={() => setHunk(k, null)}>clear</button>}
                  </span>
                </div>
              </div>
            );
          })}
          <div className="tm-junction-actions">
            <button className="tm-btn tm-btn--go" disabled={!ready} onClick={() => onWrite(path, compose(), 'points thrown')}><Check size={15} /> Write the resolution</button>
            <button className="tm-btn tm-btn--ghost" onClick={() => setManual(ready ? compose() : String(text))}><Pencil size={14} /> Edit by hand</button>
            <span className="tm-or">or the whole file:</span>
            <button className="tm-chip" onClick={() => onRun(`git checkout --ours ${path}`)}>git checkout --ours</button>
            <button className="tm-chip" onClick={() => onRun(`git checkout --theirs ${path}`)}>git checkout --theirs</button>
          </div>
        </>
      ) : (
        <div className="tm-editor">
          <textarea value={manual} onChange={(e) => setManual(e.target.value)} spellCheck="false" rows={Math.min(12, manual.split('\n').length + 2)} aria-label={`Edit ${path}`} />
          <div className="tm-junction-actions">
            <button className="tm-btn" onClick={() => onWrite(path, manual, 'edited by hand')}><Check size={15} /> Save file</button>
            <button className="tm-btn tm-btn--ghost" onClick={() => setManual(null)}>Back to the points</button>
          </div>
        </div>
      )}
      <p className="tm-fine">After writing, load {path} into the carriage (that is <code>git add {path}</code>) to tell Git the clash is settled.</p>
    </div>
  );
}

export function FilesPanel({ repo, version, onRun, onWrite, disabled }) {
  const [open, setOpen] = useState(null);
  const [edit, setEdit] = useState(null);
  const [msg, setMsg] = useState('');
  const [newFile, setNewFile] = useState(null);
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
    const index = s.initialized ? allPaths(s.index, stagedSet).filter((p) => stagedSet[p]).map((p) => ({ p, tag: stagedSet[p] })) : [];
    const commit = Object.keys(head).sort();
    return { work, index, commit, head, staged: st.staged.length };
  }, [repo, version]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setEdit(null); }, [version]);
  // Open a conflicted file automatically: the learner should see the junction.
  useEffect(() => {
    const c = Object.keys(s.conflicts)[0];
    if (c) setOpen({ p: c, where: 'work' });
  }, [version]); // eslint-disable-line react-hooks/exhaustive-deps

  const content = open ? (open.where === 'work' ? s.work[open.p] : open.where === 'index' ? s.index[open.p] : data.head[open.p]) : null;
  const isConflict = open && open.where === 'work' && s.conflicts[open.p] && /^<<<<<<< /m.test(content || '');
  const toggle = (p, where) => { setEdit(null); setOpen(open?.p === p && open?.where === where ? null : { p, where }); };
  const depart = (e) => {
    e.preventDefault();
    const m = msg.trim().replace(/"/g, "'");
    if (!m) return;
    onRun(`git commit -m "${m}"`);
    setMsg('');
  };

  return (
    <div className={`tm-depot${disabled ? ' is-off' : ''}`}>
      <div className="tm-depot-row">
        {/* Platform */}
        <section className="tm-bay tm-bay--platform">
          <header className="tm-bay-head"><span className="tm-bay-n">1</span><div><b>Platform</b><span>working folder</span></div>
            <button className="tm-icon" title="Write a new file" aria-label="Write a new file" onClick={() => setNewFile({ name: '', text: '' })}><Plus size={15} /></button>
          </header>
          <div className="tm-bay-list">
            <AnimatePresence initial={false}>
              {data.work.map((f) => (
                <motion.div layout key={`w-${f.p}`} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30 }} className={`tm-luggage tag-${f.tag}${open?.p === f.p && open.where === 'work' ? ' is-open' : ''}`}>
                  <button className="tm-luggage-name" onClick={() => toggle(f.p, 'work')}>{f.p}</button>
                  {f.tag !== 'clean' && <span className="tm-luggage-tag">{TAG[f.tag]}</span>}
                  {f.tag !== 'clean' && s.initialized && (
                    <span className="tm-luggage-acts">
                      {(f.tag === 'modified' || f.tag === 'deleted') && <button title={`Discard: git restore ${f.p}`} aria-label={`Discard changes to ${f.p}`} onClick={() => onRun(`git restore ${f.p}`)}><Undo2 size={13} /></button>}
                      <button className="is-load" title={`Load: git add ${f.p}`} aria-label={`Stage ${f.p}`} onClick={() => onRun(`git add ${f.p}`)}><ArrowRight size={14} /></button>
                    </span>
                  )}
                </motion.div>
              ))}
            </AnimatePresence>
            {!data.work.length && <div className="tm-bay-none">platform empty</div>}
          </div>
        </section>

        {/* Carriage */}
        <section className="tm-bay tm-bay--car">
          <header className="tm-bay-head"><span className="tm-bay-n">2</span><div><b>Carriage</b><span>staging area · next commit</span></div></header>
          <div className="tm-car">
            <div className="tm-car-body">
              <AnimatePresence initial={false}>
                {data.index.map((f) => (
                  <motion.div layout key={`i-${f.p}`} initial={{ opacity: 0, x: -30, scale: 0.9 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, x: 40 }} className={`tm-luggage is-aboard${open?.p === f.p && open.where === 'index' ? ' is-open' : ''}`}>
                    <button className="tm-luggage-acts is-left" title={`Unload: git restore --staged ${f.p}`} aria-label={`Unstage ${f.p}`} onClick={() => onRun(`git restore --staged ${f.p}`)}><ArrowLeft size={13} /></button>
                    <button className="tm-luggage-name" onClick={() => toggle(f.p, 'index')}>{f.p}</button>
                    <span className="tm-luggage-tag">{TAG[f.tag] || f.tag}</span>
                  </motion.div>
                ))}
              </AnimatePresence>
              {!data.index.length && <div className="tm-bay-none">nothing aboard</div>}
            </div>
            <div className="tm-car-wheels" aria-hidden="true"><i /><i /><i /><i /></div>
          </div>
          <form className="tm-depart" onSubmit={depart}>
            <input value={msg} onChange={(e) => setMsg(e.target.value)} placeholder={data.staged ? 'Name this stop (commit message)' : 'Load files first'} disabled={!s.initialized || disabled} aria-label="Commit message" />
            <button className="tm-btn tm-btn--go" disabled={!msg.trim() || !s.initialized || disabled} title="git commit -m"><Send size={14} /> Depart</button>
          </form>
        </section>

        {/* Departed */}
        <section className="tm-bay tm-bay--head">
          <header className="tm-bay-head"><span className="tm-bay-n">3</span><div><b>Last stop</b><span>{s.head.branch ? `HEAD on ${s.head.branch}` : s.initialized ? 'HEAD detached' : 'no repository'}</span></div></header>
          <div className="tm-bay-list is-compact">
            {data.commit.map((p) => (
              <button key={`h-${p}`} className={`tm-luggage is-stored${open?.p === p && open.where === 'commit' ? ' is-open' : ''}`} onClick={() => toggle(p, 'commit')}><span className="tm-luggage-name">{p}</span></button>
            ))}
            {!data.commit.length && <div className="tm-bay-none">no commits yet</div>}
          </div>
        </section>
      </div>

      <AnimatePresence>
        {newFile && (
          <motion.form key="new" className="tm-viewer" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} onSubmit={(e) => { e.preventDefault(); const n = newFile.name.trim(); if (n && !/\s/.test(n)) { onWrite(n, newFile.text, 'written'); setNewFile(null); setOpen({ p: n, where: 'work' }); } }}>
            <div className="tm-viewer-head"><b>Write a file</b><span>like <code>echo "…" &gt; file</code></span><button type="button" className="tm-icon" onClick={() => setNewFile(null)} aria-label="Close"><X size={15} /></button></div>
            <div className="tm-editor">
              <input value={newFile.name} onChange={(e) => setNewFile({ ...newFile, name: e.target.value })} placeholder="file name, e.g. moon.txt" autoFocus spellCheck="false" aria-label="File name" />
              <textarea value={newFile.text} onChange={(e) => setNewFile({ ...newFile, text: e.target.value })} rows={3} placeholder="contents" spellCheck="false" aria-label="File contents" />
              <div className="tm-junction-actions"><button className="tm-btn" disabled={!newFile.name.trim() || /\s/.test(newFile.name.trim())}><Check size={14} /> Save to platform</button></div>
            </div>
          </motion.form>
        )}
        {open && content !== undefined && content !== null && (
          <motion.div key={`${open.where}-${open.p}`} className={`tm-viewer${isConflict ? ' is-conflict' : ''}`} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
            <div className="tm-viewer-head">
              <b className="tm-mono">{open.p}</b>
              <span>{open.where === 'work' ? 'on the platform' : open.where === 'index' ? 'in the carriage' : 'as committed at HEAD'}</span>
              {open.where === 'work' && !isConflict && edit === null && <button className="tm-chip" onClick={() => setEdit(String(content))}><Pencil size={12} /> Edit</button>}
              <button className="tm-icon" onClick={() => setOpen(null)} aria-label="Close file"><X size={15} /></button>
            </div>
            {isConflict ? (
              <Junction key={version} path={open.p} text={content} onWrite={onWrite} onRun={onRun} />
            ) : edit !== null ? (
              <div className="tm-editor">
                <textarea value={edit} onChange={(e) => setEdit(e.target.value)} spellCheck="false" rows={Math.min(12, edit.split('\n').length + 2)} aria-label={`Edit ${open.p}`} />
                <div className="tm-junction-actions">
                  <button className="tm-btn" onClick={() => { onWrite(open.p, edit, 'edited'); setEdit(null); }}><Check size={14} /> Save</button>
                  <button className="tm-btn tm-btn--ghost" onClick={() => setEdit(null)}>Cancel</button>
                </div>
              </div>
            ) : (
              <pre className="tm-viewer-body">{String(content).split('\n').map((l, i) => (
                <div key={i} className={/^(<<<<<<<|>>>>>>>)/.test(l) ? 'is-marker' : /^=======/.test(l) ? 'is-sep' : ''}><span className="tm-ln">{i + 1}</span>{l || ' '}</div>
              ))}</pre>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
