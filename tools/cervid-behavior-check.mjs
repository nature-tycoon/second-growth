// Seeded simulation checks for families, rut encounters and repeated short walks.
// Run: node tools/cervid-behavior-check.mjs
import { forceSimRandom, forcedSimRandom } from '../js/sim/sim-random.js';
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { T, F, H, DAYS_PER_YEAR } from '../js/config.js';
import { ANIMAL, isMaleVariant, drawDef } from '../js/data/animals.js';
import { cervidLeader, keepCervidGroup, cervidNeedsRejoin } from '../js/sim/cervid-groups.js';
import { greet, socialHold, bolt, haremDay, harem } from '../js/sim/animal-life.js';
import { mulberry32 } from '../js/rng.js';
import { passable } from '../js/sim/animal-terrain.js';
let checks = 0;
function check(name, fn) { fn(); checks++; console.log(`PASS ${name}`); }
function setup(seed = 44, map = 'pnw', month = 1) {
  Math.random = mulberry32(seed);
  const g = new Game(); g.newGame(1987, 'free', 'standard', map); g.day = month * 10;
  g.wildRng.setState(seed); // (the seed picks the wildlife's own stream too, decision 0035)
  const wl = g.wildlife, w = g.world;
  wl.agents = []; wl.flyovers = []; wl.passageWait = 1e6; wl.recount();
  wl.nextId = 18; // (ids seed each animal's own spot: fixed, so the map's starting animals don't move the scene)
  w.terrain.fill(T.SOIL); w.struct.fill(-1); w.tree.fill(0); w.shrub.fill(0); w.feature.fill(0); w.fire.fill(0); w.distWater.fill(99);
  wl.suit.forEach(s => s.fill(1)); return g;
}
function spawn(g, key, male, x, y) {
  const def = ANIMAL[key], wl = g.wildlife;
  for (let k = 0; k < 100; k++) {
    const a = wl.spawn(def, Math.floor(x), Math.floor(y), { silent: true, age: 3 * DAYS_PER_YEAR });
    Object.assign(a, { x, y, wait: 0, thirst: 0 });
    if (isMaleVariant(def, a) === male) return a;
    wl.remove(a);
  }
  throw new Error('No requested appearance');
}
function run(g, days, observe = () => {}) {
  for (let i = 0; i < days * 20; i++) { g.wildlife.update(0.05); observe(i / 20); }
}
function separatedElkMeadow(seed = 91) {
  const g = setup(seed), w = g.world, wl = g.wildlife, def = ANIMAL.elk;
  w.terrain.fill(T.PASTURE); w.ground.fill(0);
  const suit = wl.suit[def.index]; suit.fill(0);
  suit[w.idx(40, 5)] = 1;
  for (let y = 35; y < 42; y++) for (let x = 38; x < 46; x++) suit[w.idx(x, y)] = 1;
  return g;
}
check('Elk can reach an interior meadow across pasture and take their cow/calf family along', () => {
  const g = separatedElkMeadow(), wl = g.wildlife, def = ANIMAL.elk;
  const mother = spawn(g, 'elk', false, 40.5, 5.5), cow = spawn(g, 'elk', false, 41.5, 5.5);
  const calf = wl.spawn(def, 40, 6, { silent: true, age: 10 }); calf.mom = mother.id; calf.thirst = 0;
  assert.equal(wl.herdLeader(cow), mother);
  assert.ok(wl.roam(mother, def), 'a zero-suitability pasture gap is traversable');
  assert.ok(wl.suit[def.index][mother.trip] > 0.3, 'the destination is suitable habitat');
  assert.ok(mother.path.some(j => wl.suit[def.index][j] === 0), 'the path crosses farmland');
  assert.ok(mother.path.every(j => wSafe(g, j)), 'the entire route is physically passable');
  run(g, 70, () => assert.ok(Math.hypot(calf.x - mother.x, calf.y - mother.y) < 3.5, 'calf keeps up on the overland trip'));
  assert.ok(mother.y > 30 && cow.y > 30 && calf.y > 30, 'the whole family reaches the interior');
  assert.equal(wl.agents.length, 3, 'exploration does not create animals');
});
function wSafe(g, j) {
  const w = g.world;
  return passable(w, j, { key: 'elk', move: 'ground' }) && !w.fire[j];
}
check('Elk overland trips still respect fences, buildings, deep water and fire', () => {
  for (const barrier of ['fence', 'building', 'pond', 'river', 'fire']) {
    const g = separatedElkMeadow(), w = g.world, wl = g.wildlife, def = ANIMAL.elk;
    const a = spawn(g, 'elk', false, 40.5, 5.5);
    for (let x = 0; x < w.w; x++) {
      const j = w.idx(x, 20);
      if (barrier === 'fence') w.feature[j] = F.FENCE;
      if (barrier === 'building') w.struct[j] = 0;
      if (barrier === 'pond') w.terrain[j] = T.POND;
      if (barrier === 'river') w.terrain[j] = T.RIVER;
      if (barrier === 'fire') w.fire[j] = 1;
    }
    assert.equal(wl.roam(a, def), false, barrier + ' blocks the trip');
    const gap = w.idx(40, 20); w.feature[gap] = 0; w.struct[gap] = -1; w.terrain[gap] = T.PASTURE; w.fire[gap] = 0;
    assert.ok(wl.roam(a, def), barrier + ' can be crossed through a real opening');
    assert.ok(a.path.includes(gap));
    assert.ok(a.path.every(j => wSafe(g, j)));
  }
});
check('Pasture is a travel corridor, never a substitute habitat', () => {
  const g = separatedElkMeadow(), wl = g.wildlife, def = ANIMAL.elk;
  const a = spawn(g, 'elk', false, 40.5, 5.5);
  const meadowSuit = wl.suit[def.index].slice();
  wl.suit[def.index].fill(0); wl.suit[def.index][g.world.idx(40, 5)] = 1;
  assert.equal(wl.roam(a, def), false, 'no destination without another suitable patch');
  const deer = spawn(g, 'deer', false, 40.5, 5.5);
  wl.suit[ANIMAL.deer.index].set(meadowSuit);
  assert.ok(wl.roam(deer, ANIMAL.deer), 'deer can also travel to suitable habitat across dry ground');
});
check('Deer families and elk cow/calf herds stay together during ordinary simulation', () => {
  for (const key of ['deer', 'elk']) {
    const g = setup(), wl = g.wildlife;
    const mothers = [spawn(g, key, false, 40.5, 30.5), spawn(g, key, false, 46.5, 33.5), spawn(g, key, false, 44.5, 27.5)];
    const calf = wl.spawn(ANIMAL[key], 43, 32, { silent: true, age: 0 }); calf.mom = mothers[0].id;
    let samples = 0, spread = 0, family = 0;
    run(g, 40, t => {
      if (t < 15) return;
      for (const c of mothers.slice(1)) { spread += Math.hypot(c.x - mothers[0].x, c.y - mothers[0].y); samples++; if (c.herdOf === mothers[0].id) family++; }
      assert.ok(Math.hypot(calf.x - mothers[0].x, calf.y - mothers[0].y) < 10, 'calf keeps up with mother');
    });
    assert.ok(family / samples > 0.95, `${key} stable membership`);
    assert.ok(spread / samples < 4, `${key} average spread ${spread / samples}`);
  }
});
check('Resting calves wake and keep up when their mother moves to a distant feeding patch', () => {
  for (const key of ['deer', 'elk']) {
    const g = setup(), wl = g.wildlife;
    const mother = spawn(g, key, false, 40.5, 30.5), calf = wl.spawn(ANIMAL[key], 41, 30, { silent: true, age: 10 });
    calf.mom = mother.id; calf.wait = 0; wl.update(0.05);
    assert.ok(wl.pathTo(mother, (j, x, y) => x === 58 && y === 30, 6000)); mother.trip = null;
    run(g, 12, () => assert.ok(Math.hypot(calf.x - mother.x, calf.y - mother.y) < 3.5, `${key} moving family gap`));
    assert.ok(mother.x > 56 && calf.x > 54, `${key}: family travels together (${mother.x}, ${calf.x})`);
  }
});
check('Families stay small, bachelors separate from does, and rutting males leave bachelor groups', () => {
  const g = setup(), wl = g.wildlife;
  const does = Array.from({ length: 8 }, (_, i) => spawn(g, 'deer', false, 40 + i, 30.5));
  const bucks = [spawn(g, 'deer', true, 42, 32), spawn(g, 'deer', true, 46, 32)];
  [...does, ...bucks].forEach(a => cervidLeader(wl, a));
  assert.equal(cervidLeader(wl, bucks[1]), bucks[0]);
  for (const d of does) assert.ok(!bucks.includes(cervidLeader(wl, d)));
  const groups = new Map(); for (const d of does) groups.set(d.herdOf, (groups.get(d.herdOf) || 0) + 1);
  assert.ok([...groups.values()].every(n => n <= ANIMAL.deer.familySize));
  g.day = 70; bucks.forEach(a => assert.equal(cervidLeader(wl, a), a));
  assert.ok(bucks.every(a => a.herdOf == null));
});
check('Initially isolated deer can join a family when they encounter one later', () => {
  const g = setup(), wl = g.wildlife;
  const a = spawn(g, 'deer', false, 30.5, 30.5), b = spawn(g, 'deer', false, 65.5, 30.5);
  assert.equal(cervidLeader(wl, a), a); assert.equal(cervidLeader(wl, b), b);
  b.x = 40.5; assert.equal(cervidLeader(wl, b), a);
});
check('Elk bachelor groups stay small and graze with more space than cow/calf herds', () => {
  for (const month of [0, 3, 10]) {
    const g = setup(71, 'pnw', month), wl = g.wildlife;
    const bulls = Array.from({ length: 8 }, (_, i) => spawn(g, 'elk', true, 40.5 + i * .5, 30.5));
    bulls.forEach(a => cervidLeader(wl, a));
    const sizes = new Map();
    for (const a of bulls) sizes.set(a.herdOf, (sizes.get(a.herdOf) || 0) + 1);
    assert.ok([...sizes.values()].every(n => n <= ANIMAL.elk.bachelorSize), `${month}: group sizes ${[...sizes.values()]}`);
    const leader = bulls[0], followers = bulls.filter(a => a !== leader && a.herdOf === leader.id);
    assert.ok(followers.length > 0, 'nearby young bulls can form bachelor groups');
    leader.wait = 1e4;
    let spread = 0, samples = 0;
    run(g, 25, t => {
      for (const a of bulls) a.thirst = 0;
      if (t > 10) for (const a of followers) { spread += Math.hypot(a.x - leader.x, a.y - leader.y); samples++; }
    });
    assert.ok(samples && spread / samples > 3, `${month}: loose feeding spread ${(spread / samples).toFixed(2)}`);
    for (const a of followers) if (a.herdOf === leader.id) assert.ok(a.bachelorSlot, 'separate bachelor feeding slot');
  }
});
check('Bull elk join nearby companions rather than dragging distant bulls into one group', () => {
  const g = setup(), wl = g.wildlife;
  const a = spawn(g, 'elk', true, 30.5, 30.5), b = spawn(g, 'elk', true, 49.5, 30.5);
  assert.equal(cervidLeader(wl, a), a); assert.equal(cervidLeader(wl, b), b);
  b.x = 36.5; assert.equal(cervidLeader(wl, b), a);
});
check('Older bull elk feed independently in spring/summer and can rejoin in winter', () => {
  const g = setup(), wl = g.wildlife;
  const young = spawn(g, 'elk', true, 40.5, 30.5), old = spawn(g, 'elk', true, 42.5, 30.5);
  old.age = 7 * DAYS_PER_YEAR; old.herdOf = young.id; old.slot = [1, 0]; old.bachelorSlot = [5, 0];
  assert.equal(cervidLeader(wl, old), old); assert.equal(old.herdOf, null); assert.equal(old.bachelorSlot, null);
  assert.equal(keepCervidGroup(wl, old, ANIMAL.elk), false);
  g.day = 100; assert.equal(cervidLeader(wl, old), young);
  keepCervidGroup(wl, old, ANIMAL.elk);
  assert.equal(cervidNeedsRejoin(wl, old, ANIMAL.elk), true, 'wide feeding slot wakes a resting bull');
});
check('Oversized bachelor groups in an existing save split into smaller groups on load', () => {
  const g = setup(5, 'pnw', 10), wl = g.wildlife;
  const bulls = Array.from({ length: 7 }, (_, i) => spawn(g, 'elk', true, 40.5 + i * .3, 30.5));
  for (const a of bulls) { a.herdOf = bulls[0].id; a.slot = [1, 0]; }
  wl.load(wl.serialize()); wl.agents.forEach(a => cervidLeader(wl, a));
  const groups = new Map();
  for (const a of wl.agents) groups.set(a.herdOf, (groups.get(a.herdOf) || 0) + 1);
  assert.ok([...groups.values()].every(n => n <= ANIMAL.elk.bachelorSize));
  assert.ok(groups.size >= 3, `split into ${groups.size} groups`);
});
check('Bulls entering the rut abandon bachelor-following walks as well as roaming trips', () => {
  const g = setup(), wl = g.wildlife;
  const a = spawn(g, 'elk', true, 40.5, 30.5), b = spawn(g, 'elk', true, 44.5, 30.5);
  b.herdOf = a.id; b.bachelorSlot = [5, 0]; b.familySettled = 'bachelorSlot'; b.familyRetryUntil = b.age + 20;
  assert.ok(wl.pathTo(b, (j, x, y) => x === 46 && y === 30, 1000)); b.follow = true; b.trip = null;
  g.day = 60; haremDay(wl);
  assert.equal(b.state, 'idle'); assert.equal(b.path, null); assert.equal(b.herdOf, null); assert.equal(b.follow, false);
  assert.equal(b.bachelorSlot, null); assert.equal(b.familyRetryUntil, null);
});
check('Rut satellites arriving from one direction choose different sides of the harem', () => {
  const g = setup(5, 'pnw', 7), wl = g.wildlife;
  const bull = spawn(g, 'elk', true, 40.5, 30.5), cow = spawn(g, 'elk', false, 40.5, 32.5);
  cow.haremOf = bull.id; bull.haremCenter = [40.5, 31.5]; bull.socialCooldown = bull.age + 100;
  const rivals = Array.from({ length: 5 }, (_, i) => spawn(g, 'elk', true, 40 + i * .2, 39.5));
  for (const a of [bull, ...rivals]) a.rutCooldown = a.age + 100; // watch positioning between challenges
  const random = forcedSimRandom(); forceSimRandom(() => .5);
  try { for (const a of rivals) harem(wl, a, ANIMAL.elk); } finally { forceSimRandom(random); }
  const slots = rivals.map(a => a.satelliteSlot); assert.ok(slots.every(Boolean));
  let min = Infinity;
  for (let i = 0; i < slots.length; i++) for (let j = i + 1; j < slots.length; j++) min = Math.min(min, Math.hypot(slots[i][0] - slots[j][0], slots[i][1] - slots[j][1]));
  assert.ok(min > 3, `rival positions separated by at least ${min.toFixed(1)} tiles`);
});
check('Rut rivals meet naturally, including a moving partner, and fight a full bout', () => {
  for (const key of ['deer', 'elk']) for (const seed of [3, 17, 42]) {
    const g = setup(seed, 'pnw', 7), wl = g.wildlife;
    const a = spawn(g, key, true, 40.5, 30.5), b = spawn(g, key, true, 50.5, 30.5);
    assert.ok(wl.pathTo(b, (j, x, y) => x === 53 && y === 30, 1000)); assert.equal(b.state, 'walk');
    let began = false, settledAt = null, endedAt = null;
    run(g, 40, t => {
      if (a.state === 'spar') {
        began = true; assert.equal(b.state, 'spar');
        if (!a.sparPath?.length && !b.sparPath?.length && Math.hypot(a.x - a.sparAt[0], a.y - a.sparAt[1]) < 0.02 && Math.hypot(b.x - b.sparAt[0], b.y - b.sparAt[1]) < 0.02 && settledAt == null) settledAt = t;
      } else if (began && endedAt == null) { endedAt = t; assert.ok(a.state === 'flee' || b.state === 'flee', 'loser yields'); }
    });
    assert.ok(began, `${key}/${seed} observed a real encounter`);
    assert.ok(settledAt != null && endedAt - settledAt >= 2.9, `${key}/${seed} full bout: ${endedAt - settledAt}`);
    assert.ok(a.rutCooldown > 0 && b.rutCooldown > 0);
  }
});
check('An elk satellite can challenge a harem bull and cows retain a grazing centre', () => {
  const g = setup(3, 'pnw', 7), wl = g.wildlife;
  const bull = spawn(g, 'elk', true, 40.5, 30.5), satellite = spawn(g, 'elk', true, 54.5, 30.5);
  const cows = Array.from({ length: 4 }, (_, i) => spawn(g, 'elk', false, 39.5 + i, 34.5));
  for (const c of cows) c.haremOf = bull.id;
  let fought = false, spread = 0, samples = 0, ownerChanged = false;
  run(g, 60, t => {
    if (satellite.state === 'spar') fought = true;
    if (t > 15) for (const c of cows) {
      const owner = wl.agents.find(b => b.id === c.haremOf);
      if (!owner?.haremCenter) continue;
      spread += Math.hypot(c.x - owner.haremCenter[0], c.y - owner.haremCenter[1]); samples++;
      if (owner === satellite) ownerChanged = true;
    }
  });
  assert.ok(fought, 'satellite fought instead of only bugling');
  assert.ok(ownerChanged, 'winning satellite took the cows');
  assert.ok(samples && spread / samples < 4, `cow spread ${spread / samples}`);
});
check('Rutting bachelors leave their group, find a distant harem and challenge its bull', () => {
  let bullFights = 0;
  for (const seed of [1, 2, 3]) {
    const g = setup(seed, 'pnw', 7), wl = g.wildlife;
    const bull = spawn(g, 'elk', true, 30.5, 30.5);
    for (let i = 0; i < 5; i++) spawn(g, 'elk', false, 29.5 + i, 32.5);
    const bachelors = Array.from({ length: 5 }, (_, i) => spawn(g, 'elk', true, 60.5 + i * 1.5, 30.5 + (i % 2)));
    let closest = Infinity, fighting = false;
    run(g, 30, () => {
      for (const a of wl.agents) a.thirst = 0; // (no water on this test ground)
      const home = bull.haremCenter || [bull.x, bull.y];
      for (const b of bachelors) closest = Math.min(closest, Math.hypot(b.x - home[0], b.y - home[1]));
      if (bull.state === 'spar' && !fighting) bullFights++;
      fighting = bull.state === 'spar';
    });
    assert.ok(closest < 9, `seed ${seed}: bachelors reached the harem (${closest.toFixed(1)})`);
  }
  assert.ok(bullFights >= 2, `harem bull challenged ${bullFights} times`);
});
check('Stags spar lightly the month either side of the rut once their antlers are clean, and nobody runs off beaten', () => {
  // (5: 1 August, still in velvet (data/antler-year.js); 5.9: late August, clean)
  for (const key of ['deer', 'elk']) for (const [month, expect] of [[4, false], [5, false], [5.9, true], [9, true], [10, false]]) {
    let light = 0, heavy = 0, fled = 0;
    for (const seed of [1, 2, 3]) {
      const g = setup(seed, 'pnw', month), wl = g.wildlife;
      const males = Array.from({ length: 4 }, (_, i) => spawn(g, key, true, 40.5 + i * 2, 30.5));
      for (const m of males) m.age = 8 * DAYS_PER_YEAR; // (prime stags: a young one cleans his antlers a few days later)
      run(g, 10, () => {
        for (const a of wl.agents) a.thirst = 0;
        for (const m of males) {
          if (m.state === 'spar' && m.sparLight) light++;
          if (m.state === 'spar' && !m.sparLight) heavy++;
          if (m.state === 'flee') fled++;
        }
      });
    }
    assert.equal(heavy, 0, `${key}/${month}: only light matches outside the rut`);
    assert.equal(fled, 0, `${key}/${month}: no beaten stag bolts`);
    assert.equal(light > 0, expect, `${key}/${month}: sparring ${light}`);
  }
});
check('Stags that have been drinking can still be challenged afterwards', () => {
  const g = setup(3, 'pnw', 7), wl = g.wildlife;
  const a = spawn(g, 'deer', true, 40.5, 30.5), b = spawn(g, 'deer', true, 46.5, 30.5);
  for (const s of [a, b]) Object.assign(s, { drinkT: 0.03, drinkAt: [s.x, s.y + 1], wait: 0.03 });
  wl.update(0.05);
  assert.equal(a.drinkT, 0, 'the drink timer ends at exactly zero');
  b.drinkT = -0.02; wl.update(0.05); assert.equal(b.drinkT, 0, 'older saves repaired');
  let fought = false;
  run(g, 20, () => { if (a.state === 'spar') fought = true; });
  assert.ok(fought, 'the two stags fought after drinking');
});
check('Near-enough followers graze without alternating adjacent tile targets', () => {
  const g = setup(), wl = g.wildlife;
  const lead = spawn(g, 'deer', false, 40.1, 30.1), a = spawn(g, 'deer', false, 42, 31.5);
  a.herdOf = lead.id; a.slot = [0.7, 0.5]; a.familySettled = 'slot';
  for (let i = 0; i < 50; i++) { lead.x = 40.1 + (i % 2) * 0.15; assert.ok(keepCervidGroup(wl, a, ANIMAL.deer)); assert.equal(a.state, 'idle'); assert.ok(a.wait >= 2); }
});
check('Solo deer pause to forage even when only a few nearby tiles are suitable', () => {
  const g = setup(), wl = g.wildlife;
  const a = spawn(g, 'deer', false, 40.5, 30.5), map = wl.suit[a.sp]; map.fill(0);
  for (const x of [40, 43]) map[g.world.idx(x, 30)] = 1;
  let resting = 0, walks = 0, before = 'idle';
  run(g, 60, () => { if (a.state === 'idle') resting++; if (a.state === 'walk' && before !== 'walk') walks++; before = a.state; });
  assert.ok(resting / 1200 > 0.65, `rest fraction ${resting / 1200}`);
  assert.ok(walks < 10, `short walks ${walks}`);
});
check('Blocked families release unreachable leaders without crossing a fence', () => {
  const g = setup(), wl = g.wildlife, w = g.world;
  const lead = spawn(g, 'deer', false, 40.5, 30.5), a = spawn(g, 'deer', false, 47.5, 30.5);
  for (let y = 0; y < w.h; y++) w.feature[w.idx(44, y)] = F.FENCE;
  for (let i = 0; i < 800 && a.familyBlockedBy == null; i++) wl.update(0.05);
  assert.equal(a.herdOf, null); assert.equal(a.familyBlockedBy, lead.id); assert.equal(a.follow, false);
  run(g, 20); assert.ok(a.x > 44 && lead.x < 44);
});
check('Calves separated by a fence wait between failed searches and rejoin after the fence opens', () => {
  const g = setup(5), wl = g.wildlife, w = g.world;
  const mother = spawn(g, 'deer', false, 43.5, 30.5), calf = wl.spawn(ANIMAL.deer, 45, 30, { silent: true, age: 10 });
  Object.assign(mother, { wait: 1e4, thirst: 0 });
  Object.assign(calf, { x: 45.5, y: 30.5, mom: mother.id, momSlot: [-.5, 0], wait: 0, thirst: 0 });
  for (let y = 0; y < w.h; y++) w.feature[w.idx(44, y)] = F.FENCE;
  let searches = 0; const pathTo = wl.pathTo;
  wl.pathTo = function(a, ...args) { if (a === calf) searches++; return pathTo.call(this, a, ...args); };
  run(g, 20);
  assert.ok(searches < 20, `bounded retries (${searches} searches in 400 steps)`);
  assert.equal(calf.mom, mother.id); assert.ok(calf.x > 44 && mother.x < 44);
  for (let y = 0; y < w.h; y++) w.feature[w.idx(44, y)] = 0;
  run(g, 8);
  assert.ok(Math.hypot(calf.x - mother.x, calf.y - mother.y) < 1.8, 'calf rejoins once a route is available');
});
check('Young male identities have no antlers; mothers, saved groups and leader death are handled', () => {
  const g = setup(), wl = g.wildlife;
  const mother = spawn(g, 'deer', false, 40.5, 30.5), aunt = spawn(g, 'deer', false, 44.5, 30.5), buck = spawn(g, 'deer', true, 46.5, 30.5);
  const child = spawn(g, 'deer', true, 41.5, 31.5); child.age = 0; child.mom = mother.id;
  assert.equal(isMaleVariant(ANIMAL.deer, child), false); assert.equal(drawDef(ANIMAL.deer, child).sprite.antlers, undefined);
  assert.equal(cervidLeader(wl, child), mother); cervidLeader(wl, aunt);
  wl.load(wl.serialize()); const restored = wl.agents.find(a => a.id === aunt.id);
  assert.equal(cervidLeader(wl, restored).id, mother.id);
  wl.remove(wl.agents.find(a => a.id === mother.id)); assert.equal(cervidLeader(wl, restored), restored);
  child.age = DAYS_PER_YEAR + 1; child.mom = buck.id; assert.equal(wl.keepWithMom(child, ANIMAL.deer), false);
});
check('Seasonal births use adult females as mothers, and all-male groups cannot produce calves', () => {
  for (const key of ['deer', 'elk']) for (const mixed of [false, true]) {
    const g = setup(37, 'pnw', 2), wl = g.wildlife, w = g.world, mothers = new Set();
    w.habitat.fill(H.MEADOW); w.distCover.fill(0); w.browse.fill(1); g.forestTiles = 500;
    for (let i = 0; i < 4; i++) {
      const male = !mixed || i === 0, a = spawn(g, key, male, 40.5 + i, 30.5);
      if (!male) mothers.add(a.id);
    }
    g.rng = mulberry32(576);
    for (let i = 0; i < 12; i++) wl.monthly();
    const calves = wl.agents.filter(a => a.key === key && a.age === 0);
    if (mixed) {
      assert.ok(calves.length > 0, `${key} born in seasonal simulation`);
      for (const c of calves) { assert.ok(mothers.has(c.mom)); assert.equal(isMaleVariant(ANIMAL[key], c), false); }
    } else assert.equal(wl.state[ANIMAL[key].index].births, 0, `${key} all-male group`);
  }
});
check('The rut interrupts old roaming trips and its harems disperse after the season', () => {
  const g = setup(), wl = g.wildlife;
  const bull = spawn(g, 'elk', true, 40.5, 30.5), cow = spawn(g, 'elk', false, 43.5, 30.5);
  assert.ok(wl.pathTo(bull, (j, x, y) => x === 70 && y === 30, 6000)); bull.trip = g.world.idx(70, 30);
  g.day = 70; haremDay(wl); assert.equal(bull.state, 'idle'); assert.equal(bull.trip, null);
  cow.haremOf = bull.id; bull.haremCenter = [43.5, 30.5]; g.day = 90; haremDay(wl);
  assert.equal(cow.haremOf, null); assert.equal(bull.haremCenter, null);
});
check('An unreachable rival cannot provoke repeated approaches across a fence', () => {
  const g = setup(3, 'pnw', 7), wl = g.wildlife, w = g.world;
  const a = spawn(g, 'deer', true, 40.5, 30.5), b = spawn(g, 'deer', true, 48.5, 30.5);
  for (let y = 0; y < w.h; y++) w.feature[w.idx(44, y)] = F.FENCE;
  run(g, 30, () => { assert.notEqual(a.state, 'spar'); assert.notEqual(b.state, 'spar'); assert.ok(a.x < 44 && b.x > 44); });
  assert.equal(a.greet, undefined); assert.equal(b.socialWith, undefined);
});
check('Saving during a social approach releases the old reservation on load', () => {
  const g = setup(3, 'pnw', 7), wl = g.wildlife;
  const a = spawn(g, 'deer', true, 40.5, 30.5), b = spawn(g, 'deer', true, 48.5, 30.5);
  for (let i = 0; i < 100 && !a.greet; i++) greet(wl, a, ANIMAL.deer);
  assert.equal(b.socialWith, a.id); wl.load(wl.serialize());
  for (const c of wl.agents) { assert.equal(c.socialWith, null); assert.equal(c.greet, null); }
  run(g, 30); assert.ok(wl.agents.some(c => c.rutCooldown > 0), 'encounters resume after loading');
});
check('Invitations yield to danger and cannot hold a partner after the visitor disappears', () => {
  const g = setup(3, 'pnw', 7), wl = g.wildlife;
  const a = spawn(g, 'deer', true, 40.5, 30.5), b = spawn(g, 'deer', true, 48.5, 30.5);
  for (let i = 0; i < 100 && !a.greet; i++) greet(wl, a, ANIMAL.deer);
  assert.equal(b.socialWith, a.id); assert.equal(socialHold(wl, b, ANIMAL.deer), true);
  bolt(wl, b, a, 2, 1); assert.equal(b.socialWith, null); assert.equal(b.state, 'flee');
  b.state = 'idle'; b.socialWith = a.id; b.socialUntil = b.age + 10;
  wl.remove(a); wl.ids = null; assert.equal(socialHold(wl, b, ANIMAL.deer), false);
});
console.log(`${checks} cervid behavior checks passed.`);
