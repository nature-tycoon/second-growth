// Little brown bat (Pacific Northwest): one furry skin with thin wings stretched over an arm and four long fingers, from
// tools/bat-studio. It takes the sculpted frogs' slots in the material (frogSkin, frogMotion, frogCoat), as the garter snake
// does; this is its own wingbeat and its markings per pixel. Always drawn on the wing (trait alwaysFlying); the folded pose
// is what the fly slot opens from, and the wings' resting shadow.
import * as THREE from 'three';
import levels, { RIG } from './little-brown-bat-data.js';

const f = n => n.toFixed(4), v = l => `vec3(${l.map(f).join(', ')})`, k = RIG.k, SPAN = 1180 * k;
const WING = p => p > 5.5 && p < 7.5;

export function littleBrownBat(m, sprite) {
  const [xyz, nor, rgb, parts, flags, tris] = levels[sprite.far ? 0 : m.close ? 2 : 1];
  const n = parts.length, geo = m.sculpt = new THREE.BufferGeometry(), c = new THREE.Color();
  const attr = (name, size, get) => {
    const a = new THREE.Float32BufferAttribute(new Float32Array(n * size), size);
    for (let i = 0; i < n; i++) a.set(get(i), i * size);
    geo.setAttribute(name, a);
  };
  const three = (list, i, s) => [list[i * 3] * s, list[i * 3 + 1] * s, list[i * 3 + 2] * s];
  const normal = i => new THREE.Vector3(...three(nor, i, 1)).normalize().toArray();
  geo.setIndex(tris);
  attr('position', 3, i => WING(parts[i]) ? folded(three(xyz, i, 1 / 1000)) : three(xyz, i, 1 / 1000));
  attr('normal', 3, normal);
  attr('aExt', 3, i => three(xyz, i, 1 / 1000));
  attr('aExtN', 3, normal);
  attr('color', 3, i => c.setRGB(...three(rgb, i, 1 / 255), THREE.SRGBColorSpace).toArray());
  attr('aPart', 1, i => [parts[i]]);
  attr('aPivot', 3, i => parts[i] ? [RIG.shoulder[0], RIG.shoulder[1], parts[i] === 7 ? -RIG.shoulder[2] : parts[i] === 6 ? RIG.shoulder[2] : 0] : [0, 0, 0]);
  attr('aBat', 2, i => [flags[i * 2] / 100, flags[i * 2 + 1] / 100]);
  geo.userData.gloss = [];
  m.mouthAt = RIG.mouth;
  m.eyeSpot = RIG.eye;
  return { frogSkin: 'littleBrownBat', frogMotion: MOTION, frogCoat: COAT, leg: 0, bob: 0, tail: 0, wingSpan: SPAN };
}

// Folded against the flank: what lies far out along the spread wing hangs down beside the body.
function folded([x, y, z]) {
  const side = Math.sign(z) || 1, out = Math.max(0, Math.abs(z) - 74 * k) / SPAN;
  return [x * 0.55 - out * 2.2, y - Math.sin(out * Math.PI) * 2.6, side * (Math.min(Math.abs(z), 74 * k) + 0.5 * Math.sqrt(out) + 0.35 * out)];
}

// A beat. The wing swings from the shoulder, but its skin stays fast along the flank and gives way over the first finger's
// width, so it never opens a gap or stands up off the back. The hand lags behind the arm; on the way up the wrist bends and
// the fingers sweep back, on the way down the skin between the bones fills with air. The tail skin works gently with them.
const MOTION = `
  attribute vec2 aBat; varying float batUp; varying vec2 batF;
  void frogMove(inout vec3 p, inout vec3 n) {
    vec3 zero = vec3(0.0);
    float ph = animPhase() * uFlap, air = clamp(aAnim.z, 0.0, 1.0), up = sin(ph), rise = cos(ph); // (rise: over 0 on the way up)
    p = mix(position, aExt, air); n = faunaNormal;
    float back = max(${f(RIG.hip[0])} - aExt.x, 0.0) * ${f(1 / (400 * k))}, tail = (0.10 - 0.16 * sin(ph - 1.1)) * smoothstep(0.0, 0.6, back) * air;
    if (aPart > 5.5 && aPart < 7.5) {
      float side = aPart < 6.5 ? 1.0 : -1.0, r = abs(aExt.z), held = r - 0.95 * max(${f(RIG.hip[0])} - aExt.x, 0.0);
      float out1 = smoothstep(${f(74 * k)}, ${f(275 * k)}, held); // (the skin along the leg stays with the leg)
      float hand = smoothstep(${f(430 * k)}, ${f(820 * k)}, r), lift = max(rise, 0.0);
      p.y += (-rise * 1.35 + 0.15) * ${f(34 * k)} * aBat.x * air;
      vec3 wrist = vec3(${f(RIG.wrist[0])}, ${f(RIG.wrist[1])}, side * ${f(RIG.wrist[2])});
      float sweep = side * 0.42 * lift * hand * air;
      p = rotY(p, wrist, sweep); n = rotY(n, zero, sweep);
      float bend = side * (0.16 + 0.34 * rise + 0.16 * lift) * hand * air;
      p = rotX(p, wrist, bend); n = rotX(n, zero, bend);
      float beat = -side * (up * 0.74 + 0.10) * out1 * air;
      p = rotX(p, vec3(0.0, ${f(RIG.shoulder[1] - 8 * k)}, side * ${f(78 * k)}), beat); n = rotX(n, zero, beat);
      tail *= 1.0 - out1; // (and dips with it)
      p = rotZ(p, ${v([RIG.hip[0], RIG.hip[1], 0])}, tail); n = rotZ(n, zero, tail);
    } else if (aPart > 4.5) {
      p = rotZ(p, ${v([RIG.hip[0], RIG.hip[1], 0])}, tail); n = rotZ(n, zero, tail);
    } else {
      float nod = (0.05 * sin(ph - 0.4) * air - 0.5 * clamp(aAnim.w > 1.5 ? aAnim.w - 3.0 : aAnim.w, 0.0, 1.0) * (1.0 - air)) * aBat.x;
      p = rotZ(p, ${v(RIG.neck)}, nod); n = rotZ(n, zero, nod);
    }
    // the body sinks as the wings rise and is lifted as they press down
    p.y += -up * ${f(16 * k)} * air;
    batUp = normalize(mat3(instanceMatrix) * n).y; batF = vec2(aPart > 4.5 ? 1.0 + aBat.x : 0.0, aBat.y);
  }`;

