// node tools/ground-obstacles-check.mjs
// Trunks and logs on the ground (js/sim/ground-obstacles.js, decision 0023): walkers go round trunks
// even in a dense stand and never get stuck, elephants push through saplings and knock them back,
// small and large animals go round fallen logs, and fliers and monkeys are untouched.
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { mulberry32, hash2 } from '../js/rng.js';
import { animalRadius } from '../js/sim/animal-positioning.js';
import { T, F, DAYS_PER_YEAR } from '../js/config.js';
import { treeTrunk, groundWalker, logSpot, inStructure, LOG_R, LOG_HALF } from '../js/sim/ground-obstacles.js';

globalThis.localStorage ||= { getItem() { return null; }, setItem() {}, removeItem() {} };
let passed = 0;
const check = (name, fn) => { fn(); passed++; console.log('PASS ' + name); };
function setup(map = 'pnw') {
  Math.random = mulberry32(7); const g = new Game(); g.newGame(7, 'free', 'standard', map); g.day = 20;
  const w = g.world, wl = g.wildlife; wl.agents = []; wl.flyovers = []; wl.recount(); wl.passageWait = 1e6;
  w.terrain.fill(T.SOIL); w.struct.fill(-1); w.feature.fill(0); w.fire.fill(0); w.flood.fill(0); w.tree.fill(0); w.shrub.fill(0); w.ground.fill(0); w.distWater.fill(99); wl.suit.forEach(s => s.fill(1));
  return { g, w, wl };
}
const plantId = (s, key) => +Object.entries(s.g.catalog.plants).find(([, p]) => p?.key === key)[0];
function forest(s, key, growth, x0 = 20, y0 = 24, x1 = 62, y1 = 46) {
  const id = plantId(s, key);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = s.w.idx(x, y); s.w.tree[i] = id; s.w.treeG[i] = typeof growth === 'function' ? growth(x, y) : growth; }
}
function animal(s, key, x, y) {
  const d = s.g.catalog.animal[key], a = s.wl.spawn(d, Math.floor(x), Math.floor(y), { silent: true, age: 8 * DAYS_PER_YEAR });
  Object.assign(a, { x, y, state: 'idle', wait: 99, thirst: 0, hunger: 0, juvenile: false }); return a;
}
// Walk a to tile (tx, ty); returns the positions it passed through, or null if it never got there.
function walk(s, a, tx, ty, limit = 6000) {
  const dest = s.w.idx(tx, ty), track = [];
  assert.ok(s.wl.pathTo(a, j => j === dest, 30000), 'a route exists');
  for (let k = 0; k < limit && a.state === 'walk'; k++) { s.wl.update(0.05); track.push([a.x, a.y, a.squeeze > 0]); }
  return a.state === 'walk' ? null : track;
}
// How far inside the nearest drawn trunk a point is (positive: inside the wood).
function intoTrunk(w, x, y) {
  let worst = -Infinity;
  for (let yy = Math.floor(y) - 1; yy <= Math.floor(y) + 1; yy++) for (let xx = Math.floor(x) - 1; xx <= Math.floor(x) + 1; xx++) {
    const t = w.inb(xx, yy) && treeTrunk(w, xx, yy);
    if (t) worst = Math.max(worst, t[2] - Math.hypot(x - t[0], y - t[1]));
  }
  return worst;
}
// How far the body (0025: a line from rump to chest, half its width round it) reaches into any
// structure's footprint, measured here, not by the code under test (positive: inside).
function intoFootprint(w, a) {
  const r = animalRadius(a, w.catalog), half = r * 0.38, reach = Math.max(0, r / 0.65 / 2 - half);
  let worst = -Infinity;
  for (const s of w.structures) if (s) for (let k = -4; k <= 4; k++) {
    const px = a.x + Math.cos(a.heading) * reach * k / 4, py = a.y + Math.sin(a.heading) * reach * k / 4;
    const dx = Math.max(s.x - px, 0, px - s.x - s.w), dy = Math.max(s.y - py, 0, py - s.y - s.h);
    worst = Math.max(worst, half - Math.hypot(dx, dy));
  }
  return worst;
}
const crossings = (s, track) => track.filter(([x, y, sq]) => !sq && intoTrunk(s.w, x, y) > 0).length;

