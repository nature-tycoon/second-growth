// The rolling walk (rolling-walk.js) fitted to the coyote, bobcat and cougar. Up to a full walk it moves the
// whole animal; as they break into a run it hands over within a few frames to the gait each already had.
import { rollingWalk } from './rolling-walk.js';

// Ground covered per cycle as a share of mo.stride: a shorter step walking, the full one running. The leg clock
// (actors-ground.js) and the shader both take it from here, or the paws would slide.
const START = 1.03, FULL = 1.25;
export const RUN_BLEND = `smoothstep(${START}, ${FULL}, gait)`;
export function strideScale({ walkStride = 1, runStride = 1 }, gait) {
  const t = Math.min(1, Math.max(0, (gait - START) / (FULL - START)));
  return walkStride + (runStride - walkStride) * t * t * (3 - 2 * t);
}

// Lands by the shared walk's timing (hindLag), so the hand-over never moves a planted paw to another beat.
// (the body's beat: 0.70 on from the leg clock, whose left fore lands at 0)
// flank: where the hind leg's hold on the skin ends and the fore leg's begins; chest: where the fore leg's ends.
const prowl = ({ flank: [h0, h1, f0, f1], chest: [c0, c1], throat: [t0, t1], ...rig }) => `
  float prowlShare(float gait) { return 1.0 - smoothstep(1.0, 1.12, gait); }
  float strideScale(float gait) { return mix(${rig.walkStride.toFixed(4)}, ${rig.runStride.toFixed(4)}, ${RUN_BLEND}); }
` + rollingWalk({
  origin: 0, beat: 0.7, support: 0.62, stride: 'uStride * strideScale(gait)',
  land: '(fore ? (side < 0.0 ? 0.5 : 0.0) : (side < 0.0 ? 0.0 : 0.5) - hindLag(gait)) + 0.7',
  width: '', throat: `smoothstep(${t0}.0, ${t1}.0, u.y)`,
  legs: `float side = u.z < 0.0 ? -1.0 : 1.0;
    float hold = aPart > 4.5 && aPart < 5.5 ? 0.0 : smoothstep(0.0, 1.0, (abs(u.z) - 12.0) / 22.0 + (${rig.belly}.0 - u.y) / 25.0);
    float front = hold * smoothstep(${f0}.0, ${f1}.0, u.x) * (1.0 - smoothstep(${c0}.0, ${c1}.0, u.x) * smoothstep(${rig.belly + 5}.0, ${rig.belly + 45}.0, u.y));
    float hind = hold * (1.0 - smoothstep(${h0}.0, ${h1}.0, u.x));`,
  entry: `    float gait = aAnim.y, cut = prowlShare(gait) * (1.0 - uDipD.w * min(1.0, dipR())) * (aAnim.z > -1.5 ? 1.0 - min(1.0, abs(aAnim.z)) : 1.0);
    if (gait <= 0.0 || cut <= 0.0) return;
    float run = 0.0, e = uLength * 0.002;
    p.y -= abs(sin(animPhase())) * uBob * gait * cut; // (the shared bounce, added later to every vertex: this walk has its own rise)`,
  ...rig,
});

// (positions in the walk's units: a share of len times length; reaches as in bear-gait.js)
const RIGS = {
  coyote: { walkStride: 0.84, runStride: 1.32, length: 262, // (its gallop: coyote-gait.js)
    paws: [92, -120], under: [-8, 26], lift: 20, peel: 0.8, toe: 27, narrow: 5,
    wrist: [4, 0.22], elbow: [9, 0.68], stifle: [10, 0.7], hock: [8, 0.38],
    joints: [73, -84], hip: -79, shoulder: 73, belly: 124, flank: [-63, -10, -10, 37], chest: [94, 131], neck: [94, 173], throat: [150, 196], poll: [89, 189],
    nod: [0.13, 0.03], look: 0.05, roll: [0.035, 0.035], sway: [4, 4], rise: [2, 2.5], blade: [6, 4, 73, -84, 5] },
  bobcat: { walkStride: 0.79, runStride: 1, length: 288,
    paws: [109, -98], under: [-22, 15], lift: 19, peel: 0.8, toe: 27, narrow: 6,
    wrist: [4, 0.2], elbow: [9, 0.63], stifle: [10, 0.65], hock: [8, 0.32],
    joints: [75, -82], hip: -81, shoulder: 75, belly: 118, flank: [-40, -6, -6, 35], chest: [98, 138], neck: [104, 167], throat: [150, 196], poll: [98, 184],
    nod: [0.14, 0.03], look: 0.06, roll: [0.05, 0.045], sway: [6, 5], rise: [2, 3], blade: [9, 5, 75, -82, 6] },
  cougar: { walkStride: 1, runStride: 1, length: 343,
    skew: [27, 41], paws: [89, -110], under: [0, 20], lift: 18, peel: 0.8, toe: 31, narrow: 6,
    wrist: [4, 0.2], elbow: [9, 0.63], stifle: [10, 0.66], hock: [8, 0.36],
    joints: [79, -86], hip: -86, shoulder: 79, belly: 106, flank: [-48, -3, 0, 38], chest: [110, 150], neck: [103, 172], throat: [154, 192], poll: [96, 182],
    nod: [0.16, 0.03], look: 0.06, roll: [0.05, 0.045], sway: [7, 6], rise: [2, 3], blade: [10, 5, 79, -86, 7] },
};
// What a sculpt's builder adds to its motion to walk this way.
export const prowls = key => ({ prowl: key, prowlWalk: prowl(RIGS[key]), walkStride: RIGS[key].walkStride, runStride: RIGS[key].runStride,
  cadence: 1 / RIGS[key].walkStride }); // (a shorter step needs quicker legs: without it a stalking coyote's paws slid 14%)
