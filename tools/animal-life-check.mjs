// node tools/animal-life-check.mjs
// Everyday behaviour from js/sim/animal-life.js: rutting stags fight a bout head to head,
// animals get clear of a fire, and reef fish swim nose-first.
import { forceSimRandom, forcedSimRandom } from '../js/sim/sim-random.js';
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { T, F } from '../js/config.js';
import { ANIMAL, ANIMALS, isMaleVariant } from '../js/data/animals.js';
import { beginHunt, watch, greet, fleeUpdate, fleeFire, startFeed, scavenge, arrive } from '../js/sim/animal-life.js';
import { mulberry32 } from '../js/rng.js';
Math.random = mulberry32(1987);
import { passable } from '../js/sim/animals.js';
import { hungryPredator } from '../js/sim/ecological-pressure.js';

const g = new Game();
let checks = 0;
function check(name, fn) { fn(); checks++; console.log(`PASS ${name}`); }
function reset(map = 'pnw', mode = 'standard') {
  g.newGame(1987, 'free', mode, map);
  g.wildlife.agents = []; g.wildlife.recount();
  const w = g.world;
  for (let y = 15; y < 50; y++) for (let x = 20; x < 70; x++) {
    const i = w.idx(x, y); w.terrain[i] = T.SOIL; w.struct[i] = -1; w.feature[i] = 0; w.tree[i] = 0; w.fire[i] = 0;
  }
}
function males(key, n) {
  const out = [];
  for (let k = 0; out.length < n && k < 200; k++) {
    const a = g.wildlife.spawn(ANIMAL[key], 40, 30, { silent: true });
    if (isMaleVariant(ANIMAL[key], a)) out.push(a); else g.wildlife.remove(a);
  }
  return out;
}
// Math.random returns these values in turn (the last one repeats)
const rigged = (fn, ...values) => { const r = forcedSimRandom(); let k = 0; forceSimRandom(() => values.length ? values[Math.min(k++, values.length - 1)] : 0); try { return fn(); } finally { forceSimRandom(r); } };

function stalk(hunter, prey) {
  reset();
  const wl = g.wildlife, def = ANIMAL[hunter], food = ANIMAL[prey];
  const a = wl.spawn(def, 40, 30, { silent: true }), b = wl.spawn(food, 45, 30, { silent: true });
  Object.assign(a, { x: 40.5, y: 30.5, state: 'hunt', target: b.id, huntTime: 5, heading: 0 });
  Object.assign(b, { x: 45.5, y: 30.5, state: 'idle', wait: 10, birdGround: true, flying: false, alt: 0 });
  beginHunt(wl, a, def, b);
  Object.assign(a.hunt, { phase: 'creep', go: false, d0: 5, stalk: 1, look: 0 });
  return { wl, a, b, food, step: () => wl.huntUpdate(a, def, def.speed * 0.05, 0.05) };
}

check('A spotted stalk stays low until the deer is running, then ends without a rush', () => {
  const { wl, a, b, food, step } = stalk('cougar', 'deer');
  rigged(step, 0);
  assert.ok(a.hunt.made && b.alertT > 0 && b.state === 'idle');
  const x = a.x;
  for (let k = 0; k < 60 && b.state !== 'flee'; k++) wl.update(0.05);
  assert.equal(b.state, 'flee'); assert.equal(b.threat, a.id);
  assert.ok(b.fleeSpeed >= 1.8 * food.speed);
  for (let k = 0; k < 8; k++) wl.update(0.05);
  assert.ok(b.x > 45.5 && b.fleeAge >= 0.35);
  assert.equal(a.hunt.phase, 'creep'); assert.equal(a.x, x);
  for (let k = 0; k < 6; k++) wl.update(0.05);
  assert.equal(a.state, 'idle'); assert.ok(a.stalkAfter > a.age);
});

check('Ordinary vigilance spots the active stalk without sending the target on a walk', () => {
  const { wl, a, b, food, step } = stalk('bobcat', 'rabbit');
  b.alertUntil = b.age + 4;
  assert.ok(watch(wl, b, food));
  assert.ok(a.hunt.made && b.alertT > 0 && b.state === 'idle');
  b.alertT = 0;
  step();
  assert.equal(b.state, 'flee'); assert.equal(a.hunt.phase, 'creep');
});

