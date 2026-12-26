// The sculpted brush rabbit grazes with its own motion, not the shared neck dip (muzzle-reach-check): with the
// head down its muzzle meets the grass, its ears stay clear, its soles stay put and its skin doesn't tear.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const { buildSpecies } = await import('../js/render3d/animals/animal-model.js');
const { grazePoint } = await import('../js/render3d/animals/brush-rabbit.js');
const { createAnimals } = await import('../js/data/animals.js');
const def = createAnimals((await import('../js/data/animals-pnw.js')).default, 'pnw').animal.rabbit;
const usual = buildSpecies(def).motion;
assert.ok(usual.rabbitSkin && !usual.dip && usual.ears, 'its own motion, ears by mood');
for (const [lod, o] of Object.entries({ far: { far: true }, usual: {}, close: { close: true } })) {
  const { geo } = buildSpecies(def, o), { position: p, aPart, aExt } = geo.attributes, ears = geo.userData.ears;
  assert.equal(ears.length, 2, lod + ': two ears, each one run of points');
  const isEar = i => ears.some(([a, b]) => i >= a && i < b), rest = [], down = [];
  for (let i = 0; i < p.count; i++) { rest.push([p.getX(i), p.getY(i), p.getZ(i)]); down.push(grazePoint(rest[i], aPart.getX(i), isEar(i) ? 1 : aExt.getX(i), usual.head)); }
  const low = f => Math.min(...down.filter((_, i) => f(i)).map(q => q[1])) / usual.len;
  const muzzle = low(i => aPart.getX(i) === 8 && !isEar(i)), body = low(i => aPart.getX(i) === 0), ear = low(isEar);
  let slide = 0, stretch = 0, at = '';
  rest.forEach((q, i) => { if (q[1] < 0.35 && aPart.getX(i) >= 1 && aPart.getX(i) <= 4) slide = Math.max(slide, Math.hypot(...q.map((v, k) => v - down[i][k]))); });
  const ix = geo.index, d = (s, i, j) => Math.hypot(...s[i].map((v, k) => v - s[j][k]));
  for (let t = 0; t < ix.count; t += 3) for (let k = 0; k < 3; k++) { const i = ix.getX(t + k), j = ix.getX(t + (k + 1) % 3), r = d(rest, i, j); if (r > 0.05 && d(down, i, j) / r > stretch) { stretch = d(down, i, j) / r; at = rest[i].map(v => v.toFixed(1)).join(' '); } }
  console.log(lod, { muzzle: +muzzle.toFixed(3), body: +body.toFixed(3), ear: +ear.toFixed(3), slide: +slide.toFixed(3), stretch: +stretch.toFixed(2), at });
  assert.ok(Math.abs(muzzle) < 0.03, lod + ': the muzzle meets the grass');
  assert.ok(body > -0.005 && ear > 0.1, lod + ': the belly and ears clear the ground');
  assert.ok(slide < 0.1, lod + ': the soles stay put');
  assert.ok(stretch < 4, lod + ': no torn skin at ' + at);
}
console.log('PASS brush rabbit grazing at all three distances');
