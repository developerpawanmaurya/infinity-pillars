import React from 'react';
import { Helmet } from 'react-helmet';
import { motion } from 'framer-motion';
import Header from '@/components/Header.jsx';
import Footer from '@/components/Footer.jsx';
import SqlHubCard from './sql/HubCard.jsx';
import HypergrowthHubCard from './system-design/HubCard.jsx';
import PythonHubCard from './python/HubCard.jsx';
import DockerHubCard from './docker/HubCard.jsx';
import LinuxHubCard from './linux/HubCard.jsx';
import DsaHubCard from './dsa/HubCard.jsx';
import GitHubCard from './git/HubCard.jsx';
import JavaScriptHubCard from './javascript/HubCard.jsx';
import RegexHubCard from './regex/HubCard.jsx';

// Skill games hub. Each game owns its card (./<game>/HubCard.jsx), drawn in that
// game's own world; this page only sets the hero, the index and the mosaic.
const WORLDS = [
  { id: 'world-sql', name: 'Data Noir Agency', skill: 'MySQL', color: '#C1272D', mark: 'Detective noir' },
  { id: 'world-system-design', name: 'Hypergrowth', skill: 'System design', color: '#8BC400', mark: 'Live ops' },
  { id: 'world-python', name: "The Alchemist's Tower", skill: 'Python', color: '#7C3AED', mark: 'Arcane' },
  { id: 'world-linux', name: 'Ghost Ship Halcyon', skill: 'Linux', color: '#0FA595', mark: 'Derelict sci-fi' },
  { id: 'world-dsa', name: 'Depths of Log N', skill: 'DSA', color: '#E8682A', mark: 'Dungeon crawl' },
  { id: 'world-javascript', name: 'Byte Street', skill: 'JavaScript', color: '#E0269F', mark: 'Neon city' },
  { id: 'world-regex', name: 'Cipher Room', skill: 'Regex', color: '#14A85A', mark: 'Cold War spy' },
  { id: 'world-git', name: 'Timeline Breach', skill: 'Git', color: '#1E9BD7', mark: 'Time travel' },
  { id: 'world-docker', name: 'Harbor Command', skill: 'Docker + K8s', color: '#E08A12', mark: 'Port at dusk' },
];

const FONTS = 'https://fonts.googleapis.com/css2?family=Special+Elite&family=Playfair+Display:ital,wght@1,900&family=Cinzel:wght@700;900&family=Cormorant+Garamond:ital,wght@1,500&family=VT323&family=Pirata+One&family=Tilt+Neon&family=Share+Tech+Mono&family=Chakra+Petch:wght@600;700&family=Saira+Stencil+One&family=JetBrains+Mono:wght@400;700&family=Space+Grotesk:wght@500;700&display=swap';

const LearnSkillPage = () => (
  <>
    <Helmet>
      <title>Learn by Playing: Skill Games - Infinity Pillars</title>
      <meta name="description" content="Nine free browser games that teach real technical skills: MySQL, system design, Python, Linux, data structures, JavaScript, regex, Git, Docker and Kubernetes. Every move is real code." />
      <link rel="canonical" href="https://infinitypillars.com/learn-skill" />
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      <link href={FONTS} rel="stylesheet" />
    </Helmet>
    <div className="ls-hub min-h-screen bg-background text-foreground">
      <style>{`
        .ls-hub { scroll-behavior: smooth; }
        @media (prefers-reduced-motion: reduce) {
          .ls-hub *, .ls-hub *::before, .ls-hub *::after { animation: none !important; transition: none !important; }
        }
      `}</style>
      <Header />
      <main>
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-36 md:pt-44 pb-12 md:pb-16 grid lg:grid-cols-[1.15fr_1fr] gap-12 lg:gap-16 items-end">
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}>
            <div className="flex items-center gap-3 mb-8 text-xs font-bold uppercase tracking-[0.22em] text-muted-foreground">
              <span className="flex gap-1" aria-hidden="true">
                {WORLDS.map((w) => <span key={w.id} className="w-1.5 h-4" style={{ background: w.color }} />)}
              </span>
              The skill arcade
            </div>
            <h1 className="text-[3.4rem] leading-[0.9] sm:text-7xl lg:text-[6.6rem] font-bold tracking-tighter">
              Nine worlds.
              <span className="block text-muted-foreground/70">Your code is</span>
              <span className="block">the controller.</span>
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground max-w-xl mt-8 leading-relaxed">
              Solve a murder with SQL, keep a startup alive through a traffic spike, relight a wizard's tower with Python. Every move is real code running in your browser. No sign-up, and your progress saves on this device.
            </p>
          </motion.div>

          <motion.nav
            aria-label="Games"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
            className="border-t-2 border-foreground"
          >
            <div className="flex justify-between py-3 text-[11px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
              <span>Contents</span><span>Skill</span>
            </div>
            <ol>
              {WORLDS.map((w, i) => (
                <li key={w.id}>
                  <a href={`#${w.id}`} className="group grid grid-cols-[2.2rem_1fr_auto] items-baseline gap-2 border-t border-border py-2.5 transition-colors hover:bg-foreground/[0.03]">
                    <span className="font-mono text-xs text-muted-foreground">{String(i + 1).padStart(2, '0')}</span>
                    <span className="font-bold text-base md:text-lg tracking-tight transition-transform duration-300 group-hover:translate-x-1.5">
                      {w.name}
                      <span className="hidden sm:inline font-normal text-xs text-muted-foreground ml-2 tracking-normal">{w.mark}</span>
                    </span>
                    <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                      {w.skill}
                      <span className="w-2.5 h-2.5 rounded-full transition-transform duration-300 group-hover:scale-150" style={{ background: w.color }} />
                    </span>
                  </a>
                </li>
              ))}
            </ol>
          </motion.nav>
        </section>

        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-24 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5">
          <SqlHubCard className="lg:col-span-7 scroll-mt-28" />
          <HypergrowthHubCard className="lg:col-span-5 scroll-mt-28" />
          <PythonHubCard className="lg:col-span-4 scroll-mt-28" />
          <LinuxHubCard className="lg:col-span-8 scroll-mt-28" />
          <DsaHubCard className="lg:col-span-6 scroll-mt-28" />
          <JavaScriptHubCard className="lg:col-span-6 scroll-mt-28" />
          <RegexHubCard className="lg:col-span-5 scroll-mt-28" />
          <GitHubCard className="lg:col-span-7 scroll-mt-28" />
          <DockerHubCard className="lg:col-span-12 scroll-mt-28" />
        </section>
      </main>
      <Footer />
    </div>
  </>
);

export default LearnSkillPage;
