// Runs learner SQL against a fresh copy of the city database. Shared by the
// Web Worker (in the browser) and the content test script (in Node).
import { registerMysqlFunctions, translate, explainError } from './mysqlShim.js';

const MAX_ROWS = 5000;

function kindOf(stmt) {
  const w = stmt.trim().split(/\s+/)[0].toUpperCase();
  return w;
}

function execAll(db, sql) {
  const out = { columns: null, rows: null, statements: [], warnings: [], error: null, hint: '' };
  let statements;
  try {
    statements = translate(sql);
  } catch (e) {
    out.error = String(e.message || e);
    return out;
  }
  if (!statements.length) {
    out.error = 'Nothing to run yet. Type a query first.';
    return out;
  }
  for (const stmt of statements) {
    const kind = kindOf(stmt);
    if ((kind === 'UPDATE' || kind === 'DELETE') && !/\bWHERE\b/i.test(stmt)) {
      out.warnings.push(`${kind} without WHERE touches every row in the table. MySQL's safe-update mode would stop this.`);
    }
    try {
      const before = db.getRowsModified();
      const res = db.exec(stmt);
      const affected = db.getRowsModified() - before;
      if (res.length) {
        const last = res[res.length - 1];
        out.columns = last.columns;
        out.rows = last.values.slice(0, MAX_ROWS);
        out.truncated = last.values.length > MAX_ROWS;
        out.statements.push({ kind, rows: last.values.length });
      } else {
        const changed = ['INSERT', 'UPDATE', 'DELETE', 'REPLACE'].includes(kind) ? db.getRowsModified() : affected;
        out.statements.push({ kind, affected: changed });
      }
    } catch (e) {
      const { message, hint } = explainError(e.message || e);
      out.error = message;
      out.hint = hint;
      out.failedStatement = stmt;
      break;
    }
  }
  return out;
}

export function createRunner(SQL, seedSQL) {
  const template = new SQL.Database();
  template.exec(seedSQL);
  const bytes = template.export();
  template.close();

  const fresh = () => {
    const db = new SQL.Database(bytes);
    registerMysqlFunctions(db);
    return db;
  };

  let sandbox = null;

  return {
    // Run on a throwaway copy, then run the case's check queries on the result.
    run(sql, checks = []) {
      const db = fresh();
      try {
        const result = execAll(db, sql);
        if (!result.error && checks.length) {
          result.checks = checks.map((c) => {
            try {
              const r = db.exec(c);
              return r.length ? { columns: r[0].columns, rows: r[0].values } : { columns: [], rows: [] };
            } catch (e) {
              return { error: String(e.message || e) };
            }
          });
        }
        return result;
      } finally {
        db.close();
      }
    },
    sandbox(sql) {
      if (!sandbox) sandbox = fresh();
      return execAll(sandbox, sql);
    },
    resetSandbox() {
      if (sandbox) sandbox.close();
      sandbox = null;
      return { ok: true };
    },
    schema() {
      const db = fresh();
      try {
        const tables = db.exec("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY rowid")[0].values.map((r) => r[0]);
        return tables.map((t) => {
          const cols = db.exec(`SELECT name, type, pk FROM pragma_table_info('${t}')`)[0].values.map(([name, type, pk]) => ({ name, type, pk: !!pk }));
          const count = db.exec(`SELECT COUNT(*) FROM "${t}"`)[0].values[0][0];
          const sample = db.exec(`SELECT * FROM "${t}" LIMIT 3`)[0];
          return { name: t, columns: cols, count, sample: sample ? sample.values : [] };
        });
      } finally {
        db.close();
      }
    },
  };
}
