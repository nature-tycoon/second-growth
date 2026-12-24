// Common garter snake: three clean yellow stripes on a dark body, red bars between them, a pale belly and an olive head.
// Its shape is in garter-snake-data.js (tools/gartersnake-studio), sculpted straight. Here it is laid along the resting S the
// other snakes have, so it rides their crawl, tongue flick and swallowed bulge (slither in animal-material.js) unchanged.
// It takes the sculpted frogs' slots in the material (frogSkin, frogMotion, frogCoat); its markings are drawn per pixel.
import * as THREE from 'three';
import { P } from './model-core.js';
import levels, { RIG } from './garter-snake-data.js';

const k = RIG.k, LENGTH = RIG.length * k, NOSE = LENGTH * 0.49, HEAD = 560 * k; // (560: from the snout to the back of the skull, in the pictures' pixels)
const LEN = 43.2, AMP = 6.84; // one full bend's length and how far it swings out, in model units (snake() in aquatic-reptiles.js: 2.4 and .38 sizes)
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rest = x => { const t = (NOSE - x) / LEN; return AMP * smooth(0.09, 0.22, t) * Math.sin(t * Math.PI * 2); };

export function garterSnake(m, sprite) {
  const [xyz, tall, ring, nor, rgb, tris] = levels[sprite.far ? 0 : m.close ? 2 : 1], n = ring.length;
  const pos = [], normal = [], color = [], pivot = [], ext = [], part = [], index = [...tris], c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const x = NOSE - ring[i] * k, z = rest(x), a = Math.atan2(rest(x + 0.01) - rest(x - 0.01), 0.02), cos = Math.cos(a), sin = Math.sin(a);
    const fore = (ring[i] - xyz[i * 3]) * k, side = xyz[i * 3 + 2] * k, nx = nor[i * 3], nz = nor[i * 3 + 2];
    pos.push(x + fore * cos - side * sin, xyz[i * 3 + 1] * k, z + fore * sin + side * cos);
    normal.push(...new THREE.Vector3(nx * cos - nz * sin, nor[i * 3 + 1], nx * sin + nz * cos).normalize().toArray());
    pivot.push(x, axisAt(ring[i]) * k, z);
    ext.push(NOSE - xyz[i * 3] * k, tall[i] * k, xyz[i * 3 + 2] * k); // (where it is on the straight snake, in model units: shadows and portraits read aExt too)
    part.push(P.SPINE);
    color.push(...c.setRGB(rgb[i * 3] / 255, rgb[i * 3 + 1] / 255, rgb[i * 3 + 2] / 255, THREE.SRGBColorSpace).toArray());
  }
  // the forked tongue, drawn in to nothing between flicks
  const root = [NOSE - 26 * k, (170 - RIG.drop * 160) * k, 0], long = HEAD * 0.75, dark = c.set('#4a2228').toArray();
  const point = (x, y, z) => { pos.push(root[0] + x, root[1] + y, z); normal.push(...new THREE.Vector3(0, y >= 0 ? 1 : -1, Math.sign(z)).normalize().toArray()); color.push(...dark); pivot.push(...root); ext.push(root[0], -2, 0); part.push(P.TONGUE); return part.length - 1; };
  const rim = (x, r) => [point(x, r, 0), point(x, -r, r), point(x, -r, -r)], A = rim(0, 0.085), B = rim(long * 0.62, 0.06);
  for (let j = 0; j < 3; j++) { const q = (j + 1) % 3; index.push(A[j], B[j], A[q], A[q], B[j], B[q]); }
  for (const side of [1, -1]) { const tip = point(long, 0.05, side * 0.3); for (let j = 0; j < 3; j++) index.push(B[j], tip, B[(j + 1) % 3]); }
  const geo = m.sculpt = new THREE.BufferGeometry(), attr = (name, list, size) => geo.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  geo.setIndex(index);
  attr('position', pos, 3); attr('normal', normal, 3); attr('aExtN', normal, 3); attr('color', color, 3); attr('aPart', part, 1); attr('aPivot', pivot, 3); attr('aExt', ext, 3);
  geo.userData.gloss = [];
  const eye = [NOSE - RIG.eye[0] * k, (RIG.eye[1] - RIG.drop * 82) * k, 150 * k];
  m.eyeSpot = eye; m.eyePivot = [NOSE - HEAD, eye[1], 0];
  return {
    slither: { amp: AMP, len: LEN, nose: NOSE, head: HEAD, body: LENGTH, lip: (145 - RIG.drop * 98) * k }, tongue: 1, sink: 0.81,
    frogSkin: 'garterSnake', frogMotion: MOTION, frogCoat: COAT,
  };
}
// the middle of the body's height, that far back from the nose
function axisAt(d) {
  const A = RIG.axis; let i = 0; while (i < A.length - 2 && A[i + 1][0] < d) i++;
  const f = Math.min(1, (d - A[i][0]) / (A[i + 1][0] - A[i][0])), at = j => A[i][j] + (A[i + 1][j] - A[i][j]) * f;
  return (at(1) + at(2)) / 2 - RIG.drop * Math.max(0, at(2)) * smooth(0, 1, (1000 - d) / 500);
}