check('Walkers of every size cross a dense mature conifer stand without passing through a trunk', () => {
  for (const key of ['vole', 'rabbit', 'deer', 'elk', 'bear']) {
    const s = setup(); forest(s, 'fir', 0.95);
    const a = animal(s, key, 18.5, 35.5), track = walk(s, a, 64, 35);
    assert.ok(track, `${key} reaches the far side`);
    const inside = crossings(s, track), squeezed = track.filter(p => p[2]).length;
    assert.equal(inside, 0, `${key} walked through a trunk on ${inside} steps`);
    assert.ok(squeezed / track.length < 0.15, `${key} squeezed through on ${squeezed} of ${track.length} steps`);
  }
});

check('Going round the trunks costs a walk little time over open ground', () => {
  const open = setup(), a = animal(open, 'deer', 18.5, 35.5), t0 = walk(open, a, 64, 35).length;
  const wood = setup(); forest(wood, 'fir', 0.95);
  const b = animal(wood, 'deer', 18.5, 35.5), t1 = walk(wood, b, 64, 35).length;
  assert.ok(t1 < t0 * 1.6, `${t1} steps through the forest vs ${t0} in the open`);
});

check('No one gets stuck: many walkers on random trips through a mixed broadleaf wood all arrive', () => {
  const s = setup(); forest(s, 'maple', (x, y) => 0.3 + 0.7 * hash2(x, y, 5), 10, 10, 70, 60);
  const keys = ['deer', 'elk', 'bear', 'cougar', 'rabbit', 'raccoon'];
  const rng = mulberry32(3);
  for (let n = 0; n < 24; n++) {
    const a = animal(s, keys[n % keys.length], 12.5 + rng() * 56, 12.5 + rng() * 46);
    const tx = 12 + Math.floor(rng() * 56), ty = 12 + Math.floor(rng() * 46);
    assert.ok(walk(s, a, tx, ty), `${a.key} from (${a.x.toFixed(1)}, ${a.y.toFixed(1)}) reaches (${tx}, ${ty})`);
    s.wl.remove(a, 'test');
  }
});

check('Hunters and fleeing prey (stepToward) also keep out of trunks', () => {
  const s = setup(); forest(s, 'cedar', 0.95);
  const a = animal(s, 'cougar', 22.5, 30.5);
  let inside = 0, k = 0;
  for (; k < 4000 && Math.hypot(a.x - 58.5, a.y - 40.5) > 0.3; k++) {
    s.wl.stepToward(a, 58.5, 40.5, 0.05);
    if (!(a.squeeze > 0) && intoTrunk(s.w, a.x, a.y) > 0) inside++;
  }
  assert.ok(k < 4000, 'arrives');
  assert.equal(inside, 0);
});

// Turning measures for the two checks below: a facing that jumps over 20 degrees in one step, and a
// turn one way undone the other way within three steps (a wobble).
const angle = (a, b) => { let d = a - b; return d - Math.round(d / (Math.PI * 2)) * Math.PI * 2; };
function turning() {
  let tiles = 0, snaps = 0, wobbles = 0;
  const last = new Map();
  return {
    step(a, k) {
      const p = last.get(a.id), h = a.heading;
      if (p && h != null && p.h != null) {
        const m = Math.hypot(a.x - p.x, a.y - p.y), t = angle(h, p.h);
        if (m > 1e-4 && m < 0.5) {
          tiles += m;
          if (Math.abs(t) > 0.35) snaps++;
          if (Math.abs(t) > 0.1 && Math.abs(p.t) > 0.1 && Math.sign(t) !== Math.sign(p.t) && k - p.k <= 3) wobbles++;
        }
        const turned = Math.abs(t) > 0.02;
        last.set(a.id, { x: a.x, y: a.y, h, t: turned ? t : p.t, k: turned ? k : p.k });
      } else last.set(a.id, { x: a.x, y: a.y, h, t: 0, k: -9 });
    },
    forget(a) { last.delete(a.id); },
    per100: () => ({ tiles, snaps: snaps / tiles * 100, wobbles: wobbles / tiles * 100 }),
  };
}

