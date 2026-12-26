// Buildings and props modelled in Blender (0073): within their triangle limit, inside the footprint walkers go
// round, drawn only on the maps that name them, and every other building still builds.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const { BIOME_LIST, mapCatalog } = await import('../js/biome.js');
const { building } = await import('../js/render3d/geometry/buildings.js');
const { beaverDam } = await import('../js/render3d/geometry/sculpted.js');
const { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } = await import('three');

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

// The beaver dam, one piece drawn on every edge a dam holds: no more triangles than the coded mound it replaced (248),
// its bank up to the crest flora.js stretches it by (0.16) all along, reaching its neighbour, and low sticks, not posts.
{
  const g = beaverDam(), p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, at = new Vector3(), ray = new Raycaster();
  assert(p.count / 3 <= 248, `beaver dam: ${p.count / 3} triangles, limit 248`);
  for (let i = 0; i < p.count; i++) {
    assert(Math.abs(p.getX(i)) < 0.75 && p.getY(i) < 0.27 && p.getZ(i) > -0.35 && p.getZ(i) < 0.48, `beaver dam stays a low bank: ${[p.getX(i), p.getY(i), p.getZ(i)]}`);
    assert(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 0.03, 'beaver dam: unit normals');
    assert(c.getX(i) >= 0 && c.getX(i) <= 1, 'beaver dam: colours in range');
  }
  const mesh = new Mesh(g, new MeshBasicMaterial({ side: DoubleSide }));
  for (let x = -0.49; x < 0.5; x += 0.07) { // (a neighbour stands 1 / 1.15 along, so its ends must be solid too)
    let top = -1;
    for (let z = -0.1; z <= 0.1; z += 0.02) { ray.set(at.set(x, 1, z), new Vector3(0, -1, 0)); for (const h of ray.intersectObject(mesh)) top = Math.max(top, h.point.y); }
    assert(top > 0.13, `beaver dam holds the water at x ${x.toFixed(2)}: ${top.toFixed(3)}`);
  }
}
console.log('sculpted props: ok');
