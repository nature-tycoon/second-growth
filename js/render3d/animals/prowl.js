// The rolling walk (rolling-walk.js) fitted to the coyote, bobcat and cougar. Up to a full walk it moves the
// whole animal; as they break into a run it hands over within a few frames to the gait each already had.
import { LIE } from './lie-pose.js';
import { rollingWalk } from './rolling-walk.js';

// Ground covered per cycle as a share of mo.stride: a shorter step walking, the full one running. The leg clock
// (actors-ground.js) and the shader both take it from here, or the paws would slide.
const START = 1.03, FULL = 1.25;
export const RUN_BLEND = `smoothstep(${START}, ${FULL}, gait)`;
export function strideScale({ walkStride = 1, runStride = 1 }, gait) {
  const t = Math.min(1, Math.max(0, (gait - START) / (FULL - START)));
  return walkStride + (runStride - walkStride) * t * t * (3 - 2 * t);
}

// A leg is four bones, hip or shoulder to elbow or stifle, wrist or hock, foot, and the paw, each as long as in the
// sculpt whatever the reach (slid or sheared to the paw instead, the legs stretched like rubber: Cole, 2026-12-26).
// The paw is set down first, by the shared walk's timing (hindLag), so the hand-over to a run never moves a planted
// paw to another beat. The foot stands on it, and the two upper bones are solved to meet between hip and foot.
const vec = ([x, y]) => `vec2(${x.toFixed(1)}, ${y.toFixed(1)})`;
const LEG = ({ fore: [fl, fr], hind: [hl, hr], under, lift, toe, glide, narrow, edge, sits, thighCore, compactSkin }) => `
  vec2 turnBy(vec2 q, vec2 v) { return vec2(q.x * v.x - q.y * v.y, q.x * v.y + q.y * v.x); }
  vec2 turnOf(vec2 from, vec2 to) { return vec2(dot(from, to), from.x * to.y - from.y * to.x) / dot(from, from); }
  // How far the walk moves a leg's vertex at rest at u. ride: how far its hip has gone with the body.
  vec3 legStep(vec3 u, bool fore, float side, float beat, float gait, float cut, vec2 ride) {
    float g = min(gait, 1.0) * cut, S = uLength / LENGTH;
    float land = (fore ? (side < 0.0 ? 0.5 : 0.0) : (side < 0.0 ? 0.0 : 0.5) - hindLag(gait)) + 0.7;
    float c = fract(beat - land), b = smoothstep(SUPPORT, 1.0, c), f = 4.0 * b * (1.0 - b), peel = f * (1.0 - b) * (fore ? 0.7 : 0.9) * g;
    vec2 j0, j1, j2, j3;
    if (fore) {
      if (side > 0.0) { ${fl.map((j, i) => `j${i} = ${vec(j)};`).join(' ')} } else { ${fr.map((j, i) => `j${i} = ${vec(j)};`).join(' ')} }
    } else {
      if (side > 0.0) { ${hl.map((j, i) => `j${i} = ${vec(j)};`).join(' ')} } else { ${hr.map((j, i) => `j${i} = ${vec(j)};`).join(' ')} }
    }
    // Flank skin ahead of the thigh is towed by its edge. Turned about the hip itself, so far out, it swung and folded.
    vec2 w = fore ? u.xy : vec2(mix(u.x, min(u.x, ${edge.toFixed(1)}), smoothstep(j2.y + 10.0, j1.y, u.y)), min(u.y, j0.y));
    ${thighCore ? `// On the wide, forward-swinging haunch the muscle turns with the femur. The skin farther
    // from its axis slides over it instead of winding up and over the flank at each recovery.
    if (!fore) {
      float axis = mix(j1.x, j0.x, clamp((u.y - j1.y) / (j0.y - j1.y), 0.0, 1.0));
      float offset = u.x - axis;
      w.x = mix(w.x, axis + offset * inversesqrt(1.0 + offset * offset / ${(thighCore * thighCore).toFixed(1)}), smoothstep(j2.y + 10.0, j1.y, u.y));
    }` : ''}
    ${compactSkin ? `// The broad elbow and stifle flex under the coat. Shorten the skin's lever
    // outside the muscle so the edge of the fold doesn't rotate into the lower leg.
    float offset = u.x - j1.x;
    w.x = mix(w.x, j1.x + offset * inversesqrt(1.0 + offset * offset / 225.0),
      smoothstep(j2.y + 8.0, j1.y, u.y) * (1.0 - seat()));` : ''}
    // Paws step about a point set from the hip, so a sculpt posed mid-stance walks evenly.
    float stepD = 0.5 * SUPPORT - c + b, reach = stepD * uStride * strideScale(gait) * gait * cut / S * walkShare();
    vec2 p3 = j3 + vec2(reach + g * (j0.x + (fore ? ${under[0].toFixed(1)} : ${under[1].toFixed(1)}) - j3.x), f * g * ${lift.toFixed(1)} * (fore ? 0.45 : 1.0) + ${toe.toFixed(1)} * sin(peel));
    ${sits ? `// Sit with the rear paws brought forward beneath the folded haunch.
    float sit = seat();
    if (!fore) { p3.x += 47.0 * sit; ride.y -= 113.0 * sit; }` : ''}
    // The heel comes up over a paw left behind, and the foot folds under as it swings.
    float lean = fore ? 0.22 * reach / 70.0 - 0.45 * f * (1.0 - 0.5 * b) * g : 0.30 * reach / 70.0 - 0.30 * f * (1.0 - b) * g;
    ${sits ? 'if (!fore) lean -= 1.15 * sit;' : ''}
    vec2 foot = vec2(cos(lean), sin(lean)), p2 = p3 + turnBy(foot, j2 - j3);
    vec2 p0 = j0 + ride + vec2(reach * (fore ? ${glide[0].toFixed(2)} : ${glide[1].toFixed(2)}), fore ? 15.0 * f * g : ${compactSkin ? '10.0 * f * g' : '0.0'}); // (lift the joint on recovery so the leg has room to fold)
    vec2 span = p2 - p0; float far = length(span), A = distance(j0, j1), B = distance(j1, j2);
    float give = max(1.0, far / (A + B)); A *= give; B *= give; // (a hair's stretch at the very end of a reach, never a lifted paw)
    float along = (A * A - B * B + far * far) / (2.0 * far), h2 = A * A - along * along;
    float bend = sqrt(max(0.0, 0.5 * (h2 + sqrt(h2 * h2 + 2500.0 * g * g)))); // (rounded, so the joint never snaps straight)
    vec2 way = span / far, p1 = p0 + way * along + (fore ? 1.0 : -1.0) * bend * vec2(way.y, -way.x);
    vec2 at = p0 + turnBy(turnOf(j1 - j0, p1 - p0), w - j0);
    at = mix(p1 + turnBy(turnOf(j2 - j1, p2 - p1), w - j1), at, smoothstep(j1.y - 26.0, j1.y + 26.0, u.y));
    ${compactSkin ? `// Blend the direction of the coat through the elbow and knee, then
    // integrate it along the limb. A straight blend between the two bone
    // positions pulls the coat above the elbow and pinches the inner edge.
    float halfFold = fore ? 39.0 : 36.0;
    float height = (u.y - j1.y) / halfFold;
    if (abs(height) < 1.0 && sit < 1.0) {
      vec2 upper = turnOf(j1 - j0, p1 - p0), lower = turnOf(j2 - j1, p2 - p1);
      float t = smoothstep(-1.0, 1.0, height);
      vec2 axis = mix(lower, upper, t);
      float roundness = 1.0 - height * height;
      float arc = 0.1875 * halfFold * roundness * roundness;
      vec2 coat = p1 + turnBy(axis, vec2(0.0, u.y - j1.y))
        + turnBy(upper - lower, vec2(0.0, arc));
      // Keep the thickness of the fold while the coat slides around it.
      float spread = mix(length(lower), length(upper), t);
      coat += axis * (spread / max(length(axis), 0.001)) * (w.x - j1.x);
      at = mix(coat, at, sit);
    }` : ''}
    at = mix(p2 + turnBy(foot, w - j2), at, smoothstep(j2.y - 16.0, j2.y + 16.0, u.y));
    at = mix(p3 + turnBy(vec2(cos(peel), -sin(peel)), w - j3), at, smoothstep(10.0, 28.0, u.y));
    // A narrow track, the returning paw swung a little round.
    float down = clamp((173.0 - u.y) / 138.0, 0.0, 1.0), z = side * down * g * (5.0 * f - ${narrow.toFixed(1)});
    vec3 to = vec3(at + u.xy - w, u.z + z); // (turning, the whole leg steps round the body: stride.js)
    return rotY(to, vec3(0.0), stepTurn(stepD * cut) * down) - u;
  }
`;

