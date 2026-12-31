// Short, visible activities for resident birds. Population and breeding still
// use the existing habitat rules; nest visits do not manufacture extra births.
import { preyFor } from '../data/animals.js';
import { huntHunger } from '../data/animal-activity.js';
import { F, clamp, isWater, lifeAge } from '../config.js';
import { activeCatalog } from '../data/catalog.js';
import { canLand } from './animal-terrain.js';
import { bolt, scavenge, feedAt } from './animal-life.js';
import { facePoint } from './animal-positioning.js';
import { travelSpeed } from './climb-pace.js';
import { treeTrunk } from './ground-obstacles.js';
import { trait } from '../data/animal-kinds.js';
import { fruitAt } from './primate-behavior.js';
import { simRandom } from './sim-random.js';
import { flightStep, landingPace } from './raptor-swoop.js';
import { flightBout, longFlight, onWater } from './bird-flight.js';
import { nestType, nestSiteOk, nestStartOk, bankLip, gatherArrive, gatherDone, nestArrive, nestStayOver, nestBusy, broodArrive } from './bird-nests.js';

export const isBird = def => def?.move === 'fly' && (def.group === 'Birds' || def.group === 'Seabirds');
// What a bird does when it lands, from its traits (js/data/animal-kinds.js). trunk: it forages on
// tree trunks, clinging upright and pecking and drumming (decision 0030): every woodpecker, and any
// other species with trunkFeed (nuthatches, creepers).
export function birdProfile(def, catalog = activeCatalog) {
  return { ground: !!trait(def, 'groundFeed'), perch: trait(def, 'perches') !== false, cavity: !!trait(def, 'nestHole'),
    social: !!trait(def, 'flocks'), bath: trait(def, 'bathes') !== false && !catalog.definition.look.underwater,
    trunk: !!trait(def, 'trunkFeed'), fruit: !!trait(def, 'eatsFruit') };
}

function groundTile(w, i) {
  return !isWater(w.terrain[i]) && !w.fire[i] && w.struct[i] < 0 && !w.tree[i] && w.feature[i] !== F.SNAG;
}
// Ground feeders also work the forest floor under the trees (wrens and thrushes live there).
function forageTile(w, i) {
  return !isWater(w.terrain[i]) && !w.fire[i] && w.struct[i] < 0 && w.feature[i] !== F.SNAG;
}
export function perchTile(w, i) {
  return !w.fire[i] && (w.tree[i] && w.treeG[i] > 0.55 || w.feature[i] === F.SNAG);
}
// A tree big enough to work over, with a trunk drawn (trees without one, like palms, have none).
function trunkTile(w, i) {
  return !w.fire[i] && w.tree[i] && w.treeG[i] > 0.6 && !!treeTrunk(w, i % w.w, i / w.w | 0);
}
// The spot on the ground under where it clings: just off the trunk on its side `side` (radians).
export function trunkSide(w, i, side) {
  const t = treeTrunk(w, i % w.w, i / w.w | 0);
  return t && [t[0] + Math.cos(side) * (t[2] + 0.05), t[1] + Math.sin(side) * (t[2] + 0.05)];
}
// (a bird with a nest type nests where that type goes: bird-nests.js)
function nestTile(w, i, profile, def) {
  if (w.fire[i]) return false;
  const type = def && nestType(def);
  if (type) return nestSiteOk(w, i, type, def);
  if (profile.cavity) return w.feature[i] === F.NESTBOX || w.feature[i] === F.SNAG || w.tree[i] && w.treeG[i] > 0.85;
  if (w.catalog.definition.look.underwater) return w.tree[i] && w.treeG[i] > 0.55;
  return w.tree[i] && w.treeG[i] > 0.55 || w.shrub[i] && w.shrubG[i] > 0.6;
}
function bathValid(w, a, water) {
  if (!water || Math.hypot(a.x - water[0], a.y - water[1]) > 2.5) return false;
  const x = Math.floor(water[0]), y = Math.floor(water[1]);
  return w.inb(x, y) && isWater(w.terrain[w.idx(x, y)]) && w.struct[w.idx(x, y)] < 0 &&
    groundTile(w, w.idx(Math.floor(a.x), Math.floor(a.y)));
}
export function nearby(wl, a, good, radius = 8, min = 0) {
  const w = wl.game.world, x = Math.floor(a.x), y = Math.floor(a.y);
  let best = -1, score = Infinity;
  for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
    if (!w.inb(x + dx, y + dy) || dx * dx + dy * dy < min * min) continue;
    const i = w.idx(x + dx, y + dy);
    if (!good(i)) continue;
    const s = dx * dx + dy * dy + simRandom() * 3;
    if (s < score) { score = s; best = i; }
  }
  return best;
}
// Small songbirds, hummingbirds and woodpeckers (restless) never keep still for long, though even
// they settle in a tree for a while rather than flitting from crown to crown.
const tileKey = a => Math.floor(a.y) * 1e4 + Math.floor(a.x);
const inTree = kind => kind === 'perch' || kind === 'preen' || kind === 'fruit';
export function hold(wl, a, kind, t = inTree(kind) ? 5 + simRandom() * 7 : kind === 'trunk' ? 4 + simRandom() * 5 : 1.5 + simRandom() * 2, water = null, side = null) {
  if (trait(wl.game.catalog.animals[a.sp], 'restless') && kind !== 'nest' && kind !== 'trunk' && kind !== 'gather') t *= inTree(kind) ? 0.75 : 0.5;
  a.state = 'bird'; a.bird = { kind, t, water }; a.birdGoal = null;
  // on a trunk: low on it, a tenth to a third of the way up the tree as built before 0024 made
  // trunks longer (render3d treeLevel), on the side it came in from; it hitches up as it works
  if (kind === 'trunk') {
    a.bird.h = 0.1 + simRandom() * 0.2; a.bird.side = side ?? simRandom() * Math.PI * 2;
    a.heading = Math.atan2(-Math.sin(a.bird.side), -Math.cos(a.bird.side)); // (facing the trunk)
  }
  if (inTree(kind)) a.perchedAt = tileKey(a);
  if (kind === 'forage') a.foragedAt = tileKey(a);
  a.flying = false; a.alt = 0; a.path = null; a.wait = t;
  a.birdGround = kind === 'forage' || kind === 'bathe';
  if (water) facePoint(a, ...water);
}
export function flyTo(a, w, i, kind, x = i % w.w + 0.5, y = (i / w.w | 0) + 0.5, water = null) {
  a.bird = null; a.birdGround = false;
  a.birdGoal = { kind, i, water }; a.tx = x; a.ty = y;
  a.state = 'fly'; a.flying = true; a.path = null;
}