check('A hunter heading at a trunk keeps to one side of it, not flicking from side to side', () => {
  // (stepToward faces each step's heading at once, so a dodge that changes sides shows as a jerk)
  const T0 = turning(), rng = mulberry32(5);
  for (const key of ['cougar', 'deer', 'bear', 'elk', 'rabbit']) for (let trip = 0; trip < 6; trip++) {
    const s = setup(), id = plantId(s, 'cedar');
    for (let y = 10; y <= 60; y++) for (let x = 10; x <= 70; x++) if (hash2(x, y, 21 + trip) < 0.45) { const i = s.w.idx(x, y); s.w.tree[i] = id; s.w.treeG[i] = 0.6 + 0.4 * hash2(x, y, 22); }
    const a = animal(s, key, 15.3 + rng() * 10, 15.3 + rng() * 10), tx = 50 + rng() * 15, ty = 40 + rng() * 15;
    a.state = 'hunt';
    for (let k = 0; k < 3000 && Math.hypot(a.x - tx, a.y - ty) > 0.3; k++) { s.wl.stepToward(a, tx, ty, 0.06); T0.step(a, k); }
    assert.ok(Math.hypot(a.x - tx, a.y - ty) <= 0.3, `${key} arrives`);
  }
  const r = T0.per100(); // (2026-10-25: 7.1 facing snaps per 100 tiles before, 0.6 after)
  assert.ok(r.snaps < 2.5, `${r.snaps.toFixed(1)} facing snaps per 100 tiles`);
  assert.ok(r.wobbles < 5, `${r.wobbles.toFixed(1)} wobbles per 100 tiles`);
});

check('In a real forest, walkers near trunks turn smoothly: no snapping round, little wobble', () => {
  // Sumatra as it starts, with its own animals going about their day. Animals rest and feed beside
  // trunks, and each walk used to start by snapping to its first heading, often swung round a trunk.
  Math.random = mulberry32(7); const g = new Game(); g.newGame(7, 'free', 'standard', 'sumatra');
  const w = g.world, wl = g.wildlife, T0 = turning();
  for (let k = 0; k < 600; k++) wl.update(0.05);
  const byTrunk = a => { for (let yy = Math.floor(a.y) - 1; yy <= Math.floor(a.y) + 1; yy++) for (let xx = Math.floor(a.x) - 1; xx <= Math.floor(a.x) + 1; xx++) { const t = w.inb(xx, yy) && treeTrunk(w, xx, yy); if (t && Math.hypot(a.x - t[0], a.y - t[1]) - t[2] < 0.5) return true; } return false; };
  for (let k = 0; k < 4000; k++) {
    wl.update(0.05);
    for (const a of wl.agents) {
      if (!groundWalker(g.catalog.animals[a.sp], a) || a.state === 'idle' || !byTrunk(a)) T0.forget(a);
      else T0.step(a, k);
    }
  }
  const r = T0.per100(); // (2026-10-25: 41 snaps and about 10 wobbles per 100 tiles before, 0.1 and 6 after)
  assert.ok(r.tiles > 300, `walked ${r.tiles.toFixed(0)} tiles near trunks`);
  assert.ok(r.snaps < 4, `${r.snaps.toFixed(1)} facing snaps per 100 tiles`);
  assert.ok(r.wobbles < 8, `${r.wobbles.toFixed(1)} wobbles per 100 tiles`);
});

check('Elephants push through saplings, knocking them back, but go round mature trunks', () => {
  const s = setup('serengeti'); forest(s, 'umbrella', 0.25);
  const before = s.w.treeG.slice();
  const a = animal(s, 'elephant', 18.5, 35.5), t0 = walk(s, a, 64, 35);
  assert.ok(t0, 'reaches the far side of the thicket');
  let hit = 0;
  for (let i = 0; i < s.w.n; i++) if (before[i] && s.w.treeG[i] < before[i]) hit++;
  assert.ok(hit >= 10, `knocked back ${hit} saplings on the way`);
  const brushed = t0.filter(([x, y]) => intoTrunk(s.w, x, y) > -0.12).length; // (body against the stem)
  assert.ok(brushed > 20, `walks straight through the saplings rather than round them (${brushed} steps against a stem)`);
  // ...and a grown stand: round the trunks
  const m = setup('serengeti'); forest(m, 'balanites', 0.95);
  const b = animal(m, 'elephant', 18.5, 35.5), t1 = walk(m, b, 64, 35);
  assert.ok(t1, 'crosses a mature woodland');
  const inside = crossings(m, t1);
  assert.ok(inside <= t1.length * 0.02, `inside a mature trunk on ${inside} of ${t1.length} steps`);
});

