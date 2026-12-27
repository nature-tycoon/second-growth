// Rough-skinned newt: brown above, a clean edge to an orange underside. Its shape is in rough-newt-data.js
// (tools/newt-studio) and is built as the sculpted frogs are (sculpted-frog.js, whose slots in the material it takes:
// frogSkin, frogMotion, frogCoat, kicks); this is its own walk and swim, and its markings per pixel.
import levels, { RIG } from './rough-newt-data.js';
import { frogAt, sculptedFrog } from './sculpted-frog.js';

const EYE = [1156, 153, 59], NOSTRIL = [1244, 146, 30]; // (form.py's, in reference pixels: change both together)
const REACH = 105, STANCE = 0.46; // how far a foot steps ahead of and behind its place, in those pixels, and the share of a cycle it is down (under half: it scurries for its size)
const f = n => n.toFixed(4), v = l => `vec3(${l.map(f).join(', ')})`, px = n => f(n * RIG.k);

export function roughNewt(m, sprite) {
  sculptedFrog(m, sprite, levels, RIG);
  m.mouthAt = frogAt(RIG, [1256, 112, 0]);
  m.eyeSpot = frogAt(RIG, EYE);
  m.eyePivot = frogAt(RIG, [1010, 125, 0]);
  return { frogSkin: 'roughNewt', frogMotion: MOTION, frogCoat: COAT, kicks: true, leg: 0.5, bob: 0, cadence: 1.5, stride: 2 * REACH / STANCE * RIG.k, sink: 1.5 };
}

// On land opposite legs step together, each planted foot holding its place on the ground while the body passes over it, and the
// trunk bends to and fro between shoulders and hips, which lengthens the step. The tail trails that bend. Afloat (the fly
// slot, 0 to 1: sprawlSwim in actors-ground.js) the legs lie back along its sides and the wave runs down body and tail.
const MOTION = `
  void frogMove(inout vec3 p, inout vec3 n) {
    vec3 zero = vec3(0.0), hip = ${v(frogAt(RIG, RIG.hip))}, arm = ${v(frogAt(RIG, RIG.shoulder))}, ankle = ${v(frogAt(RIG, RIG.ankle))}, wrist = ${v(frogAt(RIG, RIG.wrist))};
    float ph = animPhase(), gait = aAnim.y, go = min(gait, 1.0), swim = clamp(aAnim.z, 0.0, 1.0), land = 1.0 - swim;
    float down = clamp(aAnim.w > 1.5 ? aAnim.w - 3.0 : aAnim.w, -1.0, 1.0), side = position.z < 0.0 ? -1.0 : 1.0;
    float share = abs(aExt.x), foot = aExt.y; bool fore = aExt.x < 0.0;
    // breathing: the throat flutters while it rests
    vec3 throat = (position - ${v(frogAt(RIG, [1130, 88, 0]))}) / (${f(RIG.k)} * vec3(70.0, 30.0, 70.0));
    p += n * ${px(4)} * sin(ph * 2.6) * exp(-dot(throat, throat)) * (1.0 - go) * land;
    // the head dips to eat and lifts to look, from the neck
    float neck = smoothstep(${px(975 - RIG.x)}, ${px(1075 - RIG.x)}, position.x) * (1.0 - share), nod = -(down > 0.0 ? 0.30 : 0.22) * down * neck;
    vec3 nape = vec3(${px(1000 - RIG.x)}, ${px(125)}, 0.0);
    p = rotZ(p, nape, nod); n = rotZ(n, zero, nod);
    if (share > 0.0) {
      // afloat: the leg folds back along the flank, its foot trailing behind it
      float beat = 0.10 * sin(ph * 1.4 + (fore ? 0.0 : 1.6)) * side, fold = swim * mix(0.45, 1.0, go), turn = -side * fold * (fore ? 1.55 : 1.30);
      float toe = -side * fold * (fore ? 0.75 : 0.95) * foot;
      vec3 root = fore ? arm : hip, joint = fore ? wrist : ankle; root.z *= side; joint.z *= side;
      p = rotY(p, joint, toe); p = rotY(p, root, (turn + beat * swim) * share); n = rotY(n, zero, toe + turn * share);
      p.y += swim * share * mix(${px(18)}, ${px(52)}, go);
      p.z -= side * swim * go * share * ${px(16)};
      // ashore: down for nearly half the cycle, carried back at the ground's own pace, then lifted forward
      float u = fract(ph * 0.159154943 + ((fore == (side < 0.0)) ? 0.0 : 0.5) + (fore ? 0.0 : 0.05));
      float back = u < ${f(STANCE)} ? 1.0 - 2.0 * u / ${f(STANCE)} : -cos((u - ${f(STANCE)}) / ${f(1 - STANCE)} * 3.14159265);
      float up = u < ${f(STANCE)} ? 0.0 : sin((u - ${f(STANCE)}) / ${f(1 - STANCE)} * 3.14159265);
      p.x += share * back * ${px(REACH)} * min(gait, 1.2) * land * walkShare(); stepRound(p, n, share * back * ${f(STANCE / 2)} * land);
      p.y += share * up * ${px(26)} * go * land;
    }
    // the bend: still at shoulders and hips and widest between them on land, a wave growing down to the tail in water
    float x = position.x, at = (x - hip.x) / (arm.x - hip.x), body = 1.0 - share, w, slope;
    float tl = max(hip.x - x, 0.0), k = ${f(6.2832 / (760 * RIG.k))}, D = ${px(260)}, grow = D * (1.0 - exp(-tl / D)), thin = exp(-tl / D);
    float a = -cos(ph) * go * 0.20, hold = at > 1.0 ? 1.0 / (1.0 + 3.0 * (at - 1.0)) : 1.0, span = (arm.x - hip.x) / 3.14159265;
    if (x > hip.x) { w = a * span * sin(3.14159265 * at) * hold; slope = a * cos(3.14159265 * at) * hold * (at > 1.0 ? 0.35 : 1.0); }
    else { float q = ph - k * tl * 0.8, c = go * 0.20; w = c * cos(q) * grow; slope = -c * (cos(q) * thin + sin(q) * k * 0.8 * grow); }
    float reach = clamp((arm.x + ${px(180)} - x) / ${px(1160)}, 0.0, 1.0), amp = ${px(74)} * mix(0.10, 1.0, reach * reach) * mix(0.30, 1.0, go);
    float s = x * k * 0.92 + ph * 1.4;
    w = mix(w, amp * sin(s), swim); slope = mix(slope, amp * k * 0.92 * cos(s), swim);
    float hang = mix(body, 1.0, swim);
    p.x -= slope * p.z * hang; p.z += w * hang; n = rotY(n, zero, -atan(slope) * hang);
    p = rotZ(p, zero, swim * 0.03);
  }`;

