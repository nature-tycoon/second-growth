// How an animal is drawn eating (decision 0043). Drawing only: it reads the feeding states the
// simulation already has (forage meals, carcass feeds, fruit meals) and never changes them, so
// there is one eating style per kind of food rather than one per species:
//   crop   grass, seeds, insects, fruit and dung on the ground: head down, nodding as it bites;
//   browse a shrub (head level) or a tree (head reaching up), tugging as it strips;
//   tear   a carcass: head down, pulling back hard every so often;
//   snap   fish: a quick dart forward at plankton or a catch, nose-down at algae, coral, sponge or seagrass.
// Fruit and leaf meals of monkeys and apes are the hand-to-mouth pose (actors.js, eatPose).
// Fruit birds in a fruiting crown (bird-behavior.js 'fruit'), by their `eatsFruit` trait: fruitHead.
import { trait } from '../data/animal-kinds.js';
const UNDER = new Set(['algae', 'coral', 'sponge', 'seagrass', 'sediment']);
// Animals with no meal of their own in the simulation that are drawn nibbling now and then
// while they stand, as grazers are (`idleEat` 'nibble', js/data/animal-kinds.js): tortoises and
// pond turtles on plants, ostriches and ground hornbills picking at the ground, beavers on stems
// at the bank, ducks dabbling.
export const nibbles = (def, a) => trait(def, 'idleEat') === 'nibble' && !def.reef && !a.flying;

// A dabbling duck afloat (trait dabbles) tipping up to feed: 1 while it is up-ended, head and
// front under and tail in the air, else 0. Every 11 to 17 seconds (by the bird), for about three.
export function dabbleTip(def, a, time) {
  if (!trait(def, 'dabbles') || a.alertT > 0) return 0;
  const period = 11 + (a.id % 7);
  return ((time + a.id * 3.7) % period) < 3 ? 1 : 0;
}

// The head's target (1 down, 0 level, below 0 up) for an animal at a meal, or null when it isn't
// eating. `w` is the world (to tell a browsed shrub from a tree).
export function mealHead(a, w, time) {
  const bite = Math.sin(time * 6 + a.id * 1.3);
  if (a.prey && a.move === 'fly' && (a.state === 'feed' || a.state === 'carry' && a.carry?.phase === 'mantle')) return a.prey.gulp && a.state === 'feed' ? gulpHead(a, time) : pluckHead(a, time);
  if (a.state === 'feed') return 0.85 + 0.15 * bite - (Math.sin(time * 1.7 + a.id) > 0.85 ? 0.35 : 0);
  // cropping and browsing: the head stays down and chews, a slow small nod (about 0.4 Hz), not a bob
  // every second (Cole, 2026-11-22: deer and elk heads down)
  const chew = Math.sin(time * 2.5 + a.id * 1.3);
  if (a.state === 'stash' && a.acorn) return stashHead(a, time);
  if (a.state !== 'forage' || !a.forage || a.forage.food === 'cleaned') return null;
  const { food, i } = a.forage;
  if (food === 'browse' || food === 'leaves') {
    const shrub = w.shrub[i] && w.shrubG[i] > 0.3;
    return (shrub ? 0.25 : -0.45) + 0.08 * Math.max(0, chew);
  }
  return a.flying ? 1 : 0.94 + 0.06 * chew;
}

// A raptor or owl at a catch it holds in its feet (sim/bird-behavior.js carryCatch: on the ground
// where it fell, or on its perch), mantled over it (actors-fly.js mantlePose): it grips and bends
// down to it, then plucks a beakful away with a sharp upward tug (pluckTug: the moment a puff of
// feathers or fur flies, scene.js) about every PLUCK seconds, and every so often lifts its head to
// look round, as a hawk on a kill does. Mantling just after the strike it mostly watches.
const PLUCK = 1.7, LOOK = 9;
export function pluckTug(a, time) {
  const t = time + a.id * 2.3;
  if ((t % LOOK) < 1.3 || a.state !== 'feed' || a.prey?.gulp) return false;
  const u = (t / PLUCK) % 1;
  return u > 0.55 && u < 0.7;
}
function pluckHead(a, time) {
  const t = time + a.id * 2.3;
  if ((t % LOOK) < 1.3 || a.state !== 'feed') return -0.15 + 0.1 * Math.sin(t * 2.2); // (looking round)
  const u = (t / PLUCK) % 1;
  return u < 0.55 ? 0.95 + 0.05 * Math.sin(t * 14) : u < 0.7 ? 0.25 : 0.25 + 0.7 * (u - 0.7) / 0.3;
}

// An owl swallowing light prey whole (sim/bird-behavior.js gulps; a.prey.gulp): drawn by how far
// through its meal it is (gulpU, 0 to 1), so the catch is gone just as the meal ends. It grips and
// bends to it (to GRIP), picks it up head first and throws its head back two or three times to work
// it down (to TOSS), then a last gulp with its head up and a shake, and looks up. No plucking, no
// feathers or fur (pluckTug). The catch is drawn hanging from its bill (actors-common.js drawCatch).
export const GULP_GRIP = 0.3, GULP_TOSS = 0.85;
export const gulpU = a => a.state === 'feed' && a.prey?.T > 0 ? Math.min(1, Math.max(0, 1 - a.feedT / a.prey.T)) : 0;
export const gulpTosses = a => 2 + (a.id % 2);
function gulpHead(a, time) {
  const u = gulpU(a);
  if (u < GULP_GRIP) return 0.85 + 0.08 * Math.sin(time * 9 + a.id); // (gripping, bent to it)
  if (u < GULP_TOSS) {
    const f = ((u - GULP_GRIP) / (GULP_TOSS - GULP_GRIP) * gulpTosses(a)) % 1;
    return f < 0.3 ? 0.1 - 0.8 * f / 0.3 : f < 0.5 ? -0.7 : -0.7 + 0.8 * (f - 0.5) / 0.5; // (a toss: up fast, a beat, down to level)
  }
  return u < 0.97 ? -0.45 + 0.06 * Math.sin(time * 30) : 0; // (the gulp: head up, a shake)
}

