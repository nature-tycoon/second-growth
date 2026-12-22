// Townsend's vole: one continuous skin from Blender (docs/wildlife-workflow.md), its joints fitted in rest space.
import * as THREE from 'three';
import levels from './townsend-data.js';
import { P, smooth } from './model-core.js';

const K = 0.0122; // game units per reference pixel; x is measured from 760
const EYE = [1212.2, 428.1, 78.1], EAR = [1096, 470, 138];
const at = (x, h, z = 0) => [(x - 760) * K, h * K, z * K];

// Which joint carries a point of the resting skin, and how much of its motion (0 fades into the trunk).
export function joint(px, py, pz) {
  const x = px / K + 760, h = py / K, z = pz / K, a = Math.abs(z), side = z < 0 ? -1 : 1;
  const tail = smooth(444, 356, x) * smooth(106, 92, h);
  if (tail > 0) return { part: P.TAIL, pivot: at(444, 78), w: tail };
  const fore = x > 860;
  const r = fore ? Math.hypot((x - 1015) / 80, (a - 107) / 54) : Math.hypot((x - 692) / 116, (a - 175) / 56);
  const pivot = fore ? 205 : 225;
  const leg = h < pivot ? smooth(fore ? 1.8 : 2.15, 1.0, r) * smooth(10, 75, a) : 0;
  if (leg > 0) return { part: fore ? (side > 0 ? P.LEG_FL : P.LEG_FR) : side > 0 ? P.LEG_BL : P.LEG_BR, pivot: at(fore ? 1005 : 690, pivot, side * (fore ? 106 : 170)), w: leg };
  // The nape starts turning behind the ears, the throat only in front of the chest.
  const head = smooth(890, 1095, x + 0.2 * (h - 300)) * smooth(170, 300, h + 0.6 * Math.max(0, x - 1050));
  if (head > 0) return { part: P.HEAD, pivot: [...at(960, 250).slice(0, 2), 1], w: head };
  return null;
}

export function townsend(m, sprite) {
  const [xyz, rgb, tris] = levels[sprite.far ? 0 : m.close ? 2 : 1];
  const pos = xyz.map(v => v / 1000), color = [], index = tris.slice(), c = new THREE.Color();
  for (let i = 0; i < rgb.length; i += 3) { c.setRGB(rgb[i] / 255, rgb[i + 1] / 255, rgb[i + 2] / 255, THREE.SRGBColorSpace); color.push(c.r, c.g, c.b); }
  const skin = pos.length / 3;
  if (m.close) whiskers(pos, color, index);
  const n = pos.length / 3, geo = m.sculpt = new THREE.BufferGeometry();
  const attr = (name, size, from) => { const a = new THREE.Float32BufferAttribute(from || new Float32Array(n * size), size); geo.setAttribute(name, a); return a; };
  attr('position', 3, pos); geo.setIndex(index); geo.computeVertexNormals();
  attr('color', 3, color);
  const part = attr('aPart', 1), pivot = attr('aPivot', 3), ext = attr('aExt', 3), axis = attr('aExtN', 3, geo.attributes.normal.array.slice());
  const gloss = geo.userData.gloss = [];
  for (let i = 0; i < n; i++) {
    const [x, y, z] = pos.slice(i * 3, i * 3 + 3), side = z < 0 ? -1 : 1;
    if (i >= skin) { part.setX(i, P.HEAD); pivot.setXYZ(i, ...at(960, 250).slice(0, 2), 1); ext.setX(i, 1); continue; }
    const j = joint(x, y, z);
    if (j) { part.setX(i, j.part); pivot.setXYZ(i, ...j.pivot); ext.setX(i, j.w); }
    const u = x / K + 760, h = y / K, a = Math.abs(z / K);
    // The free ear turns with mood about its root (ear-mood.js); an aExtN this long marks it.
    if (a > 122 && Math.hypot(u - EAR[0], h - EAR[1], a - EAR[2]) < 58) {
      ext.setXYZ(i, ...at(1090, 428, side * 126)); axis.setXYZ(i, -0.48, 3.9, side * 0.86);
    }
    if (Math.hypot(u - EYE[0], h - EYE[1], a - EYE[2]) < 17) gloss.push([i, i + 1, 1]);
  }
  m.mouthAt = at(1270, 318);
  m.eyeSpot = at(...EYE);
  m.eyePivot = [...at(960, 250).slice(0, 2), 0];
}

