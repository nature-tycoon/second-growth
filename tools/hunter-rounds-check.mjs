// node tools/hunter-rounds-check.mjs
// A hunter that travels, and the long stalk (decisions 0013 and 0026: js/sim/hunter-rounds.js, PATIENT and
// patience in js/sim/animal-life.js), on the Hollis fixture with its cougar:
//   it goes from bed to bed, on ground it can stand on, and never straight back to the last one
//   a save on the way to a bed carries on to the same bed, and shares nothing with the running game
//   a bed that can no longer be reached is given up for another
//   a big kill is gone back to, and its last meal is left
//   run through the game's own update after a kill, at both paces, it beds down near by between meals
//   a stalk makes one rush at most, prey made to look up freezes it, and at watch pace fewer stalks end in a
//   rush, however close the prey was when it saw it
//   walking up on a herd it isn't hunting it stops, and doesn't come near them
//   a save from before (a territory core, no rounds) loads and travels
import { restoredGame } from './map-audit-fixtures.mjs';
import { mulberry32 } from '../js/rng.js';
import { populate } from './animal-steering-check.mjs';
import { beginHunt, huntStep, canStartHunt, startFeed } from '../js/sim/animal-life.js';
import { roundsChoose, rememberKill, bedOf } from '../js/sim/hunter-rounds.js';
import { passable } from '../js/sim/animal-terrain.js';

globalThis.localStorage ||= { getItem() { return null; }, setItem() {}, removeItem() {} };
Math.random = mulberry32(1987);
const g = restoredGame('pnw', 1987), wl = g.wildlife, w = g.world, cat = g.catalog, fails = [];
const ok = (c, m) => { if (!c) fails.push(m); };
populate(g, mulberry32(1988));
const cat1 = wl.agents.find(a => cat.animals[a.sp].travels), def = cat.animals[cat1.sp];
wl.agents = wl.agents.filter(a => a === cat1 || !cat.animals[a.sp].travels);
Object.assign(cat1, { juvenile: false, mom: null, leaving: false, hunger: 0, state: 'idle', path: null, goal: null, target: null, hunt: null, rounds: undefined });
const at = j => [j % w.w + 0.5, (j / w.w | 0) + 0.5];
const arrive = a => { const [x, y] = at(a.rounds.bed); Object.assign(a, { x, y, state: 'idle', path: null }); };

// bed to bed
const beds = [];
for (let k = 0; k < 12; k++) {
  if (!roundsChoose(wl, cat1, def) || !cat1.path) { ok(false, `leg ${k}: no way to a next bed`); break; }
  const p = cat1.path; ok(p.every(j => passable(w, j, cat1)), `leg ${k} crosses ground it can't stand on`);
  ok(p[0] === cat1.rounds.bed, `leg ${k} doesn't end at its bed`);
  ok(cat1.rounds.bed !== beds[beds.length - 1], `leg ${k} went straight back to the bed it left`);
  beds.push(cat1.rounds.bed); arrive(cat1); roundsChoose(wl, cat1, def);
  ok(cat1.rounds.until > cat1.age, `it didn't lie up at bed ${k}`);
  cat1.age = cat1.rounds.until + 0.01;
}
ok(new Set(beds).size >= 6, `only ${new Set(beds).size} different beds in 12 legs`);

// save and load on the way
roundsChoose(wl, cat1, def);
const bed = cat1.rounds.bed, live = wl.serialize().agents.find(a => a.id === cat1.id);
ok(live.rounds && live.rounds !== cat1.rounds && live.rounds.beds !== cat1.rounds.beds, 'a save shares its rounds with the running game');
const twin = structuredClone(live); twin.path = null; twin.state = 'idle';
ok(roundsChoose(wl, twin, def) && twin.rounds.bed === bed && twin.path?.[0] === bed, 'loaded on the way, it went to another bed');

// the bed it was going to is built over
const was = w.struct[bed]; w.struct[bed] = 0; cat1.path = null; cat1.state = 'idle';
if (!passable(w, bed, cat1)) { roundsChoose(wl, cat1, def); ok(bedOf(def, cat1) !== bed, 'it kept a bed it can no longer reach'); }
else ok(false, 'the check could not block a bed');
w.struct[bed] = was;

