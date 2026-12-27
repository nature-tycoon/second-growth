// Brush rabbit: one continuous skin from Blender (tools/rabbit-studio), its joints fitted in rest space.
// It hops: both hind feet push off together, the forefeet land one just after the other, every sole planted.
import * as THREE from 'three';
import { model } from '../models.js';
import { P, smooth } from './model-core.js';

const K = 0.0157, X0 = 534; // game units per reference pixel; x is measured from the middle of the trunk
const EYE = [875.0, 458.5, 74.1], EAR = [784, 506, 48], EAR_TIP = [742, 682, 121];
const HIP = [350, 170], NAPE = [712, 372];
const at = (x, h, z = 0) => [(x - X0) * K, h * K, z * K];

// Which joint carries a point of the resting skin, and how much of its motion (0 fades into the trunk).
export function joint(px, py, pz) {
  const x = px / K + X0, h = py / K, z = pz / K, a = Math.abs(z), side = z < 0 ? -1 : 1;
  const tail = smooth(232, 196, x) * smooth(60, 76, h) * smooth(66, 48, a);
  if (tail > 0) return { part: P.TAIL, pivot: at(226, 112), w: tail };
  const fore = x > 590, top = fore ? 250 : 235;
  // (the sole and shank are all leg; above, it fades into the shoulder or haunch, and toward the belly)
  const low = smooth(95, 55, h) * (fore ? 1 : smooth(70, 108, a) * smooth(262, 300, x)), across = Math.abs(x - (fore ? 690 : 362));
  const leg = smooth(top, 55, h) * Math.max(low, smooth(fore ? 8 : 60, fore ? 40 : 112, a) * smooth(fore ? 112 : 158, fore ? 58 : 84, across));
  if (leg > 0) return { part: fore ? (side > 0 ? P.LEG_FL : P.LEG_FR) : side > 0 ? P.LEG_BL : P.LEG_BR, pivot: at(fore ? 690 : HIP[0], top, side * (fore ? 90 : 140)), w: leg };
  // The nape starts turning over the shoulders, the throat only in front of the chest.
  const head = smooth(655, 815, x + 0.35 * (h - 400)) * smooth(255, 345, h + 0.5 * Math.max(0, x - 870));
  if (head > 0) return { part: P.HEAD, pivot: [...at(...NAPE).slice(0, 2), 1], w: head };
  return null;
}

export function brushRabbit(m, sprite) {
  const [xyz, rgb, tris] = model('brush-rabbit').default[sprite.far ? 0 : m.close ? 2 : 1];
  const pos = xyz.map(v => v / 1000), color = [], index = tris.slice(), c = new THREE.Color();
  for (let i = 0; i < rgb.length; i += 3) { c.setRGB(rgb[i] / 255, rgb[i + 1] / 255, rgb[i + 2] / 255, THREE.SRGBColorSpace); color.push(c.r, c.g, c.b); }
  const skin = pos.length / 3;
  if (m.close) whiskers(pos, color, index);
  const n = pos.length / 3, geo = m.sculpt = new THREE.BufferGeometry();
  const attr = (name, size, from) => { const a = new THREE.Float32BufferAttribute(from || new Float32Array(n * size), size); geo.setAttribute(name, a); return a; };
  attr('position', 3, pos); geo.setIndex(index); geo.computeVertexNormals();
  attr('color', 3, color);
  const part = attr('aPart', 1), pivot = attr('aPivot', 3), ext = attr('aExt', 3), axis = attr('aExtN', 3, geo.attributes.normal.array.slice());
  geo.userData.gloss = []; // (no eye highlight: 0018)
  const ears = geo.userData.ears = []; // (each ear's points are one run: reduce.py)
  const nape = [...at(...NAPE).slice(0, 2), 1], tip = EAR_TIP.map((v, i) => v - EAR[i]), l = 4 / Math.hypot(...tip);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = pos.slice(i * 3, i * 3 + 3), side = z < 0 ? -1 : 1;
    if (i >= skin) { part.setX(i, P.HEAD); pivot.setXYZ(i, ...nape); ext.setX(i, 1); continue; }
    const j = joint(x, y, z), u = x / K + X0, h = y / K, a = Math.abs(z / K);
    if (j) { part.setX(i, j.part); pivot.setXYZ(i, ...j.pivot); ext.setX(i, j.w); }
    // The free ear turns with mood about its root (ear-mood.js); an aExtN this long marks it.
    if (h > 541 && u < 850 && a > 22) {
      if (ears.length && ears.at(-1)[1] === i && ears.at(-1)[2] === side) ears.at(-1)[1]++; else ears.push([i, i + 1, side]);
      part.setX(i, P.HEAD); pivot.setXYZ(i, ...nape);
      ext.setXYZ(i, ...at(EAR[0], EAR[1] + 28, side * (EAR[2] + 11))); axis.setXYZ(i, tip[0] * l, tip[1] * l, side * tip[2] * l);
    }
  }
  m.mouthAt = at(985, 346);
  m.eyeSpot = at(...EYE);
  m.eyePivot = [...at(...NAPE).slice(0, 2), 0];
}

