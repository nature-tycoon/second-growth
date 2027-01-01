// node tools/tail-slap-check.mjs
// The beaver's tail slap (sim/tail-slap.js, render3d/animals/tail-slap-pose.js, decision 0083), seeded:
//   1. a year on stocked farms: slaps happen, but rarely and for little of a beaver's time; every one is over in time;
//      only animals with the trait ever do it, and on a farm with no beaver it draws no random number;
//   2. staged beside a predator, through the real frame loop: tail up, down, under, up again further off; its
//      neighbours dive without slapping; nothing jumps;
//   3. on land it runs to the water first; a kit never slaps; with no water in reach it just runs;
//   4. a scare, the water going or a save mid slap ends it cleanly, and one predator staying put sets off one alarm.
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
import { restoredGame } from './map-audit-fixtures.mjs';
import { mulberry32 } from '../js/rng.js';
import { SPEEDS, DAYS_PER_YEAR, isWater } from '../js/config.js';
import { trait } from '../js/data/animal-kinds.js';
import { swimDepth } from '../js/sim/waterline.js';
import { slapWatch, slaps } from '../js/sim/tail-slap.js';
import { RAISE } from '../js/data/tail-slap.js';
import { forceSimRandom, forcedSimRandom } from '../js/sim/sim-random.js';
import { bolt } from '../js/sim/animal-life.js';
import { SLAP, slapHeld } from '../js/render3d/animals/tail-slap-pose.js';
const THREE = await import('three');
const { Actors } = await import('../js/render3d/actors.js');

const fails = [], ok = (v, m) => { if (!v && fails.length < 15) fails.push(m); };
const FARMS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]; // (six swung from 7 to 16 slaps by luck alone: over 7 to 18 the count is the same)
const GROWN = 4 * DAYS_PER_YEAR, dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// a restored landscape emptied of animals; `deep` lists tiles a beaver can dive in, well inside the map
function farm(seed) {
  Math.random = mulberry32(seed);
  const g = restoredGame('pnw', seed), wl = g.wildlife, w = g.world;
  wl.agents = []; wl.flyovers = []; wl.recount(); wl.passageWait = 1e6; wl.computeSuitability(); slaps.length = 0;
  const deep = [];
  for (let j = 0; j < w.n; j++) { const x = j % w.w, y = j / w.w | 0; if (x > 8 && y > 8 && x < w.w - 8 && y < w.h - 8 && swimDepth(w, x + 0.5, y + 0.5) >= 0.35) deep.push(j); }
  const add = (key, x, y, age = GROWN) => { const d = g.catalog.animal[key]; wl.spawn(d, Math.floor(x), Math.floor(y), { silent: true, age }); const a = wl.agents.at(-1); a.x = x; a.y = y; a.state = 'idle'; a.path = null; a.wait = 3; a.juvenile = false; wl.recount(); return a; };
  g.speed = 1;
  return { g, wl, w, deep, add, rng: mulberry32(seed + 9) };
}

// 1. ordinary life
{
  let slapped = 0, answered = 0, busy = 0, lived = 0, longest = 0, others = 0;
  for (const seed of FARMS) {
    const { g, wl, w, add, rng } = farm(seed), home = (key, wet) => { const m = wl.suit[g.catalog.animal[key].index], l = []; for (let j = 0; j < w.n; j++) if (m[j] > 0.3 && w.struct[j] < 0 && (wet || !isWater(w.terrain[j]))) l.push(j); return l[Math.floor(rng() * l.length)]; }, at = home('beaver', true);
    for (let k = 0; k < 4; k++) add('beaver', at % w.w + 0.5, (at / w.w | 0) + 0.5);
    for (const [key, n] of [['cougar', 1], ['coyote', 3], ['bobcat', 2], ['bear', 2]]) for (let k = 0; k < n; k++) { const j = home(key); add(key, j % w.w + 0.5, (j / w.w | 0) + 0.5); }
    const since = new Map();
    for (let t = 0; t < DAYS_PER_YEAR; t += 0.05) {
      g.update(0.05 / SPEEDS[1]);
      slaps.length = 0;
      for (const a of wl.agents) {
        const can = trait(g.catalog.animals[a.sp], 'tailSlap');
        if (!can) { if (a.slap || a.state === 'slap') others++; continue; }
        lived += 0.05;
        if (!a.slap) { since.delete(a.id); continue; }
        busy += 0.05;
        const p = since.get(a.id) || since.set(a.id, { t, hit: false, under: false }).get(a.id);
        longest = Math.max(longest, t - p.t);
        if (a.slap.hit && !p.hit) { p.hit = true; slapped++; }
        if (a.slap.quiet && a.slap.phase === 'under' && !p.under) { p.under = true; answered++; }
      }
    }
  }
  const years = lived / DAYS_PER_YEAR;
  console.log(`${years.toFixed(1)} beaver-years on ${FARMS.length} farms: ${slapped} slaps, ${answered} answering dives, ${(busy / lived * 100).toFixed(1)}% of their time, longest ${longest.toFixed(1)} days`);
  ok(slapped / FARMS.length >= 0.6, `only ${slapped} slaps in ${FARMS.length} farm-years`);
  ok(slapped / FARMS.length <= 6, `${(slapped / FARMS.length).toFixed(1)} slaps a farm a year, too many to feel special`);
  ok(busy / lived < 0.05, 'over 5% of their time');
  ok(longest < 20, `one lasted ${longest.toFixed(1)} days`);
  ok(!others, 'an animal without the trait is slapping');
}
// (no random number without a slapper near a danger)
for (const [name, set] of [['no beaver', s => { for (const k of ['cougar', 'elk', 'bear']) s.add(k, 30.5, 30.5); }], ['no danger', s => { const j = s.deep[0]; s.add('beaver', j % s.w.w + 0.5, (j / s.w.w | 0) + 0.5); s.add('elk', 30.5, 30.5); }]]) {
  const s = farm(2); set(s);
  let drawn = 0; const was = forcedSimRandom(), real = s.g.wildRng;
  forceSimRandom(() => { drawn++; return real(); });
  for (let k = 0; k < 40; k++) slapWatch(s.wl, 0.2);
  forceSimRandom(was);
  ok(!drawn, `${name}: it drew ${drawn} random numbers`);
}

