import React, { useState } from 'react';
import { Helmet } from 'react-helmet';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Check, Copy, Scissors, Radio, Users, Send, Cpu, Lock } from 'lucide-react';
import Header from '@/components/Header.jsx';
import Footer from '@/components/Footer.jsx';
import { Button } from '@/components/ui/button';

const REPO = 'https://github.com/developerpawanmaurya/HookReel';
const BASE = '/images/tools/hookreel';

const FEATURES = [
  { icon: Scissors, title: 'Clips from any video', desc: 'Transcribes the audio, asks an AI which moments would hold a stranger’s attention, and renders each one at 9:16 with captions.' },
  { icon: Radio, title: 'Live clipping', desc: 'Records a stream into a rolling buffer and clips while it runs, using loudness, chat activity and the transcript.' },
  { icon: Users, title: 'Workspaces per creator', desc: 'Channels, clip settings, posting rules and an activity log for every creator you clip.' },
  { icon: Send, title: 'Posting built in', desc: 'Connect YouTube, Instagram and TikTok, then queue or auto-post finished clips with spacing and daily caps.' },
  { icon: Cpu, title: 'Your own AI', desc: 'Gemini, OpenAI, Grok, Groq, OpenRouter, Claude or a local model through Ollama. No key works too: clips are picked by loudness.' },
  { icon: Lock, title: 'Runs on your machine', desc: 'Speech-to-text runs locally, so audio never leaves your computer. Free and open source.' },
];

const STYLES = [
  { key: 'hype', name: 'Hype' },
  { key: 'bounce', name: 'Bounce' },
  { key: 'clean', name: 'Clean' },
];

const STEPS = [
  {
    title: 'Install Python 3.10+ and ffmpeg',
    note: 'Windows: winget install Gyan.FFmpeg · Mac: brew install ffmpeg · Linux: sudo apt install ffmpeg',
    cmd: null,
  },
  {
    title: 'Get HookReel',
    note: 'Put it in a short folder that stays put, like C:\\hookreel or ~/hookreel.',
    cmd: `git clone ${REPO}.git hookreel && cd hookreel`,
  },
  { title: 'Install the dependencies', note: null, cmd: 'pip install -r requirements.txt' },
  {
    title: 'Start it',
    note: 'The first start downloads the speech model (about 480 MB, once). Then open http://127.0.0.1:8765 and add your AI key under Settings, AI.',
    cmd: 'python -m studio.server',
  },
];

function CopyLine({ text }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center justify-between gap-4 bg-muted/40 border border-border px-4 py-3 font-mono text-sm overflow-x-auto">
      <code className="whitespace-nowrap">{text}</code>
      <button
        type="button"
        aria-label="Copy command"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          } catch {
            /* ignore */
          }
        }}
        className="shrink-0 text-muted-foreground hover:text-foreground transition-colors"
      >
        {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
      </button>
    </div>
  );
}

const fade = {
  initial: { opacity: 0, y: 20 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true },
  transition: { duration: 0.6 },
};

