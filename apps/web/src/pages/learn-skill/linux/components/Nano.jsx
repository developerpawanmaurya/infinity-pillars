import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';

// A small nano look-alike. Ctrl+O writes, Ctrl+X exits (asking to save first).
export default function Nano({ req, sh, onClose }) {
  const [text, setText] = useState(req.text);
  const [saved, setSaved] = useState(req.text);
  const [status, setStatus] = useState(req.isNew ? '[ New File ]' : req.readonly ? '[ File is read-only for you: you can look, not save ]' : `[ Read ${req.text.split('\n').length - (req.text.endsWith('\n') ? 1 : 0)} lines ]`);
  const [asking, setAsking] = useState(false);
  const ta = useRef(null);
  const modified = text !== saved;

  useEffect(() => { ta.current?.focus(); }, []);

  const save = () => {
    try {
      const body = text === '' || text.endsWith('\n') ? text : `${text}\n`;
      sh.writeFile(req.path, body);
      setSaved(text);
      setStatus(`[ Wrote ${body.split('\n').length - 1} lines ]`);
      return true;
    } catch (e) {
      setStatus(`[ Error writing ${req.label}: ${e.message} ]`);
      return false;
    }
  };
  const exit = () => {
    if (modified) { setAsking(true); return; }
    onClose();
  };
  const onKey = (e) => {
    if (asking) {
      const k = e.key.toLowerCase();
      if (k === 'y') { e.preventDefault(); if (save()) onClose(); }
      if (k === 'n') { e.preventDefault(); onClose(); }
      if (e.key === 'Escape' || (e.ctrlKey && k === 'c')) { e.preventDefault(); setAsking(false); setStatus('[ Cancelled ]'); }
      return;
    }
    if (e.ctrlKey && (e.key === 'o' || e.key === 'O' || e.key === 's' || e.key === 'S')) { e.preventDefault(); save(); }
    if (e.ctrlKey && (e.key === 'x' || e.key === 'X')) { e.preventDefault(); exit(); }
    if (e.key === 'Tab') {
      e.preventDefault();
      const el = e.currentTarget;
      const s = el.selectionStart;
      const v = `${text.slice(0, s)}  ${text.slice(el.selectionEnd)}`;
      setText(v);
      setTimeout(() => el.setSelectionRange(s + 2, s + 2), 0);
    }
  };

  return (
    <motion.div className="gh-nano" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} role="dialog" aria-label={`Editing ${req.label}`}>
      <div className="gh-nano-head">
        <span>GNU nano 7.2</span>
        <span>{req.label}{modified ? ' *' : ''}</span>
        <span>{modified ? 'Modified' : ''}</span>
      </div>
      <textarea ref={ta} className="gh-nano-text" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKey} spellCheck={false} autoCapitalize="off" autoCorrect="off" />
      <div className="gh-nano-status">{asking ? 'Save modified buffer?  Y Yes   N No   Esc Cancel' : status}</div>
      <div className="gh-nano-keys">
        {asking ? (
          <>
            <button onClick={() => { if (save()) onClose(); }}><b>Y</b> Yes</button>
            <button onClick={onClose}><b>N</b> No</button>
            <button onClick={() => setAsking(false)}><b>Esc</b> Cancel</button>
          </>
        ) : (
          <>
            <button onClick={save}><b>^O</b> Write Out</button>
            <button onClick={exit}><b>^X</b> Exit</button>
            <span><b>^</b> = Ctrl</span>
          </>
        )}
      </div>
    </motion.div>
  );
}
