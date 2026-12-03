// The game runs SQLite (via sql.js) in the browser. This file closes the
// most common gaps so learners can write MySQL as they would at work:
// MySQL-only statements are rewritten, and MySQL functions SQLite lacks are
// registered as user functions.

// "Now" in Port Ashgrove. Fixed so answers never depend on the real clock.
export const STORY_NOW = '1947-11-14 23:00:00';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function parseDate(v) {
  if (v === null || v === undefined) return null;
  const m = String(v).match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (!m) return null;
  const [, y, mo, d, h = '0', mi = '0', s = '0'] = m;
  return { y: +y, mo: +mo, d: +d, h: +h, mi: +mi, s: +s, date: new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +s)) };
}

const pad = (n, w = 2) => String(n).padStart(w, '0');

export function dateFormat(v, fmt) {
  const p = parseDate(v);
  if (!p || fmt === null || fmt === undefined) return null;
  const dow = p.date.getUTCDay();
  const map = {
    Y: p.y, y: pad(p.y % 100), m: pad(p.mo), c: p.mo, d: pad(p.d), e: p.d, H: pad(p.h), k: p.h,
    h: pad(((p.h + 11) % 12) + 1), I: pad(((p.h + 11) % 12) + 1), l: ((p.h + 11) % 12) + 1,
    i: pad(p.mi), s: pad(p.s), S: pad(p.s), p: p.h < 12 ? 'AM' : 'PM',
    W: DAYS[dow], a: DAYS[dow].slice(0, 3), w: dow, M: MONTHS[p.mo - 1], b: MONTHS[p.mo - 1].slice(0, 3),
    j: pad(Math.floor((p.date - Date.UTC(p.y, 0, 1)) / 86400000) + 1, 3), '%': '%',
  };
  return String(fmt).replace(/%([a-zA-Z%])/g, (all, k) => (k in map ? String(map[k]) : k));
}

function dayNumber(v) {
  const p = parseDate(v);
  return p ? Math.floor(Date.UTC(p.y, p.mo - 1, p.d) / 86400000) : null;
}

export function registerMysqlFunctions(db) {
  const fn = (name, impl) => {
    try { db.create_function(name, impl); } catch { /* keep going */ }
  };
  fn('IF', (c, a, b) => (c ? a : b));
  fn('NOW', () => STORY_NOW);
  fn('CURRENT_TIMESTAMP_', () => STORY_NOW);
  fn('SYSDATE', () => STORY_NOW);
  fn('CURDATE', () => STORY_NOW.slice(0, 10));
  fn('CURTIME', () => STORY_NOW.slice(11));
  fn('YEAR', (d) => parseDate(d)?.y ?? null);
  fn('MONTH', (d) => parseDate(d)?.mo ?? null);
  fn('DAY', (d) => parseDate(d)?.d ?? null);
  fn('DAYOFMONTH', (d) => parseDate(d)?.d ?? null);
  fn('HOUR', (d) => parseDate(d)?.h ?? null);
  fn('MINUTE', (d) => parseDate(d)?.mi ?? null);
  fn('SECOND', (d) => parseDate(d)?.s ?? null);
  fn('DAYNAME', (d) => dateFormat(d, '%W'));
  fn('MONTHNAME', (d) => dateFormat(d, '%M'));
  fn('DAYOFWEEK', (d) => { const p = parseDate(d); return p ? p.date.getUTCDay() + 1 : null; });
  fn('DATE_FORMAT', (d, f) => dateFormat(d, f));
  fn('DATEDIFF', (a, b) => { const x = dayNumber(a); const y = dayNumber(b); return x === null || y === null ? null : x - y; });
  fn('LCASE', (s) => (s === null ? null : String(s).toLowerCase()));
  fn('UCASE', (s) => (s === null ? null : String(s).toUpperCase()));
  fn('LOCATE', (needle, hay) => (needle === null || hay === null ? null : String(hay).indexOf(String(needle)) + 1));
  fn('REVERSE', (s) => (s === null ? null : [...String(s)].reverse().join('')));
  fn('LPAD', (s, n, p) => (s === null ? null : String(s).padStart(n, p ?? ' ').slice(0, n)));
  fn('RPAD', (s, n, p) => (s === null ? null : String(s).padEnd(n, p ?? ' ').slice(0, n)));
  fn('TRUNCATE', (x, d) => (x === null ? null : Math.trunc(x * 10 ** d) / 10 ** d));
  fn('RAND', () => Math.random());
  fn('MOD', (a, b) => (a === null || b === null || b === 0 ? null : a % b));
  fn('POW', (a, b) => (a === null || b === null ? null : a ** b));
  fn('POWER', (a, b) => (a === null || b === null ? null : a ** b));
  fn('SQRT', (a) => (a === null || a < 0 ? null : Math.sqrt(a)));
  fn('PI', () => Math.PI);
}