const MOTION = `
  void frogMove(inout vec3 p, inout vec3 n) {
    if (aPart > 8.5 && aPart < 9.5) p = aPivot + (p - aPivot) * smoothstep(0.91, 0.99, sin(animPhase() * 0.31));
  }`;

const f = n => n.toFixed(4), lin = hex => { const c = new THREE.Color(hex); return `vec3(${f(c.r)}, ${f(c.g)}, ${f(c.b)})`; };
const v3 = a => `vec3(${a.map(f).join(', ')})`;
// (a line through points [x, y...] as shader code: each stretch mixes on from the last)
const line = (points, of, x) => points.slice(1).map((p, i) => `a = mix(a, ${of(p)}, clamp((${x} - ${f(points[i][0])}) / ${f(p[0] - points[i][0])}, 0.0, 1.0));`).join(' ');
const body = p => v3([(p[1] + p[2]) / 2, Math.max(2, (p[1] - p[2]) / 2), Math.max(2, p[3])]);
const COAT = `
vec3 garterAxis(float d) { vec3 a = ${body(RIG.axis[0])}; ${line(RIG.axis, body, 'd')} return a; } // (the body there: its middle's height, half height, half breadth)
float garterLip(float d) { float a = ${f(RIG.lip[0][1])}; ${line(RIG.lip, p => f(p[1]), 'd')} return a; }
float garterSeam(float at, float wide, float px) { return (1.0 - smoothstep(wide, wide + max(2.0, px), abs(at))) * clamp(7.0 / px - 0.4, 0.0, 1.0); }
vec3 garterSnakeCoat(vec3 base) {
  if (frogW.y < -1.0) return base; // (the tongue)
  vec3 q = vec3(${f(NOSE)} - frogW.x, frogW.y, abs(frogW.z)) / ${f(k)}, ax = garterAxis(q.x);
  float px = max(length(fwidth(q)), 0.01), a = atan(q.z / ax.z, (q.y - ax.x) / ax.y), thin = px / ax.z, e = clamp(thin, 0.035, 0.22);
  vec3 dark = ${lin('#302e22')}, yellow = ${lin('#dfcc7a')}, red = ${lin('#a83c28')}, belly = ${lin('#a9ad95')};
  // the body: a stripe down the back, red bars on dark flanks, a stripe low on each side with dark flecks under it
  float cell = fract(q.x / 300.0) - 0.5, id = floor(q.x / 300.0);
  float wave = 0.030 * sin(a * 11.0 + id * 1.9) + 0.045 * sin(id * 2.4), size = 0.150 + 0.030 * sin(id * 4.1);
  float bar = abs(cell + wave) / (size + 0.055 * smoothstep(0.85, 1.35, a)), be = max(0.26, px / 45.0);
  float bars = (1.0 - smoothstep(1.0 - be, 1.0 + be, bar)), far = clamp(px / 90.0 - 0.6, 0.0, 1.0);
  bars = mix(bars, 0.40, far) * smoothstep(0.52 - e, 0.92 + e, a + 0.10 * sin(id * 3.3)) * smoothstep(9300.0, 7800.0, q.x) * smoothstep(800.0, 1000.0, q.x);
  vec3 c = mix(dark, red, bars * 0.90);
  c = mix(c, yellow, (1.0 - smoothstep(0.22 - e, 0.22 + e, a)) * smoothstep(545.0, 600.0, q.x - 120.0 * a));
  c = mix(c, yellow * vec3(0.93, 0.95, 1.10), smoothstep(1.33 - e, 1.33 + e, a));
  float fleck = length(vec2((fract(q.x / 150.0 + 0.3) - 0.5) / 0.26, (a - 1.84) / 0.10));
  vec3 low = mix(belly, dark, 0.75 * mix(1.0 - smoothstep(0.75, 1.15 + be, fleck), 0.3, far) * smoothstep(1000.0, 1300.0, q.x));
  c = mix(c, low, smoothstep(1.76 - e, 1.76 + e, a));
  c = mix(c, belly, smoothstep(1.98, 2.10, a));
  c = mix(c, dark * 0.80 + yellow * 0.14 + red * 0.06, smoothstep(0.35, 1.1, thin) * (1.0 - smoothstep(1.6, 2.0, a))); // (too thin on screen to tell the stripes apart: their mean, still dark)
  // keeled scales, only a soft tone, gone before they could shimmer
  float row = a * 3.8197, u = q.x / 74.0;
  vec2 s = abs(fract(vec2(u + row * 0.5, u - row * 0.5)) - 0.5);
  float grain = smoothstep(0.34, 0.50, max(s.x, s.y));
  c *= 1.0 - 0.17 * grain * clamp(12.0 / px - 0.7, 0.0, 1.0) * (1.0 - smoothstep(1.9, 2.1, a));
  if (q.x > 760.0) return c;
  // the head: olive above, pale lips and throat
  float lip = garterLip(q.x), crown = 206.0 + 26.0 * exp(-pow((q.x - 430.0) / 150.0, 2.0));
  vec3 face = mix(${lin('#d9cd9c')}, ${lin('#cfcfba')}, smoothstep(4.0, -14.0, q.y - lip));
  face = mix(face, yellow, 0.40 * exp(-pow(length(vec2((q.x - 150.0) / 80.0, (q.y - 180.0) / 28.0)), 2.0)));
  face = mix(face, ${lin('#7b7150')} * (1.0 - 0.16 * smoothstep(250.0, 520.0, q.x)), smoothstep(crown - 7.0 - px, crown + 7.0 + px, q.y));
  face = mix(face, ${lin('#94864f')}, 0.6 * smoothstep(75.0, 10.0, q.x) * smoothstep(190.0, 215.0, q.y));
  // the plates: seams across the lips, a few on the crown
  float seam = 0.0, up = step(lip, q.y);
  seam = max(garterSeam(q.x - 44.0, 0.6, px), max(garterSeam(q.x - 92.0, 0.6, px), garterSeam(q.x - 146.0, 0.6, px)));
  seam = max(seam, max(garterSeam(q.x - 200.0, 0.6, px), max(garterSeam(q.x - 258.0 - (q.y - lip) * 0.06, 0.6, px), garterSeam(q.x - 336.0 + (q.y - lip) * 0.10, 0.8, px))));
  seam = max(seam, garterSeam(q.x - 446.0 + (q.y - lip) * 0.55, 1.0, px)) * mix(0.45, 1.0, up) * (1.0 - smoothstep(crown - 12.0, crown - 2.0, q.y)) * smoothstep(lip - 60.0, lip - 40.0, q.y);
  float top = smoothstep(crown + 24.0, crown + 40.0, q.y);
  float plate = max(garterSeam(q.z, 0.6, px) * smoothstep(300.0, 312.0, q.x) * (1.0 - smoothstep(470.0, 484.0, q.x)), garterSeam(q.x - 312.0 - q.z * 0.12, 0.6, px));
  plate = max(plate, max(garterSeam(q.x - 168.0 + q.z * 0.10, 0.6, px), garterSeam(q.x - 82.0 - q.z * 0.10, 0.6, px)));
  plate = max(plate, garterSeam(q.z - 52.0 - (q.x - 240.0) * 0.06, 0.6, px) * smoothstep(166.0, 172.0, q.x) * (1.0 - smoothstep(308.0, 316.0, q.x)));
  face *= 1.0 - 0.42 * seam - 0.24 * plate * top;
  float mouth = (1.0 - smoothstep(1.6, 3.4 + px, abs(q.y - lip))) * (1.0 - smoothstep(470.0, 490.0, q.x)) * clamp(9.0 / px, 0.0, 1.0);
  face = mix(face, vec3(0.045, 0.030, 0.018), 0.88 * mouth);
  face = mix(face, vec3(0.020, 0.012, 0.008), (1.0 - smoothstep(7.0, 11.0 + px, length((q.xy - ${`vec2(${RIG.nostril.map(f)})`}) * vec2(1.0, 0.85)))) * step(30.0, q.z));
  // the eye (kept to the side of the head, not drawn on over the crown): round, golden olive, a round black pupil, a dark lid's edge
  vec2 g = q.xy - vec2(${f(RIG.eye[0])}, ${f(RIG.eye[1])});
  if (q.z > 60.0) {
    float r = length(vec3(g, 1.3 * max(0.0, 140.0 + 0.22 * g.x - q.z))), soft = max(2.0, px);
    face = mix(face, vec3(0.060, 0.050, 0.022), 0.9 * (1.0 - smoothstep(60.0, 62.0 + soft, r)));
    vec3 iris = mix(${lin('#c9b34c')}, ${lin('#6d6a24')}, smoothstep(36.0, 54.0, r));
    iris = mix(iris, vec3(0.006), 1.0 - smoothstep(33.0, 33.0 + soft, r));
    iris *= 1.0 - 0.45 * smoothstep(14.0, 50.0, g.y);
    face = mix(face, iris, 1.0 - smoothstep(53.0, 53.0 + soft, r));
    face = mix(face, vec3(0.80), (1.0 - smoothstep(7.0, 9.0 + soft, length(g - vec2(-14.0, 17.0)))) * step(px, 9.0));
  }
  // where the dark neck meets the pale jaw and the olive crown
  float neck = q.x - 590.0 - 34.0 * smoothstep(crown + 10.0, crown - 40.0, q.y) - 10.0 * sin(q.y * 0.075) - 9.0 * sin(q.z * 0.075) + 0.28 * q.z;
  float pale = smoothstep(1.15, 1.45, a);
  return mix(face, c, smoothstep(mix(-9.0, -90.0, pale) - px, mix(9.0, 130.0, pale) + px, neck));
}`;
