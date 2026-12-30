// node tools/tree-rub-check.mjs
// The black bear rubbing its back on a tree (sim/tree-rub.js, rubPose in render3d/actors-ground.js), seeded:
//   1. a year with grown bears: they rub, most in May-July, never in the denning months, a few times a year each;
//      only animals with the trait ever do, and every trip begun ends;
//   2. through the real frame loop: it stands facing away from a thick trunk, its back at the bark, out of the wood,
//      still, right up, and neither rises nor drops in a jump; on all fours again before it walks;
//   3. mid rub, a fire sends it running once it is down; a felled or guarded tree, an alarm or a blocked spot ends it;
//   4. a save made mid rub loads as an ordinary bear.
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
import { restoredGame } from './map-audit-fixtures.mjs';
import { mulberry32 } from '../js/rng.js';
import { SPEEDS, DAYS_PER_YEAR, isWater, lifeAge } from '../js/config.js';
import { trait } from '../js/data/animal-kinds.js';
import { adultAnimalScale } from '../js/render3d/animal-scale.js';
import { RUB_BACK, REAR } from '../js/render3d/animals/bear-rub.js';
import { treeTrunk, inWood } from '../js/sim/ground-obstacles.js';
import { dormancySeason } from '../js/data/animal-dormancy.js';
import { rubChoose } from '../js/sim/tree-rub.js';
import { passable } from '../js/sim/animal-terrain.js';
const THREE = await import('three');
const { Actors } = await import('../js/render3d/actors.js');

const fails = [], fail = m => { if (fails.length < 12) fails.push(m); };
const ok = (v, m) => { if (!v) fail(m); };
const wrap = d => Math.abs(d - Math.round(d / (Math.PI * 2)) * Math.PI * 2);

// a restored landscape with only grown bears on it
function bears(seed, n = 4) {
  Math.random = mulberry32(seed);
  const g = restoredGame('pnw', seed), wl = g.wildlife, w = g.world, rng = mulberry32(seed + 1);
  wl.agents = []; wl.flyovers = []; wl.recount(); wl.passageWait = 1e6; wl.computeSuitability();
  const d = g.catalog.animal.bear, good = [];
  for (let j = 0; j < w.n; j++) if (wl.suit[d.index][j] > 0.3 && !isWater(w.terrain[j]) && passable(w, j, d)) good.push(j);
  for (let k = 0; k < n; k++) { const j = good[Math.floor(rng() * good.length)]; wl.spawn(d, j % w.w, j / w.w | 0, { silent: true, age: d.mature * DAYS_PER_YEAR * (1.2 + rng()) }); }
  g.speed = 1;
  return { g, wl, w, d };
}

