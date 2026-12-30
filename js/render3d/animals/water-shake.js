// Shaking off water, drawn (sim/water-shake.js): one twist about the long axis, running from the head to the tail,
// laid over the finished pose in the vertex shader of every animal with a fit below. A point's share of it depends
// only on where it rests, smoothly, so seams can't open, and is nothing at the paws, so they can't move.
//
// The fly slot carries it in a band of its own, below every other pose:
//   -(SHAKE_SLOT + 16 (twists - 1) + strength + 0.98 progress)   twists 1..12, strength 0..15, progress 0..1
import { ANIMAL_SPEEDS } from '../../config.js';
import { PLANT, SHAKE } from '../../data/water-shake.js';

export const SHAKE_SLOT = 9000;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const shakeSlot = (progress, twists, strength) => {
  const k = Math.round(clamp(strength, 0, 1) * 15);
  return k ? -(SHAKE_SLOT + 16 * (clamp(Math.round(twists), 1, 12) - 1) + k + 0.98 * clamp(progress, 0, 1)) : 0;
};

// Everything in body lengths (sprite.len), in the model's own frame: x forward, y up from the sole.
//   ends   nose and tail tip                 neck   where the trunk ends and the skull begins
//   axis   height it turns about: trunk, skull, tail tip
//   legs   nothing turns below the first height, all of it above the second
//   tail   where the tail begins and is clear of the hind legs, and the heights it is let go between
//   turn   radians: skull, trunk, hips, tail         sway   the tail tip from side to side       hz   twists a second
const FITS = {
  bear: { ends: [0.68, -0.68], neck: [0.20, 0.44], axis: [0.55, 0.71, 0.55], legs: [0.07, 0.46], tail: [-0.72, -0.80, -0.1, 0], turn: [0.52, 0.34, 0.24, 0.24], sway: 0, hz: 4 },
  coyote: { ends: [0.91, -0.85], neck: [0.24, 0.74], axis: [0.70, 0.96, 0.62], legs: [0.07, 0.60], tail: [-0.58, -0.76, -0.1, 0], turn: [0.58, 0.36, 0.28, 0.34], sway: 0.05, hz: 5 },
  otter: { ends: [0.60, -0.92], neck: [0.14, 0.54], axis: [0.34, 0.48, 0.06], legs: [0.04, 0.38], tail: [-0.44, -0.66, -0.1, 0], turn: [0.54, 0.36, 0.30, 0.25], sway: 0.07, hz: 5.5 },
  raccoon: { ends: [0.73, -0.79], neck: [0.10, 0.62], axis: [0.48, 0.63, 0.20], legs: [0.06, 0.42], tail: [-0.42, -0.62, -0.1, 0], turn: [0.55, 0.33, 0.27, 0.30], sway: 0.06, hz: 5.5 },
};
// Which fit a model takes, by the sculpt it is built from.
export const shakeFit = m => m.bearReady ? FITS.bear : m.coyoteSkin ? FITS.coyote : m.otterReady ? FITS.otter : m.raccoonSkin ? FITS.raccoon : null;

