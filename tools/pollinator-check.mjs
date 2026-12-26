// The bees and butterflies at the flowers (render3d/pollinators.js): each map's list resolves to
// insect models that build, at the wildlife's scale. Run: node tools/pollinator-check.mjs
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const { loadAnimals, ANIMAL } = await import('../js/data/animals.js');
const { buildSpecies } = await import('../js/render3d/fauna.js');
const { adultAnimalScale } = await import('../js/render3d/animal-scale.js');
const { wingPattern } = await import('../js/render3d/animals/winged-animals.js');
const PATTERNS = ['veined', 'barred', 'toothed', 'eyed', 'plain'];
// Every butterfly is drawn with a painter it names (sprite.wings, or the older flags): none falls back
// to another species' pattern, the way the purple emperor and the peacock once came out as monarchs.
const checkWings = (sprite, where) => {
  if (sprite?.kind !== 'butterfly') return;
  assert.ok(PATTERNS.includes(wingPattern(sprite)), `${where}: unknown wing pattern ${sprite.wings}`);
  assert.ok(wingPattern(sprite) !== 'veined' || sprite.wings === 'veined', `${where}: a monarch's pattern only if it says so`);
};
let n = 0;
for (const map of ['pnw', 'atlanta', 'amazon', 'reef', 'sumatra', 'chinandega', 'serengeti', 'weald']) {
  const def = (await import(`../js/maps/${map}.js`)).default;
  const animals = (await import(`../js/data/animals-${map}.js`)).default;
  loadAnimals(animals);
  for (const a of Object.values(ANIMAL)) checkWings(a.sprite, `${map}: ${a.key}`);
  const list = def.look.ambience?.pollinators || [];
  if (map === 'reef') { assert.equal(list.length, 0, 'no bees under the sea'); continue; }
  assert.ok(list.some(e => (e.sprite || ANIMAL[e.animal]?.sprite)?.kind === 'bee'), `${map}: a bee`);
  assert.ok(list.some(e => (e.sprite || ANIMAL[e.animal]?.sprite)?.kind === 'butterfly'), `${map}: a butterfly`);
  for (const e of list) {
    const sprite = e.animal ? ANIMAL[e.animal]?.sprite : e.sprite;
    assert.ok(sprite, `${map}: ${e.animal} is one of the map's animals`);
    assert.ok(['bee', 'butterfly'].includes(sprite.kind), `${map}: insects only`);
    checkWings(sprite, `${map}: a pollinator`);
    const { geo } = buildSpecies({ key: 'p', sprite });
    geo.computeBoundingBox();
    const span = Math.max(geo.boundingBox.max.x - geo.boundingBox.min.x, geo.boundingBox.max.z - geo.boundingBox.min.z) * adultAnimalScale(sprite);
    assert.ok(span > 0.03 && span < 0.25, `${map}: ${sprite.kind} ${span.toFixed(3)} tiles across`);
    geo.dispose(); n++;
  }
}
// The sculpted insects (sprite.insectSculpt, tools/insects-studio): each level under what the old model drew there, wings mirrored
// about the body, spread flat in aExt, and (a butterfly's) closed up over the back at rest without passing through each other.
const CAPS = { swallowtail: [5151, 6040, 6936], mourningcloak: [4587, 5420, 6316], yellowfacedbee: [1348, 1480, 3872] };
const { default: data } = await import('../js/render3d/animals/sculpted-insects-data.js');
const sculpted = (await import('../js/maps/pnw.js')).default.look.ambience.pollinators.map(e => e.sprite).filter(s => s?.insectSculpt);
assert.deepEqual(sculpted.map(s => s.insectSculpt).sort(), Object.keys(data).sort(), 'every sculpted insect is used, and every one used exists');
for (const s of sculpted) for (const [level, o] of [{ far: true }, {}, { close: true }].entries()) {
  const { geo, motion } = buildSpecies({ key: 'p', sprite: s }, o), { position: p, aExt: e, aPart: part } = geo.attributes, where = `${s.insectSculpt} level ${level}`;
  assert.ok(motion.ownLevels, `${where}: brings its own levels`);
  assert.ok(geo.index.count / 3 <= CAPS[s.insectSculpt][level], `${where}: ${geo.index.count / 3} triangles`);
  let left = 0, right = 0, spread = 0, tall = 0, crossed = 0;
  for (let i = 0; i < p.count; i++) {
    const side = part.getX(i) === 6 ? 1 : part.getX(i) === 7 ? -1 : 0; if (!side) continue;
    side > 0 ? left++ : right++; spread = Math.max(spread, side * e.getZ(i)); tall = Math.max(tall, p.getY(i) - e.getY(i));
    if (side * p.getZ(i) < -0.05) crossed++;
  }
  assert.ok(left && left === right, `${where}: a wing on each side`);
  if (!data[s.insectSculpt].flat) { assert.ok(tall > spread * 0.7, `${where}: wings close up over the back`); assert.equal(crossed, 0, `${where}: closed wings stay on their own side`); }
  geo.dispose();
}
console.log(`${n} pollinators on 7 maps build at the wildlife's scale.`);
