// Leaning and snapped trees (sim/tree-lean.js, sim/disturbance.js; decision 0028): a storm leaves
// trees leaning and snapped beside those it throws, slope and edge trees carry a small growth lean,
// most trees stand straight, and leans and stubs save and load.
//   node tools/tree-lean-check.mjs [--report]
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
const { Game } = await import('../js/game.js');
const { World } = await import('../js/world.js');
const { setBiome } = await import('../js/biome.js');
const { PLANT } = await import('../js/data/plants.js');
const { windstorm, windOutcome } = await import('../js/sim/disturbance.js');
const { STORM_LEAN, stormLeaned, growthLean, leanPose, leanShift } = await import('../js/sim/tree-lean.js');
const { snagPose, logSpot } = await import('../js/sim/ground-obstacles.js');
const { mulberry32 } = await import('../js/rng.js');
const { F, isWater } = await import('../js/config.js');

const report = process.argv.includes('--report');
let checks = 0;
function check(name, fn) { fn(); checks++; console.log('PASS ' + name); }
const tilt = v => (v & 15) * 2;

function forest(key = 'fir', size = 30, moist = 0.6) {
  setBiome('pnw');
  const w = new World(size, size);
  w.moist.fill(moist); w.soil.fill(0.8);
  for (let i = 0; i < w.n; i++) w.setPlant(i, PLANT[key], 1, 120 * 80);
  w.lean.fill(0); // (a stand laid out at once: no growth lean, so any lean below is the storm's)
  return { world: w, catalog: w.catalog, rng: mulberry32(7), diff: { disasters: 1 }, stats: {}, flags: {}, day: 1, month: 9, dryStreak: 0 };
}

check('A storm leaves leaning and snapped trees next to thrown ones', () => {
  const tot = { thrown: 0, snapped: 0, leaned: 0, stubs: 0, tops: 0 };
  for (let s = 1; s <= 6; s++) {
    const g = forest(); g.rng = mulberry32(s);
    const r = windstorm(g, { severity: 0.6, patch: [400, 400] }), w = g.world;
    for (const k of ['thrown', 'snapped', 'leaned']) tot[k] += r[k];
    assert.equal(r.killed, r.thrown + r.snapped, 'leaned trees live');
    for (let i = 0; i < w.n; i++) {
      if (w.feature[i] === F.SNAG && w.fall[i]) { tot.stubs++; assert.equal(w.tree[i] && w.lean[i] ? 1 : 0, 0); }
      if (w.feature[i] === F.LOG && w.fall[i]) tot.tops++;
      if (stormLeaned(w, i)) assert.ok(w.tree[i], 'a storm lean only on a living tree');
      if (!w.tree[i]) assert.equal(w.lean[i], 0, 'no lean without a tree');
    }
  }
  if (report) console.log('  ', tot);
  assert.ok(tot.leaned > 0 && tot.snapped > 0 && tot.thrown > 0, JSON.stringify(tot));
  assert.ok(tot.stubs === tot.snapped, 'every snapped tree leaves a stub on a free tile');
  assert.ok(tot.thrown > tot.snapped && tot.snapped > tot.leaned * 0.5, JSON.stringify(tot));
});

check('Outcomes follow the tree and the ground: windfirm breaks, wet ground tips, an old lean goes over', () => {
  const g = forest(); const w = g.world, i = 5 * 30 + 5;
  const share = (p, u0 = 0) => { const n = { lean: 0, snap: 0, throw: 0 }; for (let k = 0; k < 100; k++) n[windOutcome(w, i, p, (k + 0.5) / 100)]++; return n; };
  const fir = share(PLANT.fir), cedar = share(PLANT.cedar);
  assert.ok(fir.snap > cedar.snap, 'the windfirm tree snaps more');
  w.moist[i] = 1; const wet = share(PLANT.fir); assert.ok(wet.snap < fir.snap && wet.throw > fir.throw, 'wet ground tips the root plate');
  w.lean[i] = (3 << 4) | STORM_LEAN; assert.equal(windOutcome(w, i, PLANT.fir, 0), 'throw');
});