// Five tapered hairs a side, close up only.
function whiskers(pos, color, index) {
  for (const side of [1, -1]) for (let k = 0; k < 5; k++) {
    const h = 386 - (k % 4) * 11, x = 962 - (k > 3 ? 14 : 0), z = 47 + (k > 3 ? 5 : 0), up = 0.3 - k * 0.13, base = pos.length / 3;
    for (let s = 0; s < 4; s++) {
      const t = s / 3, r = 1.1 * (1 - t) + 0.12, L = 100 * t;
      const p = [x + L * (0.12 - 0.09 * k), h + L * up - 10 * t * t, z + L * 0.95];
      for (let v = 0; v < 3; v++) { const q = v * 2.0944; pos.push(...at(p[0] + r * Math.cos(q), p[1] + r * Math.sin(q), side * p[2])); color.push(0.78, 0.74, 0.68); }
      if (s) for (let v = 0; v < 3; v++) {
        const a = base + (s - 1) * 3 + v, b = base + (s - 1) * 3 + (v + 1) % 3;
        if (side > 0) index.push(a, b, a + 3, b, b + 3, a + 3); else index.push(a, a + 3, b, b, a + 3, b + 3);
      }
    }
  }
}

// Where a resting point of joint part (motion share w) goes with the head fully down to graze: rabbitMove
// below, standing still, for tools/brush-rabbit-check.mjs. Change both together.
export const GRAZE_LEAN = 0.25;
export function grazePoint([x, y, z], part, w, head) {
  const turn = (px, py, a) => { const c = Math.cos(a), s = Math.sin(a), dx = x - px, dy = y - py; x = px + dx * c - dy * s; y = py + dx * s + dy * c; };
  const rest = [x, y, z], [nx, ny] = at(...NAPE), [hx, hy] = at(...HIP);
  if (part === P.HEAD) turn(nx, ny, -head * w);
  turn(hx, hy, -GRAZE_LEAN);
  const q = [x, y, z];
  return part >= 1 && part <= 4 ? q.map((v, i) => v + (rest[i] - v) * w) : q;
}

// The motion, in place of animatePart while it stands, hops, grazes or crouches. The trunk moves as one
// (rise, pitch, and nose down about the hips to graze), the head turns on it from the nape, and each leg
// is drawn between the trunk at its hip and its own sole on the ground. Anything else (carried off by a
// hawk, a kill's remains) keeps the shared motion, faded into the trunk. tools/rabbit-studio/motion.mjs runs
// this same text on the graphics chip.
export const RABBIT_MOTION = `
  void rabbitMove(inout vec3 p, inout vec3 n) {
    float ph = animPhase(), gait = aAnim.y, w = aExt.x;
    float down = clamp(aAnim.w > 1.5 ? aAnim.w - 3.0 : aAnim.w, -1.0, 1.0);
    float crouch = aAnim.z < -1.5 ? -aAnim.z - 2.0 : 0.0;
    float u = fract(ph * 0.159154943);
    float rise = uBob * gait * (0.5 - 0.5 * cos(6.2831853 * (u - 0.03)));
    float pitch = 0.10 * gait * sin(6.2831853 * (u - 0.12));
    bool ear = dot(aExtN, aExtN) > 8.0;
    vec3 zero = vec3(0.0);
    if (aPart > 7.5 && aPart < 8.5) {
      earTurn(p, n);
      float nod = (-uHead * down - 0.7 * pitch) * (ear ? 1.0 : w);
      p = rotZ(p, vec3(aPivot.xy, 0.0), nod); n = rotZ(n, zero, nod);
    } else if (aPart > 4.5 && aPart < 5.5) {
      float flick = (sin(ph * 0.5 + 1.3) * uTail * 0.35 + 0.0) * w;
      p = rotY(p, aPivot, flick); n = rotY(n, zero, flick);
      p = rotZ(p, aPivot, -0.3 * gait * w); n = rotZ(n, zero, -0.3 * gait * w);
    }
    float lean = pitch - ${GRAZE_LEAN.toFixed(2)} * max(0.0, down);
    vec3 hip = vec3(${at(...HIP).map(v => v.toFixed(3)).join(', ')});
    p = rotZ(p, hip, lean); n = rotZ(n, zero, lean);
    p.y += rise;
    if (aPart > 0.5 && aPart < 4.5) {
      bool fore = aPart < 2.5;
      float from = fore ? (aPart < 1.5 ? 0.45 : 0.50) : 0.0, stance = fore ? 0.34 : 0.42;
      float t = fract(u - from), back = smoothstep(stance, 1.0, t), air = 4.0 * back * (1.0 - back);
      vec3 foot = position;
      // (heel up first as a hind foot leaves, toes down through the air)
      float roll = -(fore ? 0.4 : 0.42) * gait * air;
      foot = rotZ(foot, vec3(${at(470, 14).slice(0, 2).map(v => v.toFixed(3)).join(', ')}, 0.0) * (fore ? 0.0 : 1.0) + vec3(aPivot.x + 0.9, 0.2, 0.0) * (fore ? 1.0 : 0.0), roll);
      float stepD = 0.5 * stance - t + back;
      foot.x += (stepD * walkShare() + (fore ? 0.0 : 0.09)) * uStride * gait; // (hind feet land well under the body)
      foot.y += air * (fore ? 1.2 : 1.15) * gait + crouch;
      p = mix(p, foot, w); n = normalize(mix(n, rotZ(faunaNormal, zero, roll), w));
      stepRound(p, n, stepD * w);
    }
  }`;
