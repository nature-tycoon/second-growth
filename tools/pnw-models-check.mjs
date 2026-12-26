// Check the instanced pools used in play. An isolated builder can pass even
// when a distant animal falls back to the wrong skin or material.
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { existsSync } from 'node:fs';
register('./three-loader.mjs', import.meta.url);
const { Scene } = await import('three');
const { P } = await import('../js/render3d/animals/model-core.js');
const { Fauna } = await import('../js/render3d/animals/animal-pools.js');
const { createAnimals } = await import('../js/data/animals.js');
const { animal } = createAnimals((await import('../js/data/animals-pnw.js')).default, 'pnw');
const { PASSAGE_SPECIES } = await import('../js/data/bird-passage.js');
const fauna = new Fauna(new Scene());
const caps = {
  otter: [4600, 14600, 35900],
  bear: [2452, 2926, 7818],
  beaver: [2700, 3700, 9100],
  bobcat: [4704, 7460, 19049],
  cougar: [1800, 6600, 20000],
  coyote: [2975, 4652, 12753],
  vole: [1300, 1650, 4900],
  rabbit: [1900, 2450, 6950],
  raccoon: [4000, 8000, 18000],
  turtle: [1250, 1800, 5000],
  cutthroat: [700, 1500, 4500],
  coho: [700, 1500, 4500],
  treefrog: [600, 1400, 4200],
  redlegged: [600, 1400, 4200],
  newt: [600, 1400, 4200],
  gartersnake: [600, 1400, 4200],
  bat: [600, 1500, 4400],
  robin: [1600, 3000, 7400],
  thrush: [1600, 3000, 7400],
  wren: [1600, 3000, 7400],
  meadowlark: [1600, 3000, 7400],
  dipper: [1600, 3000, 7400],
  jay: [1700, 3200, 7600],
  crow: [1700, 3200, 7600],
  woodpecker: [1700, 3200, 7600],
  mallard: [1500, 3100, 7600],
  woodduck: [1500, 3100, 7600],
  heron: [1700, 3200, 7600],
  kingfisher: [1700, 3200, 7600],
  hawk: [1700, 3200, 7600],
  eagle: [1700, 3200, 7600],
  owl: [1700, 3200, 7600],
  hummingbird: [1200, 2400, 6400],
  canada_goose: [1700, 3200, 7600], // (only flies over, on every map)
  barn_swallow: [1500, 3000, 7200], // (only flies over, on every map)
};
const programs = new Set();
for (const [key, limits] of Object.entries(caps)) {
  const pool = fauna.pool(animal[key] || PASSAGE_SPECIES[key]);
  const levels = [pool.distant(), pool, pool.closeUp()];
  for (const [i, { geo, motion, mat }] of levels.entries()) {
    const level = ['Far', 'Usual', 'Close'][i], id = key + '/' + level;
    const { position, uv, aBones } = geo.attributes;
    assert.equal(motion, pool.motion, id);
    assert.ok(geo.index.count > 0 && geo.index.count <= 3 * limits[i], id);
    assert.ok(geo.index.array.every(n => n < position.count), id);
    if (motion.otterReady || motion.raccoonSkin) {
      const { aExt, aExtN } = geo.attributes;
      assert.ok(aExt.array.every(Number.isFinite) && aExtN.array.every(Number.isFinite), id);
      let drop = 0;
      for (let j = 0; j < position.count; j++) {
        if (position.getX(j) > motion.len * .5)
          drop = Math.max(drop, position.getY(j) - aExt.getY(j));
      }
      assert.ok(drop > motion.len * .3, id + ' missing muzzle reach');
    }
    if (motion.beaverSkin) {
      // Below the wrist, every front toe must ride the same leg as its paw.
      const { aPart } = geo.attributes, paws = new Set();
      for (let j = 0; j < position.count; j++) {
        if (position.getX(j) <= 0 || position.getY(j) > motion.sink * 0.15) continue;
        const leg = position.getZ(j) > 0 ? P.LEG_FL : P.LEG_FR;
        assert.equal(aPart.getX(j), leg, id + ' detached front toe');
        paws.add(leg);
      }
      assert.equal(paws.size, 2, id + ' missing front paw');
    }
    if (motion.raccoonSkin) {
      // Every paw planted while it drinks, and held whole by its own leg while it walks.
      const { aExt, aPart, aPivot } = geo.attributes, paws = new Set();
      let firm = 0;
      for (let j = 0; j < position.count; j++) firm = Math.max(firm, Math.abs(aPivot.getZ(j)));
      for (let j = 0; j < position.count; j++) {
        const leg = aPart.getX(j);
        if (position.getY(j) > motion.len * .035 || leg === P.TAIL) continue;
        assert.ok(leg >= P.LEG_FL && leg <= P.LEG_BR, id + ' paw off its leg');
        assert.ok(Math.abs(aPivot.getZ(j)) > firm * .97, id + ' loose paw');
        assert.ok(Math.abs(aExt.getY(j) - position.getY(j)) < motion.len * .012, id + ' paw lifts to drink');
        paws.add(leg);
      }
      assert.equal(paws.size, 4, id + ' missing paw');
    }
    if (motion.townsendSkin || motion.rabbitSkin || motion.pondSkin || motion.troutSkin || motion.frogSkin || motion.birdSkin) {
      // Coat at the vertices, no atlas. Its own skin at each level, never a simplified stand-in.
      const { aExt, aExtN, color } = geo.attributes;
      assert.ok(geo.index.count > 3 * limits[i] * .9, id + ' not its own mesh');
      if (motion.frogSkin && motion.kicks) {
        // Sitting with every hand and foot down, each held whole by its own leg, so a leap or a kick never tears one.
        const { aPart } = geo.attributes, down = new Set();
        for (let j = 0; j < position.count; j++) {
          if (position.getY(j) > motion.len * .025) continue;
          const leg = aPart.getX(j), side = position.getZ(j) > 0 ? 1 : 0, share = aExt.getX(j);
          assert.ok(leg >= P.LEG_FL && leg <= P.LEG_BR && leg % 2 === side, id + ' foot off its leg');
          assert.ok(leg < P.LEG_BL ? share < -.95 : share > .95 && aExt.getY(j) > .95, id + ' loose foot');
          down.add(leg);
        }
        assert.equal(down.size, 4, id + ' missing foot');
      }
      for (const a of [aExt, aExtN, color]) assert.ok(a.count === position.count && a.array.every(Number.isFinite), id);
      continue;
    }
    if (motion.cougarSkin) {
      assert.equal(aBones.count, position.count, id);
      assert.equal(geo.userData.cougarAtlas, i === 2, id);
      if (i < 2) continue; // Distant coats are sampled at the vertices.
      assert.ok(existsSync(new URL('../assets/cougar/Close.webp', import.meta.url)));
    } else {
      assert.equal(geo.userData[key + 'Level'], level, id);
      assert.ok(existsSync(new URL('../assets/' + id + (['bear', 'bobcat'].includes(key) ? '.webp' : '.png'), import.meta.url)), id);
    }
    assert.equal(uv.count, position.count, id);
    if (i !== 1) assert.notEqual(mat, pool.mat, id);
  }
  programs.add(pool.mat.customProgramCacheKey());
}
assert.equal(programs.size, Object.keys(caps).length, 'Distinct motion shaders must not collide');
console.log('PASS ' + 3 * Object.keys(caps).length + ' PNW pool meshes, matching coats, shader variants and triangle limits');
