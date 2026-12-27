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
