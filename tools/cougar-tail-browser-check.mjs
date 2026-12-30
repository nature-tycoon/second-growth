// The tail swings over two strides. Test the production mesh for tail/leg triangle
// crossings and stretching at its attachment, including the seam between part IDs.
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { openBrowser } from './browser-session.mjs';
import { readFeet, vertexProbe } from './read-feet.mjs';
import { Box3, Ray, Vector3 } from '../vendor/three/three.module.js';
register('./three-loader.mjs', import.meta.url);
const { buildSpecies, faunaMaterial } = await import('../js/render3d/fauna.js');
const { createAnimals } = await import('../js/data/animals.js');
const def = createAnimals((await import('../js/data/animals-pnw.js')).default, 'pnw').animals.find(d => d.key === 'cougar');
const ray = new Ray(), hit = new Vector3();
function crosses(a, b) {
  for (let k = 0; k < 3; k++) {
    ray.origin.copy(a[k]);
    ray.direction.subVectors(a[(k + 1) % 3], a[k]);
    if (ray.intersectTriangle(...b, false, hit) && hit.distanceToSquared(ray.origin) < ray.direction.lengthSq()) return true;
  }
  return false;
}
const browser = await openBrowser({ label: 'cougar-tail' });
try {
  for (const close of [true, false]) {
    const { geo, motion } = buildSpecies(def, { close }), mat = faunaMaterial(motion);
    const { position, aPart, aPivot, aExt } = geo.attributes;
    const scale = 343 / motion.len, ids = [], faces = [[], [], []], seam = [], local = new Map();
    function index(i) {
      if (!local.has(i)) { local.set(i, ids.length); ids.push(i); }
      return local.get(i);
    }
    for (let i = 0; i < geo.index.count; i += 3) {
      const tri = [0, 1, 2].map(k => geo.index.getX(i + k));
      const parts = tri.map(j => aPart.getX(j));
      if (parts.includes(5)) {
        for (let k = 0; k < 3; k++) {
          const a = tri[k], b = tri[(k + 1) % 3];
          if (aPart.getX(a) !== aPart.getX(b)) seam.push([index(a), index(b)]);
        }
        faces[0].push(tri.map(index));
      } else if (parts.includes(3) || parts.includes(4)) {
        faces[parts.includes(3) ? 1 : 2].push(tri.map(index));
      }
    }
    const rest = ids.map(i => new Vector3().fromBufferAttribute(position, i).multiplyScalar(scale));
    const counts = [0, 0], peaks = [0, 0], steps = 48;
    let stretch = 1;
    for (let start = 0; start < steps; start += 8) {
      const samples = Array.from({ length: 8 }, (_, t) => ids.map(i => [aPart.getX(i),
        ...[aPivot, position, aExt].flatMap(attr => [attr.getX(i), attr.getY(i), attr.getZ(i)]),
        (start + t) * Math.PI / 12, 1, 0, 0])).flat();
      const probe = async axes => {
        const { source, uniforms } = vertexProbe(mat, axes);
        return browser.evaluate('(' + readFeet + ')(' + JSON.stringify({ source, uniforms, samples }) + ')');
      };
      const xy = await probe('xy'), xz = await probe('xz');
      for (let t = 0; t < 8; t++) {
        const p = ids.map((_, k) => {
          const i = 2 * (t * ids.length + k);
          return new Vector3(xy[i], xy[i + 1], xz[i + 1]).multiplyScalar(scale);
        });
        for (const [i, j] of seam) {
          const length = rest[i].distanceTo(rest[j]);
          if (length > 1) stretch = Math.max(stretch, p[i].distanceTo(p[j]) / length);
        }
        const [tail, ...legs] = faces.map(group => group.map(f => {
          const tri = f.map(i => p[i]);
          return { tri, bounds: new Box3().setFromPoints(tri) };
        }));
        for (const [side, leg] of legs.entries()) {
          const box = leg.reduce((b, f) => b.union(f.bounds), new Box3());
          let n = 0;
          for (const a of tail) if (box.intersectsBox(a.bounds)) for (const b of leg) {
            if (a.bounds.intersectsBox(b.bounds) && !a.tri.some(v => b.tri.includes(v)) &&
                (crosses(a.tri, b.tri) || crosses(b.tri, a.tri))) n++;
          }
          if (n) counts[side]++;
          peaks[side] = Math.max(peaks[side], n);
        }
      }
    }
    const label = close ? 'close' : 'detail';
    assert.ok(faces.every(group => group.length > 0) && seam.length, 'missing leg or tail geometry');
    assert.deepEqual(counts, [0, 0], label + ' tail crossed hind legs, peak triangle pairs ' + peaks);
    assert.ok(stretch < 2, label + ' tail attachment stretched ' + stretch);
    console.log(label, steps, 'poses clear on both sides, maximum seam stretch', stretch.toFixed(3));
    mat.dispose(); geo.dispose();
  }
} finally { await browser.close(); }
