// Decides whether the learner's result proves the case.

const norm = (v) => {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return Math.round(v * 100) / 100;
  if (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v.trim())) return v.trim();
  return v;
};

const rowKey = (r) => JSON.stringify(r.map(norm));

function sameTable(a, b, ordered) {
  if (a.rows.length !== b.rows.length) return false;
  const ka = a.rows.map(rowKey);
  const kb = b.rows.map(rowKey);
  if (!ordered) { ka.sort(); kb.sort(); }
  return ka.every((k, i) => k === kb[i]);
}

// user / expected: { columns, rows } (or for state cases: { checks: [...] })
export function judge(caseDef, user, expected) {
  if (user.error) return { ok: false, reason: 'error' };
  if (caseDef.require) {
    for (const [re, msg] of caseDef.require) {
      if (!new RegExp(re, 'i').test(user.sql || '')) return { ok: false, reason: 'require', message: msg };
    }
  }
  if (caseDef.checks) {
    for (let i = 0; i < caseDef.checks.length; i += 1) {
      const u = user.checks?.[i];
      const e = expected.checks[i];
      if (!u || u.error) return { ok: false, reason: 'state', message: 'The records are not in the state the case needs yet.' };
      if (!sameTable(u, e, true)) {
        return { ok: false, reason: 'state', message: caseDef.stateMessage || 'The records are not in the state the case needs yet.', expected: e, actual: u };
      }
    }
    return { ok: true };
  }
  if (!user.columns) return { ok: false, reason: 'shape', message: 'Your query did not return any rows to check.' };
  if (user.columns.length !== expected.columns.length) {
    return { ok: false, reason: 'shape', message: `The evidence has ${expected.columns.length} column${expected.columns.length === 1 ? '' : 's'}; your result has ${user.columns.length}.` };
  }
  if (caseDef.columnNames) {
    const want = expected.columns.map((c) => c.toLowerCase());
    const got = user.columns.map((c) => c.toLowerCase());
    if (want.join('|') !== got.join('|')) {
      return { ok: false, reason: 'names', message: `Name the columns exactly: ${expected.columns.join(', ')}.` };
    }
  }
  if (user.rows.length !== expected.rows.length) {
    return { ok: false, reason: 'count', message: `The evidence has ${expected.rows.length} row${expected.rows.length === 1 ? '' : 's'}; your result has ${user.rows.length}.` };
  }
  if (!sameTable(user, expected, false)) {
    return { ok: false, reason: 'values', message: 'Right shape, but some values do not match the records.' };
  }
  if (caseDef.ordered && !sameTable(user, expected, true)) {
    return { ok: false, reason: 'order', message: 'Right rows, wrong order. Check your ORDER BY.' };
  }
  return { ok: true };
}
