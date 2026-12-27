// The drawn current never runs uphill (js/render3d/water-build.js channelFlow, decision 0075):
//   node tools/creek-flow-check.mjs [maps] [--report]
// At the middle of every creek tile the current as drawn (Terrain.flowAt, what the ripples, leaves and white
// water ride) is compared with the drawn water's own level (Terrain.waterAt) half a tile up and down that
// current. Where the water climbs that way it may stand (a pool backed up behind a hump), never run. On every map
// with creeks: as generated; then, over several seeds, with what players and beavers do to creeks: a pond dug
// across one, a hollow dug in its bed, a new creek dug off it, a dam, a loop,
// a wide stretch by a marsh, a stretch run dry.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) }) };
const THREE = await import('three');
const { Terrain } = await import('../js/render3d/terrain.js');
const { Game } = await import('../js/game.js');
const { ToolActions } = await import('../js/tool-actions.js');
const { BIOME_LIST } = await import('../js/biome.js');
const { T, LEVEL } = await import('../js/config.js');
const { mulberry32 } = await import('../js/rng.js');

const args = process.argv.slice(2), report = args.includes('--report');
const maps = args.find(a => !a.startsWith('--'))?.split(',') ?? BIOME_LIST.map(b => b.id);
const SEEDS = [3, 11, 29];
const STANDS = 0.15; // (a current this slow, of a creek's 0.7, reads as still water)
const FALLS = 0.1, RUNS = 0.3; // (and where it falls this much a tile it does run: stopping the water isn't a fix)
const CLIMB = 0.08;  // (height levels a tile: 2.4 cm of the 30 cm a level draws; tile steps smoothed over corners leave this much)

