// A small YAML reader for the subset that Compose files and Kubernetes
// manifests use: block mappings and sequences, quoted and plain scalars,
// flow [lists] and {maps}, | and > block text, comments and --- documents.
// Errors carry a line number and a plain-English explanation, because a
// learner's first YAML bug is almost always indentation.

export class YamlError extends Error {
  constructor(message, line) {
    super(line ? `line ${line}: ${message}` : message);
    this.line = line;
  }
}

function stripComment(s) {
  let q = null;
  for (let i = 0; i < s.length; i += 1) {
    const c = s[i];
    if (q) { if (c === q) q = null; continue; }
    if (c === '"' || c === "'") { q = c; continue; }
    if (c === '#' && (i === 0 || /\s/.test(s[i - 1]))) return s.slice(0, i);
  }
  return s;
}

// Finds the "key: value" split, ignoring colons inside quotes or with no space after them (8080:80).
function splitKey(text) {
  let q = null;
  let depth = 0;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (q) { if (c === q) q = null; continue; }
    if ((c === '"' || c === "'") && (i === 0 || depth > 0 || /[\s[{,]/.test(text[i - 1]))) { q = c; continue; }
    if (c === '[' || c === '{') depth += 1;
    if (c === ']' || c === '}') depth -= 1;
    if (c === ':' && depth === 0 && (i === text.length - 1 || text[i + 1] === ' ')) {
      return [text.slice(0, i).trim(), text.slice(i + 1).trim()];
    }
  }
  return null;
}

function unquoteKey(k) {
  if ((k.startsWith('"') && k.endsWith('"')) || (k.startsWith("'") && k.endsWith("'"))) return k.slice(1, -1);
  return k;
}

export function parseScalar(raw, line) {
  const s = raw.trim();
  if (s === '' || s === '~' || s === 'null' || s === 'Null' || s === 'NULL') return null;
  if (s.startsWith('"')) {
    if (!s.endsWith('"') || s.length < 2) throw new YamlError('a "double-quoted" string is missing its closing quote', line);
    try { return JSON.parse(s); } catch { return s.slice(1, -1); }
  }
  if (s.startsWith("'")) {
    if (!s.endsWith("'") || s.length < 2) throw new YamlError("a 'single-quoted' string is missing its closing quote", line);
    return s.slice(1, -1).replace(/''/g, "'");
  }
  if (s.startsWith('[') || s.startsWith('{')) return parseFlow(s, line);
  if (/^(true|True|TRUE|yes|Yes|on|On)$/.test(s)) return s.toLowerCase() === 'true' ? true : s;
  if (/^(false|False|FALSE)$/.test(s)) return false;
  if (/^[-+]?\d+$/.test(s)) return parseInt(s, 10);
  if (/^[-+]?(\d+\.\d*|\.\d+)([eE][-+]?\d+)?$/.test(s)) return parseFloat(s);
  if (s.startsWith('&') || s.startsWith('*')) throw new YamlError('anchors and aliases (& and *) are not supported in this game', line);
  return s;
}

function parseFlow(src, line) {
  let i = 0;
  const ws = () => { while (i < src.length && /\s/.test(src[i])) i += 1; };
  const value = () => {
    ws();
    if (src[i] === '[') {
      i += 1;
      const out = [];
      ws();
      if (src[i] === ']') { i += 1; return out; }
      for (;;) {
        out.push(value());
        ws();
        if (src[i] === ',') { i += 1; continue; }
        if (src[i] === ']') { i += 1; return out; }
        throw new YamlError('a [flow list] is missing a comma or its closing ]', line);
      }
    }
    if (src[i] === '{') {
      i += 1;
      const out = {};
      ws();
      if (src[i] === '}') { i += 1; return out; }
      for (;;) {
        ws();
        let k = '';
        if (src[i] === '"' || src[i] === "'") {
          const q = src[i]; i += 1;
          while (i < src.length && src[i] !== q) { k += src[i]; i += 1; }
          i += 1;
        } else {
          while (i < src.length && src[i] !== ':') { k += src[i]; i += 1; }
        }
        ws();
        if (src[i] !== ':') throw new YamlError('a {flow map} entry needs "key: value"', line);
        i += 1;
        out[k.trim()] = value();
        ws();
        if (src[i] === ',') { i += 1; continue; }
        if (src[i] === '}') { i += 1; return out; }
        throw new YamlError('a {flow map} is missing a comma or its closing }', line);
      }
    }
    let tok = '';
    if (src[i] === '"' || src[i] === "'") {
      const q = src[i];
      tok += src[i]; i += 1;
      while (i < src.length && src[i] !== q) { tok += src[i]; i += 1; }
      tok += src[i] || ''; i += 1;
    } else {
      while (i < src.length && !/[,\]}]/.test(src[i])) { tok += src[i]; i += 1; }
    }
    return parseScalar(tok, line);
  };
  const v = value();
  ws();
  if (i < src.length) throw new YamlError(`unexpected "${src.slice(i, i + 8)}" after a flow value`, line);
  return v;
}

