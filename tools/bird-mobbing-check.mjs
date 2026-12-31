// node tools/bird-mobbing-check.mjs
// Crows and jays mobbing a hawk or owl (sim/mobbing.js, render3d/mobbing-flight.js, decision 0089), seeded:
//   1. two years on stocked farms: it happens, but not often, takes little of anyone's time and always ends; only birds with
//      the trait do it, and with no mobber or nothing to mob it draws no random number;
//   2. staged and drawn, through the real frame loop: they gather, dive one after another close past it and it leaves; no
//      jump, no snapped turn, nobody through a trunk, a crown or another bird; crows trail a soaring hawk and bring it down;
//   3. who isn't mobbed: a raptor hunting, eating, carrying, on its nest or famished, by one bird alone, or after dark;
//   4. a scare, a hunt, the raptor gone or a save mid mob ends it cleanly, and it isn't mobbed again soon.
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
import { restoredGame } from './map-audit-fixtures.mjs';
import { mulberry32 } from '../js/rng.js';
import { SPEEDS, DAYS_PER_YEAR } from '../js/config.js';
import { trait } from '../js/data/animal-kinds.js';
import { mobWatch } from '../js/sim/mobbing.js';
import { perchTile } from '../js/sim/bird-behavior.js';
import { bolt } from '../js/sim/animal-life.js';
import { treeTrunk } from '../js/sim/ground-obstacles.js';
import { forceSimRandom, forcedSimRandom } from '../js/sim/sim-random.js';
import { canopyTop } from '../js/render3d/flight-clearance.js';
const THREE = await import('three');
const { Actors } = await import('../js/render3d/actors.js');

const fails = [], ok = (v, m) => { if (!v && fails.length < 20) fails.push(m); };
const wrap = d => d - Math.round(d / (Math.PI * 2)) * Math.PI * 2;

function farm(seed) {
  Math.random = mulberry32(seed);
  const g = restoredGame('pnw', seed, seed), wl = g.wildlife, w = g.world;
  g.speed = 1; wl.flyovers = []; wl.passageWait = 1e6;
  const rng = mulberry32(seed + 9);
  const add = (key, x, y, more) => { wl.spawn(g.catalog.animal[key], Math.floor(x), Math.floor(y), { silent: true, age: 5 * DAYS_PER_YEAR }); return Object.assign(wl.agents.at(-1), { x, y, state: 'idle', wait: 90, path: null, juvenile: false, hunger: 0, flying: false, alt: 0, heading: rng() * 6 }, more); };
  return { g, wl, w, rng, add, key: a => g.catalog.animals[a.sp].key };
}

// 1. ordinary life
{
  let sat = 0, lone = 0, busy = 0, lived = 0, held = 0, raptors = 0, longest = 0, others = 0;
  const farms = [1, 2, 3, 4], years = 2;
  for (const seed of farms) {
    const { g, wl, add, rng, w } = farm(seed), seen = new Map();
    for (let k = 0; k < 3; k++) add('jay', 20 + rng() * (w.w - 40), 20 + rng() * (w.h - 40), { wait: 1 });
    for (let t = 0; t < years * DAYS_PER_YEAR; t += 0.05) {
      g.update(0.05 / SPEEDS[1]);
      for (const a of wl.agents) {
        const def = g.catalog.animals[a.sp];
        if (trait(def, 'mobs')) { lived += 0.05; if (a.mob) busy += 0.05; } else if (a.mob || a.state === 'mob') others++;
        if (trait(def, 'talons')) { raptors += 0.05; if (wl.mobs?.has(a.id)) held += 0.05; }
      }
      for (const m of wl.mobs?.values() || []) { const s = seen.get(m) || seen.set(m, { t, sat: false }).get(m); s.sat ||= m.phase === 'sit'; longest = Math.max(longest, t - s.t); }
    }
    for (const s of seen.values()) s.sat ? sat++ : lone++;
  }
  const n = farms.length * years;
  console.log(`${n} farm-years: ${sat} mobs round a perch, ${lone} only trailed; ${(busy / lived * 100).toFixed(1)}% of the mobbers' time, ${(held / raptors * 100).toFixed(1)}% of the raptors', longest ${longest.toFixed(1)} days`);
  ok(sat / n >= 0.75, `only ${sat} mobs in ${n} farm-years`); ok(sat / n <= 6, `${(sat / n).toFixed(1)} mobs a farm a year, too many`);
  ok(busy / lived < 0.1, "over 10% of the mobbers' time"); ok(held / raptors < 0.15, "over 15% of the raptors' time");
  ok(longest < 22, `one lasted ${longest.toFixed(1)} days`); ok(!others, 'an animal without the trait is mobbing');
}
for (const [name, keys] of [['no mobber', ['hawk', 'owl', 'elk', 'robin']], ['nothing to mob', ['crow', 'jay', 'elk', 'coyote']]]) {
  const s = farm(2); s.wl.agents = []; for (const k of keys) s.add(k, 30.5, 30.5);
  let drawn = 0; const was = forcedSimRandom(), real = s.g.wildRng;
  forceSimRandom(() => { drawn++; return real(); });
  for (let k = 0; k < 40; k++) mobWatch(s.wl, 0.2);
  forceSimRandom(was);
  ok(!drawn, `${name}: it drew ${drawn} random numbers`);
}

