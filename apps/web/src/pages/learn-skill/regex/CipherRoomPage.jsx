import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { OPS, ALL_LEVELS, LEVEL_BY_ID, OP_BY_ID } from './data/ops.js';
import { useProgress, levelOpen, opOpen, opClosed } from './state/progress.js';
import { setSoundEnabled, sfx } from './audio.js';
import { Riso } from './components/Bits.jsx';
import { Cabinet, DrawerCards } from './components/Cabinet.jsx';
import Desk from './components/Desk.jsx';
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
        <title>Cipher Room: learn regex by setting it in metal type | Infinity Pillars</title>
        <meta name="description" content="A hands-on spy game that teaches regular expressions. Set patterns by hand from a drawer of metal type and sort, ink and rewrite 48 intercepted telegrams, from your first literal to lookbehinds and backreferences." />
        <link rel="canonical" href="https://infinitypillars.com/learn-skill/regex" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,700;0,9..144,900;1,9..144,600;1,9..144,900&family=DM+Mono:wght@400;500&family=Instrument+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </Helmet>
      <div className="cr-grain" aria-hidden="true" />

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
                    <div className="cr-kicker">Station Nine · {closedCount} of {OPS.length} drawers closed</div>
                    <h1 className="cr-page-title"><Riso off={0.7}>Agent {progress.codename || 'NIGHTJAR'}</Riso></h1>
                    <p className="cr-lede">Every drawer teaches part of the regex language. Pick a card, set the pattern in type, pull the press. Crack the last card in a drawer to break the seal on the next one.</p>
                  </div>
                  <Link to="/learn-skill" className="cr-back inline"><ArrowLeft size={14} /> All skill games</Link>
                </div>
                <div className="cr-radar-layout">
                  <Cabinet
                    progress={progress}
                    selected={opId}
                    onSelect={(id) => {
                      setOpId(id);
                      if (progress.settings.sound) sfx.pop();
                      if (window.matchMedia('(max-width: 1024px)').matches) {
                        setTimeout(() => document.querySelector('.cr-cards')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
                      }
                    }}
                  />
                  <DrawerCards progress={progress} opId={opId} onOpenLevel={openLevel} />
                </div>
              </div>
            )}
            {screen === 'level' && level && (
              <Desk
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