function tokenize(text) {
  const lines = [];
  text.split(/\r?\n/).forEach((raw, idx) => {
    const n = idx + 1;
    const lead = raw.match(/^[ \t]*/)[0];
    if (lead.includes('\t') && raw.trim()) throw new YamlError('YAML does not allow tabs for indentation: use spaces', n);
    lines.push({ n, raw, indent: lead.length });
  });
  return lines;
}

// Parses one document (an array of {n, raw, indent} lines).
function parseDoc(lines) {
  const items = [];
  for (const l of lines) {
    const text = stripComment(l.raw).trimEnd();
    if (!text.trim()) { items.push({ ...l, blank: true, text: '' }); continue; }
    items.push({ ...l, text: text.slice(l.indent) });
  }
  let pos = 0;
  const peek = () => { while (pos < items.length && items[pos].blank) pos += 1; return items[pos]; };

  function blockScalar(style, parentIndent) {
    const out = [];
    let ind = null;
    while (pos < items.length) {
      const it = items[pos];
      if (!it.blank && it.indent <= parentIndent) break;
      if (it.blank) { out.push(''); pos += 1; continue; }
      if (ind === null) ind = it.indent;
      out.push(it.raw.slice(ind));
      pos += 1;
    }
    while (out.length && out[out.length - 1] === '') out.pop();
    return style.startsWith('>') ? `${out.join(' ').replace(/ {2,}/g, ' ')}\n` : `${out.join('\n')}\n`;
  }

  function parseValue(rest, it, indent) {
    if (rest === '|' || rest === '|-' || rest === '>' || rest === '>-') {
      const v = blockScalar(rest, indent);
      return rest.endsWith('-') ? v.replace(/\n$/, '') : v;
    }
    if (rest !== '') return parseScalar(rest, it.n);
    const nx = peek();
    if (!nx) return null;
    if (nx.indent > indent) return parseBlock(nx.indent);
    if (nx.indent === indent && nx.text.startsWith('- ')) return parseBlock(indent, true);
    if (nx.indent === indent && nx.text === '-') return parseBlock(indent, true);
    return null;
  }

  function parseBlock(indent, seqOnly = false) {
    const first = peek();
    if (!first) return null;
    const isSeq = first.text === '-' || first.text.startsWith('- ');
    if (isSeq) {
      const arr = [];
      for (;;) {
        const it = peek();
        if (!it || it.indent < indent) break;
        if (it.indent > indent) throw new YamlError('this line is indented more than the list items around it', it.n);
        if (!(it.text === '-' || it.text.startsWith('- '))) {
          if (seqOnly) break;
          throw new YamlError('expected a "- " list item here (mixing list items and keys at one level)', it.n);
        }
        const after = it.text === '-' ? '' : it.text.slice(2);
        const lead = after.length - after.trimStart().length;
        const content = after.trimStart();
        if (content === '') {
          pos += 1;
          const nx = peek();
          arr.push(nx && nx.indent > indent ? parseBlock(nx.indent) : null);
          continue;
        }
        // "- key: value" starts a mapping whose keys line up after the dash.
        const kv = splitKey(content);
        if (kv && !content.startsWith('"') && !content.startsWith("'") && !content.startsWith('[') && !content.startsWith('{')) {
          items[pos] = { ...it, indent: indent + 2 + lead, text: content };
          arr.push(parseBlock(indent + 2 + lead));
        } else {
          pos += 1;
          arr.push(parseValue(content, it, indent));
        }
      }
      return arr;
    }
    const obj = {};
    for (;;) {
      const it = peek();
      if (!it || it.indent < indent) break;
      if (it.indent > indent) throw new YamlError('this line is indented further than the keys above it; check its spaces', it.n);
      if (it.text.startsWith('- ')) throw new YamlError('a "- " list item cannot sit beside keys at the same indent', it.n);
      const kv = splitKey(it.text);
      if (!kv) throw new YamlError(`expected "key: value" but found "${it.text.slice(0, 40)}" (is a colon missing, or a space after it?)`, it.n);
      const key = unquoteKey(kv[0]);
      if (Object.prototype.hasOwnProperty.call(obj, key)) throw new YamlError(`the key "${key}" appears twice in the same map`, it.n);
      pos += 1;
      obj[key] = parseValue(kv[1], it, indent);
    }
    return obj;
  }

  const first = peek();
  if (!first) return null;
  if (first.indent !== 0) throw new YamlError('the first line of a document should not be indented', first.n);
  const v = parseBlock(0);
  const left = peek();
  if (left) throw new YamlError('this line is indented less than its block but does not match any parent key', left.n);
  return v;
}