// back to a kill
arrive(cat1);
const [kx, ky] = [cat1.x, cat1.y], c = { id: 987654, x: kx, y: ky, meals: 3, t: 50, sp: cat.animal.elk.index };
wl.carcasses.push(c); rememberKill(cat1, c);
// The wait after eating can run past the next meal, even when a bed is available.
cat1.age = cat1.rounds.eatAt + 0.01;
ok(roundsChoose(wl, cat1, def) && cat1.rounds.bed >= 0 && Math.hypot(at(cat1.rounds.bed)[0] - kx, at(cat1.rounds.bed)[1] - ky) < 10, 'it did not bed down near its kill');
arrive(cat1); roundsChoose(wl, cat1, def); Object.assign(cat1, { state: 'idle', path: null, goal: null, age: cat1.rounds.eatAt + 0.01 });
ok(roundsChoose(wl, cat1, def) && cat1.goal?.carcass === c.id, 'it did not go back to its kill');
c.meals = 1; Object.assign(cat1, { state: 'idle', path: null, goal: null, age: cat1.rounds.eatAt + 1 }); roundsChoose(wl, cat1, def);
ok(cat1.goal?.carcass !== c.id && cat1.rounds.kill == null, 'it came back for the last meal');
wl.carcasses.splice(wl.carcasses.indexOf(c), 1);

// stalks: an elk standing 6 tiles off over open, dry ground
const elk = wl.agents.find(a => cat.animals[a.sp].key === 'elk' && !a.juvenile);
let spot = null;
for (let y = 5; y < w.h - 5 && !spot; y++) for (let x = 5; x < w.w - 12 && !spot; x++)
  if (Array.from({ length: 8 }, (_, k) => w.idx(x + k, y)).every(j => passable(w, j, def) && passable(w, j, elk))) spot = [x + 0.5, y + 0.5];
const pace = wl.lifePace;
const stalks = (n, lifePace, D = 6) => {
  wl.lifePace = lifePace; let rushes = 0, twice = 0, moved = 0;
  for (let k = 0; k < n; k++) {
    Object.assign(cat1, { x: spot[0], y: spot[1], heading: 0, state: 'idle', path: null, goal: null, hunt: null, stalkAfter: 0, huntFree: 0, hunger: 0.8 });
    Object.assign(elk, { x: spot[0] + D, y: spot[1], state: 'idle', path: null, alertT: 0, wait: 99, restPose: null, jink: null });
    if (!canStartHunt(cat1)) { ok(false, 'the check could not start a hunt'); break; }
    Object.assign(cat1, { state: 'hunt', target: elk.id, huntTime: 5 }); beginHunt(wl, cat1, def, elk);
    let before = '', count = 0;
    for (let s = 0; s < 4000 && cat1.state === 'hunt'; s++) {
      const x = cat1.x, y = cat1.y, up = elk.alertT > 0.05, creeping = cat1.hunt?.phase === 'creep';
      huntStep(wl, cat1, def, elk, def.speed * 0.01);
      const now = cat1.hunt?.phase || '';
      if (creeping && up && now === 'creep' && Math.hypot(cat1.x - x, cat1.y - y) > 1e-3) moved++;
      if (now === 'rush' && before === 'creep') count++; if (count && now !== 'rush' && !cat1.hunt?.leap && now !== 'ease' && now) twice++;
      before = now; if (elk.alertT > 0) elk.alertT -= 0.01; elk.x = spot[0] + D; elk.y = spot[1]; if (elk.state === 'flee') break;
    }
    if (count) rushes++;
    Object.assign(cat1, { state: 'idle', target: null, hunt: null });
  }
  return { rushes, twice, moved };
};
const day = stalks(150, 1), watch = stalks(150, 1 / 7), close = stalks(150, 1 / 7, 2.5);
wl.lifePace = pace;
ok(day.moved + watch.moved === 0, `it crept on ${day.moved + watch.moved} times while its prey was looking`);
ok(day.rushes >= 60, `only ${day.rushes} of 150 stalks ended in a rush at normal speed`);
ok(watch.rushes < day.rushes * 0.45 && watch.rushes > 0, `${watch.rushes} of 150 stalks ended in a rush at watch pace, ${day.rushes} at normal speed`);
ok(close.rushes < 60, `${close.rushes} of 150 stalks begun 2.5 tiles off ended in a rush at watch pace`);
ok(day.twice + watch.twice + close.twice === 0, `it crept or came on again after its rush ${day.twice + watch.twice + close.twice} times`);

