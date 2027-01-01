// node tools/otter-slide-check.mjs
// The otter's bank slide (sim/otter-slide.js, slidePose in render3d/actors-slide.js), seeded:
//   1. a year on four PNW farms with otters: every slide is on a real bank, straight, clear of wood, and ends in the
//      water; a small share of their time; only animals with the trait do it, and the others draw no random numbers for it;
//   2. one slide through the real frame loop, at three game speeds: no step in height, pitch or facing, the belly on the
//      bank and the water all the way, the pose gone again afterwards;
//   3. a scare, an alarm, the bank raised, the water gone, a tree in the way; another otter on the line; the young;
//   4. sliding again without a shake between, one shake after the last; an otter near joins in, and it dies out;
//   5. a save made mid slide loads as an ordinary otter.
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
import { restoredGame } from './map-audit-fixtures.mjs';
import { mulberry32 } from '../js/rng.js';
import { SPEEDS, DAYS_PER_YEAR, LEVEL } from '../js/config.js';
import { trait } from '../js/data/animal-kinds.js';
import { FLOAT } from '../js/data/otter-slide.js';
import { passable } from '../js/sim/animal-terrain.js';
import { bolt } from '../js/sim/animal-life.js';
import { inWood } from '../js/sim/ground-obstacles.js';
import { groundAt } from '../js/sim/waterline.js';
import { drawnDepth, waterDepth } from '../js/sim/drawn-water.js';
import { forceSimRandom, forcedSimRandom } from '../js/sim/sim-random.js';
import { slideChoose, findSlide, slideLine, STEEP } from '../js/sim/otter-slide.js';
import { SLIDE, slideSlot } from '../js/render3d/animals/otter-slide.js';
const THREE = await import('three');
const { Actors } = await import('../js/render3d/actors.js');

const fails = [], ok = (v, m) => { if (!v && fails.length < 14) fails.push(m); };
const wrap = d => Math.abs(d - Math.round(d / (Math.PI * 2)) * Math.PI * 2);
const ground = (w, x, y) => groundAt(w, x, y) * LEVEL;
const depth = drawnDepth; // (wet where the water is drawn, not where the simulation has it: bare mud lies between)
const lieOn = (w, x, y) => { const g = ground(w, x, y), t = Math.max(0, Math.min(1, drawnDepth(w, x, y) / 0.03)); return g + Math.max(0, waterDepth(w, x, y) - FLOAT) * t * t * (3 - 2 * t); };

function farm(seed, n) {
  Math.random = mulberry32(seed);
  const g = restoredGame('pnw', seed), wl = g.wildlife, w = g.world, rng = mulberry32(seed + 9), d = g.catalog.animal.otter, good = [];
  wl.agents = []; wl.flyovers = []; wl.recount(); wl.passageWait = 1e6; wl.computeSuitability();
  for (let j = 0; j < w.n; j++) if (wl.suit[d.index][j] > 0.2 && passable(w, j, d)) good.push(j);
  for (let q = 0; q < n; q++) { const j = good[Math.floor(rng() * good.length)]; wl.spawn(d, j % w.w, j / w.w | 0, { silent: true, age: Math.max(400, (d.mature || 0) * DAYS_PER_YEAR * 1.3) }); }
  g.speed = 1;
  return { g, wl, w, d };
}