const atlas = { tex: null, uv: {}, slot: {} };
for (let s = 0; s < 4; s++) { atlas.uv[T.PASTURE + '|' + s + '|0'] = [0, 0, 1, 1]; atlas.slot[T.PASTURE + '|' + s + '|0'] = 0; }
// each creek tile as drawn: how fast the water runs there, and how much it climbs the way it runs
function look(t, was) {
  const c = t.wc, f = [0, 0], out = { tiles: 0, running: 0, bad: [], back: [], stalled: 0, slopes: 0, flow: new Map() };
  for (const k of c.tiles) {
    if (!c.wet[k] || c.kind[k] !== T.CREEK) continue;
    const x = k % t.TW + t.X0 + 0.5, z = Math.floor(k / t.TW) + t.Y0 + 0.5;
    out.tiles++;
    t.flowAt(x, z, f);
    const speed = Math.hypot(f[0], f[1]);
    if (speed > STANDS) out.running++;
    if (speed < 0.01) continue;
    out.flow.set(x + ',' + z, [f[0] / speed, f[1] / speed]);
    const dx = f[0] / speed / 2, dz = f[1] / speed / 2, climb = (t.waterAt(x + dx * 0.99, z + dz * 0.99) - t.waterAt(x - dx * 0.99, z - dz * 0.99)) / LEVEL;
    if (climb < -FALLS) { out.slopes++; if (speed < RUNS) out.stalled++; }
    if (speed <= STANDS) continue;
    // (level water has no uphill to show: cut near its source, it must still run the way it did. Cut elsewhere, a level canal may properly turn)
    const w0 = was?.get(x + ',' + z);
    if (w0 && climb > -0.02 && (w0[0] * f[0] + w0[1] * f[1]) / speed < -0.3) out.back.push([Math.floor(x), Math.floor(z)]);
    if (climb > CLIMB) out.bad.push([Math.floor(x), Math.floor(z), +climb.toFixed(2), +speed.toFixed(2)]);
  }
  return out;
}
const creeks = w => [...Array(w.n).keys()].filter(i => w.terrain[i] === T.CREEK && i % w.w > 4 && i % w.w < w.w - 5 && i / w.w > 4 && i / w.w < w.h - 5);
const EDITS = {
  'a pond dug across it': (g, act, rand) => { const w = g.world, c = creeks(w), i = c[Math.floor(rand() * c.length)]; act.apply('pond', [-1, 0, 1].flatMap(y => [-1, 0, 1].map(x => i + y * w.w + x))); },
  'a hollow in its bed': (g, act, rand) => { const w = g.world, c = creeks(w), i = c[Math.floor(rand() * c.length)]; w.carve(i % w.w, Math.floor(i / w.w), 0.5); },
  'a creek dug off it': (g, act, rand) => {
    const w = g.world, c = creeks(w), i = c[Math.floor(rand() * c.length)], side = rand() < 0.5 ? -1 : 1, line = [];
    for (let k = 1; k < 14; k++) { const x = i % w.w + side * k, y = Math.floor(i / w.w); if (x > 3 && x < w.w - 4) line.push(y * w.w + x); }
    act.apply('creek', line);
  },
  'a beaver dam': (g, act, rand) => { const c = creeks(g.world); g.wildlife.buildDam(c[Math.floor(rand() * c.length)], 1); g.weather = 'rain'; if (g.water) for (let d = 0; d < 20; d++) g.water.step(g); },
  'a loop dug beside it': (g, act, rand) => { // (leaves the creek and comes back: two ways down)
    const w = g.world, c = creeks(w), i = c[Math.floor(rand() * c.length)], x0 = i % w.w, y0 = Math.floor(i / w.w), side = x0 > w.w / 2 ? -1 : 1, line = [];
    for (let k = 1; k <= 5; k++) line.push([x0 + side * k, y0], [x0 + side * k, y0 + 7]);
    for (let y = y0; y <= y0 + 7; y++) line.push([x0 + side * 5, y]);
    act.apply('creek', line.filter(([x, y]) => x > 3 && y > 3 && x < w.w - 4 && y < w.h - 4).map(([x, y]) => w.idx(x, y)));
  },
  'a creek two tiles wide, by a marsh': (g, act, rand) => {
    const w = g.world, c = creeks(w), at = Math.floor(rand() * Math.max(1, c.length - 16)), run = c.slice(at, at + 16);
    act.apply('creek', run.map(i => i + 1)); act.apply('marsh', run.flatMap(i => [i + 2, i + 3, i + 4]));
  },
  'a dry stretch near its source': (g, act, rand) => { const w = g.world, y0 = 5 + Math.floor(rand() * 5); for (const i of creeks(w)) if (i / w.w >= y0 && i / w.w < y0 + 3) w.terrain[i] = T.PASTURE; },
  'a dry stretch': (g, act, rand) => { const w = g.world, c = creeks(w), at = Math.floor(rand() * c.length); for (const i of c.slice(at, at + 5)) w.terrain[i] = T.PASTURE; },
};
let checks = 0, failed = 0;
const judge = (name, r) => {
  const ok = !r.bad.length && !r.back.length && r.stalled <= Math.max(2, r.slopes * 0.05);
  ok ? checks++ : failed++;
  if (!ok || report) console.log(`${ok ? 'PASS' : 'FAIL'} ${name}: ${r.running} of ${r.tiles} creek tiles run, ${r.stalled} of ${r.slopes} sloping ones don't${ok ? '' : `, ${r.back.length} turned back ${JSON.stringify(r.back.slice(0, 6))}, ${r.bad.length} uphill (x,y,climb,speed): ${JSON.stringify(r.bad.sort((a, b) => b[2] - a[2]).slice(0, 6))}`}`);
};
for (const map of maps) {
  const farm = runSeed => { const g = new Game(); g.newGame(1987, 'free', 'standard', map, runSeed); g.autosave = false; g.money = 1e7; return g; };
  const g0 = farm(1), t = new Terrain(new THREE.Scene(), atlas);
  t.setWorld(g0.world, g0.border);
  const r0 = look(t);
  if (!r0.tiles) continue;
  assert.ok(r0.running > r0.tiles * 0.5, `${map}: most of the creek runs (${r0.running} of ${r0.tiles})`);
  judge(`${map} as generated`, r0);
  for (const seed of SEEDS) for (const [name, edit] of Object.entries(EDITS)) {
    const g = farm(seed), rand = mulberry32(seed * 7919 + name.length);
    edit(g, new ToolActions(g), rand);
    g.refreshEnvironment(); g.world.hv++;
    t.setWorld(g.world, g.border);
    judge(`${map}, ${name}, seed ${seed}`, look(t, name === 'a dry stretch near its source' ? r0.flow : null));
  }
}
console.log(`${checks} creeks run downhill as drawn${failed ? `, ${failed} FAILED` : ''}.`);
if (failed) process.exit(1);
