import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { DISTRICTS, ALL_CASES, CASE_BY_ID } from './data/cases.js';
import { useProgress, caseUnlocked, districtUnlocked, districtCleared } from './state/progress.js';
import { engine } from './engine/client.js';
import { setSoundEnabled } from './audio.js';
import { Rain } from './components/Bits.jsx';
import { CityMap, DistrictPanel } from './components/CityMap.jsx';
import CaseDesk from './components/CaseDesk.jsx';
import SolvedScene from './components/SolvedScene.jsx';
import { Hud, Intro, RecordsRoom, BadgesModal, SettingsModal, Toasts } from './components/Panels.jsx';
import './noir.css';

function currentDistrictId(progress) {
  const open = DISTRICTS.filter((d) => districtUnlocked(progress, d));
  const notCleared = open.find((d) => !districtCleared(progress, d));
  return (notCleared || open[open.length - 1]).id;
}

export default function DataNoirPage() {
  const api = useProgress();
  const { progress } = api;
  const [params, setParams] = useSearchParams();
  const [schema, setSchema] = useState(null);
  const [engineError, setEngineError] = useState('');
  const [district, setDistrict] = useState(() => currentDistrictId(progress));
  const [modal, setModal] = useState(null); // 'badges' | 'settings'
  const [reward, setReward] = useState(null);

  const view = params.get('view');
  const caseId = params.get('case');
  const caseDef = caseId && CASE_BY_ID[caseId] && caseUnlocked(progress, CASE_BY_ID[caseId]) ? CASE_BY_ID[caseId] : null;
  const screen = !progress.seenIntro ? 'intro' : view === 'records' ? 'records' : caseDef ? 'case' : 'map';

  // Our own cursor and the native one: the site's custom cursor would hide the text caret in the editor.
  useEffect(() => {
    document.body.classList.add('suppress-custom-cursor', 'dn-body');
    return () => document.body.classList.remove('suppress-custom-cursor', 'dn-body');
  }, []);

  useEffect(() => { setSoundEnabled(progress.settings.sound); }, [progress.settings.sound]);

  useEffect(() => {
    let alive = true;
    engine.init()
      .then((r) => { if (r?.error) throw new Error(r.error); return engine.schema(); })
      .then((s) => { if (!alive) return; if (s?.error) throw new Error(s.error); setSchema(s); })
      .catch((e) => alive && setEngineError(String(e.message || e)));
    return () => { alive = false; };
  }, []);

  useEffect(() => { window.scrollTo(0, 0); }, [screen, caseId]);

  const go = useCallback((next) => {
    const p = new URLSearchParams();
    if (next.case) p.set('case', next.case);
    if (next.view) p.set('view', next.view);
    setParams(p);
  }, [setParams]);

  const openCase = (id) => { setReward(null); go({ case: id }); };
  const toMap = () => { setReward(null); if (caseDef) setDistrict(caseDef.district); go({}); };

  const nextCase = useMemo(() => {
    if (!caseDef) return null;
    const i = ALL_CASES.findIndex((c) => c.id === caseDef.id);
    const n = ALL_CASES[i + 1];
    return n && caseUnlocked(progress, n) ? n : null;
  }, [caseDef, progress]);

  const totalStars = Object.values(progress.cases).reduce((s, c) => s + (c.stars || 0), 0);
  const districtOfCase = caseDef ? DISTRICTS[caseDef.districtN - 1] : null;

  return (
    <div className={`dn-root${progress.settings.atmosphere ? ' has-atmosphere' : ''}`}>
      <Helmet>
        <title>Data Noir Agency: learn MySQL by solving crimes | Infinity Pillars</title>
        <meta name="description" content="A film-noir detective game that teaches MySQL from SELECT to window functions. Crack 50 cases in 1947 Port Ashgrove by querying the city's records, right in your browser." />
        <link rel="canonical" href="https://infinitypillars.com/learn-skill/sql" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=JetBrains+Mono:wght@400;600&family=Special+Elite&display=swap" rel="stylesheet" />
      </Helmet>
      <Rain on={progress.settings.atmosphere} />
      <div className="dn-grain" aria-hidden="true" />
      <div className="dn-vignette" aria-hidden="true" />

      {screen === 'intro' ? (
        <>
          <Link to="/learn-skill" className="dn-back"><ArrowLeft size={14} /> All skill games</Link>
          <Intro progress={progress} onStart={(name) => api.setDetective(name)} />
        </>
      ) : (
        <>
          <Hud
            progress={progress}
            screen={screen}
            totalStars={totalStars}
            maxStars={ALL_CASES.length * 3}
            onMap={toMap}
            onBadges={() => setModal('badges')}
            onSettings={() => setModal('settings')}
            onRecords={() => go(view === 'records' ? {} : { view: 'records' })}
          />
          {engineError && <div className="dn-feedback dn-feedback--error dn-engine-error">The records engine failed to load: {engineError}. Try reloading the page.</div>}
          <main className="dn-main">
            {screen === 'map' && (
              <div className="dn-map-screen">
                <div className="dn-map-head">
                  <div>
                    <div className="dn-kicker">Port Ashgrove · night of 14 November 1947</div>
                    <h1 className="dn-map-title">{progress.detective ? `Detective ${progress.detective}` : 'The city'}</h1>
                    <p className="dn-dim">Pick a lit district. Each one teaches a part of MySQL, and every case brings you closer to The Ledger.</p>
                  </div>
                  <Link to="/learn-skill" className="dn-back dn-back--inline"><ArrowLeft size={14} /> All skill games</Link>
                </div>
                <div className="dn-map-layout">
                  <CityMap progress={progress} selected={district} onSelect={setDistrict} />
                  <DistrictPanel progress={progress} districtId={district} onClose={() => setDistrict(null)} onOpenCase={openCase} />
                </div>
              </div>
            )}
            {screen === 'case' && caseDef && (
              <CaseDesk
                key={caseDef.id}
                caseDef={caseDef}
                district={districtOfCase}
                api={api}
                schema={schema}
                sound={progress.settings.sound}
                onSolved={(r) => { setReward(r); setTimeout(api.clearEvents, 0); }}
              />
            )}
            {screen === 'records' && <RecordsRoom schema={schema} api={api} sound={progress.settings.sound} />}
          </main>
        </>
      )}

      <AnimatePresence>
        {reward && caseDef && (
          <SolvedScene
            key="solved"
            reward={reward}
            caseDef={caseDef}
            district={districtOfCase}
            hasNext={!!nextCase}
            onNext={() => openCase(nextCase.id)}
            onMap={toMap}
            onReplay={() => { setReward(null); api.resetSession(caseDef.id); api.startCase(caseDef.id); }}
          />
        )}
        {modal === 'badges' && <BadgesModal key="badges" progress={progress} onClose={() => setModal(null)} />}
        {modal === 'settings' && <SettingsModal key="settings" progress={progress} api={api} onClose={() => setModal(null)} />}
      </AnimatePresence>
      <Toasts events={reward ? [] : api.events} onDismiss={api.dismissEvent} sound={progress.settings.sound} />
    </div>
  );
}
