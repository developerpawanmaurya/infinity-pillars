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
  tap: () => noise({ dur: 0.03, vol: 0.04, hp: 2600 }),
  hit: (i = 0) => { noise({ dur: 0.09, vol: 0.12, hp: 1200 }); tone({ freq: 320 + (i % 6) * 40, type: 'square', dur: 0.08, vol: 0.03, slide: -120 }); },
  hurt: () => { tone({ freq: 180, type: 'sawtooth', dur: 0.25, vol: 0.05, slide: -90 }); noise({ dur: 0.2, vol: 0.08, hp: 500 }); },
  stage: () => { [440, 554, 659].forEach((f, k) => tone({ freq: f, type: 'triangle', dur: 0.14, vol: 0.05, at: k * 0.07 })); },
  slay: () => { noise({ dur: 0.5, vol: 0.12, hp: 700 }); [262, 330, 392, 523, 659, 784].forEach((f, k) => tone({ freq: f, type: 'triangle', dur: 0.3, vol: 0.05, at: 0.15 + k * 0.08 })); },
  ko: () => { [330, 262, 196, 131].forEach((f, k) => tone({ freq: f, type: 'sawtooth', dur: 0.3, vol: 0.04, at: k * 0.16 })); },
  star: (i = 0) => tone({ freq: 660 * (1 + i * 0.25), type: 'triangle', dur: 0.18, vol: 0.06 }),
  badge: () => { [523, 659, 784, 1046].forEach((f, k) => tone({ freq: f, type: 'triangle', dur: 0.22, vol: 0.05, at: k * 0.08 })); },
  hint: () => { tone({ freq: 880, type: 'sine', dur: 0.25, vol: 0.04 }); tone({ freq: 1320, type: 'sine', dur: 0.3, vol: 0.03, at: 0.1 }); },
  door: () => { noise({ dur: 0.4, vol: 0.06, hp: 300 }); tone({ freq: 90, type: 'triangle', dur: 0.4, vol: 0.06 }); },
};