export const RABBIT_VERTEX = `
  if (aAnim.x >= -99999.0 && (aAnim.z == 0.0 || aAnim.z < -1.5)) { faunaPosition = position; objectNormal = faunaNormal; rabbitMove(faunaPosition, objectNormal); }
  else if (aPart > 0.5 && dot(aExtN, aExtN) < 8.0) {
    faunaPosition = mix(position, faunaPosition, aExt.x);
    objectNormal = normalize(mix(faunaNormal, objectNormal, aExt.x));
  }`;

// Eye, nose and lip, drawn per pixel in rest space so they stay crisp and ride with the skull. The fur itself is
// smooth colour at the vertices, as on the other sculpted animals: no hair strokes.
export const RABBIT_COAT = `
vec3 rabbitCoat(vec3 p, vec3 base) {
  vec3 q = vec3(p.x / ${K} + ${X0}.0, p.y / ${K}, abs(p.z) / ${K});
  if (q.x < 800.0 || q.y < 300.0) return base;
  vec3 e = q - vec3(${EYE.map(v => v.toFixed(1)).join(', ')});
  float r = length(vec3(e.x, e.y * 1.12, e.z * 0.77)) / 21.0;
  base = mix(base, vec3(0.055, 0.032, 0.022), 1.0 - smoothstep(1.02, 1.2, r));
  vec3 iris = mix(vec3(0.006, 0.005, 0.005), vec3(0.040, 0.017, 0.009), smoothstep(0.62, 0.74, r) * (1.0 - 0.6 * smoothstep(0.86, 1.0, r)));
  base = mix(base, iris, 1.0 - smoothstep(0.96, 1.04, r));
  base = mix(base, vec3(0.8), (1.0 - smoothstep(2.6, 4.4, length(e.xy - vec2(4.0, 9.0)))) * step(r, 1.0));
  float slit = q.y - (377.0 + 0.62 * q.z), nost = (1.0 - smoothstep(1.4, 5.0, abs(slit))) * (1.0 - smoothstep(20.0, 27.0, q.z)) * smoothstep(966.0, 980.0, q.x);
  float front = smoothstep(955.0, 975.0, q.x);
  nost = max(nost, 0.8 * front * (1.0 - smoothstep(0.8, 3.0, q.z)) * smoothstep(346.0, 352.0, q.y) * (1.0 - smoothstep(374.0, 380.0, q.y)));
  float d = clamp(994.0 - q.x, 0.0, 70.0), lip = q.y - (352.0 - 0.42 * d + 0.0058 * d * d + 3.0 * exp(-q.z * q.z / 81.0));
  float crease = (1.0 - smoothstep(0.8, 3.4, abs(lip))) * smoothstep(930.0, 948.0, q.x) * (1.0 - smoothstep(40.0, 54.0, q.z));
  // (a small soft pink-brown nose over the cleft)
  float leather = front * (1.0 - smoothstep(0.75, 1.15, length(vec2(q.z / 20.0, (q.y - 388.0) / 12.0))));
  base = mix(base, vec3(0.30, 0.13, 0.09), 0.8 * leather);
  base = mix(base, vec3(0.085, 0.036, 0.026), max(0.8 * nost, 0.6 * crease));
  return base;
}`;