// 1. two years, three landscapes
{
  const by = Array(12).fill(0), bearDays = Array(12).fill(0);
  let trips = 0, longest = 0, others = 0, busy = 0;
  for (const seed of [1, 3, 5]) {
    const { g, wl, d } = bears(seed), was = new Map();
    for (let t = 0; t < DAYS_PER_YEAR * 2; t += 0.05) {
      g.update(0.05 / SPEEDS[1]);
      for (const a of wl.agents) {
        if (a.rub && !trait(g.catalog.animals[a.sp], 'backRub')) others++;
        if (a.sp !== d.index || a.juvenile || a.mom != null || lifeAge(a) < d.mature * DAYS_PER_YEAR) { if (a.rub) fail('a young one is rubbing'); continue; }
        bearDays[g.month] += 0.05;
        const p = was.get(a.id) || {}; was.set(a.id, p);
        if (a.rub && p.since == null) { trips++; p.since = a.age; }
        if (!a.rub) p.since = null; else { longest = Math.max(longest, a.age - p.since); busy += 0.05; }
        const up = a.state === 'rub' && a.rub?.phase === 'rub';
        if (up && !p.up) { by[g.month]++; if (dormancySeason(g, d)) fail(`a bear rubs in a denning month (${g.month})`); }
        p.up = up;
      }
    }
  }
  const sum = (v, m) => m.reduce((s, k) => s + v[k], 0), peak = [2, 3, 4], rest = [0, 1, 5, 6, 7, 8], all = [...Array(12).keys()];
  const rate = m => sum(by, m) / Math.max(1, sum(bearDays, m)) * 10, total = sum(by, all), years = sum(bearDays, all) / DAYS_PER_YEAR, perYear = total / years;
  console.log(`${years.toFixed(1)} grown bear-years: ${total} rubs from ${trips} trips (${perYear.toFixed(1)} a bear a year); a month: May-July ${rate(peak).toFixed(2)}, the rest ${rate(rest).toFixed(2)}; ${(busy / years / DAYS_PER_YEAR * 100).toFixed(0)}% of its time; longest trip ${longest.toFixed(1)} days; by month ${by.join(' ')}`);
  ok(perYear > 1 && perYear < 6, `${perYear.toFixed(1)} rubs a bear a year, want 1-6`);
  ok(rate(peak) > rate(rest) * 1.2, 'May-July should be the busy season');
  ok(!others, 'an animal without the trait is rubbing');
  ok(total >= trips * 0.6, `only ${total} of ${trips} trips ended in a rub`);
  ok(longest < 40, `a trip lasted ${longest.toFixed(1)} days`);
}

// a bear sent to its tree now, run through the frame loop until `until`
const right = new THREE.Vector3(1, 0, 0);
function sent(seed) {
  const s = bears(seed, 1), a = s.wl.agents[0], actors = new Actors(new THREE.Scene());
  a.alertT = 0; a.drinkT = 0; a.thirst = 0; a.path = null; a.state = 'idle'; a.rubAfter = 0;
  if (!rubChoose(s.wl, a, s.d)) return null;
  let f = 0;
  const frame = () => { s.g.update(1 / 30); actors.update(s.g, right, f++ / 30); return actors.pose.get(a.id); };
  const run = (until, most = 1800) => { for (let k = 0; k < most; k++) { const st = frame(); if (until(st)) return true; } return false; };
  return { ...s, a, actors, frame, run };
}
const upOf = st => st?.drawFly < -REAR ? -st.drawFly - REAR : 0;

// 2. standing there, as drawn
let done = 0, sent_ = 0, worst = { back: 0, turn: 0, step: 0, still: 0 };
for (const seed of [1, 2, 3, 4, 5, 6]) {
  const s = sent(seed); if (!s) continue;
  sent_++;
  const { w, a, d } = s, tree = a.rub.tree, len = d.sprite.len * adultAnimalScale(d.sprite);
  if (!s.run(() => a.state === 'rub' && a.rub?.phase === 'rub' || !a.rub)) { fail(`seed ${seed}: never got to its tree`); continue; }
  if (!a.rub) continue; // (called off on the way: water, a scare)
  done++;
  const x = a.x, y = a.y, t = treeTrunk(w, tree % w.w, tree / w.w | 0);
  worst.back = Math.max(worst.back, Math.abs(Math.hypot(x - t[0], y - t[1]) - t[2] - RUB_BACK * len));
  worst.turn = Math.max(worst.turn, wrap(a.heading - Math.atan2(y - t[1], x - t[0])));
  ok(!inWood(w, a, d, x, y), `seed ${seed}: stands in the wood`);
  let last = upOf(s.actors.pose.get(a.id)), top = 0;
  s.run(st => {
    const up = upOf(st); worst.step = Math.max(worst.step, Math.abs(up - last)); last = up; top = Math.max(top, up);
    if (up > 0.05) { worst.still = Math.max(worst.still, Math.hypot(a.x - x, a.y - y)); if (wrap(st.yaw + a.heading) > 0.05) fail(`seed ${seed}: drawn standing ${wrap(st.yaw + a.heading).toFixed(2)} off its back to the tree`); }
    if (a.state !== 'rub' && up > 0.02) fail(`seed ${seed}: walks off still up (${up.toFixed(2)})`);
    return a.state !== 'rub' && !up;
  });
  ok(top > 0.999, `seed ${seed}: only got ${top.toFixed(2)} of the way up`);
  ok(!a.rub && a.rubAfter > a.age, `seed ${seed}: not over properly`);
}
console.log(`frame loop: ${done} of ${sent_} bears sent stood at their tree; back off the bark by at most ${worst.back.toFixed(4)} tiles, turned ${worst.turn.toFixed(4)}, moved ${worst.still.toFixed(4)} while up, largest rise in a frame ${worst.step.toFixed(3)}`);
ok(done >= 4, `only ${done} of ${sent_} got to stand`);
ok(worst.back < 0.01 && worst.turn < 0.03 && worst.still < 0.005 && worst.step < 0.09, 'the stance or the rise is off');

