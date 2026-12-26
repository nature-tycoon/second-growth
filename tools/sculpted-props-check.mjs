// Buildings and props modelled in Blender (0073): within their triangle limit, inside the footprint walkers go
// round, drawn only on the maps that name them, and every other building still builds.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const { BIOME_LIST, mapCatalog } = await import('../js/biome.js');
const { building } = await import('../js/render3d/geometry/buildings.js');

// type: footprint, most triangles, how far a roof may hang over the footprint (above head height only)
// (tall: the least height it stands, 1 unless given)
const LIMIT = {
  pnwbarn: { type: 'barn', w: 4, d: 3, tris: 2300, over: 0.35 },
  pnwhouse: { type: 'house', w: 3, d: 2, tris: 1600, over: 0.1, tall: 1.9 },
  pnwsilo: { type: 'silo', w: 2, d: 2, tris: 1450, over: 0, tall: 3.1 },
  pnwshed: { type: 'shed', w: 2, d: 2, tris: 600, over: 0 },
  pnwtractor: { type: 'tractor', w: 1, d: 1, tris: 1300, over: 0, tall: 0.45 }, // (two on the farm)
};
for (const [look, { type, w, d, tris, over, tall = 1 }] of Object.entries(LIMIT)) {
  const g = building(look, w, d), p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color;
  assert(p.count / 3 <= tris, `${look}: ${p.count / 3} triangles, limit ${tris}`);
  assert(g.userData.smooth, `${look} asks for soft shading`);
  let top = 0;
  for (let i = 0; i < p.count; i++) {
    const x = Math.abs(p.getX(i)), y = p.getY(i), z = Math.abs(p.getZ(i)), slack = y > 1 ? over : 0;
    assert(x <= w / 2 + slack && z <= d / 2 + slack, `${look} stays in its footprint: ${[p.getX(i), y, p.getZ(i)]}`);
    assert(y > -0.2, `${look} isn't sunk`); top = Math.max(top, y);
    assert(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 0.03, `${look}: unit normals`);
    assert(c.getX(i) >= 0 && c.getX(i) <= 1, `${look}: colours in range`);
  }
  assert(top > tall, `${look} stands up`);
  assert(building(type, w, d).attributes.position.count !== p.count, `${type} itself is unchanged`);
}
const uses = {};
for (const { id } of BIOME_LIST)
  for (const [type, look] of Object.entries(mapCatalog(id).definition.look.structures || {})) {
    assert(building(look, 4, 3).attributes.position.count > 0, `${id}: ${type} is drawn as ${look}, which exists`);
    if (LIMIT[look]) (uses[look] ||= []).push(id);
  }
assert.deepEqual(uses, { pnwbarn: ['pnw'], pnwhouse: ['pnw'], pnwsilo: ['pnw'], pnwshed: ['pnw'], pnwtractor: ['pnw'] });
console.log('sculpted props: ok');
