import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { can, normalize, modeString } from '../engine/vfs.js';
import { Glyph, kindOf } from './Glyphs.jsx';
import { Dymo, Lamp } from './Bits.jsx';

// The drone scope: a top-down plan of the room your shell is standing in.
// Directories are hatches, files are objects. The room stays dark until you
// sweep it with `ls`; hidden things only show up under `ls -a`.

const key = (host, path) => `${host}:${path}`;
const parentOf = (p) => (p === '/' ? null : p.replace(/\/[^/]+$/, '') || '/');

function walk(vfs, path, depth, fn) {
  const n = vfs.get(path);
  if (!n || n.t !== 'd' || depth < 0) return;
  fn(path);
  Object.keys(n.ch).forEach((name) => {
    const c = n.ch[name];
    if (c.t === 'd') walk(vfs, path === '/' ? `/${name}` : `${path}/${name}`, depth - 1, fn);
  });
}

// Work out which rooms the last command lit up.
export function scansFrom(res, sh, prev) {
  const next = new Map(prev);
  const mark = (path, all) => {
    const k = key(sh.host, path);
    const was = next.get(k);
    next.set(k, { all: !!(all || was?.all) });
  };
  for (const c of res?.calls || []) {
    if (c.code !== 0 && c.name !== 'ls') continue;
    const flags = c.argv.slice(1).filter((a) => a.startsWith('-')).join('');
    const targets = c.argv.slice(1).filter((a) => !a.startsWith('-')).map((a) => normalize(a.replace(/^~/, sh.vars.HOME || '~'), c.cwd));
    const dirs = (targets.length ? targets : [c.cwd]).filter((p) => sh.vfs.get(p)?.t === 'd');
    if (c.name === 'ls') {
      const all = /[aA]/.test(flags.replace(/--/g, ''));
      dirs.forEach((d) => (/R/.test(flags) ? walk(sh.vfs, d, 6, (p) => mark(p, all)) : mark(d, all)));
    } else if (c.name === 'tree') {
      dirs.forEach((d) => walk(sh.vfs, d, 6, (p) => mark(p, /a/.test(flags))));
    } else if (c.name === 'find') {
      const from = c.argv.slice(1).filter((a) => !a.startsWith('-')).slice(0, 1).map((a) => normalize(a, c.cwd));
      (from.length ? from : [c.cwd]).forEach((d) => walk(sh.vfs, d, 6, (p) => mark(p, true)));
    }
  }
  return next;
}

// The file (in this room) the last command was about, and what happened.
function lastAction(res, sh) {
  if (!res?.calls?.length) return null;
  for (let i = res.calls.length - 1; i >= 0; i -= 1) {
    const c = res.calls[i];
    if (['ls', 'pwd', 'whoami', 'clear', 'help', 'man', 'submit', 'status', 'echo'].includes(c.name)) continue;
    if (c.name === 'cd') return { kind: 'move' };
    for (const a of c.argv.slice(1).reverse()) {
      if (a.startsWith('-')) continue;
      const p = normalize(a.replace(/^~/, sh.vars.HOME || '~'), c.cwd);
      if (parentOf(p) === sh.cwd) return { kind: c.code === 0 ? 'touch' : 'fail', name: p.split('/').pop(), cmd: c.name };
    }
  }
  return null;
}

