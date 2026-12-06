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

const COLORS = ['#F2B134', '#E5534B', '#3FB950', '#5EC8F2', '#B48EAD', '#E58E26', '#22B5A3', '#8E7CC3'];

export default function DockerHubCard() {
  const p = useProgress();
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10">
      <motion.article initial={{ opacity: 0, y: 32 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.3 }} className="relative overflow-hidden border border-border bg-[#071A2C] text-[#E6EEF5] grid lg:grid-cols-[1.1fr_1fr]">
        <div className="p-8 md:p-12 flex flex-col">
          <div className="flex items-center gap-3 mb-8 text-xs font-bold uppercase tracking-widest">
            <span className="text-[#5EC8F2]">Docker + Kubernetes</span>
            <span className="text-[#8DA4B8]">Beginner to advanced · {ALL_LEVELS.length} contracts</span>
          </div>
          <h2 className="text-4xl md:text-6xl font-bold tracking-tighter leading-none">Harbor Command</h2>
          <p className="mt-6 text-lg leading-relaxed text-[#C9D8E4] max-w-xl">
            Run Port Meridian. Load containers onto the quay, build your own images, wire a convoy together with Compose, then command a whole fleet of ships with Kubernetes. Every command and every YAML line is real, and the port reacts: crates drop, pods sail, ships bob.
          </p>
          <ul className="mt-8 grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm text-[#C9D8E4]">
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
            <Link to="/learn-skill/docker" className="inline-flex items-center gap-2 bg-[#FFB547] hover:bg-[#FFC56D] text-[#1B1206] px-6 py-3.5 font-bold transition-colors">
              {p?.solved ? 'Back to the port' : 'Take the helm'} <ArrowUpRight className="w-4 h-4" />
            </Link>
            {p && (
              <span className="inline-flex items-center gap-4 text-sm text-[#8DA4B8]">
                <span className="inline-flex items-center gap-1.5"><Trophy className="w-4 h-4 text-[#FFB547]" /> {p.rank}</span>
                <span className="inline-flex items-center gap-1.5"><Star className="w-4 h-4 text-[#FFB547]" /> {p.stars}</span>
                <span>{p.solved}/{ALL_LEVELS.length} contracts</span>
              </span>
            )}
          </div>
        </div>
        <div className="relative min-h-[320px] border-t lg:border-t-0 lg:border-l border-[#17344D] bg-[radial-gradient(ellipse_at_70%_10%,rgba(255,181,71,0.16),transparent_55%),radial-gradient(ellipse_at_30%_100%,rgba(29,99,237,0.28),transparent_55%)]">
          <svg viewBox="0 0 300 260" className="absolute inset-0 m-auto h-[88%] w-auto" aria-hidden="true">
            <path d="M0 214 q25 -8 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 v50 h-300z" fill="#0A2A47" />
            <path d="M30 196 h240 l-22 28 h-196z" fill="#14324A" stroke="#5EC8F2" />
            {COLORS.map((c, i) => <rect key={c} x={62 + (i % 4) * 46} y={172 - Math.floor(i / 4) * 22} width="42" height="19" rx="2" fill={c} />)}
            <rect x="222" y="148" width="34" height="46" fill="#E6EEF5" /><rect x="228" y="156" width="22" height="10" fill="#1D63ED" />
            <rect x="18" y="40" width="7" height="156" fill="#FFB547" /><rect x="18" y="40" width="120" height="7" fill="#FFB547" />
            <path d="M126 47 v50" stroke="#C7D3DE" /><rect x="118" y="97" width="16" height="10" fill="#E5534B" />
            <circle cx="250" cy="44" r="16" fill="#F4F0D8" opacity="0.85" />
          </svg>
        </div>
      </motion.article>
    </section>
  );
}
