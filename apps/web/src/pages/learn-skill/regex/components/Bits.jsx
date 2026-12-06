import React, { useEffect, useMemo, useState } from 'react';
import { groupHue } from '../engine/explain.js';
import { splitPattern, tileKind, describeTile, face } from '../engine/tiles.js';
import { PLATE_LABEL } from '../data/kits.js';

// ── Typewriter text (click to finish) ──
export function Typed({ text, speed = 14, className, instant }) {
  const [n, setN] = useState(instant ? text.length : 0);
  useEffect(() => {
    if (instant) { setN(text.length); return undefined; }
    setN(0);
    let i = 0;
    const id = setInterval(() => {
      i += 2;
      setN(Math.min(i, text.length));
      if (i >= text.length) clearInterval(id);
    }, speed);
    return () => clearInterval(id);
  }, [text, instant, speed]);
  return (
    <span className={className} onClick={() => setN(text.length)}>
      {text.slice(0, n)}
      {n < text.length && <span className="cr-caret" />}
    </span>
  );
}

// ── Two-colour print that is slightly off register. `off` 0 = perfectly aligned. ──
export function Riso({ children, off = 1, as: Tag = 'span', className = '' }) {
  const d = Math.max(0, Math.min(1, off));
  return (
    <Tag className={`cr-riso ${className}`} style={{ '--dx': `${(d * 7).toFixed(2)}px`, '--dy': `${(d * -4).toFixed(2)}px` }}>
      <span className="cr-riso-b" aria-hidden="true">{children}</span>
      <span className="cr-riso-r">{children}</span>
    </Tag>
  );
}

