// Plants modelled in Blender. A species asks for one with look.model; the models come already
// lit from their dense masters, so they skip the baked shading other tufts get (bakeAO).
import * as THREE from 'three';
import swordfern from './swordfern-data.js';

const MODELS = { swordfern };

/** @param {string} name look.model  @param {number} variant  @param {boolean} [lo] the light version, shown at play zoom */
export function sculpted(name, variant, lo = false) {
  const kinds = MODELS[name], [xyz, nor, rgb, tri] = kinds[variant % kinds.length][lo ? 1 : 0];
  const g = new THREE.BufferGeometry();
  for (const [key, from, unit] of [['position', xyz, 1e-4], ['normal', nor, 0.01], ['color', rgb, 0.01]]) {
    const a = new Float32Array(tri.length * 3); // (unshared like every other tuft: geometry-index.js joins them)
    for (let i = 0; i < tri.length; i++) for (let k = 0; k < 3; k++) a[i * 3 + k] = from[tri[i] * 3 + k] * unit;
    g.setAttribute(key, new THREE.BufferAttribute(a, 3));
  }
  g.userData.ao = true;
  return g;
}
