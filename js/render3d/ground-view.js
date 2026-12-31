// The ground is one non-shadow-casting mesh. Keep its six vertices per tile in
// place for patch uploads, and send just the blocks touching this camera.
import * as THREE from 'three';

const STEP = 8;
export function groundView(g, width, height, x0, z0) {
  const blocks = [], columns = Math.ceil(width / STEP);
  for (let z = 0; z < height; z += STEP) for (let x = 0; x < width; x += STEP) {
    const right = Math.min(width, x + STEP), end = Math.min(height, z + STEP);
    const box = new THREE.Box3(new THREE.Vector3(x0 + x - .001, Infinity, z0 + z - .001), new THREE.Vector3(x0 + right + .001, -Infinity, z0 + end + .001));
    blocks.push({ x, z, right, end, box, visible: false });
  }
  const index = new THREE.BufferAttribute(new Uint32Array(width * height * 6), 1).setUsage(THREE.DynamicDrawUsage);
  g.setIndex(index);
  const clip = new THREE.Matrix4(), last = new THREE.Matrix4(), frustum = new THREE.Frustum();
  let dirty = true;
  function edited(left, top, right, bottom) {
    const p = g.attributes.position.array;
    for (let j = Math.floor(top / STEP); j <= Math.floor(bottom / STEP); j++) {
      for (let i = Math.floor(left / STEP); i <= Math.floor(right / STEP); i++) {
        const b = blocks[j * columns + i];
        let lo = Infinity, hi = -Infinity;
        for (let z = b.z; z < b.end; z++) {
          const end = (z * width + b.right) * 18;
          for (let k = (z * width + b.x) * 18 + 1; k < end; k += 3) {
            lo = Math.min(lo, p[k]); hi = Math.max(hi, p[k]);
          }
        }
        b.box.min.y = lo - .001; b.box.max.y = hi + .001; // leave a margin at clip planes
      }
    }
    dirty = true;
  }
  // three.js updates the element buffer after onBeforeRender, even on a
  // second pass. Reuse the selection until the camera or heights change.
  function select(renderer, scene, camera) {
    clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (!dirty && last.equals(clip)) return;
    dirty = false; last.copy(clip);
    frustum.setFromProjectionMatrix(clip);
    let changed = false;
    for (const b of blocks) {
      const visible = frustum.intersectsBox(b.box);
      if (visible !== b.visible) { b.visible = visible; changed = true; }
    }
    if (!changed) return;
    let n = 0;
    for (const b of blocks) if (b.visible) {
      for (let z = b.z; z < b.end; z++) {
        const end = (z * width + b.right) * 6;
        for (let k = (z * width + b.x) * 6; k < end; k++) index.array[n++] = k;
      }
    }
    g.setDrawRange(0, n);
    index.clearUpdateRanges();
    if (n) { index.addUpdateRange(0, n); index.needsUpdate = true; }
  }
  g.setDrawRange(0, 0);
  return { edited, select };
}
