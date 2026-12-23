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
const asked = new Set(BIOME_LIST.flatMap(b => mapCatalog(b.id ?? b.key ?? b).plants.map(p => p?.look?.model).filter(Boolean)));
assert.ok(asked.has('swordfern'), 'the sword fern asks for its model');
for (const name of asked) assert.ok(LIMIT[name], `${name} has a triangle limit here`);
console.log('Sculpted plants pass:', Object.keys(LIMIT).map(k => `${k} ${tris(G.sculpted(k, 0))} close, ${tris(G.sculpted(k, 0, true))} light`).join('; '));
