// Buildings and props modelled in Blender (0073): within their triangle limit, inside the footprint walkers go
// round, drawn only on the maps that name them, and every other building still builds.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const { BIOME_LIST, mapCatalog } = await import('../js/biome.js');
const { building } = await import('../js/render3d/geometry/buildings.js');

// type: footprint, most triangles, how far a roof may hang over the footprint (above head height only)
const LIMIT = { pnwbarn: { type: 'barn', w: 4, d: 3, tris: 2300, over: 0.35 },
  pnwcenter: { type: 'center', w: 3, d: 2, tris: 2100, over: 0.15, eaves: 0.8 } };
for (const [look, { type, w, d, tris, over, eaves = 1 }] of Object.entries(LIMIT)) {
  const g = building(look, w, d), p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color;
  assert(p.count / 3 <= tris, `${look}: ${p.count / 3} triangles, limit ${tris}`);
  assert(g.userData.smooth, `${look} asks for soft shading`);
  let top = 0;
  for (let i = 0; i < p.count; i++) {
    const x = Math.abs(p.getX(i)), y = p.getY(i), z = Math.abs(p.getZ(i)), slack = y > eaves ? over : 0;
    assert(x <= w / 2 + slack && z <= d / 2 + slack, `${look} stays in its footprint: ${[p.getX(i), y, p.getZ(i)]}`);
    assert(y > -0.2, `${look} isn't sunk`); top = Math.max(top, y);
    assert(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 0.03, `${look}: unit normals`);
    assert(c.getX(i) >= 0 && c.getX(i) <= 1, `${look}: colours in range`);
  }
  assert(top > 1, `${look} stands up`);
  assert(building(type, w, d).attributes.position.count !== p.count, `${type} itself is unchanged`);
}
const uses = {};
for (const { id } of BIOME_LIST)
  for (const [type, look] of Object.entries(mapCatalog(id).definition.look.structures || {})) {
    assert(building(look, 4, 3).attributes.position.count > 0, `${id}: ${type} is drawn as ${look}, which exists`);
    if (LIMIT[look]) (uses[look] ||= []).push(id);
  }
assert.deepEqual(uses, { pnwbarn: ['pnw'], pnwcenter: ['pnw'] });

// What people build by the dozen (tools/built-studio), shared by every map: no more triangles than the coded ones they
// replaced (only the blind is over, 58 for 48), and a box each must stay inside.
const F = await import('../js/render3d/geometry/features.js');
const SMALL = {
  fencePost: { tris: 12, box: [[-0.05, 0.05], [-0.05, 0.4], [-0.05, 0.05]] },
  fenceRail: { tris: 24, box: [[0, 1], [0.05, 0.32], [-0.03, 0.03]] },
  nestbox: { tris: 44, box: [[-0.15, 0.15], [-0.05, 1.2], [-0.15, 0.15]] },
  blind: { tris: 60, box: [[-0.43, 0.43], [-0.05, 0.7], [-0.43, 0.43]] }, // (BLIND_HALF, which walkers go round)
  boardwalk: { tris: 120, box: [[-0.5, 0.5], [-0.3, 0.13], [-0.5, 0.5]] },
  culvert: { tris: 42, box: [[-0.5, 0.5], [-0.3, 0.21], [-0.5, 0.5]] },
};
const points = g => Array.from({ length: g.attributes.position.count }, (_, i) => [0, 1, 2].map(k => g.attributes.position.array[i * 3 + k]));
for (const [name, { tris, box }] of Object.entries(SMALL)) {
  const g = F[name](), ps = points(g), n = g.attributes.normal, c = g.attributes.color.array;
  assert(ps.length / 3 <= tris, `${name}: ${ps.length / 3} triangles, limit ${tris}`);
  for (const p of ps) for (let k = 0; k < 3; k++) assert(p[k] >= box[k][0] - 1e-6 && p[k] <= box[k][1] + 1e-6, `${name} stays in its place: ${p}`);
  for (let i = 0; i < n.count; i++) assert(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 0.03, `${name}: unit normals`);
  assert(c.every(v => v >= 0 && v <= 1), `${name}: colours in range`);
}
// A rail's two ends match, so a fence runs on through its posts, however it is stretched along x.
const ends = [0, 1].map(x => [...new Set(points(F.fenceRail()).filter(p => Math.abs(p[0] - x) < 1e-6).map(p => p.slice(1).map(v => v.toFixed(4)).join()))].sort());
assert.equal(ends[0].length, 6, 'two three-sided rails'); assert.deepEqual(ends[0], ends[1], 'a rail ends where the next begins');
// A boardwalk's planks reach both ends of its tile with half a gap over, and lie across the way you walk (z).
const deck = points(F.boardwalk()).filter(p => p[1] > 0.12), zs = [...new Set(deck.map(p => +p[2].toFixed(4)))].sort((a, b) => a - b);
assert.equal(zs.length, 12, 'six planks across the walk');
assert(Math.abs(zs[0] + 0.5 - (0.5 - zs[11])) < 1e-3 && zs[0] + 0.5 < 0.012, 'the gap at the joint is the gap between planks');
console.log('sculpted props: ok');
