import React, { useEffect, useRef, useState } from 'react';
import { Helmet } from 'react-helmet';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import Header from '@/components/Header.jsx';
import Footer from '@/components/Footer.jsx';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';
const APP_SRC = `/tools/interview-coach/app.html?api=${encodeURIComponent(API_BASE_URL)}`;

// The tool itself is a standalone page in public/tools/interview-coach/app.html
// (ported from the claude.ai artifact). It's iframed rather than rewritten as
// React so its stylesheet stays isolated: per-page CSS in this app ends up in
// the site-wide bundle. The iframe reports its content height so the page
// scrolls as one document instead of showing a nested scrollbar.
const InterviewCoachPage = () => {
  const frameRef = useRef(null);
  const [height, setHeight] = useState(900);

  useEffect(() => {
    const onMessage = (e) => {
      if (e.origin !== window.location.origin || e.source !== frameRef.current?.contentWindow) return;
      const msg = e.data;
      if (!msg || msg.source !== 'interview-coach') return;
      if (msg.type === 'height' && Number.isFinite(msg.height)) setHeight(Math.max(400, Math.ceil(msg.height)));
      if (msg.type === 'scrollTop' && frameRef.current) {
        const top = frameRef.current.getBoundingClientRect().top + window.scrollY - 96;
        if (window.scrollY > top) window.scrollTo({ top, behavior: 'smooth' });
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  return (
    <>
      <Helmet>
        <title>Interview Coach: Free AI Interview Prep - Infinity Pillars</title>
        <meta name="description" content="Free AI interview prep. Paste your resume and the job description to get a match score, the questions you're likely to be asked with tailored answers, a mock interview with feedback, and a cheat sheet." />
        <link rel="canonical" href="https://infinitypillars.com/tools/interview-coach" />
      </Helmet>

      <div className="min-h-screen bg-background text-foreground">
        <Header />

        <main>
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-36 pb-10">
            <Link
              to="/tools"
              className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors duration-200 mb-10"
            >
              <ArrowLeft className="w-4 h-4" /> All tools
            </Link>
            <h1 className="text-5xl md:text-7xl font-bold tracking-tighter leading-[0.92] max-w-4xl">
              Walk in knowing what they’ll ask.
            </h1>
            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 mt-8">
              <p className="text-lg md:text-xl text-muted-foreground max-w-2xl leading-relaxed">
                Add your resume and the job description. You’ll get a fit report, the questions this interviewer is likely to ask with answers built from your own experience, a mock interview with feedback, and a one-page cheat sheet.
              </p>
              <a
                href="https://claude.ai/artifact/8ztgBbwv8brfXBaZk5xkx1"
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 inline-flex items-center gap-2 text-sm font-bold uppercase tracking-widest border-b border-foreground pb-1 hover:text-muted-foreground hover:border-muted-foreground transition-colors duration-200"
              >
                Run it inside Claude <ArrowUpRight className="w-4 h-4" />
              </a>
            </div>
          </section>

          <iframe
            ref={frameRef}
            src={APP_SRC}
            title="Interview Coach"
            className="block w-full border-0 mb-24"
            style={{ height }}
            allow="microphone; clipboard-write"
          />
        </main>

        <Footer />
      </div>
    </>
  );
};

export default InterviewCoachPage;
