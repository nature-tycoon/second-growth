// Western pond turtle: one continuous skin from Blender (tools/turtle-studio), a rigid shell with fitted neck, legs and tail.
import * as THREE from 'three';
import { model } from '../models.js';

const K = 0.015; // game units per reference pixel; x is measured from the middle of the shell
const at = (x, h, z = 0) => [(x - 617.5) * K, h * K, z * K];
const EYE = [1178.6, 326.3, 53.3];

export function pondTurtle(m, sprite) {
  const [xyz, nor, rgb, parts, pivots, weights, shell, tris] = model('pond-turtle').default[sprite.far ? 0 : m.close ? 2 : 1];
  const n = parts.length, geo = m.sculpt = new THREE.BufferGeometry(), c = new THREE.Color();
  const attr = (name, size, get) => {
    const a = new THREE.Float32BufferAttribute(new Float32Array(n * size), size);
    for (let i = 0; i < n; i++) a.set(get(i), i * size);
    geo.setAttribute(name, a);
  };
  const three = (list, i, k) => [list[i * 3] * k, list[i * 3 + 1] * k, list[i * 3 + 2] * k];
  geo.setIndex(tris);
  attr('position', 3, i => three(xyz, i, 1 / 1000));
  attr('normal', 3, i => new THREE.Vector3(...three(nor, i, 1)).normalize().toArray()); // (the full sculpt's, so the dome stays smooth on few triangles)
  attr('aExtN', 3, i => new THREE.Vector3(...three(nor, i, 1)).normalize().toArray());
  attr('color', 3, i => c.setRGB(...three(rgb, i, 1 / 255), THREE.SRGBColorSpace).toArray());
  attr('aPart', 1, i => [parts[i]]);
  attr('aPivot', 3, i => three(pivots, i, 1 / 100));
  attr('aExt', 3, i => [weights[i] / 100, shell[i] / 100, 0]); // how much of its joint's motion, and whether it is the back's plates
  geo.userData.gloss = [];
  m.mouthAt = at(1236, 300);
  m.eyeSpot = at(...EYE);
  m.eyePivot = at(985, 215);
}

// Limbs and neck fade into the body, which the shell holds rigid.
export const POND_TURTLE_BLEND = `
  pondP = vec4(position, aExt.y);
  if (aPart > 0.5) {
    faunaPosition = mix(position, faunaPosition, aExt.x);
    objectNormal = normalize(mix(faunaNormal, objectNormal, aExt.x));
  }`;

// Afloat it rows: opposite legs sweep together, spread to push and drawn in to recover.
export const POND_TURTLE_PADDLE = `
  yaw = side * (sin(stroke) * uLeg * walkG + swimT * (sin(stroke) * 0.6 * min(gait, 1.0) - 0.25));
  lift = max(0.0, cos(stroke)) * 0.18 * walkG + swimT * (0.22 + 0.14 * cos(stroke) * min(gait, 1.0));`;

// Plate seams, their pale flecks, eye, nostrils and beak line, per pixel in rest space so they stay crisp at any size.
export const POND_TURTLE_COAT = `
varying vec4 pondP;
const vec2 PLATES[9] = vec2[9](vec2(327.0, 0.0), vec2(452.0, 0.0), vec2(595.0, 0.0), vec2(744.0, 0.0), vec2(868.0, 0.0), vec2(381.0, 111.0), vec2(506.0, 170.0), vec2(649.0, 170.0), vec2(815.0, 146.0));
vec3 pondTurtleCoat(vec3 base) {
  vec3 q = vec3(pondP.x / ${K} + 617.5, pondP.y / ${K}, abs(pondP.z) / ${K});
  float px = max(length(fwidth(q)), 0.001);
  if (pondP.w > 0.02) {
    float near = 1e4, next = 1e4; vec2 off = vec2(0.0);
    for (int i = 0; i < 9; i++) {
      vec2 o = q.xz - PLATES[i]; float d = length(o);
      if (d < near) { next = near; near = d; off = o; } else if (d < next) next = d;
    }
    vec2 e = vec2((q.x - 617.5) / 367.5, q.z / 275.0);
    float r = pow(pow(abs(e.x), 2.4) + pow(e.y, 2.4), 1.0 / 2.4), t = atan(e.y, e.x) * 3.8197186;
    float ring = abs(r - 0.81) * 300.0, rim = step(0.81, r);
    float seam = min(ring, mix((next - near) * 0.6, abs(t - floor(t + 0.5)) * 72.0, rim));
    // A seam thinner than a pixel fades instead of flickering.
    float wide = max(3.2, px * 0.8), line = (1.0 - smoothstep(wide * 0.35, wide * 1.25, seam)) * 3.2 / wide;
    float on = smoothstep(0.35, 0.8, pondP.w);
    float a = atan(off.y, off.x), ray = smoothstep(0.55, 0.95, cos(a * 11.0 + sin(off.x * 0.7 + r * 9.0) * 0.4));
    float fleck = ray * smoothstep(16.0, 34.0, near) * (1.0 - smoothstep(58.0, 84.0, near)) * smoothstep(8.0, 20.0, seam) * (1.0 - rim) * (0.55 + 0.45 * sin(near * 0.22 + a * 3.0));
    base *= 1.0 + 0.16 * on * (smoothstep(4.0, 40.0, seam) - 0.5);
    base = mix(base, vec3(0.30, 0.225, 0.085), 0.36 * on * fleck * clamp(4.0 / px, 0.0, 1.0));
    base = mix(base, vec3(0.022, 0.020, 0.012), 0.72 * on * line);
    return base;
  }
  if (q.x < 1130.0 || q.y < 265.0) return base;
  vec3 e = q - vec3(${EYE.map(v => v.toFixed(1)).join(', ')});
  float r = length(vec3(e.xy, e.z * 0.6)) / 14.0;
  base = mix(base, base * 0.42, 1.0 - smoothstep(1.15, 1.6, r));
  base = mix(base, vec3(0.23, 0.18, 0.075), 1.0 - smoothstep(0.92, 1.04, r));
  base = mix(base, vec3(0.010, 0.008, 0.005), max(max(1.0 - smoothstep(0.56, 0.68, r), 0.75 * smoothstep(4.5, 9.5, e.y) * step(r, 1.0)), smoothstep(0.86, 0.98, r) * (1.0 - smoothstep(1.04, 1.16, r))));
  base = mix(base, vec3(0.75), (1.0 - smoothstep(1.4, 2.8, length(e.xy - vec2(3.0, 4.0)))) * step(r, 1.0));
  float front = smoothstep(1205.0, 1225.0, q.x);
  base *= 1.0 - 0.8 * front * (1.0 - smoothstep(2.2, 4.4, length(vec2(q.z - 9.5, q.y - 340.0))));
  float lip = q.y - (302.0 - 11.0 * (1.0 - smoothstep(1178.0, 1236.0, q.x)) + 3.0 * (1.0 - smoothstep(1155.0, 1195.0, q.x)));
  base = mix(base, vec3(0.05, 0.042, 0.024), 0.75 * (1.0 - smoothstep(0.9, 3.0, abs(lip))) * smoothstep(1150.0, 1168.0, q.x));
  return base;
}`;
