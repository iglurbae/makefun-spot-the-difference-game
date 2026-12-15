// audio.js — every sound is synthesised with WebAudio. One job: sound.
// No audio files, no network. The context is created on the first user
// gesture (browser policy) and everything degrades silently without it.

let ctx = null;
let master = null;
let muted = false;
let ambienceNodes = null;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.9;
  master.connect(ctx.destination);
  startAmbience();
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.9;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, { type = 'sine', dur = 0.25, gain = 0.16, at = 0, slide = 0 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  env.gain.setValueAtTime(0, t0);
  env.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(env).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise({ dur = 0.18, gain = 0.12, at = 0, freq = 900 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + at;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const env = ctx.createGain();
  env.gain.value = gain;
  src.connect(filter).connect(env).connect(master);
  src.start(t0);
}

// A soft two-note pad under everything, barely there: the room tone of
// the mirrored market. Two detuned sines through a slow breathing gain.
function startAmbience() {
  if (!ctx || ambienceNodes) return;
  const gain = ctx.createGain();
  gain.gain.value = 0.016;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.007;
  lfo.connect(lfoGain).connect(gain.gain);
  const a = ctx.createOscillator();
  a.type = 'sine';
  a.frequency.value = 196;
  const b = ctx.createOscillator();
  b.type = 'sine';
  b.frequency.value = 294.5;
  a.connect(gain);
  b.connect(gain);
  gain.connect(master);
  a.start();
  b.start();
  lfo.start();
  ambienceNodes = { a, b, lfo, gain };
}

// The find chime climbs a pentatonic ladder with the streak, so a hot
// run literally sounds higher than a cold one.
const LADDER = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98];

export const sfx = {
  found(streak = 1) {
    const base = LADDER[Math.min(streak - 1, LADDER.length - 1)];
    tone(base, { type: 'triangle', dur: 0.35, gain: 0.2 });
    tone(base * 1.5, { type: 'sine', dur: 0.3, gain: 0.1, at: 0.05 });
    noise({ dur: 0.12, gain: 0.04, freq: 5200 });
  },
  wrong() {
    tone(140, { type: 'sawtooth', dur: 0.22, gain: 0.1, slide: -70 });
    noise({ dur: 0.16, gain: 0.1, freq: 420 });
  },
  hint() {
    tone(1567.98, { type: 'sine', dur: 0.5, gain: 0.07 });
    tone(2093, { type: 'sine', dur: 0.55, gain: 0.05, at: 0.12 });
    tone(2637, { type: 'sine', dur: 0.6, gain: 0.035, at: 0.24 });
  },
  tick() {
    tone(1100, { type: 'square', dur: 0.05, gain: 0.045 });
  },
  click() {
    tone(740, { type: 'triangle', dur: 0.08, gain: 0.07 });
  },
  win() {
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) =>
      tone(f, { type: 'triangle', dur: 0.5, gain: 0.16, at: i * 0.11 }),
    );
    noise({ dur: 0.5, gain: 0.03, freq: 6400, at: 0.3 });
  },
  lose() {
    [392, 349.23, 311.13, 261.63].forEach((f, i) =>
      tone(f, { type: 'triangle', dur: 0.45, gain: 0.13, at: i * 0.16 }),
    );
  },
};