// Soaring raptors (def.soar) wheel over open ground on still wings, a few tiles across and high
// over the trees, with a few wingbeats now and then, before they go to a perch or break off to hunt.
export function soar(wl, a, def) {
  const w = wl.game.world, suit = wl.suit[a.sp], r = 2.5 + simRandom() * 1.5;
  const j = nearby(wl, a, j => groundTile(w, j) && suit[j] > 0.03, 6);
  const cx = clamp(j >= 0 ? j % w.w + 0.5 : a.x, r + 1, w.w - r - 1), cy = clamp(j >= 0 ? (j / w.w | 0) + 0.5 : a.y, r + 1, w.h - r - 1);
  if (cx > w.w - r - 1 || cy > w.h - r - 1) return false; // (a map too small to circle in)
  a.state = 'bird'; a.birdGoal = null; a.birdGround = false; a.flying = true; a.path = null;
  // (the circle drifts on the wind and from thermal to thermal, so over a soar it crosses the map)
  const drift = simRandom() * Math.PI * 2, ds = travelSpeed(def) * SOAR_DRIFT;
  a.bird = { kind: 'soar', t: 40 + simRandom() * 50, cx, cy, r, dir: simRandom() < 0.5 ? -1 : 1,
    ang: Math.atan2(a.y - cy, a.x - cx), ph: a.phase, beat: simRandom() * 6.3, vx: Math.cos(drift) * ds, vy: Math.sin(drift) * ds, ox: cx, oy: cy };
  return true;
}
// It steers for a point SOAR_LOOK round the circle ahead of where it is, so it always faces along
// its turn. (It chased a point one step ahead: at watch pace a step is under the 0.02 tiles
// stepToward needs to turn the heading, so the heading froze while the bird went on round, and a
// red-tail circled tail first.)
export const SOAR_LOOK = 0.35;
// How fast the circle drifts, as a share of its flight speed: slow enough that the bird still
// reads as circling, not flying a wavy line.
const SOAR_DRIFT = 0.12, SOAR_RANGE = 12;
function soarStep(wl, a, def, b, dt, pace = 0.8) {
  const sp = travelSpeed(def) * dt * pace;
  if (b.vx) { // (turning back off the map's edge; older saves' soars have no drift)
    const w = wl.game.world, m = b.r + 1;
    // (and back toward where it began past SOAR_RANGE, so it keeps over the ground it chose)
    const nx = b.cx + b.vx * dt, ny = b.cy + b.vy * dt, far = Math.hypot(nx - b.ox, ny - b.oy) > SOAR_RANGE;
    if (nx < m || nx > w.w - m || far && (nx - b.ox) * b.vx > 0) b.vx = -b.vx;
    if (ny < m || ny > w.h - m || far && (ny - b.oy) * b.vy > 0) b.vy = -b.vy;
    b.cx = clamp(b.cx + b.vx * dt, m, w.w - m); b.cy = clamp(b.cy + b.vy * dt, m, w.h - m);
  }
  b.ang = Math.atan2(a.y - b.cy, a.x - b.cx) + b.dir * SOAR_LOOK;
  wl.stepToward(a, b.cx + Math.cos(b.ang) * b.r, b.cy + Math.sin(b.ang) * b.r, sp * 1.2);
  a.alt = Math.min(1.6, a.alt + dt * 0.6);
  // wings held out, with a short bout of flapping every so often (a.phase drives the wingbeat)
  const neutral = Math.round(b.ph * 1.6) / 1.6;
  if (Math.sin(b.t * 0.5 + b.beat) > 0.85) b.ph += dt * 6 * (def.sprite.beat ?? 1);
  else b.ph += (neutral - b.ph) * Math.min(1, dt * 5);
  a.phase = b.ph;
}
// A soaring scavenger (the vultures) that finds a carcass doesn't drop straight onto it: it flies
// over, then spirals down above it on a tightening circle and lands beside it. This is what other
// vultures watch for, and what draws a crowd from far off. Called on arriving over the carcass.
export function circleDown(wl, a, def, c) {
  if (!def.soar || !isBird(def) || preyFor(def, wl.game)) return false;
  const r = 1.4 + simRandom() * 0.4;
  a.state = 'bird'; a.birdGround = false; a.flying = true; a.path = null; a.alt = Math.max(a.alt, 1);
  // (it lands just off the body, about half a tile from its middle: a carcass is about half a tile long)
  a.bird = { kind: 'soar', carcass: c.id, t: 1.8 + simRandom() * 0.4, cx: c.x, cy: c.y, r, r0: r, land: 0.38 + simRandom() * 0.12, alt0: a.alt,
    dir: simRandom() < 0.5 ? -1 : 1, ang: Math.atan2(a.y - c.y, a.x - c.x), ph: a.phase, beat: simRandom() * 6.3 };
  a.bird.t0 = a.bird.t;
  return true;
}
function circleDownStep(wl, a, def, b, dt) {
  const c = wl.carcasses.find(k => k.id === b.carcass);
  if (!c || c.t <= 1 || !(c.meals > 0)) { a.bird = null; a.state = 'idle'; a.wait = 0; a.goal = null; return; }
  const f = Math.max(0, b.t / b.t0); // (1 at the top of the spiral, 0 on landing)
  const land = b.land ?? 0.8; // (a spiral begun before landings came closer)
  b.r = land + (b.r0 - land) * f;
  // (about a turn on the way down; it slows as the circle tightens, so it turns no faster near the ground)
  soarStep(wl, a, def, b, dt, 1.5 * Math.min(1, b.r / 0.8));
  a.alt = 0.1 + (b.alt0 - 0.1) * f;
  if (b.t > 0) return;
  // down beside it: land and take a meal as any scavenger does on arrival
  a.bird = null; a.state = 'idle'; a.flying = false; a.alt = 0; a.wait = 0.5; a.goal = null;
  feedAt(a, c);
}

