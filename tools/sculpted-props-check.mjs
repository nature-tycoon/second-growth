// Buildings and props modelled in Blender (0073): within their triangle limit, inside the footprint walkers go
// round, drawn only on the maps that name them, and every other building still builds.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const { BIOME_LIST, mapCatalog } = await import('../js/biome.js');
const { sculptedRocks, sculptedBankStone } = await import('../js/render3d/geometry/sculpted.js');
const { building } = await import('../js/render3d/geometry/buildings.js');
const { beaverDam } = await import('../js/render3d/geometry/sculpted.js');
const { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } = await import('three');

// type: footprint, most triangles, how far a roof may hang over the footprint (above head height only)
// (tall: the least height it stands, 1 unless given; eaves: how high the roof may start to hang over, 1 unless given)
const LIMIT = {
  pnwbarn: { type: 'barn', w: 4, d: 3, tris: 2300, over: 0.35 },
  pnwhouse: { type: 'house', w: 3, d: 2, tris: 1600, over: 0.1, tall: 1.9 },
  pnwsilo: { type: 'silo', w: 2, d: 2, tris: 1450, over: 0, tall: 3.1 },
  pnwshed: { type: 'shed', w: 2, d: 2, tris: 600, over: 0 },
  pnwtractor: { type: 'tractor', w: 1, d: 1, tris: 1300, over: 0, tall: 0.45 }, // (two on the farm)
  pnwcenter: { type: 'center', w: 3, d: 2, tris: 2100, over: 0.15, eaves: 0.8 },
};
for (const [look, { type, w, d, tris, over, tall = 1, eaves = 1 }] of Object.entries(LIMIT)) {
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
  assert(top > tall, `${look} stands up`);
  assert(building(type, w, d).attributes.position.count !== p.count, `${type} itself is unchanged`);
}
const uses = {};
for (const { id } of BIOME_LIST)
  for (const [type, look] of Object.entries(mapCatalog(id).definition.look.structures || {})) {
    assert(building(look, 4, 3).attributes.position.count > 0, `${id}: ${type} is drawn as ${look}, which exists`);
    if (LIMIT[look]) (uses[look] ||= []).push(id);
  }
assert.deepEqual(uses, { pnwbarn: ['pnw'], pnwhouse: ['pnw'], pnwsilo: ['pnw'], pnwshed: ['pnw'], pnwtractor: ['pnw'], pnwcenter: ['pnw'] });

// The rock pile (F.ROCKS), on every map and by the hundred: two shapes, no dearer, wider or taller than the coded pile
// was, reaching under the ground so none floats on a slope, and no green in it (moss is wrong on the dry maps).
for (const v of [0, 1]) {
  const g = sculptedRocks(v), p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color;
  assert(p.count / 3 <= 180, `rocks ${v}: ${p.count / 3} triangles, limit 180`);
  let low = 0, top = 0;
  for (let i = 0; i < p.count; i++) {
    assert(Math.abs(p.getX(i)) <= 0.31 && Math.abs(p.getZ(i)) <= 0.29, `rocks ${v} stays the old pile's size`);
    low = Math.min(low, p.getY(i)); top = Math.max(top, p.getY(i));
    assert(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 0.03, `rocks ${v}: unit normals`);
    assert(c.getY(i) <= Math.max(c.getX(i), c.getZ(i)) + 0.004, `rocks ${v}: no moss`);
  }
  assert(low < -0.045 && low > -0.07 && top > 0.12 && top < 0.17, `rocks ${v} sits as the old pile did: ${low} to ${top}`);
}
assert.deepEqual(sculptedRocks(2).attributes.position.array, sculptedRocks(0).attributes.position.array, 'two shapes only');
// The single stone strewn along creek banks (riverbanks.js), by the hundred: as cheap and as wide as the ball it replaced,
// standing as tall, with a foot deep enough for a sloping bank.
{
  const g = sculptedBankStone(), p = g.attributes.position, c = g.attributes.color;
  assert(p.count / 3 <= 20, `bank stone: ${p.count / 3} triangles, limit 20`);
  let low = 0, top = 0;
  for (let i = 0; i < p.count; i++) {
    assert(Math.hypot(p.getX(i), p.getZ(i)) <= 1.1, 'bank stone stays its size');
    assert(c.getX(i) === c.getY(i) && c.getY(i) === c.getZ(i) && c.getX(i) <= 1, 'bank stone: shade only, the game tints it');
    low = Math.min(low, p.getY(i)); top = Math.max(top, p.getY(i));
  }
  assert(low < -1.3 && top > 0.8 && top <= 1, `bank stone: ${low} to ${top}`);
}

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

// What people build by the dozen (tools/built-studio), shared by every map: no more triangles than the coded ones they
// replaced (only the blind is over, 58 for 48), and a box each must stay inside.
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
  const g = G[name](), ps = points(g), n = g.attributes.normal, c = g.attributes.color.array;
  assert(ps.length / 3 <= tris, `${name}: ${ps.length / 3} triangles, limit ${tris}`);
  for (const p of ps) for (let k = 0; k < 3; k++) assert(p[k] >= box[k][0] - 1e-6 && p[k] <= box[k][1] + 1e-6, `${name} stays in its place: ${p}`);
  for (let i = 0; i < n.count; i++) assert(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 0.03, `${name}: unit normals`);
  assert(c.every(v => v >= 0 && v <= 1), `${name}: colours in range`);
}
// A rail's two railEnds match, so a fence runs on through its posts, however it is stretched along x.
const railEnds = [0, 1].map(x => [...new Set(points(G.fenceRail()).filter(p => Math.abs(p[0] - x) < 1e-6).map(p => p.slice(1).map(v => v.toFixed(4)).join()))].sort());
assert.equal(railEnds[0].length, 6, 'two three-sided rails'); assert.deepEqual(railEnds[0], railEnds[1], 'a rail railEnds where the next begins');
// A boardwalk's planks reach both railEnds of its tile with half a gap over, and lie across the way you walk (z).
const deck = points(G.boardwalk()).filter(p => p[1] > 0.12), zs = [...new Set(deck.map(p => +p[2].toFixed(4)))].sort((a, b) => a - b);
assert.equal(zs.length, 12, 'six planks across the walk');
assert(Math.abs(zs[0] + 0.5 - (0.5 - zs[11])) < 1e-3 && zs[0] + 0.5 < 0.012, 'the gap at the joint is the gap between planks');
console.log('sculpted props: ok');
