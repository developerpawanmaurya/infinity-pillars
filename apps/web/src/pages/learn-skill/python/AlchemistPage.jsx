import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { FLOORS, ALL_TRIALS, TRIAL_BY_ID } from './data/floors.js';
import { useProgress, trialOpen, floorOpen, floorLit } from './state/progress.js';
import { python } from './engine/client.js';
import { setSoundEnabled } from './audio.js';
import { Sky, InkDefs } from './components/Bits.jsx';
import { TowerMap, FloorPanel } from './components/Tower.jsx';
import Workbench from './components/Workbench.jsx';
import { Hud, Intro, Grimoire, ScratchCauldron, BrewedScene, BadgesModal, SettingsModal, Toasts } from './components/Panels.jsx';
import './tower.css';

function currentFloorId(progress) {
  const open = FLOORS.filter((f) => floorOpen(progress, f));
  const notLit = open.find((f) => !floorLit(progress, f));
  return (notLit || open[open.length - 1]).id;
}

export default function AlchemistPage() {
  const api = useProgress();
  const { progress } = api;
  const [params, setParams] = useSearchParams();
  const [floorId, setFloorId] = useState(() => currentFloorId(progress));
  const [modal, setModal] = useState(null);
  const [reward, setReward] = useState(null);
  const [seed, setSeed] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const motionOn = progress.settings.motion;

  const view = params.get('view');
  const trialId = params.get('trial');
  const trial = trialId && TRIAL_BY_ID[trialId] && trialOpen(progress, TRIAL_BY_ID[trialId]) ? TRIAL_BY_ID[trialId] : null;
  const screen = !progress.seenIntro ? 'intro' : view === 'grimoire' ? 'grimoire' : view === 'cauldron' ? 'cauldron' : trial ? 'trial' : 'tower';

  useEffect(() => {
    document.body.classList.add('suppress-custom-cursor', 'at-body');
    return () => document.body.classList.remove('suppress-custom-cursor', 'at-body');
  }, []);
  useEffect(() => { setSoundEnabled(progress.settings.sound); }, [progress.settings.sound]);
  // Start Python as soon as the page opens; it takes a few seconds the first time.
  useEffect(() => { python.boot(); }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [screen, trialId]);

  const go = useCallback((next) => {
    const p = new URLSearchParams();
    if (next.trial) p.set('trial', next.trial);
    if (next.view) p.set('view', next.view);
    setParams(p);
  }, [setParams]);

  const openTrial = (id) => { setReward(null); go({ trial: id }); };
  const toTower = () => { setReward(null); if (trial) setFloorId(trial.floor); go({}); };

  const nextTrial = useMemo(() => {
    if (!trial) return null;
    const i = ALL_TRIALS.findIndex((t) => t.id === trial.id);
    const n = ALL_TRIALS[i + 1];
    return n && trialOpen(progress, n) ? n : null;
  }, [trial, progress]);

  const totalStars = Object.values(progress.trials).reduce((s, t) => s + (t.stars || 0), 0);
  const floorOfTrial = trial ? FLOORS[trial.floorN - 1] : null;

  return (
    <div className={`at-root${motionOn ? '' : ' no-motion'}`}>
      <Helmet>
        <title>The Alchemist's Tower: learn Python by casting spells | Infinity Pillars</title>
        <meta name="description" content="A magical Python game that runs real Python in your browser. Relight eleven floors of a wizard's tower, from print() and loops to classes, generators, decorators and async." />
        <link rel="canonical" href="https://infinitypillars.com/learn-skill/python" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=IM+Fell+English:ital@0;1&family=IM+Fell+English+SC&family=EB+Garamond:ital,wght@0,400;0,500;0,600;1,400&family=Caveat:wght@500;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet" />
      </Helmet>
      <InkDefs />
      <div className="at-paper" aria-hidden="true" />
      <Sky on={motionOn} />

      {screen === 'intro' ? (
        <>
          <Link to="/learn-skill" className="at-back"><ArrowLeft size={14} /> All skill games</Link>
          <Intro progress={progress} onStart={(name) => api.setApprentice(name)} />
        </>
      ) : (
        <>
          <Hud
            progress={progress}
            screen={screen}
            totalStars={totalStars}
            maxStars={ALL_TRIALS.length * 3}
            onTower={toTower}
            onGrimoire={() => go(view === 'grimoire' ? {} : { view: 'grimoire' })}
            onCauldron={() => { setSeed(null); go(view === 'cauldron' ? {} : { view: 'cauldron' }); }}
            onBadges={() => setModal('badges')}
            onSettings={() => setModal('settings')}
          />
          <main className="at-main">
            {screen === 'tower' && (
              <div className="at-tower-screen">
                <div className="at-tower-head">
                  <div>
                    <div className="at-kicker">Folio the first · {FLOORS.filter((f) => floorLit(progress, f)).length} of {FLOORS.length} braziers lit</div>
                    <h1 className="at-page-title"><span className="at-dropcap">T</span>he notebook of {progress.apprentice ? <em>{progress.apprentice}</em> : 'an apprentice'}</h1>
                    <p className="at-lede">The Archmage left her tower to you, and the Hush has put out every light. Each floor is a shop of commissions: write the spell, serve the customers, and the brazier catches.</p>
                  </div>
                  <Link to="/learn-skill" className="at-back at-back--inline"><ArrowLeft size={14} /> All skill games</Link>
                </div>
                <div className="at-tower-layout">
                  <TowerMap
                    progress={progress}
                    selected={floorId}
                    onSelect={(id) => {
                      setFloorId(id);
                      // On narrow screens the floor panel sits above the tower: bring it into view.
                      if (window.matchMedia('(max-width: 1024px)').matches) {
                        setTimeout(() => document.querySelector('.at-floor-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30);
                      }
                    }}
                  />
                  <FloorPanel progress={progress} floorId={floorId} onOpenTrial={openTrial} onClose={() => setFloorId(null)} />
                </div>
              </div>
            )}
            {screen === 'trial' && trial && (
              <Workbench
                key={`${trial.id}-${attempt}`}
                trial={trial}
                floor={floorOfTrial}
                api={api}
                sound={progress.settings.sound}
                motionOn={motionOn}
                onSolved={(r) => { setReward(r); setTimeout(api.clearEvents, 0); }}
              />
            )}
            {screen === 'grimoire' && <Grimoire progress={progress} onOpenTrial={openTrial} onTry={(code) => { setSeed(code); go({ view: 'cauldron' }); }} />}
            {screen === 'cauldron' && <ScratchCauldron api={api} sound={progress.settings.sound} seed={seed} />}
          </main>
        </>
      )}

      <AnimatePresence>
        {reward && trial && (
          <BrewedScene
            key="brewed"
            reward={reward}
            trial={trial}
            floor={floorOfTrial}
            sound={progress.settings.sound}
            hasNext={!!nextTrial}
            onNext={() => openTrial(nextTrial.id)}
            onTower={toTower}
            onReplay={() => { setReward(null); api.resetSession(trial.id); setAttempt((n) => n + 1); }}
          />
        )}
        {modal === 'badges' && <BadgesModal key="badges" progress={progress} onClose={() => setModal(null)} />}
        {modal === 'settings' && <SettingsModal key="settings" progress={progress} api={api} onClose={() => setModal(null)} />}
      </AnimatePresence>
      <Toasts events={reward ? [] : api.events} onDismiss={api.dismissEvent} sound={progress.settings.sound} />
    </div>
  );
}