// ---------------------------------------------------------------- carrying a catch
// Raptors and owls (def.carries) take what they can lift to a perch: a moment mantled over it on
// the ground, then off in their talons. Prey too heavy to lift is eaten where it fell, and a fish
// too heavy to lift is dragged low across the water to the bank. The young of any prey are light
// enough to carry. a.prey is what is drawn in the talons (render3d/actors.js).
// A species' own `carries` list decides where it has one; otherwise any bird with talons (trait
// talons: raptors, owls) goes by weight: it lifts prey up to LIFT of its own weight (def.kg when
// both have one, else the cube of their lengths), and eats anything heavier where it fell (a
// peregrine with a mallard; a buzzard with a rabbit). Before 2026-12-06 a talon bird with no list ate
// every catch in a moment with nothing drawn, and one taken over water on the wing.
const LIFT = 0.6;
// (carryUpdate flies it off by flightStep, raptor-swoop.js: a.carry keeps its speed `v` and `line`)
export const carrier = def => def.move === 'fly' && (Array.isArray(def.carries) || !!trait(def, 'talons'));
const bodyLen = d => d.sprite.len || d.sprite.size || 10;
export const preyWeight = (def, preyDef) => def.kg && preyDef.kg ? preyDef.kg / def.kg : (bodyLen(preyDef) / bodyLen(def)) ** 3;
export const liftable = (def, preyDef, prey) => !!prey.juvenile ||
  (Array.isArray(def.carries) ? def.carries.includes(preyDef.key) : preyWeight(def, preyDef) <= LIFT);
