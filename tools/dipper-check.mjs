// node tools/dipper-check.mjs
// The American dipper (fastWater, decision 0030) keeps to its creek: once settled it stands and
// walks only in the creek or on its edge, and its flights follow the water, never across land.
// Runs the Hollis restoration five years (so the creek is clean enough to hold dippers), brings
// in a pair, and watches them for 160 days.
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
const { Game } = await import('../js/game.js');
const { ToolActions } = await import('../js/tool-actions.js');
const { hollisRestorePlan } = await import('./hollis-restore-plan.mjs');
const { T } = await import('../js/config.js');
const { bolt } = await import('../js/sim/animal-life.js');

const g = new Game(); g.newGame(1987);
const w = g.world, plan = hollisRestorePlan(g, ToolActions), def = g.catalog.animal.dipper, sp = def.index;
assert.ok(def, 'PNW has the dipper');
let day = 0;
const step = (n, dt, k) => { for (let d = 0; d < n; d++) { plan.day(day++); g.dailyTick(); for (let i = 0; i < k; i++) g.wildlife.update(dt); } };
step(5 * 120, 0.1, 10);
assert.ok(g.wildlife.state[sp].K >= 1, `a restored creek holds dippers (K ${g.wildlife.state[sp].K.toFixed(2)})`);
// A pair set down on the creek (the check is how a settled dipper keeps to its creek, not where newcomers
// arrive: on CI's Linux run the pair came in on the river bank, took fright at a hawk and left, so none was
// watched). Two creek tiles a stretch apart, the same on every machine: the creek's tiles in map order.
const creek = []; for (let i = 0; i < w.n; i++) if (w.terrain[i] === T.CREEK) creek.push(i);
assert.ok(creek.length >= 10, `the restored farm has a creek (${creek.length} tiles)`);
for (const i of [creek[creek.length >> 2], creek[(creek.length * 3) >> 2]]) g.wildlife.spawn(def, i % w.w + 0.5, (i / w.w | 0) + 0.5, { silent: true });
step(40, 0.01, 100); // (settling in)
// (flights are counted from a takeoff on the creek: a newcomer's flight in from the map's edge is
// over land, as any arrival is)
const fromCreek = new Set();
const creekBank = i => { const x = i % w.w, y = i / w.w | 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (w.inb(x + dx, y + dy) && w.terrain[w.idx(x + dx, y + dy)] === T.CREEK) return true;
  return false; };
