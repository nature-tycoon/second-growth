// Isolate the decisions from routing and population turnover. A motionless target
// gives the hunter every opening, including starts inside the usual grab radius.
import assert from 'node:assert/strict';
import { restoredGame } from './map-audit-fixtures.mjs';
import { beginHunt, canHuntPrey, huntStep, huntStyle, pressOn } from '../js/sim/animal-life.js';
import { forceSimRandom, forcedSimRandom } from '../js/sim/sim-random.js';
import { mulberry32 } from '../js/rng.js';
import { trait } from '../js/data/animal-kinds.js';

globalThis.localStorage ||= { getItem() { return null; }, setItem() {}, removeItem() {} };
const g = restoredGame('pnw', 1987, 7), cat = g.catalog.animal;
const dog = cat.coyote, small = cat.bobcat;
assert.ok(huntStyle(small).near < huntStyle(cat.cougar).near);
assert.ok(trait(dog, 'mouser') && trait(cat.vole, 'mousePrey'));
const wl = g.wildlife;
wl.stepToward = (a, x, y, step) => {
  const k = Math.min(1, step / (Math.hypot(x - a.x, y - a.y) || 1));
  a.x += k * (x - a.x); a.y += k * (y - a.y);
};
function trial(def, prey, distance, pace = 1, dodge = false) {
  const a = { sp: def.index, id: 1, move: 'ground', state: 'hunt', x: 20, y: 20, heading: 0, huntTime: 5, age: 100 };
  const b = { sp: prey.index, id: 2, move: prey.move, state: 'idle', x: a.x + distance, y: a.y, wait: 30, alertT: 0 };
  wl.agents = [a]; wl.lifePace = pace;
  beginHunt(wl, a, def, b);
  const r = { heard: false, crept: false, leap: false, rush: false, hit: false, sat: false };
  for (let i = 0; i < 1500 && a.state === 'hunt'; i++) {
    const x = a.x;
    a.age += 0.02; a.huntTime -= 0.02;
    r.hit = huntStep(wl, a, def, b, def.speed * 0.02);
    const h = a.hunt;
    if (!h) break;
    if (h.listen > 0 && !h.v) { assert.equal(a.x, x); r.heard = true; }
    if (h.sit > 0) { assert.equal(a.x, x); r.sat = true; }
    if (h.phase === 'creep' && a.x > x && !(h.listen > 0)) r.crept = true;
    if (h.phase === 'rush') r.rush = true;
    if (h.leap) {
      if (h.mousing) {
        assert.ok(r.heard && r.crept && h.leap.arc >= 0.45);
        assert.equal(pressOn(wl, a, def), false);
      }
      if (dodge && !r.leap) b.y += 2;
      r.leap = true;
    }
    if (r.hit) break;
    if (b.alertT > 0) b.alertT -= 0.02;
  }
  return r;
}
const prior = forcedSimRandom();
try {
  forceSimRandom(mulberry32(1987));
  const spring = trial(dog, cat.vole, 4);
  assert.ok(spring.leap && spring.hit);
  const miss = trial(dog, cat.vole, 4, 1, true);
  assert.ok(miss.leap && !miss.hit);
  const chase = trial(dog, cat.rabbit, 4);
  assert.ok(chase.rush && chase.hit && !chase.heard && !chase.leap);
  const watched = Array.from({ length: 500 }, () => trial(dog, cat.vole, 4, 0.065 / 0.45));
  const leaps = watched.filter(r => r.leap).length;
  assert.ok(watched.every(r => r.heard && r.crept) && leaps > 200 && leaps < 300);
  const bird = { sp: cat.meadowlark.index, move: 'fly', alt: 0 };
  assert.ok(!canHuntPrey(wl, {}, small, bird));
  bird.birdGround = true;
  assert.ok(canHuntPrey(wl, {}, small, bird));
  forceSimRandom(() => 0.9);
  assert.ok(!trial(small, cat.vole, 0.4, 0.065 / 0.45).hit);
  g.world.distWoody[g.world.idx(20, 20)] = 1;
  forceSimRandom(() => 0.2);
  assert.ok(trial(small, cat.rabbit, 5).sat);
  console.log('Small hunts passed, watched springs per 500 listens', leaps);
} finally { forceSimRandom(prior); }