// Six tapered hairs a side, close up only.
function whiskers(pos, color, index) {
  for (const side of [1, -1]) for (let k = 0; k < 6; k++) {
    const h = 354 - (k % 3) * 11, x = 1254 - (k > 2 ? 11 : 0), z = 47 + (k > 2 ? 6 : 0), up = 0.36 - k * 0.15, base = pos.length / 3;
    for (let s = 0; s < 4; s++) {
      const t = s / 3, r = 1.6 * (1 - t) + 0.15, L = 92 * t;
      const p = [x + L * (-0.22 - 0.06 * k), h + L * up - 24 * t * t, z + L * 0.9];
      for (let v = 0; v < 3; v++) { const q = v * 2.0944; pos.push(...at(p[0] + r * Math.cos(q), p[1] + r * Math.sin(q), side * p[2])); color.push(0.72, 0.66, 0.58); }
      if (s) for (let v = 0; v < 3; v++) {
        const a = base + (s - 1) * 3 + v, b = base + (s - 1) * 3 + (v + 1) % 3;
        if (side > 0) index.push(a, b, a + 3, b, b + 3, a + 3); else index.push(a, a + 3, b, b, a + 3, b + 3);
      }
    }
  }
}

// Joint motion fades into the trunk; ears keep their own turn, which leaves aExt holding their root.
export const TOWNSEND_BLEND = `
  if (aPart > 0.5 && dot(aExtN, aExtN) < 8.0) {
    faunaPosition = mix(position, faunaPosition, aExt.x);
    objectNormal = normalize(mix(faunaNormal, objectNormal, aExt.x));
  }`;

// Eyes, nose, lip and whisker spots, drawn per pixel in rest space so they stay crisp and ride with the skull.
export const TOWNSEND_COAT = `
vec3 townsendCoat(vec3 p, vec3 base) {
  vec3 q = vec3(p.x / ${K} + 760.0, p.y / ${K}, abs(p.z) / ${K});
  if (q.x < 1150.0 || q.y < 280.0) return base;
  vec3 e = q - vec3(${EYE.map(v => v.toFixed(1)).join(', ')});
  float r = length(e) / 14.5;
  base = mix(base, base * 0.42, (1.0 - smoothstep(1.2, 1.75, r)));
  base = mix(base, vec3(0.010, 0.007, 0.006), 1.0 - smoothstep(0.98, 1.1, r));
  base = mix(base, vec3(0.75), (1.0 - smoothstep(2.0, 3.6, length(e.xy - vec2(3.0, 6.5)))) * step(r, 1.2));
  float front = smoothstep(1238.0, 1256.0, q.x) * (1.0 - smoothstep(30.0, 44.0, q.z));
  float nose = length(vec2(q.z / (25.0 + 0.55 * clamp(q.y - 377.0, -22.0, 8.0)), (q.y - 377.0) / 17.0));
  base = mix(base, vec3(0.27, 0.145, 0.115), front * (1.0 - smoothstep(0.98, 1.18, nose)));
  base *= 1.0 - 0.75 * front * (1.0 - smoothstep(3.0, 6.0, length(vec2(q.z - 15.0, q.y - 371.0))));
  float d = 1275.0 - q.x, lip = q.y - (316.0 - 0.16 * d + 0.0022 * max(d, 0.0) * max(d, 0.0) + 6.0 * exp(-q.z * q.z / 81.0) + 5.0 * smoothstep(20.0, 44.0, q.z));
  float crease = (1.0 - smoothstep(0.8, 3.2, abs(lip))) * smoothstep(1238.0, 1256.0, q.x) * (1.0 - smoothstep(30.0, 44.0, q.z));
  crease = max(crease, front * (1.0 - smoothstep(0.6, 2.4, q.z)) * smoothstep(320.0, 326.0, q.y) * (1.0 - smoothstep(352.0, 360.0, q.y)));
  base = mix(base, vec3(0.085, 0.036, 0.026), 0.8 * crease);
  vec2 g = vec2(q.x - 1243.0, q.y - 344.0);
  if (abs(g.x) < 16.0 && abs(g.y) < 15.0) base *= 1.0 - 0.28 * (1.0 - smoothstep(0.8, 2.6, length(mod(g + vec2(0.0, step(0.0, g.x) * 4.0), 10.0) - 5.0)));
  return base;
}`;
