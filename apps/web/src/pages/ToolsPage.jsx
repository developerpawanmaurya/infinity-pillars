import React from 'react';
import { Helmet } from 'react-helmet';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ArrowUpRight, MessageSquareText } from 'lucide-react';
import Header from '@/components/Header.jsx';
import Footer from '@/components/Footer.jsx';
import TiltCard from '@/components/TiltCard.jsx';
import { TOOLS } from '@/data/tools.js';

const ToolsPage = () => {
  return (
    <>
      <Helmet>
        <title>Free Tools - Infinity Pillars</title>
        <meta
          name="description"
          content="Free tools built by Infinity Pillars: an AI interview coach that writes answers you can say out loud, and HookReel, an open-source video clipping studio."
        />
        <link rel="canonical" href="https://infinitypillars.com/tools" />
      </Helmet>

      <div className="min-h-screen bg-background text-foreground">
        <Header />

        <main className="pt-32 pb-24 md:pt-48 md:pb-32 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="max-w-3xl mb-20"
          >
            <p className="text-xs font-bold uppercase tracking-widest text-[#AFEA00] mb-4">Tools</p>
            <h1 className="text-5xl md:text-7xl font-bold tracking-tighter mb-6">Things we built. Free to use.</h1>
            <p className="text-xl text-muted-foreground leading-relaxed">
              Small, sharp tools that came out of our own work. No sign-up, no paywall: open one and get going.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-border border border-border">
            {TOOLS.map((tool, i) => (
              <motion.div
                key={tool.slug}
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.1 + i * 0.1 }}
              >
                <TiltCard className="bg-background p-8 md:p-12 h-full flex flex-col">
                  <div className="flex items-center justify-between mb-10">
                    {tool.icon ? (
                      <img src={tool.icon} alt="" className="w-12 h-12" />
                    ) : (
                      <div className="w-12 h-12 border border-[#AFEA00] flex items-center justify-center">
                        <MessageSquareText className="w-6 h-6 text-[#AFEA00]" strokeWidth={1.5} />
                      </div>
                    )}
                    <span className="text-[10px] font-bold uppercase tracking-widest border border-border px-3 py-1.5">
                      {tool.status}
                    </span>
                  </div>
                  <h2 className="text-3xl md:text-4xl font-bold tracking-tighter mb-3">{tool.name}</h2>
                  <p className="text-lg font-medium mb-4">{tool.tagline}</p>
                  <p className="text-muted-foreground leading-relaxed text-sm mb-8 flex-1">{tool.description}</p>
                  <div className="flex flex-wrap gap-2 mb-8">
                    {tool.tags.map((tag) => (
                      <span key={tag} className="text-xs text-muted-foreground bg-muted/40 px-2.5 py-1">
                        {tag}
                      </span>
                    ))}
                  </div>
                  <Link
                    to={tool.path}
                    className="text-sm font-bold uppercase tracking-widest border-b border-foreground pb-1 w-fit hover:text-muted-foreground hover:border-muted-foreground transition-all duration-300 inline-flex items-center gap-1.5"
                  >
                    Open {tool.name} <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </TiltCard>
              </motion.div>
            ))}
          </div>
        </main>

        <Footer />
      </div>
    </>
  );
};

export default ToolsPage;
