import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowUpRight, Trophy, Star } from 'lucide-react';
import { STORAGE_KEY, rankFor } from './state/progress.js';
import { ALL_MISSIONS } from './data/decks.js';

// Ghost Ship Halcyon card on the /learn-skill hub; lives beside the game so
// the hub page needs only one import and one line.
function useLinuxProgress() {
  return useMemo(() => {
    try {
      const p = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (!p) return null;
      const ms = Object.values(p.missions || {});
      return { solved: ms.filter((m) => m.solved).length, stars: ms.reduce((s, m) => s + (m.stars || 0), 0), rank: rankFor(p.xp || 0).rank.name };
    } catch { return null; }
  }, []);
}

export default function LinuxHubCard() {
  const lx = useLinuxProgress();
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10">
      <motion.article initial={{ opacity: 0, y: 32 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.3 }}
        className="relative overflow-hidden border border-border bg-[#D9D1BB] text-[#2B2820] grid lg:grid-cols-[1.1fr_1fr]">
        <div className="p-8 md:p-12 flex flex-col">
          <div className="flex items-center gap-3 mb-8 text-xs font-bold uppercase tracking-widest">
            <span className="bg-[#141414] text-[#F3EFE4] px-2 py-0.5">Linux</span>
            <span className="text-[#6C6553]">Beginner to advanced · {ALL_MISSIONS.length} missions</span>
          </div>
          <h2 className="text-4xl md:text-6xl font-black uppercase tracking-tight leading-none">Ghost Ship <span className="text-[#B8321D]">Halcyon</span></h2>
          <p className="mt-6 text-lg leading-relaxed text-[#4A4536] max-w-xl">
            You are the only crew member awake on a dead survey ship, and the only way to fix her is the terminal. Navigate her decks, pipe data, tame permissions and services, hop onto a remote beacon, and call for rescue. The shell is simulated right in your browser.
          </p>
          <ul className="mt-8 grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm text-[#4A4536]">
            <li>· pwd, ls, cd, cat, paths</li>
            <li>· cp, mv, rm, mkdir, wildcards</li>
            <li>· head, tail, grep, wc</li>
            <li>· Pipes, sort, uniq, cut, redirects</li>
            <li>· chmod, chown, sudo</li>
            <li>· ps, kill, systemctl, journalctl</li>
            <li>· find, sed, awk, xargs</li>
            <li>· Variables, scripts, loops, cron, ssh</li>
          </ul>
          <div className="mt-10 flex flex-wrap items-center gap-4">
            <Link to="/learn-skill/linux" className="inline-flex items-center gap-2 bg-[#F2A52B] hover:bg-[#FFD27A] text-[#1C1300] px-6 py-3.5 font-bold uppercase tracking-widest shadow-[0_4px_0_#A86A0A] transition-colors">
              {lx?.solved ? 'Back to the ship' : 'Wake up on the Halcyon'} <ArrowUpRight className="w-4 h-4" />
            </Link>
            {lx && (
              <span className="inline-flex items-center gap-4 text-sm text-[#6C6553]">
                <span className="inline-flex items-center gap-1.5"><Trophy className="w-4 h-4 text-[#B8321D]" /> {lx.rank}</span>
                <span className="inline-flex items-center gap-1.5"><Star className="w-4 h-4 text-[#B8321D]" /> {lx.stars}</span>
                <span>{lx.solved}/{ALL_MISSIONS.length} missions</span>
              </span>
            )}
          </div>
        </div>
        <div className="relative min-h-[320px] border-t lg:border-t-0 lg:border-l border-[#A89F86] bg-[#4B503C]">
          <div className="absolute inset-0 p-8 flex flex-col justify-center font-mono text-[13px]">
            <div className="bg-[#0F0B05] text-[#FFB53D] rounded-xl p-5 shadow-2xl ring-[6px] ring-[#2A2823] [text-shadow:0_0_6px_rgba(255,170,50,0.55)]">
              <div className="text-[#C8851F] mb-2 text-[11px]">halcyon · tty1</div>
              <div><span className="text-[#FFD88A]">cadet@halcyon</span>:<span className="text-[#FFD88A]">~</span>$ systemctl status oxygen</div>
              <div className="text-[#FF6A4A]">● oxygen.service failed</div>
              <div className="text-[#C8851F]">ERROR: cannot open /etc/oxygen/scrubber.conf</div>
              <div className="mt-2"><span className="text-[#FFD88A]">cadet@halcyon</span>:<span className="text-[#FFD88A]">~</span>$ sudo cp scrubber.conf.bak scrubber.conf<span className="animate-pulse text-[#FFB53D]">▍</span></div>
            </div>
            <div className="self-end mt-4 bg-[#F1B81C] text-[#141414] ring-4 ring-[#141414] px-4 py-1 rotate-[-4deg] text-xl tracking-[0.2em] font-black">LIFE SUPPORT ONLINE</div>
          </div>
        </div>
      </motion.article>
    </section>
  );
}
