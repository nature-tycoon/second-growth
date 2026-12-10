// Howlers roar at dawn (model-pass-2 s9), drawing only: sitting on a branch the head goes back and
// the mouth opens wide (the close-up's open mouth in the tongue slot, canopy-mammals.js monkeyHead
// roar), in bouts through the half hour round sunrise by the drawn sun (game.todU, 0 = sunrise:
// scene.js TOD), and whenever the howler recording plays (audio/music.js howler calls cueRoar), so
// the troop on screen roars with the sound. Animals with trait dawnRoar (animal-kinds.js).
// On a branch the instance's head slot already says "gripping" (-1, animal-pools.js add); the roar
// rides below it as -(1 + r), which the canopy walkers' shader reads (animal-material.js roar).
import { trait } from '../data/animal-kinds.js';

export const ROAR_TILT = 0.75; // how far the head goes back at the height of a roar, radians
const WINDOW = [0.97, 0.09]; // the drawn day's roaring hours: from a little before sunrise to just after
let cueUntil = 0;

// The howler recording started, lasting about `seconds`.
export function cueRoar(seconds) {
  cueUntil = Math.max(cueUntil, performance.now() / 1000 + Math.max(2, Math.min(20, seconds || 6)));
}

// How much of a dawn the drawn sun is in: 0 outside, 1 through the middle, soft at both ends.
export function dawnRoarShare(u) {
  if (u == null) return 0;
  const t = (u - WINDOW[0] + 1) % 1, span = (WINDOW[1] - WINDOW[0] + 1) % 1;
  if (t > span) return 0;
  return Math.min(1, t / 0.02, (span - t) / 0.02);
}

// Each frame for a climber, before its instance is added (actors.js): sets c.roar (0..1).
export function roarPose(c, game, time) {
  const { a, def, st, k } = c;
  if (!trait(def, 'dawnRoar')) return;
  // (on a branch, sitting still, its hands on the wood: never mid-stride, mid-leap or eating)
  const still = !!st.branch && !!c.grips && !c.moving && (st.gait ?? 0) < 0.15 && !st.howlerJump && !(st.canopyLeap?.t > 0 && st.canopyLeap.t < 1) && !(c.eatPose > 0.05);
  const dawn = dawnRoarShare(game.todU), cue = performance.now() / 1000 < cueUntil;
  // (bouts of a roar some seconds long and a breath between, the troop nearly together)
  const bout = Math.sin(time * 0.5 + (a.id % 5) * 0.25) > -0.35 ? 1 : 0;
  const want = still ? Math.max(cue ? 1 : 0, dawn * bout) : 0;
  st.roar = (st.roar || 0) + (want - (st.roar || 0)) * k * (want > (st.roar || 0) ? 0.6 : 0.4);
  if (st.roar < 0.01) st.roar = 0;
  c.roar = st.roar;
}
