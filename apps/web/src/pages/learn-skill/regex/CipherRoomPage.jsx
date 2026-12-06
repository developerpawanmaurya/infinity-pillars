import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { OPS, ALL_LEVELS, LEVEL_BY_ID, OP_BY_ID } from './data/ops.js';
import { useProgress, levelOpen, opOpen, opClosed } from './state/progress.js';
import { setSoundEnabled } from './audio.js';
import { DataRain } from './components/Bits.jsx';
import { RadarMap, OpPanel } from './components/Radar.jsx';
import Console from './components/Console.jsx';
import { Hud, Intro, Codebook, Lab, DecryptedScene, BadgesModal, SettingsModal, Toasts } from './components/Panels.jsx';
import './cipher.css';

function currentOpId(progress) {
  const open = OPS.filter((o) => opOpen(progress, o));
  const notClosed = open.find((o) => !opClosed(progress, o));
  return (notClosed || open[open.length - 1]).id;
}

export default function CipherRoomPage() {
  const api = useProgress();
  const { progress } = api;
  const [params, setParams] = useSearchParams();
  const [opId, setOpId] = useState(() => currentOpId(progress));
  const [modal, setModal] = useState(null);
  const [reward, setReward] = useState(null);
  const [seed, setSeed] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const motionOn = progress.settings.motion;

  const view = params.get('view');
  const levelId = params.get('level');
  const level = levelId && LEVEL_BY_ID[levelId] && levelOpen(progress, LEVEL_BY_ID[levelId]) ? LEVEL_BY_ID[levelId] : null;
  const screen = !progress.seenIntro ? 'intro' : view === 'codebook' ? 'codebook' : view === 'lab' ? 'lab' : level ? 'level' : 'radar';

  useEffect(() => {
    document.body.classList.add('suppress-custom-cursor', 'cr-body');
    return () => document.body.classList.remove('suppress-custom-cursor', 'cr-body');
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
  const toRadar = () => { setReward(null); if (level) setOpId(level.op); go({}); };

  const nextLevel = useMemo(() => {
    if (!level) return null;
    const i = ALL_LEVELS.findIndex((l) => l.id === level.id);
    const n = ALL_LEVELS[i + 1];
    return n && levelOpen(progress, n) ? n : null;
  }, [level, progress]);

  const totalStars = Object.values(progress.levels).reduce((s, l) => s + (l.stars || 0), 0);
  const op = level ? OP_BY_ID[level.op] : null;
  const closedCount = OPS.filter((o) => opClosed(progress, o)).length;

  return (
    <div className={`cr-root${motionOn ? '' : ' no-motion'}`}>
      <Helmet>
        <title>Cipher Room: learn regex by breaking codes | Infinity Pillars</title>
        <meta name="description" content="A spy game that teaches regular expressions. Crack 48 intercepted messages with real patterns, from your first literal to lookbehinds, backreferences and named groups." />
        <link rel="canonical" href="https://infinitypillars.com/learn-skill/regex" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@500;600;700&family=JetBrains+Mono:wght@400;600;700&display=swap" rel="stylesheet" />
      </Helmet>
      <DataRain on={motionOn} />
      <div className="cr-scanlines" aria-hidden="true" />
      <div className="cr-vignette" aria-hidden="true" />

      {screen === 'intro' ? (
        <>
          <Link to="/learn-skill" className="cr-back"><ArrowLeft size={14} /> All skill games</Link>
          <Intro progress={progress} onStart={(name) => api.setCodename(name)} />
        </>
      ) : (
        <>
          <Hud
            progress={progress}
            screen={screen}
            totalStars={totalStars}
            maxStars={ALL_LEVELS.length * 3}
            onRadar={toRadar}
            onCodebook={() => go(view === 'codebook' ? {} : { view: 'codebook' })}
            onLab={() => { setSeed(null); go(view === 'lab' ? {} : { view: 'lab' }); }}
            onBadges={() => setModal('badges')}
            onSettings={() => setModal('settings')}
          />
          <main className="cr-main">
            {screen === 'radar' && (
              <div className="cr-radar-screen">
                <div className="cr-radar-head">
                  <div>
                    <div className="cr-kicker">Station Nine · {closedCount} of {OPS.length} operations closed</div>
                    <h1 className="cr-page-title">Agent {progress.codename || 'NIGHTJAR'}</h1>
                    <p className="cr-dim">Each operation teaches part of the regex language. Crack its intercepts and the final one opens the next city on the radar.</p>
                  </div>
                  <Link to="/learn-skill" className="cr-back inline"><ArrowLeft size={14} /> All skill games</Link>
                </div>
                <div className="cr-radar-layout">
                  <RadarMap
                    progress={progress}
                    selected={opId}
                    motionOn={motionOn}
                    onSelect={(id) => {
                      setOpId(id);
                      if (window.matchMedia('(max-width: 1024px)').matches) {
                        setTimeout(() => document.querySelector('.cr-op-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30);
                      }
                    }}
                  />
                  <OpPanel progress={progress} opId={opId} onOpenLevel={openLevel} />
                </div>
              </div>
            )}
            {screen === 'level' && level && (
              <Console
                key={`${level.id}-${attempt}`}
                level={level}
                op={op}
                api={api}
                sound={progress.settings.sound}
                motionOn={motionOn}
                onSolved={(r) => { setReward(r); setTimeout(api.clearEvents, 0); }}
              />
            )}
            {screen === 'codebook' && <Codebook progress={progress} onOpenLevel={openLevel} onTry={(ex) => { setSeed(ex); go({ view: 'lab' }); }} />}
            {screen === 'lab' && <Lab key={seed ? seed.pattern : 'lab'} api={api} sound={progress.settings.sound} seed={seed} />}
          </main>
        </>
      )}

      <AnimatePresence>
        {reward && level && (
          <DecryptedScene
            key="decrypted"
            reward={reward}
            level={level}
            op={op}
            sound={progress.settings.sound}
            hasNext={!!nextLevel}
            onNext={() => openLevel(nextLevel.id)}
            onRadar={toRadar}
            onReplay={() => { setReward(null); api.resetSession(level.id); setAttempt((n) => n + 1); }}
          />
        )}
        {modal === 'badges' && <BadgesModal key="badges" progress={progress} onClose={() => setModal(null)} />}
        {modal === 'settings' && <SettingsModal key="settings" progress={progress} api={api} onClose={() => setModal(null)} />}
      </AnimatePresence>
      <Toasts events={reward ? [] : api.events} onDismiss={api.dismissEvent} sound={progress.settings.sound} />
    </div>
  );
}
