import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { SHOPS, ALL_LEVELS, LEVEL_BY_ID } from './data/shops.js';
import { useProgress, levelOpen, shopOpen, shopFixed } from './state/progress.js';
import { setSoundEnabled } from './audio.js';
import { Skyline } from './components/Bits.jsx';
import { StreetMap, ShopPanel } from './components/Street.jsx';
import Workbench from './components/Workbench.jsx';
import { Hud, Intro, FieldGuide, Playground, ReopenScene, BadgesModal, SettingsModal, Toasts } from './components/Panels.jsx';
import './street.css';

function currentShopId(progress) {
  const open = SHOPS.filter((s) => shopOpen(progress, s));
  const broken = open.find((s) => !shopFixed(progress, s));
  return (broken || open[open.length - 1]).id;
}

export default function ByteStreetPage() {
  const api = useProgress();
  const { progress } = api;
  const [params, setParams] = useSearchParams();
  const [shopId, setShopId] = useState(() => currentShopId(progress));
  const [modal, setModal] = useState(null);
  const [reward, setReward] = useState(null);
  const [seed, setSeed] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const motionOn = progress.settings.motion;

  const view = params.get('view');
  const levelId = params.get('level');
  const level = levelId && LEVEL_BY_ID[levelId] && levelOpen(progress, LEVEL_BY_ID[levelId]) ? LEVEL_BY_ID[levelId] : null;
  const screen = !progress.seenIntro ? 'intro' : view === 'guide' ? 'guide' : view === 'playground' ? 'playground' : level ? 'level' : 'street';

  useEffect(() => {
    document.body.classList.add('suppress-custom-cursor', 'bs-body');
    return () => document.body.classList.remove('suppress-custom-cursor', 'bs-body');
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
  const toStreet = () => { setReward(null); if (level) setShopId(level.shop); go({}); };
  const toPlayground = (code) => { setSeed(code || null); go({ view: 'playground' }); };

  const nextLevel = useMemo(() => {
    if (!level) return null;
    const i = ALL_LEVELS.findIndex((t) => t.id === level.id);
    const n = ALL_LEVELS[i + 1];
    return n && levelOpen(progress, n) ? n : null;
  }, [level, progress]);

  const totalStars = Object.values(progress.levels).reduce((s, t) => s + (t.stars || 0), 0);
  const shopOfLevel = level ? SHOPS[level.shopN - 1] : null;
  const fixedCount = SHOPS.filter((s) => shopFixed(progress, s)).length;

  return (
    <div className={`bs-root${motionOn ? '' : ' no-motion'}`}>
      <Helmet>
        <title>Byte Street: learn JavaScript by fixing broken websites | Infinity Pillars</title>
        <meta name="description" content="A hand-printed street game that teaches JavaScript with real code on real web pages. Repair ten glitched shop websites, from console.log and the DOM to async/await, classes, closures and a reactive store." />
        <link rel="canonical" href="https://infinitypillars.com/learn-skill/javascript" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700;12..96,800&family=Space+Mono:wght@400;700&family=Caveat:wght@600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet" />
      </Helmet>
      <Skyline on={motionOn} />

      {screen === 'intro' ? (
        <>
          <Link to="/learn-skill" className="bs-back"><ArrowLeft size={14} /> All skill games</Link>
          <Intro progress={progress} onStart={(name) => api.setFixer(name)} />
        </>
      ) : (
        <>
          <Hud
            progress={progress}
            screen={screen}
            totalStars={totalStars}
            maxStars={ALL_LEVELS.length * 3}
            onStreet={toStreet}
            onGuide={() => go(view === 'guide' ? {} : { view: 'guide' })}
            onPlayground={() => (view === 'playground' ? go({}) : toPlayground(null))}
            onBadges={() => setModal('badges')}
            onSettings={() => setModal('settings')}
          />
          <main className="bs-main">
            {screen === 'street' && (
              <div className="bs-street-screen">
                <div className="bs-street-head">
                  <div>
                    <div className="bs-kicker">Byte Street · {fixedCount} of {SHOPS.length} shops open</div>
                    <h1 className="bs-page-title bs-misprint" data-text={progress.fixer ? `Morning, ${progress.fixer}` : 'Byte Street'}>{progress.fixer ? `Morning, ${progress.fixer}` : 'Byte Street'}</h1>
                    <p className="bs-lede">The Glitch is loose on Byte Street. Every shop's website is crawling with bugs. Write real JavaScript on each shop's live page to squash them, and each Grand Reopening flips the next shop's shutter up.</p>
                  </div>
                  <Link to="/learn-skill" className="bs-back bs-back--inline"><ArrowLeft size={14} /> All skill games</Link>
                </div>
                <div className="bs-street-layout">
                  <StreetMap
                    progress={progress}
                    selected={shopId}
                    current={currentShopId(progress)}
                    onSelect={(id) => {
                      setShopId(id);
                      if (window.matchMedia('(max-width: 1100px)').matches) {
                        setTimeout(() => document.querySelector('.bs-shop-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30);
                      }
                    }}
                  />
                  <ShopPanel progress={progress} shopId={shopId} onOpenLevel={openLevel} onClose={() => setShopId(null)} />
                </div>
              </div>
            )}
            {screen === 'level' && level && (
              <Workbench
                key={`${level.id}-${attempt}`}
                level={level}
                shop={shopOfLevel}
                api={api}
                sound={progress.settings.sound}
                motionOn={motionOn}
                onSolved={(r) => { setReward(r); setTimeout(api.clearEvents, 0); }}
                onPlayground={toPlayground}
              />
            )}
            {screen === 'guide' && <FieldGuide progress={progress} onOpenLevel={openLevel} onTry={toPlayground} />}
            {screen === 'playground' && <Playground key={seed || 'blank'} api={api} sound={progress.settings.sound} seed={seed} />}
          </main>
        </>
      )}

      <AnimatePresence>
        {reward && level && (
          <ReopenScene
            key="reopen"
            reward={reward}
            level={level}
            shop={shopOfLevel}
            sound={progress.settings.sound}
            hasNext={!!nextLevel}
            onNext={() => openLevel(nextLevel.id)}
            onStreet={toStreet}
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