// 1. a year on four farms
{
  let slides = 0, joined = 0, days = 0, busy = 0, errand = 0, wetEnds = 0, ends = 0, shakes = 0; const lengths = [];
  for (const seed of [1, 3, 5, 7]) {
    const { g, wl, w, d } = farm(seed, 6), was = new Map(); wl.spawn(g.catalog.animal.deer, 40, 40, { silent: true, age: 500 });
    for (let t = 0; t < DAYS_PER_YEAR; t += 0.05) {
      g.update(0.05 / SPEEDS[1]);
      for (const a of wl.agents) {
        if (a.sp !== d.index) { ok(!a.slide && a.state !== 'slide', 'an animal without the trait slides'); continue; }
        const p = was.get(a.id) || {}, phase = a.state === 'slide' ? a.slide?.phase : null; was.set(a.id, p);
        days += 0.05; if (phase) busy += 0.05; if (a.slide) errand += 0.05;
        if (a.state === 'shake' && p.state !== 'shake') shakes++;
        if (phase === 'run' && p.phase !== 'run') {
          const s = a.slide, c = Math.cos(s.h), q = Math.sin(s.h), ex = s.x + c * s.run, ey = s.y + q * s.run;
          slides++; if (!s.led) joined++; p.from = [a.x, a.y];
          ok((ground(w, ex - c * 0.5, ey - q * 0.5) - ground(w, ex, ey)) / 0.5 >= STEEP - 1e-6, 'slid on level ground');
          for (let r = 0; r < s.run + s.out; r += 0.1) ok(!inWood(w, a, d, s.x + c * r, s.y + q * r, s.h), 'a trunk or log on its line');
        }
        if (phase === 'down') ok(!inWood(w, a, d, a.x, a.y, a.heading), 'slid into wood');
        if (p.phase === 'down' && phase !== 'down') { ends++; lengths.push(Math.hypot(a.x - p.from[0], a.y - p.from[1])); if (depth(w, a.x, a.y) > 0) wetEnds++; }
        p.phase = phase; p.state = a.state;
      }
    }
  }
  const years = days / DAYS_PER_YEAR;
  console.log(`a year on four farms: ${slides} slides in ${years.toFixed(1)} otter-years (${(slides / years).toFixed(1)} each a year, ${joined} not the first otter's), ${(busy / days * 100).toFixed(2)}% of their time at it, ${(errand / days * 100).toFixed(2)}% with the walks; ${wetEnds} of ${ends} ended in the water, ${Math.min(...lengths).toFixed(2)}-${Math.max(...lengths).toFixed(2)} tiles long; ${shakes} shakes`);
  ok(slides / years > 0.8 && slides / years < 6, `${(slides / years).toFixed(1)} slides an otter a year`);
  ok(busy / days < 0.05 && errand / days < 0.13, 'too much of their time goes on it');
  ok(ends > 5 && wetEnds >= ends - 1, 'slides end out of the water');
  ok(shakes / years > 0.8, 'otters hardly shake any more');
}

// An otter set down by a good bank, about to go: led in by nobody, sent to the best line near it.
function atBank(seed = 1, more = 0, extra = 0) {
  const s = farm(seed, 1 + extra), { wl, w, g, d } = s, a = wl.agents[0];
  for (let j = 7 + seed * 131; j < w.n; j += 13) {
    if (!passable(w, j, a) || w.distWater[j] > 3 || w.distWater[j] < 1) continue;
    Object.assign(a, { x: j % w.w + 0.5, y: (j / w.w | 0) + 0.5, state: 'idle', path: null, wait: 1, alertT: 0, drinkT: 0, juvenile: false, mom: null });
    const L = findSlide(w, a, d); if (!L || L.run < 1.05) continue;
    a.x = L.x - Math.cos(L.h) * 0.05; a.y = L.y - Math.sin(L.h) * 0.05; a.heading = L.h; a.slideAfter = 1e9; a.soak = 0; a.shakeAfter = 0;
    for (const o of wl.agents) if (o !== a) o.slideAfter = 1e9;
    a.slide = { phase: 'turn', x: L.x, y: L.y, h: L.h, run: L.run, out: L.out, v: 0, t: 0, more, led: extra > 0 }; a.state = 'slide';
    const actors = new Actors(new THREE.Scene()), right = new THREE.Vector3(1, 0, 0); let f = 0;
    const frame = () => { g.update(1 / 60); actors.update(g, right, f++ / 60); return actors.pose.get(a.id); };
    const run = (until, most = 900) => { for (let k = 0; k < most; k++) { const st = frame(); if (until(st, k)) return true; } return false; };
    return { ...s, a, L, frame, run };
  }
  throw Error('no bank to try');
}
const drawn = st => st?.drawFly <= -SLIDE && st.drawFly > -SLIDE - 256;
ok(slideSlot(0, 0.3) === 0 && Math.abs((-Math.fround(slideSlot(0.5, 0)) - SLIDE) % 1 - 0.49) < 0.002, 'the slot does not read back');

