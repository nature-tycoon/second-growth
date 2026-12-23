// Plants modelled in Blender. A species asks for one with look.model; the models come already
// lit from their dense masters, so they skip the baked shading other tufts get (bakeAO).
import * as THREE from 'three';
import swordfern from './swordfern-data.js';
import douglasfir from './douglasfir-data.js';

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

const CROWNS = { douglasfir };

/** A conifer's crown (shape.model in tree-shapes.js), stretched to the height its species is drawn at.
 * @param {number} level 0 close, 1 play zoom, 2 distant (and every shadow) */
export function sculptedCrown(name, seed, level, height) {
  const { height: H, under, gain, kinds } = CROWNS[name], [xyz, nor, rgb, top, below] = kinds[seed % kinds.length][level];
  const dark = under[level], n = (top.length + below.length) * 3, pos = new Float32Array(n), normal = new Float32Array(n), color = new Float32Array(n), up = height / H;
  let o = 0;
  const put = (i, flip) => {
    for (let k = 0; k < 3; k++, o++) {
      pos[o] = xyz[i * 3 + k] * 1e-4 * (k === 1 ? up : 1);
      normal[o] = nor[i * 3 + k] * 0.01 * (flip && dark < 1 && k === 1 ? -1 : 1);
      color[o] = rgb[i * 3 + k] * 0.004 * (flip ? dark : 1);
    }
  };
  for (const i of top) put(i, false);
  for (let t = 0; t < below.length; t += 3) { put(below[t], true); put(below[t + 2], true); put(below[t + 1], true); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(normal, 3)); g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.userData.ao = true;
  g.userData.gain = gain; // (its colours are shares of this: whoever tints the crown multiplies it in, see crownTint)
  return g;
}

/** A leaf colour as a crown wants it: sculpted crowns keep their own colours within 0..1, for the
 * zoomed-out tree pictures (tree-impostors.js), and are brightened here instead. */
export const crownTint = (crown, c) => crown.userData.gain ? c.map((x, k) => x * crown.userData.gain[k]) : c;
