// node tools/water-shake-check.mjs
// Shaking off water (sim/water-shake.js, shakePose in render3d/animals/water-shake.js), seeded:
//   1. a year on two PNW farms with the four animals: every shake follows a real soaking, on dry ground, spaced out, a
//      small share of their time; only animals with the trait do it; it draws no random numbers;
//   2. each animal walked out of the water through the real frame loop: it stops, stays put and facing one way, the
//      shake runs through once, and it walks on along the path it had;
//   3. a scare, a fire, a hunter, an alarm or rising water ends it at once; a steep bank or a short dip gives none;
//   4. a save made mid shake loads as an ordinary animal, walking on.
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
import { restoredGame } from './map-audit-fixtures.mjs';
import { mulberry32 } from '../js/rng.js';
import { SPEEDS, DAYS_PER_YEAR, isWater } from '../js/config.js';
import { trait } from '../js/data/animal-kinds.js';
import { passable } from '../js/sim/animal-terrain.js';
import { bolt } from '../js/sim/animal-life.js';
import { forceSimRandom, forcedSimRandom } from '../js/sim/sim-random.js';
import { waterDepth, waterShake, DEEP, SOAK, DRIP, EVERY } from '../js/sim/water-shake.js';
import { PLANT, SHAKE, AFTER } from '../js/data/water-shake.js';
import { SHAKE_SLOT, shakeSlot } from '../js/render3d/animals/water-shake.js';
const THREE = await import('three');
const { Actors } = await import('../js/render3d/actors.js');

const KEYS = ['bear', 'coyote', 'otter', 'raccoon'], T = PLANT + SHAKE + AFTER;
const fails = [], ok = (v, m) => { if (!v && fails.length < 14) fails.push(m); };
const wrap = d => Math.abs(d - Math.round(d / (Math.PI * 2)) * Math.PI * 2);

function farm(seed, each) {
  Math.random = mulberry32(seed);
  const g = restoredGame('pnw', seed), wl = g.wildlife, w = g.world, rng = mulberry32(seed + 9);
  wl.agents = []; wl.flyovers = []; wl.recount(); wl.passageWait = 1e6; wl.computeSuitability();
  for (const [k, n] of Object.entries(each)) {
    const d = g.catalog.animal[k], good = [];
    for (let j = 0; j < w.n; j++) if (wl.suit[d.index][j] > 0.2 && passable(w, j, d) && (d.move === 'semi' || !isWater(w.terrain[j]))) good.push(j);
    if (!good.length) throw Error(`nowhere to put a ${k}`);
    for (let q = 0; q < n; q++) { const j = good[Math.floor(rng() * good.length)]; wl.spawn(d, j % w.w, j / w.w | 0, { silent: true, age: Math.max(400, (d.mature || 0) * DAYS_PER_YEAR * 1.3) }); }
  }
  g.speed = 1;
  return { g, wl, w };
}

// 1. a year on two farms
{
  const n = {}, days = {}, busy = {};
  let others = 0, gap = Infinity;
  for (const seed of [1, 3]) {
    const { g, wl, w } = farm(seed, { bear: 3, coyote: 4, otter: 5, raccoon: 6, deer: 4 }), was = new Map();
    for (let t = 0; t < DAYS_PER_YEAR; t += 0.05) {
      g.update(0.05 / SPEEDS[1]);
      for (const a of wl.agents) {
        const d = g.catalog.animals[a.sp], k = d.key;
        if (!trait(d, 'shakesWater')) { if (a.shake || a.soak || a.state === 'shake') others++; continue; }
        days[k] = (days[k] || 0) + 0.05;
        const p = was.get(a.id) || { deep: -Infinity, soaked: 0 }; was.set(a.id, p);
        const depth = waterDepth(w, a, d);
        if (depth > trait(d, 'shakesWater') * DEEP) { p.deep = a.age; p.soaked += 0.05; }
        if (a.state === 'shake') {
          busy[k] = (busy[k] || 0) + 0.05;
          if (a.shake && !a.shake.to) ok(depth <= 0, `${k}: shook standing in water`);
          if (!p.on) {
            n[k] = (n[k] || 0) + 1;
            ok(p.soaked >= SOAK - 0.06, `${k}: shook after ${p.soaked.toFixed(2)} days in deep water`);
            ok(a.age - p.deep < DRIP + 0.2, `${k}: shook ${(a.age - p.deep).toFixed(1)} days after the water`);
            if (p.last != null) gap = Math.min(gap, a.age - p.last);
            p.last = a.age; p.soaked = 0;
          }
        }
        p.on = a.state === 'shake';
      }
    }
  }
  console.log('a year on two farms: ' + KEYS.map(k => `${k} ${n[k] || 0} in ${((days[k] || 0) / DAYS_PER_YEAR).toFixed(1)} animal-years (${((busy[k] || 0) / (days[k] || 1) * 100).toFixed(2)}% of its time)`).join(', ') + `; closest together ${gap.toFixed(1)} days`);
  ok(!others, 'an animal without the trait is shaking or wet');
  ok(KEYS.reduce((s, k) => s + (n[k] || 0), 0) >= 10, 'hardly any shakes in a year');
  for (const k of ['otter', 'raccoon']) ok(n[k] > 0, `${k}: never shook in a year`);
  ok(gap >= EVERY, `two shakes ${gap.toFixed(1)} days apart`);
  for (const k of KEYS) ok((busy[k] || 0) / (days[k] || 1) < 0.05, `${k}: spends too long shaking`);
}

