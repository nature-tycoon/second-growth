// node tools/turtle-bask-check.mjs
// Turtles basking on logs (sim/turtle-bask.js, render3d/actors-bask.js, decision 0088), seeded:
//   1. a year on farms with logs in the pond: they bask a fair share of the sunny days, together, never at night, in
//      rain or in winter, never two in one place; with no log they don't, and only animals with the trait do;
//   2. through the real frame loop: lying there the belly and feet are on the log's drawn top, nothing sinks in, and the
//      climb, the slip and a log vanishing move it smoothly;
//   3. a deer, a raccoon or a visitor clears the log one after another; a frog, an otter and a visitor in a blind
//      don't; they return; a log on the bank works too;
//   4. a save, a fire, winter and the log rotting mid bask all end cleanly; without a basker no random number is drawn.
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
import { restoredGame } from './map-audit-fixtures.mjs';
import { mulberry32 } from '../js/rng.js';
import { SPEEDS, DAYS_PER_YEAR, F, T, LEVEL, PLACED, isWater } from '../js/config.js';
import { trait } from '../js/data/animal-kinds.js';
import { baskChoose, baskWatch, baskWeather } from '../js/sim/turtle-bask.js';
import { logTop, onLog, LOG_WIDE, LOG_LONG, LOG_ACROSS } from '../js/data/bask.js';
import { logPose } from '../js/sim/ground-obstacles.js';
import { swimDepth, visibleLevel } from '../js/sim/waterline.js';
import { bolt } from '../js/sim/animal-life.js';
import { forceSimRandom, forcedSimRandom } from '../js/sim/sim-random.js';
import { BASK, FORE_SPREAD } from '../js/render3d/animals/bask-pose.js';
import { DECAY } from '../js/sim/plants.js';
import turtle from '../js/render3d/animals/pond-turtle-data.js';
const THREE = await import('three');
const { Actors } = await import('../js/render3d/actors.js');
const { log } = await import('../js/render3d/geometry/features.js');

const fails = [], ok = (v, m) => { if (!v && fails.length < 20) fails.push(m); };
const GROWN = 9 * DAYS_PER_YEAR, hyp = Math.hypot;

// a restored landscape emptied of animals, `logs` of them put in its pond (as the log tool does)
function farm(seed, logs = 3) {
  Math.random = mulberry32(seed);
  const g = restoredGame('pnw', seed), wl = g.wildlife, w = g.world, rng = mulberry32(seed + 9), pond = [], placed = [];
  wl.agents = []; wl.flyovers = []; wl.recount(); wl.passageWait = 1e6; wl.computeSuitability();
  for (let j = 0; j < w.n; j++) if (w.terrain[j] === T.POND && !w.feature[j]) pond.push(j);
  const inner = pond.filter(j => [1, -1, w.w, -w.w].every(d => w.terrain[j + d] === T.POND));
  for (let k = 0; k < 200 && placed.length < logs; k++) {
    const j = inner[Math.floor(rng() * inner.length)];
    if (placed.some(p => hyp(p % w.w - j % w.w, (p / w.w | 0) - (j / w.w | 0)) < 2)) continue;
    w.feature[j] = F.LOG; w.featureAge[j] = 0; w.marks[j] |= PLACED; placed.push(j);
  }
  w.hydroDirty = true;
  const add = (key, x, y, age = GROWN) => { const d = g.catalog.animal[key]; wl.spawn(d, Math.floor(x), Math.floor(y), { silent: true, age }); const a = wl.agents.at(-1); a.x = x; a.y = y; a.state = 'idle'; a.path = null; a.wait = 0.5; a.juvenile = false; wl.recount(); return a; };
  g.speed = 1; g.update(0.05 / SPEEDS[1]);
  return { g, wl, w, pond, placed, add, rng };
}

