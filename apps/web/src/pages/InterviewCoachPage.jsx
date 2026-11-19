import React, { useEffect, useRef, useState } from 'react';
import { Helmet } from 'react-helmet';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Check, Copy, Loader2, RotateCcw } from 'lucide-react';
import Header from '@/components/Header.jsx';
import Footer from '@/components/Footer.jsx';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { getInterviewAnswer } from '@/lib/apiClient.js';

const TYPES = [
  { value: 'auto', label: 'Auto-detect' },
  { value: 'behavioral', label: 'Behavioral' },
  { value: 'technical', label: 'Technical' },
  { value: 'system-design', label: 'System design' },
  { value: 'hr', label: 'HR / fit' },
];

const LENGTHS = [
  { value: 'short', label: '30 sec' },
  { value: 'medium', label: '1 min' },
  { value: 'detailed', label: '2 min' },
];

const EXAMPLES = [
  'Tell me about yourself.',
  'Describe a time you disagreed with a teammate.',
  'How would you design a URL shortener?',
  'Why do you want to leave your current job?',
];

const STORAGE_KEY = 'ip-interview-coach-profile';

// Remembering role + background is a convenience only; storage can be absent
// or blocked (private mode, embedded views), so every access is guarded.
function loadProfile() {
  try {
    return JSON.parse(window.localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    return {};
  }
}

function saveProfile(profile) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    /* ignore */
  }
}

const fieldClass =
  'bg-transparent border-0 border-b border-border rounded-none px-0 focus-visible:ring-0 focus-visible:border-foreground text-base';
const labelClass = 'block text-xs font-bold uppercase tracking-widest text-muted-foreground';

