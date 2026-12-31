// The shape of a mobbing bird's dive past a hawk or owl, in tiles: the simulation flies it (sim/mobbing.js) and the
// drawn height is worked out from it (render3d/mobbing-flight.js), which may not import the simulation. Decision 0089.
export const DIVE_IN = 2.2, DIVE_OUT = 1.7; // before and after the nearest point of the pass

// How far down its dive a bird is, 0 at cruising height to 1 at the nearest point, s tiles along its line from that point.
export function diveDepth(s) {
  const k = Math.max(0, Math.min(1, s < 0 ? 1 + s / DIVE_IN : 1 - s / DIVE_OUT));
  return k * k * (3 - 2 * k);
}