// One animal set down in deep water a few tiles from a level bank, with a path straight out and on across dry land.
function wading(key, seed = 1) {
  const s = farm(seed, { [key]: 1 }), { wl, w, g } = s, a = wl.agents[0], d = g.catalog.animal[key];
  const dry = (x, y) => w.inb(x, y) && !isWater(w.terrain[w.idx(x, y)]) && passable(w, w.idx(x, y), a) && !w.tree[w.idx(x, y)] && w.struct[w.idx(x, y)] < 0;
  for (let j = 0; j < w.n; j++) {
    const x = j % w.w, y = j / w.w | 0;
    if (!isWater(w.terrain[j]) || !passable(w, j, a)) continue;
    a.x = x + 0.5; a.y = y + 0.5;
    if (waterDepth(w, a, d) <= trait(d, 'shakesWater') * DEEP) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const way = []; for (let k = 1; k <= 7; k++) way.push([x + dx * k, y + dy * k]);
      const out = way.findIndex(([p, q]) => dry(p, q));
      if (out < 0 || out > 2 || !way.slice(out).every(([p, q]) => dry(p, q)) || !way.slice(0, out).every(([p, q]) => w.inb(p, q) && passable(w, w.idx(p, q), a))) continue;
      const lo = way.slice(out, out + 4).map(([p, q]) => w.heightAt(p + 0.5, q + 0.5)); if (Math.max(...lo) - Math.min(...lo) > 0.7) continue;
      Object.assign(a, { state: 'walk', path: way.map(([p, q]) => w.idx(p, q)).reverse(), heading: Math.atan2(dy, dx), alertT: 0, drinkT: 0, thirst: 0, soak: SOAK, wetAt: a.age, shakeAfter: 0, run: null, trip: null, goal: null, fishing: null, restPose: null });
      const actors = new Actors(new THREE.Scene()), right = new THREE.Vector3(1, 0, 0); let f = 0;
      const frame = () => { g.update(1 / 60); actors.update(g, right, f++ / 60); return actors.pose.get(a.id); };
      const run = (until, most = 900) => { for (let k = 0; k < most; k++) { const st = frame(); if (until(st)) return true; } return false; };
      return { ...s, a, d, frame, run };
    }
  }
  return null;
}
const drawn = st => st?.drawFly <= -SHAKE_SLOT ? -st.drawFly - SHAKE_SLOT : 0;
const progress = q => (q - Math.floor(q)) / 0.98, strength = q => Math.floor(q) % 16 / 15;
{ const q = -shakeSlot(0.5, 7, 1) - SHAKE_SLOT; ok(Math.abs(progress(Math.fround(q)) - 0.5) < 0.002 && strength(q) === 1 && Math.floor(q / 16) === 6 && shakeSlot(0.5, 7, 0) === 0, 'the slot does not read back'); }

// 2. each of the four, through the frame loop
for (const key of KEYS) {
  const s = wading(key); if (!s) { ok(false, `${key}: no bank to try`); continue; }
  const { a, w, d } = s;
  if (!s.run(() => a.state === 'shake')) { ok(false, `${key}: walked off wet (${a.state})`); continue; }
  const x = a.x, y = a.y, h = a.heading, path = [...a.path]; let last = 0, moved = 0, jump = 0, top = 0, gait = 0, frames = 0;
  ok(waterDepth(w, a, d) <= 0, `${key}: stopped in the water`);
  s.run(st => {
    if (a.state !== 'shake') return true;
    frames++; moved = Math.max(moved, Math.hypot(a.x - x, a.y - y), wrap(a.heading - h));
    const q = drawn(st);
    if (q) { const u = progress(q); jump = Math.max(jump, u - last); ok(u >= last - 0.01, `${key}: the shake ran backwards`); last = u; top = Math.max(top, strength(q)); if (strength(q) > 0.95) gait = Math.max(gait, st.gait); }
    return false;
  });
  console.log(`${key.padEnd(8)} stood ${(frames / 60).toFixed(2)} s, moved ${moved.toFixed(4)}, legs still going ${gait.toFixed(2)} at full strength, ran to ${last.toFixed(2)}`);
  ok(moved < 1e-6, `${key}: moved or turned ${moved.toFixed(4)} while shaking`);
  ok(top > 0.99 && last > 0.95 && jump < 0.05 && gait < 0.1, `${key}: drawn wrong (strength ${top}, to ${last.toFixed(2)}, jump ${jump.toFixed(3)}, gait ${gait.toFixed(2)})`);
  ok(a.state === 'walk' && a.path?.length && a.path[0] === path[0], `${key}: did not walk on (${a.state})`);
  s.run(() => false, 20);
  ok(!drawn(s.frame()), `${key}: still drawn shaking as it walks`);
  ok(a.state !== 'shake' && Math.hypot(a.x - x, a.y - y) > 0.02, `${key}: stuck after the shake`);
}