// ── Registration mark, the crosshair printers put in the corners ──
export function RegMark({ className = '' }) {
  return (
    <svg className={`cr-regmark ${className}`} viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <circle cx="12" cy="12" r="6" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <path d="M12 0v24M0 12h24" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

// ── Oriole, the handler: a two-colour block-print bird ──
export function Oriole({ size = 52 }) {
  return (
    <svg className="cr-oriole" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="30" fill="#F4C23D" />
      <circle cx="32" cy="32" r="30" fill="none" stroke="#1E1B18" strokeWidth="2" strokeDasharray="2 3" />
      <g transform="translate(1.5 -1)" opacity="0.9">
        <path d="M12 40 C 18 27, 33 22, 45 26 L 53 21 L 50 30 C 46 41, 29 47, 12 40 Z" fill="#2D57C8" style={{ mixBlendMode: 'multiply' }} />
      </g>
      <path d="M12 40 C 18 27, 33 22, 45 26 L 53 21 L 50 30 C 46 41, 29 47, 12 40 Z" fill="#E2412E" style={{ mixBlendMode: 'multiply' }} />
      <path d="M20 38 C 27 31, 37 31, 44 33 C 37 40, 28 42, 20 38 Z" fill="#1E1B18" />
      <circle cx="44" cy="27" r="2.2" fill="#F2EBDC" />
      <circle cx="44.4" cy="27" r="1" fill="#1E1B18" />
      <path d="M50 25.5 L 59 25 L 51 29 Z" fill="#1E1B18" />
      <path d="M14 40 L 5 47 L 17 43 Z" fill="#1E1B18" />
    </svg>
  );
}

// ── Wax seals stand in for stars ──
export function Seal({ on, size = 22, label }) {
  return (
    <svg className={`cr-seal${on ? ' on' : ''}`} width={size} height={size} viewBox="0 0 32 32" role="img" aria-label={label || (on ? 'earned' : 'not earned')}>
      <path d="M16 1.5 L19 4.5 L23.2 3.6 L24.6 7.6 L28.6 9 L27.7 13.2 L30.5 16 L27.7 18.8 L28.6 23 L24.6 24.4 L23.2 28.4 L19 27.5 L16 30.5 L13 27.5 L8.8 28.4 L7.4 24.4 L3.4 23 L4.3 18.8 L1.5 16 L4.3 13.2 L3.4 9 L7.4 7.6 L8.8 3.6 L13 4.5 Z" />
      <circle cx="16" cy="16" r="8.5" className="cr-seal-ring" />
      <path d="M16 10.5 l1.7 3.6 3.9.5-2.9 2.7.8 3.9-3.5-2-3.5 2 .8-3.9-2.9-2.7 3.9-.5z" className="cr-seal-star" />
    </svg>
  );
}

export function Seals({ n = 0, max = 3, size = 18 }) {
  return (
    <span className="cr-seals" aria-label={`${n} of ${max} seals`}>
      {Array.from({ length: max }, (_, i) => <Seal key={i} on={i < n} size={size} label="" />)}
    </span>
  );
}

// ── A slug of metal type: one piece of a pattern ──
export function Slug({ text, kind, replacement = false, n, onClick, disabled, small, title, className = '', tabIndex, ...rest }) {
  const k = kind || (PLATE_LABEL[text] ? 'plate' : tileKind(text, replacement));
  const label = PLATE_LABEL[text] ? <><b>octet</b><i>{PLATE_LABEL[text]}</i></> : face(text);
  const tip = title || (PLATE_LABEL[text] ? `a cast plate: ${text}, one number from 0 to 255` : describeTile(text, replacement));
  const Tag = onClick ? 'button' : 'span';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      className={`cr-slug k-${k}${small ? ' sm' : ''}${disabled ? ' spent' : ''} ${className}`}
      onClick={onClick}
      disabled={onClick ? disabled : undefined}
      title={tip}
      aria-label={`${PLATE_LABEL[text] ? 'octet plate' : text === ' ' ? 'space' : text}: ${tip}${n !== undefined ? `, ${n} left` : ''}`}
      tabIndex={tabIndex}
      {...rest}
    >
      <span className="cr-slug-face">{label}</span>
      {n !== undefined && <span className="cr-slug-n">{n}</span>}
    </Tag>
  );
}

// A pattern printed as small slugs, for examples and the specimen book.
export function SlugLine({ pattern, replacement = false, small = true }) {
  const tiles = useMemo(() => splitPattern(pattern), [pattern]);
  return (
    <span className="cr-slugline">
      {tiles.map((t, i) => <Slug key={i} text={t} replacement={replacement} small={small} />)}
    </span>
  );
}

// ── Text with matches and capture groups inked in ──
// spans: [{ start, end, groups: [{ n, start, end }] }]
export function Highlighted({ text, spans = [], className = '', showBreaks = false }) {
  const nodes = useMemo(() => {
    const n = text.length;
    const matchAt = new Int32Array(n).fill(-1);
    const groupAt = new Int32Array(n).fill(0);
    const zeros = {};
    spans.forEach((s, si) => {
      if (s.end === s.start) { (zeros[s.start] = zeros[s.start] || []).push(si); return; }
      for (let i = s.start; i < s.end && i < n; i += 1) matchAt[i] = si;
      const gs = [...s.groups].sort((a, b) => (b.end - b.start) - (a.end - a.start));
      for (const g of gs) for (let i = g.start; i < g.end && i < n; i += 1) groupAt[i] = g.n;
    });
    const out = [];
    let i = 0;
    let key = 0;
    while (i <= n) {
      if (zeros[i]) out.push(<span key={`z${key++}`} className="cr-zero" title="zero-width match" />);
      if (i === n) break;
      const m = matchAt[i];
      const g = groupAt[i];
      let j = i + 1;
      while (j < n && matchAt[j] === m && groupAt[j] === g && !zeros[j]) j += 1;
      let chunk = text.slice(i, j);
      if (showBreaks) chunk = chunk.replace(/\n/g, '⏎\n');
      if (m < 0) out.push(<span key={key++}>{chunk}</span>);
      else {
        const first = i === spans[m].start;
        const last = j === spans[m].end;
        out.push(
          <mark key={key++} className={`cr-mk${m % 2 ? ' alt' : ''}${g ? ` cr-g${groupHue(g)}` : ''}${first ? ' first' : ''}${last ? ' last' : ''}`}>{chunk}</mark>,
        );
      }
      i = j;
    }
    return out;
  }, [text, spans, showBreaks]);
  return <span className={`cr-hl ${className}`}>{nodes}</span>;
}

// Make invisible characters visible in short values (evidence tickets).
export const visible = (s) => (s === null || s === undefined ? '∅' : s === '' ? '(empty)' : s.replace(/\n/g, '⏎').replace(/ /g, '·'));
