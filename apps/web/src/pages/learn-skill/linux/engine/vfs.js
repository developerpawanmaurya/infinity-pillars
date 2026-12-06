// An in-memory Unix filesystem: directories, files, symlinks, owners, modes
// and timestamps. Plain objects all the way down so a whole ship can be cloned
// with structuredClone and reset between missions.

export const SHIP_EPOCH = Date.UTC(2387, 2, 14, 6, 12, 0); // 14 Mar 2387, 06:12 ship time

export const USERS = {
  root: { name: 'root', uid: 0, gid: 0, groups: ['root'], home: '/root' },
  cadet: { name: 'cadet', uid: 1000, gid: 1000, groups: ['cadet', 'crew'], home: '/home/cadet' },
  captain: { name: 'captain', uid: 1001, gid: 1001, groups: ['captain', 'crew', 'officers'], home: '/home/captain' },
  vesta: { name: 'vesta', uid: 900, gid: 900, groups: ['vesta'], home: '/opt/vesta' },
  engineer: { name: 'engineer', uid: 1002, gid: 1002, groups: ['engineer', 'crew'], home: '/home/engineer' },
  medic: { name: 'medic', uid: 1003, gid: 1003, groups: ['medic', 'crew'], home: '/home/medic' },
  relay: { name: 'relay', uid: 2000, gid: 2000, groups: ['relay'], home: '/home/relay' },
};

export class FsError extends Error {
  constructor(code, msg) { super(msg); this.code = code; }
}

const dirNode = (o = {}) => ({ t: 'd', mode: 0o755, owner: 'root', group: 'root', mtime: SHIP_EPOCH, ch: {}, ...o });
const fileNode = (c = '', o = {}) => ({ t: 'f', mode: 0o644, owner: 'root', group: 'root', mtime: SHIP_EPOCH, c, ...o });

export function splitPath(p) {
  return p.split('/').filter((x) => x.length);
}

export function normalize(path, cwd = '/') {
  const parts = path.startsWith('/') ? [] : splitPath(cwd);
  for (const seg of splitPath(path)) {
    if (seg === '.') continue;
    if (seg === '..') parts.pop();
    else parts.push(seg);
  }
  return `/${parts.join('/')}`;
}

export const dirname = (p) => {
  const n = normalize(p);
  if (n === '/') return '/';
  const i = n.lastIndexOf('/');
  return i <= 0 ? '/' : n.slice(0, i);
};
export const basename = (p) => {
  const s = splitPath(p);
  return s.length ? s[s.length - 1] : '/';
};

export function can(node, user, what) {
  if (!node) return false;
  const bit = what === 'r' ? 4 : what === 'w' ? 2 : 1;
  if (user.uid === 0) {
    if (what === 'x' && node.t === 'f') return (node.mode & 0o111) !== 0;
    return true;
  }
  if (node.owner === user.name) return ((node.mode >> 6) & bit) !== 0;
  if (user.groups.includes(node.group)) return ((node.mode >> 3) & bit) !== 0;
  return (node.mode & bit) !== 0;
}

export function modeString(node) {
  const type = node.t === 'd' ? 'd' : node.t === 'l' ? 'l' : '-';
  const m = node.t === 'l' ? 0o777 : node.mode;
  const tri = (v) => `${v & 4 ? 'r' : '-'}${v & 2 ? 'w' : '-'}${v & 1 ? 'x' : '-'}`;
  return type + tri((m >> 6) & 7) + tri((m >> 3) & 7) + tri(m & 7);
}

export const sizeOf = (node) => (node.t === 'd' ? 4096 : node.t === 'l' ? node.target.length : node.size ?? new TextEncoder().encode(node.c || '').length);

export class VFS {
  constructor(root) {
    this.root = root || dirNode();
    this.clock = SHIP_EPOCH + 60_000;
  }

  clone() {
    const v = new VFS(structuredClone(this.root));
    v.clock = this.clock;
    return v;
  }

  tick() { this.clock += 1000; return this.clock; }