// An owl (trait gulps) swallows light prey whole: a vole, a mouse, a frog or a small bird, up to GULP
// of its own weight (preyWeight); it tears bigger prey (a squirrel, a rabbit) as hawks do. Hawks,
// eagles and falcons pluck and tear everything. Before 2026-12-07 owls went by the prey's length
// alone (14 or less) and were drawn tearing either way (render3d/eating-pose.js gulpHead).
const GULP = 0.25;
export const gulps = (def, preyDef) => !!trait(def, 'gulps') && preyDef.move !== 'swim' && preyWeight(def, preyDef) <= GULP;
function eatTime(def, preyDef) {
  // (an owl's meal of anything 14 long or less stays short, as before: tearing a squirrel in a longer
  // meal would have the owl hunt less often, decision 0014; only the drawing changed)
  if (gulps(def, preyDef) || trait(def, 'gulps') && bodyLen(preyDef) <= 14) return 1.5 + simRandom() * 1.5;
  // (2–4 sim-days plus a little for bigger prey: a few seconds on screen, short of the time a meal lasts, 0014)
  return 2 + simRandom() * 2 + (preyDef.sprite.len || preyDef.sprite.size || 10) / 8;
}
function eatHere(a, def, preyDef) {
  a.state = 'feed'; a.feedT = eatTime(def, preyDef); a.feedAt = [a.x, a.y]; a.carry = null;
  // (swallowed whole, and the meal's length, for the drawing: a gulp is drawn by how far through it is)
  if (a.prey) { a.prey.gulp = gulps(def, preyDef); a.prey.T = a.feedT; }
  // (a talon bird with no list of its own ate in about a day before it carried: its hunger runs on
  // through the longer meal, so it kills no less often than the balance assumed, decision 0014)
  if (a.prey && !Array.isArray(def.carries)) a.prey.hungerRuns = true;
  a.flying = false; a.path = null;
}
// Returns false when this catch is not one to carry (startFeed handles it as before).
export function carryCatch(wl, a, def, b) {
  if (!carrier(def)) return false;
  const w = wl.game.world, bd = wl.game.catalog.animals[b.sp];
  if (!w.inb(Math.floor(a.x), Math.floor(a.y))) return false;
  // (where the prey was, not where the bird is: a vole beside a tree was still on the ground)
  const i = w.inb(Math.floor(b.x), Math.floor(b.y)) ? w.idx(Math.floor(b.x), Math.floor(b.y)) : w.idx(Math.floor(a.x), Math.floor(a.y)), wet = isWater(w.terrain[i]);
  a.prey = { id: b.id, sp: b.sp, age: lifeAge(b), juvenile: !!b.juvenile, fish: bd.move === 'swim' };
  a.carcass = null; a.feedAt = null;
  const onGround = bd.move !== 'tree' && !(b.alt > 0.2); // (it eats it there, not up in the crown of a tree over it)
  if (liftable(def, bd, b)) {
    // (a few tiles off if it can: laden, it needs the way there to climb to a crown)
    let j = nearby(wl, a, j => perchTile(w, j), 10, 3);
    if (j < 0) j = nearby(wl, a, j => perchTile(w, j), 3);
    if (j < 0 && !wet) { eatHere(a, def, bd); a.birdGround = onGround; return true; }
    const k = j >= 0 ? j : nearby(wl, a, j => !isWater(w.terrain[j]) && canLand(w, j, def) && !w.fire[j], 12);
    if (k < 0) { a.prey = null; return false; }
    // mantle over a catch on open ground; a fish or a monkey in a crown is taken in one movement
    const mantle = !wet && !a.prey.fish && bd.move !== 'tree' && !(b.alt > 0.2);
    a.carry = { phase: mantle ? 'mantle' : 'lift', t: mantle ? 0.6 + simRandom() * 0.6 : 0, i: k, tx: k % w.w + 0.5, ty: (k / w.w | 0) + 0.5, low: false, left: 20 };
  } else if (wet) {
    const k = nearby(wl, a, j => !isWater(w.terrain[j]) && canLand(w, j, def) && !w.fire[j], 12);
    if (k < 0) { a.prey = null; return false; }
    a.carry = { phase: 'lift', t: 0, i: k, tx: k % w.w + 0.5, ty: (k / w.w | 0) + 0.5, low: true, left: 20 };
  } else { eatHere(a, def, bd); a.birdGround = onGround; return true; }
  a.state = 'carry'; a.path = null; a.bird = null; a.birdGoal = null;
  a.flying = a.carry.phase === 'lift';
  a.birdGround = !a.flying; // (mantling on the ground, not up in the crown of a tree it caught it under)
  a.alt = Math.min(a.alt || 0, 0.15); // (it rises from where it caught the prey, laden)
  return true;
}
export function carryUpdate(wl, a, def, dt, sp) {
  const c = a.carry, w = wl.game.world, preyDef = a.prey && wl.game.catalog.animals[a.prey.sp];
  if (!c || !preyDef) { a.carry = null; a.prey = null; a.state = 'idle'; a.wait = 0.5; a.flying = false; return; }
  if (c.phase === 'mantle') {
    a.alt = Math.max(0, a.alt - dt * 3); a.flying = false;
    // (the last of the strike's speed runs out along the ground)
    if (c.v > 0) { c.v = Math.max(0, c.v - dt * 12); const h = a.heading ?? 0, x = a.x + Math.cos(h) * sp * c.v, y = a.y + Math.sin(h) * sp * c.v;
      if (w.inb(Math.floor(x), Math.floor(y)) && canLand(w, w.idx(Math.floor(x), Math.floor(y)), def)) wl.stepToward(a, x, y, sp * c.v); }
    if (c.eat) { if (!(c.v > 0)) { a.carry = null; a.state = 'feed'; } return; } // (too heavy to lift: eaten here)
    if ((c.t -= dt) <= 0) { c.phase = 'lift'; a.flying = true; a.birdGround = false; }
    return;
  }
  // laden: lower and slower than usual; a fish too heavy to lift skims the water
  const top = c.low ? 0.08 : 0.6;
  a.alt = a.alt > top ? Math.max(top, a.alt - dt * 0.8) : Math.min(top, a.alt + dt * (c.low ? 1 : 1.5));
  c.left -= dt;
  const far = Math.hypot(c.tx - a.x, c.ty - a.y);
  if (flightStep(wl, a, c, c.tx, c.ty, landingPace(c.low ? 0.4 : 0.75, far), sp, dt) < 0.08 || c.left <= 0) {
    const i = w.inb(Math.floor(a.x), Math.floor(a.y)) ? w.idx(Math.floor(a.x), Math.floor(a.y)) : -1;
    if (i < 0 || !canLand(w, i, def) || w.fire[i]) {
      // the perch is gone (or it can't land here): make for the nearest other one, or let go
      const k = c.left > 0 ? nearby(wl, a, j => j !== c.i && (c.low ? !isWater(w.terrain[j]) : perchTile(w, j)) && canLand(w, j, def) && !w.fire[j], 10) : -1;
      if (k >= 0) { c.i = k; c.tx = k % w.w + 0.5; c.ty = (k / w.w | 0) + 0.5; return; }
      a.carry = null; a.prey = null; a.state = 'idle'; a.wait = 0; return;
    }
    if (perchTile(w, i)) a.perchedAt = tileKey(a);
    eatHere(a, def, preyDef);
  }
}