// 2. through the frame loop
for (const [speed, seed] of [[1, 1], [1, 3], [1, 5], [1, 8], [2, 1], [3, 3]]) {
  const s = atBank(seed), { a, w, g } = s; g.speed = speed;
  let last = null, dy = 0, dp = 0, dh = 0, back = 0, sunk = 0, gap = 0, side = 0, frames = 0, wet = 0, over = null;
  const h = s.L.h, pace = SPEEDS[speed] / SPEEDS[1]; // (the game days a frame covers)
  s.run(st => {
    if (a.state !== 'slide' && !over) over = [a.x, a.y, a.state];
    const pitch = st.slideM != null && st.slide ? Math.atan(st.slideM) : 0, now = { y: st.y, x: a.x, z: a.y, yaw: st.yaw, pitch };
    if (last && (a.slide?.phase === 'down' || st.slide)) {
      const went = Math.hypot(now.x - last.x, now.z - last.z);
      frames++; dy = Math.max(dy, Math.abs(now.y - last.y) - went * 0.4); dh = Math.max(dh, wrap(now.yaw - last.yaw)); if (last.pitch && pitch) dp = Math.max(dp, Math.abs(pitch - last.pitch));
      back = Math.max(back, -((now.x - last.x) * Math.cos(h) + (now.z - last.z) * Math.sin(h)));
    }
    if (a.slide?.phase === 'down') {
      side = Math.max(side, Math.abs((a.x - s.L.x) * Math.sin(h) - (a.y - s.L.y) * Math.cos(h)));
      if (depth(w, a.x, a.y) > 0) wet++;
      if (st.slide === 1) for (let q = -0.3; q <= 0.12; q += 0.03) {
        const x = a.x + Math.cos(h) * q, y = a.y + Math.sin(h) * q, top = lieOn(w, x, y), lies = st.slideY + st.slideM * q + st.slideK * q * q;
        sunk = Math.max(sunk, top - lies); gap = Math.max(gap, lies - top);
      }
    }
    last = now;
    return over && !st.slide;
  });
  console.log(`speed ${speed}, bank ${seed}: ${frames} frames, height steps ${dy.toFixed(4)} beyond its travel, pitch ${dp.toFixed(3)}, turn ${dh.toFixed(4)}; belly at most ${sunk.toFixed(3)} in and ${gap.toFixed(3)} off; ${side.toFixed(3)} off its line; ${wet} frames afloat`);
  ok(over && over[2] === 'idle' && depth(w, over[0], over[1]) > 0, `bank ${seed}: ended ${over?.[2]} out of the water`);
  ok(dy < 0.012 * pace && dp < 0.09 * pace && dh < 0.06 * pace && back < 1e-4, `bank ${seed}, speed ${speed}: a jump (height ${dy.toFixed(4)}, pitch ${dp.toFixed(3)}, turn ${dh.toFixed(3)}, back ${back.toFixed(4)})`);
  ok(sunk < 0.02 && gap < 0.025, `bank ${seed}: belly ${sunk.toFixed(3)} in, ${gap.toFixed(3)} off`);
  ok(side < 0.05, `bank ${seed}: ${side.toFixed(3)} off its line`);
  ok(!drawn(s.frame()), `bank ${seed}: still drawn sliding`);
}