// A long-necked wader's strike and swallow (a sculpted heron, rig.sneck): the bill shoots down, comes up with the catch held across it,
// tosses it round head first and works it down. The simulation's meal is over in a second or less, so the drawing keeps its own clock
// (st.swallow, real seconds) and plays on while the bird stands still. Returns the head slot (1 the bill's tip at the water, reach scales
// it; -1 the neck stretched up, -2 the bill thrown up too), or null when it has nothing to swallow.
export const SWALLOW = { hit: 0.14, up: 0.36, held: 1.0, tossed: 1.45, down: 2.1, end: 2.6 };
const ease = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
export function swallowHead(st, a, dt, still, reach) {
  if (a.state === 'feed' && a.prey && a.prey.id + a.fishFed !== st.swallow?.of) st.swallow = { of: a.prey.id + a.fishFed, prey: { ...a.prey }, t: 0, from: st.graze };
  const c = st.swallow;
  if (!c || c.t >= SWALLOW.end) return null;
  c.t = still ? c.t + dt : SWALLOW.end;
  const { hit, up, held, tossed, down, end } = SWALLOW, t = c.t;
  if (t < hit) return c.from + (reach - c.from) * Math.min(1, t / hit) ** 2;
  if (t < held) return reach + (-0.25 - reach) * ease(up, up + 0.45, t);
  if (t < tossed) return -0.25 - 1.6 * ease(held, held + 0.25, t);
  return t < down ? -1.85 + 0.15 * Math.sin((t - tossed) * 14) : -1.85 * (1 - ease(down, end, t));
}

// A jay or squirrel at an acorn (sim/acorn-caching.js, state 'stash'): picking one up, head down,
// then up with it for the last part; burying it, a jay hammering it in with blows of its bill, a
// squirrel scrabbling a hole fast, then patting it over, slower.
function stashHead(a, time) {
  const c = a.acorn, u = c.T > 0 ? 1 - c.t / c.T : 1;
  if (c.phase === 'pick') return u < 0.6 ? 0.9 + 0.1 * Math.sin(time * 8 + a.id) : 0;
  if (a.move === 'fly') return Math.sin(time * 9 + a.id) > 0 ? 1 : 0.5;
  return u < 0.6 ? 0.92 + 0.08 * Math.sin(time * 14 + a.id) : Math.sin(time * 5 + a.id) > 0 ? 1 : 0.75;
}

// The head of a fruit bird at its meal in a crown (1 down, 0 level, below 0 up), by how it eats:
//   toss  a toucan or hornbill reaches out and down for a fruit, plucks it with a tug, then
//         throws its head back to toss it down its throat;
//   chew  a parrot bites at the fruit with its head low, chewing, and looks up now and then;
//   peck  a bulbul pecks berries off one after another, gulping each.
export function fruitHead(def, a, time) {
  const style = trait(def, 'eatsFruit'), t = time + a.id * 1.37;
  if (style === 'toss') {
    const u = (t / 2.6) % 1; // (about one fruit every two or three seconds)
    return u < 0.45 ? 0.55 + 0.2 * Math.sin(u * 40) * (u > 0.3 ? 1 : 0.3) : u < 0.6 ? 0.35 : u < 0.75 ? -0.7 : 0;
  }
  if (style === 'chew') return Math.sin(t * 0.6) > 0.8 ? 0 : 0.55 + 0.1 * Math.sin(t * 9);
  return Math.sin(t * 2.2) > 0.2 ? 0.85 : Math.sin(t * 1.1) > 0.6 ? -0.25 : 0.1;
}

// A seabird's plunge or swoop at the sea (sim/fishing.js, the 'dive' and 'dip' styles): 0 to 1, how
// far into it it is (1 through the time it is under or touching the surface), or 0. Also a river
// bird's dive after a fish it takes in its bill (trait billFisher).
export function seaPlunge(a, def) {
  if (trait(def, 'billFisher')) return a.state === 'hunt' || a.state === 'fish' && a.fishing?.phase === 'dive' ? a.stoop || 0 : 0; // ('hunt': on Challenging it goes after the drawn fish)
  if (a.state !== 'fish' || !def.behavior.fishing?.sea) return 0;
  const ph = a.fishing?.phase;
  return ph === 'dive' ? a.stoop || 0 : ph === 'under' || ph === 'touch' ? 1 : 0;
}

// A fish's snap at its food: how far forward it darts (0 to 1 of the reach) and how far its nose
// tips down, or null when it isn't feeding. River fish have no meals in the simulation; drawn idle,
// they pick at drifting food every so often.
export function fishSnap(a, def, time) {
  const food = a.state === 'forage' ? a.forage?.food : a.state === 'feed' ? 'prey' : null; // (a hunting fish at its catch)
  const drift = !food && !def.reef && a.state === 'idle';
  if (!food && !drift || food === 'starfish' || food === 'cleaning' || food === 'cleaned') return null;
  const pulse = Math.max(0, Math.sin(time * (drift ? 0.7 : 1.6) + a.id * 2.7));
  const dart = pulse ** 10;
  return { dart, nose: UNDER.has(food) ? 0.35 + 0.15 * dart : 0.1 * dart };
}