const COAT = `
vec3 roughNewtCoat(vec3 base) {
  vec3 q = vec3(frogP.x / ${RIG.k} + ${RIG.x}.0, frogP.y / ${RIG.k}, abs(frogP.z) / ${RIG.k});
  float px = max(length(fwidth(q)), 0.001), edge = max(2.5, px), leg = abs(frogW.x);
  vec3 amber = vec3(0.95, 0.36, 0.030), ink = vec3(0.012, 0.009, 0.006);
  // rough skin: a soft mottle, gone before it could shimmer
  float grain = sin(q.x * 0.21 + 2.0 * sin(q.z * 0.13)) * sin(q.y * 0.24 + q.z * 0.19 + 1.5 * sin(q.x * 0.09));
  base *= 1.0 + 0.07 * grain * clamp(9.0 / px - 0.6, 0.0, 1.0);
  float lip = 110.0 + 9.0 * pow(clamp((q.x - 1105.0) / 140.0, 0.0, 1.05), 1.5);
  // the orange underside, its edge a little uneven: under the tail, up the flank, over the throat to the lip
  float line = q.x < 560.0 ? mix(58.0, 88.0, smoothstep(-20.0, 420.0, q.x)) : q.x < 900.0 ? 88.0 : mix(88.0, 114.0, smoothstep(900.0, 1090.0, q.x));
  line += 2.5 * sin(q.x * 0.023) + 1.5 * sin(q.x * 0.041 + 1.0);
  line = mix(line, lip + 7.0, smoothstep(1080.0, 1125.0, q.x));
  float under = (1.0 - smoothstep(line - edge, line + edge, q.y)) * (1.0 - smoothstep(0.12, 0.35, leg));
  base = mix(base, amber * mix(0.90, 1.08, smoothstep(30.0, 90.0, q.y)), 0.96 * under);
  if (q.x < 1060.0 || leg > 0.1) return base;
  float mouth = (1.0 - smoothstep(1.2, 3.0 + px, abs(q.y - lip))) * smoothstep(1100.0, 1116.0, q.x);
  base = mix(base, vec3(0.16, 0.062, 0.018), 0.85 * mouth * clamp(6.0 / px, 0.0, 1.0));
  base = mix(base, ink, 1.0 - smoothstep(2.4, 4.2 + px, length(q - ${v(NOSTRIL)})));
  // the eye: pale yellow, a dark bar across it, dark lids
  vec3 e = q - ${v(EYE)};
  if (e.z > -6.0) {
    float r = length(e.xy) / 21.0, soft = max(0.07, px / 21.0);
    base = mix(base, vec3(0.050, 0.034, 0.018), 0.9 * (1.0 - smoothstep(1.02, 1.16 + soft, r)) * (1.0 - smoothstep(1.16, 1.36, length(e) / 21.0)));
    vec3 iris = mix(vec3(0.74, 0.55, 0.16), vec3(0.42, 0.27, 0.06), smoothstep(0.55, 0.95, r));
    float bar = 1.0 - smoothstep(3.4, 5.4 + px, abs(e.y + 0.5));
    iris = mix(iris, vec3(0.10, 0.062, 0.022), 0.8 * bar);
    float pupil = length(vec2(e.x / 11.0, e.y / 8.6));
    iris = mix(iris, ink, 1.0 - smoothstep(0.92, 0.92 + max(0.12, px / 10.0), pupil));
    iris *= 1.0 - 0.6 * smoothstep(4.0, 13.0, e.y);
    // (the upper lid rests a little way down over it, so it looks calm)
    float lid = 12.5 - 0.012 * e.x * e.x;
    base = mix(base, iris, (1.0 - smoothstep(0.90, 0.90 + soft, r)) * (1.0 - smoothstep(lid - 1.0, lid + 1.0 + px, e.y)));
    base = mix(base, vec3(0.85), (1.0 - smoothstep(2.0, 3.6, length(e.xy - vec2(-4.0, 6.5)))) * step(r, 1.0) * step(px, 3.0));
  }
  return base;
}`;
