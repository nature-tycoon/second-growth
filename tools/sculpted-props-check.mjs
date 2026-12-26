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

// Dead wood: no heavier than the coded shapes it replaced, and where birds, climbers and walkers expect it.
const G = await import('../js/render3d/geometry/features.js');
const { SNAG_TOP, SNAG_R, LOG_R, LOG_HALF } = await import('../js/sim/ground-obstacles.js');
// most triangles, how far it may reach from its middle (x, z), tallest; as flora.js asks for each (its seeds)
const WOOD = {
  snag: { seeds: [900, 901], tris: 104, x: 0.32, z: 0.32, top: 1.69 }, log: { seeds: [0], tris: 56, x: 0.49, z: 0.13, top: 0.25 },
  stump: { seeds: [990, 991], tris: 196, x: 0.25, z: 0.25, top: 0.2 }, brushPile: { seeds: [970], tris: 192, x: 0.4, z: 0.4, top: 0.32 },
  floorLitter: { seeds: [760, 761, 762, 763], tris: 165, x: 0.28, z: 0.28, top: 0.08 },
};
for (const [name, { seeds, tris, x, z, top }] of Object.entries(WOOD)) for (const seed of seeds) {
  const g = G[name](seed), p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color;
  assert(p.count / 3 <= tris, `${name} ${seed}: ${p.count / 3} triangles, limit ${tris}`);
  let high = 0, tone = [0, 0, 0];
  for (let i = 0; i < p.count; i++) {
    assert(Math.abs(p.getX(i)) <= x && Math.abs(p.getZ(i)) <= z && p.getY(i) > -0.05, `${name} ${seed} keeps to its place: ${[p.getX(i), p.getY(i), p.getZ(i)]}`);
    assert(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 0.03, `${name}: unit normals`);
    high = Math.max(high, p.getY(i)); tone = [tone[0] + c.getX(i), tone[1] + c.getY(i), tone[2] + c.getZ(i)];
  }
  assert(high <= top, `${name} ${seed} is ${high} tall, limit ${top}`);
  if (name !== 'floorLitter') assert(Math.max(...tone) < Math.min(...tone) * 2.6, `${name}: near enough grey for the rot tints: ${tone.map(t => (t / p.count).toFixed(2))}`);
}
const near = (g, test) => { const p = g.attributes.position, out = []; for (let i = 0; i < p.count; i++) if (test(p.getX(i), p.getY(i), p.getZ(i))) out.push([p.getX(i), p.getY(i), p.getZ(i)]); return out; };
for (const seed of WOOD.snag.seeds) {
  const g = G.snag(seed);
  assert(near(g, (x, y, z) => Math.hypot(x, z) < 0.01 && Math.abs(y - SNAG_TOP) < 0.03).length, `snag ${seed}: something under a bird's feet at its top`);
  const foot = near(g, (x, y) => y < 0.2).map(([x, , z]) => Math.hypot(x, z));
  assert(Math.max(...foot) < SNAG_R * 1.5 && Math.max(...foot) > SNAG_R * 0.9, `snag ${seed}: its foot is the trunk walkers go round`);
}
const ends = near(G.log(), () => true).map(p => p[0]), across = near(G.log(), () => true).map(p => Math.abs(p[2]));
assert(Math.min(...ends) < -LOG_HALF && Math.max(...ends) > LOG_HALF && Math.max(...across) > LOG_R * 0.9, 'the log fills the line walkers go round');
console.log('sculpted props: ok');
