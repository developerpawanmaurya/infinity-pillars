import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { CornerDownLeft } from 'lucide-react';

// A pop-up timetable of moves. Each row shows what it does in words and the
// exact Git command it will run, so tapping is also reading.
export function ActionMenu({ x, y, bounds, title, items, empty, onPick, onClose }) {
  const ref = useRef(null);
  const [ask, setAsk] = useState(null);
  const [val, setVal] = useState('');
  const [pos, setPos] = useState({ left: x, top: y });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !bounds) return;
    const w = el.offsetWidth; const h = el.offsetHeight;
    let left = x + 10; let top = y + 10;
    if (left + w > bounds.width - 6) left = Math.max(6, x - w - 10);
    if (bounds.top + top + h > window.innerHeight - 8) top = Math.max(-bounds.top + 8, y - h - 10);
    setPos({ left, top });
  }, [x, y, bounds, ask]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) onClose(); };
    window.addEventListener('keydown', onKey);
    const t = setTimeout(() => window.addEventListener('pointerdown', onDown), 0);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('pointerdown', onDown); clearTimeout(t); };
  }, [onClose]);

  const pick = (it) => {
    if (it.ask) { setAsk(it); setVal(''); return; }
    onPick(it.cmd);
  };
  const cmdFor = (it, v) => it.cmd.replace('{name}', v || `<${it.ask?.placeholder || 'name'}>`);

  return (
    <motion.div ref={ref} className="tm-menu" style={pos} initial={{ opacity: 0, scale: 0.94, y: -4 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ duration: 0.14 }} role="menu" aria-label={title}>
      <div className="tm-menu-title">{title}</div>
      {ask ? (
        <form className="tm-menu-ask" onSubmit={(e) => { e.preventDefault(); const v = val.trim().replace(/\s+/g, '-'); if (v) onPick(cmdFor(ask, v)); }}>
          <label htmlFor="tm-ask">{ask.ask.label}</label>
          <input id="tm-ask" autoFocus value={val} placeholder={ask.ask.placeholder} onChange={(e) => setVal(e.target.value)} autoComplete="off" spellCheck="false" />
          <code className="tm-menu-cmd">$ {cmdFor(ask, val.trim().replace(/\s+/g, '-'))}</code>
          <div className="tm-menu-ask-row">
            <button type="button" className="tm-btn tm-btn--ghost tm-btn--sm" onClick={() => setAsk(null)}>Back</button>
            <button type="submit" className="tm-btn tm-btn--sm" disabled={!val.trim()}>Run <CornerDownLeft size={13} /></button>
          </div>
        </form>
      ) : (
        <>
          {empty && <div className="tm-menu-empty">{empty}</div>}
          {items.map((it) => (
            <button key={it.label + it.cmd} className={`tm-menu-item${it.danger ? ' is-danger' : ''}`} onClick={() => pick(it)} role="menuitem">
              <span className="tm-menu-label">{it.label}{it.note && <em> · {it.note}</em>}</span>
              <code className="tm-menu-cmd">$ {it.cmd.replace('{name}', `<${it.ask?.placeholder || 'name'}>`)}</code>
            </button>
          ))}
        </>
      )}
    </motion.div>
  );
}
