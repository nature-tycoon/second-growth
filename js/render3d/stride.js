// A walker's legs keep pace with the ground it actually covers, one rule for every ground animal.
// The simulation's step clock (a.phase) ticks at the walking rate whether or not the animal gets
// anywhere, so an elk edging round a trunk or held up by its herd would otherwise stride on the
// spot. Plain arithmetic with no three.js, so tools/gait-pace-probe.mjs can run it headless.
import { travelSpeed } from '../sim/climb-pace.js';
import { ANIMAL_SPEEDS } from '../config.js';

// How far it moved (tiles) for the step clock's advance (dPhase), as a fraction of its
// unhindered walking pace: about 1 walking freely, near 0 stalled. The clock runs at
// 6 * run * beat a day and the walk at travelSpeed * run tiles a day, so a.run cancels out.
// null when the clock didn't move (paused) or jumped (a returning animal).
export function groundPace(def, moved, dPhase) {
  if (!(dPhase > 1e-6) || dPhase > 3) return null;
  return moved * 6 * (def.sprite.beat ?? 1) / (dPhase * Math.max(0.05, travelSpeed(def)));
}

// Eases st.pace toward the measured pace and returns how fast the legs cycle (0.15..1.2 of the
// clock) and how wide they stride (0..1). Below about a third of its pace the animal is drawn
// standing, with a slow shuffle of the feet, rather than walking in place.
const STRIDE = { rate: 1, width: 1 }; // (reused: called for every walker each frame)
export function strideFollowsGround(st, def, moved, dPhase, k) {
  const r = groundPace(def, moved, dPhase);
  if (r != null) st.pace = (st.pace ?? 1) + (Math.min(1.2, r) - (st.pace ?? 1)) * Math.min(1, k * 1.5);
  const p = st.pace ?? 1;
  STRIDE.rate = Math.max(0.15, Math.min(1.2, p)); STRIDE.width = Math.min(1, Math.max(0, (p - 0.1) / 0.5));
  return STRIDE;
}

// The baked runs (elk, black-tailed deer: animals/elk.js). A running animal keeps a nearly steady beat and
// changes the length of its stride, so a rig with a canter as well as a gallop picks between them by the ground
// it covers in real seconds. The gallop alone ran in slow motion wherever the ground passed slowly: at watch
// pace a fleeing elk took 1.3 strides a second, tiring 0.9 (0025). Gait 1 is the walk, RUN_GAIT the run (the
// canter where there is one), and up to FULL_GAIT it opens out to the gallop.
export const RUN_GAIT = 1.35, FULL_GAIT = 1.7;
const share = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));

// The gait a run eases toward: far enough to the gallop to keep rig.beat strides a second.
export function runGait(rig, def, st, run, speed, sc) {
  if (!rig.canter) return RUN_GAIT;
  const metres = travelSpeed(def) * run * (st.pace ?? 1) * (ANIMAL_SPEEDS[speed] || ANIMAL_SPEEDS[1]) / (sc * rig.unit);
  return RUN_GAIT + (FULL_GAIT - RUN_GAIT) * share(metres / rig.beat, rig.canter.stride, rig.runStride);
}

// Metres of ground in one drawn cycle at this gait, matching the blend in the shader (elkMove).
export function rigStride(rig, gait) {
  const walk = .96, run = rig.canter?.stride ?? rig.runStride;
  return walk + (run - walk) * share(gait, 1, RUN_GAIT) + (rig.runStride - run) * share(gait, RUN_GAIT, FULL_GAIT);
}

// Turning with the feet (0025). A leg's step is one number, d: from planted in front to lifted behind it runs at
// one a cycle, whichever part of the shader moves it. Walking, d carries the foot back along the body. Turning, it
// carries the foot round the body's upright axis instead, by TURN_STEP radians a cycle, so a planted foot stays
// where it is while the body comes round over it. st.turnQ (-1..1, the instance's aEar.w) is how much of the step
// is turning, signed as the drawn yaw; what's left of it, sqrt(1 - q²), still walks. turnGLSL is the shader's half.
const TURN_STEP = 0.9, TURN_RUN = 2.2; // (more than 0.9 and a deer's left and right hooves cross; a running animal swings wide)
export const TURN_GAIT = 0.5; // how high it steps when it only turns: small, quick steps
export const turnStep = gait => TURN_STEP + (TURN_RUN - TURN_STEP) * share(gait, 1, RUN_GAIT);
const stepsOut = gait => Math.min(1, gait / TURN_GAIT); // (setting off and stopping, the feet reach less far round)

// How fast it turns on the spot, radians a second: a deer (0.42 long as drawn) a quarter turn in about a second,
// a vole in half that, an elephant slower. size: drawn length, scene units.
export const turnPace = size => Math.max(1, Math.min(4, 1.75 * Math.sqrt(0.42 / Math.max(0.02, size))));

// Adds a turn of `yaw` radians to a frame's leg cycles (`walked`, the ground's share). Returns the cycles to
// advance by, and sets st.turnQ. With no turn it returns `walked` itself.
export function turnSteps(st, yaw, walked, gait, size, frameDt, k) {
  const most = frameDt * 3 * turnPace(size) / TURN_STEP; // (a startled whirl outruns its feet rather than blurring them)
  const turned = Math.min(most, Math.abs(yaw) / (turnStep(gait) * Math.max(0.3, stepsOut(gait))));
  const cycles = turned > 1e-6 ? Math.hypot(walked, turned) : walked, want = cycles > 1e-9 ? 0.999 * Math.sign(yaw) * turned / cycles : 0; // (never quite 1: turnGLSL)
  // (its legs coming to rest after a turn: the last step stays a turn, or the feet would swing out ahead of it)
  if (cycles > 1e-6 || gait < 0.02) st.turnQ = (st.turnQ || 0) + (want - (st.turnQ || 0)) * (walked > 1e-6 ? Math.min(1, k * 4) : 1);
  if (Math.abs(st.turnQ) < 1e-3) st.turnQ = 0;
  st.stepped = cycles; st.stepGait = gait; // (for tools/turn-step-check.mjs)
  return cycles;
}
// How much of a frame's turn (radians) the planted feet stepped round rather than being dragged through.
export const turnShare = (st, yaw) => st.turnQ * yaw > 0 ? Math.min(1, Math.abs(st.turnQ) * turnStep(st.stepGait) * stepsOut(st.stepGait) * st.stepped / Math.abs(yaw)) : 0;

export const turnGLSL = `
  // (stride.js, "Turning with the feet". A missing aEar reads as 0, or 1 where nothing sets a default.
  // aEar.w also carries the head's lead, in fours: animals/turn-bend.js packTurn)
  float turnQ() { float q = aEar.w - 4.0 * floor(aEar.w * 0.25 + 0.5); return abs(q) < 0.9999 ? q : 0.0; }
  float walkShare() { float q = turnQ(); return q == 0.0 ? 1.0 : sqrt(1.0 - q * q); }
  // How far round a step d carries a foot.
  float stepTurn(float d) {
    float g = abs(aAnim.y);
    return turnQ() * d * mix(${TURN_STEP}, ${TURN_RUN}, clamp((g - 1.0) / ${(RUN_GAIT - 1).toFixed(2)}, 0.0, 1.0)) * min(1.0, g / ${TURN_GAIT});
  }
  void stepRound(inout vec3 p, inout vec3 n, float d) {
    if (turnQ() == 0.0) return;
    float a = stepTurn(d); p = rotY(p, vec3(0.0), a); n = rotY(n, vec3(0.0), a);
  }`;
