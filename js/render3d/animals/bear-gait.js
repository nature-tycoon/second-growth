import { rollingWalk } from './rolling-walk.js';
// The sculpted black bear's walk (rolling-walk.js holds the movement): a flat-footed amble, each fore paw landing soon after the hind paw on
// its own side, shoulders and hips rolling over the planted feet, the head low and swinging. It works from
// the rest position alone, in the studio's 300-long profile (x forward, y down from 0 to a sole at 289),
// so coincident seam vertices always move together.

// How much of the sculpt's modelled width is drawn. The four-view reference was far too stout: 70% as wide
// as it stood tall, where a summer bear is about half. The face narrows less, to keep its look.
const BODY = 0.74, HEAD = 0.88, FROM = 300, TO = 370;
export function bearGirth(x) {
  const t = Math.min(1, Math.max(0, (x - FROM) / (TO - FROM))), d = HEAD - BODY;
  return { f: BODY + d * t * t * (3 - 2 * t), slope: 6 * d * t * (1 - t) / (TO - FROM) };
}

export const BEAR_STRIDE = 0.94; // body lengths covered per walking cycle

export const BEAR_WALK = rollingWalk({
  length: 300, origin: 255, stride: 'uStride', support: 0.64,
  land: 'fore ? (side < 0.0 ? mix(0.20, 0.50, run) : mix(0.70, 0.62, run)) : (side < 0.0 ? 0.0 : mix(0.50, 0.12, run))',
  paws: [268, 76], under: [-3, 17], lift: 17, peel: 0.75, toe: 47, narrow: 6,
  wrist: [4, 0.22], elbow: [14, 0.52], stifle: [13, 0.58], hock: [11, 0.25],
  hip: 110, shoulder: 280, belly: 120, neck: [278, 350], throat: 'smoothstep(0.0, 1.0, (205.0 - down) / 70.0)', poll: [292, 170],
  nod: [0.2, 0.035], look: 0.13, roll: [0.075, 0.065], sway: [9, 8], rise: [2, 2.5], blade: [7.5, 4.5, 272, 105, 6],
  width: `float down = 289.0 - u.y, wide = u.z / mix(${BODY.toFixed(2)}, ${HEAD.toFixed(2)}, smoothstep(${FROM}.0, ${TO}.0, u.x)); // (the sculpt's own width)`,
  legs: `// Running, it rocks from haunches to forepaws and gathers its back.
    b.y += run * cut * ((190.0 - u.x) * 0.085 * cos(TAU * (beat - 0.77)) + 9.0 * cos(TAU * beat) * rollBump(u.x, 190.0, 130.0));
    // Fade into the legs as the studio's skin weights do (tools/bear-studio/build.py rig).
    float side = wide < 0.0 ? -1.0 : 1.0, w = abs(wide);
    float common_ = smoothstep(4.0, 16.0, w) * smoothstep(100.0, 188.0, down) * smoothstep(0.0, 1.0, (w - 15.0) / 24.0 + (down - 180.0) / 40.0)
      * (1.0 - smoothstep(272.0, 367.0, u.x) * smoothstep(0.0, 1.0, (191.0 - down) / 72.0));
    float front = common_ * smoothstep(180.0, 225.0, u.x), hind = common_ * (1.0 - smoothstep(156.0, 201.0, u.x));`,
  entry: `    float gait = aAnim.y, cut = (1.0 - uDipD.w * min(1.0, dipR())) * (aAnim.z > -1.5 ? 1.0 - min(1.0, abs(aAnim.z)) : 1.0);
    if (gait <= 0.0 || cut <= 0.0) return;
    float run = smoothstep(1.03, 1.27, gait), e = uLength * 0.002;`,
});