check('A deer aiming across one log clears it from chest to rump without needing to squeeze', () => {
  const s = setup(), { w, wl } = s;
  w.feature[w.idx(32, 35)] = F.LOG;
  const [cx, cy, yaw] = logSpot(w, 32, 35, false), ux = Math.cos(yaw), uy = -Math.sin(yaw);
  const a = animal(s, 'deer', cx - 2 * uy, cy + 2 * ux);
  const r = animalRadius(a, w.catalog), half = r * 0.38, reach = r / 0.65 / 2 - half;
  const tx = cx + 2 * uy, ty = cy - 2 * ux;
  for (let k = 0; k < 150; k++) {
    wl.stepToward(a, tx, ty, 0.05);
    assert.ok(!(a.squeeze > 0), 'room on both sides');
    for (const offset of [-reach, 0, reach]) {
      const dx = a.x + Math.cos(a.heading) * offset - cx, dy = a.y + Math.sin(a.heading) * offset - cy;
      const t = Math.max(-LOG_HALF, Math.min(LOG_HALF, dx * ux + dy * uy));
      assert.ok(Math.hypot(dx - ux * t, dy - uy * t) >= LOG_R + half - 1e-5, 'body clears the wood');
    }
    if (Math.hypot(a.x - tx, a.y - ty) < 0.05) return;
  }
  assert.fail('deer did not reach the other side');
});

check('Small and large walkers get through a dense log field without walking through the logs', () => {
  const into = (w, x, y) => {
    for (let yy = Math.floor(y) - 1; yy <= Math.floor(y) + 1; yy++) for (let xx = Math.floor(x) - 1; xx <= Math.floor(x) + 1; xx++) {
      if (!w.inb(xx, yy) || w.feature[w.idx(xx, yy)] !== F.LOG) continue;
      const [cx, cy, rot] = logSpot(w, xx, yy, false), hx = Math.cos(rot) * LOG_HALF, hy = -Math.sin(rot) * LOG_HALF; // (where it's drawn: 0035)
      const t = Math.max(-1, Math.min(1, ((x - cx) * hx + (y - cy) * hy) / (hx * hx + hy * hy)));
      if (Math.hypot(x - cx - hx * t, y - cy - hy * t) < LOG_R) return true;
    }
    return false;
  };
  const logs = s => { for (let y = 26; y <= 44; y++) for (let x = 24; x <= 58; x++) if ((x + y) % 2 === 0) s.w.feature[s.w.idx(x, y)] = F.LOG; };
  const s = setup(); logs(s);
  const v = animal(s, 'vole', 20.5, 35.5), tv = walk(s, v, 62, 35);
  assert.ok(tv, 'the vole gets through the log field');
  const over = tv.filter(([x, y, sq]) => !sq && into(s.w, x, y)).length;
  assert.ok(over <= tv.length * 0.01, `vole on top of a log on ${over} of ${tv.length} steps`);
  const d = setup(); logs(d);
  const b = animal(d, 'deer', 20.5, 35.5), td = walk(d, b, 62, 35);
  assert.ok(td, 'the deer gets through the log field');
  const crossings = td.filter(([x, y, sq]) => !sq && into(d.w, x, y)).length;
  assert.ok(crossings <= td.length * 0.01, `deer on top of a log on ${crossings} of ${td.length} steps`);
});

// (a coati rooting at a tree's foot stood facing the trunk's centre with its body line through it:
// settle found no way out from the centre and left it there for good, Chinandega 2026-11-21)
check('One standing square on to a trunk, its body through the centre, is settled out of it, to either side', () => {
  for (const parity of [0, 1]) {
    const s = setup(); forest(s, 'fir', 1, 40, 30, 40, 30);
    const t = treeTrunk(s.w, 40, 30);
    let a = animal(s, 'deer', t[0] - 0.02, t[1]);
    if ((a.id & 1) !== parity) a = animal(s, 'deer', t[0] - 0.02, t[1]);
    a.heading = 0; s.wl.agents = [a]; a.state = 'forage'; a.wait = 99;
    assert.ok(intoTrunk(s.w, a.x, a.y) > 0, 'set up inside the trunk');
    for (let k = 0; k < 20; k++) s.wl.update(0.02);
    assert.ok(Math.hypot(a.x - t[0], a.y - t[1]) > t[2], `out of the trunk (id parity ${parity}): ${Math.hypot(a.x - t[0], a.y - t[1]).toFixed(3)} from its centre`);
  }
});

