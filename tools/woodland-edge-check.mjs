// Every tree drawn on playable land needs a living tree record, including
// leafless winter trees. Check the actual submitted trunks in the tile cache.
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { BORDER } from '../js/config.js';
import { plantFixture, MAPS } from './plant-performance-fixtures.mjs';
register('./three-loader.mjs', import.meta.url);
const THREE = await import('three');
const { Flora } = await import('../js/render3d/flora.js');

function verify(g, flora) {
  const w = g.world;
  const trees = new Set([...flora.pools].filter(([key]) => /^(trunk|bare):/.test(key)).map(([, pool]) => pool));
  for (let i = 0; i < w.n; i++) {
    const x = i % w.w, y = Math.floor(i / w.w);
    const rec = flora.tileCache[(y + BORDER) * (w.w + 2 * BORDER) + x + BORDER];
    let trunks = 0;
    for (let n = 0; n < rec.n; n++) if (trees.has(rec.pools[n])) trunks++;
    assert.equal(trunks, w.tree[i] ? 1 : 0, `${g.map} tile ${x},${y} tree record and drawing disagree`);
    if (w.tree[i] && !g.catalog.plants[w.tree[i]].aquatic) assert.equal(rec.site?.plant, w.tree[i]);
  }
}

for (const map of [...MAPS, 'weald']) {
  const g = plantFixture(map), w = g.world, flora = new Flora(new THREE.Scene(), { catalog: g.catalog });
  g.day = 30;
  flora.rebuild(g, true);
  verify(g, flora);
  if (map === 'pnw') {
    const i = w.tree.findIndex((id, j) => id && !g.catalog.plants[id].conifer && w.treeG[j] > 0.45);
    assert.ok(i >= 0);
    const id = w.tree[i];
    w.tree[i] = 0; w.treeG[i] = 0;
    flora.rebuild(g); verify(g, flora);
    w.setPlant(i, id, 0.04);
    flora.rebuild(g); verify(g, flora);
    g.day = 105;
    flora.rebuild(g); verify(g, flora);
  }
  console.log('PASS', map, 'one drawn trunk per tree record');
}
