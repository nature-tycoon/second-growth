// node tools/antler-thrash-check.mjs [ruts|draws|drawn|stops]   (one part alone; all of them without)
// A rutting stag thrashing a sapling or shrub with his antlers (sim/antler-thrash.js, thrashPose in
// render3d/actors-ground.js), seeded:
//   1. whole ruts with elk and deer: only stags in hard antler do it, only in the rut, about once each; every trip
//      ends; the sapling harmed is the one at his antlers, and never more of them than the daily roll gives;
//   2. animals without the trait draw no random numbers for it, and fray saplings as they did;
//   3. through the real frame loop, elk and buck: antlers at the stem, not through it or the ground; body and hooves
//      still; no jump in the head; only that plant moves, and no plant region changes;
//   4. a plant felled, caged or burnt, an alarm, a scare or a blocked spot ends it; a save loads him idle.
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
import { restoredGame } from './map-audit-fixtures.mjs';
import { mulberry32 } from '../js/rng.js';
import { SPEEDS, DAYS_PER_YEAR, LEVEL, isWater, lifeAge } from '../js/config.js';
import { trait } from '../js/data/animal-kinds.js';
import { isMaleVariant, drawDef } from '../js/data/animals.js';
import { hardAntlers } from '../js/data/antler-year.js';
import { inRut } from '../js/sim/cervid-groups.js';
import { forceSimRandom, forcedSimRandom } from '../js/sim/sim-random.js';
import { inWood } from '../js/sim/ground-obstacles.js';
import { passable } from '../js/sim/animal-terrain.js';
import { rubSapling } from '../js/sim/herbivory.js';
import { thrashChoose, thrashStem } from '../js/sim/antler-thrash.js';
import { RAKE, TWIST_MOST, rakePoint, rakeSlot } from '../js/render3d/animals/antler-thrash.js';
import { rackNumber, rackOf, rackPoint, RACK_PART } from '../js/render3d/animals/rack-shape.js';
const THREE = await import('three');
const { Actors } = await import('../js/render3d/actors.js');
const { plantShake, stemBend, clearShaken } = await import('../js/render3d/plant-shake.js');

const fails = [], fail = m => { if (fails.length < 14) fails.push(m); };
const ok = (v, m) => { if (!v) fail(m); };
const wrap = d => Math.abs(d - Math.round(d / (Math.PI * 2)) * Math.PI * 2);
const part = process.argv[2], does = name => !part || part === name;
const SEPT = 60, RUT_DAYS = 30;

// a restored landscape in the rut with only elk and deer on it: `each` of a species' stags and does.
// thick: young firs over the whole farm, a tile in `thick`
function herd(seed, { keys = ['elk', 'deer'], stags = 4, does = 4, thick = 0, day = SEPT - 1 } = {}) {
  Math.random = mulberry32(seed);
  const g = restoredGame('pnw', seed, seed), wl = g.wildlife, w = g.world, rng = mulberry32(seed + 1);
  g.day = day; wl.agents = []; wl.flyovers = []; wl.recount(); wl.passageWait = 1e6; wl.computeSuitability();
  if (thick) for (let j = 0; j < w.n; j++) if (!w.tree[j] && !isWater(w.terrain[j]) && w.struct[j] < 0 && !w.shrub[j] && rng() < 1 / thick) { w.setPlant(j, g.catalog.plant.fir, 0.2 + rng() * 0.2); }
  for (const key of keys) {
    const d = g.catalog.animal[key], good = [];
    for (let j = 0; j < w.n; j++) if (wl.suit[d.index][j] > 0.3 && !isWater(w.terrain[j]) && passable(w, j, d)) good.push(j);
    for (let males = 0, females = 0, k = 0; (males < stags || females < does) && k < 400; k++) {
      const j = good[Math.floor(rng() * good.length)], a = wl.spawn(d, j % w.w, j / w.w | 0, { silent: true, age: d.mature * DAYS_PER_YEAR * (1.3 + rng()) });
      const male = isMaleVariant(d, a);
      if (male ? males++ >= stags : females++ >= does) wl.agents.splice(wl.agents.indexOf(a), 1);
    }
  }
  g.speed = 1;
  return { g, wl, w };
}

