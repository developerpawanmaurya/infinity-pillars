import React from 'react';

// Hand-drawn line glyphs for the drone scope: what a file "is" aboard ship.
// All are 32x32, stroked in currentColor.
const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' };

const shapes = {
  // a floor hatch with a locking wheel
  hatch: (
    <>
      <rect x="3" y="3" width="26" height="26" rx="3" {...P} />
      <rect x="6" y="6" width="20" height="20" rx="2" {...P} strokeDasharray="2 2" opacity="0.6" />
      <circle cx="16" cy="16" r="6" {...P} />
      <path d="M16 8v4M16 20v4M8 16h4M20 16h4" {...P} />
      <circle cx="16" cy="16" r="1.6" fill="currentColor" />
    </>
  ),
  // a datapad with text lines
  pad: (
    <>
      <rect x="7" y="3" width="18" height="26" rx="2.5" {...P} />
      <path d="M11 9h10M11 13h10M11 17h7M11 21h9" {...P} opacity="0.85" />
      <circle cx="16" cy="26" r="0.8" fill="currentColor" />
    </>
  ),
  // a tape reel for logs
  reel: (
    <>
      <rect x="3" y="7" width="26" height="18" rx="2.5" {...P} />
      <circle cx="10.5" cy="16" r="4.2" {...P} />
      <circle cx="21.5" cy="16" r="4.2" {...P} />
      <circle cx="10.5" cy="16" r="1" fill="currentColor" />
      <circle cx="21.5" cy="16" r="1" fill="currentColor" />
      <path d="M10.5 20.2h11" {...P} />
    </>
  ),
  // a machine with a lever: an executable
  machine: (
    <>
      <rect x="4" y="9" width="20" height="19" rx="2" {...P} />
      <rect x="7.5" y="12.5" width="13" height="6" rx="1" {...P} />
      <path d="M8 23h2M12 23h2M16 23h2" {...P} />
      <path d="M24 16h2.5V6" {...P} />
      <circle cx="26.5" cy="5" r="2" {...P} />
    </>
  ),
  // a cargo crate: archives
  crate: (
    <>
      <rect x="4" y="6" width="24" height="21" rx="1.5" {...P} />
      <path d="M4 6l24 21M28 6L4 27" {...P} opacity="0.7" />
      <path d="M4 11h24M4 22h24" {...P} />
    </>
  ),
  // a circuit board: config
  chip: (
    <>
      <rect x="8" y="8" width="16" height="16" rx="1.5" {...P} />
      <path d="M12 8V4M16 8V4M20 8V4M12 28v-4M16 28v-4M20 28v-4M8 12H4M8 16H4M8 20H4M28 12h-4M28 16h-4M28 20h-4" {...P} />
      <rect x="12.5" y="12.5" width="7" height="7" {...P} opacity="0.7" />
    </>
  ),
  // a patch cable: symlink
  cable: (
    <>
      <path d="M5 24c6 0 6-16 12-16s6 10 10 10" {...P} />
      <rect x="2" y="21" width="6" height="6" rx="1" {...P} />
      <path d="M27 15v6M30 16v4" {...P} />
    </>
  ),
  // a gas canister: anything else
  canister: (
    <>
      <path d="M10 8h12v18a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2z" {...P} />
      <path d="M13 8V5h6v3M10 13h12M10 22h12" {...P} />
    </>
  ),
  // the drone
  drone: (
    <>
      <circle cx="16" cy="16" r="6" fill="#1a1208" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="16" cy="16" r="2.2" fill="currentColor" />
      <path d="M10.5 10.5L6 6M21.5 10.5L26 6M10.5 21.5L6 26M21.5 21.5L26 26" {...P} strokeWidth="1.8" />
      <circle cx="5" cy="5" r="3" {...P} />
      <circle cx="27" cy="5" r="3" {...P} />
      <circle cx="5" cy="27" r="3" {...P} />
      <circle cx="27" cy="27" r="3" {...P} />
    </>
  ),
  lock: (
    <>
      <rect x="7" y="14" width="18" height="13" rx="2" fill="currentColor" stroke="none" />
      <path d="M11 14v-4a5 5 0 0 1 10 0v4" fill="none" stroke="currentColor" strokeWidth="3" />
    </>
  ),
  unknown: (
    <>
      <rect x="5" y="5" width="22" height="22" rx="3" {...P} strokeDasharray="3 3" />
      <path d="M13 13a3 3 0 1 1 4 2.8c-1 .4-1 1.2-1 2.2M16 22v.5" {...P} />
    </>
  ),
};

export function Glyph({ kind, size = 32, className }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} className={className} aria-hidden="true">
      {shapes[kind] || shapes.canister}
    </svg>
  );
}

// What a node looks like aboard: decided by type, mode and name.
export function kindOf(node, name) {
  if (!node) return 'unknown';
  if (node.t === 'd') return 'hatch';
  if (node.t === 'l') return 'cable';
  if (node.arch || /\.(tar|gz|tgz|zip|bak)$/.test(name)) return 'crate';
  if (node.mode & 0o111 || /\.sh$/.test(name)) return 'machine';
  if (/\.log$|log$|\.\d$/.test(name)) return 'reel';
  if (/\.(conf|cfg|ini|ya?ml|json|service|timer)$|^\.|rc$|crontab|hosts|passwd|group|shadow|sudoers/.test(name)) return 'chip';
  if (/\.(txt|md)$|README|NOTES?|todo|manifest/i.test(name)) return 'pad';
  return 'pad';
}