// walking up on a herd it isn't hunting
let near = 99, stopped = false;
Object.assign(cat1, { x: spot[0], y: spot[1], hunger: 0, stalkAfter: cat1.age + 50, state: 'walk', goal: null, waterTrip: false, drinkT: 0, wait: 0, thirst: 0,
  path: Array.from({ length: 7 }, (_, k) => w.idx(Math.floor(spot[0]) + 7 - k, Math.floor(spot[1]))), rounds: { bed: w.idx(Math.floor(spot[0]) + 7, Math.floor(spot[1])), beds: [], until: null, kill: null, eatAt: 0 } });
const herd = wl.agents; wl.agents = [cat1, elk];
for (let s = 0; s < 200; s++) {
  Object.assign(elk, { x: spot[0] + 7, y: spot[1], state: 'idle', path: null, wait: 99, alertT: 0 });
  wl.update(0.02); near = Math.min(near, Math.hypot(cat1.x - elk.x, cat1.y - elk.y)); if (cat1.rounds.holds || cat1.rounds.round) stopped = true;
}
wl.agents = herd;
ok(stopped && near > 3.5, `it walked to ${near.toFixed(1)} tiles from an elk it wasn't hunting${stopped ? '' : ', and never stopped or went round'}`);

// after a kill, through the game's own update
const meals = [];
for (const lifePace of [1, 1 / 7]) {
  const e = wl.agents.find(a => cat.animals[a.sp].key === 'elk' && !a.juvenile && !a.leaving);
  const [x, y] = at(beds[0]);
  Object.assign(cat1, { x, y, state: 'idle', hunt: null, path: null, goal: null, hunger: 0, wait: 0, rounds: undefined, thirst: 0, stalkAfter: 0, huntFree: 0 });
  Object.assign(e, { x: x + 0.4, y }); wl.remove(e, 'predation'); startFeed(wl, cat1, def, e);
  wl.lifePace = lifePace; let bedded = false, back = false, was = 'feed'; const t0 = cat1.age;
  for (let s = 0; s < 400 && !back; s++) {
    wl.update(0.05);
    if (cat1.rounds?.bed >= 0 && cat1.rounds.until != null) bedded = true;
    if (cat1.state === 'feed' && was !== 'feed') back = true;
    was = cat1.state;
  }
  ok(bedded && back, `after a kill at ${lifePace === 1 ? 'normal speed' : 'watch pace'} it ${bedded ? 'never went back to eat' : 'did not bed down between meals'}`);
  meals.push((cat1.age - t0).toFixed(0));
}
wl.lifePace = pace;

// a save from before
const old = wl.serialize(); const o = old.agents.find(a => a.id === cat1.id); delete o.rounds; delete o.stalkAfter; o.territory = { x: 30, y: 30, r: 12 }; o.state = 'idle'; o.path = null; o.hunger = 0;
wl.load(old); const loaded = wl.agents.find(a => a.id === cat1.id);
ok(loaded && roundsChoose(wl, loaded, def), 'a cougar from an old save did not set off');
for (const f of fails) console.log(`FAIL ${f}`);
console.log(fails.length ? `${fails.length} failed` : `hunter rounds ok (${new Set(beds).size} beds in 12 legs; rushes in 150 stalks: ${day.rushes} at normal speed, ${watch.rushes} at watch pace)`);
if (fails.length) process.exitCode = 1;