// Small birds also recognize nearby raptors, cats and snakes as threats, even
// where that interaction is not part of the map's modeled population food web.
function birdThreat(pred, def, game) {
  return preyFor(pred, game)?.includes(def.key) ||
    !!trait(def, 'fearsHunters') && !!trait(pred, 'scaresSmallBirds');
}
// (looked up for each species pair once per map and difficulty: every landed bird asks it of
// every animal several times a day, which was a tenth of the Serengeti's simulation time)
function threatens(wl, pred, def) {
  const eco = !!wl.game.diff.ecology, n = wl.game.catalog.animals.length;
  let t = wl.birdThreats;
  if (!t || t.eco !== eco || t.n !== n) t = wl.birdThreats = { eco, n, m: new Int8Array(n * n) };
  const k = pred.index * n + def.index;
  if (!t.m[k]) t.m[k] = birdThreat(pred, def, wl.game) ? 1 : -1;
  return t.m[k] > 0;
}
// threatens(wl, animals[k], def) for every species k, as flags (kept with the pair table, so made
// afresh whenever it is): birdAlarm tests the species first, as most animals threaten no bird.
function threatRow(wl, def) {
  const animals = wl.game.catalog.animals;
  threatens(wl, animals[0], def); // (the pair table, checked or made afresh as threatens does)
  const t = wl.birdThreats, rows = t.rows ||= [];
  let row = rows[def.index];
  if (!row) { row = rows[def.index] = new Uint8Array(animals.length); for (let k = 0; k < animals.length; k++) row[k] = threatens(wl, animals[k], def) ? 1 : 0; }
  return row;
}
// (a bird mobbing hawks takes no fright at one: mobbing.js)
const braves = (wl, a, p) => !!trait(wl.game.catalog.animals[a.sp], 'mobs')?.includes(wl.game.catalog.animals[p.sp].key);
// A flock lifts together when one notices a close predator. Pollinators and
// airborne passersby are not recruited.
export function birdAlarm(wl, a, def) {
  if (!isBird(def) || a.leaving || a.fromFire) return false;
  let threat = null, best = 16;
  // (the species test first: threatens is a fixed answer per pair, so the same one found)
  const row = threatRow(wl, def);
  for (const p of wl.agents) {
    if (row[p.sp] !== 1) continue;
    const d = (a.x - p.x) ** 2 + (a.y - p.y) ** 2;
    if (d >= best || p === a || p.leaving || p.state === 'feed' || a.mob && braves(wl, a, p)) continue;
    best = d; threat = p;
  }
  if (!threat) return false;
  for (const b of wl.agents) if (b.sp === a.sp && !b.leaving && !b.flying && b.state !== 'hunt' && !(b.mob && braves(wl, b, threat)) &&
    (b.x - a.x) ** 2 + (b.y - a.y) ** 2 < 16) {
    b.bird = null; b.birdGoal = null; b.birdGround = false;
    bolt(wl, b, threat, def.speed * 2, 1, 0, 5);
  }
  // The deciding bird can still be aloft just after landing.
  if (a.state !== 'fly') bolt(wl, a, threat, def.speed * 2, 1, 0, 5);
  return true;
}

