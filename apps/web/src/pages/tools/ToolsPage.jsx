import React from 'react';
import { Helmet } from 'react-helmet';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Github, Sparkles } from 'lucide-react';
import Header from '@/components/Header.jsx';
import Footer from '@/components/Footer.jsx';
import { TOOLS } from '@/data/tools.js';

const isExternal = (href) => /^https?:\/\//.test(href);

const ToolLink = ({ href, className, children }) =>
  isExternal(href) ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>{children}</a>
  ) : (
    <Link to={href} className={className}>{children}</Link>
  );

const ToolsPage = () => (
  <>
    <Helmet>
      <title>Free Tools - Infinity Pillars</title>
      <meta name="description" content="Free AI tools from Infinity Pillars: Interview Coach turns your resume and a job description into a full interview prep kit, and HookReel turns streams and videos into captioned vertical clips." />
      <link rel="canonical" href="https://infinitypillars.com/tools" />
    </Helmet>

    <div className="min-h-screen bg-background text-foreground">
      <Header />

      <main>
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-40 pb-16 md:pb-24">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          >
            <span className="inline-flex items-center gap-2 border border-[#AFEA00]/40 bg-[#AFEA00]/5 px-4 py-2 mb-8 text-xs font-bold uppercase tracking-widest text-[#AFEA00]">
              <Sparkles className="w-3.5 h-3.5" /> Free tools
            </span>
            <h1 className="text-5xl md:text-7xl lg:text-8xl font-bold tracking-tighter leading-[0.92] max-w-4xl">
              Things we built, free to use.
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mt-8 leading-relaxed">
              Small, sharp tools we made for ourselves and opened up. No sign-up for the coach, no paywall, no catch.
            </p>
          </motion.div>
        </section>

        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-32">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8">
            {TOOLS.map((tool, i) => (
              <motion.article
                key={tool.slug}
                initial={{ opacity: 0, y: 32 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-80px' }}
                transition={{ duration: 0.6, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] }}
                className="group flex flex-col border border-border bg-background p-8 md:p-10 min-w-0 transition-colors duration-300 [@media(hover:hover)]:hover:border-foreground"
              >
                <div className="flex items-center justify-between gap-4 mb-10">
                  <span className="text-xs font-bold tracking-widest text-muted-foreground/60">{String(i + 1).padStart(2, '0')}</span>
                  <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">{tool.tag}</span>
                </div>
                <h2 className="text-4xl md:text-5xl font-bold tracking-tighter leading-none">{tool.name}</h2>
                <p className="text-xl md:text-2xl font-medium tracking-tight mt-4">{tool.tagline}</p>
                <p className="text-base text-muted-foreground leading-relaxed mt-5">{tool.description}</p>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 mt-8 mb-10">
                  {tool.features.map((f) => (
                    <li key={f} className="flex items-start gap-3 text-sm font-medium min-w-0">
                      <span className="mt-[7px] h-1.5 w-1.5 shrink-0 bg-[#AFEA00]" aria-hidden="true" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-auto flex flex-wrap items-center gap-x-8 gap-y-4">
                  <ToolLink
                    href={tool.href}
                    className="inline-flex items-center gap-2 bg-[#AFEA00] text-black px-7 py-4 text-sm font-bold transition-all duration-200 hover:bg-[#AFEA00]/90 active:scale-[0.98]"
                  >
                    {tool.cta} <ArrowUpRight className="w-4 h-4" />
                  </ToolLink>
                  {tool.secondary && (
                    <a
                      href={tool.secondary.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-sm font-bold uppercase tracking-widest border-b border-foreground pb-1 hover:text-muted-foreground hover:border-muted-foreground transition-colors duration-200"
                    >
                      {tool.secondary.href.includes('github.com') && <Github className="w-4 h-4" />}
                      {tool.secondary.label}
                    </a>
                  )}
                </div>
              </motion.article>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  </>
);

export default ToolsPage;
