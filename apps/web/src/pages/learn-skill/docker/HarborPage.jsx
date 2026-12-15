import React, { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { PIERS, ALL_LEVELS, LEVEL_BY_ID } from './data/levels.js';
import { useProgress, levelOpen } from './state/progress.js';
import { setSoundEnabled } from './audio.js';
import { Sky } from './components/Bits.jsx';
import PortMap from './components/PortMap.jsx';
import Workspace from './components/Workspace.jsx';
import { Hud, Intro, BadgesModal, ShopModal, SettingsModal, DeliveredScene, Toasts } from './components/Panels.jsx';
import './harbor.css';

function currentLevelId(progress) {
  return (ALL_LEVELS.find((l) => !progress.levels[l.id]?.solved && levelOpen(progress, l)) || ALL_LEVELS[ALL_LEVELS.length - 1]).id;
}

export default function HarborPage() {
  const api = useProgress();
  const { progress } = api;
  const [params, setParams] = useSearchParams();
  const [modal, setModal] = useState(null);
  const [reward, setReward] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const motionOn = progress.settings.motion;
  const id = params.get('level');
  const level = id && LEVEL_BY_ID[id] && levelOpen(progress, LEVEL_BY_ID[id]) ? LEVEL_BY_ID[id] : null;
  const screen = !progress.seenIntro ? 'intro' : level ? 'level' : 'map';

  useEffect(() => {
    document.body.classList.add('suppress-custom-cursor', 'hb-body');
    return () => document.body.classList.remove('suppress-custom-cursor', 'hb-body');
  }, []);
  useEffect(() => { setSoundEnabled(progress.settings.sound); }, [progress.settings.sound]);
  useEffect(() => { window.scrollTo(0, 0); }, [screen, id]);

  const open = (lid) => { setReward(null); setParams(lid ? { level: lid } : {}); };
  const nextLevel = level ? (() => { const n = ALL_LEVELS[ALL_LEVELS.findIndex((l) => l.id === level.id) + 1]; return n && levelOpen(progress, n) ? n : null; })() : null;
  const totalStars = Object.values(progress.levels).reduce((s, l) => s + (l.stars || 0), 0);
  const pier = level ? PIERS[level.pier - 1] : null;

  return (
    <div className={`hb-root${motionOn ? '' : ' no-motion'}`}>
      <Helmet>
        <title>Harbor Command: learn Docker and Kubernetes by running a port | Infinity Pillars</title>
        <meta name="description" content="A shipping-port game that teaches Docker and Kubernetes with real commands, Dockerfiles, Compose files and manifests. 40 contracts from docker run to autoscaling fleets." />
        <link rel="canonical" href="https://infinitypillars.com/learn-skill/docker" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Archivo:ital,wght@0,400;0,500;0,600;0,700;1,500;1,600&family=Big+Shoulders+Display:wght@800;900&family=Big+Shoulders+Stencil+Display:wght@800;900&family=Big+Shoulders+Text:wght@600;700;800;900&family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </Helmet>
      <Sky on={motionOn} />
      {screen === 'intro' ? (
        <>
          <Link to="/learn-skill" className="hb-back"><ArrowLeft size={14} /> All skill games</Link>
          <Intro progress={progress} onStart={(n) => api.setCaptain(n)} />
        </>
      ) : (
        <>
          <Hud progress={progress} screen={screen} totalStars={totalStars} maxStars={ALL_LEVELS.length * 3} onMap={() => open(null)} onBadges={() => setModal('badges')} onShop={() => setModal('shop')} onSettings={() => setModal('settings')} />
          <main className="hb-main">
            {screen === 'map' && (
              <>
                <PortMap progress={progress} currentId={currentLevelId(progress)} name={progress.captain} onOpen={open} onShop={() => setModal('shop')} />
                <Link to="/learn-skill" className="hb-back hb-back--inline"><ArrowLeft size={14} /> All skill games</Link>
              </>
            )}
            {screen === 'level' && (
              <Workspace
                key={`${level.id}-${attempt}`}
                level={level}
                pier={pier}
                api={api}
                sound={progress.settings.sound}
                motionOn={motionOn}
                onExit={() => open(null)}
                onDelivered={({ bonus }) => { const r = api.deliver(level.id, { bonus }); setReward(r); setTimeout(api.clearEvents, 0); }}
              />
            )}
          </main>
        </>
      )}
      <AnimatePresence>
        {reward && level && (
          <DeliveredScene key="deliv" reward={reward} level={level} pier={pier} hasNext={!!nextLevel} sound={progress.settings.sound} motionOn={motionOn} onNext={() => open(nextLevel.id)} onMap={() => open(null)} onReplay={() => { setReward(null); api.resetLevel(level.id); setAttempt((n) => n + 1); }} />
        )}
        {modal === 'badges' && <BadgesModal key="badges" progress={progress} onClose={() => setModal(null)} />}
        {modal === 'shop' && <ShopModal key="shop" progress={progress} api={api} sound={progress.settings.sound} onClose={() => setModal(null)} />}
        {modal === 'settings' && <SettingsModal key="settings" progress={progress} api={api} onClose={() => setModal(null)} />}
      </AnimatePresence>
      <Toasts events={reward ? [] : api.events} onDismiss={api.dismissEvent} sound={progress.settings.sound} />
    </div>
  );
}