  // Walk to a path. Returns { node, abs } (node null when missing) or throws on
  // a component that isn't a directory / can't be searched.
  lookup(path, cwd = '/', { follow = true, user = null } = {}) {
    let abs = normalize(path, cwd);
    let depth = 0;
    for (;;) {
      const segs = splitPath(abs);
      let node = this.root;
      let cur = '';
      let restarted = false;
      for (let i = 0; i < segs.length; i += 1) {
        if (node.t !== 'd') throw new FsError('ENOTDIR', 'Not a directory');
        if (user && !can(node, user, 'x')) throw new FsError('EACCES', 'Permission denied');
        const child = node.ch[segs[i]];
        const last = i === segs.length - 1;
        if (!child) {
          return { node: null, abs: `${cur}/${segs.slice(i).join('/')}`, parentNode: last ? node : null };
        }
        if (child.t === 'l' && (!last || follow)) {
          depth += 1;
          if (depth > 20) throw new FsError('ELOOP', 'Too many levels of symbolic links');
          const base = cur || '/';
          abs = normalize([child.target, ...segs.slice(i + 1)].join('/'), base);
          restarted = true;
          break;
        }
        node = child;
        cur = `${cur}/${segs[i]}`;
      }
      if (!restarted) return { node, abs: cur || '/' };
    }
  }

  get(path, cwd = '/', opts) {
    try { return this.lookup(path, cwd, opts).node; } catch { return null; }
  }

  // Parent directory node + final name, for creating things.
  parentOf(path, cwd = '/', user = null) {
    const abs = normalize(path, cwd);
    if (abs === '/') throw new FsError('EEXIST', 'File exists');
    const pd = dirname(abs);
    const { node } = this.lookup(pd, '/', { user });
    if (!node) throw new FsError('ENOENT', 'No such file or directory');
    if (node.t !== 'd') throw new FsError('ENOTDIR', 'Not a directory');
    return { dir: node, name: basename(abs), abs, dirPath: pd };
  }

  // ── Building helpers (no permission checks; used to set up the ship) ──
  mkdirp(path, o = {}) {
    let node = this.root;
    for (const seg of splitPath(normalize(path))) {
      if (!node.ch[seg]) node.ch[seg] = dirNode(o);
      node = node.ch[seg];
    }
    return node;
  }

  put(path, content = '', o = {}) {
    const abs = normalize(path);
    const parent = this.mkdirp(dirname(abs), o.dirOwner ? { owner: o.dirOwner, group: o.dirGroup || o.dirOwner } : {});
    const { dirOwner, dirGroup, ...rest } = o;
    parent.ch[basename(abs)] = fileNode(content, rest);
    return parent.ch[basename(abs)];
  }

  link(path, target, o = {}) {
    const abs = normalize(path);
    const parent = this.mkdirp(dirname(abs));
    parent.ch[basename(abs)] = { t: 'l', target, owner: 'root', group: 'root', mode: 0o777, mtime: SHIP_EPOCH, ...o };
  }

  chownTree(path, owner, group = owner) {
    const n = this.get(path);
    const walk = (x) => {
      x.owner = owner;
      x.group = group;
      if (x.t === 'd') Object.values(x.ch).forEach(walk);
    };
    if (n) walk(n);
  }

  read(path, cwd = '/') {
    const n = this.get(path, cwd);
    return n && n.t === 'f' ? n.c : null;
  }

  // Every path under a directory, depth first (for find, du, the tree view).
  walk(path, fn, cwd = '/') {
    const start = this.lookup(path, cwd, { follow: true }).node;
    const visit = (node, p, depth) => {
      fn(node, p, depth);
      if (node.t === 'd') {
        for (const name of Object.keys(node.ch).sort()) visit(node.ch[name], p === '/' ? `/${name}` : `${p}/${name}`, depth + 1);
      }
    };
    if (start) visit(start, normalize(path, cwd), 0);
  }
}

export { dirNode, fileNode };