const HookReelPage = () => {
  return (
    <>
      <Helmet>
        <title>HookReel: open-source AI video clipper - Infinity Pillars</title>
        <meta
          name="description"
          content="HookReel turns long videos and live streams into captioned 9:16 clips, ready to post. Free, open source and self-hosted, with your own AI key."
        />
        <link rel="canonical" href="https://infinitypillars.com/tools/hookreel" />
      </Helmet>

      <div className="min-h-screen bg-background text-foreground">
        <Header />

        <main className="pt-32 md:pt-44">
          {/* Hero */}
          <section className="px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto pb-24">
            <Link
              to="/tools"
              className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors mb-10"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> All tools
            </Link>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-16 items-center">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6 }}
                className="lg:col-span-6"
              >
                <div className="flex items-center gap-4 mb-8">
                  <img src={`${BASE}/icon.svg`} alt="" className="w-14 h-14" />
                  <span className="text-xs font-bold uppercase tracking-widest text-[#AFEA00]">Open source · Self-hosted</span>
                </div>
                <h1 className="text-5xl md:text-7xl font-bold tracking-tighter mb-6">HookReel</h1>
                <p className="text-2xl font-medium tracking-tight mb-6">
                  Long videos and live streams in. Captioned vertical clips out.
                </p>
                <p className="text-lg text-muted-foreground leading-relaxed mb-10 max-w-xl">
                  Paste a YouTube, Twitch or Kick link, or upload a file. HookReel finds the moments worth clipping, cuts them to
                  9:16, adds word-by-word captions and a hook, and can post them to your accounts.
                </p>
                <div className="flex flex-wrap gap-4">
                  <Button
                    asChild
                    size="lg"
                    className="bg-foreground text-background hover:bg-foreground/90 transition-all duration-200 active:scale-[0.98] rounded-none px-8 py-7 text-base"
                  >
                    <a href={REPO} target="_blank" rel="noopener noreferrer">
                      Get it on GitHub <ArrowUpRight className="w-4 h-4 ml-1" />
                    </a>
                  </Button>
                  <Button asChild size="lg" variant="outline" className="rounded-none border-foreground px-8 py-7 text-base">
                    <a href="#install">Install in 4 steps</a>
                  </Button>
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.15 }}
                className="lg:col-span-6"
              >
                <div className="grid grid-cols-3 gap-3 md:gap-4">
                  {STYLES.map((s, i) => (
                    <figure key={s.key} className={i === 1 ? 'md:-translate-y-6' : ''}>
                      <video
                        src={`${BASE}/demo-${s.key}.mp4`}
                        poster={`${BASE}/demo-${s.key}.jpg`}
                        autoPlay
                        muted
                        loop
                        playsInline
                        preload="metadata"
                        className="w-full aspect-[9/16] object-cover border border-border bg-muted"
                        aria-label={`${s.name} caption style example`}
                      />
                      <figcaption className="mt-3 text-xs font-bold uppercase tracking-widest text-muted-foreground text-center">
                        {s.name}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </motion.div>
            </div>
          </section>

          {/* Features */}
          <section className="py-28 bg-muted/20 border-y border-border">
            <div className="px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
              <motion.div {...fade} className="mb-16 max-w-3xl">
                <h2 className="text-4xl md:text-6xl font-bold tracking-tighter mb-6">What it does.</h2>
                <p className="text-xl text-muted-foreground leading-relaxed">
                  A full clipping studio you run yourself. You only pay your AI provider, and only for what you use.
                </p>
              </motion.div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-border border border-border">
                {FEATURES.map((f, i) => {
                  const Icon = f.icon;
                  return (
                    <motion.div
                      key={f.title}
                      {...fade}
                      transition={{ duration: 0.5, delay: i * 0.06 }}
                      className="bg-background p-8 md:p-10"
                    >
                      <Icon className="w-7 h-7 text-[#AFEA00] mb-6" strokeWidth={1.5} />
                      <h3 className="text-xl font-bold tracking-tight mb-3">{f.title}</h3>
                      <p className="text-muted-foreground leading-relaxed text-sm">{f.desc}</p>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Install */}
          <section id="install" className="py-28 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto scroll-mt-24">
            <motion.div {...fade} className="mb-14">
              <p className="text-xs font-bold uppercase tracking-widest text-[#AFEA00] mb-4">Quick start</p>
              <h2 className="text-4xl md:text-6xl font-bold tracking-tighter">Running in four steps.</h2>
            </motion.div>
            <ol className="space-y-0">
              {STEPS.map((s, i) => (
                <motion.li
                  key={s.title}
                  {...fade}
                  transition={{ duration: 0.5, delay: i * 0.06 }}
                  className="grid grid-cols-[auto,1fr] gap-6 md:gap-10 border-t border-border py-8"
                >
                  <div className="text-sm font-bold tracking-widest text-[#AFEA00] pt-1">{String(i + 1).padStart(2, '0')}</div>
                  <div className="min-w-0 space-y-3">
                    <h3 className="text-xl font-bold tracking-tight">{s.title}</h3>
                    {s.cmd && <CopyLine text={s.cmd} />}
                    {s.note && <p className="text-muted-foreground text-sm leading-relaxed">{s.note}</p>}
                  </div>
                </motion.li>
              ))}
            </ol>
            <p className="mt-6 text-sm text-muted-foreground">
              Want it on a server with sign-in for a team? The repo has a Docker setup and a one-script Oracle Cloud free-tier
              install. See{' '}
              <a href={`${REPO}/blob/main/DEPLOY.md`} target="_blank" rel="noopener noreferrer" className="underline hover:text-foreground">
                DEPLOY.md
              </a>
              .
            </p>
          </section>

          {/* CTA */}
          <section className="pb-28 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
            <motion.div
              {...fade}
              className="border border-foreground p-10 md:p-14 flex flex-col md:flex-row items-start md:items-center justify-between gap-8"
            >
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-[#AFEA00] mb-4">Free and open source</p>
                <h3 className="text-3xl md:text-4xl font-bold tracking-tighter mb-3 max-w-xl">Star it, fork it, ship clips.</h3>
                <p className="text-muted-foreground max-w-xl leading-relaxed">
                  Found a bug or want a feature? Open an issue on GitHub.
                </p>
              </div>
              <Button
                asChild
                size="lg"
                className="bg-foreground text-background hover:bg-foreground/90 transition-all duration-200 active:scale-[0.98] rounded-none px-10 py-7 text-base shrink-0"
              >
                <a href={REPO} target="_blank" rel="noopener noreferrer">
                  View on GitHub <ArrowUpRight className="w-4 h-4 ml-1" />
                </a>
              </Button>
            </motion.div>
          </section>
        </main>

        <Footer />
      </div>
    </>
  );
};

export default HookReelPage;