// 0. the profile the turtles lie on is the sculpt's own
{
  const mesh = new THREE.Mesh(log(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster();
  mesh.updateMatrixWorld();
  let off = 0;
  for (let u = -0.4; u <= 0.401; u += 0.1) for (const v of LOG_ACROSS.slice(1, -1)) {
    ray.set(new THREE.Vector3(u, 1, v), new THREE.Vector3(0, -1, 0));
    const hit = ray.intersectObject(mesh)[0];
    off = Math.max(off, hit ? Math.abs(hit.point.y - logTop(u, v)) : 1);
  }
  ok(off < 0.008, `the log's top is ${off.toFixed(3)} from the measured profile: measure it again (data/bask.js)`);
}

// 1. ordinary life
{
  let sunny = 0, up = 0, shared = 0, close = 9, bad = 0, others = 0, none = 0, lost = 0, longest = 0;
  const run = (seed, logs, days) => {
    const { g, wl, pond, w, add, rng } = farm(seed, logs);
    for (let k = 0; k < 5; k++) { const j = pond[Math.floor(rng() * pond.length)]; add('turtle', j % w.w + 0.5, (j / w.w | 0) + 0.5); }
    const since = new Map();
    for (let t = 0; t < days; t += 0.05) {
      g.todU = (t / 260 + 0.1) % 1; // (the drawn sun: a turn in about 260 days)
      g.update(0.05 / SPEEDS[1]);
      const on = [];
      for (const a of wl.agents) {
        if (!trait(g.catalog.animals[a.sp], 'basks')) { if (a.bask || a.state === 'bask') others++; continue; }
        const def = g.catalog.animals[a.sp], sun = baskWeather(g, def), rest = a.state === 'bask' && a.bask.phase === 'rest';
        if (a.state === 'bask' && !logs) none++;
        if (sun && logs) { sunny++; if (rest) up++; }
        if (rest) {
          on.push(a);
          const fit = g.weather !== 'rain' && g.weather !== 'snow' && g.month < 8 && g.todU < 0.8 && g.todU > 0.04;
          since.set(a.id, fit ? 0 : (since.get(a.id) || 0) + 0.05);
          if (since.get(a.id) > 4) bad++; // (a passing shower, then time to go in one by one)
          longest = Math.max(longest, a.bask.t);
        } else since.delete(a.id);
      }
      for (const a of on) if (on.some(b => b !== a && b.bask.log === a.bask.log)) shared++;
      for (let i = 0; i < on.length; i++) for (let k = 0; k < i; k++) close = Math.min(close, hyp(on[i].x - on[k].x, on[i].y - on[k].y));
    }
    if (!wl.agents.some(a => a.key === 'turtle')) lost++;
  };
  for (const seed of [1, 2, 3, 4]) run(seed, 3, DAYS_PER_YEAR);
  run(5, 0, 60);
  console.log(`basking ${(up / sunny * 100).toFixed(0)}% of sunny days, ${(shared / up * 100).toFixed(0)}% of that beside another, nearest two ${close.toFixed(2)} tiles apart, longest ${longest.toFixed(0)} days`);
  ok(up / sunny > 0.25 && up / sunny < 0.6, `basking ${(up / sunny * 100).toFixed(0)}% of sunny days, wanted 25-60%`);
  ok(shared / up > 0.15, 'they hardly ever share a log');
  ok(close > 0.15, `two basked ${close.toFixed(2)} tiles apart`);
  ok(!bad, `${bad} steps lying out in rain, dark or winter`);
  ok(!none, 'one basked with no log on the farm');
  ok(!others, 'an animal without the trait basked');
}

// staged: turtles in the water beside a log, drawn frame by frame
const right = new THREE.Vector3(1, 0, 0);
function staged(seed, n = 1, logs = 1) {
  const s = farm(seed, logs), { w, wl, g, placed } = s, j = placed[0], lx = j % w.w + 0.5, ly = (j / w.w | 0) + 0.5;
  const all = Array.from({ length: n }, (_, k) => { const a = s.add('turtle', lx + 0.9 * Math.cos(k * 2 + 0.6), ly + 0.9 * Math.sin(k * 2 + 0.6)); a.baskAfter = 0; return a; });
  const actors = new Actors(new THREE.Scene());
  let f = 0;
  const frame = (each) => { g.weather = 'clear'; g.snow = 0; g.todU = 0.3; each?.(); g.update(1 / 30); actors.update(g, right, f++ / 30); };
  const run = (until, most = 1800, each) => { for (let k = 0; k < most; k++) { frame(each); if (until()) return true; } return false; };
  return { ...s, a: all[0], all, j, lx, ly, actors, frame, run, pose: a => actors.pose.get(a.id) };
}
const resting = a => a.state === 'bask' && a.bask?.phase === 'rest';

// how the drawn body sits on the drawn log: the least gap under the belly and under the fore feet, and the deepest any of the shell goes in
const [xyz, , , part, pivots, weight] = turtle[2], drawnLog = new THREE.Mesh(log(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
drawnLog.updateMatrixWorld();
const ray = new THREE.Raycaster(), over = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0);
function fit(st, at) {
  const m = new THREE.Matrix4().makeRotationY(st.yaw).multiply(new THREE.Matrix4().makeRotationZ(st.drawnPitch || 0)), v = new THREE.Vector3(), q = [];
  let belly = 9, feet = 9, deepest = 0;
  for (let i = 0; i < part.length; i++) {
    if (part[i] !== 0 && part[i] !== 1 && part[i] !== 2) continue;
    if (xyz[i * 3 + 1] > 2500) continue;
    v.set(xyz[i * 3], xyz[i * 3 + 1], xyz[i * 3 + 2]).divideScalar(1000);
    if (part[i] && st.drawFly < -BASK) { // (the forelegs as bask-pose.js spreads them)
      const py = pivots[i * 3 + 1] / 100, pz = pivots[i * 3 + 2] / 100, side = pz < 0 ? -1 : 1, q = FORE_SPREAD * weight[i] / 100 * (-st.drawFly - BASK - 1), dy = v.y - py, dz = (v.z - pz) * side;
      v.y = py + dy * Math.cos(q) + dz * Math.sin(q); v.z = pz + side * (dz * Math.cos(q) - dy * Math.sin(q));
    }
    v.multiplyScalar(st.sc).applyMatrix4(m);
    onLog(at, st.x + v.x, st.z + v.z, q);
    if (Math.abs(q[1]) > LOG_WIDE - 0.012 || Math.abs(q[0]) > LOG_LONG) continue;
    over.set(q[0], 1, q[1]); ray.set(over, down);
    const hit = ray.intersectObject(drawnLog)[0];
    if (!hit) continue;
    const gap = st.y + v.y - (at.y + hit.point.y * at.tall);
    if (part[i]) feet = Math.min(feet, gap); else belly = Math.min(belly, gap);
    deepest = Math.min(deepest, gap);
  }
  return { belly, feet, deepest };
}

// 2. climb, rest, slip as drawn
{
  let worstBelly = 0, worstFeet = 0, deep = 0, step = 0, rise = 0, tip = 0, spun = 0, laid = 0, climbs = 0, sank = 0;
  for (const seed of [1, 2, 3, 4, 5]) {
    const s = staged(seed), { a, w } = s;
    let last = null, was = null;
    const each = () => {
      const st = s.pose(a); if (!st) return;
      if (last && a.state === 'bask' && a.bask) {
        step = Math.max(step, hyp(st.x - last.x, st.z - last.z)); rise = Math.max(rise, Math.abs(st.y - last.y));
        tip = Math.max(tip, Math.abs((st.perch?.pitch || 0) - last.p));
        const t = st.yaw - last.yaw; if (['climb', 'rest', 'slip'].includes(a.bask.phase)) spun = Math.max(spun, Math.abs(t - Math.round(t / 6.2832) * 6.2832));
        st.drawnPitch = st.perch?.pitch || 0;
        if (a.bask.phase === 'climb' || a.bask.phase === 'slip') deep = Math.min(deep, fit(st, a.bask.at).deepest);
      }
      last = { x: st.x, y: st.y, z: st.z, yaw: st.yaw, p: st.perch?.pitch || 0 };
    };
    if (!s.run(() => { each(); return resting(a) && a.bask.t > 1.5; })) { ok(false, `farm ${seed}: it never got onto the log in the pond`); continue; }
    climbs++;
    const f = fit(s.pose(a), a.bask.at); laid = Math.max(laid, s.pose(a).perch.lay);
    worstBelly = Math.max(worstBelly, Math.abs(f.belly)); worstFeet = Math.max(worstFeet, Math.abs(f.feet)); sank = Math.min(sank, f.deepest);
    a.bask.T = 99; let nod = 0; for (let k = 0; k < 400; k++) { s.frame(); nod = Math.max(nod, Math.abs(s.pose(a).graze)); }
    ok(resting(a) && nod < 0.05, `farm ${seed}: its head dips ${nod.toFixed(2)} as if to feed`);
    ok(s.pose(a).drawFly < -BASK, `farm ${seed}: resting without the basking pose`);
    a.bask.T = a.bask.t; // (now in its own time, and again in a fright)
    ok(s.run(() => { each(); return a.state !== 'bask'; }, 200), `farm ${seed}: it didn't slip off`);
    ok(swimDepth(w, a.x, a.y) > 0, `farm ${seed}: it slipped onto dry ground`);
    a.baskAfter = 0;
    s.run(() => { each(); return resting(a) && a.bask.t > 1; });
    const deer = s.add('deer', a.x + 2.2, a.y);
    ok(s.run(() => { each(); return a.bask?.phase === 'under'; }, 90, () => { deer.x = s.lx + 2.2; deer.y = s.ly; deer.state = 'idle'; deer.wait = 9; deer.path = null; }), `farm ${seed}: a deer beside it didn't send it in`);
    s.run(() => { each(); return a.state !== 'bask'; }, 200);
    for (let k = 0; k < 20; k++) { s.frame(); each(); }
    ok(Math.abs(s.pose(a).perch?.up || 0) < 0.01, `farm ${seed}: still not back afloat`);
    // the log goes from under it
    deer.leaving = true; s.wl.agents.splice(s.wl.agents.indexOf(deer), 1); s.wl.recount(); a.baskAfter = 0;
    s.run(() => { each(); return resting(a) && a.bask.t > 1; });
    if (ok(resting(a), `farm ${seed}: it didn't come back`), resting(a)) {
      const y0 = s.pose(a).y; let most = 0, prev = y0;
      w.feature[s.j] = 0;
      for (let k = 0; k < 40; k++) { s.frame(); const y = s.pose(a).y; most = Math.max(most, Math.abs(y - prev)); prev = y; }
      ok(a.state !== 'bask' && y0 - prev > 0.05, `farm ${seed}: left lying on a log that is gone`);
      ok(most < 0.05, `farm ${seed}: it fell ${most.toFixed(3)} in one frame`);
    }
  }
  console.log(`${climbs} climbs: resting, belly ${worstBelly.toFixed(3)} and feet ${worstFeet.toFixed(3)} off the log at most, ${(-sank).toFixed(3)} in; moving, ${(-deep).toFixed(3)} in; a frame: ${step.toFixed(3)} along, ${rise.toFixed(3)} up or down, ${tip.toFixed(2)} tilt, ${spun.toFixed(2)} round`);
  ok(worstBelly < 0.01, `the belly is ${worstBelly.toFixed(3)} off the log`); ok(worstFeet < 0.012, `the feet are ${worstFeet.toFixed(3)} off the log`);
  ok(sank > -0.008, `lying there it is ${(-sank).toFixed(3)} into the log`); ok(deep > -0.04, `moving, it goes ${(-deep).toFixed(3)} into the log`);
  ok(step < 0.05, `it jumped ${step.toFixed(3)} in a frame`); ok(rise < 0.05, `it rose or fell ${rise.toFixed(3)} in a frame`);
  ok(tip < 0.35, `it tipped ${tip.toFixed(2)} in a frame`); ok(spun < 0.35, `it turned ${spun.toFixed(2)} in a frame`);
}

// 3. what clears the log
{
  const gather = seed => { const s = staged(seed, 3); s.full = s.run(() => s.all.every(resting) && s.all.every(a => a.bask.t > 0.5), 900, () => { for (const a of s.all) { if (resting(a)) a.bask.T = 99; else if (!a.bask) a.baskAfter = Math.min(a.baskAfter ?? 0, a.age); } }); return s; };
  let went = 0, returned = 0;
  for (const [seed, key] of [[1, 'deer'], [2, 'raccoon'], [3, 'visitor'], [4, 'cougar']]) {
    const s = gather(seed);
    if (!s.full) { ok(false, `farm ${seed}: three didn't share a log (${s.all.map(a => a.bask?.phase || a.state)})`); continue; }
    const at = [s.lx + 2, s.ly], who = key === 'visitor' ? { id: 1, x: at[0], y: at[1], path: [0, 0], step: 0, look: 0, phase: 0, pause: 1e9 } : s.add(key, ...at);
    if (key === 'visitor') s.g.visitors.agents.push(who);
    const hold = () => { who.x = at[0]; who.y = at[1]; if (key !== 'visitor') { who.state = 'idle'; who.wait = 9; who.path = null; } };
    const gone = new Map(); let k = 0;
    s.run(() => { k++; for (const a of s.all) if (!gone.has(a.id) && a.bask?.phase !== 'rest') gone.set(a.id, k); return gone.size === 3; }, 150, hold);
    const times = [...gone.values()].sort((p, q) => p - q);
    ok(times.length === 3, `${key}: only ${times.length} of 3 went in`);
    ok(new Set(times).size === times.length, `${key}: they all went at once (${times})`);
    went++;
    s.run(() => false, 120, hold);
    ok(!s.all.some(a => a.state === 'bask' && ['climb', 'rest'].includes(a.bask.phase)), `${key}: one climbed back beside it`);
    if (key === 'visitor') s.g.visitors.agents.length = 0; else { s.wl.agents.splice(s.wl.agents.indexOf(who), 1); s.wl.recount(); }
    if (s.run(() => s.all.some(resting), 900)) returned++;
  }
  ok(returned === went && went, `they came back on ${returned} of ${went}`);
  for (const [seed, key] of [[1, 'treefrog'], [2, 'otter'], [3, 'blind']]) {
    const s = staged(seed); s.run(() => resting(s.a)); s.a.bask.T = 99;
    if (key === 'blind') { const i = s.j + 2; s.w.feature[i] = F.BLIND; s.g.visitors.agents.push({ id: 1, x: i % s.w.w + 0.5, y: (i / s.w.w | 0) + 0.5, path: [0, 0], step: 0, look: 0, phase: 0, pause: 1e9 }); }
    else s.add(key, s.lx + 1.4, s.ly);
    s.run(() => false, 40);
    ok(resting(s.a), `a ${key} sent it off its log`);
  }
}

// a log in or by the pond lies in the one place all year, however low the water
{
  const { g, w } = farm(1, 0), tiles = [];
  const at = share => { for (const b of g.water.basins) if (b.kind === 'pond') b.volume = b.capacity * share; g.water.publish(); g.world.computeHydrology?.(); return tiles.map(j => logPose(w, j % w.w, j / w.w | 0, j)); };
  for (let j = 0; j < w.n; j++) if (w.waterOwner[j] >= 0 || [1, -1, w.w, -w.w].some(d => w.waterOwner[j + d] >= 0)) tiles.push(j);
  const full = at(1), low = at(0.2), most = Math.max(...full.map((p, k) => hyp(p.x - low[k].x, p.z - low[k].z) + Math.abs(p.y - low[k].y) + Math.abs(p.yaw - low[k].yaw)));
  ok(tiles.length > 20 && most < 1e-6, `a log by the pond moves ${most.toFixed(2)} tiles as the water falls`);
}

// logs on the bank, one at a time with two turtles in the water near it: with the pond full, and drawn down as in late summer
for (const [when, share] of [['full', 1], ['low', 0.25]]) {
  let tried = 0, did = 0, both = 0, dry = 0;
  for (const seed of [1, 2, 3]) {
    const s = farm(seed, 0), { w, g, wl } = s;
    const level = () => { for (const b of g.water.basins) if (b.kind === 'pond') b.volume = b.capacity * share; };
    level(); g.weather = 'clear'; for (let k = 0; k < 60; k++) { level(); g.update(0.05 / SPEEDS[1]); }
    const edge = []; for (let j = 0; j < w.n; j++) if (!isWater(w.terrain[j]) && !w.tree[j] && w.nbCanopy[j] < 0.5 && [1, -1, w.w, -w.w].some(d => w.terrain[j + d] === T.POND)) edge.push(j);
    for (let k = 0; k < 4; k++) {
      const j = edge.splice(Math.floor(s.rng() * edge.length), 1)[0], x = j % w.w + 0.5, y = (j / w.w | 0) + 0.5, two = [];
      w.shrub[j] = 0; w.feature[j] = F.LOG; w.featureAge[j] = 300; wl.agents.length = 0;
      for (let r = 0.8; r < 4 && two.length < 2; r += 0.3) for (let q = 0; q < 12 && two.length < 2; q++) {
        const px = x + Math.cos(q * 0.5236) * r, py = y + Math.sin(q * 0.5236) * r;
        if (w.inb(px | 0, py | 0) && swimDepth(w, px, py) > 0.16 && two.every(t => hyp(t.x - px, t.y - py) > 0.4)) { const t = s.add('turtle', px, py); t.baskAfter = 0; two.push(t); }
      }
      if (two.length < 2) { w.feature[j] = 0; continue; } // (no water left near it)
      tried++;
      let up = 0;
      for (let f = 0; f < 700 && up < 2; f++) { g.weather = 'clear'; g.snow = 0; g.todU = 0.3; level(); g.update(1 / 30); up = Math.max(up, two.filter(resting).length); }
      if (up) did++; if (up > 1) both++;
      const on = two.filter(resting);
      for (const a of on) { a.bask.slipAt = a.age; a.bask.by = { id: 0, x: a.x + 1, y: a.y + 1 }; }
      const wet = new Set();
      for (let f = 0; f < 500 && wet.size < on.length; f++) { level(); g.update(1 / 30); for (const a of on) if (swimDepth(w, a.x, a.y) > 0.05 && a.bask?.phase !== 'rest') wet.add(a); }
      dry += on.length - wet.size;
      w.feature[j] = 0;
    }
  }
  console.log(`logs on the bank, pond ${when}: turtles basked on ${did} of ${tried}, two together on ${both}`);
  ok(tried >= 5, `pond ${when}: only ${tried} logs to try`); ok(did >= tried * 0.7, `pond ${when}: only ${did} of ${tried} bank logs were used`); ok(both >= tried * 0.7, `pond ${when}: two shared only ${both} of ${tried}`); ok(!dry, `pond ${when}: ${dry} never got back to the water`);
}

// 4. interrupted
{
  const s = staged(2), { a, w, wl, g } = s;
  s.run(() => resting(a) && a.bask.t > 1);
  const saved = JSON.parse(JSON.stringify(wl.serialize()));
  ok(!('bask' in saved.agents.find(o => o.id === a.id)), 'a.bask was saved');
  wl.load(saved); wl.recount();
  const b = wl.agents.find(o => o.id === a.id);
  s.frame(); s.frame();
  ok(b.state !== 'bask' && !b.bask, 'loaded mid bask it is still at it');
  b.baskAfter = 0;
  ok(s.run(() => resting(b)), 'after loading it never basked again');
  bolt(wl, b, { id: null, x: b.x + 1, y: b.y }, 1, 1);
  ok(b.state === 'bask' && b.bask.phase === 'slip', 'a fire sent it running off the log');
  s.run(() => b.state !== 'bask', 300); b.baskAfter = 0; s.run(() => resting(b));
  w.featureAge[s.j] = DECAY.rotten * 120 + 1; // (rotted down to the waterline)
  ok(s.run(() => b.state !== 'bask', 200), 'still on a log rotted down to the water');
  b.baskAfter = 0; s.run(() => false, 200);
const clearBy = s.wl.agents.includes(b) && b.bask ? b.bask.at.y + logTop(0, 0) * b.bask.at.tall - visibleLevel(w, s.j % w.w, s.j / w.w | 0) * LEVEL : 1;
  ok(b.state !== 'bask' || clearBy > 0.025, `it climbed a log only ${clearBy.toFixed(3)} clear of the water`); // (the pond may have drawn down and left it standing clear)
  w.featureAge[s.j] = 0; b.baskAfter = 0; s.run(() => resting(b)); b.bask.T = 99;
  let slept = 0;
  for (let k = 0; k < 2500 && !slept; k++) { g.day = 85; g.update(1 / 30); if (b.state === 'dormant' || b.dormancy) slept = 1; }
  ok(b.state !== 'bask', 'winter found it still on the log');
}
for (const [name, set] of [['no turtle', s => s.add('deer', 30.5, 30.5)], ['a turtle not due', s => { const j = s.pond[0]; s.add('turtle', j % s.w.w + 0.5, (j / s.w.w | 0) + 0.5).baskAfter = 1e9; }]]) {
  const s = farm(2); set(s);
  let drawn = 0; const was = forcedSimRandom(), real = s.g.wildRng;
  forceSimRandom(() => { drawn++; return real(); });
  for (let k = 0; k < 40; k++) { baskWatch(s.wl, 0.2); for (const a of s.wl.agents) baskChoose(s.wl, a, s.g.catalog.animals[a.sp]); }
  forceSimRandom(was);
  ok(!drawn, `${name}: it drew ${drawn} random numbers`);
}

for (const f of fails) console.log('FAIL ' + f);
console.log(fails.length ? `${fails.length} failed` : 'turtle-bask-check passed');
process.exit(fails.length ? 1 : 0);
