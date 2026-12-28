// node tools/snow-cover-check.mjs
// Exercise the real patch, winter canopy, save and uniform paths without a GPU.
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { Game } from '../js/game.js';
import { T } from '../js/config.js';
import { updateCanopy } from '../js/sim/environment.js';
register('./three-loader.mjs', import.meta.url);
const THREE = await import('three');
const { Terrain } = await import('../js/render3d/terrain.js');
const { snow, updateSnow, SNOW_GLSL } = await import('../js/render3d/snow.js');

globalThis.document = { createElement: () => ({
  getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} })
}) };
const atlas = { tex: null, uv: {}, slot: {} };
for (const t of Object.values(T)) atlas.uv[t + '|0|0'] = [0, 0, 1, 1];

const game = new Game();
game.newGame(1987, 'free', 'standard', 'pnw', 333);
game.day = 5;
const w = game.world, fir = game.catalog.plants.find(p => p?.key === 'fir').id;
const terrain = new Terrain(new THREE.Scene(), atlas);
const site = (x, z) => {
  const k = (z - terrain.Y0) * terrain.TW + x - terrain.X0;
  return [terrain.snowT[k * 2], terrain.snowT[k * 2 + 1]];
};
const patch = { x0: 55, y0: 42, x1: 60, y1: 47 };
function trees(id) {
  for (let z = 42; z <= 47; z++) for (let x = 55; x <= 60; x++) {
    const i = w.idx(x, z);
    w.tree[i] = id; w.treeG[i] = id ? 1 : 0;
  }
  updateCanopy(w, game.month);
}
for (let z = 38; z <= 52; z++) for (let x = 50; x <= 80; x++) {
  const i = w.idx(x, z);
  w.terrain[i] = T.PASTURE; w.tree[i] = 0;
  w.setVert(x, z, 5);
}
trees(0);
terrain.setWorld(w, game.border);
terrain.updateSurface(game);
const open = site(65, 44);
assert.ok(open[0] >= 240);
for (let z = 40; z <= 50; z++) for (let x = 52; x <= 78; x++) assert.deepEqual(site(x, z), open);
assert.match(SNOW_GLSL, /mix\(1\.0, left, uThaw\)/, 'fresh cover independent of edge noise');

trees(fir);
terrain.updateSurface(game, patch);
const forest = site(57, 44);
assert.ok(forest[0] < .55 * open[0], 'evergreen interception');
w.tree[w.idx(57, 44)] = 0;
updateCanopy(w, game.month);
terrain.updateSurface(game, patch);
const gap = site(57, 44);
assert.ok(gap[0] > forest[0] && gap[1] < open[1], 'shaded gap accumulates and holds snow');
trees(0);
terrain.updateSurface(game, patch);
assert.deepEqual(site(57, 44), open, 'cutting clears interception');

// One ridge. Its two faces have identical peak heights.
for (let z = 42; z <= 48; z++) for (let x = 56; x <= 59; x++) w.setVert(x, z, 8 - Math.abs(z - 45));
terrain.reshape();
terrain.updateSurface(game, patch);
const north = site(57, 44), south = site(57, 45);
// The green byte is the midpoint of the fade as pack falls from 1 to 0.
assert.ok(forest[1] > south[1] && south[1] > open[1] && open[1] > north[1]);
const partial = terrain.snowT.slice();
terrain.updateHeights(); terrain.updateSurface(game);
assert.deepEqual(partial, terrain.snowT, 'reshaped patch matches full repaint');

game.snow = .22; game.weather = 'snow';
updateSnow(game, 0);
assert.equal(snow.uThaw.value, 0);
game.snow = .16; game.weather = 'clear';
assert.ok(game.restoreSave(game.saveData()));
updateSnow(game, 0);
assert.equal(snow.uSnow.value, .16);
assert.equal(snow.uThaw.value, 1);
game.snow = .38; game.weather = 'snow';
updateSnow(game, 1 / 60);
assert.ok(snow.uThaw.value > .95 && snow.uThaw.value < 1);
assert.ok(snow.uSnow.value > .16 && snow.uSnow.value < .18);
for (let j = 0; j < 180; j++) updateSnow(game, .05);
assert.ok(snow.uThaw.value < .001 && snow.uSnow.value > .379);
assert.equal(game.snow, .38);
game.weather = 'clear'; game.snow = .12;
for (let j = 0; j < 180; j++) updateSnow(game, .05);
game.snow = 0;
for (let j = 0; j < 180; j++) {
  updateSnow(game, .05);
  if (snow.uSnow.value > .01) assert.ok(snow.uThaw.value > .999, 'no flash of fresh snow at the end of thaw');
}
assert.equal(snow.uThaw.value, 0);
game.weather = 'snow'; game.snow = .22;
updateSnow(game, 1 / 60);
assert.equal(snow.uThaw.value, 0, 'a new storm starts evenly');
// Both cached programs share Three's last uniform table. Cross both thresholds and
// check that switching back after a thaw still leaves the lens and snow wired up.
const { createPlantMaterials } = await import('../js/render3d/plant-materials.js');
const { focus } = await import('../js/render3d/focus.js');
const plants = createPlantMaterials({ value: 0 });
assert.notEqual(plants.grass.customProgramCacheKey(), plants.tallGrass.customProgramCacheKey());
for (const key of ['foliage', 'shrubs', 'grass', 'tallGrass', 'small', 'bark']) {
  const mat = plants[key];
  for (const [pack, lens, plain] of [[0, 0, true], [.011, 0, false], [.01, 0, true], [0, .002, false], [0, 0, true]]) {
    snow.uSnow.value = pack;
    focus.uFocusAmt.value = lens;
    mat.onBeforeRender();
    const version = mat.version;
    mat.onBeforeRender();
    assert.equal(mat.version, version, key + ' invalidated every draw');
    const shader = { ...THREE.ShaderLib.lambert, uniforms: {} };
    mat.onBeforeCompile(shader);
    assert.equal(shader.fragmentShader.includes('focusWall'), !plain, key);
    assert.equal(shader.fragmentShader.includes('snowSiteAt'), !plain, key);
    assert.equal(shader.uniforms.uFocusAmt, focus.uFocusAmt);
    assert.equal(shader.uniforms.uSnow, snow.uSnow);
  }
}
assert.equal(plants.grass.customProgramCacheKey(), plants.tallGrass.customProgramCacheKey());
assert.equal(plants.bark.customProgramCacheKey(), plants.small.customProgramCacheKey());
console.log('PASS snow cover, edits, save and refall. Melt midpoints (forest, south, open, gap, north):',
  [forest, south, open, gap, north].map(s => (s[1] / 255).toFixed(2)).join(', '));