function Pills({ options, value, onChange, name }) {
  return (
    <div role="radiogroup" aria-label={name} className="flex flex-wrap gap-2">
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt.value)}
            className={`px-4 py-2 text-sm font-medium border transition-colors duration-200 ${
              active
                ? 'bg-foreground text-background border-foreground'
                : 'border-border text-muted-foreground hover:text-foreground hover:border-foreground'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

const InterviewCoachPage = () => {
  const saved = loadProfile();
  const [question, setQuestion] = useState('');
  const [type, setType] = useState('auto');
  const [length, setLength] = useState('medium');
  const [role, setRole] = useState(saved.role || '');
  const [background, setBackground] = useState(saved.background || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [answer, setAnswer] = useState('');
  const [remaining, setRemaining] = useState(null);
  const [copied, setCopied] = useState(false);
  const answerRef = useRef(null);

  useEffect(() => {
    saveProfile({ role, background });
  }, [role, background]);

  const submit = async (e) => {
    e?.preventDefault();
    if (loading) return;
    if (question.trim().length < 5) {
      setError('Type the interview question first.');
      return;
    }
    setLoading(true);
    setError('');
    setCopied(false);
    try {
      const data = await getInterviewAnswer({ question, type, length, role, background });
      setAnswer(data.answer);
      setRemaining(typeof data.remaining === 'number' ? data.remaining : null);
      requestAnimationFrame(() => answerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(answer);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked; the text is still selectable */
    }
  };

  return (
    <>
      <Helmet>
        <title>Interview Coach: answers you can say out loud - Infinity Pillars</title>
        <meta
          name="description"
          content="Free AI interview coach. Paste any interview question (behavioral, technical, system design or HR) and get a natural, first-person answer you can say in the room."
        />
        <link rel="canonical" href="https://infinitypillars.com/tools/interview-coach" />
      </Helmet>

      <div className="min-h-screen bg-background text-foreground">
        <Header />

        <main className="pt-32 pb-24 md:pt-44 md:pb-32 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
          <Link
            to="/tools"
            className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors mb-10"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> All tools
          </Link>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-16">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="lg:col-span-5"
            >
              <p className="text-xs font-bold uppercase tracking-widest text-[#AFEA00] mb-4">Free Tool · Interview Coach</p>
              <h1 className="text-5xl md:text-6xl font-bold tracking-tighter mb-6">Answers you can actually say.</h1>
              <p className="text-lg text-muted-foreground leading-relaxed mb-12">
                Paste the question you just got asked. You get back an answer in the first person, the way a calm, confident
                candidate talks: no bullet points, no buzzwords, no "As an AI".
              </p>

              <div className="space-y-0">
                {[
                  ['01', 'Paste the question', 'Exactly as the interviewer asked it. Pick the type if you know it.'],
                  ['02', 'Add your background', 'One or two lines about your role and wins. The answer uses them instead of making things up.'],
                  ['03', 'Say it your way', 'Read it once, then put it in your own words. It is a starting point, not a script.'],
                ].map(([step, title, desc]) => (
                  <div key={step} className="grid grid-cols-[auto,1fr] gap-6 border-t border-border py-7">
                    <div className="text-sm font-bold tracking-widest text-[#AFEA00] pt-1">{step}</div>
                    <div>
                      <h2 className="text-lg font-bold tracking-tight mb-1">{title}</h2>
                      <p className="text-muted-foreground leading-relaxed text-sm">{desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="lg:col-span-7"
            >
              <form onSubmit={submit} className="border border-border bg-background p-8 md:p-12 space-y-10">
                <div className="space-y-3">
                  <label htmlFor="ic-question" className={labelClass}>
                    Interview question <span className="text-destructive">*</span>
                  </label>
                  <Textarea
                    id="ic-question"
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit(e);
                    }}
                    maxLength={800}
                    rows={3}
                    placeholder="e.g. Walk me through a project you're proud of."
                    className={`${fieldClass} resize-none min-h-[88px] text-lg`}
                  />
                  <div className="flex flex-wrap gap-2 pt-1">
                    {EXAMPLES.map((ex) => (
                      <button
                        key={ex}
                        type="button"
                        onClick={() => setQuestion(ex)}
                        className="text-xs text-muted-foreground bg-muted/40 px-2.5 py-1 hover:text-foreground transition-colors"
                      >
                        {ex}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <span className={labelClass}>Question type</span>
                  <Pills name="Question type" options={TYPES} value={type} onChange={setType} />
                </div>

                <div className="space-y-3">
                  <span className={labelClass}>Answer length</span>
                  <Pills name="Answer length" options={LENGTHS} value={length} onChange={setLength} />
                </div>

                <div className="grid grid-cols-1 gap-8">
                  <div className="space-y-3">
                    <label htmlFor="ic-role" className={labelClass}>
                      Role you're interviewing for{' '}
                      <span className="text-muted-foreground/50 font-normal normal-case tracking-normal">(Optional)</span>
                    </label>
                    <Input
                      id="ic-role"
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      maxLength={120}
                      placeholder="e.g. Senior WordPress Developer"
                      className={`${fieldClass} h-10`}
                    />
                  </div>
                  <div className="space-y-3">
                    <label htmlFor="ic-background" className={labelClass}>
                      Your background{' '}
                      <span className="text-muted-foreground/50 font-normal normal-case tracking-normal">
                        (Optional, saved in this browser only)
                      </span>
                    </label>
                    <Textarea
                      id="ic-background"
                      value={background}
                      onChange={(e) => setBackground(e.target.value)}
                      maxLength={1500}
                      rows={3}
                      placeholder="e.g. 6 years in WordPress, led a site rebuild that cut load time by 40%, mentor two juniors."
                      className={`${fieldClass} resize-none min-h-[72px]`}
                    />
                  </div>
                </div>

                {error && (
                  <p role="alert" className="text-sm text-destructive">
                    {error}
                  </p>
                )}

                <Button
                  type="submit"
                  size="lg"
                  disabled={loading}
                  className="w-full bg-foreground text-background hover:bg-foreground/90 transition-all duration-200 active:scale-[0.98] rounded-none py-7 text-base"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Writing your answer…
                    </>
                  ) : (
                    <>
                      Write my answer <ArrowUpRight className="w-4 h-4 ml-1" />
                    </>
                  )}
                </Button>
              </form>

              <AnimatePresence>
                {answer && (
                  <motion.section
                    ref={answerRef}
                    key="answer"
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.4 }}
                    aria-live="polite"
                    className="mt-8 border border-foreground p-8 md:p-12 scroll-mt-28"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 mb-6">
                      <p className="text-xs font-bold uppercase tracking-widest text-[#AFEA00] whitespace-nowrap">Say it like this</p>
                      <div className="flex items-center gap-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={submit}
                          disabled={loading}
                          className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Another take
                        </button>
                        <button
                          type="button"
                          onClick={copy}
                          className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors"
                        >
                          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          {copied ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    </div>
                    <div className="text-lg leading-relaxed space-y-4 whitespace-pre-line">{answer}</div>
                    {remaining !== null && (
                      <p className="mt-8 pt-6 border-t border-border text-xs text-muted-foreground">
                        {remaining} free {remaining === 1 ? 'answer' : 'answers'} left today.
                      </p>
                    )}
                  </motion.section>
                )}
              </AnimatePresence>
            </motion.div>
          </div>
        </main>

        <Footer />
      </div>
    </>
  );
};

export default InterviewCoachPage;
