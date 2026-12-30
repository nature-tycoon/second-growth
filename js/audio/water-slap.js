// The crack of a beaver's tail on the water (sim/tail-slap.js), made here from noise: a sharp clap, a low thump under it
// and a short wash of spray. Called every frame by the interface, like the rut's sounds (rut-events.js).
import { slaps } from '../sim/tail-slap.js';

const RANGE = 45, GAP = 0.6; // tiles it carries; seconds between two
let last = -Infinity, noise = null;

export function waterSlaps(renderer, music) {
  if (!slaps.length) return;
  const { x, y } = slaps[slaps.length - 1], ctx = music.ctx;
  slaps.length = 0;
  if (!ctx || !music.callGain || !music.natureOn || music.muted || ctx.state !== 'running' || ctx.currentTime < last + GAP) return;
  const dx = x - renderer.target.x, dy = y - renderer.target.z, far = Math.hypot(dx, dy) / RANGE;
  if (far >= 1) return;
  const right = renderer.right(), half = Math.max(8, renderer.vw / 2 / renderer.ppu), t = last = ctx.currentTime + 0.01;
  const out = music.voice(Math.max(-0.85, Math.min(0.85, (dx * right.x + dy * right.z) / half)), far, 7000), level = 0.3 * (1 - far) ** 2;
  if (noise?.sampleRate !== ctx.sampleRate) {
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.7 | 0, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const burst = (kind, hz, gain, wait, fade) => {
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noise; f.type = kind; f.frequency.value = hz;
    g.gain.setValueAtTime(0.0001, t + wait); g.gain.exponentialRampToValueAtTime(gain * level, t + wait + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + wait + fade);
    src.connect(f).connect(g).connect(out); music.trackSource(src, [f, g], out); src.start(t + wait); src.stop(t + wait + fade + 0.02);
  };
  burst('lowpass', 420, 1.6, 0, 0.16); burst('bandpass', 1500, 1.2, 0, 0.07); burst('highpass', 2600, 0.22, 0.03, 0.5);
}