export function birdChoose(wl, a, def) {
  if (!isBird(def) || a.leaving || a.fromFire) return false;
  if (birdAlarm(wl, a, def)) return true;
  // Hungry hunters and scavengers keep their existing feeding priorities.
  if (preyFor(def, wl.game) ? a.hunger >= huntHunger(def) : def.carrionSoar && a.hunger >= 3) {
    // (a hungry vulture with no carcass in sight goes up and searches from the soar)
    return !preyFor(def, wl.game) && !!def.soar && soar(wl, a, def);
  }
  const w = wl.game.world, x = Math.floor(a.x), y = Math.floor(a.y);
  if (!w.inb(x, y)) return false;
  const i = w.idx(x, y), profile = birdProfile(def, wl.game.catalog), roll = simRandom();
  const suit = wl.suit[a.sp];
  const style = flightBout(def);
  // (a hungry eagle, soaring by style but not hunting from the soar, would drop it next step: birdUpdate)
  const soarHunts = def.soar || !(preyFor(def, wl.game) && a.hunger >= huntHunger(def));
  if (style === 'soar' && soarHunts && simRandom() < 0.55 && soar(wl, a, def)) return true;
  // A breeding bird returns to a remembered suitable site. Removing the tree,
  // snag or nest box makes it choose another; the visit is a visible routine.
  if (def.breed?.includes(wl.game.month) && roll < 0.16 && !nestBusy(wl.game, a)) { // (not while its own nest is under way: bird-nests.js)
    if (a.nestSite == null || !nestTile(w, a.nestSite, profile, def))
      a.nestSite = nearby(wl, a, j => suit[j] > 0.05 && nestTile(w, j, profile, def) && (nestType(def) !== 'bank' || nestStartOk(w, j, 'bank', def)));
    if (a.nestSite >= 0) {
      const lip = nestType(def) === 'bank' ? bankLip(w, a.nestSite, true) : null; // (on the dry bank by its burrow)
      if (a.nestSite === i && !(lip && Math.hypot(a.x - lip.x, a.y - lip.y) > 0.1)) hold(wl, a, 'nest');
      else flyTo(a, w, a.nestSite, 'nest', lip?.x, lip?.y);
      return true;
    }
  }
  // a long flight now and then, by flight style (bird-flight.js): a songbird across the map to
  // another tree, a duck to other water, circling before it drops in, a seabird sweeping about
  // (a trunk feeder only to another big trunk, never off to trees it can't work)
  const lands = style === 'waterfowl' ? onWater(w) : profile.trunk ? j => trunkTile(w, j) && suit[j] > 0.03 :
    profile.perch && style === 'perch' ? j => perchTile(w, j) && suit[j] > 0.03 : j => suit[j] > 0.1;
  if (longFlight(wl, a, def, lands)) return true;
  if (profile.bath && roll < 0.28) {
    const bank = wl.bankSpot(a);
    if (bank) {
      if (Math.hypot(a.x - bank.x, a.y - bank.y) > 0.09) flyTo(a, w, i, 'bathe', bank.x, bank.y, bank.water);
      else hold(wl, a, 'bathe', 1.5 + simRandom() * 2, bank.water);
      return true;
    }
    const j = nearby(wl, a, j => w.distWater[j] === 1 && groundTile(w, j) && !!wl.bankSpot(a, j), 6);
    if (j >= 0) {
      const spot = wl.bankSpot(a, j); flyTo(a, w, j, 'bathe', spot.x, spot.y, spot.water); return true;
    }
  }
  // Fruit birds (toucans, parrots, hornbills, bulbuls: eatsFruit) go to a fruiting crown in season
  // for a short meal, then move on to rest and digest elsewhere (which is how they spread the
  // seeds: seedTravel 'bird', decision 0027). No food economy: the meal feeds no population.
  if (profile.fruit && !(a.fruitFed > a.age) && simRandom() < 0.55) {
    if (fruitAt(wl.game, i) && a.ateFruitAt !== tileKey(a)) { fruitMeal(wl, a); return true; }
    const j = nearby(wl, a, j => j !== i && fruitAt(wl.game, j) && canLand(w, j, def), 9, 1);
    if (j >= 0) { flyTo(a, w, j, 'fruit'); return true; }
  }
  if (profile.ground && roll < 0.68) {
    if (forageTile(w, i) && suit[i] > 0.03) {
      // Short hops between adjacent feeding spots, with a pecking pause at the end.
      const j = nearby(wl, a, j => j !== i && forageTile(w, j) && suit[j] > 0.03, 1);
      // (one pecking pause per spot, then on to the next)
      if (j >= 0 && (a.foragedAt === tileKey(a) || simRandom() < 0.55) && wl.pathTo(a, k => k === j, 12, null, k => forageTile(w, k))) {
        a.flying = false; a.alt = 0; a.birdGround = true; a.birdGoal = { kind: 'forage', i: j }; return true;
      }
      if (a.foragedAt !== tileKey(a)) { hold(wl, a, 'forage'); return true; }
    }
    const j = nearby(wl, a, j => j !== i && forageTile(w, j) && suit[j] > 0.05, 5, 2);
    if (j >= 0) { flyTo(a, w, j, 'forage'); return true; }
  }
  if (profile.trunk && roll < 0.72) {
    // Woodpeckers work over the trunks of big trees, a few trees apart (pileateds dig for ants)
    if (trunkTile(w, i) && a.foragedAt !== tileKey(a)) { hold(wl, a, 'trunk', undefined, null, a.clingSide); a.foragedAt = tileKey(a); return true; }
    const j = nearby(wl, a, j => j !== i && trunkTile(w, j) && suit[j] > 0.03, 8, 2);
    if (j >= 0) {
      const side = simRandom() * Math.PI * 2, at = trunkSide(w, j, side);
      if (at) { a.clingSide = side; flyTo(a, w, j, 'trunk', at[0], at[1]); return true; }
    }
  }
  if (profile.perch && roll < 0.9) {
    // A spell or two in a tree, then on to another a few trees away, not the next trunk over.
    if (perchTile(w, i) && (a.perchedAt !== tileKey(a) || simRandom() < 0.5)) { hold(wl, a, simRandom() < 0.4 ? 'preen' : 'perch'); return true; }
    const j = nearby(wl, a, j => j !== i && perchTile(w, j) && suit[j] > 0.03, 8, 3);
    if (j >= 0) { flyTo(a, w, j, 'perch'); return true; }
  }
  if (profile.social && roll >= 0.9) {
    const j = nearby(wl, a, j => j !== i && !w.fire[j] && canLand(w, j, def) && suit[j] > 0.08, 6);
    if (j >= 0) {
      let n = 0;
      for (const b of wl.agents) if (b.sp === a.sp && !b.leaving && (b.state === 'idle' || b.state === 'bird') &&
        (b.x - a.x) ** 2 + (b.y - a.y) ** 2 < 16 && n++ < 6) {
        flyTo(b, w, j, profile.perch && perchTile(w, j) ? 'perch' : 'rest', j % w.w + 0.25 + simRandom() * 0.5, (j / w.w | 0) + 0.25 + simRandom() * 0.5);
      }
      return a.state === 'fly';
    }
  }
  return false;
}

