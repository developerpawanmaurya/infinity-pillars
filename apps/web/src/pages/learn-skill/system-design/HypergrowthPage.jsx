import React, { useEffect } from 'react';
import { Helmet } from 'react-helmet';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { LEVELS, LEVEL_BY_ID } from './data/levels.js';
import { useProgress, levelUnlocked } from './state/progress.js';
import { setSoundEnabled } from '../sql/audio.js';
import LevelScreen from './components/LevelScreen.jsx';
import { Hud, Intro, Roadmap, BadgesModal, SettingsModal, Toasts } from './components/Panels.jsx';
import './hypergrowth.css';

export default function HypergrowthPage() {
  const api = useProgress();
  const { progress } = api;
  const [params, setParams] = useSearchParams();
  const [modal, setModal] = React.useState(null);

  const levelId = params.get('level');
  const level = levelId && LEVEL_BY_ID[levelId] && levelUnlocked(progress, LEVEL_BY_ID[levelId]) ? LEVEL_BY_ID[levelId] : null;
  const screen = !progress.seenIntro ? 'intro' : level ? 'level' : 'roadmap';

  useEffect(() => {
    document.body.classList.add('suppress-custom-cursor', 'hg-body');
    return () => document.body.classList.remove('suppress-custom-cursor', 'hg-body');
  }, []);
  useEffect(() => { setSoundEnabled(progress.settings.sound); }, [progress.settings.sound]);
  useEffect(() => { window.scrollTo(0, 0); }, [screen, levelId]);

  const play = (id) => setParams(id ? { level: id } : {});
  const next = level ? LEVELS[level.index + 1] : null;
  const totalStars = Object.values(progress.levels).reduce((s, l) => s + (l.stars || 0), 0);

  return (
    <div className="hg-root">
      <Helmet>
        <title>Hypergrowth: learn system design by scaling a startup | Infinity Pillars</title>
        <meta name="description" content="A free browser game that teaches system design. Scale a viral startup from one server to a global platform: load balancers, caching, CDNs, queues, sharding, replication, CAP and multi-region, with live traffic simulation." />
        <link rel="canonical" href="https://infinitypillars.com/learn-skill/system-design" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&family=IBM+Plex+Mono:wght@400;500;600&family=Caveat:wght@500;700&display=swap" rel="stylesheet" />
      </Helmet>
      <div className="hg-bg" aria-hidden="true" /><div className="hg-grain" aria-hidden="true" />

      {screen === 'intro' ? (
        <>
          <Link to="/learn-skill" className="hg-back">← All skill games</Link>
          <Intro progress={progress} onStart={(name) => api.setName(name)} />
        </>
      ) : (
        <>
          <Hud
            progress={progress}
            onHome={() => play(null)}
            onBadges={() => setModal('badges')}
            onSettings={() => setModal('settings')}
            totalStars={totalStars}
            maxStars={LEVELS.length * 3}
          />
          <main className="hg-main">
            {screen === 'roadmap' && (
              <>
                <Link to="/learn-skill" className="hg-back hg-back--inline">← All skill games</Link>
                <Roadmap progress={progress} onPlay={play} sound={progress.settings.sound} />
              </>
            )}
            {screen === 'level' && (
              <LevelScreen
                key={level.id}
                level={level}
                api={api}
                sound={progress.settings.sound}
                motionOn={progress.settings.motion}
                onExit={() => play(null)}
                hasNext={!!next}
                onNext={() => next && play(next.id)}
              />
            )}
          </main>
        </>
      )}

      <AnimatePresence>
        {modal === 'badges' && <BadgesModal key="b" progress={progress} onClose={() => setModal(null)} />}
        {modal === 'settings' && <SettingsModal key="s" progress={progress} api={api} onClose={() => setModal(null)} />}
      </AnimatePresence>
      <Toasts events={api.events} onDismiss={api.dismissEvent} sound={progress.settings.sound} />
    </div>
  );
}
