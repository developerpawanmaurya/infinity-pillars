// Tiny synthesized sound effects (no audio files). Muted unless the player turns sound on.
let ctx = null;
let enabled = false;

export function setSoundEnabled(on) {
  enabled = on;
}

function ac() {
  if (!enabled) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone({ freq = 440, type = 'sine', dur = 0.15, vol = 0.08, at = 0, slide = 0 }) {
  const c = ac();
  if (!c) return;
  const t = c.currentTime + at;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise({ dur = 0.05, vol = 0.12, at = 0, hp = 1800 }) {
  const c = ac();
  if (!c) return;
  const t = c.currentTime + at;
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i += 1) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = hp;
  const g = c.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(c.destination);
  src.start(t);
}

export const sfx = {
  key: () => noise({ dur: 0.018, vol: 0.025, hp: 3600 }),
  enter: () => { noise({ dur: 0.03, vol: 0.04, hp: 2400 }); tone({ freq: 1400, type: 'square', dur: 0.03, vol: 0.012 }); },
  error: () => { tone({ freq: 180, type: 'square', dur: 0.12, vol: 0.03 }); tone({ freq: 140, type: 'square', dur: 0.14, vol: 0.03, at: 0.1 }); },
  tick: (i = 0) => { tone({ freq: 880 + i * 110, type: 'triangle', dur: 0.12, vol: 0.05 }); tone({ freq: 1320 + i * 110, type: 'sine', dur: 0.16, vol: 0.03, at: 0.06 }); },
  restore: () => { [220, 330, 440, 660, 880].forEach((f, i) => tone({ freq: f, type: 'sawtooth', dur: 0.5, vol: 0.025, at: i * 0.11, slide: f * 0.02 })); noise({ dur: 0.9, vol: 0.04, hp: 600, at: 0.1 }); },
  star: (i = 0) => tone({ freq: 660 * (1 + i * 0.25), type: 'triangle', dur: 0.18, vol: 0.06 }),
  badge: () => { [523, 659, 784, 1046].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.22, vol: 0.05, at: i * 0.08 })); },
  boot: () => { tone({ freq: 60, type: 'sawtooth', dur: 0.8, vol: 0.04, slide: 120 }); tone({ freq: 1200, type: 'sine', dur: 0.08, vol: 0.03, at: 0.7 }); },
  open: () => { noise({ dur: 0.25, vol: 0.05, hp: 900 }); tone({ freq: 300, type: 'sine', dur: 0.25, vol: 0.03, slide: 300 }); },
};
