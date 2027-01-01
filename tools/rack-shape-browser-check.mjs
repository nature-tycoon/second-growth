// nice -n 15 node tools/rack-shape-browser-check.mjs
// The production vertex shader shapes a bull's rack as rackPoint says (rack-shape.js), on the usual, close and far
// models, and moves nothing else on him; a cow's shader compiles and is left alone.
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { openBrowser } from './browser-session.mjs';
import { readFeet, vertexProbe } from './read-feet.mjs';
register('./three-loader.mjs', import.meta.url);
const { buildSpecies, faunaMaterial } = await import('../js/render3d/fauna.js');
const { createAnimals, maleLook } = await import('../js/data/animals.js');
const { distantElk } = await import('../js/render3d/animals/elk.js');
const { rackPoint, rackOf, RACK_PART } = await import('../js/render3d/animals/rack-shape.js');
const { packEar } = await import('../js/render3d/animals/individual.js');
const elk = createAnimals((await import('../js/data/animals-pnw.js')).default).animal.elk;
const browser = await openBrowser({ label: 'rack-shape' });
try {
  for (const def of [maleLook(elk), elk]) {
    const usual = buildSpecies(def);
    for (const [name, geo] of [['usual', usual.geo], ['close', buildSpecies(def, { close: true }).geo], ['far', distantElk(usual.geo, usual.motion.elk)]]) {
      const mo = usual.motion, { position: p, aSkin: k, aPart: part, aPivot: v, aExt: e } = geo.attributes, frames = Array.from(mo.elk.texture.image.data), ids = [];
      for (let i = 0; i < p.count; i++) if (i % (part.getX(i) === RACK_PART ? 7 : 23) === 0) ids.push(i);
      const numbers = [0, 1200, -1200, 1, -3, 343, 517, -866], samples = numbers.flatMap(n => ids.map(i => [part.getX(i), v.getX(i), v.getY(i), v.getZ(i), p.getX(i), p.getY(i), p.getZ(i), e.getX(i), e.getY(i), e.getZ(i), 0, 0, 0, 0, k.getX(i), k.getY(i), k.getZ(i), k.getW(i), 0, packEar(0, n), 0, 0]));
      const read = async axes => { const { source, uniforms } = vertexProbe(faunaMaterial(mo, geo), axes); return browser.evaluate('(' + readFeet + ')(' + JSON.stringify({ source, uniforms, samples, frames }) + ')'); };
      const xy = await read('xy'), xz = await read('xz');
      let off = 0, moved = 0, other = 0, points = 0;
      numbers.forEach((n, f) => ids.forEach((i, j) => {
        const at = f * ids.length + j, got = [xy[2 * at], xy[2 * at + 1], xz[2 * at + 1]], rest = [p.getX(i), p.getY(i), p.getZ(i)];
        const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
        if (part.getX(i) === RACK_PART) { points++; off = Math.max(off, far(got, rackPoint(mo.elk.unit, ...rest, rackOf(n)))); moved = Math.max(moved, far(got, rest)); } else other = Math.max(other, far(got, rest));
      }));
      console.log(`${def.key} ${name}: ${points} rack points within ${off.toFixed(4)} units of the sums, moved up to ${moved.toFixed(1)}; the rest of him ${other.toFixed(4)}`);
      assert.ok(off < 0.01 && other < 0.01); assert.equal(points > 0, def !== elk); if (points) assert.ok(moved > 3);
    }
  }
  console.log('rack shape browser check passed');
} finally { await browser.close(); }
