// Small synthesised effects, so there are no audio files to license or load.
let ctx: AudioContext | null = null, muted = false;
try { muted = localStorage.getItem('fv:muted') === '1'; } catch { /* storage blocked */ }
export const isMuted = () => muted;
export function setMuted(m: boolean) { muted = m; try { localStorage.setItem('fv:muted', m ? '1' : '0'); } catch { /* storage blocked */ } }

function note(freq: number, at: number, len: number, type: OscillatorType = 'triangle', gain = 0.12, slide = 1) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * slide, t + len);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len);
}
const SOUNDS = {
  plant: () => note(210, 0, 0.09, 'sine', 0.2, 0.6),
  pop: () => note(420 + Math.random() * 160, 0, 0.1, 'triangle', 0.16, 1.7),
  tap: () => note(520, 0, 0.05, 'triangle', 0.08, 0.9),
  coins: () => [0, 1, 2, 3].forEach(i => note([784, 988, 1175, 1568][i], i * 0.06, 0.16, 'triangle', 0.1)),
  build: () => [0, 1, 2].forEach(i => note(170, i * 0.13, 0.07, 'square', 0.06, 0.6)),
  level: () => [523, 659, 784, 1047, 1319].forEach((f, i) => note(f, i * 0.09, 0.32, 'triangle', 0.12)),
};
export function play(name: keyof typeof SOUNDS) {
  if (muted) return;
  try { ctx ??= new AudioContext(); if (ctx.state === 'suspended') void ctx.resume(); SOUNDS[name](); } catch { /* no audio here */ }
}
