import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { DEPTHS, ALL_ROOMS, ROOM_BY_ID } from './data/depths.js';
import { useProgress, roomOpen, depthOpen, depthCleared, totalStars } from './state/progress.js';
import { setSoundEnabled, sfx } from './audio.js';
import { DepthRail, DepthMap } from './components/Map.jsx';
import Room from './components/Room.jsx';
import { Hud, Intro, Codex, BadgesModal, SettingsModal, Victory, Toasts } from './components/Panels.jsx';
import './dungeon.css';

function currentDepthId(p) {
  const open = DEPTHS.filter((d) => depthOpen(p, d));
  return (open.find((d) => !depthCleared(p, d)) || open[open.length - 1]).id;
}

export default function DungeonPage() {
  const api = useProgress();
  const { progress } = api;
  const [params, setParams] = useSearchParams();
  const [depthId, setDepthId] = useState(() => currentDepthId(progress));
  const [modal, setModal] = useState(null);
  const [reward, setReward] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const motionOn = progress.settings.motion;

  const view = params.get('view');
  const roomId = params.get('room');
  const room = roomId && ROOM_BY_ID[roomId] && roomOpen(progress, ROOM_BY_ID[roomId]) ? ROOM_BY_ID[roomId] : null;
  const screen = !progress.seenIntro ? 'intro' : view === 'codex' ? 'codex' : room ? 'room' : 'map';
  const depth = room ? DEPTHS[room.depthN - 1] : DEPTHS.find((d) => d.id === depthId) || DEPTHS[0];

  useEffect(() => {
    document.body.classList.add('suppress-custom-cursor', 'dg-body');
    return () => document.body.classList.remove('suppress-custom-cursor', 'dg-body');
  }, []);
  useEffect(() => { setSoundEnabled(progress.settings.sound); }, [progress.settings.sound]);
  useEffect(() => { window.scrollTo(0, 0); }, [screen, roomId]);

  const go = useCallback((next) => {
    const p = new URLSearchParams();
    if (next.room) p.set('room', next.room);
    if (next.view) p.set('view', next.view);
    setParams(p);
  }, [setParams]);

  const openRoom = (id) => { setReward(null); if (progress.settings.sound) sfx.door(); go({ room: id }); };
  const toMap = () => { setReward(null); if (room) setDepthId(room.depth); go({}); };

  const nextRoom = useMemo(() => {
    if (!room) return null;
    const n = ALL_ROOMS[ALL_ROOMS.findIndex((r) => r.id === room.id) + 1];
    return n && roomOpen(progress, n) ? n : null;
  }, [room, progress]);

  return (
    <div className={`dg-root${motionOn ? '' : ' no-motion'}`}>
      <Helmet>
        <title>Depths of Log N: learn data structures and algorithms in a dungeon | Infinity Pillars</title>
        <meta name="description" content="A free dungeon crawler that teaches data structures and algorithms. Beat 56 monsters with arrays, stacks, hash maps, sorting, binary search, trees, heaps, graphs, Dijkstra and dynamic programming." />
        <link rel="canonical" href="https://infinitypillars.com/learn-skill/dsa" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Grenze+Gotisch:wght@500;700;900&family=Spectral:ital,wght@0,400;0,600;1,400&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet" />
      </Helmet>
      <div className="dg-embers" aria-hidden="true">{Array.from({ length: 18 }, (_, i) => <i key={i} style={{ '--x': `${(i * 53) % 100}%`, '--d': `${6 + (i % 5) * 1.7}s`, '--delay': `${(i * 0.7) % 6}s` }} />)}</div>

      {screen === 'intro' ? (
        <>
          <Link to="/learn-skill" className="dg-back"><ArrowLeft size={14} /> All skill games</Link>
          <Intro progress={progress} onStart={(name) => api.setName(name)} />
        </>
      ) : (
        <>
          <Hud
            progress={progress}
            screen={screen}
            stars={totalStars(progress)}
            onMap={toMap}
            onCodex={() => go(view === 'codex' ? {} : { view: 'codex' })}
            onBadges={() => setModal('badges')}
            onSettings={() => setModal('settings')}
          />
          <main className="dg-main">
            {screen === 'map' && (
              <div className="dg-map-screen">
                <div className="dg-map-head">
                  <div>
                    <div className="dg-kicker">{DEPTHS.filter((d) => depthCleared(progress, d)).length} of {DEPTHS.length} relics claimed</div>
                    <h1 className="dg-page-title">{progress.name ? `${progress.name}'s descent` : 'The descent'}</h1>
                  </div>
                  <Link to="/learn-skill" className="dg-back dg-back--inline"><ArrowLeft size={14} /> All skill games</Link>
                </div>
                <div className="dg-map-layout">
                  <DepthRail progress={progress} selected={depth.id} onSelect={setDepthId} />
                  <DepthMap progress={progress} depth={depth} onOpenRoom={openRoom} />
                </div>
              </div>
            )}
            {screen === 'room' && room && (
              <Room
                key={`${room.id}-${attempt}`}
                room={room}
                depth={depth}
                api={api}
                sound={progress.settings.sound}
                motionOn={motionOn}
                onExit={toMap}
                onCleared={(r) => { setReward(r); api.clearEvents(); }}
              />
            )}
            {screen === 'codex' && <Codex progress={progress} onOpenRoom={openRoom} />}
          </main>
        </>
      )}

      <AnimatePresence>
        {reward && room && (
          <Victory
            key="victory"
            reward={reward}
            room={room}
            depth={depth}
            sound={progress.settings.sound}
            hasNext={!!nextRoom}
            onNext={() => openRoom(nextRoom.id)}
            onMap={toMap}
            onReplay={() => { setReward(null); setAttempt((n) => n + 1); }}
          />
        )}
        {modal === 'badges' && <BadgesModal key="badges" progress={progress} onClose={() => setModal(null)} />}
        {modal === 'settings' && <SettingsModal key="settings" progress={progress} api={api} onClose={() => setModal(null)} />}
      </AnimatePresence>
      <Toasts events={reward ? [] : api.events} onDismiss={api.dismissEvent} sound={progress.settings.sound} />
    </div>
  );
}
