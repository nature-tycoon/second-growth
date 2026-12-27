// The sculpted flower visitors (a sprite's insectSculpt names its model), built by tools/insects-studio. They bring their own far,
// usual and close models (motion.ownLevels) and use the shared wing motion: folded in position, spread in aExt, beating from
// the shoulder. The data holds one side's wings; the other side is their mirror.
import * as THREE from 'three';
import insects from './sculpted-insects-data.js';
import { P } from './model-core.js';

const FOLD_UP = Math.PI * 0.47;
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);

export function sculptedInsect(m, s) {
  const { shoulder, sweep, flat, levels } = insects[s.insectSculpt], [xyz, nor, rgb, piece, tris] = levels[s.far ? 0 : m.close ? 2 : 1];
  const n = piece.length, wing0 = piece.findIndex(p => p > 0), total = n * 2 - wing0;
  const array = size => new Float32Array(total * size), at = { position: array(3), normal: array(3), aExt: array(3), aExtN: array(3), color: array(3), aPart: array(1), aPivot: array(3) };
  const c = new THREE.Color(), v = new THREE.Vector3(), w = new THREE.Vector3(), index = [...tris];
  let span = 0;
  for (let k = 0; k < total; k++) {
    const mirror = k >= n, i = mirror ? k - n + wing0 : k, part = piece[i], side = mirror ? -1 : 1;
    v.set(xyz[i * 3], xyz[i * 3 + 1], xyz[i * 3 + 2]).multiplyScalar(1 / 1000);
    w.set(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]).normalize();
    if (part) {
      // spread, as sculpted; then folded: each wing slides back in its own plane (sweep), and closes up over the back unless it lies flat
      v.y += shoulder[1]; span = Math.max(span, v.z);
      at.aExt.set([v.x, v.y, v.z * side], k * 3); at.aExtN.set([w.x, w.y, w.z * side], k * 3);
      v.y -= shoulder[1]; v.z -= shoulder[2];
      if (!flat) v.y *= 0.15; // (pressed flat, or each wing's arch would come through the other)
      for (const q of [v, w]) { q.applyAxisAngle(Y, -sweep[part - 1]); if (!flat) q.applyAxisAngle(X, -FOLD_UP); }
      v.y += shoulder[1]; v.z += shoulder[2] * (flat ? 1 : 0.4);
      at.aPart[k] = mirror ? P.WING_R : P.WING_L;
      at.aPivot.set([shoulder[0], shoulder[1], shoulder[2] * side], k * 3);
    } else { at.aExt.set(v.toArray(), k * 3); at.aExtN.set(w.toArray(), k * 3); }
    at.position.set([v.x, v.y, v.z * side], k * 3); at.normal.set([w.x, w.y, w.z * side], k * 3);
    c.setRGB(rgb[i * 3] / 255, rgb[i * 3 + 1] / 255, rgb[i * 3 + 2] / 255, THREE.SRGBColorSpace).toArray(at.color, k * 3);
  }
  for (let t = 0; t < tris.length; t += 3) if (piece[tris[t]]) index.push(...[tris[t], tris[t + 2], tris[t + 1]].map(i => i + n - wing0));
  const geo = m.sculpt = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(at)) geo.setAttribute(name, new THREE.BufferAttribute(a, a.length / total));
  geo.setIndex(index); geo.userData.gloss = [];
  return { ownLevels: true, wingSpan: span };
}