const SHOW_TABLES = "SELECT name AS Tables_in_ashgrove FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name";
const SHOW_INDEX = (t) => `SELECT '${t}' AS "Table", il.name AS Key_name, ii.name AS Column_name FROM pragma_index_list('${t}') il, pragma_index_info(il.name) ii`;
const DESCRIBE = (t) => `SELECT name AS Field, type AS Type, CASE WHEN "notnull" THEN 'NO' ELSE 'YES' END AS "Null", CASE WHEN pk THEN 'PRI' ELSE '' END AS "Key", dflt_value AS "Default" FROM pragma_table_info('${t}')`;

// Split on semicolons that are not inside quotes or comments.
export function splitStatements(sql) {
  const out = [];
  let cur = '';
  let quote = null;
  for (let i = 0; i < sql.length; i += 1) {
    const ch = sql[i];
    const next = sql[i + 1];
    if (!quote && ch === '-' && next === '-') {
      const end = sql.indexOf('\n', i);
      i = end === -1 ? sql.length : end;
      cur += '\n';
      continue;
    }
    if (!quote && ch === '#') {
      const end = sql.indexOf('\n', i);
      i = end === -1 ? sql.length : end;
      cur += '\n';
      continue;
    }
    if (!quote && ch === '/' && next === '*') {
      const end = sql.indexOf('*/', i + 2);
      i = end === -1 ? sql.length : end + 1;
      cur += ' ';
      continue;
    }
    if (quote) {
      cur += ch;
      if (ch === quote) {
        if (next === quote) { cur += next; i += 1; } else quote = null;
      }
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') { quote = ch; cur += ch; continue; }
    if (ch === ';') { if (cur.trim()) out.push(cur.trim()); cur = ''; continue; }
    cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

// MySQL: GROUP_CONCAT(expr ORDER BY x SEPARATOR ', ')
// SQLite: GROUP_CONCAT(expr, ', ' ORDER BY x)
function rewriteGroupConcat(sql) {
  const re = /\bGROUP_CONCAT\s*\(/gi;
  let out = '';
  let last = 0;
  let m;
  while ((m = re.exec(sql))) {
    const start = m.index + m[0].length;
    let depth = 1;
    let i = start;
    let quote = null;
    for (; i < sql.length && depth > 0; i += 1) {
      const ch = sql[i];
      if (quote) { if (ch === quote) quote = null; continue; }
      if (ch === "'" || ch === '"' || ch === '`') quote = ch;
      else if (ch === '(') depth += 1;
      else if (ch === ')') depth -= 1;
    }
    if (depth !== 0) break;
    const inner = sql.slice(start, i - 1);
    let body = inner;
    let sep = null;
    const sm = body.match(/\s+SEPARATOR\s+('(?:[^']|'')*')\s*$/i);
    if (sm) { sep = sm[1]; body = body.slice(0, sm.index); }
    let order = '';
    const om = body.match(/\s+ORDER\s+BY\s+/i);
    if (om) { order = body.slice(om.index); body = body.slice(0, om.index); }
    const distinct = /^\s*DISTINCT\b/i.test(body);
    // SQLite does not allow a separator together with DISTINCT; MySQL's default is ','.
    const sepPart = sep && !distinct ? `, ${sep}` : (!distinct ? ", ','" : '');
    out += sql.slice(last, m.index) + `GROUP_CONCAT(${body}${sepPart}${order})`;
    last = i;
    re.lastIndex = i;
  }
  return out + sql.slice(last);
}

// Rewrite one MySQL statement into SQLite. Returns the statement to run.
export function translateStatement(stmt) {
  let s = stmt.trim();
  let m;
  if (/^SHOW\s+(FULL\s+)?TABLES\b/i.test(s)) return SHOW_TABLES;
  if ((m = s.match(/^(?:DESCRIBE|DESC|EXPLAIN)\s+`?(\w+)`?$/i))) return DESCRIBE(m[1]);
  if ((m = s.match(/^SHOW\s+(?:FULL\s+)?COLUMNS\s+FROM\s+`?(\w+)`?$/i))) return DESCRIBE(m[1]);
  if ((m = s.match(/^SHOW\s+(?:INDEX|INDEXES|KEYS)\s+FROM\s+`?(\w+)`?$/i))) return SHOW_INDEX(m[1]);
  if ((m = s.match(/^SHOW\s+CREATE\s+TABLE\s+`?(\w+)`?$/i))) return `SELECT name AS "Table", sql AS "Create Table" FROM sqlite_master WHERE name = '${m[1]}'`;
  if (/^USE\s+\w+$/i.test(s)) return "SELECT 'Database changed' AS status";
  if (/^START\s+TRANSACTION\b/i.test(s)) return 'BEGIN TRANSACTION';
  if (/^BEGIN\s+WORK$/i.test(s)) return 'BEGIN TRANSACTION';
  if (/^SET\s+(autocommit|sql_safe_updates|names)\b/i.test(s)) return "SELECT 'OK' AS status";
  // EXPLAIN SELECT ... -> query plan
  if (/^EXPLAIN\s+(ANALYZE\s+)?(SELECT|WITH|UPDATE|DELETE)\b/i.test(s)) {
    s = s.replace(/^EXPLAIN\s+(ANALYZE\s+)?/i, '');
    return `EXPLAIN QUERY PLAN ${translateStatement(s)}`;
  }
  // DDL details SQLite does not understand.
  s = s.replace(/\b(INT|INTEGER|BIGINT|SMALLINT|MEDIUMINT|TINYINT)(\s*\(\d+\))?(\s+UNSIGNED)?(\s+NOT\s+NULL)?\s+AUTO_INCREMENT\b/gi, (all, t, w, u, nn) => `INTEGER${nn || ''}`);
  s = s.replace(/\bAUTO_INCREMENT\s*=\s*\d+/gi, '');
  s = s.replace(/\bAUTO_INCREMENT\b/gi, '');
  s = s.replace(/\)\s*(ENGINE\s*=\s*\w+|DEFAULT\s+CHARSET\s*=\s*\w+|CHARSET\s*=\s*\w+|COLLATE\s*=\s*\w+|\s)+$/i, ')');
  s = s.replace(/\bUNSIGNED\b/gi, '');
  s = rewriteGroupConcat(s);
  // ALTER TABLE t ADD x ...  (MySQL lets you skip COLUMN; SQLite does too, but not MODIFY)
  // CURRENT_DATE / CURRENT_TIMESTAMP keywords follow the story clock.
  s = s.replace(/\bCURRENT_TIMESTAMP\b(?!\s*\()/gi, `'${STORY_NOW}'`);
  s = s.replace(/\bCURRENT_DATE\b(?!\s*\()/gi, `'${STORY_NOW.slice(0, 10)}'`);
  // DIV integer division
  s = s.replace(/\s+DIV\s+/gi, ' / ');
  return s;
}

export function translate(sql) {
  return splitStatements(sql).map(translateStatement);
}

// Friendlier wording for the most common SQLite errors.
export function explainError(msg) {
  const m = String(msg || '');
  let hint = '';
  let x;
  if ((x = m.match(/no such table: (\S+)/i))) hint = `There is no table called "${x[1]}". Check the case folders on the left for the exact name.`;
  else if ((x = m.match(/no such column: (\S+)/i))) hint = `There is no column "${x[1]}" in the tables you used. Check spelling, or prefix it with its table.`;
  else if ((x = m.match(/near "([^"]+)": syntax error/i))) hint = `Something is off right around "${x[1]}". Look for a missing comma, quote or keyword.`;
  else if (/incomplete input/i.test(m)) hint = 'The query ends too early. Is a quote or parenthesis left open?';
  else if (/ambiguous column name: (\S+)/i.test(m)) hint = 'Two tables have a column with that name. Prefix it, like table.column.';
  else if (/no such function: (\S+)/i.test(m)) hint = 'That function does not exist in this engine. Check the Codex for the functions you can use.';
  else if (/misuse of aggregate/i.test(m)) hint = 'Aggregates like COUNT or SUM cannot go in WHERE. Filter groups with HAVING instead.';
  else if (/UNIQUE constraint failed/i.test(m)) hint = 'A row with that key already exists.';
  else if (/NOT NULL constraint failed/i.test(m)) hint = 'A required column was left empty.';
  else if (/cannot start a transaction within a transaction/i.test(m)) hint = 'A transaction is already open. COMMIT or ROLLBACK it first.';
  else if (/cannot commit - no transaction is active/i.test(m)) hint = 'There is no open transaction to COMMIT. Start one with START TRANSACTION.';
  return { message: m, hint };
}