check('A snapped stub stands short; logs of a storm lie downwind', () => {
  const g = forest(); g.rng = mulberry32(3);
  windstorm(g, { severity: 0.6, patch: [400, 400] });
  const w = g.world;
  let stub = -1, plain = -1;
  for (let i = 0; i < w.n; i++) if (w.feature[i] === F.SNAG) { if (w.fall[i]) stub = i; else plain = i; }
  assert.ok(stub >= 0);
  const [, , sh] = snagPose(w, stub % w.w, stub / w.w | 0, stub);
  assert.ok(sh < 0.5, `stub height ${sh}`);
  const yaws = [];
  for (let i = 0; i < w.n; i++) if (w.feature[i] === F.LOG && w.fall[i]) {
    const [, , yaw] = logSpot(w, i % w.w, i / w.w | 0, false), a = (w.fall[i] - 1) * Math.PI / 8;
    const along = Math.abs(Math.cos(yaw) * Math.cos(a) - Math.sin(yaw) * Math.sin(a)); // (axis (cos yaw, -sin yaw) against the fall)
    yaws.push(along);
  }
  assert.ok(yaws.length && yaws.every(c => c > 0.9), 'logs line up with the wind');
});

check('Storm-leaned trees die sooner than upright ones', () => {
  const g = new Game(); g.newGame(1987, 'free', 'standard', 'pnw');
  const w = g.world, trees = [];
  // (the starting farm has a couple of dozen grown trees: plant grown firs on open, dry ground for a real sample)
  for (let i = 0; i < w.n && trees.length < 600; i += 7) {
    if (!w.tree[i] && !w.feature[i] && w.struct[i] < 0 && !isWater(w.terrain[i]) && w.moist[i] > 0.35) w.setPlant(i, PLANT.fir, 0.9, 120 * 60);
    if (w.tree[i] && w.treeG[i] > 0.6) trees.push(i);
  }
  assert.ok(trees.length >= 300, `${trees.length} trees`);
  const lean = trees.filter((_, k) => k % 2 === 0), up = trees.filter((_, k) => k % 2);
  for (const i of lean) w.lean[i] = (2 << 4) | 8;
  for (const i of up) w.lean[i] = 0;
  g.events.daily = () => {}; // (no storms or fire: only the trees' own hazard)
  for (let d = 0; d < 120 * 5; d++) g.dailyTick();
  const alive = list => list.filter(i => w.tree[i] && w.treeG[i] > 0.5).length / list.length;
  if (report) console.log(`   alive after 5 years of ${trees.length}: leaning ${alive(lean).toFixed(2)}, upright ${alive(up).toFixed(2)}`);
  assert.ok(alive(lean) < alive(up) - 0.15, `leaning ${alive(lean)} upright ${alive(up)}`);
});

check('Edge and slope trees carry a small growth lean; most trees stand straight', () => {
  for (const map of ['pnw', 'atlanta', 'amazon', 'serengeti']) {
    const g = new Game(); g.newGame(1987, 'free', 'standard', map);
    const w = g.world; let n = 0, leaning = 0, max = 0, storm = 0;
    for (let i = 0; i < w.n; i++) if (w.tree[i]) { n++; if (w.lean[i]) leaning++; max = Math.max(max, tilt(w.lean[i])); if (stormLeaned(w, i)) storm++; }
    if (report) console.log(`   ${map}: ${n} trees, ${(100 * leaning / n).toFixed(0)}% leaning, up to ${max}°`);
    assert.ok(leaning / n < 0.4, `${map}: ${leaning}/${n}`); // (a starting farm's trees stand mostly alone on gentle ground: few lean)
    assert.ok(max <= 6 && !storm, 'a growth lean is a few degrees');
  }
  // a tree at a forest edge leans out toward the open side; one in the middle of the stand or alone in a field stands straight
  setBiome('pnw');
  const w = new World(12, 12); w.moist.fill(0.6);
  for (let y = 0; y < 12; y++) for (let x = 0; x < 6; x++) w.setPlant(y * 12 + x, PLANT.fir, 1);
  let out = 0, inner = 0, east = 0;
  for (let y = 1; y < 11; y++) { const e = growthLean(w, y * 12 + 5), m = growthLean(w, y * 12 + 2); if (e) { out++; const a = (e >> 4) * Math.PI / 8; if (Math.cos(a) > 0.5) east++; } if (m) inner++; }
  assert.ok(out >= 4 && east === out && inner === 0, `edge ${out} (east ${east}), inner ${inner}`);
  assert.equal(growthLean(w, 6 * 12 + 10), 0, 'alone in the open: no side to lean to');
  // on a steep slope (rising to +x, 25°) a lone tree leans downslope; on the farm's gentle grades it doesn't
  const slope = (rise) => { const s = new World(12, 12); s.moist.fill(0.6); s.tileH = (x) => x * rise / 0.3; return s; };
  let down = 0, n = 0;
  for (let y = 1; y < 11; y++) for (let x = 2; x < 10; x += 3) {
    const s = slope(0.47); s.setPlant(y * 12 + x, PLANT.fir, 1); const v = s.lean[y * 12 + x];
    if (v) { n++; if (Math.cos((v >> 4) * Math.PI / 8) < -0.5) down++; }
    const f = slope(0.05); f.setPlant(y * 12 + x, PLANT.fir, 1); assert.equal(f.lean[y * 12 + x], 0, 'a 5% grade grows straight');
  }
  assert.ok(n >= 12 && down === n, `steep slope: ${n} leaning, ${down} downslope`);
});

