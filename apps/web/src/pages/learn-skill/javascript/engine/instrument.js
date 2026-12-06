// Parses the learner's JavaScript with acorn before it runs. That gives two
// things: a syntax error with an exact line and column (instead of the
// browser's vaguer message), and a loop guard. Every loop body gets a call to
// __guard(), which throws once a loop has spun far too long, so `while (true)`
// stops with a friendly message instead of freezing the tab.
// The guard is inserted on the same line, so line numbers in errors still
// match what the learner sees in the editor.
import { parse } from 'acorn';

const LOOPS = new Set(['ForStatement', 'ForInStatement', 'ForOfStatement', 'WhileStatement', 'DoWhileStatement']);

function walk(node, visit) {
  if (!node || typeof node.type !== 'string') return;
  visit(node);
  for (const key of Object.keys(node)) {
    if (key === 'loc') continue;
    const v = node[key];
    if (Array.isArray(v)) v.forEach((c) => c && typeof c === 'object' && walk(c, visit));
    else if (v && typeof v === 'object' && typeof v.type === 'string') walk(v, visit);
  }
}

export function instrument(code) {
  let ast;
  try {
    ast = parse(code, { ecmaVersion: 'latest', sourceType: 'script', locations: true, allowHashBang: true });
  } catch (e) {
    const message = String(e.message || e).replace(/\s*\(\d+:\d+\)$/, '');
    return { error: { type: 'SyntaxError', message, line: e.loc?.line ?? null, col: e.loc ? e.loc.column + 1 : null } };
  }
  const edits = [];
  walk(ast, (n) => {
    if (!LOOPS.has(n.type)) return;
    const b = n.body;
    if (b.type === 'BlockStatement') edits.push({ at: b.start + 1, text: '__guard();' });
    else {
      edits.push({ at: b.start, text: '{__guard();' });
      edits.push({ at: b.end, text: '}' });
    }
  });
  edits.sort((a, b) => b.at - a.at);
  let out = code;
  for (const e of edits) out = out.slice(0, e.at) + e.text + out.slice(e.at);
  return { code: out, loops: edits.length };
}