export default function Scope({ sh, version, res, scans, onPick, title = 'Drone cam' }) {
  const planRef = useRef(null);
  const [box, setBox] = useState({ w: 360, h: 420 });
  const [sweep, setSweep] = useState(0);
  const [alarm, setAlarm] = useState(false);

  useLayoutEffect(() => {
    const el = planRef.current;
    if (!el) return undefined;
    const measure = () => setBox({ w: Math.max(200, el.clientWidth - 24), h: Math.max(200, el.clientHeight - 22) });
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    return () => ro.disconnect();
  }, []);

  const room = useMemo(() => {
    const dir = sh.vfs.get(sh.cwd);
    const readable = !!dir && dir.t === 'd' && can(dir, sh.user, 'r');
    const scan = scans.get(key(sh.host, sh.cwd));
    const names = readable ? Object.keys(dir.ch) : [];
    const shown = names.filter((n) => scan?.all || !n.startsWith('.'));
    shown.sort((a, b) => (dir.ch[b].t === 'd') - (dir.ch[a].t === 'd') || a.replace(/^\./, '').localeCompare(b.replace(/^\./, '')));
    const items = shown.map((name) => {
      const node = dir.ch[name];
      return {
        name,
        node,
        kind: kindOf(node, name),
        hidden: name.startsWith('.'),
        exec: node.t === 'f' && !!(node.mode & 0o111),
        locked: !can(node, sh.user, node.t === 'd' ? 'x' : 'r'),
      };
    });
    return { items, scanned: !!scan, readable, hidden: names.filter((n) => n.startsWith('.')).length, all: !!scan?.all, total: names.filter((n) => !n.startsWith('.')).length };
    // `version` bumps after every command, which is when the filesystem can change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sh, version, scans, sh.cwd]);

  const act = useMemo(() => lastAction(res, sh), [res, sh]);

  // Sweep animation when this room was just scanned, alarm on denied actions.
  const wasScanned = useRef(new Set());
  useEffect(() => {
    const k = key(sh.host, sh.cwd);
    const lsNow = res?.calls?.some((c) => ['ls', 'tree', 'find'].includes(c.name));
    if (room.scanned && lsNow) { setSweep((n) => n + 1); wasScanned.current.add(k); }
    const denied = /Permission denied|Operation not permitted/.test(res?.err || '');
    if (denied || act?.kind === 'fail') {
      setAlarm(true);
      const id = setTimeout(() => setAlarm(false), 650);
      return () => clearTimeout(id);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);

  const cols = box.w < 300 ? 3 : box.w > 470 ? 5 : 4;
  const rows = Math.max(1, Math.floor((box.h - 46 + 6) / 80));
  const cap = cols * rows;
  const overflow = room.items.length > cap ? room.items.length - (cap - 1) : 0;
  const visible = overflow ? room.items.slice(0, cap - 1) : room.items;
  const cellW = (box.w - 24 - 6 * (cols - 1)) / cols;

  const targetIdx = act?.name ? visible.findIndex((it) => it.name === act.name) : -1;
  const at = (i) => ({ x: 12 + (i % cols) * (cellW + 6) + cellW / 2 - 13, y: 12 + Math.floor(i / cols) * 80 + 12 });
  const dock = { x: box.w / 2 - 13, y: box.h - 52 };
  const drone = targetIdx >= 0 && room.scanned ? at(targetIdx) : dock;

  const pick = (it) => {
    if (!onPick) return;
    if (it.node.t === 'd') onPick(`cd ${it.name}`);
    else if (it.exec) onPick(`./${it.name}`);
    else onPick(`cat ${it.name}`);
  };

  const unknownCount = Math.min(room.total, cap);
  const isRoot = sh.cwd === '/';

  return (
    <div className={`gh-scope-frame gh-hw gh-hw--olive`}>
      <div className="gh-scope-head">
        <Dymo>{title}</Dymo>
        <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span className="gh-label" style={{ fontSize: 10.5, color: '#c7bea6' }}>{room.scanned ? 'lit' : 'dark'}</span>
          <Lamp state={alarm ? 'red' : room.scanned ? 'green' : 'amber'} />
        </span>
      </div>
      <div className={`gh-scope gh-crt${alarm ? ' is-alarm' : ''}`}>
        <div className="gh-scope-path"><b className="gh-glow">{sh.user.name}@{sh.host}:{sh.cwd}</b><span>{room.scanned ? `${room.items.length} obj` : '---'}</span></div>
        <div className="gh-room-wrap" ref={planRef}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={key(sh.host, sh.cwd)}
              className={`gh-room-plan${room.scanned ? '' : ' is-dark'}`}
              initial={{ clipPath: 'inset(0 50% 0 50%)' }}
              animate={{ clipPath: 'inset(0 0% 0 0%)' }}
              exit={{ clipPath: 'inset(0 50% 0 50%)' }}
              transition={{ duration: 0.28, ease: [0.6, 0, 0.3, 1] }}
            >
              <div className="gh-room-grid" style={{ '--cols': cols }}>
                <AnimatePresence initial={false}>
                  {room.scanned && room.readable && visible.map((it, i) => (
                    <motion.button
                      key={it.name}
                      layout="position"
                      className={`gh-obj${it.hidden ? ' is-hidden' : ''}${it.exec ? ' is-exec' : ''}${i === targetIdx ? ' is-target' : ''}`}
                      initial={{ opacity: 0, scale: 0.3, filter: 'brightness(3)' }}
                      animate={{ opacity: 1, scale: 1, filter: 'brightness(1)', transition: { delay: Math.min(i, 20) * 0.025 } }}
                      exit={{ opacity: 0, y: 60, rotate: 35, scale: 0.4, transition: { duration: 0.55, ease: 'easeIn' } }}
                      onClick={() => pick(it)}
                      title={`${modeString(it.node)} ${it.node.owner}:${it.node.group}${it.node.t === 'l' ? ` → ${it.node.target}` : ''}`}
                    >
                      <Glyph kind={it.kind} />
                      <span className="gh-obj-name">{it.name}{it.node.t === 'd' ? '/' : ''}</span>
                      {it.locked && <span className="gh-obj-lock"><Glyph kind="lock" size={12} /></span>}
                    </motion.button>
                  ))}
                  {room.scanned && overflow > 0 && <div key="__more" className="gh-obj-more">+{overflow} more</div>}
                  {!room.scanned && room.readable && Array.from({ length: unknownCount }, (_, i) => (
                    <div key={`u${i}`} className="gh-obj is-unknown"><Glyph kind="unknown" /><span className="gh-obj-name">???</span></div>
                  ))}
                </AnimatePresence>
              </div>
              {!isRoot && (
                <button className="gh-exit" onClick={() => onPick?.('cd ..')} title="cd .. (up one level)">▲ .. exit</button>
              )}
              {sweep > 0 && room.scanned && <div key={sweep} className="gh-scan" />}
              {(!room.scanned || !room.readable) && (
                <div className="gh-room-dark" style={{ '--dx': `${drone.x + 13}px`, '--dy': `${drone.y + 13}px` }}>
                  {!room.readable
                    ? <><b>ACCESS DENIED</b><span>You lack read permission for this room.</span></>
                    : <><b>ROOM UNLIT</b><span>Sweep it with <b>ls</b>{room.hidden ? ' (faint signatures: try ls -a)' : ''}</span></>}
                </div>
              )}
              <motion.div className="gh-drone" initial={false} animate={{ x: drone.x, y: drone.y }} transition={{ type: 'spring', stiffness: 120, damping: 14 }}>
                <div className="gh-drone-beam" />
                <span style={{ color: '#ffd88a' }}><Glyph kind="drone" size={26} /></span>
              </motion.div>
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="gh-scope-foot">
          <span>{room.scanned ? (room.hidden && !room.all ? `${room.hidden} hidden signature${room.hidden > 1 ? 's' : ''}` : room.all && room.hidden ? `${room.hidden} hidden shown` : 'sweep complete') : 'awaiting sweep'}</span>
          <span>{room.scanned ? 'tap an object' : ''}</span>
        </div>
      </div>
    </div>
  );
}
