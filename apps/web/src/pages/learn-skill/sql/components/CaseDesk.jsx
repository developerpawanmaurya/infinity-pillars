import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play, Gavel, FileCheck2, RotateCcw, Lightbulb, BookOpen, FolderOpen, Folder, Pin, Timer, AlertTriangle,
  ChevronDown, ChevronRight, Crown, Sparkles, LayoutGrid,
} from 'lucide-react';
import SqlEditor from './SqlEditor.jsx';
import EvidenceBoard from './EvidenceBoard.jsx';
import { Portrait, Typed, ResultTable, fmt } from './Bits.jsx';
import { engine } from '../engine/client.js';
import { judge } from '../engine/compare.js';
import { TABLE_NOTES } from '../data/seed.js';
import { sfx } from '../audio.js';

const NOTEBOOK = ['SELECT', '*', 'FROM', 'WHERE', 'AND', 'OR', 'NOT', 'ORDER BY', 'ASC', 'DESC', 'LIMIT', 'OFFSET', 'DISTINCT', 'AS', 'LIKE', 'IN ()', 'BETWEEN', 'IS NULL', ';'];

const draftKey = (id) => `ip-data-noir-draft-${id}`;
const loadDraft = (c) => {
  try { return localStorage.getItem(draftKey(c.id)) ?? c.starter; } catch { return c.starter; }
};

function useElapsed(startedAt, running) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);
  if (!startedAt) return 0;
  return Math.max(0, Math.floor((now - startedAt) / 1000));
}

function StatementSummary({ result }) {
  if (!result?.statements?.length) return null;
  const parts = result.statements.filter((s) => s.affected !== undefined || s.kind !== 'SELECT');
  if (!parts.length) return null;
  return (
    <div className="dn-statements">
      {parts.map((s, i) => (
        <span key={i} className="dn-statement">
          ✓ {s.kind}{s.affected !== undefined && ['INSERT', 'UPDATE', 'DELETE', 'REPLACE'].includes(s.kind) ? ` · ${s.affected} row${s.affected === 1 ? '' : 's'} changed` : ''}
        </span>
      ))}
    </div>
  );
}