// 3. interruptions, at the lip on its belly unless it says otherwise
const mid = (phase = 'down', seed = 1, extra = 0) => { const s = atBank(seed, 0, extra); ok(s.run(() => s.a.slide?.phase === phase && s.a.slide.t > 0.1), `never got to ${phase}`); return s; };
// (heaps earth across the line just short of the water: only corners no water tile touches, or the water would rise too)
const raise = (s, by) => {
  const { w, L } = s, wet = (x, y) => [[0, 0], [-1, 0], [0, -1], [-1, -1]].some(([p, q]) => w.inb(x + p, y + q) && w.distWater[w.idx(x + p, y + q)] === 0), v = w.vert.bind(w), h = w.heightAt.bind(w);
  const at = (x, y) => (x - L.x) * Math.cos(L.h) + (y - L.y) * Math.sin(L.h) > 0.45 && !wet(x, y) ? by : 0;
  w.vert = (x, y) => v(x, y) + at(x, y); w.heightAt = (x, y) => groundAt(w, x, y);
  ok(ground(w, L.x + Math.cos(L.h) * 0.9, L.y + Math.sin(L.h) * 0.9) > h(L.x, L.y) * LEVEL + 0.05, 'the earth was not raised');
};
const cases = {
  scare: [mid(), s => bolt(s.wl, s.a, { id: -1, x: s.a.x + 1, y: s.a.y, sp: s.a.sp }, 2, 2), 2],
  'alarm on its feet': [mid('run'), s => { s.a.alertT = 2; }, 2],
  'bank raised': [mid('run'), s => raise(s, 2), 60],
  'water gone': [mid(), s => { const L = s.w.terrain; for (let j = 0; j < s.w.n; j++) if (L[j] === undefined) return; s.w.waterManaged = new Uint8Array(s.w.n).fill(1); s.w.waterLevel = new Float32Array(s.w.n).fill(NaN); }, 240],
};
for (const [name, [s, act, most]] of Object.entries(cases)) {
  act(s); let k = 0, over = -1, y = null, jump = 0;
  s.run(st => { k++; if (y != null) jump = Math.max(jump, Math.abs(st.y - y)); y = st.y; if (over < 0 && s.a.state !== 'slide') over = k; return over > 0 && !st.slide; }, 400);
  console.log(`${name}: over after ${(over / 60).toFixed(2)} s, up by ${(k / 60).toFixed(2)} s, then ${s.a.state}`);
  ok(over > 0 && over <= most && !s.a.slide, `${name}: it carried on sliding (${over})`);
  ok(k - over < 60 && !drawn(s.frame()), `${name}: stayed on its belly`);
}
{ // trees grown on lines it chose (where a trunk does stand on the line); someone on it; the young
  let blocked = 0; const seeds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  for (const seed of seeds) {
    const { a, w, d, g, L } = atBank(seed), c = Math.cos(L.h), q = Math.sin(L.h), alder = g.catalog.plants.find(p => p?.key === 'alder');
    ok(slideLine(w, a, d, L.x + c * L.run, L.y + q * L.run, L.h), 'the line it chose does not check out');
    for (let r = 0; r < L.run; r += 0.2) { const j = w.idx(Math.floor(L.x + c * r), Math.floor(L.y + q * r)); if (w.distWater[j] > 0 && !w.tree[j]) { w.setPlant(j, alder, 1); w.treeAge[j] = 3000; } }
    let hit = false; for (let r = Math.max(0, L.run - 0.9); r < L.run; r += 0.1) hit ||= inWood(w, a, d, L.x + c * r, L.y + q * r, L.h);
    if (hit) { blocked++; ok(!slideLine(w, a, d, L.x + c * L.run, L.y + q * L.run, L.h), 'a line through a trunk counts as clear'); }
  }
  console.log(`trees planted on ${seeds.length} lines: ${blocked} blocked`); ok(blocked > 0, 'no trunk landed on a line');
  const t = atBank(5, 0, 1), o = t.wl.agents[1];
  Object.assign(o, { x: t.L.x + Math.cos(t.L.h) * 0.8, y: t.L.y + Math.sin(t.L.h) * 0.8, state: 'idle', wait: 1e6, path: null });
  ok(!t.run(() => t.a.slide?.phase === 'run', 90), 'it set off with another in the way');
  o.x = t.L.x + 5; o.y = t.L.y; t.wl.spacingDirty = true; t.a.slide && (t.a.slide.t = 0);
  ok(t.run(() => t.a.slide?.phase === 'down', 200), 'it did not go once the way was clear');
  const u = atBank(1), b = u.a; b.slide = null; b.state = 'idle'; b.juvenile = true; b.slideAfter = 0;
  ok(!slideChoose(u.wl, b, u.d), 'a pup set off by itself');
  b.slideNext = { ...u.L, more: 0, until: b.age + 5 }; ok(slideChoose(u.wl, b, u.d), 'a pup would not join in');
  // (none of the others draws a random number for it)
  const old = forcedSimRandom(); let draws = 0; forceSimRandom(() => { draws++; return 0.5; });
  for (const def of u.g.catalog.animals) if (!trait(def, 'bankSlide')) slideChoose(u.wl, b, def);
  forceSimRandom(old); ok(!draws, `${draws} random numbers drawn for animals that don't slide`);
}

