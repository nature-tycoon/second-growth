// Exercise the shipped meshes and animation data without the local studio exports.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const { createAnimals, maleLook } = await import('../js/data/animals.js');
const { ANTLER_LOOKS } = await import('../js/data/antler-year.js');
const { buildSpecies } = await import('../js/render3d/animals/animal-model.js');
const { distantElk } = await import('../js/render3d/animals/elk.js');
const { default: build } = await import('../js/data/animals-pnw.js');
const cow = createAnimals(build).animals.find(d => d.sprite.elkSculpt);
const bull = maleLook(cow);
const rigs = new Map();
for (const stage of ['cow', 'hard', 'bare', 'v1', 'v2', 'v3']) {
  const def = stage === 'cow' ? cow : { ...bull, sprite: { ...bull.sprite, ...ANTLER_LOOKS[stage] } };
  const { geo, motion } = buildSpecies(def);
  const sex = stage === 'cow' ? 'female' : 'male';
  const rig = motion.elk;
  if (!rigs.has(sex)) rigs.set(sex, rig);
  assert.equal(rigs.get(sex), rig);
  assert.equal(rig.texture.image.height, 81 * (sex === 'female' ? 2 : 3));
  const caps = stage === 'cow' ? [2800,4000,10600] : [4000,5300,14000];
  const levels = [distantElk(geo, rig), geo, buildSpecies(def, { close: true }).geo];
  for (const [i, g] of levels.entries()) {
    const level = ['Far','Usual','Elk'][i];
    const key = stage + '-' + level;
    assert.equal(g.userData.elkStage, stage);
    assert.equal(g.userData.level, level);
    assert.ok(g.index.count > 0 && g.index.count <= 3 * caps[i], key);
    const { position, aSkin, uv } = g.attributes;
    assert.equal(uv.count, position.count);
    assert.equal(aSkin.count, position.count);
    assert.ok(g.index.array.every(n => n < position.count), key);
    for (let j = 0; j < aSkin.array.length; j += 4) {
      let sum = 0;
      for (const code of aSkin.array.subarray(j,j+4)) {
        assert.ok((code >> 8) < rig.bind.length, key);
        sum += code & 255;
      }
      assert.equal(sum, 255, key);
    }
    const coat = readFileSync(new URL('../assets/elk/' + key + '.webp', import.meta.url));
    assert.equal(coat.toString('ascii', 8, 12), 'WEBP', key);
    g.dispose();
  }
}
console.log('PASS 18 shipped elk models and coats, two shared rigs, weights and triangle limits');