// flank: where the hind leg's hold on the skin ends and the fore leg's begins; chest: where the fore leg's ends.
const prowl = ({ flank: [h0, h1, f0, f1], chest: [c0, c1], throat: [t0, t1], ...rig }) => `
  ${rig.sits ? `float seat() { return clamp((-aAnim.z - ${LIE}.0) / 63.0, 0.0, 1.0); }` : ''}
  float prowlShare(float gait) { return 1.0 - smoothstep(1.0, 1.12, gait); }
  float strideScale(float gait) { return mix(${rig.walkStride.toFixed(4)}, ${rig.runStride.toFixed(4)}, ${RUN_BLEND}); }
` + rollingWalk({
  origin: 0, beat: 0.7, // (the body's beat: 0.70 on from the leg clock, whose left fore lands at 0)
  width: rig.tailWalk || '', throat: `smoothstep(${t0}.0, ${t1}.0, u.y)`,
  leg: LEG({ ...rig, edge: h0 }).replaceAll('LENGTH', rig.length.toFixed(1)).replaceAll('SUPPORT', '0.62'),
  legs: `float side = u.z < 0.0 ? -1.0 : 1.0;
    // (above the belly line the flank and shoulder skin goes with the thigh and upper arm, or they meet in a shelf)
    float hold = aPart > 4.5 && aPart < 5.5 ? 0.0 : smoothstep(0.0, 1.0, (abs(u.z) - 12.0) / 22.0 + (${rig.belly}.0 - u.y) / (u.y < ${rig.belly}.0 ? 25.0 : 90.0));
    float front = hold * smoothstep(${f0}.0, ${f1}.0, u.x) * (1.0 - smoothstep(${c0}.0, ${c1}.0, u.x) * smoothstep(${rig.belly + 5}.0, ${rig.belly + 45}.0, u.y));
    // The thigh turns as one piece: its hold fades about the hip, where little moves, and out across the flank, but not
    // through the thigh itself, or the knee is drawn out of it like a beak. (behind, it lets go of the tail's root)
    float thigh = aPart > 4.5 && aPart < 5.5 ? 0.0 : smoothstep(0.0, 1.0, ${rig.thighCore ? '(abs(u.z) - 5.0) / 29.0' : '(abs(u.z) - 12.0) / 22.0'} + max(0.0, ${rig.belly}.0 - u.y) / 25.0 - max(0.0, u.y - ${rig.belly}.0) / 45.0 * (1.0 - smoothstep(-130.0, -100.0, u.x)));
    float hind = thigh * (1.0 - smoothstep(${h0}.0, ${h1 + 25}.0, u.x)) * (1.0 - smoothstep(140.0, 205.0, u.y));${rig.hindSkin ? `
    // At the fused tail root, follow the rig's continuous leg weights through the pelvis.
    // Fade back to the walk's own fit toward the front of the thigh and below the hock.
    hind = mix(hind, aExt.x, (1.0 - smoothstep(-106.0, -54.0, u.x)) * smoothstep(63.0, 98.0, u.y));` : ''}`,
  // (the trunk sinks as the legs spread and rises over a straight one: rise. The hips go with it)
  pose: `float own = 1.0 - smoothstep(${rig.belly - 5}.0, 185.0, u.y);
    ${rig.sits ? `float lower = 113.0 * seat() * (1.0 - smoothstep(-67.0, 75.0, u.x));
    b.y -= lower;` : ''}
    ${rig.foreSkin ? `// Transition from the planted lower leg to the sculpt's shoulder weights.
    // Exclude the ear pivots, which share aExt on this rig.
    if (u.x > 0.0 && aExt.y <= 1.0) {
      front = mix(front * own, aExt.y, smoothstep(55.0, 87.0, u.y));
      own = 1.0;
    }` : ''}
    ${rig.compactSkin ? `// Both baked channels hold drinking poses. Fit the walk from the rest
    // surface instead. The inner legs join the brisket lower than the outer arms
    // join the shoulder. Ease out toward the belly and the root of the short tail.
    float outer = smoothstep(0.0, 45.0, abs(u.z));
    float arm = 1.0 - smoothstep(77.0, 116.0 + 76.0 * outer, u.y);
    float hip = 1.0 - smoothstep(81.0, 128.0 + 70.0 * outer, u.y);
    float walking = (1.0 - seat()) * smoothstep(55.0, 80.0, u.y);
    front = mix(front * own, arm * smoothstep(-3.0, 44.0, u.x) * (1.0 - smoothstep(93.0, 139.0, u.x)), walking);
    hind = mix(hind, hip * (1.0 - smoothstep(-52.0, -2.0, u.x)) * (1.0 - smoothstep(136.0, 167.0, u.y) * (1.0 - smoothstep(-130.0, -92.0, u.x))), walking);
    own = 1.0;` : ''}
    ${rig.longLegSkin ? `// The long forelegs stay separate almost to the brisket. Release the
    // inner seam there, while the outer arm and haunch carry their skin higher.
    float outside = smoothstep(0.0, 37.0, abs(u.z));
    float arm = 1.0 - smoothstep(96.0, 124.0 + 72.0 * outside, u.y);
    float haunch = 1.0 - smoothstep(101.0, 125.0 + 74.0 * outside, u.y);
    float join = smoothstep(60.0, 90.0, u.y);
    front = mix(front * own, arm * smoothstep(14.0, 56.0, u.x) * (1.0 - smoothstep(93.0, 128.0, u.x)), join);
    // The hock reaches behind the rump. Exclude the tail by part, so the
    // whole lower leg stays together as it swings past the tail.
    if (aPart < 4.5 || aPart > 5.5)
      hind = mix(hind, haunch * (1.0 - smoothstep(-62.0, -12.0, u.x)), join);
    own = 1.0;` : ''}
    vec3 at = mix(b, v, max(own * front, hind));
    if (front * own > 0.0) at += front * own * legStep(u, true, side, beat, gait, cut, vec2(0.0, g * (cos(2.0 * TAU * (beat - 0.52)) * ${rig.rise[0].toFixed(1)} - ${rig.rise[1].toFixed(1)})));
    if (hind > 0.0) at += hind * legStep(u, false, side, beat, gait, cut, vec2(0.0, g * (cos(2.0 * TAU * (beat - 0.32)) * ${rig.rise[0].toFixed(1)} - ${rig.rise[1].toFixed(1)})));`,
  entry: `    float gait = aAnim.y, cut = prowlShare(gait) * (1.0 - uDipD.w * min(1.0, dipR())) * (aAnim.z > -1.5 ? 1.0 - min(1.0, abs(aAnim.z)) : 1.0);
    if ((gait <= 0.0 ${rig.sits ? '&& seat() <= 0.0' : ''}) || cut <= 0.0) return;
    float run = 0.0, e = uLength * 0.002;
    p.y -= abs(sin(animPhase())) * uBob * gait * cut; // (the shared bounce, added later to every vertex: this walk has its own rise)`,
  ...rig,
});

