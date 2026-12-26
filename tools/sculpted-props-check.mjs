// Buildings and props modelled in Blender (0073): within their triangle limit, inside the footprint walkers go
// round, drawn only on the maps that name them, and every other building still builds.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const { BIOME_LIST, mapCatalog } = await import('../js/biome.js');
const { building } = await import('../js/render3d/geometry/buildings.js');

// type: footprint, most triangles, how far a roof may hang over the footprint (above head height only)
const LIMIT = { pnwbarn: { type: 'barn', w: 4, d: 3, tris: 2300, over: 0.35 } };
for (const [look, { type, w, d, tris, over }] of Object.entries(LIMIT)) {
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
  assert(top > 1, `${look} stands up`);
  assert(building(type, w, d).attributes.position.count !== p.count, `${type} itself is unchanged`);
}
const uses = {};
for (const { id } of BIOME_LIST)
  for (const [type, look] of Object.entries(mapCatalog(id).definition.look.structures || {})) {
    assert(building(look, 4, 3).attributes.position.count > 0, `${id}: ${type} is drawn as ${look}, which exists`);
    if (LIMIT[look]) (uses[look] ||= []).push(id);
  }
assert.deepEqual(uses, { pnwbarn: ['pnw'] });
// Birds' nests and young (js/render3d/bird-nests.js scales them): never more triangles than the coded ones they replaced, and
// the old size, hollow, facing (+z) and ground line, so sitting birds and chicks fit. most: x, y, z reach from the middle or the ground.
const { sculptedNest } = await import('../js/render3d/geometry/sculpted.js');
const NEST = { cup: { tris: 168, low: 0, most: [.54, .38, .54] }, platform: { tris: 168, low: 0, most: [.6, .4, .6] }, chick: { tris: 68, low: -.5, most: [.54, .81, .5] }, duckling: { tris: 146, low: 0, most: [.41, .94, .73] } };
for (const [name, { tris, low, most }] of Object.entries(NEST)) {
  const g = sculptedNest(name), p = g.attributes.position, c = g.attributes.color; g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  assert(p.count / 3 <= tris, `${name}: ${p.count / 3} triangles, limit ${tris}`);
  assert(Math.abs(min.y - low) < .02, `${name} stands at ${low}: ${min.y}`);
  assert(Math.max(-min.x, max.x) <= most[0] && max.y <= most[1] && Math.max(-min.z, max.z) <= most[2], `${name} keeps its size: ${JSON.stringify(g.boundingBox)}`);
  if (name === 'duckling') assert(max.z > .65 && min.z > -.56, 'the duckling faces +z');
  for (let i = 0; i < c.count; i++) assert(c.getX(i) >= 0 && c.getX(i) <= 1.8, `${name}: colours in range`);
  if (name !== 'cup' && name !== 'platform') continue;
  let floor = Infinity; for (let i = 0; i < p.count; i++) if (Math.hypot(p.getX(i), p.getZ(i)) < .2 && p.getY(i) > .05) floor = Math.min(floor, p.getY(i));
  assert(floor > .1 && floor < .17, `${name}'s hollow is as deep as it was: ${floor}`);
}
console.log('sculpted props: ok');
