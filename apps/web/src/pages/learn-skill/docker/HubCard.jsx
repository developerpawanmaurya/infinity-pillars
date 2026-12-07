import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowUpRight, Trophy, Star } from 'lucide-react';
import { STORAGE_KEY, rankFor } from './state/progress.js';
import { ALL_LEVELS } from './data/levels.js';

// Harbor Command card on the /learn-skill hub: lives beside the game so the hub page needs one import and one line.
function useProgress() {
  return useMemo(() => {
    try {
      const p = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (!p) return null;
      const lv = Object.values(p.levels || {});
      return { solved: lv.filter((l) => l.solved).length, stars: lv.reduce((s, l) => s + (l.stars || 0), 0), rank: rankFor(p.xp || 0).rank.name };
    } catch { return null; }
  }, []);
}

const COLORS = ['#E8A93A', '#D64532', '#3F7F5F', '#7A6AA8', '#B5552B', '#2F5D8A', '#3F7F5F', '#7A6AA8'];

export default function DockerHubCard() {
  const p = useProgress();
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10">
      <motion.article initial={{ opacity: 0, y: 32 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.3 }} className="relative overflow-hidden border border-border bg-[#FBF4E6] text-[#1B2430] border-[3px] !border-[#1B2430] shadow-[6px_6px_0_#1B2430] grid lg:grid-cols-[1.1fr_1fr]">
        <div className="p-8 md:p-12 flex flex-col">
          <div className="flex items-center gap-3 mb-8 text-xs font-bold uppercase tracking-widest">
            <span className="text-[#D64532]">Docker + Kubernetes</span>
            <span className="text-[#5E5A52]">Beginner to advanced · {ALL_LEVELS.length} contracts</span>
          </div>
          <h2 className="text-4xl md:text-6xl font-bold tracking-tighter leading-none">Harbor Command</h2>
          <p className="mt-6 text-lg leading-relaxed text-[#3A4552] max-w-xl">
            Run Port Meridian. Load containers onto the quay, build your own images, wire a convoy together with Compose, then command a whole fleet of ships with Kubernetes. Every command and every YAML line is real, and the port reacts: crates drop, pods sail, ships bob.
          </p>
          <ul className="mt-8 grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm text-[#3A4552]">
            <li>· docker run, ps, logs, exec</li>
            <li>· Dockerfiles, caching, multi-stage</li>
            <li>· Volumes, networks, limits</li>
            <li>· docker compose and health checks</li>
            <li>· Pods, Deployments, Services</li>
            <li>· Rollouts, rollbacks, probes</li>
            <li>· Autoscaling, Ingress, StatefulSets</li>
            <li>· NetworkPolicy and RBAC</li>
          </ul>
          <div className="mt-10 flex flex-wrap items-center gap-4">
            <Link to="/learn-skill/docker" className="inline-flex items-center gap-2 bg-[#D64532] hover:bg-[#E0523E] text-white border-[3px] border-[#1B2430] shadow-[3px_3px_0_#1B2430] px-6 py-3.5 font-bold transition-colors">
              {p?.solved ? 'Back to the port' : 'Take the helm'} <ArrowUpRight className="w-4 h-4" />
            </Link>
            {p && (
              <span className="inline-flex items-center gap-4 text-sm text-[#5E5A52]">
                <span className="inline-flex items-center gap-1.5"><Trophy className="w-4 h-4 text-[#D64532]" /> {p.rank}</span>
                <span className="inline-flex items-center gap-1.5"><Star className="w-4 h-4 text-[#D64532]" /> {p.stars}</span>
                <span>{p.solved}/{ALL_LEVELS.length} contracts</span>
              </span>
            )}
          </div>
        </div>
        <div className="relative min-h-[320px] border-t lg:border-t-0 lg:border-l border-[#1B2430] bg-[#F2C894] overflow-hidden">
          <svg viewBox="0 0 300 260" className="absolute inset-0 m-auto h-[88%] w-auto" aria-hidden="true">
            <rect x="0" y="0" width="300" height="260" fill="#F2C894" />
            <circle cx="220" cy="70" r="38" fill="#F4B26A" />
            <rect x="0" y="196" width="300" height="64" fill="#2E7480" />
            <g stroke="#1B2430" strokeWidth="3" strokeLinejoin="round">
              <path d="M20 200 L32 40 H42 L36 200z" fill="#D64532" />
              <rect x="10" y="34" width="170" height="12" fill="#D64532" />
              <line x1="130" y1="46" x2="130" y2="96" strokeWidth="2" />
              <rect x="100" y="96" width="62" height="28" fill="#2F5D8A" />
              <path d="M60 196 H290 L272 230 H78z" fill="#2F5D8A" />
              {COLORS.slice(0, 6).map((c, i) => <rect key={c} x={88 + (i % 3) * 52} y={174 - Math.floor(i / 3) * 22} width="48" height="22" fill={c} />)}
              <rect x="250" y="150" width="28" height="46" fill="#FBF4E6" />
            </g>
          </svg>
        </div>
      </motion.article>
    </section>
  );
}
