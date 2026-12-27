// The flower, stem and leaves share a transform at both detail levels.
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { Game } from '../js/game.js';
register('./three-loader.mjs', import.meta.url);
const { Scene } = await import('three');
const { Flora } = await import('../js/render3d/flora.js');
const { phaseOn } = await import('../js/render3d/flora-changes.js');
const { tuft } = await import('../js/render3d/geometry.js');

for (const map of ['pnw', 'weald']) {
  const g = new Game();
  g.newGame(1987, 'free', 'standard', map, 287);
  const plant = g.catalog.plants.find(p => p?.look.type === 'cattail');
  assert.equal(plant.look.flowerHead === 'petals', map === 'weald');
  for (const lo of [false, true]) {
    const start = tuft('cattail', 124, lo).attributes.position.count;
    const { position, color } = tuft('cattail', 124, lo, plant.look).attributes;
    let bottom = Infinity, top = 0, head = Infinity, tip = 0, width = 0;
    for (let i = start; i < position.count; i++) {
      const y = position.getY(i);
      if (color.getY(i) === 1) {
        bottom = Math.min(bottom, y); top = Math.max(top, y);
      } else {
        head = Math.min(head, y); tip = Math.max(tip, y);
        width = Math.max(width, Math.hypot(position.getX(i), position.getZ(i)));
      }
    }
    assert.ok(Math.abs(bottom) < 1e-6 && top > head && tip > top);
    assert.equal(width * 2 > tip - head, map === 'weald');
  }

  const w = g.world, x = 40, y = 35, i = w.idx(x, y);
  const flora = new Flora(new Scene(), { catalog: g.catalog });
  const count = prefix => [...flora.pools].filter(([key]) => key.startsWith(prefix))
    .flatMap(([,pool]) => [...pool.subs.values()]).reduce((n,p) => n + p.n, 0);
  const flush = () => { while (flora.rebuild(g, false, 2)) {} };
  g.day = 40;
  w.setPlant(i, plant, .2);
  flora.rebuild(g, true);
  const dots = count('dot'), leaves = count('tuft:cattail:');
  if (plant.look.model) { // (Blender-built, 0073: its stalks are joined on in both settings, one clump in two, but not in spring)
    const heads = count('heads:cattail');
    assert.ok(heads > 0 && heads === Math.ceil(leaves / 2));
    flora.setWetStems(true); flush();
    assert.deepEqual([count('heads:cattail'), count('dot'), count('tuft:cattail:'), count('tuft:wet:')], [heads, dots, leaves, 0]);
    for (g.day = 0; g.day < 40 && phaseOn(g)(plant,x,y) !== 'spring'; g.day++);
    assert.ok(g.day < 40);
    flora.rebuild(g, true); assert.equal(count('heads:cattail'), 0);
    g.day = 40; flora.rebuild(g, true); assert.equal(count('heads:cattail'), heads);
    w.ground[i] = 0; flora.rebuild(g, true); assert.equal(count('heads:cattail'), 0);
    console.log('PASS', map, 'sculpted stalks, both settings, spring and removal');
    continue;
  }
  assert.ok(flora.setWetStems(true)); flush();
  const spikes = count('tuft:wet:');
  assert.ok(spikes > 0);
  assert.equal(count('dot') + spikes, dots);
  assert.equal(count('tuft:cattail:') + spikes, leaves);
  for (const z of [.25, .7, 2]) { flora.setZoom(z); assert.equal(count('tuft:wet:'), spikes); }
  flora.setWetStems(false); flush();
  assert.equal(count('tuft:wet:'), 0);
  assert.equal(count('dot'), dots);
  flora.setWetStems(true);
  w.groundG[i] = 1;
  flush();
  const hasHead = () => [...flora.pools].some(([key,p]) => key.startsWith('tuft:wet:') &&
    [...p.subs.values()].some(s => s.m.slice(0, s.n).some(m => Math.floor(m[12]) === x && Math.floor(m[14]) === y)));
  assert.ok(hasHead());
  for (g.day = 0; g.day < 40 && phaseOn(g)(plant,x,y) !== 'spring'; g.day++);
  assert.ok(g.day < 40);
  flush(); assert.ok(!hasHead());
  g.day = 40; flush(); assert.ok(hasHead());
  w.ground[i] = 0; flush(); assert.ok(!hasHead());
  console.log('PASS', map, 'joined wetland plants, detail levels, switching, spring and removal');
}
