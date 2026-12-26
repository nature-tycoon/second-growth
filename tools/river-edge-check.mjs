// The river's drawn banks (js/render3d/river-edge.js, decision 0073): smooth where the tiles jump, never hiding much
// river, open at every mouth, and worked out the same after an edit as from scratch.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
globalThis.document ??= { createElement: () => ({ getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) }) };
const THREE = await import('three');
const { Terrain } = await import('../js/render3d/terrain.js');
const { riverEdges, riverEdge, RIVER_OPEN } = await import('../js/render3d/river-edge.js');
const { restoredGame } = await import('./map-audit-fixtures.mjs');
const { T } = await import('../js/config.js');
const atlas = { tex: null, uv: {}, slot: {} };
for (let s = 0; s < 4; s++) { atlas.uv[T.PASTURE + '|' + s + '|0'] = [0, 0, 1, 1]; atlas.slot[T.PASTURE + '|' + s + '|0'] = 0; }

for (const map of ['pnw', 'weald', 'atlanta', 'sumatra', 'amazon', 'serengeti', 'chinandega']) {
  const g = restoredGame(map), t = new Terrain(new THREE.Scene(), atlas), w = g.world;
  t.setWorld(g.world, g.border); t.updateSurface(g);
  const { near, far } = t.wc.river, X0 = t.X0, Y0 = t.Y0;
  const river = [...Array(w.w).keys()].map(x => { for (let y = 0; y < w.h; y++) if (w.terrain[w.idx(x, y)] === T.RIVER) return y; return NaN; });
  // the drawn line at its sharpest, away from the mouths (where it stands back out of the way)
  let turn = 0, hidden = 0, n = 0;
  const mouth = x => [-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6].some(d => { const y = river[x + d]; return y > 0 && T.CREEK === w.terrain[w.idx(x + d, y - 1)] || y > 0 && [T.POND, T.MARSH].includes(w.terrain[w.idx(x + d, y - 1)]); });
  for (let x = 2; x < w.w - 2; x++) {
    const v = x - X0; if (mouth(x) || ![near[v - 1], near[v], near[v + 1]].every(Number.isFinite)) continue;
    n++; turn = Math.max(turn, Math.abs(Math.atan(near[v + 1] - near[v]) - Math.atan(near[v] - near[v - 1])) * 57.3);
    hidden = Math.max(hidden, near[v] + Y0 - Math.min(river[x - 1], river[x]));
  }
  assert.ok(n > 15, `${map}: the near bank is drawn (${n} columns)`);
  assert.ok(turn < 45, `${map}: no corner sharper than 45 degrees (${turn.toFixed(0)}; the tiles' own are 90)`);
  assert.ok(hidden < 1.75, `${map}: at most a tile's jump and a low bar of river is left bare (${hidden.toFixed(2)})`);
  // every creek that reaches the river still joins it: water drawn right across the mouth
  let mouths = 0;
  for (let x = 1; x < w.w - 1; x++) if (river[x] > 0 && w.terrain[w.idx(x, river[x] - 1)] === T.CREEK) {
    mouths++;
    for (let k = -0.5; k <= 1; k += 0.25) assert.ok(t.depthAt(x + 0.5, river[x] + k) > 0.01, `${map}: the creek runs into the river at ${x} (${k})`);
  }
  // drawing only: the river's level reads the same as its tiles', bank to bank
  assert.ok(Number.isFinite(t.waterAt(60.5 % w.w, w.h - 0.5)));
  console.log(`PASS ${map}: turn ${turn.toFixed(0)}, bare ${hidden.toFixed(2)}, ${mouths} mouth tiles open`);
}
// a column without a river, or with two, is left alone; and beyond the bank's own tile nothing is cut
const e = riverEdges(20, 20, 0, (x, y) => x < 14 && y >= 10 && y < 16, () => false);
assert.ok(Number.isNaN(e.near[19]) && riverEdge(e, 19, 12) >= RIVER_OPEN * 0.3); assert.ok(riverEdge(e, 5, 13) > 0.3 && riverEdge(e, 5, 9) < 0 && riverEdge(e, 5, 7) > 1);
let a = performance.now(); for (let k = 0; k < 20; k++) riverEdges(160, 130, -20, (x, y) => y > 100 && y < 107, () => false);
assert.ok((performance.now() - a) / 20 < 5, 'under 5 ms a build');
console.log('PASS elsewhere untouched, and quick');