let standing = 0, offWater = 0, flying = 0, overLand = 0;
const offAt = new Map(); // (where a dipper stood off the creek: printed on a failure, as CI's Linux run can differ from a Mac's)
for (let d = 0; d < 160; d++) {
  plan.day(day++); g.dailyTick();
  for (let k = 0; k < 100; k++) {
    g.wildlife.update(0.01);
    for (const a of g.wildlife.agents) {
      if (a.sp !== sp || a.leaving) continue;
      // (the creek or its bank: a newcomer that first lands on the river bank and then flies to
      // its creek is arriving, not straying, so a takeoff from the river doesn't count)
      const i = w.idx(Math.floor(a.x), Math.floor(a.y)), creekOrEdge = creekBank(i);
      if (a.flying) { if (fromCreek.has(a.id)) { flying++; if (w.distWater[i] > 1) overLand++; } }
      else { standing++; if (!creekOrEdge) { offWater++; const k = `${a.id} ${Math.floor(a.x)},${Math.floor(a.y)} t${w.terrain[i]} dw${w.distWater[i]} ${a.state}`; offAt.set(k, (offAt.get(k) || 0) + 1); } if (creekOrEdge) fromCreek.add(a.id); else fromCreek.delete(a.id); }
    }
  }
}
assert.ok(standing > 1000, `dippers watched (${standing})`);
if (offWater / standing >= 0.05) { // (the stuck one's own fields, and what it does over a day)
  const fields = a => Object.entries(a).filter(([, v]) => v != null && v !== false && (typeof v !== 'object' || Array.isArray(v) && v.length < 6)).map(([k, v]) => `${k}=${typeof v === 'number' ? +v.toFixed(2) : JSON.stringify(v)}`).join(' ');
  for (const a of g.wildlife.agents.filter(o => o.sp === sp)) console.log(' fields', fields(a), ' objects:', Object.entries(a).filter(([, v]) => v && typeof v === 'object' && !Array.isArray(v)).map(([k, v]) => `${k}=${JSON.stringify(v).slice(0, 120)}`).join(' '));
  console.log(' K', g.wildlife.state[sp].K.toFixed(2), 'pop', g.wildlife.state[sp].pop);
  const seq = [];
  for (let k = 0; k < 300; k++) { g.wildlife.update(0.01); const a = g.wildlife.agents.find(o => o.sp === sp); if (a) { const t = `${a.state}${a.flying ? '/fly' : ''} w${(a.wait || 0).toFixed(1)} ${a.x.toFixed(1)},${a.y.toFixed(1)}`; if (seq[seq.length - 1] !== t) seq.push(t); } }
  console.log(' over 3 s:', seq.slice(0, 20).join(' > '));
}
if (offWater / standing >= 0.05) console.log('off the creek (dipper tile terrain distWater state: samples):', [...offAt].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => `${k}: ${n}`).join(' | '), '\n dippers now:', g.wildlife.agents.filter(a => a.sp === sp).map(a => `${a.id} ${a.x.toFixed(1)},${a.y.toFixed(1)} ${a.state}${a.leaving ? ' leaving' : ''} home ${JSON.stringify(a.home ?? a.territory?.core ?? null)}`).join(' | '));
assert.ok(offWater / standing < 0.05, `stands in the creek or on its edge (${(100 * offWater / standing).toFixed(1)}% off it)`);
assert.ok(flying === 0 || overLand / flying < 0.1, `flies along the water (${(100 * overLand / Math.max(1, flying)).toFixed(1)}% of flight over land)`);
assert.ok(flying > 50, `flies along the creek now and then (${flying})`);
assert.ok(flying < standing, 'mostly on its rock, not on the wing');
console.log(`PASS dipper: ${(100 * offWater / standing).toFixed(1)}% standing off the creek, ${(100 * overLand / Math.max(1, flying)).toFixed(1)}% of flight over land, ${(100 * flying / (flying + standing)).toFixed(0)}% flying`);

// Off its creek a dipper flees as any bird: just arrived on the river bank, held to the water with a
// hawk in view it ducked every 0.2 s and never moved (160 days on one tile, PR 161's Linux CI run;
// 70-80 of these 100 alarms left it put before the fix).
{
  const wl = g.wildlife; let still = 0, tries = 0;
  for (const [hx, hy] of [[116.5, 82.5], [118.5, 81.5], [119.5, 80.5], [117.5, 84.5], [115.5, 83.5]]) {
    const a = wl.spawn(def, 119.5, 83.5, { silent: true }), hawk = wl.spawn(g.catalog.animal.hawk, hx, hy, { silent: true });
    for (let k = 0; k < 20; k++) { a.x = 119.5; a.y = 83.5; a.flying = false; a.alt = 0; a.state = 'idle'; bolt(wl, a, hawk, def.speed * 2, 1, 0, 5); tries++; if (a.state === 'idle' && !a.flying) still++; }
    wl.agents.splice(wl.agents.indexOf(a), 1); wl.agents.splice(wl.agents.indexOf(hawk), 1);
  }
  assert.ok(!creekBank(w.idx(119, 83)), 'fixture: the river-bank tile is off the creek (map changed?)');
  assert.ok(still === 0, `a dipper off its creek flees a hawk (stayed put on ${still} of ${tries} alarms)`);
  console.log(`PASS dipper: off its creek it flees a hawk (stayed put on ${still} of ${tries})`);
}
