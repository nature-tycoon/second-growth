// Exercise the shipped meshes and animation data without the local studio exports.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const { createAnimals, maleLook } = await import('../js/data/animals.js');
const { ANTLER_LOOKS } = await import('../js/data/antler-year.js');
const { buildSpecies } = await import('../js/render3d/animals/animal-model.js');
const { distantElk, elkUniforms } = await import('../js/render3d/animals/elk.js');
const { default: build } = await import('../js/data/animals-pnw.js');
const { gait } = await import('../js/render3d/actors-ground.js');
const animals = createAnimals(build).animals;
function check(cow, prefix) {
  const deer = !!cow.sprite.blacktail;
  const bull = maleLook(cow);
  const rigs = new Map();
  for (const stage of ['cow', 'hard', 'bare', 'v1', 'v2', 'v3']) {
    const def = stage === 'cow' ? cow : { ...bull, sprite: { ...bull.sprite, ...ANTLER_LOOKS[stage] } };
    const { geo, motion } = buildSpecies(def);
    const sex = stage === 'cow' ? 'female' : 'male';
    const rig = motion.elk;
    if (!rigs.has(sex)) {
      rigs.set(sex, rig);
      const advance = run => {
        const st = { gait: 1, legPhase: 0, fly: 0 };
        gait({ game: { speed: 1 }, a: { phase: 0, run }, def, st, mo: motion,
          k: 1, sc: 1, dx: rig.unit * .096 * run, dz: 0, moving: true });
        return st.legPhase / (2 * Math.PI);
      };
      assert.ok(Math.abs(advance(1) - .1) < 1e-6);
      if (deer) {
        assert.ok(advance(1.5) > advance(1), 'running must cycle faster than walking');
        // First rear ankle during support, ten frames into the 80-frame bound.
        const x = frame => rig.texture.image.data[(81 + frame) * 64 + 5 * 4 + 2];
        assert.ok(Math.abs((x(0) - x(10)) * 8 * advance(2) - rig.unit * .192) < .01);
      } else assert.equal(rig.runStride, 2.60);
    }
    assert.equal(rigs.get(sex), rig);
    assert.equal(rig.texture.image.height, 81 * (deer || sex === 'female' ? 2 : 3));
    if (deer) {
      assert.equal(motion.bob, 0); // Rise is already baked into the gait.
      assert.ok(motion.dip.crop.table.at(-1)[0] < motion.dip.table.at(-1)[0]);
    }
    const caps = deer ? [3150,4440,11600] : stage === 'cow' ? [2800,4000,10600] : [4000,5300,14000];
    const levels = [distantElk(geo, rig), geo, buildSpecies(def, { close: true }).geo];
    for (const [i, g] of levels.entries()) {
      const level = ['Far','Usual','Elk'][i];
      const key = prefix + stage + '-' + level;
      assert.equal(g.userData.elkStage, prefix + stage);
      if (deer) {
        const { btParams, btFold } = elkUniforms(rig, g);
        const count = btParams.value.y;
        assert.ok(count > 0 && count <= g.attributes.position.count, key);
        assert.equal(btFold.value.image.height, Math.ceil(count / 128), key);
      }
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
}
check(animals.find(d => d.sprite.elkSculpt), '');
check(animals.find(d => d.sprite.blacktail), 'bt');
console.log('PASS 36 elk and deer models and coats, shared rigs, deer folds, weights and triangle limits');