// one stopped at the lip, its tail still in the water, steps up first
{
  const s = wading('otter', 3), { a, w, d } = s;
  s.run(() => { a.soak = 0; return waterDepth(w, a, d) < 0; });
  Object.assign(a, { state: 'idle', path: null, wait: 5, soak: SOAK, wetAt: a.age, drinkT: 0, thirst: 0 });
  const got = s.run(() => a.state === 'shake', 60), stepped = !!a.shake?.to; let slid = 0, from = null;
  s.run(() => { if (a.shake && !a.shake.to) { from ||= [a.x, a.y]; slid = Math.max(slid, Math.hypot(a.x - from[0], a.y - from[1])); } return a.state !== 'shake'; });
  console.log(`otter at the lip: ${got ? stepped ? 'stepped up, then shook' : 'shook where it was' : 'did not shake'}`);
  ok(got && stepped && from && slid < 1e-6, 'the otter at the lip did not step up and shake');
}

// 3. interruptions
const mid = key => { const s = wading(key); return s?.run(st => s.a.state === 'shake' && s.a.shake.t > PLANT + SHAKE * 0.4) ? s : (ok(false, `${key}: never shook`), null); };
const cases = {
  scare: s => bolt(s.wl, s.a, { id: -1, x: s.a.x + 1, y: s.a.y, sp: s.a.sp }, 2, 2),
  fire: s => { s.w.fire[s.w.idx(Math.floor(s.a.x), Math.floor(s.a.y))] = 1; },
  alarm: s => { s.a.alertT = 2; },
  hunting: s => { s.a.state = 'hunt'; },
  flood: s => { const j = s.w.idx(Math.floor(s.a.x), Math.floor(s.a.y)); s.w.waterManaged ||= new Uint8Array(s.w.n); s.w.waterLevel ||= new Float32Array(s.w.n); s.w.distWater[j] = 0; s.w.waterManaged[j] = 1; s.w.waterLevel[j] = s.w.heightAt(s.a.x, s.a.y) + 2; },
};
await Promise.all(Object.entries(cases).map(async ([name, act]) => {
  const s = mid('raccoon'); if (!s) return;
  act(s); let k = 0, over = -1;
  s.run(st => { k++; if (over < 0 && s.a.state !== 'shake') over = k; return over > 0 && !drawn(st); }, 90);
  console.log(`${name}: over after ${(over / 60).toFixed(2)} s, untwisted by ${(k / 60).toFixed(2)} s, then ${s.a.state}`);
  ok(over > 0 && over <= (name === 'fire' ? 24 : 2) && !s.a.shake, `${name}: it carried on shaking`);
  ok(k - over <= 9, `${name}: took ${((k - over) / 60).toFixed(2)} s to untwist`);
}));
{ // a short dip, a steep bank, a second soaking too soon; and no random numbers
  const s = wading('raccoon'), { a, d, w, wl } = s;
  a.soak = 0; ok(!s.run(() => a.state === 'shake', 5), 'shook without a soaking');
  const t = wading('raccoon'); t.a.shakeAfter = t.a.age + EVERY; ok(!t.run(() => t.a.state === 'shake', 200), 'shook twice too close together');
  const u = wading('raccoon'), h = u.w.heightAt.bind(u.w), x0 = u.a.x, y0 = u.a.y; u.w.heightAt = (x, y) => h(x, y) + 4 * (Math.abs(x - x0) + Math.abs(y - y0));
  ok(!u.run(() => u.a.state === 'shake', 200), 'shook on a steep bank');
  const v = wading('raccoon'), old = forcedSimRandom(); let draws = 0; forceSimRandom(() => { draws++; return 0.5; });
  for (let k = 0; k < 200; k++) { v.a.age += 0.02; if (k === 5) v.run(() => v.a.state === 'shake'), draws = 0; waterShake(v.wl, v.a, v.d, 0.02); }
  forceSimRandom(old); ok(!draws, `drew ${draws} random numbers`);
}

// 4. saving
{
  const s = mid('coyote');
  if (s) {
    const save = JSON.parse(JSON.stringify(s.wl.serialize())), id = s.a.id;
    ok(save.agents.every(a => !('shake' in a)), 'a shake is saved');
    s.wl.load(save); const b = s.wl.agents.find(a => a.id === id);
    s.g.update(1 / 60); s.g.update(1 / 60);
    ok((b.state === 'walk' || b.state === 'idle') && !b.shake, `loaded mid shake: ${b.state}`);
  }
}
if (fails.length) { console.log('FAIL\n  ' + fails.join('\n  ')); process.exit(1); }
console.log('PASS');