check('The drawn lean tilts toward its direction, keeps the tree\'s own turn; the axis shift matches', () => {
  setBiome('pnw');
  // a point turned by Euler XYZ angles as three.js composes them (Rx·Ry·Rz)
  const turn = ([a, b, c], [x, y, z]) => {
    const x1 = Math.cos(c) * x - Math.sin(c) * y, y1 = Math.sin(c) * x + Math.cos(c) * y;
    const x2 = Math.cos(b) * x1 + Math.sin(b) * z, z2 = -Math.sin(b) * x1 + Math.cos(b) * z;
    return [x2, Math.cos(a) * y1 - Math.sin(a) * z2, Math.sin(a) * y1 + Math.cos(a) * z2];
  };
  const w = new World(4, 4); w.setPlant(5, PLANT.fir, 1);
  for (const [dir, steps] of [[4, 10], [0, 6], [11, 13], [7, 2]]) for (const rot of [0, 1.2, 4.4]) {
    w.lean[5] = (dir << 4) | steps;
    const e = leanPose(w, 5, rot), th = dir * Math.PI / 8, ph = steps * 2 * Math.PI / 180;
    const top = turn(e, [0, 1, 0]);
    assert.ok(Math.abs(top[0] - Math.cos(th) * Math.sin(ph)) < 1e-9 && Math.abs(top[2] - Math.sin(th) * Math.sin(ph)) < 1e-9, `top ${top} for ${dir}/${steps}`);
    // its own turn: the model's +x side, seen from above, faces the way the upright tree's would
    const side = turn(e, [1, 0, 0]), want = turn([0, rot, 0], [1, 0, 0]);
    assert.ok(side[0] * want[0] + side[2] * want[2] > Math.cos(ph) - 1e-6, 'keeps its yaw');
    const [dx, dz] = leanShift(w, 5, 1);
    assert.ok(Math.abs(dx - Math.cos(th) * Math.tan(ph)) < 1e-9 && Math.abs(dz - Math.sin(th) * Math.tan(ph)) < 1e-9);
  }
  w.lean[6] = 0; assert.deepEqual(leanPose(w, 6, 1.2), [0, 1.2, 0]);
});

check('Leans and stubs save and load; older saves get growth leans', () => {
  const g = new Game(); g.newGame(1987, 'free', 'standard', 'pnw');
  const w = g.world, i = w.tree.findIndex((id, j) => id && w.treeG[j] > 0.5);
  w.lean[i] = (5 << 4) | 9;
  const j = w.feature.findIndex(f => f === F.SNAG); if (j >= 0) w.fall[j] = 3;
  const data = g.saveData(), restored = new Game();
  assert.equal(restored.restoreSave(structuredClone(data)), true);
  assert.equal(restored.world.lean[i], w.lean[i]);
  if (j >= 0) assert.equal(restored.world.fall[j], 3);
  delete data.world.arrays.lean; delete data.world.arrays.fall;
  const old = new Game(); assert.equal(old.restoreSave(data), true);
  assert.equal(stormLeaned(old.world, i), false, 'no storm leans from before');
  assert.ok(old.world.lean.some(Boolean), 'growth leans come back');
  assert.equal(old.world.fall.some(Boolean), false);
});

console.log(`${checks} tree-lean checks passed.`);
