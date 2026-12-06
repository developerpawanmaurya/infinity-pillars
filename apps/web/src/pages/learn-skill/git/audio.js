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
  key: () => noise({ dur: 0.015, vol: 0.025, hp: 3600 }),
  enter: () => tone({ freq: 660, type: 'square', dur: 0.05, vol: 0.025 }),
  commit: () => { tone({ freq: 440, type: 'sine', dur: 0.12, vol: 0.06 }); tone({ freq: 880, type: 'sine', dur: 0.18, vol: 0.05, at: 0.06 }); },
  branch: () => { tone({ freq: 520, type: 'triangle', dur: 0.12, vol: 0.05 }); tone({ freq: 780, type: 'triangle', dur: 0.16, vol: 0.05, at: 0.08 }); },
  merge: () => { [392, 494, 587].forEach((f, i) => tone({ freq: f, type: 'sine', dur: 0.25, vol: 0.045, at: i * 0.05 })); },
  warp: () => { tone({ freq: 900, type: 'sawtooth', dur: 0.4, vol: 0.03, slide: -700 }); noise({ dur: 0.3, vol: 0.05, hp: 2500 }); },
  error: () => tone({ freq: 140, type: 'sawtooth', dur: 0.22, vol: 0.04 }),
  conflict: () => { tone({ freq: 220, type: 'square', dur: 0.12, vol: 0.04 }); tone({ freq: 207, type: 'square', dur: 0.2, vol: 0.04, at: 0.13 }); },
  objective: () => { tone({ freq: 988, type: 'triangle', dur: 0.12, vol: 0.05 }); tone({ freq: 1318, type: 'triangle', dur: 0.2, vol: 0.05, at: 0.08 }); },
  restored: () => { [262, 330, 392, 523, 659, 784].forEach((f, i) => tone({ freq: f, type: 'sine', dur: 0.4, vol: 0.05, at: i * 0.08 })); noise({ dur: 0.8, vol: 0.04, hp: 5000, at: 0.3 }); },
  star: (i = 0) => tone({ freq: 660 * (1 + i * 0.25), type: 'triangle', dur: 0.18, vol: 0.06 }),
  badge: () => { [523, 659, 784, 1046].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.22, vol: 0.05, at: i * 0.08 })); },
  page: () => noise({ dur: 0.1, vol: 0.05, hp: 1500 }),
};