const fur = hex => { const c = new THREE.Color('#' + hex); return v([c.r, c.g, c.b]); };
const seg = ([a, b]) => `batBone(q, vec2(${f(a[0])}, ${f(Math.abs(a[2]))}), vec2(${f(b[0])}, ${f(Math.abs(b[2]))}))`;
const pairs = l => l.slice(1).map((p, i) => [l[i], p]);
const lines = RIG.fingers.flatMap(pairs).map(seg);
const COAT = `
  varying float batUp; varying vec2 batF;
  float batBone(vec2 q, vec2 a, vec2 b) { vec2 d = b - a; return length(q - a - d * clamp(dot(q - a, d) / dot(d, d), 0.0, 1.0)); }
  float batHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float batNoise(vec2 p) {
    vec2 i = floor(p), u = fract(p); u = u * u * (3.0 - 2.0 * u);
    return mix(mix(batHash(i), batHash(i + vec2(1.0, 0.0)), u.x), mix(batHash(i + vec2(0.0, 1.0)), batHash(i + 1.0), u.x), u.y);
  }
  vec3 littleBrownBatCoat(vec3 base) {
    vec3 at = vec3(frogW.xy, abs(frogW.z)); vec2 q = at.xz;
    float px = max(length(fwidth(frogW)), 0.0001);
    float under = smoothstep(0.25, -0.65, batUp);
    if (batF.x > 0.5) {
      // the wing: fur thinning out over the skin beside the body, a net of fine creases, warmer bones, thin skin glowing a little from behind
      float bone = 1e3;
      ${lines.map(l => `bone = min(bone, ${l});`).join(' ')}
      float crease = sin(q.x * ${f(0.16 / k)} + sin(q.y * ${f(0.021 / k)}) * 2.2) * sin(q.y * ${f(0.05 / k)} + q.x * ${f(0.02 / k)});
      base *= 1.0 + 0.08 * crease * (1.0 - smoothstep(${f(6 * k)}, ${f(22 * k)}, px)) * (1.0 - batF.y);
      base = mix(base, base * vec3(1.75, 1.5, 1.42), (1.0 - batF.y) * (1.0 - smoothstep(${f(2.5 * k)}, ${f(6 * k)} + px, bone)));
      float inner = max(q.y, ${f(1.15)} * (${f((-190 - RIG.x0) * k)} - q.x));
      float fur = 1.0 - smoothstep(${f(108 * k)}, ${f(225 * k)}, inner + ${f(46 * k)} * (batNoise(vec2(q.x * ${f(0.045 / k)} + 40.0, q.y * ${f(0.012 / k)})) - 0.5));
      base = mix(base, mix(${fur('644a35')}, ${fur('9c8b74')}, under), 0.7 * fur);
      base *= 1.0 + mix(3.6, 1.1, 0.8 * fur) * under;
      return base;
    }
    // fur: soft locks lying tailward, gone before they would shimmer; none on the ears or the bare muzzle
    vec3 s = vec3(frogW.x, frogW.y - ${f(RIG.axis)}, abs(frogW.z)) * ${f(1 / k)}; float ang = atan(s.y, s.z);
    float lock = batNoise(vec2(s.x * 0.026 + 40.0, ang * 7.0 + 30.0)) * 0.6 + batNoise(vec2(s.x * 0.06 + 40.0, ang * 17.0 + 60.0)) * 0.4 - 0.5;
    base *= 1.0 + 0.62 * lock * (1.0 - batF.y) * (1.0 - smoothstep(${f(6 * k)}, ${f(20 * k)}, px)) * (1.0 - smoothstep(190.0, 235.0, s.x + ${f(RIG.x0)}));
    // the closed mouth and the nostrils, too fine for the skin's few triangles
    float ahead = s.x + ${f(RIG.x0)}, soft = px * ${f(1 / k)};
    float line = (1.0 - smoothstep(1.2, 3.0 + soft, abs(s.y - 3.0 + 0.13 * (268.0 - ahead)))) * smoothstep(200.0, 216.0, ahead);
    float nostril = (1.0 - smoothstep(3.0, 5.0 + soft, length(vec2(s.z - 12.0, s.y - 27.0)))) * smoothstep(244.0, 252.0, ahead);
    base *= 1.0 - 0.72 * max(line, nostril);
    base *= 1.0 + 1.1 * under;
    float eye = length(at - ${v(RIG.eye)});
    base = mix(base, vec3(0.0035, 0.0028, 0.0025), 1.0 - smoothstep(${f(RIG.eyeR)}, ${f(RIG.eyeR)} + max(px, ${f(1.5 * k)}), eye));
    vec3 glint = at - ${v([RIG.eye[0] + 4 * k, RIG.eye[1] + 5.5 * k, RIG.eye[2] + 5.5 * k])};
    base = mix(base, vec3(0.62), 0.8 * (1.0 - smoothstep(${f(1.6 * k)}, ${f(3.2 * k)} + px, length(glint))));
    return base;
  }`;
