import React, { useState } from 'react';
import { motion, Reorder } from 'framer-motion';
import { ArrowUp, ArrowDown, GripVertical } from 'lucide-react';
import { firstLine } from '../engine/git.js';

const ACTIONS = [
  { id: 'pick', label: 'pick', help: 'keep the commit' },
  { id: 'reword', label: 'reword', help: 'keep it, new message' },
  { id: 'squash', label: 'squash', help: 'melt into the commit above, edit the message' },
  { id: 'fixup', label: 'fixup', help: 'melt into the commit above, keep its message' },
  { id: 'drop', label: 'drop', help: 'delete the commit' },
];

// The visual stand-in for git's rebase todo file. Top line = oldest commit.
export function RebaseEditor({ repo, onStart, onCancel }) {
  const plan = repo.s.op;
  const [rows, setRows] = useState(() => plan.todo.map((t) => ({ key: t.id, id: t.id, action: 'pick', msg: '', orig: firstLine(repo.commit(t.id).msg) })));
  const set = (key, patch) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const move = (i, d) => setRows((rs) => {
    const j = i + d;
    if (j < 0 || j >= rs.length) return rs;
    const n = [...rs];
    [n[i], n[j]] = [n[j], n[i]];
    return n;
  });
  const firstKept = rows.find((r) => r.action !== 'drop');
  const invalid = firstKept && (firstKept.action === 'squash' || firstKept.action === 'fixup');
  return (
    <motion.div className="tm-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="tm-modal is-wide tm-rebase" initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} role="dialog" aria-label="Interactive rebase plan">
        <div className="tm-kicker">git rebase -i · onto {plan.onto}</div>
        <h2 className="tm-modal-title">Rewrite the timeline</h2>
        <p className="tm-dim tm-small">Top is the oldest commit, bottom the newest. Drag (or use the arrows) to reorder, choose what happens to each commit, then start the rebase.</p>
        <Reorder.Group axis="y" values={rows} onReorder={setRows} className="tm-rebase-list">
          {rows.map((r, i) => (
            <Reorder.Item key={r.key} value={r} className={`tm-rebase-row act-${r.action}`}>
              <span className="tm-rebase-grip" aria-hidden="true"><GripVertical size={16} /></span>
              <div className="tm-rebase-acts" role="radiogroup" aria-label={`Action for ${r.orig}`}>
                {ACTIONS.map((a) => (
                  <button key={a.id} className={r.action === a.id ? 'is-on' : ''} title={a.help} onClick={() => set(r.key, { action: a.id })} role="radio" aria-checked={r.action === a.id}>{a.label}</button>
                ))}
              </div>
              <div className="tm-rebase-commit">
                <span className="tm-mono tm-dim">{r.id}</span> <span className={r.action === 'drop' ? 'is-struck' : ''}>{r.orig}</span>
                {(r.action === 'reword' || r.action === 'squash') && (
                  <input className="tm-input tm-rebase-msg" value={r.msg} placeholder={r.action === 'reword' ? 'New message' : 'Message for the combined commit (blank keeps the one above)'} onChange={(e) => set(r.key, { msg: e.target.value })} onPointerDown={(e) => e.stopPropagation()} />
                )}
              </div>
              <span className="tm-rebase-move">
                <button onClick={() => move(i, -1)} aria-label="Move up" disabled={i === 0}><ArrowUp size={14} /></button>
                <button onClick={() => move(i, 1)} aria-label="Move down" disabled={i === rows.length - 1}><ArrowDown size={14} /></button>
              </span>
            </Reorder.Item>
          ))}
        </Reorder.Group>
        {invalid && <div className="tm-warn tm-small">The first kept commit cannot be squash or fixup: there is nothing above it to melt into.</div>}
        <div className="tm-modal-actions">
          <button className="tm-btn tm-btn--go" disabled={invalid} onClick={() => onStart(rows.map((r) => ({ id: r.id, action: r.action, msg: r.action === 'reword' || r.action === 'squash' ? r.msg.trim() || null : null })))}>Start rebase</button>
          <button className="tm-btn tm-btn--ghost" onClick={onCancel}>Cancel</button>
        </div>
      </motion.div>
    </motion.div>
  );
}
