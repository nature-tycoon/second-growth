// A bunchgrass (look.bunch: one model is a whole bunch) costs no more over a prairie than the coded
// tufts it replaced, at either level, and its seed stalks come and go with the year and the mower.
// A mat (look.mat: the reed canarygrass) is held to the same triangles, and covers every tile evenly.
// node tools/bunchgrass-check.mjs
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const THREE = await import('three');
const { Flora } = await import('../js/render3d/flora.js');
const G = await import('../js/render3d/geometry.js');
const { performanceFixture } = await import('./performance-fixtures.mjs');
const { DAYS_PER_MONTH, DAYS_PER_YEAR, isWater } = await import('../js/config.js');

const g = performanceFixture('pnw', 'high').game, w = g.world, plants = g.catalog.plants;
const bunches = plants.map((p, i) => p?.look.bunch ? i : 0).filter(Boolean);
assert.ok(bunches.length, 'the Northwest has a bunchgrass');
const tris = q => q.attributes.position.count / 3, year = Math.floor(g.day / DAYS_PER_YEAR + 1) * DAYS_PER_YEAR;
for (const id of bunches) {
  const p = plants[id], look = p.look, model = look.model;
  assert.ok(G.hasSculptedHeads(model), `${p.key}: has its stalks`);
  for (let i = 0; i < w.ground.length; i++) { const dry = !isWater(w.terrain[i]); w.ground[i] = dry ? id : 0; w.groundG[i] = dry ? 0.3 + 0.7 * ((i * 37) % 100) / 100 : 0; w.tree[i] = 0; w.shrub[i] = 0; }
  const flora = new Flora(new THREE.Scene(), { catalog: g.catalog });
  const count = (key, month) => {
    g.day = year + month * DAYS_PER_MONTH + 8; flora.rebuild(g, true); let n = 0;
    for (const [k, pool] of flora.pools) if (k.startsWith(key)) for (const s of pool.subs.values()) n += s.n;
    return n;
  };
  const leaves = count(`tuft:${model}:`, 3), heads = count(`heads:${model}`, 3);
  assert.ok(heads > leaves * 0.4 && heads < leaves * 0.75, `${p.key}: about half the bunches carry stalks in June (${heads} of ${leaves})`);
  assert.ok(count(`heads:${model}`, 6) > 0, `${p.key}: stalks still stand in September`);
  assert.equal(count(`heads:${model}`, 0), 0, `${p.key}: none in early spring`);
  assert.equal(count(`heads:${model}`, 10), 0, `${p.key}: none in winter`);
  w.hayDay = new Int32Array(w.ground.length).fill(year + 3 * DAYS_PER_MONTH + 9); // (all cut for hay the same day: sim/hay.js)
  assert.equal(count(`heads:${model}`, 3), 0, `${p.key}: no stalks above fresh stubble`);
  assert.ok(count(`tuft:${model}:`, 3) > 0, `${p.key}: the cut bunches still show`);
  w.hayDay = null;
  p.look = { type: look.type, leaf: look.leaf };
  const coded = count(`tuft:${look.type}:`, 3); p.look = look;
  for (const lo of [false, true]) {
    const now = leaves * tris(G.sculpted(model, 0, lo)) + heads * tris(G.sculptedHeads(model, lo)), was = coded * tris(G.tuft(look.type, 105, lo));
    assert.ok(now <= was, `${p.key} ${lo ? 'light' : 'close'}: ${now} triangles over the prairie, ${was} before`);
    console.log(`Bunchgrass ${p.key} ${lo ? 'at play zoom' : 'close'}: ${now} triangles over the prairie, ${was} coded (${Math.round(now / was * 100)}%); ${leaves} bunches, ${coded} tufts`);
  }
}

const mats = plants.map((p, i) => p?.look.mat ? i : 0).filter(Boolean);
assert.ok(mats.length, 'the Northwest has a mat-forming grass');
for (const id of mats) {
  const p = plants[id], look = p.look, model = look.model;
  const cover = growth => { for (let i = 0; i < w.ground.length; i++) { const dry = !isWater(w.terrain[i]); w.ground[i] = dry ? id : 0; w.groundG[i] = dry ? growth(i) : 0; w.tree[i] = 0; w.shrub[i] = 0; } };
  cover(i => 0.3 + 0.7 * ((i * 37) % 100) / 100);
  const flora = new Flora(new THREE.Scene(), { catalog: g.catalog });
  const pools = (key, month) => { g.day = year + month * DAYS_PER_MONTH + 8; flora.rebuild(g, true); return [...flora.pools].filter(([k]) => k.startsWith(key)).map(([, pool]) => pool); };
  const count = (key, month) => { let n = 0; for (const pool of pools(key, month)) for (const s of pool.subs.values()) n += s.n; return n; };
  const leaves = count(`tuft:${model}:`, 3), heads = count(`heads:${model}`, 3), drawn = pools(`tuft:${model}:`, 3).length + pools(`heads:${model}`, 3).length;
  assert.equal(heads, leaves, `${p.key}: a plume on every plant`);
  assert.ok(count(`heads:${model}`, 10) > 0, `${p.key}: dead stalks stand through the winter`);
  assert.equal(count(`heads:${model}`, 0), 0, `${p.key}: no plumes in early spring`);
  cover(() => 0.1); const grazed = count(`tuft:${model}:`, 3); cover(i => 0.3 + 0.7 * ((i * 37) % 100) / 100);
  assert.ok(grazed > 0 && grazed < leaves, `${p.key}: thinner when grazed down (${grazed} of ${leaves})`);
  w.hayDay = new Int32Array(w.ground.length).fill(year + 3 * DAYS_PER_MONTH + 9);
  assert.equal(count(`heads:${model}`, 3), 0, `${p.key}: no plumes above fresh stubble`);
  assert.ok(count(`tuft:${model}:`, 3) > 0, `${p.key}: the cut mat still shows`);
  w.hayDay = null;
  flora.light = true; const half = count(`tuft:${model}:`, 3); flora.light = false;
  p.look = { type: look.type, leaf: look.leaf };
  flora.light = true; const halfCoded = count(`tuft:${look.type}:`, 3); flora.light = false;
  assert.ok(half > 0 && half <= halfCoded, `${p.key}: no more plants than before on Light graphics (${half}, ${halfCoded} before)`);
  const coded = count(`tuft:${look.type}:`, 3), were = pools(`tuft:${look.type}:`, 3).length; p.look = look;
  assert.ok(drawn <= were, `${p.key}: ${drawn} pieces to draw, ${were} before`);
  for (const lo of [false, true]) {
    const now = leaves * tris(G.sculpted(model, 0, lo)) + heads * tris(G.sculptedHeads(model, lo)), was = coded * tris(G.tuft(look.type, 109, lo));
    console.log(`Mat ${p.key} ${lo ? 'at play zoom' : 'close'}: ${now} triangles over the meadow, ${was} coded (${Math.round(now / was * 100)}%); ${leaves} plants, ${coded} tufts`);
    assert.ok(now <= was, `${p.key} ${lo ? 'light' : 'close'}: no more triangles over the meadow than before`);
  }
}
