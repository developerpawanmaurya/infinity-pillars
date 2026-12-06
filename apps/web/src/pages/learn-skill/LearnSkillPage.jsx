import React, { useMemo } from 'react';
import { Helmet } from 'react-helmet';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowUpRight, Gamepad2, Lock, Trophy, Star } from 'lucide-react';
import Header from '@/components/Header.jsx';
import Footer from '@/components/Footer.jsx';
import { STORAGE_KEY, rankFor } from './sql/state/progress.js';
import { ALL_CASES } from './sql/data/cases.js';
import { STORAGE_KEY as HG_KEY, rankFor as hgRankFor } from './system-design/state/progress.js';
import { LEVELS as HG_LEVELS } from './system-design/data/levels.js';
import PythonHubCard from './python/HubCard.jsx';
import DockerHubCard from './docker/HubCard.jsx';
import LinuxHubCard from './linux/HubCard.jsx';
import DsaHubCard from './dsa/HubCard.jsx';
import GitHubCard from './git/HubCard.jsx';
import JavaScriptHubCard from './javascript/HubCard.jsx';
import RegexHubCard from './regex/HubCard.jsx';

// Skill games hub. SQL is live; the rest are announced so the page reads as a
// growing series rather than a single game.
const UPCOMING = [
  { slug: 'regex', name: 'Regex', title: 'Cipher Room', blurb: 'Crack intercepted messages with patterns before the signal fades.', tag: 'Coming soon' },
  { slug: 'git', name: 'Git', title: 'Timeline Breach', blurb: 'Branch, merge and rebase to repair a history that someone rewrote.', tag: 'Coming soon' },
];

function useSqlProgress() {
  return useMemo(() => {
    try {
      const p = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (!p) return null;
      const solved = Object.values(p.cases || {}).filter((c) => c.solved).length;
      const stars = Object.values(p.cases || {}).reduce((s, c) => s + (c.stars || 0), 0);
      return { solved, stars, rank: rankFor(p.xp || 0).rank.name, xp: p.xp || 0 };
    } catch {
      return null;
    }
  }, []);
}

function useHypergrowthProgress() {
  return useMemo(() => {
    try {
      const p = JSON.parse(localStorage.getItem(HG_KEY) || 'null');
      if (!p) return null;
      const levels = Object.values(p.levels || {});
      return { done: levels.filter((l) => l.done).length, stars: levels.reduce((s, l) => s + (l.stars || 0), 0), rank: hgRankFor(p.xp || 0).rank.name };
    } catch {
      return null;
    }
  }, []);
}

// A miniature of the game board: users, load balancer, servers, cache, database.
function MiniBoard() {
  const nodes = [
    { x: 6, y: 42, c: '#AFEA00', t: 'Users' },
    { x: 28, y: 42, c: '#C792EA', t: 'LB' },
    { x: 50, y: 20, c: '#3BE8FF', t: 'App ×8' },
    { x: 50, y: 64, c: '#FFC857', t: 'Queue' },
    { x: 74, y: 20, c: '#F25F9A', t: 'Cache' },
    { x: 74, y: 64, c: '#9BE564', t: 'DB' },
  ];
  const edges = [[0, 1], [1, 2], [2, 4], [4, 5], [2, 3], [3, 5]];
  return (
    <div className="absolute inset-0 p-6 md:p-8">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-6 md:inset-8 w-[calc(100%-3rem)] md:w-[calc(100%-4rem)] h-[calc(100%-3rem)] md:h-[calc(100%-4rem)]">
        {edges.map(([a, b]) => (
          <line key={`${a}${b}`} x1={nodes[a].x + 9} y1={nodes[a].y + 5} x2={nodes[b].x + 1} y2={nodes[b].y + 5} stroke="#33425f" strokeWidth="0.5" strokeDasharray="1.5 1.2" vectorEffect="non-scaling-stroke" style={{ animation: 'hgmini 1.2s linear infinite' }} />
        ))}
      </svg>
      {nodes.map((n) => (
        <div key={n.t} className="absolute rounded-lg px-2.5 py-1.5 text-[11px] md:text-xs font-bold font-mono whitespace-nowrap" style={{ left: `${n.x}%`, top: `${n.y}%`, border: `1px solid ${n.c}88`, background: `${n.c}1f`, color: n.c, boxShadow: `0 0 18px -6px ${n.c}` }}>{n.t}</div>
      ))}
      <div className="absolute right-6 md:right-8 bottom-5 font-mono text-[11px] text-[#8693ab]">p95 <span className="text-[#AFEA00]">104 ms</span> · errors <span className="text-[#AFEA00]">0.0%</span></div>
      <style>{'@keyframes hgmini { to { stroke-dashoffset: -2.7; } }'}</style>
    </div>
  );
}

