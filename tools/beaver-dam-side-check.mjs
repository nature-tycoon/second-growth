// A beaver dam holds its pond up behind it, never in front (decision 0034):
//   node tools/beaver-dam-side-check.mjs [--report]
// The truth for "upstream" is the drawn current before the dam is there (Terrain.flowAt, creek-flow-check). On every
// map with beavers, over several seeds, on the creek as made and as a player digs it (a side creek, a loop, a short
// link to the river, a pond across it, the creek filled in below), at sites where beavers would build, new and full
// grown: the pond's ground is all upstream; the drawn water stands at the pond's level just above the dam and no
// higher than the creek did just below it; the mounds face down the creek. Then dams from older saves.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) }) };
const THREE = await import('three');
const { Terrain } = await import('../js/render3d/terrain.js');
const { beaverDam } = await import('../js/render3d/geometry/sculpted.js');
const { Game } = await import('../js/game.js');
const { ToolActions } = await import('../js/tool-actions.js');
const { BIOME_LIST } = await import('../js/biome.js');
const { T, F, LEVEL, isWater } = await import('../js/config.js');
const { SITE_WET, SITE_OPEN } = await import('../js/sim/beaver-ponds.js');
const { waterModel } = await import('../js/sim/hollis-water.js');

const report = process.argv.includes('--report'), SEEDS = [3, 11, 29], SITES = 5;
const SAME = 0.03; // (height levels: under 1 cm as drawn)
const atlas = { tex: null, uv: {}, slot: {} };
for (let s = 0; s < 4; s++) { atlas.uv[T.PASTURE + '|' + s + '|0'] = [0, 0, 1, 1]; atlas.slot[T.PASTURE + '|' + s + '|0'] = 0; }
const farm = (map, seed) => { const g = new Game(); g.newGame(1987, 'free', 'standard', map, seed); g.autosave = false; g.money = 1e7; return g; };
const all = (w, t) => [...Array(w.n).keys()].filter(i => w.terrain[i] === t);
// the creek's tile `up` rows above where the river's bank starts
const creekAt = (w, up) => { const y = Math.min(...all(w, T.RIVER).map(i => (i / w.w) | 0)) - up; return all(w, T.CREEK).find(i => ((i / w.w) | 0) === y); };
const EDITS = {
  'as made': () => {},
  'a side creek dug off it': (g, act) => { const i = creekAt(g.world, 22); act.apply('creek', Array.from({ length: 12 }, (_, k) => i + k + 1)); },
  'a loop dug beside it': (g, act) => { const w = g.world, i = creekAt(w, 22), l = []; for (let k = 1; k <= 5; k++) l.push(i + k, i + 7 * w.w + k); for (let k = 0; k <= 7; k++) l.push(i + k * w.w + 5); act.apply('creek', l); },
  'a short link to the river': (g, act) => { const w = g.world, i = creekAt(w, 25), l = [1, 2, 3, 4].map(k => i + k); for (let k = 0; k < 26; k++) l.push(i + 4 + k * w.w); act.apply('creek', l.filter(j => w.terrain[j] !== T.RIVER)); },
  'a pond dug across it': (g, act) => { const w = g.world, i = creekAt(w, 15); act.apply('pond', [-1, 0, 1].flatMap(y => [-1, 0, 1].map(x => i + y * w.w + x))); },
  'filled in below': g => { const w = g.world; for (const i of [5, 6, 7].map(k => creekAt(w, k))) w.terrain[i] = T.PASTURE; w.hv++; },
};
const tally = { dams: 0, bad: [], fell: 0 }, fail = why => tally.bad.push(why);
const fill = g => { g.weather = 'rain'; for (let d = 0; d < 30; d++) g.water.step(g); };
const show = (t, g) => { g.refreshEnvironment(); t.setWorld(g.world, g.border); };