// 4. again, and company
{
  const s = atBank(1, 1), { a } = s; let goes = 0, shakes = 0, between = 0, was = null, st0 = null;
  s.run(() => { const ph = a.slide?.phase; if (ph === 'run' && was !== 'run') goes++; if (a.state === 'shake' && st0 !== 'shake') { shakes++; if (goes < 2) between++; } was = ph; st0 = a.state; return goes === 2 && !a.slide && a.state !== 'slide'; }, 1800);
  // (then out onto the bank, as it would go)
  const up = s.w.idx(Math.floor(s.L.x), Math.floor(s.L.y)); s.wl.pathTo(a, j => j === up, 500); a.slideNext = null;
  s.run(() => { if (a.state === 'shake' && st0 !== 'shake') shakes++; st0 = a.state; return shakes > 0; }, 900);
  console.log(`two goes: ${goes} slides, ${between} shakes between, ${shakes} after`);
  ok(goes === 2 && between === 0 && shakes === 1, `two goes: ${goes} slides, ${between} shakes between, ${shakes} in all`);
  const old = forcedSimRandom(), t = atBank(3, 0, 1), o = t.wl.agents[1], led = [0, 0]; let p = ['run', null];
  Object.assign(o, { x: t.L.x - Math.cos(t.L.h) * 1.2, y: t.L.y - Math.sin(t.L.h) * 1.2, state: 'idle', wait: 3, path: null, alertT: 0, juvenile: false, mom: null, slide: null });
  forceSimRandom(() => 0.45); t.run(() => t.a.slide?.phase === 'run'); forceSimRandom(old);
  ok(o.slideNext, 'the otter beside it was not drawn in');
  t.run(() => { [t.a, o].forEach((b, k) => { const ph = b.slide?.phase; if (ph === 'run' && p[k] !== 'run') led[k]++; p[k] = ph; }); return false; }, 1500);
  console.log(`company: the first went ${1 + led[0]} times, the other ${led[1]}`);
  ok(led[1] >= 1 && led[1] <= 2 && led[0] === 0 && !t.a.slide && !o.slide, `company: ${led}, or it never ended`);
}

// 5. saving
{
  const s = mid(), save = JSON.parse(JSON.stringify(s.wl.serialize())), id = s.a.id;
  ok(save.agents.every(a => !('slide' in a) && !('slideNext' in a)), 'a slide is saved');
  s.wl.load(save); const b = s.wl.agents.find(a => a.id === id); s.g.update(1 / 60); s.g.update(1 / 60);
  ok(b.state !== 'slide' && !b.slide, `loaded mid slide: ${b.state}`);
}
if (fails.length) { console.log('FAIL\n  ' + fails.join('\n  ')); process.exit(1); }
console.log('PASS');