const LearnSkillPage = () => {
  const sql = useSqlProgress();
  const hg = useHypergrowthProgress();
  const total = ALL_CASES.length;
  return (
    <>
      <Helmet>
        <title>Learn by Playing: Skill Games - Infinity Pillars</title>
        <meta name="description" content="Free browser games that teach real technical skills. Data Noir Agency teaches MySQL through detective cases; Hypergrowth teaches system design by scaling a viral startup with live traffic." />
        <link rel="canonical" href="https://infinitypillars.com/learn-skill" />
      </Helmet>
      <div className="min-h-screen bg-background text-foreground">
        <Header />
        <main>
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-40 pb-14 md:pb-20">
            <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}>
              <span className="inline-flex items-center gap-2 border border-[#AFEA00]/40 bg-[#AFEA00]/5 px-4 py-2 mb-8 text-xs font-bold uppercase tracking-widest text-[#AFEA00]">
                <Gamepad2 className="w-3.5 h-3.5" /> Skill games
              </span>
              <h1 className="text-5xl md:text-7xl lg:text-8xl font-bold tracking-tighter leading-[0.92] max-w-4xl">
                Learn a skill by playing it.
              </h1>
              <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mt-8 leading-relaxed">
                Story-driven games where every move is real code, running in your browser. No sign-up, no install. Your progress saves on this device.
              </p>
            </motion.div>
          </section>

          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10">
            <motion.article
              initial={{ opacity: 0, y: 32 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="relative overflow-hidden border border-border bg-[#0E0E10] text-[#EDE6D6] grid lg:grid-cols-[1.1fr_1fr]"
            >
              <div className="p-8 md:p-12 flex flex-col">
                <div className="flex items-center gap-3 mb-8 text-xs font-bold uppercase tracking-widest">
                  <span className="text-[#C1272D]">MySQL</span>
                  <span className="text-[#a39d90]">Beginner to advanced · 50 cases</span>
                </div>
                <h2 className="text-4xl md:text-6xl font-bold tracking-tighter leading-none">Data Noir Agency</h2>
                <p className="mt-6 text-lg leading-relaxed text-[#d9d2c2] max-w-xl">
                  Port Ashgrove, 1947. A detective is dead and the city's records are the only witness that will not lie. Crack cases across eight districts by querying police files, bank ledgers and phone logs, and unmask the crime ring called The Ledger.
                </p>
                <ul className="mt-8 grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm text-[#d9d2c2]">
                  <li>· SELECT, WHERE, ORDER BY, LIMIT</li>
                  <li>· Functions, CASE and dates</li>
                  <li>· GROUP BY, HAVING, GROUP_CONCAT</li>
                  <li>· Every kind of JOIN, UNION</li>
                  <li>· INSERT, UPDATE, DELETE, transactions</li>
                  <li>· Subqueries, CTEs, recursion</li>
                  <li>· Window functions, indexes, views</li>
                  <li>· JSON, EXPLAIN and more</li>
                </ul>
                <div className="mt-10 flex flex-wrap items-center gap-4">
                  <Link to="/learn-skill/sql" className="inline-flex items-center gap-2 bg-[#C1272D] hover:bg-[#d6333a] text-white px-6 py-3.5 font-bold transition-colors">
                    {sql?.solved ? 'Continue the investigation' : 'Open the case files'} <ArrowUpRight className="w-4 h-4" />
                  </Link>
                  {sql && (
                    <span className="inline-flex items-center gap-4 text-sm text-[#a39d90]">
                      <span className="inline-flex items-center gap-1.5"><Trophy className="w-4 h-4 text-[#F2C14E]" /> {sql.rank}</span>
                      <span className="inline-flex items-center gap-1.5"><Star className="w-4 h-4 text-[#F2C14E]" /> {sql.stars}</span>
                      <span>{sql.solved}/{total} cases</span>
                    </span>
                  )}
                </div>
              </div>
              <div className="relative min-h-[320px] border-t lg:border-t-0 lg:border-l border-[#2c2a2e] bg-[radial-gradient(ellipse_at_30%_20%,rgba(77,163,255,0.12),transparent_55%),radial-gradient(ellipse_at_80%_90%,rgba(193,39,45,0.18),transparent_50%)]">
                <div className="absolute inset-0 p-8 md:p-10 flex flex-col justify-center gap-4 font-mono text-[13px]">
                  <div className="bg-[#EDE6D6] text-[#2a2520] p-4 rotate-[-2deg] shadow-2xl max-w-sm">
                    <div className="text-[10px] tracking-[0.18em] uppercase text-[#7b705e]">Case 1-6 · The Missing Badge</div>
                    <div className="mt-2" style={{ fontFamily: "'Special Elite', 'Courier New', monospace" }}>Somebody took Tom Hale's badge from the evidence locker. Bring me a name.</div>
                  </div>
                  <div className="bg-[#121115] border border-[#33302c] p-4 rotate-[1deg] shadow-2xl max-w-md self-end">
                    <span className="text-[#F2C14E]">SELECT</span> signed_by <span className="text-[#F2C14E]">FROM</span> evidence_log<br />
                    <span className="text-[#F2C14E]">ORDER BY</span> logged_at <span className="text-[#F2C14E]">DESC LIMIT</span> <span className="text-[#FF9E64]">1</span>;
                  </div>
                  <div className="self-center border-4 border-[#C1272D] text-[#C1272D] px-4 py-1 rotate-[-10deg] text-3xl tracking-[0.2em] font-bold">SOLVED</div>
                </div>
              </div>
            </motion.article>
          </section>

          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10">
            <motion.article
              initial={{ opacity: 0, y: 32 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="relative overflow-hidden border border-border bg-[#060912] text-[#e6edf7] grid lg:grid-cols-[1.1fr_1fr]"
            >
              <div className="p-8 md:p-12 flex flex-col">
                <div className="flex items-center gap-3 mb-8 text-xs font-bold uppercase tracking-widest">
                  <span className="text-[#AFEA00]">System design</span>
                  <span className="text-[#8693ab]">Beginner to advanced · {HG_LEVELS.length} levels</span>
                </div>
                <h2 className="text-4xl md:text-6xl font-bold tracking-tighter leading-none">Hypergrowth</h2>
                <p className="mt-6 text-lg leading-relaxed text-[#c6d0e1] max-w-xl">
                  You are the CTO of Glimmer, a photo app that keeps going viral. Drag in servers, caches, queues and databases, press Launch, and watch live traffic hit your design. Survive outages, bot swarms and celebrity posts on the way from 100 users to 100 million.
                </p>
                <ul className="mt-8 grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm text-[#c6d0e1]">
                  <li>· Client-server, scaling up and out</li>
                  <li>· Load balancers and redundancy</li>
                  <li>· CDNs, caching and percentiles</li>
                  <li>· Read replicas and replication lag</li>
                  <li>· Queues, rate limits, autoscaling</li>
                  <li>· Sharding and shard keys</li>
                  <li>· Failover and the CAP theorem</li>
                  <li>· Multi-region and interview bosses</li>
                </ul>
                <div className="mt-10 flex flex-wrap items-center gap-4">
                  <Link to="/learn-skill/system-design" className="inline-flex items-center gap-2 bg-[#AFEA00] hover:bg-[#c4ff1a] text-[#0b1200] px-6 py-3.5 font-bold transition-colors">
                    {hg?.done ? 'Back to the war room' : 'Take the CTO job'} <ArrowUpRight className="w-4 h-4" />
                  </Link>
                  {hg && (
                    <span className="inline-flex items-center gap-4 text-sm text-[#8693ab]">
                      <span className="inline-flex items-center gap-1.5"><Trophy className="w-4 h-4 text-[#FFC857]" /> {hg.rank}</span>
                      <span className="inline-flex items-center gap-1.5"><Star className="w-4 h-4 text-[#FFC857]" /> {hg.stars}</span>
                      <span>{hg.done}/{HG_LEVELS.length} levels</span>
                    </span>
                  )}
                </div>
              </div>
              <div className="relative min-h-[300px] border-t lg:border-t-0 lg:border-l border-[#1f2a42] bg-[radial-gradient(ellipse_at_30%_20%,rgba(59,232,255,0.12),transparent_55%),radial-gradient(ellipse_at_80%_90%,rgba(175,234,0,0.12),transparent_50%)]">
                <MiniBoard />
              </div>
            </motion.article>
          </section>
          <PythonHubCard />
          <LinuxHubCard />
          <DsaHubCard />
          <JavaScriptHubCard />
          <RegexHubCard />

          <GitHubCard />

          <DockerHubCard />

          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-32">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {UPCOMING.map((g, i) => (
                <motion.article
                  key={g.slug}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-60px' }}
                  transition={{ duration: 0.5, delay: i * 0.08 }}
                  className="border border-border p-8 flex flex-col opacity-80"
                >
                  <div className="flex items-center justify-between text-xs font-bold uppercase tracking-widest text-muted-foreground mb-8">
                    <span>{g.name}</span>
                    <span className="inline-flex items-center gap-1.5"><Lock className="w-3.5 h-3.5" /> {g.tag}</span>
                  </div>
                  <h3 className="text-3xl font-bold tracking-tight">{g.title}</h3>
                  <p className="mt-4 text-muted-foreground leading-relaxed">{g.blurb}</p>
                </motion.article>
              ))}
            </div>
          </section>
        </main>
        <Footer />
      </div>
    </>
  );
};

export default LearnSkillPage;