const f = x => x.toFixed(4);
export const shakeGLSL = ({ ends, neck, axis, legs, tail, turn, sway }) => `
  void waterShake(inout vec3 p, inout vec3 n) {
    float q = -aAnim.z - ${SHAKE_SLOT}.0;
    if (q < 0.0) return;
    float k = floor(q), s = (q - k) / 0.98, twists = floor(k / 16.0) + 1.0, amp = mod(k, 16.0) / 15.0;
    vec3 u = position / uLength;
    float back = clamp((${f(ends[0])} - u.x) / ${f(ends[0] - ends[1])}, 0.0, 1.0);
    float skull = smoothstep(${f(neck[0])}, ${f(neck[1])}, u.x), tail = 1.0 - smoothstep(${f(tail[1])}, ${f(tail[0])}, u.x);
    // Each part starts and stops a little after the one ahead of it.
    float at = s * 1.3 - 0.3 * back;
    amp *= smoothstep(0.0, 0.22, at) * (1.0 - smoothstep(0.55, 1.0, at));
    float wave = amp * sin(6.2831853 * twists * s - 2.4 * back);
    float hold = mix(smoothstep(${f(legs[0])}, ${f(legs[1])}, u.y), smoothstep(${f(tail[2])}, ${f(tail[3])}, u.y), tail);
    float turn = mix(mix(mix(${f(turn[2])}, ${f(turn[1])}, smoothstep(${f(tail[0])}, ${f(neck[0])}, u.x)), ${f(turn[0])}, skull), ${f(turn[3])}, tail);
    float out_ = clamp((${f(tail[0])} - u.x) / ${f(Math.max(0.05, tail[0] - ends[1]))}, 0.0, 1.0);
    vec3 mid = vec3(0.0, mix(mix(${f(axis[0])}, ${f(axis[1])}, skull), ${f(axis[2])}, out_) * uLength, 0.0);
    float a = wave * hold * turn;
    p = rotX(p, mid, a); n = rotX(n, vec3(0.0), a);
    p.z += wave * ${f(sway)} * out_ * out_ * uLength;
  }
`;

// Actors.update: how far through it is, on the animals' clock. It waits for the legs to come to rest. Cut short, it
// fades in a tenth of a second. The number of twists goes by the game's speed, so they can be followed at any of them.
export function shakePose(c) {
  const { a, st, mo, frameDt } = c, on = a.state === 'shake' && !!a.shake && !a.shake.to; // (`to`: still stepping up out of the water)
  if (!on && !st.shake) return;
  const fit = shakeFit(mo);
  if (!fit || c.swimming || c.afloat) { st.shake = null; return; }
  const pace = ANIMAL_SPEEDS[c.game.speed] || ANIMAL_SPEEDS[1];
  const S = st.shake ||= { fit, s: 0, on: 1, twists: clamp(Math.round(fit.hz * SHAKE / pace), 1, 12) };
  if (on) { S.s = clamp((a.shake.t - PLANT) / SHAKE, 0, 1); S.on = 1; }
  else { S.s += frameDt * pace / SHAKE; S.on -= frameDt * 10; if (S.on <= 0 || S.s >= 1) { st.shake = null; return; } }
  S.amp = S.on * (1 - clamp((st.gait - 0.08) / 0.25, 0, 1) * (on ? 1 : 0));
  c.poseFly = shakeSlot(S.s, S.twists, S.amp);
}

// Drops flung off its back to both sides while it shakes, into the drops' own batch (footfall.js, from updateTrails).
export function shakeSpray(fx, random, a, st, def, dt) {
  const S = st.shake, len = def.sprite.len * st.sc, fit = S?.fit;
  if (!S || S.s <= 0.03 || S.s > 0.85) return;
  const [nose, tip] = fit.ends, rate = 150 * Math.sin(Math.PI * Math.min(1, S.s / 0.85)) * S.amp;
  for (let n = rate * Math.min(dt, 0.05) + random(); n >= 1; n--) {
    // (from the part shaking hardest just now: the head first, the tail last)
    const along = nose + (tip * 0.6 - nose) * clamp(S.s * 1.25 - 0.1 + (random() - 0.5) * 0.45, 0, 1), side = random() < 0.5 ? -1 : 1;
    const high = (along > fit.neck[1] ? fit.axis[1] : fit.axis[0]) * (1.05 + random() * 0.3) * len;
    const cx = Math.cos(st.yaw), cz = -Math.sin(st.yaw), over = side * 0.13 * len;
    const speed = (0.35 + random() * 0.9) * (0.6 + len), vy = (0.3 + random() * 0.9) * (0.6 + len), ahead = (random() - 0.5) * 0.3;
    const life = (vy + Math.sqrt(vy * vy + 16 * high)) / 8; // (down to its feet, at g = 8)
    fx.push({ k: 'drop', x: a.x + cx * along * len - cz * over, z: a.y + cz * along * len + cx * over, y: st.y + high,
      vx: -cz * side * speed + cx * ahead, vz: cx * side * speed + cz * ahead, vy, life, max: life, s: (0.003 + random() * 0.004) * (0.6 + len) });
  }
}