// (Cole saw an elk half inside the abandoned tractor, 2026-12-11: its centre kept off the tile, its
// body and antlers didn't)
check('Walkers keep their whole body out of buildings, the tractor and a blind, and still arrive', () => {
  for (const key of ['elk', 'deer', 'bear', 'rabbit']) {
    const s = setup();
    s.w.addStructure('barn', 30, 30); s.w.addStructure('tractor', 40, 33); s.w.addStructure('shed', 45, 31); s.w.addStructure('shed', 47, 33);
    s.w.feature[s.w.idx(52, 32)] = F.BLIND;
    const a = animal(s, key, 26.5, 33.5), def = s.g.catalog.animal[key];
    let inside = 0, steps = 0, near = 0;
    const dest = s.w.idx(58, 32);
    assert.ok(s.wl.pathTo(a, j => j === dest, 30000), 'a route exists');
    for (let k = 0; k < 6000 && a.state === 'walk'; k++) { s.wl.update(0.05); steps++; const d = intoFootprint(s.w, a); if (d > 0.005) inside++; if (d > -0.3) near++; }
    assert.ok(near > 10, `${key} walked close past the buildings (${near} steps)`);
    assert.equal(a.state === 'walk', false, `${key} arrives past the buildings`);
    assert.equal(inside, 0, `${key} had its body inside a structure on ${inside} of ${steps} steps`);
  }
});

check('Elk and deer living round the farm buildings never have their body inside one', () => {
  Math.random = mulberry32(2); const g = new Game(); g.newGame(2, 'free', 'standard', 'pnw');
  const w = g.world, wl = g.wildlife, rng = mulberry32(11);
  for (const s of w.structures) if (s) for (let n = 0; n < 4; n++) for (const key of ['elk', 'deer']) {
    const x = s.x - 1 + rng() * (s.w + 2), y = s.y - 1 + rng() * (s.h + 2);
    if (!w.inb(Math.floor(x), Math.floor(y)) || w.struct[w.idx(Math.floor(x), Math.floor(y))] >= 0) continue;
    const a = wl.spawn(g.catalog.animal[key], Math.floor(x), Math.floor(y), { silent: true, age: 8 * DAYS_PER_YEAR }); a.x = x; a.y = y;
  }
  const mine = wl.agents.filter(a => a.key === 'elk' || a.key === 'deer');
  let inside = 0, frames = 0, worst = 0;
  for (let f = 0; f < 3000; f++) {
    g.update(1 / 30);
    for (const a of mine) { if (a.state === 'dead' || !wl.agents.includes(a)) continue; frames++; const d = intoFootprint(w, a); if (d > 0.005) { inside++; worst = Math.max(worst, d); } }
  }
  // (without the structure boxes: 2.4% of frames, up to 0.135 deep)
  assert.ok(frames > 50000 && inside <= frames * 0.0005 && worst < 0.02, `a body inside a building on ${inside} of ${frames} frames, ${worst.toFixed(3)} deep at worst`);
});

check('A building put up where an elk stands moves it out', () => {
  const s = setup(), a = animal(s, 'elk', 31.2, 30.6), def = s.g.catalog.animal.elk;
  a.state = 'forage'; a.wait = 99; a.heading = 0;
  for (let k = 0; k < 5; k++) s.wl.update(0.02);
  s.w.addStructure('shed', 31, 30); a.settleKey = null; // (as the build tool's unsettle does)
  assert.ok(intoFootprint(s.w, a) > 0, 'set up inside the shed');
  for (let k = 0; k < 20; k++) s.wl.update(0.02);
  assert.ok(intoFootprint(s.w, a) <= 0.005 && !inStructure(s.w, a, def, a.x, a.y, a.heading), `settled out of the shed: at (${a.x.toFixed(2)}, ${a.y.toFixed(2)})`);
});

check('Fliers, climbers and primates ignore wood on the ground, but a climber crossing the ground goes round it', () => {
  const pnw = setup(), sum = setup('sumatra');
  assert.equal(groundWalker(pnw.g.catalog.animal.robin, { move: 'fly' }), false);
  assert.equal(groundWalker(sum.g.catalog.animal.macaque, { move: 'ground' }), false, 'macaques walk on the ground but are left alone');
  assert.equal(groundWalker(sum.g.catalog.animal.orangutan, { move: 'tree' }), false);
  assert.equal(groundWalker(sum.g.catalog.animal.orangutan, { move: 'ground', gapTo: 5 }), true, 'an orangutan walking a gap (0041) keeps out of the wood');
  assert.equal(groundWalker(pnw.g.catalog.animal.deer, { move: 'ground' }), true);
});

console.log(`${passed} checks passed`);
