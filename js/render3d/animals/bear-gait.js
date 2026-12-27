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
  length: 300, origin: 255,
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
  leg: `  // One leg's paw path and joints. h: 0 sole, 1 hip. beat: turns of the cycle.
  vec3 bearStep(vec3 u, float h, float top, bool fore, float side, float beat, float gait, float run, float cut) {
    float g = min(gait, 1.0) * cut, S = uLength / 300.0;
    float land = fore ? (side < 0.0 ? mix(0.20, 0.50, run) : mix(0.70, 0.62, run)) : (side < 0.0 ? 0.0 : mix(0.50, 0.12, run));
    float c = fract(beat - land), support = mix(0.64, 0.42, run);
    float b = smoothstep(support, 1.0, c), f = 4.0 * b * (1.0 - b), peel = f * (1.0 - b) * 0.75 * g;
    float stepD = 0.5 * support - c + b;
    vec2 d = vec2(stepD * uStride * gait * cut / S * walkShare(), f * g * mix(17.0, 30.0, run));
    d.x += fore ? -3.0 * g : 17.0 * g; // (the sculpt stands with its hind paws set back; walking they reach under the belly)
    d *= top;
    // The elbow folds back and the stifle forward with the hock behind, then the paw peels off its toes.
    d.x += f * g * mix(1.0, 1.6, run) * (fore ? 4.0 * rollBump(h, 0.22, 0.16) - 14.0 * rollBump(h, 0.52, 0.30)
      : 13.0 * rollBump(h, 0.58, 0.34) - 11.0 * rollBump(h, 0.25, 0.17));
    float paw = 1.0 - smoothstep(0.10, 0.24, h);
    vec2 arm = u.xy - vec2(fore ? 268.0 : 76.0, 27.0); // (y up from the sole here)
    float ca = cos(peel), sa = sin(peel);
    d += paw * (vec2(arm.x * ca + arm.y * sa, arm.y * ca - arm.x * sa) - arm);
    d.y += 47.0 * sa * (1.0 - smoothstep(0.10, 0.75, h));
    // A narrow track, the returning paw swung a little round.
    vec3 to = u + vec3(d - vec2(255.0, 0.0), side * top * g * (5.0 * f - 6.0)); // (turning, the whole leg steps round the body: stride.js)
    return rotY(to, vec3(0.0), stepTurn(stepD * cut) * top) - u + vec3(255.0, 0.0, 0.0);
  }
`,
  pose: `float h = u.y / 173.0, top = clamp((1.0 - h) / 0.80, 0.0, 1.0);
    vec3 at = mix(b, v, top * max(front, hind));
    if (front > 0.0) at += front * bearStep(u, h, top, true, side, beat, gait, run, cut);
    if (hind > 0.0) at += hind * bearStep(u, h, top, false, side, beat, gait, run, cut);`,
  entry: `    float gait = aAnim.y, cut = (1.0 - uDipD.w * min(1.0, dipR())) * (aAnim.z > -1.5 ? 1.0 - min(1.0, abs(aAnim.z)) : 1.0);
    if (gait <= 0.0 || cut <= 0.0) return;
    float run = smoothstep(1.03, 1.27, gait), e = uLength * 0.002;`,
});