// 3. interruptions, 4. saving
const up = () => { for (const seed of [1, 2, 3, 4, 5, 6]) { const s = sent(seed); if (s && s.run(st => upOf(st) > 0.99 || !s.a.rub) && s.a.rub) return s; } fail('no bear got up to interrupt'); return null; };
const cases = {
  fire: s => { const { w, a } = s; w.fire[w.idx(Math.floor(a.x) + 1, Math.floor(a.y))] = 1; },
  felled: s => { s.w.tree[s.a.rub.tree] = 0; s.w.treeG[s.a.rub.tree] = 0; },
  guarded: s => { s.w.guard[s.a.rub.tree] = 2; },
  alarm: s => { s.a.alertT = 2; },
};
for (const [name, act] of Object.entries(cases)) {
  const s = up(); if (!s) break;
  const { a } = s; act(s);
  const x = a.x, y = a.y;
  let frames = 0, gone = -1, slid = 0;
  s.run(st => { frames++; if (upOf(st) > 0.15) slid = Math.max(slid, Math.hypot(a.x - x, a.y - y)); if (!upOf(st) && gone < 0) gone = frames; return gone > 0 && a.state !== 'rub'; }, 300);
  console.log(`${name}: down in ${(gone / 30).toFixed(2)} s, then ${a.state}, moved ${slid.toFixed(3)} while up`);
  ok(gone > 0 && a.state !== 'rub' && !a.rub, `${name}: it carried on`);
  ok(gone / 30 < (name === 'fire' ? 0.6 : 2.2), `${name}: took ${(gone / 30).toFixed(2)} s to get down`);
  ok(slid < 0.05, `${name}: slid ${slid.toFixed(3)} while standing`);
  if (name === 'fire') ok(a.state === 'flee', `fire: ${a.state}, not fleeing`);
}
{ // its spot can't be reached for good
  const s = sent(1) || sent(2), { a } = s;
  s.run(() => a.state === 'rub' || !a.rub);
  if (a.rub) { a.rub.phase = 'turn'; a.rub.t = 0; const t = treeTrunk(s.w, a.rub.tree % s.w.w, a.rub.tree / s.w.w | 0); a.rub.x = t[0]; a.rub.y = t[1]; ok(s.run(() => !a.rub, 400), 'pressed on at a blocked spot'); }
}
{
  const s = up();
  if (s) {
    const d = JSON.parse(JSON.stringify(s.wl.serialize())), id = s.a.id;
    ok(d.agents.every(a => !('rub' in a)), 'a rub is saved');
    s.wl.load(d);
    const b = s.wl.agents.find(a => a.id === id);
    s.g.update(1 / 30); s.g.update(1 / 30);
    ok(b.state !== 'rub' && !b.rub, `loaded mid rub: ${b.state}`);
  }
}
if (fails.length) { console.log('FAIL\n  ' + fails.join('\n  ')); process.exit(1); }
console.log('PASS');
