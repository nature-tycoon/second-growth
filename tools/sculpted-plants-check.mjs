// Blender-built plants (look.model): inside their triangle limits, sound, and the ones a map draws.
// node tools/sculpted-plants-check.mjs
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const G = await import('../js/render3d/geometry.js');
const { BIOME_LIST, mapCatalog } = await import('../js/biome.js');

// [close, light]: never above what the drawn-by-code model it replaced cost. The light one is what
// players see at the usual zoom, by the thousand, so its limit matters most.
const LIMIT = { swordfern: [192, 60], skunkcabbage: [132, 52], lupine: [296, 104], cattail: [24, 6], fireweed: [184, 64], fescue: [52, 12], bulrush: [128, 64], sloughsedge: [55, 11], reedcanary: [44, 9], wildrye: [52, 12], camas: [184, 64], yarrow: [184, 64], oregonsunshine: [184, 64] };
const BLOOM_LIMIT = { skunkcabbage: [120, 36], lupine: [336, 224], fireweed: [336, 224], camas: [336, 224], yarrow: [640, 320], oregonsunshine: [304, 80] }; // (its flowers, against the coded blossom)
const BLOOM_TALL = { lupine: 2.4, camas: 2.4, yarrow: 2.5, oregonsunshine: 1.6 }; // (spires stand clear of the leaves; other flowers stay within 1.15 of them)
const SEED_LIMIT = { fireweed: [128, 16] }; // (its down in autumn, against the coded seed heads)
const TOPS = { fireweed: 0.52 }; // (spires that carry on the leafy stems instead of rising from the ground: the tallest tip allowed)
const HEADS_LIMIT = { cattail: [22, 20], fescue: [18, 9], wildrye: [26, 12], sloughsedge: [33, 8], bulrush: [32, 16], reedcanary: [12, 3] }; // (its stalks and heads: the coded head was a loose 20-triangle dot at every zoom, so close up the leaves give back the 2 over)
const TALL = { cattail: [0.35, 0.6], bulrush: [0.45, 0.7], reedcanary: [0.3, 0.45] }; // (lowest and highest top; the others 0.15 to 0.4)
const tris = g => g.attributes.position.count / 3;
for (const [name, limits] of Object.entries(LIMIT)) for (const v of [0, 1]) for (const lo of [false, true]) {
  const g = G.sculpted(name, v, lo), n = tris(g), label = `${name} ${v} ${lo ? 'light' : 'close'}`;
  assert.ok(n > 0 && n <= limits[+lo], `${label}: ${n} triangles, limit ${limits[+lo]}`);
  for (const key of ['position', 'normal', 'color']) assert.ok(g.attributes[key].array.every(Number.isFinite), `${label}: ${key} is sound`);
  g.computeBoundingBox(); const b = g.boundingBox;
  assert.ok(b.min.y >= (name === 'bulrush' ? -0.05 : -0.01) && b.min.y < 0.03, `${label}: stands on the ground`); // (the bulrush's feet run on into a sloping pond bed)
  assert.ok(b.max.y > (TALL[name]?.[0] ?? 0.15) && b.max.y < (TALL[name]?.[1] ?? 0.4) && Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z) < 0.5, `${label}: ground plant sized`);
}
for (const name of Object.keys(LIMIT)) assert.equal(G.hasSculptedBloom(name), !!BLOOM_LIMIT[name], `${name}: its flowers have a triangle limit here`);
for (const [name, limits] of Object.entries(BLOOM_LIMIT)) for (const lo of [false, true]) {
  const g = G.sculptedBloom(name, lo), n = tris(g), label = `${name} flowers ${lo ? 'light' : 'close'}`;
  assert.ok(n > 0 && n <= limits[+lo], `${label}: ${n} triangles, limit ${limits[+lo]}`);
  for (const key of ['position', 'normal', 'color']) assert.ok(g.attributes[key].array.every(Number.isFinite), `${label}: ${key} is sound`);
  g.computeBoundingBox(); const b = g.boundingBox, plant = G.sculpted(name, 0, lo); plant.computeBoundingBox();
  if (TOPS[name]) assert.ok(b.min.y > 0.1 && b.min.y < plant.boundingBox.max.y && b.max.y > plant.boundingBox.max.y && b.max.y < TOPS[name], `${label}: starts among the top leaves and stands clear of them`);
  else assert.ok(b.min.y >= -0.01 && b.min.y < 0.03 && b.max.y < plant.boundingBox.max.y * (BLOOM_TALL[name] ?? 1.15) && b.max.y < 0.45, `${label}: from the ground, no taller than it should be`);
}
for (const name of Object.keys(LIMIT)) assert.equal(G.hasSculptedSeed(name), !!SEED_LIMIT[name], `${name}: its down has a triangle limit here`);
for (const [name, limits] of Object.entries(SEED_LIMIT)) for (const lo of [false, true]) {
  const g = G.sculptedSeed(name, lo), n = tris(g), label = `${name} down ${lo ? 'light' : 'close'}`;
  assert.ok(n > 0 && n <= limits[+lo], `${label}: ${n} triangles, limit ${limits[+lo]}`);
  for (const key of ['position', 'normal', 'color']) assert.ok(g.attributes[key].array.every(Number.isFinite), `${label}: ${key} is sound`);
  g.computeBoundingBox(); const b = g.boundingBox, f = G.sculptedBloom(name, lo); f.computeBoundingBox();
  assert.ok(Math.abs(b.max.y - f.boundingBox.max.y) < 0.01 && b.min.y > 0.1, `${label}: sits where the flowers were`);
}
// Whole shrubs: [close, play zoom, distant, far], against the coded bramble's 1376, 452, 200 and 48, and the coded salal's and holly bush's (oregongrape) 640, 160, 160 and 48, the coded vine maple's 720, 180, 180 and 12, and the coded vase bush's (redosier, redelder) 1280, 360, 360 and 12, and the coded willow's (sitkawillow) 560, 140, 140 and 12, and the coded airy bush's (huckleberrybush) 1184, 404, 260 and 48.
const SHRUB_LIMIT = { blackberry: [1376, 452, 200, 48], salalbush: [640, 160, 160, 48], oregongrape: [640, 160, 160, 48], vinemaplebush: [720, 180, 180, 12], salmonberrybush: [1600, 520, 340, 48], redosier: [1280, 360, 360, 12], sitkawillow: [560, 140, 140, 12], huckleberrybush: [1184, 404, 260, 48], redelder: [1280, 360, 360, 12], oceanspraybush: [1600, 520, 340, 48], scotchbroom: [288, 288, 288, 288], snowberrybush: [1184, 404, 260, 48], nootkarose: [1600, 520, 340, 48] };
const BARE_LIMIT = { vinemaplebush: [176, 176, 176, 176], salmonberrybush: [176, 176, 176, 176], redosier: [176, 176, 176, 176], sitkawillow: [176, 176, 176, 176], huckleberrybush: [176, 176, 176, 176], redelder: [176, 176, 176, 176], oceanspraybush: [176, 176, 176, 176], snowberrybush: [176, 176, 176, 176], nootkarose: [176, 176, 176, 176] }; // (a deciduous one's winter stems, against G.twigs)
const SHRUB_TOP = { vinemaplebush: 0.68, salmonberrybush: 0.62, redosier: 0.64, sitkawillow: 0.95, huckleberrybush: 0.60, redelder: 0.7, oceanspraybush: 0.68, scotchbroom: 0.64 }; // (tall canes; taller than the 0.55 of a bush; the coded willow stood 0.86)
for (const [name, limits] of Object.entries(SHRUB_LIMIT)) for (const seed of [210, 241]) [0, 2, 1, 3].forEach((lod, level) => {
  const g = G.shrub(name, seed, lod), n = tris(g), label = `${name} ${seed} level ${level}`;
  assert.ok(n > 0 && n <= limits[level], `${label}: ${n} triangles, limit ${limits[level]}`);
  for (const key of ['position', 'normal', 'color']) assert.ok(g.attributes[key].array.every(Number.isFinite), `${label}: ${key} is sound`);
  g.computeBoundingBox(); const b = g.boundingBox;
  assert.ok(b.min.y >= -0.01 && b.min.y < 0.03, `${label}: stands on the ground`);
  assert.ok(b.max.y > 0.25 && b.max.y < (SHRUB_TOP[name] ?? 0.55) && Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z) < 0.68, `${label}: bush sized`);
  assert.equal(G.hasBareShrub(name), !!BARE_LIMIT[name], `${name}: its winter stems have a triangle limit here`);
  if (BARE_LIMIT[name]) {
    const w = G.sculptedBareShrub(name, seed, lod), m = tris(w); w.computeBoundingBox();
    assert.ok(m > 0 && m <= BARE_LIMIT[name][level], `${label} bare: ${m} triangles, limit ${BARE_LIMIT[name][level]}`);
    for (const key of ['position', 'normal', 'color']) assert.ok(w.attributes[key].array.every(Number.isFinite), `${label} bare: ${key} is sound`);
    assert.ok(w.boundingBox.min.y >= -0.01 && w.boundingBox.min.y < 0.03 && Math.abs(w.boundingBox.max.y - b.max.y) < 0.09, `${label} bare: on the ground, as tall as in leaf`);
    if (level === 0) { // the same stems: every point where the leafy one meets the ground is there in winter too
      const feet = q => { const a = q.attributes.position, s = new Set(); for (let i = 0; i < a.count; i++) if (a.getY(i) < 0.004) s.add(`${a.getX(i).toFixed(3)},${a.getZ(i).toFixed(3)}`); return [...s].sort().join(' '); };
      assert.equal(feet(w), feet(g), `${label}: the same stems all year`);
    }
  }
  assert.ok(g.userData.ao && g.userData.spots.length > 12 && g.userData.spots.every(s => s.length === 3 && s.every(Number.isFinite)), `${label}: says where its flowers sit`);
});
// The Oregon grape's own flower heads, up to nine a bush, against the coded spike's 168.
const { blossomHead, fruitHead } = await import('../js/render3d/botanical.js');
assert.ok(tris(blossomHead('racemes', '#f8e03c')) <= 168, 'Oregon grape flowers cost no more than the coded ones');
assert.ok(tris(blossomHead('cyme', '#f1ecd2')) <= 104 && tris(fruitHead('cyme', '#e7eef2')) <= 240, 'red-osier dogwood flowers and berries cost no more than the coded star and berries');
const { coneDot } = await import('../js/render3d/botanical.js');
assert.ok(tris(blossomHead('cone', '#f1ead0')) <= 320 && tris(fruitHead('cone', '#e2262a')) <= 360, 'red elderberry cones cost no more than the coded sprays');
assert.ok(tris(coneDot('#e2262a')) <= tris(G.blob('#e2262a', 0.035)) && tris(coneDot('#e2262a', true)) <= tris(G.blob('#e2262a', 0.035, 3)), 'nor at play zoom and beyond than the plain dot');
for (const map of BIOME_LIST) for (const p of mapCatalog(map.id).plants) if (p?.look.model === 'redelder') assert.equal(map.id, 'pnw', 'only the Northwest elderberry is rebuilt');
const { foamDot } = await import('../js/render3d/botanical.js');
assert.ok(tris(blossomHead('foam', '#f4ecd6')) <= 400 && tris(foamDot('#f4ecd6')) <= tris(G.blob('#f4ecd6', 0.035)) && tris(foamDot('#f4ecd6', true)) <= tris(G.blob('#f4ecd6', 0.035, 3)), 'an oceanspray plume costs no more than the coded plume, nor than the plain dot at play zoom and beyond');
for (const seed of [214, 245]) assert.ok(new Set(G.shrub('oceanspraybush', seed, 0).userData.spots.map(String)).size >= 9, 'a branch tip of its own for each of its up to nine plumes');
const { roseDot } = await import('../js/render3d/botanical.js');
assert.ok(tris(blossomHead('wildrose', '#f07aa8')) <= tris(blossomHead('star', '#f07aa8')) && tris(roseDot('#f07aa8')) <= tris(G.blob('#f07aa8', 0.035)) && tris(roseDot('#f07aa8', true)) <= tris(G.blob('#f07aa8', 0.035, 3)) && tris(fruitHead('rosehips', '#d23a2a')) <= tris(fruitHead('hips', '#d23a2a')), 'Nootka rose flowers and hips cost no more than the coded star and hips, nor than the plain dot at play zoom and beyond');
for (const name of ['nootkarose']) for (const v of [0, 1]) assert.ok(new Set(G.shrub(name, 200 + v * 31 + name.length, 0).userData.spots.map(String)).size >= 9, 'a cane tip or shoot of its own for each of its up to nine flowers');
for (const map of BIOME_LIST) for (const p of mapCatalog(map.id).plants) if (p?.look.model === 'nootkarose') assert.equal(map.id, 'pnw', 'only the Northwest rose is rebuilt');
const { broomDot } = await import('../js/render3d/botanical.js');
assert.ok(tris(blossomHead('broom', '#f5d31f')) <= 168 && tris(broomDot('#f5d31f')) <= tris(G.blob('#f5d31f', 0.035)) && tris(broomDot('#f5d31f', true)) <= tris(G.blob('#f5d31f', 0.035, 3)), 'a spray of broom flowers costs no more than the coded spike, nor than the plain dot at play zoom and beyond');
for (const seed of [211, 242]) assert.ok(new Set(G.shrub('scotchbroom', seed, 0).userData.spots.map(String)).size >= 9, 'a stem of its own for each of its up to nine sprays');
for (const map of BIOME_LIST) for (const p of mapCatalog(map.id).plants) if (p?.look.model === 'scotchbroom') assert.equal(map.id, 'pnw', 'only the Northwest broom is rebuilt');
for (const map of BIOME_LIST) for (const p of mapCatalog(map.id).plants) if (p?.look.model === 'oceanspraybush') assert.equal(map.id, 'pnw', 'only the Northwest oceanspray is rebuilt');
for (const map of BIOME_LIST) for (const p of mapCatalog(map.id).plants) if (p?.look.model === 'redosier') assert.equal(map.id, 'pnw', 'only the Northwest dogwood is rebuilt');
assert.ok(!mapCatalog('weald').plants.some(p => p?.look.type === 'willow' && p.look.model), 'the Weald sallow keeps the coded willow');
// The snowberry: berries at its twig ends from September until spring, on the bare twigs too, and only that species.
const { marbleDot } = await import('../js/render3d/botanical.js'), { plantPhase, plantPhaseOn } = await import('../js/data/plants.js');
assert.ok(tris(fruitHead('marbles', '#f4f6f4')) <= 240 && tris(blossomHead('pinkbells', '#f2c6d2')) <= 104 && tris(marbleDot('#f4f6f4')) <= tris(G.blob('#f4f6f4', 0.035)) && tris(marbleDot('#f4f6f4', true)) <= tris(G.blob('#f4f6f4', 0.035, 3)), 'snowberry berries and flowers cost no more than the coded ones at any zoom');
for (const seed of [213, 244]) assert.deepEqual(G.sculptedBareShrub('snowberrybush', seed, 0).userData.spots, G.shrub('snowberrybush', seed, 0).userData.spots, 'its berries hang from the same twig ends in leaf and bare');
for (const map of BIOME_LIST) for (const p of mapCatalog(map.id).plants) if (p?.look.winterBerries) {
  assert.ok(map.id === 'pnw' && p.look.model === 'snowberrybush', 'only the Northwest snowberry keeps its berries on bare twigs');
  assert.deepEqual([6, 7, 8, 9, 10, 11, 0, 2].map(m => plantPhase(p, m)), ['fruit', 'fall', 'fall', 'winter', 'winter', 'winter', 'spring', 'green'], 'its leaves turn and fall while it is in fruit');
  assert.deepEqual([65, 85, 105, 115, 25].map(d => plantPhaseOn(p, d, 3, 4)), ['fruit', 'fall', 'winter', 'winter', 'green'], 'day by day too');
}
assert.ok(tris(fruitHead('beads', '#e2332c')) <= 240, 'red huckleberry beads cost no more than the coded berries');
for (const map of BIOME_LIST) for (const p of mapCatalog(map.id).plants) if (p?.look.type === 'tule') assert.equal(p.look.model === 'bulrush', map.id === 'pnw', 'only the Northwest bulrush is rebuilt; the Weald reed keeps the coded rods');
for (const name of Object.keys(LIMIT)) assert.equal(G.hasSculptedHeads(name), !!HEADS_LIMIT[name], `${name}: its seed heads have a triangle limit here`);
for (const [name, limits] of Object.entries(HEADS_LIMIT)) for (const lo of [false, true]) {
  const g = G.sculptedHeads(name, lo), n = tris(g), label = `${name} heads ${lo ? 'light' : 'close'}`;
  assert.ok(n > 0 && n <= limits[+lo], `${label}: ${n} triangles, limit ${limits[+lo]}`);
  // (the slough sedge's clump stands for nearly two coded tufts, so bunchgrass-check limits it over a whole bank instead)
  if (name !== 'sloughsedge') for (const v of [0, 1]) assert.ok(n + tris(G.sculpted(name, v, lo)) <= LIMIT[name][+lo] + (name === 'bulrush' ? 0 : 20), `${label}: a clump with heads costs no more than the coded one with its dot`);
  for (const key of ['position', 'normal', 'color']) assert.ok(g.attributes[key].array.every(Number.isFinite), `${label}: ${key} is sound`);
  g.computeBoundingBox(); const b = g.boundingBox;
  if (G.isSingleSculpt(name) && b.min.y > 0.05) { // (tufts on the plant's own stems, under their points)
    const plant = G.sculpted(name, 0, lo); plant.computeBoundingBox();
    assert.ok(b.min.y > 0.25 && b.max.y < plant.boundingBox.max.y - 0.02, `${label}: hang below the points of the stems`);
    assert.equal(name, 'bulrush', `${label}: only the bulrush's heads hang on the plant's own stems`);
  } else assert.ok(b.min.y >= -0.01 && b.min.y < 0.03 && b.max.y < 0.7, `${label}: stalks from the ground`);
}
// Crowns (shape.model in tree-shapes.js): [close, play zoom, distant], against 2252, 568 and 176 for the coded fir 2604, 656 and 224 for the coded cedar, and 3532, 888 and 288 for the coded hemlock.
const CROWN_LIMIT = { douglasfir: [2200, 400, 150], redcedar: [2500, 480, 160], hemlock: [2800, 500, 160] };
const crowns = Object.values(G.TREE_SHAPES).filter(s => s.model && s.kind === 'conifer');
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
// Close up, the stem in the crown carries on the trunk: same width where the trunk ends, ridge for ridge
// (at the height each species is drawn at, the one the studio builds for).
const { statureShape } = await import('../js/render3d/tree-stature.js');
const drawn = mapCatalog('pnw').plants.filter(p => p && crowns.includes(G.TREE_SHAPES[p.look.type]));
assert.deepEqual(new Set(drawn.map(p => G.TREE_SHAPES[p.look.type])), new Set(crowns), 'every sculpted conifer is measured');
for (const shape of drawn.map(p => statureShape(p, G.TREE_SHAPES[p.look.type]))) {
  const { trunk, crown } = G.treeParts(shape, 500), t = trunk.attributes.position, c = crown.attributes.position, top = trunk.boundingBox?.max.y ?? (trunk.computeBoundingBox(), trunk.boundingBox.max.y);
  const tip = Math.max(...Array.from({ length: 24 }, (_, i) => c.getY(i)));
  for (let i = 0; i < 24; i++) if (c.getY(i) < tip - .1) {
    const k = (tip - top) / (tip - c.getY(i)), x = c.getX(i) * k, z = c.getZ(i) * k; // (the stem's edge, at the trunk's top)
    let gap = Infinity; for (let j = 0; j < t.count; j++) if (t.getY(j) > top - 1e-3) gap = Math.min(gap, Math.hypot(t.getX(j) - x, t.getZ(j) - z));
    assert.ok(c.getY(i) < top && gap < .003, `${shape.model}: the stem meets the trunk (${gap.toFixed(4)} apart)`);
  }
}
// Whole broadleaves: leaves, wood and winter wood at [close, play zoom, distant], against what broadleaf() and bareTree() cost for the same shape.
const TREE_LIMIT = { redalder: { crown: [1440, 360, 200], trunk: [436, 396, 184], bare: [896, 328, 112] }, bigleafmaple: { crown: [1440, 360, 200], trunk: [436, 396, 184], bare: [896, 328, 112] }, oregonoak: { crown: [1440, 360, 200], trunk: [436, 396, 184], bare: [896, 328, 112] } };
TREE_LIMIT.cottonwood = { crown: [1680, 420, 200], trunk: [512, 464, 184], bare: [896, 328, 112] };
TREE_LIMIT.paperbirch = TREE_LIMIT.redalder; // (it replaced the same coded alder)
TREE_LIMIT.oregonash = { crown: [1440, 360, 200], trunk: [436, 396, 184], bare: [896, 328, 112] };
const TREE_METRES = { cottonwood: 40, paperbirch: 20, oregonash: 20 }; // (heightM, where the 25 m used for the others would not stretch it)
const trees = Object.entries(G.TREE_SHAPES).filter(([, s]) => s.model && s.kind === 'broad'), LODS = [0, G.MID, 1], BARE = [0, 1, 3];
for (const model of ['redalder', 'bigleafmaple', 'cottonwood', 'oregonoak', 'paperbirch', 'oregonash']) assert.ok(trees.some(([, s]) => s.model === model), `the ${model} asks for its model`);
for (const [type, plain] of trees) for (const seed of [500, 501]) {
  const limit = TREE_LIMIT[plain.model]; assert.ok(limit, `${plain.model} has a triangle limit here`);
  const shape = statureShape({ heightM: TREE_METRES[plain.model] ?? 25, look: { type } }, plain), limbs = [], lifts = new Set();
  assert.ok(Math.abs(G.forkHeight(plain) - G.treeParts(plain, seed).trunk.userData.canopyTrunks[0].to[1]) < .002, `${type}: bark strips stop below its first limb`);
  for (let level = 0; level < 3; level++) {
    const { crown, trunk } = G.treeParts(shape, seed, LODS[level]), bare = G.bareTree(shape, seed, BARE[level]);
    for (const [part, g] of Object.entries({ crown, trunk, bare })) {
      const label = `${type} ${part} ${seed} level ${level}`, n = tris(g);
      assert.ok(n > 0 && n <= limit[part][level], `${label}: ${n} triangles, limit ${limit[part][level]}`);
      for (const key of ['position', 'normal', 'color']) assert.ok(g.attributes[key].array.every(Number.isFinite), `${label}: ${key} is sound`);
      g.computeBoundingBox();
      if (part !== 'crown') { assert.ok(Math.abs(g.boundingBox.min.y) < .02, `${label}: stands on the ground`); assert.equal(g.userData.canopyTrunks.length, 1); limbs.push(g.userData.canopyBranches); }
      lifts.add(JSON.stringify(g.userData.lift));
    }
    assert.ok(crown.attributes.color.array.every(c => c >= 0 && c <= 1.001) && crown.userData.gain?.length === 3, `${type}: colours fit the zoomed-out tree pictures`);
    assert.ok(Math.abs(crown.boundingBox.max.y - shape.height - shape.lift) < .03, `${type}: as tall as its species`);
  }
  assert.equal(lifts.size, 1, `${type}: every level, leaves and winter, is stretched the same`);
  assert.ok(limbs.every(l => l.length >= limbs[0].length && JSON.stringify(l.slice(0, limbs[0].length)) === JSON.stringify(limbs[0])), `${type}: the same limbs at every level and in winter`);
}
// A modelled spring bulb (dormant) stands green and flowers in spring, then lies down as straw until the next; no other plant does.
{
  const [{ Game }, { Scene }, { Flora }, { DAYS_PER_MONTH }] = await Promise.all(['../js/game.js', 'three', '../js/render3d/flora.js', '../js/config.js'].map(f => import(f)));
  const g = new Game(); g.newGame(1987, 'free', 'standard', 'pnw', 287);
  const draw = (key, month) => { // [height over width of its leaves, red over green, stalks in flower]
    const w = g.world, flora = new Flora(new Scene(), { catalog: g.catalog }), leaves = [], flowers = [], real = flora.pool.bind(flora);
    w.ground.fill(0); g.border.ground.fill(0); g.day = (month + .5) * DAYS_PER_MONTH;
    for (let y = 33; y < 37; y++) for (let x = 38; x < 42; x++) w.setPlant(w.idx(x, y), g.catalog.plants.find(p => p?.key === key), 1);
    flora.pool = (name, ...rest) => { const pool = real(name, ...rest), to = name.startsWith(`tuft:${key}:`) ? leaves : name === `flower:${key}` ? flowers : null; return to ? { add: (...a) => { to.push(a); return pool.add(...a); } } : pool; };
    flora.rebuild(g, true); assert.ok(leaves.length > 8, `${key} is drawn in month ${month}`);
    return [leaves[0][4] / leaves[0][3], leaves[0][7][0] / leaves[0][7][1], flowers.length];
  };
  const spring = draw('camas', 1), july = draw('camas', 4), winter = draw('camas', 9), lupine = draw('lupine', 6);
  assert.ok(spring[0] === 1 && spring[1] < .8 && spring[2] > 8, 'camas is green and in flower in spring');
  for (const m of [july, winter]) assert.ok(m[0] < .5 && m[1] > .8 && !m[2], 'camas lies withered from summer to winter');
  assert.equal(lupine[0], 1, 'a plant without a rest underground keeps standing');
}
const asked = new Set(BIOME_LIST.flatMap(b => mapCatalog(b.id ?? b.key ?? b).plants.map(p => p?.look?.model).filter(Boolean)));
for (const name of ['swordfern', 'skunkcabbage', 'lupine', 'cattail', 'fireweed', 'oregonsunshine', 'camas', 'fescue', 'wildrye', 'yarrow', 'sloughsedge', 'blackberry', 'salalbush', 'oregongrape', 'vinemaplebush', 'salmonberrybush', 'redosier', 'sitkawillow', 'huckleberrybush', 'redelder', 'oceanspraybush', 'nootkarose', 'scotchbroom']) assert.ok(asked.has(name), `the ${name} asks for its model`);
for (const name of asked) assert.ok(LIMIT[name] || SHRUB_LIMIT[name], `${name} has a triangle limit here`);
console.log('Sculpted plants pass:', Object.keys(LIMIT).map(k => `${k} ${tris(G.sculpted(k, 0))} close, ${tris(G.sculpted(k, 0, true))} light`).join('; '));
console.log('Sculpted shrubs pass:', Object.keys(SHRUB_LIMIT).map(k => `${k} ${[0, 2, 1, 3].map(l => tris(G.shrub(k, 210, l))).join(' / ')}`).join('; '));
console.log('Sculpted crowns pass:', Object.keys(CROWN_LIMIT).map(k => `${k} ${[0, 1, 2].map(l => tris(G.sculptedCrown(k, 0, l, 2.95))).join(' / ')}`).join('; '));
console.log('Sculpted trees pass:', trees.map(([k, s]) => `${k} ${LODS.map(l => { const t = G.treeParts(s, 500, l); return `${tris(t.crown)} + ${tris(t.trunk)}`; }).join(' / ')}`).join('; '));