// Returns every document in the text (skipping empty ones).
export function parseYamlAll(text) {
  const lines = tokenize(text);
  const docs = [];
  let cur = [];
  for (const l of lines) {
    if (/^---\s*(#.*)?$/.test(l.raw)) { docs.push(cur); cur = []; continue; }
    if (/^\.\.\.\s*$/.test(l.raw)) continue;
    cur.push(l);
  }
  docs.push(cur);
  return docs.map(parseDoc).filter((d) => d !== null && d !== undefined);
}

export function parseYaml(text) {
  const all = parseYamlAll(text);
  return all[0] ?? null;
}

// Small YAML writer for "kubectl get -o yaml" style output.
export function toYaml(v, ind = 0) {
  const pad = ' '.repeat(ind);
  const scalar = (x) => {
    if (x === null || x === undefined) return 'null';
    if (typeof x === 'string') return /^[\w./-][\w ./:@-]*$/.test(x) && !/^(true|false|null|\d+)$/.test(x) && !x.includes(': ') ? x : JSON.stringify(x);
    return String(x);
  };
  if (Array.isArray(v)) {
    if (!v.length) return `${pad}[]\n`;
    return v.map((x) => {
      if (x && typeof x === 'object' && !Array.isArray(x) && Object.keys(x).length) {
        const inner = toYaml(x, ind + 2);
        return `${pad}- ${inner.slice(ind + 2)}`;
      }
      return `${pad}- ${scalar(x)}\n`;
    }).join('');
  }
  if (v && typeof v === 'object') {
    const keys = Object.keys(v);
    if (!keys.length) return `${pad}{}\n`;
    return keys.map((k) => {
      const x = v[k];
      if (x && typeof x === 'object' && (Array.isArray(x) ? x.length : Object.keys(x).length)) {
        return `${pad}${k}:\n${toYaml(x, Array.isArray(x) ? ind : ind + 2)}`;
      }
      return `${pad}${k}: ${Array.isArray(x) ? '[]' : x && typeof x === 'object' ? '{}' : scalar(x)}\n`;
    }).join('');
  }
  return `${pad}${scalar(v)}\n`;
}