// A few fruits plucked, then off: a short meal (2.5 to 4.5 sim-days, a few seconds at watch pace),
// and a while before it looks for fruit again.
function fruitMeal(wl, a) {
  hold(wl, a, 'fruit', 2.5 + simRandom() * 2);
  a.ateFruitAt = tileKey(a);
}
export function birdArrive(wl, a) {
  const goal = a.birdGoal;
  if (!goal) return;
  a.birdGoal = null;
  const w = wl.game.world, i = w.idx(Math.floor(a.x), Math.floor(a.y)), def = wl.game.catalog.animals[a.sp];
  if (!w.inb(Math.floor(a.x), Math.floor(a.y)) || !canLand(w, i, def) || w.fire[i]) return;
  if (goal.kind === 'forage' && !forageTile(w, i) || goal.kind === 'perch' && !perchTile(w, i) ||
    goal.kind === 'nest' && !nestTile(w, i, birdProfile(def, wl.game.catalog), def)) return;
  if (goal.kind === 'bathe' && !bathValid(w, a, goal.water)) return;
  if (goal.kind === 'trunk' && !trunkTile(w, i)) return;
  if (goal.kind === 'fruit') { if (fruitAt(wl.game, i)) fruitMeal(wl, a); return; }
  if (goal.kind === 'gather') { gatherArrive(wl, a, goal); return; } // (a twig or food for the nest: bird-nests.js)
  if (goal.kind === 'nest' && nestArrive(wl, a, goal)) return;
  if (goal.kind === 'brood') { broodArrive(wl, a); return; } // (a duck with her ducklings: bird-nests.js)
  hold(wl, a, goal.kind, undefined, goal.water, a.clingSide);
}
export function birdUpdate(wl, a, def, dt) {
  const w = wl.game.world, i = w.idx(Math.floor(a.x), Math.floor(a.y)), b = a.bird;
  if (!b) { a.state = 'idle'; a.wait = 0.5; return; }
  a.birdAlertCheck = (a.birdAlertCheck || 0) - dt;
  if (a.birdAlertCheck <= 0) { a.birdAlertCheck = 0.3; if (birdAlarm(wl, a, def)) return; }
  b.t -= dt;
  const diet = preyFor(def, wl.game);
  // A hungry vulture keeps watch for a carcass (and for other vultures going down to one), from
  // the soar or a perch alike, and sets off as soon as it sees one.
  if (!diet && def.soar && b.carcass == null && a.hunger >= 3 && (b.scan = (b.scan || 0) - dt) <= 0) {
    b.scan = 0.5;
    const was = a.bird;
    if (scavenge(wl, a, def)) { if (a.bird === was) a.bird = null; return; }
  }
  if (b.kind === 'soar') {
    if (b.carcass != null && !w.fire[i]) { circleDownStep(wl, a, def, b, dt); return; }
    if (w.fire[i] || b.t <= 0) { a.bird = null; a.state = 'idle'; a.wait = 0; return; }
    // A hungry hawk hunts from up here: it watches the ground below and stoops on what it sees,
    // and moves on before long if nothing shows.
    // (an eagle soaring by flight style, not a hunter from the soar: def.soar, ends it to go about
    // its usual hunting or fishing)
    if (!def.soar && diet && a.hunger >= huntHunger(def)) { a.bird = null; a.state = 'idle'; a.wait = 0; return; }
    if (diet && a.hunger >= huntHunger(def)) {
      if (!b.hunting) { b.hunting = true; b.t = Math.min(b.t, 8 + simRandom() * 6); } // (a hunting soar: a few wide circles, decision 0060)
      if ((b.scan = (b.scan || 0) - dt) <= 0) { b.scan = 0.3; if (wl.paced() && wl.startHunt(a, def, diet, 7)) return; }
    }
    soarStep(wl, a, def, b, dt);
    return;
  }
  const invalid = w.fire[i] || (b.kind === 'perch' || b.kind === 'preen') && !perchTile(w, i) ||
    b.kind === 'forage' && !forageTile(w, i) || b.kind === 'nest' && !nestTile(w, i, birdProfile(def, wl.game.catalog), def) ||
    b.kind === 'bathe' && !bathValid(w, a, b.water) || b.kind === 'trunk' && !trunkTile(w, i) || b.kind === 'fruit' && !fruitAt(wl.game, i);
  // (hitching up the trunk as it works, a little at a time)
  if (b.kind === 'trunk' && simRandom() < dt * 0.8) b.h = Math.min(0.42, b.h + 0.02 + simRandom() * 0.03);
  if (b.kind === 'fruit' && b.t <= 0) a.fruitFed = a.age + 2 + simRandom() * 4;
  if (b.kind === 'gather' && !invalid && b.t <= 0 && gatherDone(wl, a)) return; // (back to the nest with it)
  if (b.kind === 'nest' && nestStayOver(wl, a)) b.t = 0;
  if (invalid || b.t <= 0) { a.bird = null; a.state = 'idle'; a.wait = invalid ? 0 : 0.3 + simRandom() * 0.5; }
}