// (positions in the walk's units: a share of len times length. fore, hind: the joints of the left leg, then the
// right, from the hip down to the middle of the paw. under: how far ahead of the hip the paws step, fore and hind)
const both = leg => [leg, leg];
const RIGS = {
  coyote: { longLegSkin: true, thighCore: 16, walkStride: 0.74, runStride: 1.32, length: 262, // (its gallop: coyote-gait.js)
    fore: both([[78, 178], [72, 115], [76, 38], [88, 8]]), hind: both([[-80, 178], [-82, 118], [-133, 58], [-122, 9]]),
    // Let the shoulder travel with the long foreleg. Keep the track narrow and the back quiet.
    under: [2, -22], lift: 20, toe: 27, glide: [0.40, 0.17], narrow: 5,
    hip: -79, shoulder: 73, belly: 124, flank: [-63, -10, -10, 37], chest: [94, 131], neck: [94, 173], throat: [150, 196], poll: [89, 189],
    nod: [0.22, 0.026], look: 0.05, roll: [0.035, 0.035], sway: [4, 4], rise: [5, 8], blade: [10, 5, 73, -84, 10] },
  bobcat: { sits: true, compactSkin: true, walkStride: 0.72, runStride: 1, length: 288,
    fore: both([[72, 176], [68, 112], [93, 34], [106, 9]]), hind: both([[-80, 178], [-66, 112], [-110, 52], [-102, 9]]),
    // Carry the reach through the shoulder, letting the chest sink between steps without extra lateral sway.
    under: [14, -12], lift: 19, toe: 27, glide: [0.39, 0.19], narrow: 6,
    hip: -81, shoulder: 75, belly: 118, flank: [-40, -6, -6, 35], chest: [98, 138], neck: [104, 167], throat: [150, 196], poll: [98, 184],
    nod: [0.19, 0.045], look: 0.06, roll: [0.05, 0.045], sway: [6, 5], rise: [6, 10], blade: [13, 7, 75, -82, 10] },
  cougar: { thighCore: 13, hindSkin: true, foreSkin: true, walkStride: 1, runStride: 1, length: 343, // (posed mid-stance: its right legs stand forward of the left. Joints: tools/cougar-studio)
    // The low tail rests beside the hocks. Carry it back from the pelvis while
    // walking. Keep the sculpted curve, with a slow swing through the free end.
    tailWalk: `if (u.x < -103.0 && u.y < 162.0) {
      // Fade out the generic part rotation, which starts abruptly at the first tail ring.
      if (aPart > 4.5 && aPart < 5.5) v = mix(v, u, g);
      float along = dot(vec2(-0.47, -0.88), u.xy - vec2(-118.0, 150.0));
      // Exclude the outer haunch near the pelvis. Beyond it the tip curves out to the side.
      float haunch = smoothstep(21.0, 35.0, abs(u.z)) * (1.0 - smoothstep(128.0, 155.0, -u.x));
      float root = smoothstep(-4.0, 51.0, along) * smoothstep(103.0, 126.0, -u.x) * (1.0 - aExt.x) * (1.0 - haunch);
      // Blend the bend over the full length. A short hinge across the middle
      // makes a second elbow as the tip changes direction.
      float lift = g * root;
      v = rotZ(v, vec3(-135.0, 151.0, 0.0), -lift * 0.58);
      // Round the transition from the steep rump to the trailing section.
      // Move the cross-section together so the outside of the bend stays full.
      float arc = rollBump(along, 26.0, 27.0) - 0.36 * rollBump(along, 53.0, 22.0);
      v.xy += vec2(-2.8, 1.85) * arc * g * smoothstep(124.0, 139.0, -u.x) * (1.0 - haunch) * (1.0 - aExt.x);
      float trail = smoothstep(141.0, 265.0, -v.x);
      v = rotZ(v, vec3(-161.0, 119.0, 0.0), lift * trail * 0.18);
      v = rotY(v, vec3(-145.0, 0.0, 0.0), lift * trail * (0.20 * sin(0.5 * animPhase() + 1.3) - 0.12));
    }`,
    fore: [[[85, 173], [65, 111], [74, 34], [86, 9]], [[85, 173], [76, 111], [100, 34], [112, 9]]],
    hind: [[[-77, 175], [-85, 121], [-122, 63], [-113, 9]], [[-77, 175], [-72, 121], [-85, 63], [-71, 9]]],
    under: [10, -14], lift: 18, toe: 31, glide: [0.28, 0.15], narrow: 6,
    hip: -86, shoulder: 79, belly: 106, flank: [-48, -3, 0, 38], chest: [110, 150], neck: [103, 172], throat: [154, 192], poll: [96, 182],
    nod: [0.16, 0.03], look: 0.06, roll: [0.05, 0.045], sway: [7, 6], rise: [4, 6], blade: [10, 5, 79, -86, 7] },
};
// What a sculpt's builder adds to its motion to walk this way.
export const prowls = key => ({ prowl: key, prowlWalk: prowl(RIGS[key]), walkStride: RIGS[key].walkStride, runStride: RIGS[key].runStride,
  cadence: 1 / RIGS[key].walkStride }); // (a shorter step needs quicker legs: without it a stalking coyote's paws slid 14%)