function Folders({ caseDef, schema, onInsert }) {
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState(() => new Set(caseDef.tables.slice(0, 1)));
  useEffect(() => { setOpen(new Set(caseDef.tables.slice(0, 1))); setAll(false); }, [caseDef]);
  if (!schema) return <div className="dn-dim dn-small">Opening the filing cabinet…</div>;
  const list = all ? schema : schema.filter((t) => caseDef.tables.includes(t.name));
  return (
    <div className="dn-folders">
      {list.map((t) => {
        const isOpen = open.has(t.name);
        return (
          <div key={t.name} className={`dn-manila${isOpen ? ' is-open' : ''}`}>
            <button
              className="dn-manila-tab"
              onClick={() => setOpen((s) => { const n = new Set(s); if (n.has(t.name)) n.delete(t.name); else n.add(t.name); return n; })}
              aria-expanded={isOpen}
            >
              {isOpen ? <FolderOpen size={15} /> : <Folder size={15} />}
              <span className="dn-mono">{t.name}</span>
              <span className="dn-dim dn-small">{t.count} rows</span>
            </button>
            {isOpen && (
              <div className="dn-manila-body">
                <div className="dn-small dn-dim">{TABLE_NOTES[t.name]}</div>
                <div className="dn-cols">
                  <button className="dn-col dn-col--table" onClick={() => onInsert(t.name)} title="Insert table name">{t.name}</button>
                  {t.columns.map((c) => (
                    <button key={c.name} className={`dn-col${c.pk ? ' is-pk' : ''}`} onClick={() => onInsert(c.name)} title={`${c.type || 'any'}${c.pk ? ', primary key' : ''}. Click to insert.`}>
                      {c.name}<span className="dn-col-type">{(c.type || '').toLowerCase()}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })}
      <button className="dn-linkish dn-small" onClick={() => setAll((a) => !a)}>
        {all ? 'Show only this case\'s folders' : `Open the whole cabinet (${schema.length} tables)`}
      </button>
    </div>
  );
}

function Testimony({ verdict, user, expected, big }) {
  const exp = verdict.expected || (expected?.columns ? expected : null);
  const act = verdict.actual || (user?.columns ? user : null);
  if (!exp && !act) return null;
  return (
    <div className="dn-testimony">
      <div>
        <div className="dn-testimony-label">Your statement</div>
        {act?.columns ? <ResultTable columns={act.columns} rows={act.rows} max={8} compact /> : <div className="dn-dim dn-small">No rows.</div>}
      </div>
      <div>
        <div className="dn-testimony-label">What the records say</div>
        {exp?.columns ? (
          <ResultTable columns={big ? exp.columns.map(() => '█████') : exp.columns} rows={exp.rows} max={8} compact mask={big} />
        ) : <div className="dn-dim dn-small">No rows.</div>}
      </div>
    </div>
  );
}

export default function CaseDesk({ caseDef, district, api, schema, onSolved, sound }) {
  const { progress } = api;
  const session = progress.active[caseDef.id] || { hints: 0, accusations: 0, startedAt: null };
  const [code, setCode] = useState(() => loadDraft(caseDef));
  const [result, setResult] = useState(null);
  const [resultLabel, setResultLabel] = useState('');
  const [verdict, setVerdict] = useState(null);
  const [busy, setBusy] = useState(false);
  const [codexOpen, setCodexOpen] = useState(true);
  const [chiefConfirm, setChiefConfirm] = useState(false);
  const [boardOpen, setBoardOpen] = useState(true);
  const editor = useRef(null);
  const expectedRef = useRef(null);
  const elapsed = useElapsed(session.startedAt, !!caseDef.big);

  useEffect(() => {
    setCode(loadDraft(caseDef));
    setResult(null); setVerdict(null); setResultLabel(''); setChiefConfirm(false); setCodexOpen(true);
    expectedRef.current = null;
    api.startCase(caseDef.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caseDef.id]);

  useEffect(() => {
    try { localStorage.setItem(draftKey(caseDef.id), code); } catch { /* ignore */ }
  }, [code, caseDef.id]);

  const expected = useCallback(async () => {
    if (!expectedRef.current) expectedRef.current = await engine.run(caseDef.solution, caseDef.checks || []);
    return expectedRef.current;
  }, [caseDef]);

  const run = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    if (sound) sfx.run();
    const r = await engine.run(code, caseDef.checks || []);
    setBusy(false);
    setResult(r); setResultLabel('');
    setVerdict(r.error ? { ok: false, reason: 'error' } : null);
    if (r.error && sound) sfx.error();
    api.recordQuery(code, r);
  }, [busy, code, caseDef, api, sound]);

  const submit = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    const [u, e] = await Promise.all([engine.run(code, caseDef.checks || []), expected()]);
    setBusy(false);
    setResult(u); setResultLabel('');
    api.recordQuery(code, u);
    const v = judge(caseDef, { ...u, sql: code }, e);
    if (v.ok) {
      setVerdict(null);
      const reward = api.solveCase(caseDef.id, { sql: code });
      onSolved(reward);
      return;
    }
    setVerdict(v);
    if (v.reason === 'error') { if (sound) sfx.error(); return; }
    if (v.reason === 'require') return; // technique nudge, no penalty
    if (sound) sfx.wrong();
    api.wrongAccusation(caseDef.id);
  }, [busy, code, caseDef, expected, api, onSolved, sound]);

  const runExample = async () => {
    const r = await engine.run(caseDef.concept.example);
    setResult(r); setResultLabel('Codex example');
    setVerdict(null);
  };

  const pin = () => {
    if (!result?.columns) return;
    if (sound) sfx.pin();
    const first = code.split('\n').map((l) => l.trim()).find((l) => l && !l.startsWith('--')) || 'Query';
    api.pin(caseDef.id, {
      id: `p${Date.now().toString(36)}`,
      title: resultLabel || (first.length > 46 ? `${first.slice(0, 44)}…` : first),
      columns: result.columns,
      rows: result.rows.slice(0, 6),
      total: result.rows.length,
    });
  };

  const takeHint = () => { api.useHint(caseDef.id); };
  const askChief = () => {
    if (!chiefConfirm) { setChiefConfirm(true); return; }
    setCode(caseDef.solution.replace(/;\s+(?=\S)/g, ';\n').replace(/\s+(FROM|WHERE|GROUP BY|HAVING|ORDER BY|LIMIT|JOIN|LEFT JOIN|RIGHT JOIN|UNION|SELECT m\.)/g, '\n$1'));
    api.giveUp(caseDef.id);
    const reward = api.solveCase(caseDef.id, { gaveUp: true });
    onSolved(reward);
  };

  const pins = progress.pins[caseDef.id] || [];
  const isState = !!caseDef.checks;
  const SubmitIcon = caseDef.big ? Gavel : FileCheck2;
  const submitLabel = caseDef.big ? 'Accuse' : 'Submit evidence';
  const revealed = caseDef.hints.slice(0, session.hints);
  const rec = progress.cases[caseDef.id];
  const notebook = district.n <= 2;
  const exampleRunnable = !caseDef.concept.example.includes('...');

  const feedback = useMemo(() => {
    if (!verdict && !result?.warnings?.length) return null;
    return { verdict, warnings: result?.warnings || [] };
  }, [verdict, result]);

  return (
    <div className="dn-desk" style={{ '--accent': district.neon }}>
      {/* ── LEFT: the case file ── */}
      <section className="dn-casefile" aria-label="Case file">
        <div className="dn-paper">
          <div className="dn-paper-head">
            <span className="dn-kicker">{district.name} · {caseDef.big ? 'BIG CASE' : `CASE ${district.n}-${caseDef.index + 1}`}</span>
            {rec?.solved && <span className="dn-solved-tag">SOLVED</span>}
          </div>
          <h1 className="dn-case-title">{caseDef.title}</h1>
          <div className="dn-dialog">
            <Portrait who="chief" size={48} />
            <div>
              <div className="dn-speaker">Chief Harlan Booth</div>
              <p className="dn-typed"><Typed key={caseDef.id} text={caseDef.brief} speed={10} /></p>
            </div>
          </div>
          <div className="dn-task">
            <div className="dn-task-label">Your assignment</div>
            <p>{caseDef.task}</p>
          </div>
        </div>

        <div className="dn-codex">
          <button className="dn-codex-head" onClick={() => setCodexOpen((o) => !o)} aria-expanded={codexOpen}>
            <BookOpen size={16} /> <span>Codex: {caseDef.concept.title}</span>
            {codexOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          </button>
          <AnimatePresence initial={false}>
            {codexOpen && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="dn-codex-body">
                <p>{caseDef.concept.body}</p>
                <pre className="dn-code">{caseDef.concept.example}</pre>
                {exampleRunnable && <button className="dn-btn dn-btn--small" onClick={runExample}><Play size={13} /> Run this example</button>}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="dn-section-label"><FolderOpen size={14} /> Case folders <span className="dn-dim">click a name to insert it</span></div>
        <Folders caseDef={caseDef} schema={schema} onInsert={(t) => editor.current?.insert(t)} />

        <div className="dn-partner">
          <div className="dn-dialog dn-dialog--mae">
            <Portrait who="mae" size={44} />
            <div>
              <div className="dn-speaker">Sgt. Mae Calloway, your partner</div>
              {revealed.length === 0 ? (
                <p className="dn-dim">Stuck? I can point you the right way. Costs you a bit of credit with the Chief.</p>
              ) : (
                <ol className="dn-hints">
                  {revealed.map((h, i) => <li key={i}><Typed text={h} speed={8} /></li>)}
                </ol>
              )}
            </div>
          </div>
          <div className="dn-partner-actions">
            {session.hints < caseDef.hints.length ? (
              <button className="dn-btn dn-btn--small" onClick={takeHint}><Lightbulb size={14} /> Hint {session.hints + 1} of {caseDef.hints.length} <span className="dn-dim">−15% XP</span></button>
            ) : (
              <button className={`dn-btn dn-btn--small${chiefConfirm ? ' dn-btn--danger' : ''}`} onClick={askChief}>
                <Crown size={14} /> {chiefConfirm ? 'Sure? Ends with 1★ and 25% XP' : 'Ask the Chief for the answer'}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* ── CENTER: typewriter + results ── */}
      <section className="dn-workbench" aria-label="Query desk">
        <div className="dn-editor-card">
          <div className="dn-editor-bar">
            <span className="dn-dots"><i /><i /><i /></span>
            <span className="dn-mono dn-small dn-dim">ashgrove_records.sql</span>
            {caseDef.big && <span className="dn-timer" title="Big case clock"><Timer size={14} /> {String(Math.floor(elapsed / 60)).padStart(2, '0')}:{String(elapsed % 60).padStart(2, '0')}</span>}
            <span className="dn-rep-mini" title="Wrong submissions on this case">{session.accusations} wrong</span>
            <span className="dn-kbd-hint">Ctrl/⌘+Enter run · +Shift {caseDef.big ? 'accuse' : 'submit'}</span>
          </div>
          {notebook && (
            <div className="dn-notebook" aria-label="Notebook mode: click a clause to insert it">
              {NOTEBOOK.map((k) => (
                <button key={k} className="dn-chip" onClick={() => editor.current?.insert(k === 'IN ()' ? 'IN (' : k)}>{k}</button>
              ))}
            </div>
          )}
          <SqlEditor ref={editor} value={code} onChange={setCode} onRun={run} onSubmit={submit} schema={schema} sound={sound} />
          <div className="dn-editor-actions">
            <button className="dn-btn dn-btn--ghost dn-btn--small" onClick={() => setCode(caseDef.starter)} title="Reset to the starter query"><RotateCcw size={14} /> Reset</button>
            <span className="dn-grow" />
            <button className="dn-btn" onClick={run} disabled={busy}><Play size={16} /> Run</button>
            <button className="dn-btn dn-btn--primary" onClick={submit} disabled={busy}><SubmitIcon size={16} /> {submitLabel}</button>
          </div>
        </div>

        <AnimatePresence>
          {feedback && (
            <motion.div
              key={`${verdict?.reason}-${verdict?.message}-${result?.error}`}
              className={`dn-feedback dn-feedback--${verdict?.reason === 'error' ? 'error' : verdict ? 'wrong' : 'warn'}`}
              initial={{ x: -8, opacity: 0 }}
              animate={{ x: [0, -6, 6, -3, 0], opacity: 1 }}
              transition={{ duration: 0.4 }}
            >
              {verdict?.reason === 'error' ? (
                <>
                  <div className="dn-feedback-title"><AlertTriangle size={16} /> The engine choked on that</div>
                  <div className="dn-mono dn-small">{result?.error}</div>
                  {result?.hint && <div className="dn-feedback-hint">{result.hint}</div>}
                </>
              ) : verdict ? (
                <>
                  <div className="dn-feedback-title">
                    <AlertTriangle size={16} /> {verdict.reason === 'require' ? 'Wrong method, detective' : caseDef.big ? 'Wrong accusation. Reputation −10' : 'Conflicting testimony. Reputation −10'}
                  </div>
                  <div>{verdict.message}</div>
                  {verdict.reason !== 'require' && (
                    <Testimony verdict={verdict} user={result} expected={!isState ? expectedRef.current : null} big={!!caseDef.big} />
                  )}
                </>
              ) : null}
              {feedback.warnings.map((w, i) => <div key={i} className="dn-feedback-warn"><AlertTriangle size={14} /> {w}</div>)}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="dn-results">
          <div className="dn-results-head">
            <span className="dn-section-label"><Sparkles size={14} /> {resultLabel || 'Results'}</span>
            {result?.columns && <span className="dn-dim dn-small">{result.rows.length}{result.truncated ? '+' : ''} row{result.rows.length === 1 ? '' : 's'}</span>}
            <span className="dn-grow" />
            {result?.columns && <button className="dn-btn dn-btn--small" onClick={pin}><Pin size={14} /> Pin to board</button>}
          </div>
          {busy && <div className="dn-working">Pulling the records<span className="dn-ellipsis" /></div>}
          {!busy && !result && <div className="dn-empty">Run a query to see what the records say.</div>}
          {!busy && result && !result.error && (
            <>
              <StatementSummary result={result} />
              {result.columns ? <ResultTable columns={result.columns} rows={result.rows} /> : !isState && <div className="dn-empty">Done. That statement returns no rows.</div>}
              {isState && result.checks && !resultLabel && (
                <div className="dn-state-peek">
                  <div className="dn-small dn-dim">How the records look after your statement:</div>
                  {result.checks.filter((c) => c.columns).slice(0, 1).map((c, i) => <ResultTable key={i} columns={c.columns.map((x) => (x === 'pk' ? 'primary_key' : x))} rows={c.rows} max={20} compact />)}
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* ── RIGHT: evidence board ── */}
      <section className={`dn-board-col${boardOpen ? '' : ' is-collapsed'}`} aria-label="Evidence board">
        <button className="dn-board-toggle" onClick={() => setBoardOpen((o) => !o)} aria-expanded={boardOpen}>
          <LayoutGrid size={15} /> Evidence board <span className="dn-dim">({pins.length})</span>
        </button>
        {boardOpen && <EvidenceBoard cards={pins} onRemove={(id) => api.unpin(caseDef.id, id)} accent={district.neon} />}
      </section>
    </div>
  );
}

export { fmt };
