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
  clack: () => { noise({ dur: 0.03, vol: 0.09, hp: 2600 }); tone({ freq: 2400, type: 'square', dur: 0.025, vol: 0.012 }); },
  pop: () => { noise({ dur: 0.02, vol: 0.05, hp: 3800 }); tone({ freq: 520, type: 'triangle', dur: 0.05, vol: 0.03, slide: -200 }); },
  press: () => { tone({ freq: 140, type: 'triangle', dur: 0.18, vol: 0.09, slide: -60, at: 0.2 }); noise({ dur: 0.12, vol: 0.12, hp: 600, at: 0.2 }); noise({ dur: 0.2, vol: 0.03, hp: 3000 }); },
  key: () => noise({ dur: 0.015, vol: 0.025, hp: 4200 }),
  blip: (i = 0) => tone({ freq: 880 + i * 110, type: 'square', dur: 0.05, vol: 0.025 }),
  lock: () => { tone({ freq: 1320, type: 'square', dur: 0.06, vol: 0.03 }); tone({ freq: 1760, type: 'square', dur: 0.08, vol: 0.03, at: 0.07 }); },
  transmit: () => { [600, 900, 1200].forEach((f, i) => tone({ freq: f, type: 'sine', dur: 0.07, vol: 0.04, at: i * 0.05 })); },
  denied: () => { tone({ freq: 220, type: 'square', dur: 0.14, vol: 0.04 }); tone({ freq: 165, type: 'square', dur: 0.2, vol: 0.04, at: 0.15 }); noise({ dur: 0.25, vol: 0.05, hp: 1200 }); },
  decrypt: () => { [523, 659, 784, 1046, 1318].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.3, vol: 0.045, at: i * 0.07 })); noise({ dur: 0.4, vol: 0.03, hp: 5000, at: 0.1 }); },
  star: (i = 0) => tone({ freq: 740 * (1 + i * 0.25), type: 'triangle', dur: 0.16, vol: 0.05 }),
  badge: () => { [659, 880, 988, 1318].forEach((f, i) => tone({ freq: f, type: 'square', dur: 0.12, vol: 0.03, at: i * 0.07 })); },
  meltdown: () => { tone({ freq: 90, type: 'sawtooth', dur: 0.8, vol: 0.06, slide: -40 }); noise({ dur: 0.8, vol: 0.08, hp: 400 }); },
  static: () => noise({ dur: 0.18, vol: 0.04, hp: 2500 }),
};