// how a standing dam's pond lies: `flow` the current at its site before it was built, `before` the water as drawn then
function judge(name, g, t, site, flow, was, before) {
  const w = g.world, b = g.water.basins.find(b => b.kind === 'dam' && b.site === site), sx = site % w.w, sy = (site / w.w) | 0;
  tally.dams++;
  if (!b?.dam.length) return fail(`${name}: no dam line`);
  const [ax, ay] = b.axis, side = i => (i % w.w - sx) * ax + (((i / w.w) | 0) - sy) * ay;
  if (ax * flow[0] + ay * flow[1] < 0.2) return fail(`${name}: faces ${b.axis} in a current of ${flow.map(v => v.toFixed(1))}`);
  // the ground: nothing newly wet, or raised, below it
  const wetBelow = [...Array(w.n).keys()].filter(i => side(i) > 0 && ((isWater(w.terrain[i]) && w.terrain[i] !== was[i]) || w.waterOwner[i] === g.water.basins.indexOf(b)));
  if (wetBelow.length) fail(`${name}: ${wetBelow.length} tiles flooded below the dam`);
  // the water as drawn, over each edge of the dam
  for (const [a, c] of b.dam) {
    const x = a % w.w + 0.5, y = ((a / w.w) | 0) + 0.5, pond = b.shown * LEVEL, above = t.waterAt(x, y);
    // (a creek running in beside it may stand higher, and shares its corners: never lower)
    const inlet = [-1, 0, 1].some(dy => [-1, 0, 1].some(dx => { const j = a + dy * w.w + dx; return isWater(w.terrain[j]) && !(w.waterLevel[j] <= b.shown + 0.001); }));
    if (Number.isFinite(w.waterLevel[a]) && (above < pond - SAME * LEVEL || (above > pond + SAME * LEVEL && !inlet))) fail(`${name}: drawn ${(above / LEVEL).toFixed(2)} behind the dam, its pond at ${b.shown}`);
    for (const d of [0.52, 0.7, 0.9, 1.2]) for (const s of [-0.4, 0, 0.4]) {
      const px = x + ax * d + ay * s, py = y + ay * d + ax * s, now = t.waterAt(px, py), old = before(px, py), ground = t.groundAt(px, py);
      if (!(now > ground)) continue; // (dry, or the sheet under the ground)
      if (!(now <= Math.max(old === old ? old : -Infinity, ground) + SAME * LEVEL)) { fail(`${name}: water stands ${((now - (old > ground ? old : ground)) / LEVEL).toFixed(2)} levels higher ${d} below the dam than before it`); return; }
    }
    if (c === site + ax + ay * w.w && isWater(w.terrain[c])) { const drop = (t.waterAt(x, y) - t.waterAt(x + ax * 0.6, y + ay * 0.6)) / LEVEL; if (drop > 0.05) tally.fell++; else fail(`${name}: no drop over the dam (${drop.toFixed(2)})`); }
  }
}
const groundOf = w => (x, z) => { const X = Math.floor(x), Z = Math.floor(z), u = x - X, v = z - Z, a = w.vert(X, Z), b = w.vert(X + 1, Z), c = w.vert(X + 1, Z + 1), d = w.vert(X, Z + 1); return (u >= v ? a + (b - a) * u + (c - b) * v : a + (c - d) * u + (d - a) * v) * LEVEL; };

const maps = BIOME_LIST.map(b => b.id).filter(id => farm(id, 1).catalog.animals.some(d => d.damBuilder));
assert.ok(maps.includes('pnw') && maps.includes('weald'), 'the maps with beavers');
const t = new Terrain(new THREE.Scene(), atlas), t0 = new Terrain(new THREE.Scene(), atlas);
for (const map of maps) for (const seed of SEEDS) for (const [edit, dig] of Object.entries(EDITS)) {
  const make = () => { const g = farm(map, seed); dig(g, new ToolActions(g)); g.refreshEnvironment(); g.world.hv++; g.water.sync(); return g; };
  const g0 = make(), w0 = g0.world; show(t0, g0);
  const sites = all(w0, T.CREEK).filter(i => { const p = g0.water.damPotential(i); return p.wet >= SITE_WET && p.open >= SITE_OPEN; });
  assert.ok(sites.length >= 5, `${map}, ${edit}: somewhere to build (${sites.length})`);
  for (let k = 0; k < SITES; k++) {
    const site = sites[Math.floor((k + (seed % 7) / 7) * sites.length / SITES)], flow = [0, 0];
    t0.flowAt(site % w0.w + 0.5, ((site / w0.w) | 0) + 0.5, flow);
    const l = Math.hypot(...flow); if (l < 0.1) continue; // (standing water: no upstream to hold to)
    const g = make(), was = g.world.terrain.slice(); g.wildlife.buildDam(site, k % 2); fill(g); show(t, g); t.groundAt = groundOf(g.world);
    judge(`${map}, ${edit}, seed ${seed}, (${site % w0.w},${(site / w0.w) | 0}) ${k % 2 ? 'full' : 'new'}`, g, t, site, flow.map(v => v / l), was, t0.waterAt);
  }
}
const built = tally.dams;

