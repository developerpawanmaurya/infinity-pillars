import React, { useMemo } from 'react';
import { Helmet } from 'react-helmet';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowUpRight, Gamepad2, Lock, Trophy, Star } from 'lucide-react';
import Header from '@/components/Header.jsx';
import Footer from '@/components/Footer.jsx';
import { STORAGE_KEY, rankFor } from './sql/state/progress.js';
import { ALL_CASES } from './sql/data/cases.js';

// Skill games hub. SQL is live; the rest are announced so the page reads as a
// growing series rather than a single game.
const UPCOMING = [
  { slug: 'python', name: 'Python', title: 'Night Train', blurb: 'Script your way across a continent-spanning train heist, one function at a time.', tag: 'Coming soon' },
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

const LearnSkillPage = () => {
  const sql = useSqlProgress();
  const total = ALL_CASES.length;
  return (
    <>
      <Helmet>
        <title>Learn by Playing: Skill Games - Infinity Pillars</title>
        <meta name="description" content="Free browser games that teach real technical skills. Start with Data Noir Agency, a detective game that takes you from your first SELECT to window functions and transactions in MySQL." />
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