check('A wary look alone does not spoil a viable stalk or cancel a close rush', () => {
  const { wl, a, b, food, step } = stalk('cougar', 'deer');
  a.hunt.go = true;
  assert.ok(watch(wl, b, food));
  assert.ok(b.alertT > 0 && !a.hunt.made);
  a.hunt.made = true;
  b.x = a.x + 3.2;
  step();
  assert.equal(a.hunt.phase, 'rush');
});

check('A spotted bobcat stays down as its target takes wing', () => {
  const { a, b, step } = stalk('bobcat', 'meadowlark');
  rigged(step, 0);
  assert.ok(b.alertT > 0 && !b.flying);
  b.alertT = 0;
  step(); step();
  assert.ok(b.flying && a.hunt.phase === 'creep');
  for (let k = 0; k < 12 && a.state === 'hunt'; k++) step();
  assert.equal(a.state, 'idle');
});

check('An unseen cat can still leave without alarming its target', () => {
  const { a, b, step } = stalk('cougar', 'deer');
  a.hunt.stalk = 20;
  step();
  assert.equal(a.state, 'idle'); assert.equal(b.state, 'idle');
  assert.ok(!b.alertT && b.threat !== a.id);
});

check('Rutting bull elk square up head to head, hold the stance, and the loser gives ground', () => {
  reset(); while (g.month !== 7) g.day++;
  const [a, b] = males('elk', 2), wl = g.wildlife;
  a.x = 39.5; a.y = 30.5; b.x = 40.8; b.y = 30.7; a.wait = b.wait = 99;
  assert.equal(rigged(() => greet(wl, a, ANIMAL.elk)), true);
  assert.equal(a.state, 'spar'); assert.equal(b.state, 'spar'); assert.equal(a.sparWith, b.id);
  const loser = a.sparLoser === a.id ? a : b, winner = loser === a ? b : a;
  let settled = null;
  for (let s = 0; s < 200 && a.state === 'spar'; s++) {
    wl.update(0.05);
    if (a.state === 'spar' && Math.hypot(a.x - a.sparAt[0], a.y - a.sparAt[1]) < 0.02 && settled == null) settled = Math.hypot(a.x - b.x, a.y - b.y);
  }
  // about one body length apart, so heads and antlers meet rather than bodies overlapping
  assert.ok(settled > 0.9 && settled < 1.3, `stance ${settled}`);
  assert.notEqual(a.state, 'spar');
  assert.equal(loser.state, 'flee'); assert.notEqual(winner.state, 'flee');
});
check('Out of the rut, stags fight far less; does never fight', () => {
  reset(); while (g.month !== 2) g.day++;
  const wl = g.wildlife, [a, b] = males('deer', 2);
  a.x = 39.5; a.y = 30.5; b.x = 40.7; b.y = 30.6; a.wait = b.wait = 99;
  rigged(() => greet(wl, a, ANIMAL.deer), 0, 0.5); // (it goes over to the other buck; out of season the odds of a fight are 25%)
  assert.notEqual(a.state, 'spar'); assert.ok(a.greetT > 0);
  reset(); while (g.month !== 7) g.day++;
  const does = [];
  for (let k = 0; does.length < 2 && k < 200; k++) { const d = wl.spawn(ANIMAL.deer, 40, 30, { silent: true }); if (!isMaleVariant(ANIMAL.deer, d)) does.push(d); else wl.remove(d); }
  does[0].x = 39.5; does[1].x = 40.6; does[0].y = does[1].y = 30.5; does[0].wait = does[1].wait = 99;
  rigged(() => greet(wl, does[0], ANIMAL.deer));
  assert.notEqual(does[0].state, 'spar');
});
check('In the rut bull elk gather harems, keep their cows close, and a winning rival takes them', () => {
  // One minute of a harem is noisy (2.7-5.3 tiles across seeds), so average a few seeded runs.
  const harem = seed => {
    Math.random = mulberry32(seed);
    reset(); g.wildRng.setState(seed); while (g.month !== 7) g.day++; // (each run its own sim stream)
    const wl = g.wildlife, [b1, b2] = males('elk', 2), cows = [];
    for (let k = 0; cows.length < 6 && k < 200; k++) { const c = wl.spawn(ANIMAL.elk, 40, 30, { silent: true }); if (!isMaleVariant(ANIMAL.elk, c)) cows.push(c); else wl.remove(c); }
    b1.x = 40.5; b1.y = 30.5; b2.x = 52.5; b2.y = 30.5;
    cows.forEach((c, k) => { c.x = 37.5 + k; c.y = 33.5; });
    let fights = 0, spread = 0, n = 0;
    for (let s = 0; s < 1200 && g.month === 7; s++) {
      wl.update(0.05);
      if (s % 20 === 0) { const keep = g.day; wl.daily(); g.day = keep; }
      if (b1.state === 'spar' && b1.sparT > 0.4 && b1.sparT < 0.45) fights++;
      const owned = cows.filter(c => c.haremOf != null && wl.agents.includes(c));
      for (const c of owned) { const bull = wl.agents.find(o => o.id === c.haremOf); if (bull) { spread += Math.hypot(c.x - bull.x, c.y - bull.y); n++; } }
    }
    assert.ok(cows.some(c => c.haremOf === b1.id || c.haremOf === b2.id), 'cows joined a harem');
    assert.ok(n, 'cows stayed in a harem');
    return { wl, b1, b2, cows, spread: spread / n };
  };
  const runs = [1987, 1988, 1989, 1990].map(harem), mean = runs.reduce((s, r) => s + r.spread, 0) / runs.length;
  assert.ok(mean < 4.5, `cows stay near their bull (${mean.toFixed(2)})`);
  const { wl, b1, b2, cows } = runs.at(-1);
  // a satellite that wins the bout takes the harem
  for (const c of cows) c.haremOf = b1.id;
  b1.x = 40.5; b2.x = 41.8; b1.y = b2.y = 30.5; b1.state = b2.state = 'idle'; b1.rutCooldown = b2.rutCooldown = b1.socialCooldown = b2.socialCooldown = 0; b1.greet = b2.greet = b1.socialWith = b2.socialWith = null; b1.drinkT = b2.drinkT = 0; b2.wait = 99;
  assert.equal(rigged(() => greet(wl, b1, ANIMAL.elk)), true); b1.sparLoser = b2.sparLoser = b1.id;
  for (let s = 0; s < 200 && b1.state === 'spar'; s++) wl.update(0.05);
  assert.ok(cows.every(c => c.haremOf === b2.id), 'harem passes to the winner');
  // after the rut, harems break up
  while (g.month === 7 || g.month === 8 || g.month === 6) g.day++;
  wl.daily();
  assert.ok(cows.every(c => c.haremOf == null));
});
check('Animals near a fire run clear of it without stepping onto burning ground', () => {
  for (const map of ['pnw', 'serengeti']) {
    reset(map); const wl = g.wildlife, w = g.world;
    const keys = ANIMALS.filter(d => !d.reef && d.move !== 'swim' && d.move !== 'tree').map(d => d.key).slice(0, 10);
    for (const k of keys) for (let n = 0; n < 2; n++) wl.spawn(ANIMAL[k], 48 + n, 32 + (n & 1), { silent: true });
    for (let y = 26; y < 40; y++) for (const x of [44, 45]) w.fire[w.idx(x, y)] = 3;
    const mean = () => wl.agents.reduce((s, a) => s + a.x, 0) / wl.agents.length, x0 = mean();
    for (let s = 0; s < 40; s++) {
      wl.update(0.05);
      for (const a of wl.agents) assert.equal(w.fire[w.idx(Math.floor(a.x), Math.floor(a.y))], 0, `${map}/${a.key} on fire`);
    }
    assert.ok(mean() > x0 + 2, `${map}: ${x0} -> ${mean()}`);
  }
});
check('Fleeing respects blocked diagonal corners in every direction and still uses open corners', () => {
  for (const barrier of ['structure', 'fence', 'pond']) for (const dx of [-1, 1]) for (const dy of [-1, 1]) for (const dt of [0.01, 0.05]) {
    reset(); const wl = g.wildlife, w = g.world;
    const a = wl.spawn(ANIMAL.deer, 40, 30, { silent: true });
    const pose = { x: 40 + (dx > 0 ? 0.99 : 0.01), y: 30 + (dy > 0 ? 0.99 : 0.01),
      state: 'flee', fleeT: 2, fleeDelay: 0, fleeSpeed: 2, fx: dx * Math.SQRT1_2, fy: dy * Math.SQRT1_2, fleeSide: 1,
      heading: Math.atan2(dy, dx), fleeHd: null }; // (already running that way: a flight turns at a running pace, 0025)
    Object.assign(a, pose);
    const sides = [w.idx(40 + dx, 30), w.idx(40, 30 + dy)];
    for (const i of sides) {
      if (barrier === 'structure') w.struct[i] = 0;
      if (barrier === 'fence') w.feature[i] = F.FENCE;
      if (barrier === 'pond') w.terrain[i] = T.POND;
    }
    fleeUpdate(wl, a, ANIMAL.deer, dt);
    assert.equal(Math.floor(a.x), 40, `${barrier}/${dx}/${dy}/${dt}: crossed x`);
    assert.equal(Math.floor(a.y), 30, `${barrier}/${dx}/${dy}/${dt}: crossed y`);
    assert.ok(passable(w, w.idx(Math.floor(a.x), Math.floor(a.y)), a));
    for (const i of sides) { w.struct[i] = -1; w.feature[i] = 0; w.terrain[i] = T.SOIL; }
    Object.assign(a, pose);
    fleeUpdate(wl, a, ANIMAL.deer, dt);
    assert.equal(Math.floor(a.x), 40 + dx, 'open diagonal remains usable');
    assert.equal(Math.floor(a.y), 30 + dy, 'open diagonal remains usable');
  }
});
function kill(key, preyKey) {
  const wl = g.wildlife, a = wl.spawn(ANIMAL[key], 40, 30, { silent: true });
  const prey = wl.spawn(ANIMAL[preyKey], 40, 30, { silent: true });
  a.x = prey.x = 40.5; a.y = prey.y = 30.5; a.hunger = 0;
  wl.remove(prey, 'predation'); startFeed(wl, a, ANIMAL[key], prey);
  return wl.carcasses[0];
}
check('A shared meal satisfies a hungry scavenger and an exhausted carcass feeds no more visitors', () => {
  reset('pnw', 'challenging');
  const wl = g.wildlife, c = kill('cougar', 'deer'), meals = c.meals;
  assert.ok(meals > 0);
  for (let k = 0; k < meals; k++) {
    const a = wl.spawn(ANIMAL.coyote, 40, 30, { silent: true });
    a.x = c.x + 0.3; a.y = c.y; a.hunger = 40;
    assert.ok(hungryPredator(g, a));
    assert.equal(rigged(() => scavenge(wl, a, ANIMAL.coyote)), true);
    assert.equal(a.state, 'feed'); assert.equal(a.hunger, 0);
    assert.equal(hungryPredator(g, a), false);
  }
  assert.equal(c.meals, 0);
  const late = wl.spawn(ANIMAL.raccoon, 40, 30, { silent: true });
  late.x = c.x + 0.3; late.y = c.y; late.hunger = 40;
  assert.equal(rigged(() => scavenge(wl, late, ANIMAL.raccoon)), false);
  assert.equal(late.hunger, 40);
  // A visitor already travelling to the kill cannot take a nonexistent meal either.
  late.goal = { carcass: c.id }; arrive(wl, late);
  assert.equal(late.state, 'idle'); assert.equal(late.hunger, 40);
});
check('Larger carcasses feed pack members and scavengers without consuming additional prey', () => {
  reset('serengeti', 'challenging');
  const wl = g.wildlife, c = kill('lion', 'buffalo'), pop = wl.agents.length, meals = c.meals;
  assert.ok(meals >= 2, 'large prey provides multiple leftover meals');
  for (const key of ['lion', 'hyena']) {
    const a = wl.spawn(ANIMAL[key], 40, 30, { silent: true });
    a.x = c.x + 0.3; a.y = c.y; a.hunger = 40;
    assert.equal(rigged(() => scavenge(wl, a, ANIMAL[key])), true);
    assert.equal(a.hunger, 0); assert.equal(hungryPredator(g, a), false);
  }
  assert.equal(wl.agents.length, pop + 2); assert.equal(c.meals, meals - 2);
});
check('Travelling and satisfied visitors do not consume carcass meals; expired kills cannot feed them', () => {
  reset(); const wl = g.wildlife, c = kill('cougar', 'deer'), meals = c.meals;
  const a = wl.spawn(ANIMAL.coyote, 44, 30, { silent: true });
  a.x = c.x + 4; a.y = c.y; a.hunger = 40;
  assert.equal(rigged(() => scavenge(wl, a, ANIMAL.coyote)), true);
  assert.equal(a.state, 'walk'); assert.equal(a.hunger, 40); assert.equal(c.meals, meals);
  a.x = c.x + 0.3; a.y = c.y; a.state = 'idle';
  arrive(wl, a);
  assert.equal(a.state, 'feed'); assert.equal(a.hunger, 0); assert.equal(c.meals, meals - 1);
  a.state = 'idle'; c.meals = meals;
  assert.equal(rigged(() => scavenge(wl, a, ANIMAL.coyote)), false);
  assert.equal(c.meals, meals, 'a satisfied visitor leaves food for others');
  a.hunger = 40; a.goal = { carcass: c.id }; c.t = 0;
  arrive(wl, a);
  assert.equal(a.state, 'idle'); assert.equal(a.hunger, 40); assert.equal(c.meals, meals);
});
check('Carcasses leave a longer scavenging window, then expire normally and pause with the game', () => {
  for (const value of [0, 0.5, 0.999]) {
    reset(); const wl = g.wildlife;
    const c = rigged(() => kill('cougar', 'deer'), value), hunter = wl.agents[0];
    assert.ok(c.t - hunter.feedT >= 21 && c.t - hunter.feedT <= 33);
    assert.equal(c.max, c.t);
    const before = c.t, meals = c.meals;
    wl.update(0); assert.equal(c.t, before);
    // Isolate decay from visitors while keeping the actual wildlife update.
    wl.agents = []; wl.recount(); wl.flyovers = []; wl.passageWait = 1e6;
    for (let k = 0; k < 300; k++) wl.update(0.05);
    assert.ok(wl.carcasses.includes(c), 'still available to late arrivals after 15 days');
    assert.equal(c.meals, meals, 'waiting does not create or consume food');
    for (let k = 0; k < 600; k++) wl.update(0.05);
    assert.ok(!wl.carcasses.includes(c), 'decayed kills are removed');
  }
});
check('Longer-lasting kills retain the existing carcass count limit', () => {
  reset(); const wl = g.wildlife;
  for (let k = 0; k < 20; k++) kill('cougar', 'deer');
  assert.equal(wl.carcasses.length, 16);
  assert.ok(wl.carcasses.every(c => c.t > 21 && c.meals > 0));
});
check('Hungry predators keep escaping fire through daily checks, including birds', () => {
  for (const mode of ['relaxed', 'standard', 'challenging']) for (const key of ['coyote', 'hawk']) {
    reset('pnw', mode);
    const wl = g.wildlife, w = g.world;
    const a = wl.spawn(ANIMAL[key], 40, 30, { silent: true });
    const prey = wl.spawn(ANIMAL.rabbit, 41, 30, { silent: true });
    a.x = 40.5; a.y = 30.5; a.hunger = 40;
    w.fire[w.idx(39, 30)] = 3;
    rigged(() => fleeFire(wl));
    assert.equal(a.fromFire, true); const escape = a.state;
    assert.equal(escape, key === 'hawk' ? 'fly' : 'flee');
    const rng = g.rng; g.rng = () => 0;
    try { wl.daily(); wl.startHunt(a, ANIMAL[key]); } finally { g.rng = rng; }
    assert.equal(a.state, escape); assert.equal(a.fromFire, true);
    assert.ok(wl.agents.includes(prey));
    // Once safe, the ordinary daily hunting rule resumes.
    a.state = 'idle'; a.fromFire = false; a.flying = false; a.alt = 0;
    g.rng = () => 0;
    try { wl.daily(); } finally { g.rng = rng; }
    assert.equal(a.state, 'hunt');
  }
});
check('Daily hunting preserves danger escapes and feeding, and packs do not recruit fire evacuees', () => {
  reset(); const wl = g.wildlife;
  const a = wl.spawn(ANIMAL.coyote, 40, 30, { silent: true });
  wl.spawn(ANIMAL.rabbit, 41, 30, { silent: true });
  const rng = g.rng; g.rng = () => 0;
  try {
    for (const state of ['flee', 'feed']) {
      a.state = state; a.hunger = 40; a.fromFire = false; a.play = false;
      wl.daily(); wl.startHunt(a, ANIMAL.coyote);
      assert.equal(a.state, state);
    }
    const companion = wl.spawn(ANIMAL.coyote, 40, 31, { silent: true });
    companion.fromFire = true; companion.state = 'idle'; companion.hunger = 40;
    a.state = 'idle'; wl.startHunt(a, ANIMAL.coyote);
    assert.equal(a.state, 'hunt'); assert.equal(companion.state, 'idle');
    assert.equal(companion.fromFire, true);
  } finally { g.rng = rng; }
});
check('Reef predators turn and swim nose-first at their prey', () => {
  g.newGame(1987, 'free', 'standard', 'reef'); g.wildlife.agents = []; g.wildlife.recount();
  const wl = g.wildlife, w = g.world;
  // open water with room for a straight run of seven tiles
  let sx = -1, sy = -1;
  for (let y = 10; y < w.h - 10 && sx < 0; y++) for (let x = 10; x < w.w - 20; x++) {
    let ok = true;
    for (let dy = -2; dy <= 2 && ok; dy++) for (let dx = -1; dx <= 8 && ok; dx++) ok = passable(w, w.idx(x + dx, y + dy), { move: 'ground', key: 'shark' });
    if (ok) { sx = x; sy = y; break; }
  }
  assert.ok(sx >= 0);
  const prey = wl.spawn(ANIMAL.tang, sx + 6, sy, { silent: true }), shark = wl.spawn(ANIMAL.shark, sx, sy, { silent: true });
  prey.wait = 99; shark.heading = Math.PI / 2; // (facing away, at right angles to its prey)
  shark.state = 'hunt'; shark.target = prey.id; shark.huntTime = 5;
  let sideways = 0, moved = 0;
  for (let s = 0; s < 60 && shark.state === 'hunt'; s++) {
    const x = shark.x, y = shark.y; wl.update(0.05);
    const d = Math.hypot(shark.x - x, shark.y - y); if (d < 1e-4) continue;
    let off = Math.abs(Math.atan2(shark.y - y, shark.x - x) - shark.heading) % (Math.PI * 2); if (off > Math.PI) off = Math.PI * 2 - off;
    moved += d; if (off > 0.6) sideways += d;
  }
  assert.ok(moved > 0.5 && sideways / moved < 0.05, `${sideways}/${moved}`);
});
check('A snake swallows its catch whole: no carcass, a long meal with the prey at its jaws, then it lies up', () => {
  for (const [map, key, preyKey] of [['amazon', 'anaconda', 'capybara'], ['pnw', 'gartersnake', 'vole']]) {
    reset(map, 'challenging');
    const wl = g.wildlife, c = kill(key, preyKey), a = wl.agents.find(o => o.key === key);
    assert.equal(c, undefined, `${key}: leaves no carcass`); assert.equal(wl.carcasses.length, 0);
    assert.equal(a.state, 'feed'); assert.equal(a.carcass, null);
    assert.equal(a.prey?.whole, true, `${key}: the prey is held at its jaws`); assert.equal(a.gulp?.T, a.feedT);
    assert.ok(a.feedT >= (preyKey === 'capybara' ? 2.5 : 0.5), `${key}: as long a meal as the prey's carcass would be (${a.feedT.toFixed(2)})`);
    a.wait = 0; for (let k = 0; k < 400 && a.state === 'feed'; k++) wl.update(0.02);
    assert.notEqual(a.state, 'feed'); assert.equal(a.prey, null, `${key}: swallowed`);
    assert.ok(a.gulp, `${key}: the meal is still in it, digesting`);
  }
  // a hawk's or cougar's kill is unchanged: carcasses still come from everything else
  reset('pnw', 'challenging'); assert.ok(kill('cougar', 'deer'));
});
console.log(`${checks} animal life checks passed.`);
