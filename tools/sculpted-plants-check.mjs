// Blender-built plants (look.model): inside their triangle limits, sound, and the ones a map draws.
// node tools/sculpted-plants-check.mjs
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const G = await import('../js/render3d/geometry.js');
const { BIOME_LIST, mapCatalog } = await import('../js/biome.js');

// [close, light]: never above what the drawn-by-code model it replaced cost. The light one is what
// players see at the usual zoom, by the thousand, so its limit matters most.
const LIMIT = { swordfern: [192, 60] };
const tris = g => g.attributes.position.count / 3;
for (const [name, limits] of Object.entries(LIMIT)) for (const v of [0, 1]) for (const lo of [false, true]) {
  const g = G.sculpted(name, v, lo), n = tris(g), label = `${name} ${v} ${lo ? 'light' : 'close'}`;
  assert.ok(n > 0 && n <= limits[+lo], `${label}: ${n} triangles, limit ${limits[+lo]}`);
  for (const key of ['position', 'normal', 'color']) assert.ok(g.attributes[key].array.every(Number.isFinite), `${label}: ${key} is sound`);
  g.computeBoundingBox(); const b = g.boundingBox;
  assert.ok(b.min.y >= -0.01 && b.min.y < 0.03, `${label}: stands on the ground`);
  assert.ok(b.max.y > 0.15 && b.max.y < 0.4 && Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z) < 0.5, `${label}: fern sized`);
}
// Crowns (shape.model in tree-shapes.js): [close, play zoom, distant], against 2252, 568 and 176 for the coded fir.
const CROWN_LIMIT = { douglasfir: [2200, 400, 150] };
const crowns = Object.values(G.TREE_SHAPES).filter(s => s.model);
assert.ok(crowns.some(s => s.model === 'douglasfir'), 'the Douglas-fir asks for its crown');
for (const shape of crowns) for (const seed of [500, 501]) [0, 1, 2].forEach(level => {
  const g = G.sculptedCrown(shape.model, seed, level, shape.height), n = tris(g), label = `${shape.model} crown ${seed} level ${level}`;
  assert.ok(CROWN_LIMIT[shape.model], `${shape.model} has a triangle limit here`);
  assert.ok(n > 0 && n <= CROWN_LIMIT[shape.model][level], `${label}: ${n} triangles, limit ${CROWN_LIMIT[shape.model][level]}`);
  for (const key of ['position', 'normal', 'color']) assert.ok(g.attributes[key].array.every(Number.isFinite), `${label}: ${key} is sound`);
  assert.ok(g.attributes.color.array.every((c, i) => c >= 0 && (c <= 1.001 || (!level && i < 72))), // (but the close stem's bark, its first 8 triangles)
    `${label}: colours fit the zoomed-out tree pictures`);
  assert.equal(g.userData.gain?.length, 3, `${label}: carries its brightness`);
  g.computeBoundingBox(); assert.ok(Math.abs(g.boundingBox.max.y - shape.height) < 0.05, `${label}: as tall as its species`);
});
for (const shape of crowns) assert.ok(tris(G.treeParts(shape, 500).trunk) <= 56, `${shape.model}: trunk no dearer than the plain one`);
// Close up, the stem in the crown carries on the trunk: same width where the trunk ends, ridge for ridge.
for (const shape of crowns) {
  const { trunk, crown } = G.treeParts(shape, 500), t = trunk.attributes.position, c = crown.attributes.position, top = trunk.boundingBox?.max.y ?? (trunk.computeBoundingBox(), trunk.boundingBox.max.y);
  const tip = Math.max(...Array.from({ length: 24 }, (_, i) => c.getY(i)));
  for (let i = 0; i < 24; i++) if (c.getY(i) < tip - .1) {
    const k = (tip - top) / (tip - c.getY(i)), x = c.getX(i) * k, z = c.getZ(i) * k; // (the stem's edge, at the trunk's top)
    let gap = Infinity; for (let j = 0; j < t.count; j++) if (t.getY(j) > top - 1e-3) gap = Math.min(gap, Math.hypot(t.getX(j) - x, t.getZ(j) - z));
    assert.ok(c.getY(i) < top && gap < .003, `${shape.model}: the stem meets the trunk (${gap.toFixed(4)} apart)`);
  }
}
const asked = new Set(BIOME_LIST.flatMap(b => mapCatalog(b.id ?? b.key ?? b).plants.map(p => p?.look?.model).filter(Boolean)));
assert.ok(asked.has('swordfern'), 'the sword fern asks for its model');
for (const name of asked) assert.ok(LIMIT[name], `${name} has a triangle limit here`);
console.log('Sculpted plants pass:', Object.keys(LIMIT).map(k => `${k} ${tris(G.sculpted(k, 0))} close, ${tris(G.sculpted(k, 0, true))} light`).join('; '));
console.log('Sculpted crowns pass:', Object.keys(CROWN_LIMIT).map(k => `${k} ${[0, 1, 2].map(l => tris(G.sculptedCrown(k, 0, l, 2.95))).join(' / ')}`).join('; '));