// a raptor in a tree with others round it, and n birds about five tiles off
const right = new THREE.Vector3(1, 0, 0);
function staged(seed, { raptor = 'hawk', mobber = 'crow', n = 4, crowded = false, soaring = false, more = {} } = {}) {
  const s = farm(seed), { w, wl, g, rng, add } = s, spots = [];
  wl.agents = [];
  for (let j = 0; j < w.n; j++) {
    const x = j % w.w, y = j / w.w | 0; if (x < 12 || y < 12 || x > w.w - 12 || y > w.h - 12 || !perchTile(w, j)) continue;
    let near = 0, close = 0;
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if ((dx || dy) && perchTile(w, w.idx(x + dx, y + dy))) { near++; if (Math.hypot(dx, dy) < 1.6) close++; }
    if (near > 5 && (crowded ? close > 4 : close <= 1)) spots.push(j);
  }
  const j = spots[Math.floor(rng() * spots.length)], X = j % w.w + 0.5, Y = (j / w.w | 0) + 0.5;
  const r = add(raptor, soaring ? X + 3 : X, Y, soaring ? { state: 'bird', flying: true, alt: 1.6, bird: { kind: 'soar', t: 60, cx: X, cy: Y, r: 3, dir: 1, ang: 0, ph: 0, beat: 1, vx: 0, vy: 0, ox: X, oy: Y }, ...more } : { state: 'bird', bird: { kind: 'perch', t: 20 }, ...more });
  const birds = Array.from({ length: n }, (_, k) => add(mobber, X + Math.cos(k * 2.4) * 5, Y + Math.sin(k * 2.4) * 5));
  const actors = new Actors(new THREE.Scene()); let f = 0;
  const frame = () => { g.update(1 / 30); actors.update(g, right, f++ / 30); };
  const run = (until, most = 1200) => { for (let k = 0; k < most; k++) { frame(); if (until()) return true; } return false; };
  return { ...s, r, birds, actors, frame, run, mob: () => wl.mobs?.get(r.id) };
}

