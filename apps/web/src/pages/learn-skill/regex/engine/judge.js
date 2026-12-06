// Pure judging logic for Cipher Room. It runs inside a Web Worker in the
// browser (so a pattern that backtracks forever can be killed) and directly
// in Node for tools/test-regex-levels.mjs.

export const UI_FLAGS = ['g', 'i', 'm', 's', 'u'];
const MAX_MATCHES = 400;

export function cleanFlags(flags = '') {
  return UI_FLAGS.filter((f) => flags.includes(f)).join('');
}

// Compile with the d flag so match indices (and group indices) are available.
export function compile(pattern, flags, { addG = false, dropG = false } = {}) {
  let f = cleanFlags(flags);
  if (dropG) f = f.replace('g', '');
  if (addG && !f.includes('g')) f += 'g';
  try {
    return { re: new RegExp(pattern, `${f}d`) };
  } catch (e) {
    return { error: String(e.message || e).replace(/^Invalid regular expression: /, '') };
  }
}

function spanOf(m) {
  const groups = [];
  const nameOf = {};
  if (m.indices.groups) {
    for (const [name, idx] of Object.entries(m.indices.groups)) {
      if (!idx) continue;
      for (let i = 1; i < m.indices.length; i += 1) {
        const g = m.indices[i];
        if (g && g[0] === idx[0] && g[1] === idx[1] && !nameOf[i]) { nameOf[i] = name; break; }
      }
    }
  }
  for (let i = 1; i < m.indices.length; i += 1) {
    const g = m.indices[i];
    if (g) groups.push({ n: i, name: nameOf[i] || null, start: g[0], end: g[1] });
  }
  return { start: m.indices[0][0], end: m.indices[0][1], text: m[0], groups };
}

// Every match of a global regex, with indices. Empty matches advance by one.
export function allMatches(re, text, limit = MAX_MATCHES) {
  const out = [];
  re.lastIndex = 0;
  if (!re.global) {
    const m = re.exec(text);
    if (m) out.push({ m, span: spanOf(m) });
    return out;
  }
  let m;
  while ((m = re.exec(text)) && out.length < limit) {
    out.push({ m, span: spanOf(m) });
    if (m[0] === '') {
      const cp = text.codePointAt(re.lastIndex);
      re.lastIndex += re.unicode && cp > 0xffff ? 2 : 1;
    }
  }
  return out;
}

function collectOf(m, collect) {
  if (!collect) return m[0];
  if (typeof collect === 'number') return m[collect] ?? null;
  return m.groups?.[collect] ?? null;
}

// Similarity between two strings, 0..1 (edit distance based). Strings here are short.
export function similarity(a, b) {
  if (a === b) return 1;
  const n = a.length;
  const k = b.length;
  if (!n || !k) return 0;
  let prev = Array.from({ length: k + 1 }, (_, j) => j);
  for (let i = 1; i <= n; i += 1) {
    const cur = [i];
    for (let j = 1; j <= k; j += 1) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return Math.max(0, 1 - prev[k] / Math.max(n, k));
}

function checkRequires(level, pattern, flags) {
  return (level.requires || [])
    .filter((q) => (q.has ? !pattern.includes(q.has) : !cleanFlags(flags).includes(q.flag)))
    .map((q) => q.label);
}

// attempt = { pattern, flags, replace }
export function judge(level, attempt) {
  const pattern = attempt.pattern || '';
  const flags = cleanFlags(attempt.flags);
  const mode = level.mode;
  const base = { mode, ok: false, empty: !pattern, error: null, requireFails: [], score: 0 };

  if (mode === 'lab') {
    if (!pattern) return { ...base, spans: [], output: null };
    const c = compile(pattern, flags);
    if (c.error) return { ...base, error: c.error, spans: [] };
    const spans = allMatches(c.re, level.text).map((x) => x.span);
    let output = null;
    if (attempt.replace !== undefined && attempt.replace !== null) {
      const r = compile(pattern, flags);
      output = level.text.replace(r.re, attempt.replace);
    }
    // Secret: a pattern that matches exactly its own text.
    const q = compile(pattern, flags, { dropG: true }).re.exec(pattern);
    const quine = pattern.length >= 3 && !!q && q.index === 0 && q[0] === pattern;
    return { ...base, ok: true, spans, output, count: spans.length, quine };
  }

  if (mode === 'match') {
    const rows = [
      ...level.targets.map((text) => ({ text, kind: 'target' })),
      ...level.decoys.map((text) => ({ text, kind: 'decoy' })),
    ];
    if (!pattern) {
      return { ...base, rows: rows.map((r) => ({ ...r, matched: false, ok: r.kind === 'decoy', spans: [] })), score: 0 };
    }
    const c = compile(pattern, flags, { dropG: true });
    if (c.error) return { ...base, error: c.error, rows: rows.map((r) => ({ ...r, matched: false, ok: false, spans: [] })) };
    const judged = rows.map((r) => {
      const found = allMatches(c.re, r.text);
      const matched = found.length > 0;
      return { ...r, matched, ok: r.kind === 'target' ? matched : !matched, spans: found.map((x) => x.span) };
    });
    const good = judged.filter((r) => r.ok).length;
    const requireFails = checkRequires(level, pattern, flags);
    return { ...base, rows: judged, score: good / judged.length, ok: good === judged.length && !requireFails.length, requireFails };
  }

  if (mode === 'extract') {
    if (!pattern) return { ...base, spans: [], collected: [], want: level.want };
    const c = compile(pattern, flags, { addG: true });
    if (c.error) return { ...base, error: c.error, spans: [], collected: [], want: level.want };
    const found = allMatches(c.re, level.text);
    const collected = found.map((x) => collectOf(x.m, level.collect));
    const want = level.want;
    const n = Math.max(want.length, collected.length);
    let good = 0;
    for (let i = 0; i < n; i += 1) if (collected[i] === want[i]) good += 1;
    const requireFails = checkRequires(level, pattern, flags);
    return {
      ...base,
      spans: found.map((x) => x.span),
      collected,
      want,
      score: n ? good / n : 0,
      ok: good === want.length && collected.length === want.length && !requireFails.length,
      requireFails,
      truncated: found.length >= MAX_MATCHES,
    };
  }

  if (mode === 'replace') {
    if (!pattern) return { ...base, spans: [], output: level.text, want: level.want, score: similarity(level.text, level.want) * 0.5 };
    const c = compile(pattern, flags);
    if (c.error) return { ...base, error: c.error, spans: [], output: level.text, want: level.want };
    const spans = allMatches(c.re, level.text).map((x) => x.span);
    const r = compile(pattern, flags);
    const output = level.text.replace(r.re, attempt.replace ?? '');
    const requireFails = checkRequires(level, pattern, flags);
    return {
      ...base,
      spans,
      output,
      want: level.want,
      score: similarity(output, level.want),
      ok: output === level.want && !requireFails.length,
      requireFails,
    };
  }

  return { ...base, error: `Unknown mode ${mode}` };
}