// 1. four ruts on the land as restored, and two among thick young firs, where the daily roll lands often
if (does('ruts')) for (const [name, thick, seeds] of [['as restored', 0, [1, 3, 5, 7]], ['thick with young firs', 3, [2, 4]]]) {
  let stagDays = 0, thrashes = 0, trips = 0, busy = 0, longest = 0, rolls = 0, harmed = 0, shrubs = 0;
  const kinds = {};
  for (const seed of seeds) {
    const { g, wl, w } = herd(seed, { thick }), was = new Map();
    let before = 0;
    for (let t = 0; t < RUT_DAYS + 8; t += 0.05) {
      const atIt = wl.agents.filter(a => a.thrash?.harms && a.thrash.phase === 'rake').map(a => [a, a.thrash.i, w.treeG[a.thrash.i]]);
      g.update(0.05 / SPEEDS[1]);
      const now = g.stats.saplingsRubbed || 0;
      if (now > before) {
        const bit = atIt.filter(([a, i, was]) => !a.thrash?.harms && was - w.treeG[i] > 0.05);
        if (bit.length !== now - before) fail(`${name}: ${now - before} saplings harmed but ${bit.length} of them at a stag's antlers`);
        harmed += now - before; before = now;
      }
      for (const a of wl.agents) {
        const d = g.catalog.animals[a.sp], stag = isMaleVariant(d, a), p = was.get(a.id) || {}; was.set(a.id, p);
        if (a.fray && a.fray !== p.fray) rolls++;
        p.fray = a.fray;
        if (stag && inRut(g)) { stagDays += 0.05; if (a.thrash) busy += 0.05; }
        if (a.thrash && !p.on) { trips++; p.on = a.age; if (!stag || !trait(d, 'antlerThrash')) fail(`${name}: ${d.key} without antlers is off to thrash`); if (!inRut(g)) fail(`${name}: sets off in month ${g.month}`); }
        if (!a.thrash) p.on = null; else longest = Math.max(longest, a.age - p.on);
        const at = a.state === 'thrash' && a.thrash?.phase === 'rake';
        if (at && !p.at) { thrashes++; kinds[d.key] = (kinds[d.key] || 0) + 1; if (a.thrash.shrub) shrubs++; if (!hardAntlers(d, a, g.day)) fail(`${name}: thrashes in velvet`); }
        p.at = at;
      }
    }
  }
  const ruts = stagDays / RUT_DAYS, each = thrashes / ruts;
  console.log(`${name}: ${ruts.toFixed(1)} stag-ruts, ${thrashes} thrashes (${each.toFixed(2)} each; ${Object.entries(kinds).map(([k, n]) => `${k} ${n}`).join(', ')}; ${shrubs} on shrubs) from ${trips} trips; ${(busy / stagDays * 100).toFixed(0)}% of the rut; longest trip ${longest.toFixed(1)} days; the daily roll picked ${rolls} saplings, ${harmed} harmed`);
  ok(thick || each > 0.5 && each < 2.5, `${name}: ${each.toFixed(2)} a stag each rut, want 0.5-2.5`);
  ok(busy / stagDays < 0.25 || thick, `${name}: ${(busy / stagDays * 100).toFixed(0)}% of the rut`);
  ok(Object.keys(kinds).length === 2, `${name}: only ${Object.keys(kinds)} thrash`);
  ok(thrashes >= trips * 0.5, `${name}: only ${thrashes} of ${trips} trips got there`);
  ok(longest < 20, `${name}: a trip lasted ${longest.toFixed(1)} days`);
  ok(harmed <= rolls, `${name}: more saplings harmed than the roll picked`);
  if (thick) ok(harmed > 0, `${name}: no sapling was harmed`);
}

// 2. no trait, no random numbers, and the old rule as it was
if (does('draws')) {
  const { g, wl, w } = herd(9, { does: 2 }), old = forcedSimRandom();
  let drawn = 0;
  forceSimRandom(() => { drawn++; return 0.5; });
  for (const a of wl.agents) { const d = g.catalog.animals[a.sp]; if (!isMaleVariant(d, a)) thrashChoose(wl, a, d); else thrashChoose(wl, a, { ...d, antlerThrash: false }); }
  g.day = 10; for (const a of wl.agents) thrashChoose(wl, a, g.catalog.animals[a.sp]);
  forceSimRandom(old);
  ok(!drawn, `${drawn} random numbers drawn for animals that never thrash`);
  const a = wl.agents.find(a => isMaleVariant(g.catalog.animals[a.sp], a)), d = g.catalog.animals[a.sp], fir = g.catalog.plant.fir.id;
  const trial = def => {
    const rng = mulberry32(5), out = [];
    for (let k = 0; k < 300; k++) {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const j = w.idx(50 + dx, 50 + dy); w.tree[j] = fir; w.treeG[j] = 0.3; w.guard[j] = 0; }
      const game = { world: w, catalog: g.catalog, month: 7, rng, stats: {} }; a.fray = null; rubSapling(game, a, def, 50, 50);
      out.push(a.fray ? a.fray.i : [-1, 0, 1].flatMap(dy => [-1, 0, 1].map(dx => w.idx(50 + dx, 50 + dy))).find(j => w.treeG[j] < 0.29) ?? -1);
    }
    return out;
  };
  const now = trial(d), before = trial({ ...d, antlerThrash: false });
  ok(before.some(i => i >= 0) && now.every((i, k) => i === before[k]), 'the roll picks different saplings for a stag that thrashes');
  a.fray = null;
}

