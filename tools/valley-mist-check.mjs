// Morning valley mist (0065, js/render3d/valley-mist.js): drawing only, so this checks its rules
// headless, without a GPU.
//   1. the mornings: none in the day or evening, gathering through the night, thickest at dawn,
//      gone by mid-morning (the drawn clock, scene.js timeOfDay)
//   2. which mornings: only maps with look.morningMist; never in rain or snow, rarer under cloud;
//      PNW and Sussex often (most in autumn), Atlanta less, the Serengeti rarely
//   3. where: on the real PNW farm the layer is deep over the creek and the low ground and the
//      highest ground stands clear of it; on a made valley the bottom is deep and the ridges clear
//   4. the schedule: a run of drawn days on PNW in autumn has misty and clear mornings, never mist
//      at midday, none at all once it rains, and it clears when rain comes in mid-morning
//   5. the shader: every lit material's patch mixes the mist in before the haze and the far edge's
//      melt (so the backdrop still matches the land's edge, 0058), behind a uniform switch
//   node tools/valley-mist-check.mjs
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
import assert from 'node:assert/strict';

const { mistEnvelope, mistChance, mistField, ValleyMist, mist, MIST_BASE } = await import('../js/render3d/valley-mist.js');
const { Game } = await import('../js/game.js');
const { isWater, LEVEL } = await import('../js/config.js');
const { readFileSync } = await import('node:fs');

// 1. the mornings
for (const u of [0.2, 0.4, 0.6, 0.75, 0.85]) assert.equal(mistEnvelope(u), 0, `no mist at ${u} of the day`);
assert.ok(mistEnvelope(0.92) > 0.1 && mistEnvelope(0.92) < mistEnvelope(0.97), 'it gathers through the night');
for (const u of [0.99, 0, 0.015]) assert.ok(mistEnvelope(u) > 0.95, `thickest round sunrise (${u})`);
assert.ok(mistEnvelope(0.06) > 0.2 && mistEnvelope(0.06) < 0.8, 'burning off through the early morning');
assert.equal(mistEnvelope(0.11), 0, 'gone by mid-morning');

// 2. which mornings
const defs = {};
for (const id of ['pnw', 'weald', 'atlanta', 'serengeti', 'amazon', 'sumatra', 'reef', 'chinandega']) {
  defs[id] = (await import(`../js/maps/${id}.js`)).default ?? Object.values(await import(`../js/maps/${id}.js`)).find(v => v?.id === id);
  assert.ok(defs[id]?.look, `map ${id} loads`);
}
for (const id of ['amazon', 'sumatra', 'reef', 'chinandega']) for (let s = 0; s < 4; s++) assert.equal(mistChance(defs[id], s, 'clear'), 0, `${id}: no morning mist`);
for (const id of ['pnw', 'weald', 'atlanta', 'serengeti']) for (let s = 0; s < 4; s++) {
  assert.equal(mistChance(defs[id], s, 'rain'), 0, `${id}: none in rain`);
  assert.equal(mistChance(defs[id], s, 'snow'), 0, `${id}: none in snow`);
  assert.ok(mistChance(defs[id], s, 'cloud') < mistChance(defs[id], s, 'clear'), `${id}: rarer after a cloudy night`);
}
for (const id of ['pnw', 'weald']) {
  assert.ok(mistChance(defs[id], 2, 'clear') >= 0.45, `${id}: often in autumn`);
  assert.ok(mistChance(defs[id], 2, 'clear') > mistChance(defs[id], 1, 'clear'), `${id}: more in autumn than summer`);
}
assert.ok(mistChance(defs.atlanta, 2, 'clear') < mistChance(defs.pnw, 2, 'clear') && mistChance(defs.atlanta, 1, 'clear') <= 0.1, 'Atlanta: less, and rarely in the humid summer');
for (let s = 0; s < 4; s++) assert.ok(mistChance(defs.serengeti, s, 'clear') > 0 && mistChance(defs.serengeti, s, 'clear') <= 0.08, 'Serengeti: rare');

// 3. where, on a made valley: a V from two ridges down to a creek along the middle
{
  const W = 41, H = 21, h = new Float32Array(W * H), wet = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { h[y * W + x] = Math.abs(x - 20) * 0.6; if (Math.abs(x - 20) <= 1) wet[y * W + x] = 1; }
  const { floor, thick } = mistField(h, W, H, wet), depth = i => floor[i] + thick[i] - h[i] * LEVEL;
  const mid = 10 * W;
  assert.ok(depth(mid + 20) > 0.8, `deep in the creek bottom (${depth(mid + 20).toFixed(2)})`);
  assert.ok(depth(mid + 20) > depth(mid + 25) && depth(mid + 25) > depth(mid + 30), 'shallower up the slope');
  assert.ok(depth(mid + 2) < 0 && depth(mid + 38) < 0, 'the ridges stand clear');
}
// ...and on the real PNW farm
{
  let s = 64; Math.random = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  const g = new Game(); g.newGame(64, 'free', 'standard', 'pnw');
  const w = g.world, W = w.VW, H = w.VH, B = (W - 1 - w.w) / 2, wet = new Float32Array(W * H);
  for (let y = 0; y < w.h; y++) for (let x = 0; x < w.w; x++) if (isWater(w.terrain[w.idx(x, y)]))
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) wet[(y + B + dy) * W + x + B + dx] = 1;
  const { floor, thick } = mistField(w.vh, W, H, wet), depth = i => floor[i] + thick[i] - w.vh[i] * LEVEL;
  const farm = []; for (let y = B; y <= B + w.h; y++) for (let x = B; x <= B + w.w; x++) farm.push(y * W + x);
  const mean = a => a.reduce((s, i) => s + depth(i), 0) / a.length;
  const water = farm.filter(i => wet[i]), byH = farm.slice().sort((a, b) => w.vh[a] - w.vh[b]);
  const low = byH.slice(0, byH.length / 5 | 0), high = byH.slice(-(byH.length / 10 | 0));
  assert.ok(water.length > 20, 'the PNW farm has water');
  assert.ok(mean(water) > MIST_BASE + 0.4, `deep over the water (${mean(water).toFixed(2)})`);
  assert.ok(mean(low) > mean(high) + 0.5, `the low ground deeper than the high (${mean(low).toFixed(2)} vs ${mean(high).toFixed(2)})`);
  const clear = high.filter(i => depth(i) <= 0.05).length / high.length;
  assert.ok(clear > 0.6, `the highest ground stands out of it (${(clear * 100).toFixed(0)}% clear)`);
  console.log(`  PNW: water ${mean(water).toFixed(2)}, low ${mean(low).toFixed(2)}, high ${mean(high).toFixed(2)} deep; ${(clear * 100).toFixed(0)}% of the high ground clear`);
}