// a beaver at a deep tile (n mates close by), a predator a few tiles off held where it is
const right = new THREE.Vector3(1, 0, 0);
function staged(seed, { key = 'cougar', mates = 2, off = 4, at = null, age = GROWN } = {}) {
  const s = farm(seed), { w, wl, g } = s, j = s.deep[Math.floor(s.rng() * s.deep.length)], spot = at?.(s) || [j % w.w + 0.5, (j / w.w | 0) + 0.5];
  const a = s.add('beaver', ...spot, age), others = Array.from({ length: mates }, (_, k) => s.add('beaver', spot[0] + 0.7 * (k + 1), spot[1] + 0.4, GROWN));
  const p = s.add(key, spot[0] - off, spot[1]), px = p.x, py = p.y, actors = new Actors(new THREE.Scene());
  let f = 0;
  const frame = () => { p.x = px; p.y = py; p.state = 'idle'; p.wait = 9; p.path = null; g.update(1 / 30); actors.update(g, right, f++ / 30); return actors.pose.get(a.id); };
  const run = (until, most = 900) => { for (let k = 0; k < most; k++) if (until(frame())) return true; return false; };
  return { ...s, a, others, p, frame, run };
}
const bendOf = st => st?.drawFly < -SLAP ? -st.drawFly - SLAP - 1 : 0;

// 2. as drawn
{
  let seen = 0, dove = 0, mates = 0;
  for (const seed of [1, 2, 3, 4]) for (const key of ['cougar', 'bear']) {
    const s = staged(seed, { key }), { a, others } = s, d0 = dist(a, s.p), all = [a, ...others];
    let top = 0, low = 0, jump = 0, was = null, y0 = null, under = 0, hits = 0, slapper = null;
    const heard = new Set();
    s.run(() => {
      slapper ||= all.find(o => o.slap && !o.slap.quiet);
      for (const o of all) if (o.slap?.phase === 'under') heard.add(o.id);
      hits += slaps.length; slaps.length = 0;
      const st = slapper && s.actors?.pose.get(slapper.id) || null;
      return slapper && !slapper.slap && all.every(o => !o.slap);
    });
    ok(slapper, `${key} ${seed}: nobody slapped`); if (!slapper) continue;
    seen++; dove += heard.has(slapper.id); mates += heard.size - 1;
    ok(hits === 1, `${key} ${seed}: ${hits} slaps for one alarm`);
    ok(heard.size === 3, `${key} ${seed}: ${heard.size} of 3 dived`);
    ok(!slapper.slap && slapper.slapAfter > slapper.age, `${key} ${seed}: not over properly`);
  }
  // the drawn pose of one beaver alone
  for (const seed of [1, 2, 3]) {
    const s = staged(seed, { mates: 0 }), d0 = dist(s.a, s.p);
    let top = 0, press = 0, y0 = null, sunk = 0, jump = 0, was = null;
    s.run(st => {
      if (y0 == null) y0 = st.y;
      const b = bendOf(st); top = Math.max(top, b); press = Math.min(press, b); sunk = Math.max(sunk, y0 - st.y);
      if (was) jump = Math.max(jump, Math.abs(st.y - was)); was = st.y;
      return s.a.slapHold > s.a.age && !st.dive;
    });
    ok(top > 0.9 && press < -0.1, `seed ${seed}: the tail went ${press.toFixed(2)} to ${top.toFixed(2)}`);
    ok(sunk > 0.15, `seed ${seed}: it only sank ${sunk.toFixed(3)}`);
    ok(jump < 0.03, `seed ${seed}: it jumped ${jump.toFixed(3)} in a frame`);
    ok(dist(s.a, s.p) >= d0 - 0.3, `seed ${seed}: it came up nearer the danger`);
  }
  console.log(`staged: ${seen} alarms, ${dove} slappers dived, ${mates} neighbours answered`);
  // (the pose itself runs on without a jump from phase to phase)
  const ends = [[{ phase: 'raise', t: 0 }, { phase: 'idle' }], [{ phase: 'dive', t: 0 }, { phase: 'raise', t: RAISE }], [{ phase: 'under', t: 0, T: 4 }, { phase: 'dive', t: 0.75 }], [{ phase: 'up', t: 0 }, { phase: 'under', t: 4, T: 4 }]];
  for (const [p, q] of ends) { const u = slapHeld(p), v = q.phase === 'idle' ? [0, 0, 0] : slapHeld(q); ok(u.every((x, k) => Math.abs(x - v[k]) < 0.05), `the pose jumps from ${q.phase} to ${p.phase}: ${v.map(x => x.toFixed(2))} to ${u.map(x => x.toFixed(2))}`); }
}