// 3. as drawn
const right = new THREE.Vector3(1, 0, 0);
function sent(key, seed, shrub = false) {
  const s = herd(seed, { keys: [key], stags: 1, does: 0, day: SEPT + 3 }), { wl, w, g } = s, a = wl.agents[0], d = g.catalog.animal[key];
  if (shrub) for (let i = 0; i < w.n; i++) if (w.treeG[i] < 0.5) { w.tree[i] = 0; w.treeG[i] = 0; }
  if (shrub) for (let i = 0; i < w.n; i++) if (!w.tree[i] && !isWater(w.terrain[i]) && (i % 7) === 0) { w.shrub[i] = g.catalog.plant.elderberry.id; w.shrubG[i] = 0.9; }
  if (!shrub) for (let i = 0; i < w.n; i++) if (!w.tree[i] && !w.shrub[i] && !isWater(w.terrain[i]) && w.struct[i] < 0 && (i % 11) === 0) w.setPlant(i, g.catalog.plant[['fir', 'alder', 'cedar'][i % 3]], 0.12 + (i % 37) / 100);
  Object.assign(a, { alertT: 0, drinkT: 0, thirst: 0, path: null, state: 'idle', thrashAfter: a.age - 1 });
  clearShaken();
  const actors = new Actors(new THREE.Scene()), F = actors.fauna, add = F.add, last = {}; // (the head slot as drawn)
  F.add = function (...p) { last.slot = p[9]; return add.apply(this, p); };
  if (!thrashChoose(wl, a, d)) return null;
  let f = 0;
  const frame = () => { g.update(1 / 30); actors.update(g, right, f++ / 30); return actors.pose.get(a.id); };
  const run = (until, most = 900) => { for (let k = 0; k < most; k++) { const st = frame(); if (until(st)) return true; } return false; };
  return { ...s, a, d, actors, frame, run, last };
}
// the rack and skull of a stag's model, at rest: every vertex wholly on the skull
const racks = new Map();
function rack(actors, look) {
  const p = actors.fauna.pool(look), geo = p.geo;
  if (racks.has(geo)) return racks.get(geo);
  const at = geo.attributes.position, skin = geo.attributes.aSkin, pts = [];
  for (let i = 0; i < at.count; i++) {
    let on = 0;
    for (const v of [skin.getX(i), skin.getY(i), skin.getZ(i), skin.getW(i)]) { const id = Math.floor(v / 256); if (id === 2 || id === 15) on += v % 256 / 255; }
    if (on > 0.98) pts.push([at.getX(i), at.getY(i), at.getZ(i), geo.attributes.aPart.getX(i) === RACK_PART]);
  }
  racks.set(geo, pts);
  return pts;
}
const ENDS = [-1, 1].flatMap(a => [-1, 1].flatMap(b => [-1, 1].flatMap(c => [-1, 1].map(d => [a, b, c, d]))));
let endNear = Infinity, endFar = -Infinity;
const drawn = { down: 0, twist: 0, lead: 0 }, q = [0, 0, 0];
// Where the rack is as drawn, against the stem as bent: [clearance to the bark, height of the lowest point], in tiles
// (shape: his own rack's, or one to try on him: rack-shape.js)
function meet(s, st, stem, shape = rackOf(rackNumber(st.look, s.a.id))) {
  const mo = s.actors.fauna.motion(st.look), v = -s.last.slot - RAKE, k = Math.floor(v / 2), P = new THREE.Vector3(), m = s.actors.fauna.m;
  drawn.down = Math.min(1, v - 2 * k); drawn.twist = (k / 128 - 1) * TWIST_MOST; drawn.lead = Math.round(st.lead * 200) / 200;
  const by = plantShake.uShakeBy.value[0], foot = s.w.heightAt(stem[0], stem[1]) * LEVEL;
  let gap = Infinity, low = Infinity;
  for (let [x, y, z, hard] of rack(s.actors, st.look)) {
    if (hard && shape.some(v => v)) [x, y, z] = rackPoint(mo.elk.unit, x, y, z, shape);
    rakePoint(mo, x, y, z, drawn, q); P.set(q[0], q[1], q[2]).applyMatrix4(m);
    const b = stemBend((P.y - foot) / by.z);
    gap = Math.min(gap, Math.hypot(P.x - stem[0] - by.x * b, P.z - stem[1] - by.y * b) - stem[2]);
    low = Math.min(low, P.y - s.w.heightAt(P.x, P.z) * LEVEL);
  }
  return [gap, low];
}
{ // the slot carries what it is given
  const v = -rakeSlot(0.87, -0.31) - RAKE, k = Math.floor(v / 2);
  ok(Math.abs(v - 2 * k - 0.87) < 1e-6 && Math.abs((k / 128 - 1) * TWIST_MOST + 0.31) < 0.003, 'the head slot loses the pose');
}
if (does('drawn')) for (const [key, shrub] of [['elk', false], ['deer', false], ['elk', true], ['deer', true]]) {
  let done = 0, went = 0, nearest = Infinity, furthest = -Infinity, low = Infinity, moved = 0, turned = 0, jump = 0, sway = 0, frames = 0;
  for (const seed of [1, 2, 3, 4, 5]) {
    const s = sent(key, seed, shrub); if (!s) continue;
    went++;
    const { a, w, d } = s;
    if (!s.run(() => a.state === 'thrash' && a.thrash?.phase === 'rake' || !a.thrash) || !a.thrash) continue;
    done++;
    const x = a.x, y = a.y, i = a.thrash.i, stem = thrashStem(w, i, a.thrash.shrub), g0 = shrub ? w.shrubG[i] : w.treeG[i];
    ok(!inWood(w, a, d, x, y), `${key} ${seed}: stands in the wood`);
    let last = null, top = 0;
    s.run(st => {
      const on = st.rake || 0;
      if (on > 0) {
        moved = Math.max(moved, Math.hypot(a.x - x, a.y - y)); turned = Math.max(turned, wrap(st.yaw + a.thrash?.h || 0)); top = Math.max(top, on);
        ok(st.gait < 0.35 || on < 0.5, `${key} ${seed}: still stepping (${st.gait.toFixed(2)}) with his head down`);
        if (a.state === 'thrash' && a.thrash.phase === 'rake' && on === 1) {
          const [gap, under] = meet(s, st, stem); frames++;
          nearest = Math.min(nearest, gap); furthest = Math.max(furthest, gap); low = Math.min(low, under);
          // (and now and then, with each rack at the ends of its range)
          if (key === 'elk' && frames % 12 === 0) for (const shape of ENDS) { const [g1, u1] = meet(s, st, stem, shape); if (!shrub) { endNear = Math.min(endNear, g1); endFar = Math.max(endFar, g1); } low = Math.min(low, u1); }
          const by = plantShake.uShakeBy.value[0]; sway = Math.max(sway, Math.hypot(by.x, by.y));
          if (Math.hypot(plantShake.uShakeAt.value[0].x - stem[0], plantShake.uShakeAt.value[0].z - stem[1]) > 1e-3) fail(`${key} ${seed}: another plant shakes`);
        }
      }
      const mo = s.actors.fauna.motion(st.look);
      ok(!on || s.last.slot <= -RAKE, `${key} ${seed}: raking, but his head is drawn some other way (${s.last.slot})`);
      if (on > 0) { // (how far his nose moves in a frame)
        const v = -s.last.slot - RAKE, k = Math.floor(v / 2);
        const at = rakePoint(mo, mo.faceMarks.nose[0], mo.faceMarks.nose[1], 0, { down: v - 2 * k, twist: (k / 128 - 1) * TWIST_MOST, lead: st.lead }).slice();
        if (last) jump = Math.max(jump, Math.hypot(at[0] - last[0], at[1] - last[1], at[2] - last[2]) * st.sc);
        last = at;
      }
      return !on && a.state !== 'thrash';
    });
    ok(top === 1, `${key} ${seed}: his head only got ${top.toFixed(2)} of the way down`);
    ok(!a.thrash && a.thrashAfter > a.age, `${key} ${seed}: not over properly`);
    ok(shrub || Math.abs(w.treeG[i] - g0) < 0.03, `${key} ${seed}: a harmless thrash took ${(g0 - w.treeG[i]).toFixed(3)} off the tree`);
    s.run(() => !plantShake.uShakeOn.value, 120);
    ok(!plantShake.uShakeOn.value, `${key} ${seed}: the plant never settles`);
  }
  console.log(`${key} at a ${shrub ? 'shrub' : 'young tree'}: ${done} of ${went} got to it; ${frames} frames, rack to bark ${nearest.toFixed(3)}..${furthest.toFixed(3)} tiles, lowest point ${low.toFixed(3)} off the ground; body moved ${moved.toFixed(4)}, turned ${turned.toFixed(4)}; stem pushed ${sway.toFixed(3)}; most the nose moves in a frame ${jump.toFixed(3)}`);
  ok(done >= 3, `${key}: only ${done} got to thrash`);
  ok(shrub || nearest > -0.02 && furthest < 0.045, `${key}: antlers ${nearest.toFixed(3)}..${furthest.toFixed(3)} from the bark`);
  if (key === 'elk' && !shrub) { console.log(`  any rack: ${endNear.toFixed(3)}..${endFar.toFixed(3)} tiles from the bark`); ok(endNear > -0.03 && endFar < 0.045, `elk: a rack at the end of its range is ${endNear.toFixed(3)}..${endFar.toFixed(3)} from the bark`); }
  ok(low > 0, `${key}: his head goes into the ground (${low.toFixed(3)})`);
  ok(moved < 0.005 && turned < 0.03, `${key}: he slides (${moved.toFixed(4)}) or turns (${turned.toFixed(3)})`);
  ok(jump < 0.08, `${key}: his head jumps ${jump.toFixed(3)} in a frame`);
  ok(sway > 0.02 && sway < 0.17, `${key}: the stem is pushed ${sway.toFixed(3)}`);
}

