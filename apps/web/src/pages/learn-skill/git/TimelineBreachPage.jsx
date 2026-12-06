import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { CHAPTERS, ALL_LEVELS, LEVEL_BY_ID } from './data/levels.js';
import { useProgress, levelOpen, chapterOpen } from './state/progress.js';
import { setSoundEnabled } from './audio.js';
import { TimeField } from './components/Bits.jsx';
import Mission from './components/Mission.jsx';
import { Hud, Intro, ChronoMap, Codex, RestoredScene, BadgesModal, SettingsModal, Toasts } from './components/Panels.jsx';
import './breach.css';

export default function TimelineBreachPage() {
  const api = useProgress();
  const { progress } = api;
  const [params, setParams] = useSearchParams();
  const [modal, setModal] = useState(null);
  const [reward, setReward] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const motionOn = progress.settings.motion;

  const view = params.get('view');
  const levelId = params.get('level');
  const level = levelId && LEVEL_BY_ID[levelId] && levelOpen(progress, LEVEL_BY_ID[levelId]) ? LEVEL_BY_ID[levelId] : null;
  const screen = !progress.seenIntro ? 'intro' : view === 'codex' ? 'codex' : view === 'sandbox' ? 'sandbox' : level ? 'mission' : 'map';
  const chapter = level ? CHAPTERS[level.chapterN - 1] : null;

  useEffect(() => {
    document.body.classList.add('suppress-custom-cursor', 'tb-body');
    return () => document.body.classList.remove('suppress-custom-cursor', 'tb-body');
  }, []);
  useEffect(() => { setSoundEnabled(progress.settings.sound); }, [progress.settings.sound]);
  useEffect(() => { window.scrollTo(0, 0); }, [screen, levelId]);

  const go = useCallback((next) => {
    const p = new URLSearchParams();
    if (next.level) p.set('level', next.level);
    if (next.view) p.set('view', next.view);
    setParams(p);
  }, [setParams]);

  const openLevel = (id) => { setReward(null); go({ level: id }); };
  const toMap = () => { setReward(null); go({}); };

  const nextLevel = useMemo(() => {
    if (!level) return null;
    const i = ALL_LEVELS.findIndex((l) => l.id === level.id);
    const n = ALL_LEVELS[i + 1];
    return n && levelOpen(progress, n) ? n : null;
  }, [level, progress]);

  const totalStars = Object.values(progress.levels).reduce((s, l) => s + (l.stars || 0), 0);
  const solvedCount = Object.values(progress.levels).filter((l) => l.solved).length;
  const openChapters = CHAPTERS.filter((c) => chapterOpen(progress, c)).length;

  return (
    <div className={`tb-root${motionOn ? '' : ' no-motion'}`}>
      <Helmet>
        <title>Timeline Breach: learn Git by repairing history | Infinity Pillars</title>
        <meta name="description" content="A time-travel puzzle game that teaches Git with real commands in your browser. Branch, merge, rebase, stash, bisect and push to save the Prime Timeline, from git init to interactive rebase." />
        <link rel="canonical" href="https://infinitypillars.com/learn-skill/git" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@500;600;700&family=JetBrains+Mono:wght@400;600&family=Space+Grotesk:wght@400;500;600&display=swap" rel="stylesheet" />
      </Helmet>
      <TimeField on={motionOn} />
      <div className="tb-glow" aria-hidden="true" />

      {screen === 'intro' ? (
        <>
          <Link to="/learn-skill" className="tb-back"><ArrowLeft size={14} /> All skill games</Link>
          <Intro progress={progress} onStart={(name) => api.setAgent(name)} />
        </>
      ) : (
        <>
          <Hud
            progress={progress}
            screen={screen}
            totalStars={totalStars}
            maxStars={ALL_LEVELS.length * 3}
            onMap={toMap}
            onCodex={() => go(view === 'codex' ? {} : { view: 'codex' })}
            onSandbox={() => go(view === 'sandbox' ? {} : { view: 'sandbox' })}
            onBadges={() => setModal('badges')}
            onSettings={() => setModal('settings')}
          />
          <main className="tb-main">
            {screen === 'map' && (
              <div className="tb-map-screen">
                <div className="tb-map-head">
                  <div>
                    <div className="tb-kicker">Chrono map · {solvedCount} of {ALL_LEVELS.length} missions · {openChapters} of {CHAPTERS.length} eras open</div>
                    <h1 className="tb-page-title">{progress.agent ? `Agent ${progress.agent}` : 'The Chrono Map'}</h1>
                    <p className="tb-dim">Every mission is a commit on the road to saving the Prime Timeline. Finish a chapter's finale to open the next era.</p>
                  </div>
                  <Link to="/learn-skill" className="tb-back tb-back--inline"><ArrowLeft size={14} /> All skill games</Link>
                </div>
                <ChronoMap progress={progress} onOpen={openLevel} />
              </div>
            )}
            {screen === 'mission' && level && (
              <Mission key={`${level.id}-${attempt}`} level={level} chapter={chapter} api={api} sound={progress.settings.sound} motionOn={motionOn} onSolved={(r) => { setReward(r); setTimeout(api.clearEvents, 0); }} />
            )}
            {screen === 'sandbox' && <Mission key={`sandbox-${attempt}`} level={null} chapter={null} api={api} sound={progress.settings.sound} motionOn={motionOn} onSolved={() => {}} />}
            {screen === 'codex' && <Codex progress={progress} onOpen={openLevel} />}
          </main>
        </>
      )}

      <AnimatePresence>
        {reward && level && (
          <RestoredScene
            key="restored"
            reward={reward}
            level={level}
            chapter={chapter}
            sound={progress.settings.sound}
            hasNext={!!nextLevel}
            onNext={() => openLevel(nextLevel.id)}
            onMap={toMap}
            onReplay={() => { setReward(null); api.clearSave(level.id); setAttempt((n) => n + 1); }}
          />
        )}
        {modal === 'badges' && <BadgesModal key="badges" progress={progress} onClose={() => setModal(null)} />}
        {modal === 'settings' && <SettingsModal key="settings" progress={progress} api={api} onClose={() => setModal(null)} />}
      </AnimatePresence>
      <Toasts events={reward ? [] : api.events} onDismiss={api.dismissEvent} sound={progress.settings.sound} />
    </div>
  );
}
