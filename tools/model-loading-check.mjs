// node tools/model-loading-check.mjs
// The Blender models load as a farm needs them (js/render3d/models.js, 0080): each look of each animal, and each
// map's plants and buildings, uses only the models named for it, or the game would stop on one not yet loaded.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const M = await import('../js/render3d/models.js');
const { buildSpecies, faunaMaterial } = await import('../js/render3d/fauna.js');
const { drawLooks } = await import('../js/data/animals.js');
const { BIOMES, mapCatalog } = await import('../js/biome.js');
const { FLYWAY } = await import('../js/data/bird-passage.js').then(m => ({ FLYWAY: Object.values(m.PASSAGE_SPECIES || {}) }));

// the game's page can only have what models.js was asked for: nothing on the way to the first frame may import a model itself
const root = new URL('../', import.meta.url), seen = new Set(), data = [];
const walk = url => {
  if (seen.has(url.href)) return; seen.add(url.href);
  if (/-data\.js$|\/assets\//.test(url.href)) data.push(url.pathname.split('/').pop());
  for (const m of readFileSync(url, 'utf8').matchAll(/(?:^|[;\n])\s*(?:import|export)\s*(?:[\w*{}\s,$]+?\s*from\s*)?['"](\.[^'"]+)['"]/g)) walk(new URL(m[1], url));
};
walk(new URL('js/main.js', root));
assert.deepEqual(data.sort(), ['beaverdam-data.js', 'built-data.js', 'deadwood-data.js', 'fallstone-data.js', 'nests-data.js', 'rockpile-data.js'], 'only the models every map uses load with the code');
assert.match(readFileSync(new URL('index.html', root), 'utf8'), /<html[^>]*data-models="as-needed"/, 'the game page asks for models as needed');

const usedBy = new Set();
let looks = 0, sculpted = 0;
const check = (looksOf, where) => {
  const spare = new Set();
  for (const def of looksOf) checkLook(def, where, spare);
  assert.deepEqual([...spare], [], `${where}/${looksOf[0].key} waits for a model none of its looks use`);
};
const checkLook = (def, where, spare) => {
  const named = M.animalModels(def), used = M.recordUse(() => {
    for (const how of [{}, { far: true }, { close: true }]) { const { geo, motion } = buildSpecies(def, how); faunaMaterial(motion, geo).dispose(); geo.dispose(); }
  });
  assert.deepEqual([...used].filter(n => !named.includes(n)), [], `${where}/${def.key} uses a model animalModels doesn't name`);
  // (looks of one species share their files: a deer's doe and buck)
  for (const n of named) if (!used.has(n) && !usedBy.has(where + n)) spare.add(n);
  for (const n of used) { usedBy.add(where + n); spare.delete(n); }
  looks++; if (named.length) sculpted++;
};
const land = {};
for (const map of Object.keys(BIOMES)) {
  const catalog = mapCatalog(map);
  for (const def of catalog.animals) if (def) check(drawLooks(def), map);
  for (const v of catalog.definition.look?.pollinators || []) check([{ key: v.sprite.insectSculpt || v.sprite.kind, sprite: v.sprite }], map);
  land[map] = M.landModels(catalog).length;
  for (const p of catalog.plants) if (p?.look.model) assert.ok(M.landModels(catalog).includes(p.look.model), `${map}/${p.key}: no file for ${p.look.model}`);
}
for (const def of FLYWAY) check([def], 'passage');
assert.ok(looks > 150 && sculpted > 35, `${looks} looks, ${sculpted} sculpted`);
assert.ok(land.pnw > 30, 'the Northwest\'s plants and buildings');
assert.equal(M.model('no-such-model'), undefined);
console.log(`PASS ${looks} looks (${sculpted} sculpted) and the land of ${Object.keys(land).length} maps name the models they use: ${JSON.stringify(land)}`);