// 2. as drawn
{
  let dives = 0, nearest = 9, apart = 9, turn = 0;
  const scenes = [[1, {}], [2, { crowded: true }], [3, { raptor: 'owl', mobber: 'jay', n: 3 }], [4, { raptor: 'owl', mobber: 'jay', crowded: true }], [5, { raptor: 'eagle', n: 6 }], [6, { soaring: true }], [7, { soaring: true, crowded: true, n: 6 }]];
  for (const [seed, opts] of scenes) {
    const s = staged(seed, opts), { r, birds, actors, w, g } = s, last = new Map(), phases = new Set(), name = `${opts.raptor || 'hawk'} ${seed}`;
    const at = [r.x, r.y]; let mine = 0, wood = 0, leaf = 0, over = false, left = null, before = new Map();
    s.run(() => {
      const m = s.mob(); if (m) phases.add(m.phase); else if (phases.size && !left) left = r.state;
      const all = [r, ...birds].map(a => [a, actors.pose.get(a.id)]).filter(p => p[1]);
      for (const [a, q] of all) {
        if (!a.mob) { last.delete(a.id); before.delete(a.id); continue; }
        const p = last.get(a.id), def = g.catalog.animals[a.sp];
        if (p) {
          const d = Math.abs(wrap(q.yaw - p.yaw)), step = Math.hypot(q.x - p.x, q.z - p.z); turn = Math.max(turn, d);
          ok(d < 0.3, `${name}: a ${a.mob.phase} bird turned ${d.toFixed(2)} in a frame`);
          ok(step < def.speed * 2 / 30, `${name}: a ${a.mob.phase} bird moved ${step.toFixed(2)} in a frame`);
          ok(Math.abs(q.y - p.y) < 0.24, `${name}: a ${a.mob.phase} bird rose or fell ${Math.abs(q.y - p.y).toFixed(2)} in a frame`);
        }
        last.set(a.id, { x: q.x, y: q.y, z: q.z, yaw: q.yaw });
        if (a.mob.phase === 'dive') {
          if (before.get(a.id) !== 'dive') { mine++; }
          const o = actors.pose.get(r.id); nearest = Math.min(nearest, Math.hypot(q.x - o.x, q.y - o.y, q.z - o.z));
          if (q.y < canopyTop(w, g.catalog.plants, q.x, q.z, 0, 0, 0)) leaf++;
        }
        before.set(a.id, a.mob.phase);
        // (off a perch in a crown it comes up through the twigs, as every bird does)
        if (a.flying && a.mob.t > 0.3) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const x = Math.floor(q.x) + dx, y = Math.floor(q.z) + dy, t = w.inb(x, y) && treeTrunk(w, x, y);
          if (t && Math.hypot(q.x - t[0], q.z - t[1]) < t[2] && q.y < canopyTop(w, g.catalog.plants, x + 0.5, y + 0.5, 0, 0, 0) - 0.2) { wood++; if (process.env.VERBOSE) console.log(name, 'in a trunk', a.mob.phase, a.mob.t?.toFixed(2), Math.hypot(q.x - t[0], q.z - t[1]).toFixed(2), 'of', t[2].toFixed(2), 'y', q.y.toFixed(2)); }
        }
      }
      for (let i = 0; i < all.length; i++) for (let k = i + 1; k < all.length; k++) {
        const [a, p] = all[i], [b, q] = all[k];
        // (the mob and its raptor: a bird already back at its own day keeps clear of nobody, as ever)
        if (!a.mob && a !== r || !b.mob || !a.flying && !b.flying) continue;
        const d = Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z); apart = Math.min(apart, d);
        ok(d > 0.22, `${name}: ${a.mob?.phase || a.state} and ${b.mob?.phase || b.state} ${d.toFixed(2)} apart`);
      }
      return over = phases.size > 0 && !m && birds.every(a => !a.mob);
    });
    dives += mine;
    ok(over, `${name}: ${phases.size ? 'it never ended' : 'nobody mobbed it'}`);
    // (it sees them out and flies off, or goes hunting, fishing or off the farm first)
    ok(phases.has('sit') && (phases.has('off') || ['hunt', 'fish', 'leave'].includes(left)), `${name}: it went ${[...phases].join(', ')}, then ${left}`);
    ok(mine >= 2, `${name}: ${mine} dives`);
    ok(!wood, `${name}: ${wood} frames in a trunk`); ok(leaf <= 2, `${name}: ${leaf} frames of a dive in a crown`);
    if (phases.has('off')) ok(Math.hypot(r.x - at[0], r.y - at[1]) > 3 || r.flying, `${name}: it is still about`);
    ok(birds.every(a => a.mobAfter > a.age), `${name}: they could start again at once`);
    if (opts.soaring) ok(phases.has('air') && phases.has('down'), `${name}: it wasn't trailed down to a perch`);
  }
  console.log(`staged: ${dives} dives in ${scenes.length} mobs, ${nearest.toFixed(2)} tiles from the raptor at the nearest, birds ${apart.toFixed(2)} apart at the least, quickest turn ${turn.toFixed(2)} a frame`);
  ok(nearest < 1, `no dive came nearer than ${nearest.toFixed(2)}`);
}

