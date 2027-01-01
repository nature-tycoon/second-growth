// node tools/animal-variety-check.mjs
// Grown animals that differ from one another (decision 0092): sizes and coats stay in range, spread over the
// range, last for life, and the coat's slot never disturbs the ears it rides with.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const { individualScale, coatShade, packEar } = await import('../js/render3d/animals/individual.js');
const { ANIMALS, loadAnimals, drawLooks } = await import('../js/data/animals.js');
const { buildSpecies, faunaMaterial, Fauna } = await import('../js/render3d/fauna.js');
const { EAR_POSES } = await import('../js/render3d/animals/ear-mood.js');
const { trait } = await import('../js/data/animal-kinds.js');
const THREE = await import('three');
const load = async map => loadAnimals((await import(`../js/data/animals-${map}.js`)).default);
await load('pnw');
const elk = ANIMALS.find(d => d?.key === 'elk'), ids = Array.from({ length: 600 }, (_, i) => i + 1);

const sizes = ids.map(id => individualScale(elk, id)), mean = sizes.reduce((a, b) => a + b) / sizes.length;
assert.ok(Math.min(...sizes) >= 0.95 && Math.max(...sizes) <= 1.05, 'sizes stay within 5%');
assert.ok(Math.max(...sizes) - Math.min(...sizes) > 0.09 && Math.abs(mean - 1) < 0.006, `sizes fill the range about the usual size: ${mean}`);
// (ids run on through a litter or a herd set down together: neighbours must still differ)
let same = 0;
for (let i = 7; i < 600; i += 7) if (new Set(ids.slice(i - 7, i).map(id => coatShade(elk, id))).size < 4) same++;
assert.equal(same, 0, 'every herd of seven has at least four coats');
assert.equal(new Set(ids.map(id => coatShade(elk, id))).size, 49, 'every shade turns up');
for (const look of drawLooks(elk)) assert.ok(ids.every(id => individualScale(look, id) === individualScale(elk, id) && coatShade(look, id) === coatShade(elk, id)), 'the same animal as a calf, a cow or a bull in any antlers');

// the slot, read back as the shader does (SHADE_VERTEX, earTurn)
for (let id = 1; id < 200; id++) for (const [back] of Object.values(EAR_POSES)) {
  const shade = coatShade(elk, id), x = Math.fround(packEar(back, shade)), n = Math.floor(x * 0.25 + 0.5), warm = Math.floor((n + 3) / 7);
  assert.equal(n, shade); assert.ok(Math.abs(x - 4 * n - back) < 1e-5, 'the ear keeps its pose');
  assert.ok(Math.abs(warm) <= 3 && Math.abs(n - 7 * warm) <= 3, 'both steps come back in range');
}
// drawn: one pool and one draw for the whole herd, within the attributes every graphics chip allows
const fauna = new Fauna(new THREE.Scene()); fauna.begin();
for (let id = 1; id <= 12; id++) fauna.add(elk, id, 0, 0, 0, individualScale(elk, id), 0, 0, 0, 0, 0, 0, null, false, null, [0.3, 0, 0], 0, coatShade(elk, id));
const pool = fauna.pool(elk); assert.equal(pool.count, 12);
assert.ok(new Set(Array.from({ length: 12 }, (_, i) => pool.ears.array[i * 4])).size > 5, 'the herd carries its coats');
const slots = Object.values(pool.geo.attributes).length + 4; assert.ok(slots <= 16, `${slots} attribute slots`);
// a coat shade reaches the screen only on the elk's shader
let varied = 0;
for (const map of ['pnw', 'atlanta', 'amazon', 'serengeti', 'sumatra', 'chinandega', 'reef', 'weald']) { await load(map); for (const d of ANIMALS) if (d?.varies) {
  varied++; const mo = buildSpecies(d).motion;
  assert.ok(!d.varies.coat || mo.elk, `${d.key}: its model can't draw a coat shade yet`);
  assert.ok(Math.max(...Object.values(EAR_POSES).map(([b]) => Math.abs(b))) * (trait(d, 'earMood') ?? 1) < 2, `${d.key}: its ears fit the slot`);
} }
assert.equal(individualScale({ sprite: {} }, 5), 1); assert.equal(coatShade({ sprite: {} }, 5), 0);
console.log(`PASS ${varied} varied species: sizes ${Math.min(...sizes).toFixed(3)} to ${Math.max(...sizes).toFixed(3)}, 49 coats, ears untouched, ${slots} attribute slots`);