// 4. the schedule, through ValleyMist.update with a stand-in renderer
{
  const terrain = { terrainAt: () => 0 };
  const world = { VW: 5, VH: 5, vh: new Float32Array(25), hv: 1 };
  const game = { world, day: 200, runSeed: 7, season: 2, weather: 'clear', catalog: { definition: defs.pnw } };
  const color = () => ({ r: 1, g: 1, b: 1 });
  const R = { weatherOn: true, dayCycleOn: true, eyeOn: false, time: 0, terrain, sun: { color: color(), intensity: 1 }, hemi: { color: color(), intensity: 1 } };
  const tint = { r: 1, g: 1, b: 1 };
  const vm = new ValleyMist(), dt = 0.25, steps = 360 / dt;
  // Same lighting in both views. Only density and the cap change on PNW.
  const sample = (definition, eyeOn) => {
    const layer = new ValleyMist();
    layer.force = 1;
    layer.update({ ...game, catalog: { definition } }, { ...R, eyeOn }, dt, 0.01, tint);
    return { color: mist.uMistColor.value.toArray(), density: mist.uMistDensity.value, max: mist.uMistMax.value };
  };
  for (const eyeOn of [false, true]) {
    const pnw = sample(defs.pnw, eyeOn), base = sample(defs.weald, eyeOn);
    assert.deepEqual(pnw.color, base.color, 'PNW keeps the original mist colour');
    assert.equal(pnw.density, base.density * 0.85);
    assert.equal(pnw.max, base.max * 0.85);
  }
  let misty = 0, midday = 0;
  for (let day = 0; day < 40; day++) {
    let dawn = 0;
    for (let k = 0; k < steps; k++) {
      const u = (k / steps + 0.3) % 1; game.day = 200 + day;
      R.time += dt; vm.update(game, R, dt, u, tint);
      if (Math.abs(u - 0.005) < 0.5 / steps) dawn = vm.lift;
      if (u > 0.2 && u < 0.8) midday = Math.max(midday, vm.lift);
    }
    if (dawn > 0.5) misty++;
  }
  assert.equal(midday, 0, 'never any mist through the day');
  assert.ok(misty >= 10 && misty <= 30, `PNW autumn, clear: some mornings misty, some not (${misty} of 40)`);
  assert.equal(mist.uMistOn.value, 0, 'the shader switch is off outside the mornings');
  // rain: none forms, and a misty morning clears when it comes in
  game.weather = 'rain'; let wetMax = 0;
  for (let k = 0; k < steps * 3; k++) { const u = (k / steps + 0.3) % 1; vm.update(game, R, dt, u, tint); wetMax = Math.max(wetMax, vm.lift); }
  assert.equal(wetMax, 0, 'no mist on rainy mornings');
  game.weather = 'clear'; vm.force = 1; vm.update(game, R, dt, 0.01, tint); vm.force = null; vm.goal = 1;
  assert.ok(vm.lift === 1 && mist.uMistOn.value === 1 && mist.uMistMap.value, 'a misty morning has its field');
  game.weather = 'rain';
  for (let k = 0; k < 40; k++) vm.update(game, R, dt, 0.01, tint);
  assert.equal(vm.lift, 0, 'rain coming in clears it within seconds');
  // weather off in the settings: none
  game.weather = 'clear'; R.weatherOn = false; vm.goal = 1;
  for (let k = 0; k < 40; k++) vm.update(game, R, dt, 0.0, tint);
  assert.equal(vm.lift, 0, 'none with the weather turned off');
}

// 5. the shader patch
{
  const src = readFileSync(new URL('../js/render3d/atmosphere.js', import.meta.url), 'utf8');
  const m = src.indexOf('valleyMist(vec3('), hz = src.indexOf('outgoingLight = mix(outgoingLight, uHazeColor'), melt = src.indexOf('outgoingLight = mix(outgoingLight, uMeltColor');
  assert.ok(m > 0 && m < hz && hz < melt, 'mist mixed in before the haze and the melt (0058)');
  assert.match(src.slice(m - 80, m), /if \(uMistOn > 0\.0\)/, 'behind the uniform switch');
  assert.match(src, /Object\.assign\(shader\.uniforms, mist\)/, 'its uniforms reach every lit material');
}
console.log('valley-mist-check: ok');