// 3. left alone
{
  const never = (name, opts, hold) => { const s = staged(1, { ...opts }); let mobbed = false; for (let k = 0; k < 60; k++) { hold?.(s); s.wl.mobWait = 0; mobWatch(s.wl, 0.05); mobbed ||= !!s.mob(); } ok(!mobbed, `${name}: mobbed all the same`); };
  never('one crow', { n: 1 });
  never('one jay', { n: 1, mobber: 'jay' });
  never('jays and an eagle', { raptor: 'eagle', mobber: 'jay' });
  never('jays and a soaring hawk', { mobber: 'jay', soaring: true });
  never('hunting', { more: { state: 'hunt' } }); never('carrying', { more: { state: 'carry' } }); never('eating', { more: { state: 'feed' } }); never('fishing', { raptor: 'eagle', more: { state: 'fish' } });
  never('on its nest', { more: { bird: { kind: 'nest', t: 9 } } }); never('famished', { more: { hunger: 20 } }); never('just mobbed', { more: { mobAfter: 1e9 } });
  never('at night', {}, s => { s.g.todU = 0.9; });
  // (a jay alone still flees one that near)
  const s = staged(1, { n: 1, mobber: 'jay' }); s.birds[0].x = s.r.x + 2; s.birds[0].y = s.r.y; s.birds[0].wait = 0;
  ok(s.run(() => s.birds[0].state === 'fly' && s.birds[0].threat === s.r.id, 30), 'a jay alone no longer flees a hawk');
}

// 4. cut short
{
  const during = (seed, phase, opts) => { const s = staged(seed, opts); return s.run(() => s.birds.some(a => a.mob?.phase === phase)) ? s : (ok(false, `never got to ${phase}`), null); };
  const settled = (s, name) => { ok(s.run(() => !s.wl.mobs?.size && s.birds.every(a => !a.mob && a.state !== 'mob'), 400), `${name}: it didn't break up`); };
  for (const phase of ['perch', 'rise', 'dive']) {
    let s = during(1, phase); if (!s) continue;
    const a = s.birds.find(b => b.mob?.phase === phase); bolt(s.wl, a, { id: null, x: a.x - 1, y: a.y }, 4, 1);
    ok(!a.mob && a.state !== 'mob', `scared mid ${phase}: it stayed`);
    s = during(2, phase); s.r.state = 'hunt'; s.r.hunt = null; mobWatch(s.wl, 0.05);
    ok(!s.mob(), `hunting mid ${phase}: still mobbed`); s.r.state = 'idle'; settled(s, `hunting mid ${phase}`);
    s = during(3, phase); s.wl.remove(s.r, 'natural'); settled(s, `raptor gone mid ${phase}`);
    s = during(4, phase); s.wl.load(JSON.parse(JSON.stringify(s.wl.serialize())));
    s.birds = s.birds.map(b => s.wl.agents.find(o => o.id === b.id));
    ok(s.birds.every(b => b && !b.mob) && !s.wl.mobs, `saved mid ${phase}: the mob was kept`);
    ok(s.wl.agents.find(o => o.id === s.r.id).mobAfter > 0, `saved mid ${phase}: the raptor's rest was lost`);
    ok(s.run(() => s.birds.every(b => b.state !== 'mob'), 30), `saved mid ${phase}: a bird is stuck`);
  }
}
if (fails.length) { console.error('FAILED\n  ' + fails.join('\n  ')); process.exit(1); }
console.log('bird mobbing check passed');
