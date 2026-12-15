import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { DECKS, ALL_MISSIONS, MISSION_BY_ID } from './data/decks.js';
import { useProgress, missionOpen, deckOpen, deckRestored } from './state/progress.js';
import { setSoundEnabled } from './audio.js';
import { Dymo } from './components/Bits.jsx';
import { ShipMap, DeckPanel } from './components/ShipMap.jsx';
import Mission from './components/Mission.jsx';
import { Hud, Intro, RestoredScene, BadgesModal, SettingsModal, FreeTerminal, FieldManual, Toasts } from './components/Panels.jsx';
import './halcyon.css';

function currentDeck(progress) {
  const open = DECKS.filter((d) => deckOpen(progress, d));
  return (open.find((d) => !deckRestored(progress, d)) || open[open.length - 1]).id;
}

export default function HalcyonPage() {
  const api = useProgress();
  const { progress } = api;
  const [params, setParams] = useSearchParams();
  const [deckId, setDeckId] = useState(() => currentDeck(progress));
  const [modal, setModal] = useState(null);
  const [reward, setReward] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const motionOn = progress.settings.motion;

  const view = params.get('view');
  const mid = params.get('mission');
  const mission = mid && MISSION_BY_ID[mid] && missionOpen(progress, MISSION_BY_ID[mid]) ? MISSION_BY_ID[mid] : null;
  const screen = !progress.seenIntro ? 'intro' : view === 'free' ? 'free' : view === 'manual' ? 'manual' : mission ? 'mission' : 'ship';

  useEffect(() => {
    document.body.classList.add('suppress-custom-cursor', 'gh-body');
    return () => document.body.classList.remove('suppress-custom-cursor', 'gh-body');
  }, []);
  useEffect(() => { setSoundEnabled(progress.settings.sound); }, [progress.settings.sound]);
  useEffect(() => { window.scrollTo(0, 0); }, [screen, mid]);

  const go = useCallback((next) => {
    const p = new URLSearchParams();
    if (next.mission) p.set('mission', next.mission);
    if (next.view) p.set('view', next.view);
    setParams(p);
  }, [setParams]);

  const openMission = (id) => { setReward(null); go({ mission: id }); };
  const toShip = () => { setReward(null); if (mission) setDeckId(mission.deck); go({}); };

  const nextMission = useMemo(() => {
    if (!mission) return null;
    const i = ALL_MISSIONS.findIndex((m) => m.id === mission.id);
    const n = ALL_MISSIONS[i + 1];
    return n && missionOpen(progress, n) ? n : null;
  }, [mission, progress]);

  // Manual pages unlock when a mission that teaches them is reachable.
  const unlocked = useMemo(() => {
    const s = new Set(['help', 'man', 'clear', 'submit', 'status', 'pwd', 'whoami']);
    ALL_MISSIONS.forEach((m) => {
      if (!missionOpen(progress, m)) return;
      m.learn.forEach((l) => { const w = l.split(/\s+/)[0]; s.add(w); });
      (m.lesson.examples || []).forEach(([c]) => c.split(/[\s|;&]+/).forEach((w) => s.add(w)));
      m.solution.forEach((c) => c.split(/[\s|;&]+/).forEach((w) => s.add(w)));
    });
    return s;
  }, [progress]);

  const totalStars = Object.values(progress.missions).reduce((s, m) => s + (m.stars || 0), 0);
  const deckOfMission = mission ? DECKS[mission.deckN - 1] : null;
  const restoredCount = DECKS.filter((d) => deckRestored(progress, d)).length;
  // Until the cryo bay's lights come back, the whole console runs on emergency red.
  const lightsOut = progress.seenIntro && !deckRestored(progress, DECKS[0]);

  return (
    <div className={`gh-root${motionOn ? '' : ' no-motion'}${progress.settings.crt ? ' has-crt' : ''}${lightsOut ? ' is-emergency' : ''}`}>
      <Helmet>
        <title>Ghost Ship Halcyon: learn Linux in a spaceship terminal | Infinity Pillars</title>
        <meta name="description" content="Learn the Linux command line by rescuing a dead spaceship. A simulated shell runs in your browser: navigate, pipe, grep, chmod, systemctl, ssh and script your way through ten decks." />
        <link rel="canonical" href="https://infinitypillars.com/learn-skill/linux" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700&family=Barlow:wght@400;500;600&family=IBM+Plex+Mono:wght@400;600&family=Saira+Stencil+One&family=VT323&display=swap" rel="stylesheet" />
      </Helmet>

      {screen === 'intro' ? (
        <>
          <Link to="/learn-skill" className="gh-back"><ArrowLeft size={14} /> All skill games</Link>
          <Intro progress={progress} onStart={(n) => api.setCallsign(n)} />
        </>
      ) : (
        <>
          <Hud progress={progress} screen={screen} totalStars={totalStars} maxStars={ALL_MISSIONS.length * 3}
            onShip={toShip} onFree={() => go(view === 'free' ? {} : { view: 'free' })} onManual={() => go(view === 'manual' ? {} : { view: 'manual' })}
            onBadges={() => setModal('badges')} onSettings={() => setModal('settings')} />
          <main className="gh-main">
            {screen === 'ship' && (
              <div className="gh-ship-screen">
                <div className="gh-ship-head">
                  <div>
                    <Dymo tilt>ISV Halcyon · {restoredCount} of {DECKS.length} systems online{lightsOut ? ' · emergency lighting' : ''}</Dymo>
                    <h1>{progress.callsign ? `Stay sharp, ${progress.callsign}` : 'The ship'}</h1>
                    <p>Every deck is a part of the Linux command line. Clear its five missions and its system comes back on, for real: lights, doors, engines, the beacon home.</p>
                  </div>
                  <Link to="/learn-skill" className="gh-back gh-back--inline"><ArrowLeft size={14} /> All skill games</Link>
                </div>
                <div className="gh-ship-layout">
                  <ShipMap progress={progress} selected={deckId} onSelect={setDeckId} motionOn={motionOn} />
                  <DeckPanel progress={progress} deckId={deckId} onOpen={openMission} />
                </div>
              </div>
            )}
            {screen === 'mission' && mission && (
              <Mission key={`${mission.id}-${attempt}`} mission={mission} deck={deckOfMission} api={api} sound={progress.settings.sound}
                onSolved={(r) => { setReward(r); setTimeout(api.clearEvents, 0); }}
                onRestart={() => { api.resetSession(mission.id); setAttempt((n) => n + 1); }} />
            )}
            {screen === 'free' && <FreeTerminal api={api} sound={progress.settings.sound} progress={progress} />}
            {screen === 'manual' && <FieldManual progress={progress} unlocked={unlocked} onTry={() => go({ view: 'free' })} />}
          </main>
        </>
      )}

      <AnimatePresence>
        {reward && mission && (
          <RestoredScene key="done" reward={reward} mission={mission} deck={deckOfMission} sound={progress.settings.sound} hasNext={!!nextMission}
            onNext={() => openMission(nextMission.id)} onShip={toShip} onReplay={() => { setReward(null); api.resetSession(mission.id); setAttempt((n) => n + 1); }} />
        )}
        {modal === 'badges' && <BadgesModal key="badges" progress={progress} onClose={() => setModal(null)} />}
        {modal === 'settings' && <SettingsModal key="settings" progress={progress} api={api} onClose={() => setModal(null)} />}
      </AnimatePresence>
      <Toasts events={reward ? [] : api.events} onDismiss={api.dismissEvent} sound={progress.settings.sound} />
    </div>
  );
}