// 4. interruptions and saving
const atIt = () => { for (const seed of [1, 2, 3, 4, 5]) { const s = sent('elk', seed); if (s && s.run(st => st.rake === 1 || !s.a.thrash) && s.a.thrash) return s; } fail('no bull at it to interrupt'); return null; };
if (does('stops')) for (const [name, act] of Object.entries({
  felled: s => { s.w.tree[s.a.thrash.i] = 0; s.w.treeG[s.a.thrash.i] = 0; },
  caged: s => { s.w.guard[s.a.thrash.i] = 2; },
  burning: s => { s.w.fire[s.a.thrash.i] = 1; },
  alarm: s => { s.a.alertT = 2; },
})) {
  const s = atIt(); if (!s) break;
  const { a } = s, x = a.x, y = a.y; act(s);
  let f = 0, slid = 0;
  const over = s.run(st => { f++; if (st.rake > 0.3 && a.state !== 'flee') slid = Math.max(slid, Math.hypot(a.x - x, a.y - y)); return !st.rake && a.state !== 'thrash'; }, 300);
  console.log(`${name}: head up in ${(f / 30).toFixed(2)} s, then ${a.state}`);
  ok(over && (!a.thrash || a.state === "flee"), `${name}: he carried on`); ok(f / 30 < 2, `${name}: took ${(f / 30).toFixed(2)} s`); ok(slid < 0.02, `${name}: slid ${slid.toFixed(3)} head down`);
}
if (does('stops')) { // a spot he can't get to
  const s = sent('elk', 1) || sent('elk', 2), { a } = s;
  s.run(() => a.state === 'thrash' || !a.thrash);
  if (a.thrash) { const t = thrashStem(s.w, a.thrash.i, a.thrash.shrub); Object.assign(a.thrash, { phase: 'turn', t: 0, x: t[0], y: t[1] }); ok(s.run(() => !a.thrash, 400), 'pressed on at a blocked spot'); }
}
if (does('stops')) {
  const s = atIt();
  if (s) {
    s.a.fray = { i: s.a.thrash.i, until: s.a.age + 2 };
    const d = JSON.parse(JSON.stringify(s.wl.serialize())), id = s.a.id;
    ok(d.agents.every(a => !('thrash' in a) && !('fray' in a)), 'a thrash is saved');
    s.wl.load(d);
    const b = s.wl.agents.find(a => a.id === id);
    s.g.update(1 / 30); s.g.update(1 / 30);
    ok(b.state !== 'thrash' && !b.thrash && b.thrashAfter > b.age, `loaded mid thrash: ${b.state}`);
  }
}
if (fails.length) { console.log('FAIL\n  ' + fails.join('\n  ')); process.exit(1); }
console.log('PASS');