// the drawn mound: its sticks run down the +z face, which flora.js turns to the way the dam faces
{
  const p = beaverDam().attributes.position.array; let front = 0, back = 0;
  for (let i = 0; i < p.length; i += 3) { front = Math.max(front, p[i + 2]); back = Math.max(back, -p[i + 2]); }
  if (!(front > back)) fail(`the dam's model reaches ${front.toFixed(2)} downstream, ${back.toFixed(2)} upstream`);
}
// a marsh beside a standing dam, on a creek cut off below, doesn't turn the dam to drain into it
for (const map of maps) for (const dir of [-1, 1]) for (const back of [2, 6, 10]) {
  const g = farm(map, 3), w = g.world; EDITS['filled in below'](g); g.refreshEnvironment(); g.water.sync();
  const cut = creekAt(w, 8), site = cut - back * w.w; if (w.terrain[site] !== T.CREEK) continue;
  g.wildlife.buildDam(site, 1); fill(g);
  const dam = () => g.water.basins.find(b => b.kind === 'dam'), axis = [...dam().axis], cells = dam().cells.length;
  // (as the land under the pond's margin, whatever stands on it today: a dug marsh, or an old beaver meadow's)
  g.water.base[site + dir] = T.MARSH; w.hv++; fill(g);
  tally.dams++; tally.marsh = (tally.marsh || 0) + 1;
  if (String(dam().axis) !== String(axis)) fail(`${map}, a marsh beside the dam (${dir}, ${back}): turned from ${axis} to ${dam().axis}, ${cells} tiles of pond to ${dam().cells.length}`);
}
assert.ok(tally.marsh >= 8, `marshes beside dams looked at (${tally.marsh})`);
// a save with its dam turned to face up the creek, as one built beside a dug pond could be: it turns round
for (const map of maps) {
  const g = farm(map, 3), w = g.world, was = w.terrain.slice(), site = all(w, T.CREEK).filter(i => g.water.damPotential(i).wet >= 30)[4], flow = [0, 0];
  show(t0, g); t0.flowAt(site % w.w + 0.5, ((site / w.w) | 0) + 0.5, flow);
  const before = t0.waterAt; g.wildlife.buildDam(site, 1); fill(g);
  const data = structuredClone(g.saveData()); for (const b of data.world.water.basins) if (b.kind === 'dam') b.axis = b.axis.map(v => -v);
  const r = new Game(); assert.equal(r.restoreSave(data), true); fill(r); show(t, r); t.groundAt = groundOf(r.world);
  judge(`${map}, saved facing upstream`, r, t, site, flow, was, before);
  const again = new Game(); assert.equal(again.restoreSave(structuredClone(r.saveData())), true);
  assert.deepEqual(again.water.serialize(), r.water.serialize(), `${map}: and saves the same`);
}
// a Sussex farm from before its dams were on the water model: a round pool on both sides of each
{
  const g0 = farm('weald', 3); show(t0, g0);
  const sites = all(g0.world, T.CREEK).filter(i => g0.water.damPotential(i).wet >= SITE_WET);
  for (const site of [sites[4], sites[Math.floor(sites.length / 2)], sites.at(-6)]) {
    waterModel.enabled = false;
    let data, was;
    try { const g = farm('weald', 3); was = g.world.terrain.slice(); g.wildlife.buildDam(site); data = structuredClone(g.saveData()); } finally { waterModel.enabled = true; }
    const w = g0.world, r = new Game(), flow = [0, 0]; t0.flowAt(site % w.w + 0.5, ((site / w.w) | 0) + 0.5, flow);
    assert.equal(r.restoreSave(data), true); fill(r); show(t, r); t.groundAt = groundOf(r.world);
    judge(`weald, old save (${site % w.w},${(site / w.w) | 0})`, r, t, site, flow, was, t0.waterAt);
    assert.equal(r.water.basins.find(b => b.site === site).rise, 1, 'an old dam loads full grown');
  }
}
if (report || tally.bad.length) for (const b of tally.bad) console.log('FAIL ' + b);
assert.ok(built >= 100 && tally.fell >= 100, `enough dams looked at (${built}, ${tally.fell} drops)`);
console.log(`${tally.dams} dams on ${maps.join(' and ')}: ${tally.bad.length ? `${tally.bad.length} FAILED` : 'every pond stands behind its dam, and the creek below runs at its own level'}.`);
if (tally.bad.length) process.exit(1);