// 3. ashore, a kit, no water
const bank = s => { const { w } = s; for (const j of s.deep) for (let r = 2; r <= 3; r++) for (const [dx, dy] of [[r, 0], [0, r], [-r, 0], [0, -r]]) { const x = j % w.w + dx, y = (j / w.w | 0) + dy, i = w.idx(x, y); if (!isWater(w.terrain[i]) && w.struct[i] < 0 && swimDepth(w, x + 0.5, y + 0.5) < 0) return [x + 0.5, y + 0.5]; } return null; };
{
  let ran = 0;
  for (const seed of [1, 2, 3]) { const s = staged(seed, { mates: 0, at: bank }); let went = false, wet = false; s.run(() => { went ||= s.a.slap?.phase === 'go'; wet ||= s.a.slap?.hit && swimDepth(s.w, s.a.x, s.a.y) > 0.1; return wet; }); ran += went && wet; }
  ok(ran >= 2, `only ${ran} of 3 beavers ashore ran to the water and slapped there`);
  const k = staged(1, { mates: 0, age: 20 }); let hit = false, dove = false;
  k.run(() => { hit ||= !!k.a.slap?.hit; dove ||= k.a.slap?.phase === 'under'; return dove; });
  ok(!hit && dove, `a kit ${hit ? 'slapped' : 'did not dive'}`);
  const dry = s => { const { w } = s; for (let j = 0; j < w.n; j++) { const x = j % w.w, y = j / w.w | 0; if (x > 15 && y > 15 && x < w.w - 15 && y < w.h - 15 && w.distWater[j] > 14 && w.struct[j] < 0) return [x + 0.5, y + 0.5]; } return null; };
  const n = staged(1, { mates: 0, at: dry });
  ok(n.w.distWater[n.w.idx(Math.floor(n.a.x), Math.floor(n.a.y))] > 14, 'no dry ground to try');
  let fled = false; n.run(() => { fled ||= n.a.state === 'flee'; return fled; }, 90);
  ok(fled && !n.a.slap, 'with no water in reach it should run');
}

// 4. cut short
const inPhase = (phase, seed = 1) => { const s = staged(seed, { mates: 0 }); return s.run(() => s.a.slap?.phase === phase) ? s : (ok(false, `never got to ${phase}`), null); };
for (const phase of ['raise', 'dive', 'under']) {
  const s = inPhase(phase); if (!s) continue;
  bolt(s.wl, s.a, s.p, 2, 1);
  ok(!s.a.slap && s.a.state === 'flee', `scared mid ${phase}: it carried on`);
  ok(s.run(st => !st.dive, 300), `scared mid ${phase}: it stayed under`);
  const d = inPhase(phase, 2); if (!d) continue;
  const saved = JSON.parse(JSON.stringify(d.wl.serialize())); d.wl.load(saved);
  const b = d.wl.agents.find(o => o.id === d.a.id);
  ok(b && !b.slap && b.slapAfter > b.age, `saved mid ${phase}: ${b ? 'the errand or its cooldown is wrong' : 'lost'}`);
  for (let k = 0; k < 20; k++) d.g.update(1 / 30);
  ok(b.state !== 'slap', `saved mid ${phase}: stuck`);
  const w = inPhase(phase, 3); if (!w) continue;
  let land = null; for (let j = 0; j < w.w.n && !land; j++) if (!isWater(w.w.terrain[j]) && w.w.distWater[j] > 3 && w.w.struct[j] < 0) land = [j % w.w.w + 0.5, (j / w.w.w | 0) + 0.5];
  [w.a.x, w.a.y] = land; w.frame();
  ok(!w.a.slap && w.a.state !== 'slap', `out of the water mid ${phase}: it carried on`);
}
{
  const s = staged(2, { mates: 1 }); let n = 0;
  s.run(() => { n += slaps.length; slaps.length = 0; return false; }, 500); // (about 12 days)
  ok(n === 1, `a predator staying put set off ${n} alarms in 12 days`);
}
if (fails.length) { console.error('FAILED\n  ' + fails.join('\n  ')); process.exit(1); }
console.log('tail slap check passed');
