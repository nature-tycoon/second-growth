// Everyday wildlife behaviour on top of the population rules: predators prowl, stalk, rush and
// feed at a kill, prey keep watch and bolt, scavengers gather at carcasses, the young play, and
// neighbours greet or spar. All of it draws simRandom() (the wildlife stream), never game.rng, and the catch roll still
// happens once, on contact. Shared carcass meals also satisfy hunger, using the same food-stress rules.

import { clamp, isWater, DAYS_PER_YEAR, lifeAge, F, T } from '../config.js';
import { preyFor, isMale, isMaleVariant } from '../data/animals.js';
import { hardAntlers } from '../data/antler-year.js';
import { facePoint, animalRadius } from './animal-positioning.js';
import { passable, canLand, overWater } from './animal-terrain.js';
import { inRiver } from './animals.js';
import { followCervid } from './cervid-groups.js';
import { travelSpeed } from './climb-pace.js';
import { preyCover } from './ecological-pressure.js';
import { birdAlarm, soar, circleDown } from './bird-behavior.js';
import { activityProfileFor } from '../data/animal-activity.js';
import { dormancySeason } from '../data/animal-dormancy.js';
import { territorialRivals } from '../data/animal-territories.js';
import { territoryArrive } from './animal-territory.js';
import { wakeDormant } from './animal-dormancy.js';
import { drinkEvery } from './home-range.js';
import { markRisk } from './predation-risk.js';
import { inWood, settleBody } from './ground-obstacles.js';
import { baskBolt } from './turtle-bask.js';
import { trait } from '../data/animal-kinds.js';
import { simRandom } from './sim-random.js';
import { rememberKill, travels, goRound } from './hunter-rounds.js';
import { insideNest } from './bird-nests.js';
import { swoopStep, breakOff } from './raptor-swoop.js';

// How each kind of hunter closes in (decision 0026). approach, creep and sprint are multiples of its
// usual speed; it creeps once inside `near` tiles and rushes once inside `rush` tiles. The rest is
// the run itself: `accel` how many of those multiples it gains in a day, `turn` how many radians a
// day it can swing its line, `stamina` days of flat-out running in it (a miss costs a share),
// `patience` days it keeps on without gaining before it lets the prey go. `closeIn`: how much
// nearer than `rush` a stalker still unseen creeps in full cover before it charges. `hidden`: how
// well it is hidden lying still (idle, or waiting for prey to come in), as `hide` below.
// `pounce`: the hunt ends in a leap onto the prey (pounceFor): from how many tiles off, how high
// the arc is in body lengths, how much faster than its sprint it flies, and for canines only prey
// up to `kg` (a fox or coyote mousing).
const STYLES = {
  // cats slink in low, freeze when the prey looks up, then charge a short way and spring
  stalk: { approach: 1, near: 5, creep: 0.6, rush: 3, sprint: 2.4, accel: 10, turn: 12, stamina: 2.8, patience: 1, closeIn: 0.5, pounce: { from: 1.4, arc: 0.3, fast: 1.5 } },
  // dogs and hyenas trot in, then run it down: slower off the mark, but they keep going
  chase: { approach: 1.15, near: 0, creep: 1.15, rush: 4.5, sprint: 2.1, accel: 6, turn: 9, stamina: 4.5, patience: 2.5, pounce: { from: 1.3, arc: 0.75, fast: 1.2, kg: 4 } },
  // snakes lie in wait: they mark prey that comes within a few tiles (`reach`, the furthest a hunt
  // starts) and keep still, only turning to face it, until it is in striking range; then a short,
  // very fast lunge, and if that misses it lets the prey go (a prey that walks off is let go too)
  strike: { approach: 0, near: 3.5, creep: 0, rush: 1.6, sprint: 6, accel: 90, turn: 25, stamina: 0.6, patience: 0.25, reach: 3.5, hidden: 0.7 },
  // crocodiles and monitors inch closer, then lunge
  ambush: { approach: 0.8, near: 4, creep: 0.5, rush: 1.5, sprint: 3.2, accel: 24, turn: 8, stamina: 1.2, patience: 0.5 },
  // raptors and fishing birds circle, then dive (a missed dive climbs and circles again): raptor-swoop.js
  stoop: { approach: 1.2, near: 0, rush: 2.2, stamina: 2 },
  // stalk on foot, then strike
  wade: { approach: 0.65, near: 4, creep: 0.35, rush: 1.15, sprint: 1.8, grounded: true, accel: 10, turn: 10, stamina: 0.8, patience: 0.4, closeIn: 0.3 },
  // otters, bears and the rest
  pursue: { approach: 1, near: 0, creep: 1, rush: 2.5, sprint: 1.9, accel: 8, turn: 10, stamina: 2, patience: 0.8 },
};
const KIND_STYLE = { feline: 'stalk', canine: 'chase', hyena: 'chase', snake: 'strike', caiman: 'ambush', monitor: 'ambush' };
// a long stalk, then a short, flat-out sprint from further away: the fastest start, and the shortest wind
// (and no spring at the end: a low lunge to slap the prey's hind leg out from under it and grab)
const CHEETAH = { ...STYLES.stalk, near: 8, rush: 5.5, sprint: 3.4, accel: 16, turn: 14, stamina: 2, patience: 0.5, closeIn: 0, pounce: { from: 0.9, arc: 0.06, fast: 1.25 } };
const BLACKTIP = { ...STYLES.chase, rush: 6, sprint: 2.6, pounce: null }; // charges a surface fish from well back, and keeps it up across the flats
// The long stalk (trait stalker): low from the moment it sees prey, slower, from cover to cover; it is
// made out or thinks better of it more often than not (patience below), and has one short rush in it.
const PATIENT = { ...STYLES.stalk, near: 9, creep: 0.45, rush: 2.8, stamina: 1.8, closeIn: 0.35, once: true, grab: 0.68, patient: true };
const patients = new Map();
function patientStyle(k) {
  if (!patients.has(k)) patients.set(k, { ...PATIENT, near: PATIENT.near * k, rush: PATIENT.rush * k });
  return patients.get(k);
}
export function huntStyle(def) {
  const k = trait(def, 'stalker');
  if (k) return patientStyle(k);
  if (def.behavior?.hunt === 'wade') return STYLES.wade;
  if (def.key === 'cheetah') return CHEETAH;
  if (def.key === 'blacktip') return BLACKTIP;
  if (def.move === 'fly') return STYLES.stoop;
  return STYLES[KIND_STYLE[def.sprite.kind]] || STYLES.pursue;
}

// Whether it hunts on the wing (raptor-swoop.js) rather than on foot.
export const onTheWing = def => def.move === 'fly' && !huntStyle(def).grounded;

// The leap this hunter ends a chase with, or null: cats on anything, foxes and coyotes on small prey
// (a high mousing arc). Wolves, wild dogs and hyenas run prey down and grab it (huntStep's lunge).
const POUNCE_KINDS = new Set(['feline', 'canine']);
function pounceFor(wl, def, S, b) {
  const P = S.pounce;
  if (trait(def, 'mouser')) return null; // its spring comes straight from listening and creeping
  if (!P || def.move !== 'ground' || !POUNCE_KINDS.has(def.sprite.kind)) return null;
  return P.kg && (wl.game.catalog.animals[b.sp]?.kg ?? 0) > P.kg ? null : P; // (small prey often has no kg)
}

export function canHuntPrey(wl, a, def, prey) {
  if (a.state === 'dormant' || prey.state === 'dormant' || prey.leaving || (def.move !== 'fly' || huntStyle(def).grounded) && (prey.flying || prey.alt > 0.2)) return false;
  if (prey.move === 'fly' && huntStyle(def).patient && !prey.birdGround) return false;
  if (tooBigToKill(def, wl.game.catalog.animals[prey.sp], prey)) return false;
  if (!huntStyle(def).grounded) return true;
  const w = wl.game.world, x = Math.floor(prey.x), y = Math.floor(prey.y);
  if (!w.inb(x, y) || a.flying || a.alt > 0.2) return false;
  // A bird on foot can spear shoreline prey, but cannot walk across a deep pool.
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++)
    if (w.inb(x + dx, y + dy) && canLand(w, w.idx(x + dx, y + dy), def)) return true;
  return false;
}

// A bird of prey kills only the young of prey more than BIG_KILL times its own weight (both by
// adult `kg`): a crested serpent eagle (1.5 kg) takes small snakes and young lizards, never a grown
// reticulated python or water monitor. Before 2026-12-12 serpent eagles killed 8-15 adult pythons
// and 13-27 adult monitors in 15 years on Sumatra, so pythons, which breed only in pairs, rarely held
// on. Prey without a kg (most small prey) is never too big.
const BIG_KILL = 3;
const tooBigToKill = (def, preyDef, prey) => def.move === 'fly' && def.kg > 0 && preyDef?.kg > BIG_KILL * def.kg && !young(prey, preyDef);

// Pack hunters bring their companions along on a hunt, and share the kill.
const PACK = new Set(['lion', 'hyena', 'coyote', 'giantotter']);
// Species that come in to a carcass someone else killed.
const SCAVENGERS = new Set(['vulture', 'hyena', 'coyote', 'monitor', 'eagle', 'raccoon', 'opossum', 'fox', 'coati']);
// Kinds whose rivals square up head to head (only males, where the species has a male look).

const byId = (wl, id) => id == null ? null : (wl.ids ? wl.ids.get(id) : wl.agents.find(o => o.id === id)) || null;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const young = (a, def) => !!a.juvenile || def.mature > 0 && lifeAge(a) < def.mature * DAYS_PER_YEAR;
const ashore = def => !def.reef && (def.move === 'ground' || def.move === 'semi' || def.move === 'tree');

// Which species hunt each species on this map (Challenging adds a few, so it's rebuilt on a change).
function predatorsOf(wl, sp) {
  const eco = !!wl.game.diff.ecology;
  if (!wl.preds || wl.preds.eco !== eco || wl.preds.n !== wl.game.catalog.animals.length) {
    const sets = wl.game.catalog.animals.map(() => null);
    for (const d of wl.game.catalog.animals) for (const k of preyFor(d, wl.game) || []) if (wl.game.catalog.animal[k]) (sets[wl.game.catalog.animal[k].index] ||= new Set()).add(d.index);
    // (and each as a flag per species, for watch's scan of every animal: a typed lookup, not a set's)
    const masks = sets.map(set => { if (!set) return null; const m = new Uint8Array(sets.length); for (const k of set) m[k] = 1; return m; });
    // Flag 2 is caution only. Keep it out of the real predator sets used by hunts and escapes.
    const animals = wl.game.catalog.animals;
    const large = animals.filter(d => d.move === 'ground' && !d.reef && preyFor(d, wl.game)?.length);
    for (const d of animals) {
      if (d.reef || d.move !== 'ground' && d.move !== 'tree' || d.group !== 'Mammals' || !(d.sprite.len <= 22)) continue;
      for (const hunter of large) if (hunter.sprite.len >= 1.5 * d.sprite.len && !sets[d.index]?.has(hunter.index)) {
        (masks[d.index] ||= new Uint8Array(sets.length))[hunter.index] = 2;
      }
    }
    wl.preds = { eco, n: wl.game.catalog.animals.length, sets, masks };
  }
  return wl.preds.sets[sp];
}
// Watch flags by species index (null where there's nothing to watch).
function predatorMask(wl, sp) { predatorsOf(wl, sp); return wl.preds.masks[sp]; }

// ---------------------------------------------------------------- hunting
// Immediate danger and an ongoing meal take priority over starting another hunt.
export const canStartHunt = a => a.state !== 'dormant' && !a.leaving && !a.fromFire && a.state !== 'hunt' &&
  a.state !== 'feed' && a.state !== 'forage' && (a.state !== 'flee' || a.play);

export function beginHunt(wl, a, def, b) {
  a.hunt = { phase: 'approach', age0: a.age, life0: lifeAge(a) }; a.gulp = null;
  if (huntStyle(def).patient) a.hunt.patient = trait(def, 'stalker');
  if (trait(def, 'mouser') && trait(wl.game.catalog.animals[b.sp], 'mousePrey')) {
    a.hunt.mousing = true; a.hunt.hide = 0.65;
    return; // listen alone, without flankers
  }
  if (!PACK.has(def.key)) return;
  let remaining = def.behavior?.partners ?? 3;
  // the rest of the pride or pack nearby joins in, fanning out to either side
  let side = 1;
  for (const o of wl.agents) {
    if (remaining <= 0) break;
    if (o === a || o.sp !== a.sp || !canStartHunt(o) || o.state !== 'idle' || young(o, def) || dist(o, a) > 7) continue;
    o.state = 'hunt'; o.target = b.id; o.huntTime = a.huntTime; o.path = null; o.assist = true;
    o.hunt = { phase: 'approach', age0: o.age, life0: lifeAge(o), flank: side * (1.1 + simRandom() * 0.8) };
    side = -side; remaining--;
  }
}

// A hunt takes several days of the animals' clock. At watch pace that is hardly any time on the
// calendar, so the hunter would be free to try again far more often in a season and eat its prey
// out: until the calendar has caught up with the hunt it starts no other (huntFree, in lifeAge days;
// 0021). At the other speeds the two clocks agree and it is free at once.
export const huntSpent = a => lifeAge(a) < (a.huntFree || 0) - 1e-6;
export function endHunt(a) {
  // (a stalk given up before the rush took nothing: it holds up no other hunt but its own kind's, stalkAfter)
  if (a.hunt?.age0 != null && !(a.hunt.patient && !a.hunt.rushed)) a.huntFree = a.hunt.life0 + a.age - a.hunt.age0;
  if (a.hunt?.mousing) a.stalkAfter = a.age + 1;
  if (a.hunt?.patient) a.stalkAfter = a.age + (STALK.rest[0] + simRandom() * (STALK.rest[1] - STALK.rest[0])) * (a.hunt.patient < 1 ? 0.36 : 1);
  a.hunt = null; a.assist = false; a.run = null; a.stoop = 0;
}

// One step of a hunt (decision 0026): one continuous run from the approach to a catch, or to the
// hunter letting the prey go. On the ground it keeps a speed and a heading of its own, gaining or
// losing pace no faster than `accel` and swinging its line no faster than `turn`, so it never jumps
// from a stalk to a sprint or stops dead. Returns true when it reaches its prey (the caller rolls
// the catch).
export function huntStep(wl, a, def, b, sp) {
  const S = huntStyle(def), H = a.hunt || (a.hunt = { phase: 'approach' });
  const d = dist(a, b), t = dt(sp, def);
  H.stamina ??= S.stamina;
  // which way the prey is going and how fast (smoothed), so a chase can aim ahead of it
  if (H.bx != null && t > 0) { const k = 1 - Math.exp(-t * 6); H.vx += ((b.x - H.bx) / t - H.vx) * k; H.vy += ((b.y - H.by) / t - H.vy) * k; }
  else { H.vx = 0; H.vy = 0; }
  H.bx = b.x; H.by = b.y;
  if (onTheWing(def)) {
    // At watch pace a rodent has more chances to disappear into the grass during a pass.
    if (H.phase === 'approach' && d < S.rush + 1.4 && wl.lifePace < 1 && trait(wl.game.catalog.animals[b.sp], 'mousePrey')) {
      H.go ??= simRandom() < 2.2 * wl.lifePace;
      if (!H.go) return letGo(wl, a, def, b, sp);
    }
    return t > 0 && swoopStep(wl, a, def, b, S, H, t, sp);
  }
  if (H.phase === 'ease') return ease(wl, a, def, S, t, sp);
  if (H.stumble > 0) H.stumble -= t;
  if (H.leap) return leapStep(wl, a, def, b, H, t, sp);
  if (H.miss > 0) H.miss -= t; // (just after a miss the prey has jinked free: no second grab at once)
  const touch = !(H.miss > 0);
  if (S.grounded && d < 1.15 && touch) { a.run = 0; H.v = 0; return true; } // a long bill reaches into the shallows
  if (H.mousing) return mouseStep(wl, a, def, b, S, H, d, t, sp);
  if (d * d < 0.25 && touch && (!S.patient || H.rushed)) return true;
  // the prey has seen it and is running (from it or its pack)
  const fled = b.state === 'flee' && !(b.fleeDelay > 0) && (b.threat === a.id || byId(wl, b.threat)?.sp === a.sp);
  // a stalk the prey is drawing away from is given up early, not followed for days
  if (H.phase === 'approach') {
    if (H.best == null || d < H.best - 0.3) { H.best = d; H.since = 0; }
    else if ((H.since = (H.since || 0) + t) > 1.2) return letGo(wl, a, def, b, sp);
  }
  if (H.again > 0) H.again -= t; // (a second try gathers itself, and creeps or walks in, before it runs)
  // (a patient stalker always stalks first, however close the prey was when it saw it: whether this try
  // may end in a rush at all is settled there, `go` in patience)
  if (S.patient && H.phase === 'approach' && d < S.near) { H.phase = 'creep'; H.stalk = 0; H.d0 = d; }
  if (H.phase === 'approach' || H.phase === 'creep') {
    if (H.again > 0) { if (S.near && H.phase !== 'creep') { H.phase = 'creep'; H.stalk = 0; } }
    // close enough to charge (a stalker still unseen in cover creeps closer first), or seen and
    // still near enough to run it down, or a stalk running long: now or never
    else if (S.patient && H.phase === 'creep' ? wantsRush(a, b, S, H, d) : d < S.rush * (H.phase === 'creep' && !(b.alertT > 0) ? 1 - (H.cover || 0) * (S.closeIn || 0) : 1) || fled && d < S.rush * 1.8 && !S.patient ||
      (H.phase === 'creep' && a.huntTime < 0.3 && !S.patient)) startRush(wl, a, def, b, S, d);
    else if (fled) {
      if (H.patient && H.phase === 'creep' && b.threat === a.id) return watchEscape(a, H);
      return letGo(wl, a, def, b, sp);
    }
    else if (S.near && d < S.near && H.phase !== 'creep') {
      // a stalk takes the time it takes: the hunter doesn't give up halfway through one
      H.phase = 'creep'; H.stalk = 0; H.d0 = d;
      a.huntTime = Math.max(a.huntTime, S.creep ? (d - S.rush) / (def.speed * S.creep) + 2 : 2);
    }
  }
  // Stalking: it freezes whenever the prey looks up (an alert stare, decision 0006), and slips
  // from cover to cover (grass, brush) where there is any, which hides it from the prey (watch).
  let frozen = false;
  if (H.phase === 'creep' && S.patient) {
    frozen = patience(wl, a, def, b, S, H, d, t);
    if (frozen == null) return letGo(wl, a, def, b, sp);
    if ((H.coverT = (H.coverT || 0) - t) <= 0) stalkCover(wl, a, b, d, H);
    H.hide = Math.min(0.7, STALK.low + (S.near < PATIENT.near ? 0.24 : 0) + (H.cover || 0) * 0.5 + (frozen ? 0.2 : 0));
  } else if (H.phase === 'creep') {
    H.stalk = (H.stalk || 0) + t;
    frozen = b.alertT > 0 && b.state !== 'flee';
    if (frozen && H.stalk < 8) a.huntTime += t; // (the freeze doesn't count against the stalk)
    if ((H.coverT = (H.coverT || 0) - t) <= 0) stalkCover(wl, a, b, d, H);
    H.hide = S.hidden ?? Math.min(0.7, (H.cover || 0) + (frozen ? 0.3 : 0));
  } else H.hide = H.phase === 'approach' ? S.hidden || 0 : 0;
  let mul = H.phase === 'rush' ? S.sprint : H.phase === 'creep' ? S.creep : S.approach;
  if (H.phase === 'rush') {
    // The chase lasts as long as its wind (running flat out uses it up, easing off saves it) and
    // while it gains, or at least holds its ground: falling well behind, or a while with no gain, ends it.
    H.stamina -= t * (H.v || 0) / S.sprint;
    if (H.best == null || d < H.best - 0.05) { H.best = d; H.since = 0; } else H.since = (H.since || 0) + t;
    if (H.stamina <= 0 || H.since > S.patience || d > H.best + 2) return letGo(wl, a, def, b, sp);
    const P = pounceFor(wl, def, S, b);
    // (it springs only out of a burst of speed, at no more than twice the pace it runs: crept up
    // close it pounced at once from a walk, 3.6 times as fast in one frame, a jaguar 2026-11-24.
    // Started very close, it still pounces, capped the same way in startLeap. The cheetah's pounce
    // starts within 0.9 anyway: for it only the cap applies)
    if (P && touch && d < P.from && d > 0.55 && ((H.v || 0) >= S.sprint * P.fast / 2 || d < 0.9)) return startLeap(wl, a, def, b, S, P, H, d, t, sp);
    if (d < 1.2) mul *= 1.3; // (the last bound or lunge onto it)
    H.lunge = !P && d < 1.2 ? 1 - d / 1.2 : 0; // (a dog or hyena drives its head and forequarters in to grab)
  } else if (H.phase === 'creep') {
    // it keeps pace with prey wandering off, rather than creeping on as it draws away
    const away = (H.vx * (b.x - a.x) + H.vy * (b.y - a.y)) / Math.max(d, 0.01) / Math.max(0.01, def.speed);
    mul = frozen ? 0 : clamp(away + 0.15, S.creep, Math.max(S.creep, S.approach));
  }
  // pack members come in from the sides, then close
  let tx = b.x, ty = b.y;
  if (H.flank && H.phase !== 'rush' && d > 1.5) {
    const ux = (b.x - a.x) / d, uy = (b.y - a.y) / d;
    tx += -uy * H.flank; ty += ux * H.flank;
  }
  // a chase aims where the prey will be by the time it gets there, not where it is
  if (H.phase === 'rush' || fled) { const lead = Math.min(0.5, d / Math.max(0.5, (H.v || 0) * def.speed)); tx += H.vx * lead; ty += H.vy * lead; }
  // its pace eases toward what it wants, no faster than it can speed up (and slows twice as fast)
  H.v ??= Math.min(mul, 1);
  const rate = (mul < H.v ? 2 : 1) * S.accel * t;
  H.v += clamp(mul - H.v, -rate, rate);
  // and its line swings toward the prey (or the cover beside the way to it) at its turning rate,
  // easing off while it swings round
  const aim = Math.atan2(ty - a.y, tx - a.x) + (H.phase === 'creep' ? H.coverOff || 0 : 0);
  H.line ??= a.heading ?? aim;
  // (close in it turns faster for the grab, but not after a prey cutting to one side: it overshoots)
  const jinked = b.jink?.t > 0;
  const turn = S.turn * t * (d < 1.2 && !jinked ? 3 : 1);
  H.line = wrap(H.line + clamp(wrap(aim - H.line), -turn, turn));
  const step = sp * H.v * Math.max(0.3, Math.cos(wrap(aim - H.line)));
  a.run = H.v;
  // at arm's length it closes on the prey itself
  const close = touch && !jinked && d < step + 0.5;
  const gx = close ? b.x : a.x + Math.cos(H.line) * Math.max(step, 0.6), gy = close ? b.y : a.y + Math.sin(H.line) * Math.max(step, 0.6);
  if (S.grounded) {
    const w = wl.game.world, l = Math.hypot(gx - a.x, gy - a.y) || 1, s = Math.min(step, l);
    const nx = a.x + (gx - a.x) / l * s, ny = a.y + (gy - a.y) / l * s;
    if (!w.inb(Math.floor(nx), Math.floor(ny)) || !canLand(w, w.idx(Math.floor(nx), Math.floor(ny)), def)) return letGo(wl, a, def, b, sp);
    a.flying = false; a.alt = 0;
  }
  if (step > 1e-4) wl.stepToward(a, gx, gy, step); // (frozen, it holds still as it was: turning on the spot can swing its body into a trunk)
  return touch && (!S.patient || H.rushed) && (b.x - a.x) ** 2 + (b.y - a.y) ** 2 < 0.25;
}
// A sound in the grass. Trot within earshot, listen, take a few deliberate steps and
// commit to one landing point. A lost sound ends the hunt, never a chase or a second leap.
const MOUSE = { near: 2.45, creep: 0.53, from: 1.45, arc: 0.56, fast: 0.94 };
function mouseStep(wl, a, def, b, S, H, d, t, sp) {
  if (b.state === 'flee' || d < 0.56) return letGo(wl, a, def, b, sp);
  if (H.phase === 'approach' && d <= MOUSE.near) {
    H.phase = 'creep'; H.listen = 0.45 + simRandom() * 0.35;
    H.go = !(wl.lifePace < 1) || simRandom() < 3.4 * wl.lifePace;
    a.huntTime = 3.5;
  }
  const creeping = H.phase === 'creep';
  if (creeping) {
    H.hide = 0.7;
    if (d > MOUSE.near + 0.7) return letGo(wl, a, def, b, sp);
    if (H.listen > 0) H.listen -= t;
    else if (d <= MOUSE.from) {
      if (!H.go) return letGo(wl, a, def, b, sp);
      startRush(wl, a, def, b, S, d);
      return startLeap(wl, a, def, b, S, MOUSE, H, d, t, sp);
    }
  }
  const want = !creeping ? S.approach : H.listen > 0 ? 0 : MOUSE.creep;
  H.v ??= 0;
  a.run = H.v += clamp(want - H.v, -2 * S.accel * t, S.accel * t);
  if (H.v > 0) {
    const aim = Math.atan2(b.y - a.y, b.x - a.x);
    H.line ??= a.heading ?? aim;
    H.line = wrap(H.line + clamp(wrap(aim - H.line), -S.turn * t, S.turn * t));
    wl.stepToward(a, a.x + Math.cos(H.line), a.y + Math.sin(H.line), H.v * sp);
  }
  return false;
}

// The pounce: a short ballistic leap at where the prey will be when it lands. It moves only along
// the ground here (the drawing lifts it on its arc: actors.js reads H.leap). It lands on the prey,
// or just short of it: a hunter that comes down out of reach stumbles and runs on, or lets it go.
function startLeap(wl, a, def, b, S, P, H, d, t, sp) {
  const fast = def.speed * Math.min(S.sprint * P.fast, 2 * Math.max(H.v || 0, 1)), T0 = d / fast; // (never over twice the pace it springs from)
  let tx = b.x + H.vx * T0, ty = b.y + H.vy * T0;
  const L = Math.hypot(tx - a.x, ty - a.y), cap = P.from * 1.25;
  if (L > cap) { tx = a.x + (tx - a.x) / L * cap; ty = a.y + (ty - a.y) / L * cap; }
  const len = Math.min(L, cap);
  // (a slower leap goes lower, or it hangs in the air: from a creep it's a low spring)
  H.leap = { u: 0, T: Math.max(0.05, len / fast), len, tx, ty, arc: P.arc * fast / (def.speed * S.sprint * P.fast) };
  H.line = Math.atan2(ty - a.y, tx - a.x); H.lunge = 0;
  return leapStep(wl, a, def, b, H, t, sp);
}
function leapStep(wl, a, def, b, H, t, sp) {
  const L = H.leap, du = Math.min(1 - L.u, t / L.T);
  L.u += du;
  H.stamina -= t;
  a.run = H.v = Math.max(H.v || 0, 1);
  if (du > 0) wl.stepToward(a, L.tx, L.ty, L.len * du);
  const d2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  if (!H.mousing && d2 < 0.2 && L.u > 0.5) { H.leap = null; return true; } // (down on top of it)
  if (L.u < 1) return false;
  H.leap = null;
  if (d2 < 0.36) return true;
  // came down short or the prey jinked from under it: a stumble, then on after it or let it go
  H.stumble = 0.3;
  if (!pressOn(wl, a, def)) return letGo(wl, a, def, b, sp);
  return false;
}

// (sp is speed × dt, so the elapsed game time is sp / speed)
const dt = (sp, def) => sp / Math.max(0.01, def.speed);

// The cover a hunter stands in, as the prey sees it (0 out in the open).
const openCover = (w, o, a) => w.inb(Math.floor(o.x), Math.floor(o.y)) ? Math.min(1, preyCover(w, { sp: o.sp, x: o.x, y: o.y }, w.catalog.animals[a.sp]) * 2) : 0;

// Cover for a hunter at a point, 0 to 1: grass and brush, and for one that lives by the stalk the trunks
// and roots of the wood too.
function coverFor(w, a, pdef, x, y) {
  if (!w.inb(Math.floor(x), Math.floor(y))) return 0;
  const i = w.idx(Math.floor(x), Math.floor(y));
  const wood = trait(w.catalog.animals[a.sp], 'stalker') && w.tree[i] && w.treeG[i] > 0.4 ? 0.5 : 0;
  return Math.min(1, preyCover(w, { sp: a.sp, x, y }, pdef) * 2 + wood);
}

// The long stalk of a `patient` hunter (trait stalker), one step of the creep. The prey lifts its head
// now and then to look about, and the cat freezes until it goes back to feeding. At each look it may be
// made out, the likelier the closer and the more in the open: then the prey stares and bolts.
// Returns whether it is frozen, or null to give the stalk up.
// `go`: how often a stalk ends in a rush at all (the rest it watches from close by, finds no opening
// and leaves). That share, not the number of stalks, is what holds its kills per year (0026); at watch
// pace only the calendar's share of stalks may (lifePace, 0021), so the player sees more tries, not more kills.
const STALK = { low: 0.25, look: [0.8, 2.2], up: [0.4, 0.9], spot: 0.11, go: 1.5, watch: 1.5, days: 16, rest: [6, 12] };
// The catch is off. Stay low while the prey accelerates or takes wing.
function watchEscape(a, H) {
  a.run = H.v = 0;
  H.escape = 0.55;
  a.huntTime = Math.max(a.huntTime, 1);
  return false;
}
function patience(wl, a, def, b, S, H, d, t) {
  const small = S.near < PATIENT.near;
  H.go ??= simRandom() < (small ? 1.1 : STALK.go) * Math.min(1, wl.lifePace ?? 1);
  if (small && !H.stalk && d > S.rush + 1) {
    const w = wl.game.world, i = w.idx(Math.floor(a.x), Math.floor(a.y));
    if (w.distWoody[i] <= 1 && simRandom() < 0.35) H.sit = 1.2 + simRandom() * 1.8;
  }
  if (b.state === 'flee' || b.fromFire) return null;
  a.huntTime = Math.max(a.huntTime, 1); // (it ends by itself, not on the hunt's own clock)
  if (H.made) {
    // A second alarm must not keep the cat frozen indefinitely.
    if (b.alertT > 0 && (H.stare = (H.stare || 0) + t) < 2) return true;
    if (b.state === 'hunt') return null;
    bolt(wl, b, a, wl.game.catalog.animals[b.sp].speed * 1.9, 1.2);
    watchEscape(a, H);
    return true;
  }
  if (H.stalk > STALK.days || d > H.d0 + 4) return null;
  H.stalk = (H.stalk || 0) + t;
  if (H.sit > 0) { H.sit -= t; return true; }
  if (!(b.alertT > 0) && (H.look = (H.look ?? 1) - t) <= 0 && (b.state === 'idle' || b.state === 'forage') && !b.restPose) {
    H.look = STALK.look[0] + simRandom() * (STALK.look[1] - STALK.look[0]);
    b.alertT = STALK.up[0] + simRandom() * (STALK.up[1] - STALK.up[0]);
    if (b.state === 'idle') b.wait = Math.max(b.wait, b.alertT);
    if (simRandom() < STALK.spot * (1 - (H.hide || 0)) * clamp(1.6 - d / S.near, 0.2, 1.3)) { H.made = true; b.alertT += 1; if (b.state === 'idle') b.wait = b.alertT; facePoint(b, a.x, a.y); }
  }
  if (b.alertT > 0) return true;
  if (!H.go && d < S.rush + 1) { if ((H.held = (H.held || 0) + t) > STALK.watch) return null; return true; } // (no opening: it lies watching, then slips away)
  return false;
}
// Near enough for its one rush: from closer the better it is hidden, and at once if it has been made out.
const wantsRush = (a, b, S, H, d) => !!H.go && !(H.sit > 0) && (H.made ? d < S.rush * 1.3 : !(b.alertT > 0) && d < S.rush * (1 - (H.cover || 0) * S.closeIn));

// A stalker notices prey as it walks or rests, not only when it next decides what to do, so it never
// strolls past a herd it might hunt (updateVigilance, every fifth of a day).
function noticePrey(wl, a, def) {
  const listens = trait(def, 'mouser');
  if (!(listens || trait(def, 'stalker')) || a.juvenile || a.mom != null || a.drinkT > 0) return;
  const profile = def.behavior.activity || activityProfileFor(def);
  if (a.waterTrip || a.age < (a.stalkAfter || 0) || a.hunger < (listens ? profile.search : profile.hungry)) return goRound(wl, a, def);
  if (listens) {
    if ((a.state === 'walk' || a.state === 'idle') && !huntSpent(a))
      wl.startHunt(a, def, preyFor(def, wl.game), 7.5, b => trait(wl.game.catalog.animals[b.sp], 'mousePrey'));
    return;
  }
  // (nothing it can get at, or its last hunt not yet used up on the calendar, huntSpent: it keeps off them)
  if ((a.state === 'walk' || a.state === 'idle') && !wl.startHunt(a, def, preyFor(def, wl.game), huntStyle(def).near)) goRound(wl, a, def);
}

// How well a stalker can hide on its way in to prey, 0 (open short grass, bare ground) to 1 (tall
// grass, brush): the cover where the prey stands and one step back toward the hunter.
export function stalkCoverAt(w, a, b) {
  const pdef = w.catalog.animals[b.sp], d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
  const at = (x, y) => coverFor(w, a, pdef, x, y);
  return Math.max(at(b.x, b.y), at(b.x + (a.x - b.x) / d, b.y + (a.y - b.y) / d));
}

// Which way to creep: straight at the prey, or a little to one side where the grass or brush is
// thicker, so long as that still closes on it. Checked every quarter day, three spots ahead.
function stalkCover(wl, a, b, d, H) {
  const w = wl.game.world, base = Math.atan2(b.y - a.y, b.x - a.x), pdef = wl.game.catalog.animals[b.sp];
  const cover = (x, y) => coverFor(w, a, pdef, x, y);
  H.coverT = 0.25;
  H.cover = cover(a.x, a.y);
  let best = -1;
  for (const off of [0, 0.45, -0.45]) {
    const c = cover(a.x + Math.cos(base + off) * 1.2, a.y + Math.sin(base + off) * 1.2) - Math.abs(off) * 0.15 - (off === (H.coverOff || 0) ? 0 : 0.05);
    if (c > best) { best = c; H.coverOff = d > 2 ? off : 0; }
  }
}

function startRush(wl, a, def, b, S, d) {
  const H = a.hunt;
  H.rushed = true;
  H.surprise = H.phase === 'creep'; // (a stalker that crept in unseen: the prey is slower to react)
  H.phase = 'rush'; H.d0 = d; H.best = d; H.since = 0; H.hide = 0;
  H.t = H.stamina + 0.5;
  a.huntTime = Math.max(a.huntTime, H.t + 1);
  if (!a.assist) alarm(wl, a, def, b, H.t);
}

// A missed grab doesn't end the hunt: the prey jinks free, and the hunter, thrown off its stride,
// runs on after it while it has the wind (a raptor climbs and circles for another dive). Returns
// false when it has none left.
export function pressOn(wl, a, def) {
  const S = huntStyle(def), H = a.hunt;
  if (!H || !(S.stamina > 0) || S.once || H.mousing) return false; // (once: one rush, and it lets it go)
  H.stamina = (H.stamina ?? S.stamina) - S.stamina * 0.35;
  if (H.stamina <= S.stamina * 0.1) return false;
  H.miss = 0.3; H.best = null; H.since = 0;
  if (onTheWing(def)) H.phase = 'climb'; else { H.phase = 'rush'; H.v = (H.v || 0) * 0.4; }
  a.huntTime = Math.max(a.huntTime, H.stamina + 1.5);
  return true;
}

// The hunter lets this prey go, and for a few days would rather pick another (startHunt counts it as
// twice as far off). A running hunter slows to a stop rather than halting in one step.
export function huntCooldown(a, b) { a.huntCool = b.id; a.huntCoolUntil = a.age + 3 + simRandom() * 3; }
export function letGo(wl, a, def, b, sp) {
  huntCooldown(a, b);
  if (onTheWing(def)) return breakOff(wl, a, def) ? false : giveUp(wl, a);
  if (!(a.hunt?.v > 0.3)) return giveUp(wl, a);
  a.hunt.phase = 'ease';
  return ease(wl, a, def, huntStyle(def), dt(sp, def), sp);
}
function ease(wl, a, def, S, t, sp) {
  const H = a.hunt;
  H.v = Math.max(0, (H.v || 0) - S.accel * t);
  a.run = H.v;
  if (H.v < 0.25) return giveUp(wl, a);
  wl.stepToward(a, a.x + Math.cos(H.line) * 0.6, a.y + Math.sin(H.line) * 0.6, sp * H.v);
  return false;
}

// Out of breath: the hunt failed. Stand and recover; the prey keeps running.
export function giveUp(wl, a) {
  a.state = 'idle'; a.wait = 1.5 + simRandom() * 1.5;
  if (a.move === 'fly') a.flying = false;
  endHunt(a);
  return false;
}

// The rush is on: the target bolts a beat later at its own species' escape pace,
// and anything nearby the hunter would
// also take scatters away from it.
export function alarm(wl, pred, pdef, target, time) {
  const preySet = new Set((preyFor(pdef, wl.game) || []).map(k => wl.game.catalog.animal[k]?.index));
  for (const o of wl.agents) {
    if (o === pred || o.leaving || o.state === 'hunt' || o.state === 'dormant') continue;
    if (o.sp !== target.sp && !preySet.has(o.sp)) continue;
    if ((o.x - target.x) ** 2 + (o.y - target.y) ** 2 > 25) continue;
    const odef = wl.game.catalog.animals[o.sp];
    if (odef.reef || odef.move === 'swim') {
      o.forage = null; o.forageGoal = null;
      if (odef.surfaceEscape) wl.fleeAlong(o, pred, odef.surfaceEscape); else { wl.evadeHunt(o, pred); o.run = 1.7; }
      continue;
    }
    if (o === target) {
      const running = o.state === 'flee' && !(o.fleeDelay > 0);
      if (o.move !== 'fly' && !o.flying) bolt(wl, o, pred, odef.speed * 1.9, time + 0.6, (pred.hunt?.surprise ? 0.2 : 0.12) + simRandom() * (pred.hunt?.surprise ? 0.25 : 0.18));
      // (already running from a diver, it runs on: stopping to look back, it spun half round and back in a step)
      if (running && onTheWing(pdef)) o.fleeDelay = 0;
    } else if (o.state !== 'flee') bolt(wl, o, pred, odef.speed * (1.6 + simRandom() * 0.4), 0.7 + simRandom() * 0.6, 0.05 + simRandom() * 0.25);
  }
}

// ---------------------------------------------------------------- after the hunt
// A catch: big prey leaves a carcass the hunter feeds at (and its pack and the scavengers come to);
// small prey is eaten on the spot. A snake (`swallowsWhole`) leaves nothing: it swallows its catch.
export function startFeed(wl, a, def, b) {
  const bd = wl.game.catalog.animals[b.sp], big = leavesCarcass(bd);
  const w = wl.game.world, x = Math.floor(a.x), y = Math.floor(a.y);
  a.carcass = null;
  a.searchImage = b.sp; // (it looks out for this kind of prey next: decision 0037)
  if (trait(def, 'swallowsWhole')) return swallow(a, b, bd, big);
  // (a bird that snatched a fish from open water eats it on the wing)
  if (a.move === 'fly' && w.inb(x, y) && !canLand(w, w.idx(x, y), def)) { a.state = 'idle'; a.wait = 0; a.flying = true; return; }
  a.state = 'feed'; a.feedAt = [b.x, b.y]; facePoint(a, b.x, b.y);
  a.flying = false;
  // (a fish is drawn in front of it while it eats, as for the fishers in fishing.js)
  if (!big && bd.move === 'swim' && !bd.reef) a.prey = { id: b.id, sp: b.sp, age: lifeAge(b), juvenile: !!b.juvenile, fish: true };
  if (!big) { a.feedT = 0.5 + simRandom() * 0.8; return; }
  a.feedT = 1.5 + (bd.sprite.len || 20) / 30 * (1 + simRandom());
  const c = { id: b.id, sp: b.sp, x: b.x, y: b.y, yaw: b.heading ?? 0, age: lifeAge(b), side: simRandom() < 0.5 ? -1 : 1,
    by: a.sp, t: a.feedT + 21 + simRandom() * 12 };
  // Leave 21–33 days after the first meal: distant walkers and circling birds
  // need time to discover and reach a kill. Food still runs out through c.meals.
  c.max = c.t;
  // The successful hunter has already eaten. Larger prey leaves more meals for
  // companions and scavengers, but a single kill cannot feed them indefinitely.
  c.meals = Math.max(1, Math.ceil(bd.sprite.len / 20));
  // (what it started with, for drawing it stripped and rotting: render3d/carcass-decay.js)
  c.meals0 = c.meals; c.feed = a.feedT;
  addCarcass(wl, c);
  a.carcass = c.id;
  if (travels(def, a)) rememberKill(a, c);
}

// A snake holds its catch in its coils until it stops breathing, then works it down whole, head
// first, and leaves no carcass. The meal takes as long as a carcass meal of that prey would (so
// kills per year are unchanged, decision 0026); then it lies up digesting (`digest`,
// animal-activity.js). a.prey (cleared when the meal ends) draws the prey at its jaws; a.gulp
// (kept until its next hunt) draws the bulge going down its body (actors-common.js gulpBulge).
function swallow(a, b, bd, big) {
  a.state = 'feed'; a.feedAt = [b.x, b.y]; facePoint(a, b.x, b.y);
  a.feedT = big ? 1.5 + (bd.sprite.len || 20) / 30 * (1 + simRandom()) : 0.5 + simRandom() * 0.8;
  a.prey = { id: b.id, sp: b.sp, age: lifeAge(b), juvenile: !!b.juvenile, whole: true };
  a.gulp = { sp: b.sp, juvenile: !!b.juvenile, T: a.feedT };
}

// Large land animals leave a body when they die; small, flying and swimming ones don't. Nor do
// tree-dwellers yet: their models are posed for climbing (an orangutan upright), which the
// skeletons in render3d/carcass-decay.js, fitted to a level body on four legs, can't follow.
export const leavesCarcass = def => (def.sprite.len || 0) >= 20 && def.move !== 'swim' && def.move !== 'fly' && def.move !== 'tree';

// At most 16 carcasses at once. The oldest body of an animal that died naturally goes first, so a
// winter's die-off can't crowd out the kills hunters and their packs are still feeding at.
function addCarcass(wl, c) {
  wl.carcasses.push(c);
  if (wl.carcasses.length <= 16) return;
  const k = wl.carcasses.findIndex(o => o.by == null);
  wl.carcasses.splice(k >= 0 ? k : 0, 1);
}

// An animal that died of old age, hunger or sickness lies where it fell, as a carcass with no
// hunter: scavengers find it and share its meals like a kill's, and it breaks down over the same
// 21-33 days (drawn by render3d/carcass-decay.js). simRandom, so the monthly rng is untouched.
export function leaveBody(wl, a) {
  const def = wl.game.catalog.animals[a.sp];
  if (!def || !leavesCarcass(def) || a.leaving) return null;
  const t = 21 + simRandom() * 12, meals = Math.max(1, Math.ceil(def.sprite.len / 20));
  const c = { id: a.id, sp: a.sp, x: a.x, y: a.y, yaw: a.heading ?? 0, age: lifeAge(a), side: simRandom() < 0.5 ? -1 : 1,
    by: null, t, max: t, meals, meals0: meals, feed: 0 };
  addCarcass(wl, c);
  return c;
}

// Missed: the prey keeps running (Challenging already sent it toward cover).
export function missed(wl, prey, pred) {
  const def = wl.game.catalog.animals[prey.sp];
  if (def.reef || def.move === 'swim') {
    prey.forage = null; prey.forageGoal = null;
    if (def.surfaceEscape) wl.fleeAlong(prey, pred, def.surfaceEscape); else { wl.evadeHunt(prey, pred); prey.run = 1.7; }
    return;
  }
  if (prey.state === 'walk') { prey.run = 1.8; prey.alertT = 0; return; }
  if (!prey.leaving && !def.reef && def.move !== 'swim') bolt(wl, prey, pred, def.speed * 1.8, 0.8 + simRandom() * 0.5, 0);
}

// ---------------------------------------------------------------- fleeing
// On or beside a creek tile.
function byCreek(w, x, y) {
  const cx = Math.floor(x), cy = Math.floor(y);
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (w.inb(cx + dx, cy + dy) && w.terrain[w.idx(cx + dx, cy + dy)] === T.CREEK) return true;
  return false;
}
export function bolt(wl, a, threat, speed, time, delay = 0, range = 4) {
  const def = wl.game.catalog.animals[a.sp], w = wl.game.world;
  if (a.leaving) return;
  if (baskBolt(wl, a, threat)) return; // (a turtle on a log slips off it: turtle-bask.js)
  if (a.dormancy || a.state === 'dormant') wakeDormant(a, 3);
  // a migrant swimming the crossing can't turn and run: it swims on for the bank, harder
  if (def.crossing && inRiver(wl, a)) { if (a.state === 'walk' && a.path?.length) a.run = Math.max(a.run || 1, speed / Math.max(0.01, def.speed)); return; }
  let fx = a.x - threat.x, fy = a.y - threat.y;
  const l = Math.hypot(fx, fy);
  if (l < 1e-3) { const r = simRandom() * Math.PI * 2; fx = Math.cos(r); fy = Math.sin(r); } else { fx /= l; fy /= l; }
  a.threat = threat.id; a.trip = null; a.restSpot = null;
  if (a.territory) { a.territory.goal = null; a.territory.mode = 'away'; }
  a.drinkT = 0; a.drinkAt = null; a.localGoal = null; a.bankGoal = null; a.follow = false;
  a.bird = null; a.birdGoal = null; a.birdGround = false;
  a.fruitMeal = null; a.fruitGoal = null; a.forage = null; a.forageGoal = null;
  a.socialWith = null; a.socialUntil = 0; a.sparPath = null;
  a.greet = null; a.goal = null; a.sparT = 0; a.sparLight = false; a.sparWith = null; a.sparAt = null; a.greetT = 0; a.play = false; a.fromFire = false;
  a.fishing = null; a.stoop = 0; a.acorn = null; a.slap = null; a.mob = null;
  if (a.rub) { if (a.state === 'rub' && a.rub.phase === 'rub') delay = Math.max(delay, 0.25); a.rub = null; } // (standing at a tree: down on all fours first)
  if (a.thrash) { if (a.state === 'thrash' && a.thrash.phase === 'rake') delay = Math.max(delay, 0.15); a.thrash = null; } // (antlers on a stem: head up first)
  a.slide = a.slideNext = null; // (sliding down a bank: otter-slide.js)
  if (a.state === 'hunt' || a.state === 'feed' || a.state === 'carry') { endHunt(a); a.feedAt = null; a.carcass = null; a.carry = null; a.prey = null; }
  if (def.reef || def.move === 'swim') {
    a.path = null; a.state = 'idle'; a.wait = 0.2;
    wl.evadeHunt(a, threat); a.run = 1.7; return;
  }
  if (a.move === 'fly') {
    // Take off immediately, then prefer a safe landing farther from the threat.
    // If enclosed by unsuitable landing terrain, remain airborne and try again later.
    let best = null, score = -Infinity;
    // (a creek bird keeps to the water only on its creek: one caught elsewhere, say just arrived on the
    // river bank, flees as any bird. Held to the water there, with a hunter resting in view it ducked
    // every 0.2 s and never moved: a dipper 160 days on one tile, PR 161's CI run)
    const creekFlyer = trait(def, 'fastWater') && byCreek(w, a.x, a.y);
    for (let k = 0; k < 12; k++) {
      const ang = Math.atan2(fy, fx) + (simRandom() - 0.5) * 1.4, r = range + simRandom() * range;
      const x = clamp(a.x + Math.cos(ang) * r, 0.5, w.w - 0.5), y = clamp(a.y + Math.sin(ang) * r, 0.5, w.h - 0.5);
      const j = w.idx(Math.floor(x), Math.floor(y));
      if (!canLand(w, j, def) || w.fire[j]) continue;
      // (a creek bird, fastWater, escapes along its creek, never across land: the dipper)
      if (creekFlyer && !overWater(w, a.x, a.y, x, y)) continue;
      const d = Math.hypot(x - threat.x, y - threat.y);
      if (d <= l) continue;
      const value = d + preyCover(w, { sp: a.sp, x, y }, wl.game.catalog.animals[threat.sp]) * 2;
      if (value > score) { best = [x, y]; score = value; }
    }
    // (a creek bird with no way off along the water stays on its creek, as a dipper ducks under,
    // rather than hanging in the air and then cutting across land)
    if (!best && creekFlyer && !a.flying) { a.threat = threat.id; a.state = 'idle'; a.wait = 0.2; a.path = null; return; }
    a.threat = threat.id; a.flying = true; a.alt = Math.max(0.3, a.alt || 0); a.path = null;
    if (best) { [a.tx, a.ty] = best; a.state = 'fly'; }
    else { a.state = 'idle'; a.wait = 0.2; }
    return;
  }
  if (a.move === 'tree') {
    // Up in the canopy there's only the way the branches go: climb off along connected crowns to
    // somewhere further from the danger, or, with nowhere to go, freeze and watch it.
    const d0 = Math.hypot(a.x - threat.x, a.y - threat.y), far = (d0 + 4) ** 2;
    facePoint(a, threat.x, threat.y);
    if (wl.pathTo(a, (j, x, y) => (x + 0.5 - threat.x) ** 2 + (y + 0.5 - threat.y) ** 2 > far, 600)) {
      a.run = speed / Math.max(0.01, def.speed); a.trip = null;
    } else { a.state = 'idle'; a.path = null; a.wait = a.alertT = Math.max(0.8, time); }
    return;
  }
  // a fresh flight from one of its own hunters is remembered, more faintly than a kill
  const hunter = wl.game.catalog.animals[threat.sp]; // (a threat can also be a fire or a person)
  if (a.state !== 'flee' && hunter && preyFor(hunter, wl.game)?.includes(def.key)) markRisk(wl, a.sp, a.x, a.y, 0.25);
  if (a.state !== 'flee') { a.fleeAge = 0; a.fleeHd = null; a.jink = null; } // (a flight already under way keeps its speed and line)
  a.state = 'flee'; a.path = null; a.threat = threat.id; a.fleeOff = 0;
  a.fx = fx; a.fy = fy; a.fleeT = time; a.fleeSpeed = speed; a.fleeDelay = delay;
  a.fleeSide = simRandom() < 0.5 ? -1 : 1;
  a.run = speed / Math.max(0.01, def.speed);
}

const TURNS = [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, 2, -2];
// Spacing entries on the ground within reach of a's next half tile or so (reused list).
const around = [], buckets = [];
function groundAround(wl, a) {
  around.length = 0;
  for (const bucket of wl.spacing.around(a.x, a.y, buckets)) for (const e of bucket) {
    if (e.a !== a && e.band === 'ground' && Math.abs(e.a.x - a.x) < 1.6 && Math.abs(e.a.y - a.y) < 1.6) around.push(e);
  }
  return around;
}
const FLEE_TURN = 14; // (radians a day a running animal can swing its line: a quarter turn in about a tenth of a day)
const wrap = d => d - Math.round(d / (Math.PI * 2)) * Math.PI * 2;
// The jink (trait `jinks`: hares, gazelles, impala, deer). As its hunter, flat out, comes within a
// body length or so behind, or springs at it, a runner cuts hard to one side (`cut` radians off
// its line, swinging at `turn` radians a day) and holds the new line for `t` days, losing a little
// pace (`pace`). The hunter, faster but slower to turn, runs on past and has to swing round
// (huntStep). It doesn't always manage it (`odds`, rolled each time the hunter closes), and at most
// `n` times a flight, with `rest` days between: a long chase still wears it down.
const JINK = { cut: 1.4, turn: 40, t: 0.18, pace: 0.85, odds: 0.7, n: 3, rest: 0.4 };
// The catch roll on contact (0.45, decision 0026): a little higher on prey that jinks, so its
// hunters kill about as often as before the jink, which cost them about 7% of their kills.
// (`grab`, in the style: a hunter with only one rush in it, that others get by several grabs)
export const catchOdds = (pdef, def = null) => def && huntStyle(def).grab || (trait(pdef, 'jinks') ? 0.48 : 0.45);
function jinkLine(wl, a, th, dt, look, safe) {
  const J = a.jink ||= { t: 0, n: 0, wait: 0, near: false, hd: 0 };
  J.wait -= dt;
  if (J.t > 0) { if ((J.t -= dt) > 0) return J.hd; J.wait = JINK.rest; }
  const H = th.state === 'hunt' && th.target === a.id ? th.hunt : null;
  // (as the hunter springs, or comes within a body length of a grab)
  const d = dist(a, th), near = H?.phase === 'rush' && (!!H.leap || d > 0.6 && d < 0.6 + animalRadius(th, wl.game.catalog) / 0.65);
  const fresh = near && !J.near;
  J.near = near;
  if (!fresh || J.n >= JINK.n || J.wait > 0 || simRandom() > JINK.odds) return null;
  // to whichever side takes it further from where the hunter's run is carrying it
  const was = a.fleeHd ?? a.heading ?? Math.atan2(a.fy, a.fx), line = H.line ?? Math.atan2(a.y - th.y, a.x - th.x);
  const px = th.x + Math.cos(line) * (d + 0.5), py = th.y + Math.sin(line) * (d + 0.5);
  let best = -1;
  for (const side of [1, -1]) {
    const hd = was + side * JINK.cut, x = a.x + Math.cos(hd) * look, y = a.y + Math.sin(hd) * look;
    const far = Math.hypot(x - px, y - py);
    if (safe(x, y, false) && far > best) { best = far; J.hd = hd; }
  }
  if (best < 0) return null;
  J.t = JINK.t; J.n++;
  return J.hd;
}
export function fleeUpdate(wl, a, def, dt) {
  const th = byId(wl, a.threat), w = wl.game.world;
  if (a.fleeDelay > 0) {
    // the moment it notices: head up, staring at the danger
    a.fleeDelay -= dt;
    if (th && !a.play) { facePoint(a, th.x, th.y); a.alertT = 0.3; }
    return;
  }
  const predators = predatorsOf(wl, a.sp);
  const escaping = th && !a.play && !a.fromFire && predators?.has(th.sp) && !th.leaving;
  a.fleeT -= dt;
  // A short sprint timer must not make prey stop in front of an ongoing pursuit.
  if (escaping && (dist(a, th) < 3 || th.state === 'hunt' && th.target === a.id && dist(a, th) < 8)) a.fleeT = Math.max(a.fleeT, 0.35);
  if (th) {
    const dx = a.x - th.x, dy = a.y - th.y, l = Math.hypot(dx, dy);
    if (l > 1e-3 && l < 8) { const mix = 1 - Math.exp(-dt * 3); a.fx += (dx / l - a.fx) * mix; a.fy += (dy / l - a.fy) * mix; }
    const n = Math.hypot(a.fx, a.fy) || 1; a.fx /= n; a.fy /= n;
  }
  // Running from a hunter it gets up to its escape pace over half a day, from a walk, and after
  // a day and a half it tires toward a trot: an ambush rush closes on it at the start, and dogs
  // and hyenas run it down at the end of a long chase.
  a.fleeAge = (a.fleeAge || 0) + dt;
  const tired = def.speed * 1.3, top = a.fleeSpeed - Math.max(0, a.fleeSpeed - tired) * clamp((a.fleeAge - 1.5) / 1.5, 0, 1);
  const pace = escaping ? Math.min(1, (def.speed + (a.fleeSpeed - def.speed) * a.fleeAge / 0.5) / Math.max(0.01, a.fleeSpeed), top / Math.max(0.01, a.fleeSpeed)) : 1;
  const step = a.fleeSpeed * pace * dt, base = Math.atan2(a.fy, a.fx);
  const x0 = Math.floor(a.x), y0 = Math.floor(a.y);
  let chosen = null;
  const nearby = escaping ? (wl.predatorAgents || wl.agents).filter(o =>
    predators.has(o.sp) && !o.leaving && byId(wl, o.id) === o && dist(a, o) < 8 &&
    o.state !== 'feed' && canHuntPrey(wl, o, wl.game.catalog.animals[o.sp], a)) : [];
  // Sample the whole swept segment, not only its endpoint: a long update must
  // not jump over a fence, water tile or a blocked diagonal corner.
  const here = w.idx(x0, y0);
  const safe = (nx, ny, burning) => {
    const n = Math.max(1, Math.ceil(Math.hypot(nx - a.x, ny - a.y) / 0.2));
    let px = x0, py = y0;
    for (let k = 1; k <= n; k++) {
      const x = Math.floor(a.x + (nx - a.x) * k / n), y = Math.floor(a.y + (ny - a.y) * k / n);
      if (!w.inb(x, y)) return false;
      const j = w.idx(x, y), can = j => j === here || passable(w, j, a);
      if (!can(j) || !burning && w.fire[j]) return false;
      if (x !== px && y !== py && (!can(w.idx(x, py)) || !can(w.idx(px, y)))) return false;
      px = x; py = y;
    }
    return true;
  };
  // Keep play, sparring retreats and fire escapes on their existing preferred turn.
  // Real prey evaluate clearance from all nearby hunters and cover ahead.
  const turns = a.fleeOff ? [a.fleeOff, ...TURNS] : TURNS;
  // (a land walker runs for dry ground: water is no cover, and it may only wade across it)
  const wet = (x, y) => a.move === 'ground' && w.inb(Math.floor(x), Math.floor(y)) && isWater(w.terrain[w.idx(Math.floor(x), Math.floor(y))]);
  const look = Math.max(step, escaping ? 1.2 : 0.45);
  // (the others on the ground close enough to run into, gathered once for every way it weighs)
  const mates = escaping && wl.spacing?.w === w ? groundAround(wl, a) : null, r = mates?.length ? animalRadius(a, wl.game.catalog) : 0;
  const crowd = (x, y) => { let c = 0; if (mates) for (const e of mates) c += Math.max(0, r + e.r + 0.04 - Math.hypot(x - e.a.x, y - e.a.y)); return c; };
  const jink = escaping && trait(def, 'jinks') ? jinkLine(wl, a, th, dt, look, safe) : null;
  // (cover ahead counts for more with a freezer, which dashes for the thicket: FREEZE)
  const coverPull = trait(def, 'freezes') ? FREEZE.pull : 0.8;
  if (jink != null) chosen = { c: Math.cos(jink), s: Math.sin(jink), off: 0, jink: true };
  if (a.fleeT > 0) for (let pass = 0; pass < 2 && !chosen; pass++) {
    let best = -Infinity;
    for (const off of turns) {
      const ang = base + off * a.fleeSide, c = Math.cos(ang), s = Math.sin(ang);
      const lx = a.x + c * look, ly = a.y + s * look;
      if (!safe(lx, ly, pass)) continue;
      let score = 0;
      if (escaping) {
        let clearance = Math.hypot(lx - th.x, ly - th.y);
        for (const o of nearby) clearance = Math.min(clearance, Math.hypot(lx - o.x, ly - o.y));
        score = clearance + (wet(lx, ly) ? -0.8 : preyCover(w, { sp: a.sp, x: lx, y: ly }, wl.game.catalog.animals[th.sp]) * coverPull) - Math.abs(off) * 0.06;
        // (it holds its line rather than flicking between two ways that score alike, and swerves
        // round the herd mates ahead rather than running into them: 0025)
        score -= Math.abs(off - (a.fleeOff || 0)) * 0.12 + crowd(a.x + c * 0.5, a.y + s * 0.5) * 2;
      }
      if (score > best) { best = score; chosen = { c, s, off }; }
      if (!escaping) break;
    }
  }
  if (chosen) {
    const { c, s, off } = chosen, turn = (chosen.jink ? JINK.turn : FLEE_TURN) * dt;
    // It turns toward that way fast, but not in one step, and runs on through the shared step,
    // which curves round trunks and slides off them like any walk (animals.js stepToward).
    const want = Math.atan2(s, c), was = a.fleeHd ?? a.heading ?? want;
    const h = was + clamp(wrap(want - was), -turn, turn);
    a.fleeHd = h;
    // (still swinging round, it gathers itself rather than running on the old line: toward the danger, maybe.
    // With that line blocked, a wall or a fence ahead, it turns on the spot: snapping to the open way
    // in one step, a chipmunk cornered by a house spun round half a turn at a time)
    const blocked = !safe(a.x + Math.cos(h) * look, a.y + Math.sin(h) * look, true);
    // (turning on the spot swings its length round: settled out of what it turned into, or a
    // hartebeest fleeing past the tractor turned its head into it, Serengeti 2026-12-11)
    if (blocked) { facePoint(a, a.x + Math.cos(h), a.y + Math.sin(h)); settleBody(wl, a, def); }
    else wl.stepToward(a, a.x + Math.cos(h) * look, a.y + Math.sin(h) * look, step * (chosen.jink ? JINK.pace : 1) * Math.max(0.3, Math.cos(wrap(want - h))));
    if (chosen.jink) return; // (its line of flight picks up again from the new heading once the cut is done)
    if (off) { const mix = 1 - Math.exp(-dt * 10); a.fx += (c - a.fx) * mix; a.fy += (s - a.fy) * mix; }
    a.fleeOff = off;
    return;
  }
  // safe (or cornered): stop and look back
  a.state = 'idle'; a.run = null; a.fleeT = 0; a.fleeHd = null; a.jink = null;
  a.wait = a.play ? 0.3 + simRandom() * 0.5 : 0.6 + simRandom();
  if (th && !a.play) { facePoint(a, th.x, th.y); a.alertT = 1.2 + simRandom(); }
  a.play = false; a.threat = null; a.fromFire = false;
}

// ---------------------------------------------------------------- daily choices
// Check danger while resting, walking and eating too. Build the predator list once
// per short interval instead of scanning every species for each prey on every frame.
export function updateVigilance(wl, dt) {
  wl.vigilanceWait = (wl.vigilanceWait || 0) - dt;
  if (wl.vigilanceWait > 0) return;
  wl.vigilanceWait = 0.2;
  const hunters = wl.predatorAgents = wl.agents.filter(o => !o.leaving && preyFor(wl.game.catalog.animals[o.sp], wl.game));
  if (!hunters.length) return;
  for (const a of hunters) noticePrey(wl, a, wl.game.catalog.animals[a.sp]);
  for (const a of wl.agents) {
    if (a.leaving || a.fromFire || a.state === 'dormant' || a.state === 'flee' && !a.play) continue;
    const def = wl.game.catalog.animals[a.sp];
    if (a.move === 'fly' && !a.flying && birdAlarm(wl, a, def)) continue;
    watch(wl, a, def, true, hunters);
  }
}

// How well a hunter is hidden from prey: a stalker in cover or frozen (huntStep), a snake lying still.
const hiddenBy = (wl, o) => o.hunt ? o.hunt.hide || 0 : o.state === 'idle' ? huntStyle(wl.game.catalog.animals[o.sp]).hidden || 0 : 0;
// A passing hunter that doesn't hunt this species warrants one ordinary step, never a group
// alarm or a risk mark. Keep a walk already leading away and let special errands finish.
function giveWay(wl, a, hunter, d2) {
  if (a.move !== 'ground' || a.giveWayUntil > a.age || a.state !== 'idle' && a.state !== 'walk' ||
    a.gate || a.dormancy || a.climb || a.gapTo != null || a.follow || a.run || a.drinkT > 0 ||
    a.socialWith != null || a.greet != null || a.goal || a.forageGoal != null || a.acorn || a.rub || a.thrash || a.bankGoal || a.waterTrip) return false;
  const w = wl.game.world, next = a.path?.at(-1);
  const distance = (x, y) => (x + 0.5 - hunter.x) ** 2 + (y + 0.5 - hunter.y) ** 2;
  if (a.state === 'walk' && next != null && distance(next % w.w, next / w.w | 0) > d2) return false;
  a.giveWayUntil = a.age + 4;
  const x0 = Math.floor(a.x), y0 = Math.floor(a.y), far = (Math.sqrt(d2) + 0.45) ** 2;
  return wl.pathTo(a, (j, x, y) => distance(x, y) > far, 6, null,
    j => !w.fire[j] && Math.abs(j % w.w - x0) + Math.abs((j / w.w | 0) - y0) === 1);
}

// An active pursuer matters more than a nearer resting hunter. Young, flying and
// aquatic prey use the same diet rules, then escape with their own movement policy.
export function watch(wl, a, def, urgentOnly = false, candidates = wl.agents) {
  if (a.leaving || a.fromFire || a.state === 'dormant' || a.state === 'flee' && !a.play) return false;
  const preds = predatorMask(wl, a.sp);
  if (!preds) return false;
  let p = null, best = Infinity, bd = 0;
  let passing = null, near = 4;
  // (the cheap tests first, distance before the cover and footing checks: every animal runs this
  // against every hunter several times a day)
  for (const o of candidates) {
    const threat = preds[o.sp];
    if (!threat || o.leaving || o.state === 'feed') continue;
    const d2 = (o.x - a.x) ** 2 + (o.y - a.y) ** 2;
    if (threat === 2) {
      if (d2 < near && o.state !== 'dormant' && !o.fromFire && byId(wl, o.id) === o &&
          d2 < 4 * (1 - hiddenBy(wl, o)) ** 2) { passing = o; near = d2; }
      continue;
    }
    // (hide is never below 0 or above 0.7, so one 8.4 tiles off or more is out of sight whatever its
    // cover: skipped before working the cover out. The same answer, for most of the map's hunters)
    if (d2 >= 70.6) continue;
    const hide = hiddenBy(wl, o);
    // (a stalker in cover, or frozen, is only seen closer: decision 0026; a hunter out in the open
    // is seen from further, up to 8.4 tiles rather than 6: decision 0037)
    if (d2 >= 70.6 * (1 - hide) ** 2) continue;
    const score = d2 / (o.state === 'hunt' && o.target === a.id ? 4 : 1);
    if (score >= best || byId(wl, o.id) !== o) continue;
    if (d2 >= 36 * (1 - hide) ** 2 && d2 >= (6 * (1.4 - 0.4 * openCover(wl.game.world, o, a)) * (1 - hide)) ** 2) continue;
    if (!canHuntPrey(wl, o, wl.game.catalog.animals[o.sp], a)) continue;
    best = score; bd = d2; p = o;
  }
  if (!p) return !!passing && giveWay(wl, a, passing, near);
  // A stalk or an approach is a hunter in view, not yet an attack: prey bolts once it is close
  // or the rush (or a raptor's circling) begins, and before that watches it and moves off.
  const d = Math.sqrt(bd), urgent = d < 3 * (1 - hiddenBy(wl, p)) || p.state === 'hunt' && (p.hunt?.phase === 'rush' || p.hunt?.phase === 'circle' || p.hunt?.phase === 'climb');
  if (urgent) {
    // Preserve a useful escape already under way rather than repeatedly replacing
    // the next waypoint before a swimmer or climber can reach it.
    const j = a.state === 'walk' ? a.path?.[0] : null;
    const tx = a.state === 'fly' ? a.tx : j != null ? j % wl.game.world.w + 0.5 : null;
    const ty = a.state === 'fly' ? a.ty : j != null ? (j / wl.game.world.w | 0) + 0.5 : null;
    if (a.threat === p.id && !a.play && tx != null && Math.hypot(tx - p.x, ty - p.y) > d + 0.25) return true;
    bolt(wl, a, p, def.speed * 1.9, 1 + simRandom() * 0.5);
    for (const o of wl.agents) if (o !== a && o.sp === a.sp && o.state !== 'flee' && !o.leaving && !o.fromFire &&
      dist(o, a) < 4 && canHuntPrey(wl, p, wl.game.catalog.animals[p.sp], o)) {
      bolt(wl, o, p, wl.game.catalog.animals[o.sp].speed * 1.8, 0.8 + simRandom() * 0.5, 0.05 + simRandom() * 0.15);
    }
    return true;
  }
  if (urgentOnly) return false;
  // Once the stalk has failed, finish the alert with a bolt, never a walk.
  // During a viable stalk, patience still decides if the prey picks out the cat.
  if (p.target === a.id && p.hunt?.patient && p.hunt.phase === 'creep' && (p.hunt.made || p.hunt.go === false)) {
    if (!p.hunt.made) {
      p.hunt.made = true;
      a.alertT = 0.6;
      facePoint(a, p.x, p.y);
    }
    a.wait = Math.max(0.2, a.alertT || 0);
    return true;
  }
  if (trait(def, 'freezes') && freeze(wl, a, p, d)) return true;
  if (!(a.alertUntil > a.age)) {
    a.alertT = 1.2 + simRandom() * 1.5; a.wait = a.alertT; facePoint(a, p.x, p.y);
    a.alertUntil = a.age + 4;
    return true;
  }
  const far = (d + 4) ** 2;
  return wl.pathTo(a, (j, x, y) => (x + 0.5 - p.x) ** 2 + (y + 0.5 - p.y) ** 2 > far, 500);
}

// A freezer (trait freezes: brush rabbits, cottontails) with a hunter in view but not yet close:
// sat in thick cover (`cover` or more) it freezes, crouched and still, for a short while at a
// time (`t` days) as long as the hunter stays off; out in the open it slips away to the nearest
// thicket further from the hunter (searched over `search` tiles). Once the hunter is close or
// rushes, watch bolts it as any prey, and fleeUpdate weighs cover ahead `pull` times (0.8 for
// others), so it dashes for the brush.
const FREEZE = { cover: 0.4, t: 0.6, pull: 2, search: 400 };
function freeze(wl, a, p, d) {
  const w = wl.game.world, hunter = wl.game.catalog.animals[p.sp];
  const cover = (x, y) => preyCover(w, { sp: a.sp, x, y }, hunter);
  if (cover(a.x, a.y) >= FREEZE.cover) {
    a.state = 'idle'; a.path = null; a.alertT = a.wait = FREEZE.t; facePoint(a, p.x, p.y);
    return true;
  }
  const far = (d + 2) ** 2;
  return wl.pathTo(a, (j, x, y) => (x + 0.5 - p.x) ** 2 + (y + 0.5 - p.y) ** 2 > far && cover(x + 0.5, y + 0.5) >= FREEZE.cover, FREEZE.search);
}

// A hunter's needs compete for its time (decision 0014). Just after a meal it lies up; while fed
// it mostly rests (big cats), soars (red-tails) or leaves the choice to its other activities;
// once hungry it hunts prey it can see, or goes looking. Thirst that has built up further than
// hunger goes first.
export function prowl(wl, a, def) {
  const diet = preyFor(def, wl.game);
  if (!diet || def.reef || a.juvenile) return false;
  const p = def.behavior.activity || activityProfileFor(def), h = a.hunger;
  if (wl.drinks(def) && a.thirst / drinkEvery(wl, a, def) > Math.max(1, h / p.hungry)) return false; // (off to drink)
  // (a snake that cruises for its food keeps still through the cold months, by its winter den: awake for
  // a spell on a clear day, one that set off foraging lost its den and stayed out all winter)
  if (def.activeForager && dormancySeason(wl.game, def)) { a.wait = 0.4 + simRandom() * 0.8; return true; }
  if (h < p.fed && !travels(def, a)) { // (one that travels lies up by its rounds, in cover: hunter-rounds.js)
    const lie = () => { a.wait = p.bout[0] + simRandom() * (p.bout[1] - p.bout[0]); return true; };
    if (h < p.digest) return lie();
    if (p.soar && simRandom() < p.soar && soar(wl, a, def)) return true;
    if (simRandom() < p.rest) return lie();
  }
  if (p.seek && h >= p.hungry && (trait(def, 'stalker') || wl.paced()) && wl.startHunt(a, def, diet, 8)) return true;
  if (p.lieInWait) return h >= p.hungry && lieInWait(wl, a, def, diet, p);
  if (a.age < (a.stalkAfter || 0) || travels(def, a)) return false; // (a stalker that has just tried moves on; one that travels meets its prey on its rounds)
  if (h < p.search || simRandom() < 0.5) return false;
  // (a hungry red-tail searches from the soar, and stoops from up there)
  if (p.soar && soar(wl, a, def)) return true;
  const preySet = new Set(diet.map(k => wl.game.catalog.animal[k]?.index));
  let b = null, bd = 24 * 24, braw = 0;
  for (const o of wl.agents) {
    if (!preySet.has(o.sp) || o.leaving || o.state === 'dormant' || insideNest(o)) continue;
    const raw = (o.x - a.x) ** 2 + (o.y - a.y) ** 2;
    if (raw >= 24 * 24) continue;
    const d2 = raw * (def.huntsFirst?.includes(wl.game.catalog.animals[o.sp].key) ? 0.25 : 1); // (huntsFirst: sought out first, never from farther)
    if (d2 < bd) { bd = d2; b = o; braw = raw; }
  }
  if (!b || braw < 64) return false;
  if (a.move === 'fly') {
    const ang = simRandom() * Math.PI * 2;
    a.tx = b.x + Math.cos(ang) * 4; a.ty = b.y + Math.sin(ang) * 4; a.state = 'fly'; a.flying = true;
    return true;
  }
  // (a climber up in the trees goes down the trunk to look for prey on the ground: a pine marten)
  const down = def.move === 'tree' && a.move === 'tree' && b.move !== 'tree';
  if (down) a.move = 'ground';
  if (wl.pathTo(a, (j, x, y) => (x + 0.5 - b.x) ** 2 + (y + 0.5 - b.y) ** 2 < 36, 2500, (x, y) => Math.hypot(x + 0.5 - b.x, y + 0.5 - b.y))) return true;
  if (down) a.move = 'tree';
  return false;
}

// A hungry snake lies in wait where its prey comes, and strikes at one that comes within reach (the
// strike style's `reach`). It doesn't chase prey further off, a snake can't run anything down. The
// water snakes (anaconda, python) wait at a bank where their prey drink (its home's water, decision
// 0013), the land snakes near where prey are about; with none coming by, now and then they move on.
function lieInWait(wl, a, def, diet, p) {
  if (wl.paced() && wl.startHunt(a, def, diet)) return true;
  const w = wl.game.world, rest = () => { a.wait = 0.4 + simRandom() * 0.8; return true; };
  const spot = a.ambushAt, there = spot && Math.hypot(a.x - spot.x, a.y - spot.y) < 2;
  if (spot && a.age < spot.until && (there || simRandom() < 0.8)) return there || !wl.pathTo(a, (j, x, y) => Math.hypot(x + 0.5 - spot.x, y + 0.5 - spot.y) < 1.5, 2500, (x, y) => Math.hypot(x + 0.5 - spot.x, y + 0.5 - spot.y)) ? rest() : true;
  const preySet = new Set(diet.map(k => wl.game.catalog.animal[k]?.index));
  let best = null, bd = 30 * 30;
  for (const o of wl.agents) {
    if (!preySet.has(o.sp) || o.leaving || o.state === 'dormant' || insideNest(o)) continue;
    const bank = p.atWater ? o.home?.water : null;
    if (p.atWater && !(bank >= 0)) continue;
    const x = bank >= 0 ? bank % w.w + 0.5 : o.x, y = bank >= 0 ? (bank / w.w | 0) + 0.5 : o.y, d2 = (x - a.x) ** 2 + (y - a.y) ** 2;
    if (d2 < bd) { bd = d2; best = { x, y }; }
  }
  if (!best) return rest();
  // (it keeps to the spot for 5 to 15 days before trying another)
  a.ambushAt = { x: best.x, y: best.y, until: a.age + 5 + simRandom() * 10 };
  return rest();
}

// Scavengers (and the hunter's pack) come to a carcass and feed.
export function scavenge(wl, a, def) {
  if (a.state === 'dormant' || !wl.carcasses.length || a.juvenile || a.hunger < 3 || travels(def, a)) return false; // (one that travels goes back to its kill on its rounds)
  const scav = SCAVENGERS.has(def.key);
  let c = null, bd = Infinity;
  for (const k of wl.carcasses) {
    if (!scav && k.by !== a.sp) continue;
    const r = scav ? (def.move === 'fly' ? 40 : 22) : 10, d = Math.hypot(k.x - a.x, k.y - a.y);
    if (d < r && d < bd && k.t > 1 && k.meals > 0) { bd = d; c = k; }
  }
  if (!c || simRandom() > 0.75) return false;
  if (wl.agents.filter(o => o.state === 'feed' && o.carcass === c.id).length >= 5) return false;
  // (a bird feeds only once it is down on the ground beside the body, never from a perch over it)
  if (bd < 1.4 && (a.move !== 'fly' || !a.flying && !perchedUp(wl.game.world, a) && bd < 0.9)) return feedAt(a, c);
  a.goal = { carcass: c.id };
  if (a.move === 'fly') {
    const ang = simRandom() * Math.PI * 2, r = 0.6 + simRandom() * 0.5;
    a.tx = c.x + Math.cos(ang) * r; a.ty = c.y + Math.sin(ang) * r; a.state = 'fly'; a.flying = true;
    return true;
  }
  if (wl.pathTo(a, (j, x, y) => Math.hypot(x + 0.5 - c.x, y + 0.5 - c.y) < 1.2, 3000, (x, y) => Math.hypot(x + 0.5 - c.x, y + 0.5 - c.y))) return true;
  a.goal = null;
  return false;
}
// A bird up in a tree or on a snag (as drawn: a bird on such a tile is in it unless birdGround).
function perchedUp(w, a) {
  const x = Math.floor(a.x), y = Math.floor(a.y);
  if (a.birdGround || !w.inb(x, y)) return false;
  const i = w.idx(x, y);
  return !!w.tree[i] && w.treeG[i] > 0.5 || w.feature[i] === F.SNAG;
}
export function feedAt(a, c) {
  // Claim the meal only on arrival, so distant visitors cannot reserve food.
  // As with a successful catch, the first bite satisfies hunger immediately.
  if (c.t <= 0 || !(c.meals > 0)) return false;
  c.meals--; a.hunger = 0;
  a.state = 'feed'; a.feedT = 1 + simRandom() * 1.5; a.feedAt = [c.x, c.y]; a.carcass = c.id;
  a.flying = false; a.path = null;
  if (a.rounds && a.rounds.kill === c.id) rememberKill(a, c); // (and back again later: hunter-rounds.js)
  // A carcass lies on the ground, so a bird eats down there with it, even on a tile with a tree
  // (drawn on the ground, not in the crown overhead; the flag clears when the meal ends).
  if (a.move === 'fly') { a.birdGround = true; a.bird = null; a.alt = 0; }
  facePoint(a, c.x, c.y);
  return true;
}

// Young of the same kind chase each other about, taking turns (only species that play: behavior.plays).
export function play(wl, a, def) {
  if (!def.behavior?.plays || !ashore(def) || !young(a, def) || simRandom() > 0.3) return false;
  let o = null, bd = 25;
  for (const b of wl.agents) {
    if (b === a || b.sp !== a.sp || b.leaving || !young(b, def) || (b.state !== 'idle' && b.state !== 'walk')) continue;
    const d2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
    if (d2 < bd) { bd = d2; o = b; }
  }
  if (!o) return false;
  chase(wl, a, o, 0);
  return true;
}
function chase(wl, a, o, n) {
  a.state = 'play'; a.target = o.id; a.playT = 0.5 + simRandom() * 0.6; a.playN = n; a.run = 1.7; a.path = null;
  bolt(wl, o, a, wl.game.catalog.animals[o.sp].speed * 1.5, a.playT + 0.3, 0.05);
  if (o.state === 'flee') {
    o.play = true;
    // Peel off the line of the tag, then let the usual pursuit and obstacle
    // steering take over. Each new runner already rolled a side in bolt.
    const angle = Math.atan2(o.fy, o.fx) + o.fleeSide * (0.55 + a.playT * 0.45);
    o.fx = Math.cos(angle); o.fy = Math.sin(angle);
  }
  facePoint(a, o.x, o.y);
}
export function playUpdate(wl, a, def, sp) {
  const o = byId(wl, a.target), w = wl.game.world;
  a.playT -= dt(sp, def);
  if (o && !o.leaving) {
    const nx = a.x + Math.sign(o.x - a.x) * 0.3, ny = a.y + Math.sign(o.y - a.y) * 0.3;
    const ok = w.inb(Math.floor(nx), Math.floor(ny)) && passable(w, w.idx(Math.floor(nx), Math.floor(ny)), a);
    const caught = dist(a, o) < 0.45 || (ok && wl.stepToward(a, o.x, o.y, sp * 1.7));
    if (ok && !caught && a.playT > 0) return;
    // tag: the other one turns and gives chase
    if (ok && a.playN < 3 && o.state === 'flee' && o.play) { o.fleeT = 0; o.play = false; a.state = 'idle'; chase(wl, o, a, a.playN + 1); a.play = true; return; }
    if (o.state === 'flee' && o.play) o.fleeT = 0;
  }
  a.state = 'idle'; a.wait = 0.5 + simRandom(); a.run = null; a.target = null;
}

// Deer, elk and sambar stags fight in the autumn rut (Sep-Nov; months count from March).
export const RUT = [6, 7, 8];
const antlered = (def, a) => !!def.sprite.male?.antlers && isMaleVariant(def, a);
const rutting = (wl, def, a) => antlered(def, a) && RUT.includes(wl.game.month);
// The month either side of it (August, December), stags in hard antler push and test each
// other in light sparring matches: short, gentle, and nobody runs off beaten.
const SPAR_SEASON = [5, 9];
// (only once his antlers are clean: a stag still in velvet in August doesn't spar; data/antler-year.js)
const sparring = (wl, def, a) => antlered(def, a) && !young(a, def) && SPAR_SEASON.includes(wl.game.month) && hardAntlers(def, a, wl.game.day);
// Stags in the rut or the sparring months: they drink quickly and look up for a rival.
export const restless = (wl, def, a) => rutting(wl, def, a) || sparring(wl, def, a);

// Now and then an adult goes over to another of its kind: they touch noses, or two rivals
// square up and spar for a while. In the rut, stags go looking for another stag to fight.
const available = a => !a.leaving && !a.fromFire && !a.drinkT && !a.socialWith &&
  a.greet == null && (a.state === 'idle' || a.state === 'walk');

// An invited partner waits for the actual journey, not an arbitrary short pause.
// Danger is checked before this bounded hold; the partner resumes drinking afterward.
export function socialHold(wl, a, def) {
  if (a.socialWith == null) return false;
  const visitor = byId(wl, a.socialWith);
  if (!visitor || visitor.leaving || visitor.greet !== a.id || a.socialUntil <= a.age) {
    a.socialWith = null; a.socialUntil = 0;
    return false;
  }
  a.wait = 0.5; facePoint(a, visitor.x, visitor.y);
  return true;
}
function releaseInvitation(wl, a) {
  const o = byId(wl, a.greet);
  if (o?.socialWith === a.id) { o.socialWith = null; o.socialUntil = 0; o.wait = 0; }
  a.greet = null;
}
function invite(wl, a, o, def) {
  if (dist(a, o) < 2.5) {
    a.greet = o.id;
    if (HAREM.has(def.key) && rutting(wl, def, a) && bull(def, o)) meetRival(wl, a, o);
    else meet(wl, a);
    return a.state === 'spar' || a.greetT > 0;
  }
  const distance = (x, y) => Math.hypot(x + 0.5 - o.x, y + 0.5 - o.y);
  const oldState = a.state, oldPath = a.path, w = wl.game.world;
  if (!wl.pathTo(a, (j, x, y) => distance(x, y) < 1.8, 1800, distance)) return false;
  const end = a.path[0];
  if (distance(end % w.w, end / w.w | 0) >= 1.8) {
    a.state = oldState; a.path = oldPath; a.socialCooldown = a.age + 4;
    return false;
  }
  const rut = rutting(wl, def, a);
  if (rut) a.run = 1.6; // (a rutting male trots over to his rival)
  const time = a.path.length / Math.max(0.1, travelSpeed(def) * (rut ? 1.6 : 1)) + 4;
  a.greet = o.id; a.trip = null;
  o.socialWith = a.id; o.socialUntil = o.age + time;
  o.state = 'idle'; o.path = null; o.wait = 0.5; o.waterTrip = false; o.drinkT = 0; o.drinkAt = null;
  facePoint(o, a.x, a.y);
  return true;
}
export function greet(wl, a, def) {
  const rut = rutting(wl, def, a), light = !rut && sparring(wl, def, a);
  if (!ashore(def) || young(a, def) || !available(a) || a.socialCooldown > a.age ||
    rut && a.rutCooldown > a.age || simRandom() > (rut ? 0.45 : light ? 0.25 : def.herd ? 0.06 : 0.12)) return false;
  let o = null, bd = rut ? 900 : light ? 144 : 49; // (a rutting male goes a long way to find a rival)
  // (a rival at the water is still fair game: he lifts his head from drinking to meet the challenge)
  const free = b => available(b) || ((rut || light) && b.drinkT > 0 && b.state === 'idle' && !b.leaving && !b.fromFire && !b.socialWith && b.greet == null);
  for (const b of wl.agents) {
    // (one lying down or dozing is left to its rest: woken to be greeted, it lay down again a moment
    // later, over and over, lying-rest.js. A rutting challenger is a real stir: he gets the rival up)
    if (b === a || territorialRivals(def, a, b, wl.game.month) || b.sp !== a.sp || !free(b) || (!rut && (b.state !== 'idle' || b.restPose)) ||
      young(b, def) || b.socialCooldown > b.age || (rut && (!antlered(def, b) || b.rutCooldown > b.age)) ||
      (light && !sparring(wl, def, b))) continue; // (a partner for a light match is in hard antler too)
    const d2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
    if (d2 < bd) { bd = d2; o = b; }
  }
  return !!o && invite(wl, a, o, def);
}
function meet(wl, a) {
  const o = byId(wl, a.greet), def = wl.game.catalog.animals[a.sp];
  releaseInvitation(wl, a);
  if (!o || o.leaving || (o.state !== 'idle' && o.state !== 'walk') || dist(a, o) > 2.5) return;
  const t = 1.5 + simRandom() * 2;
  facePoint(a, o.x, o.y); facePoint(o, a.x, a.y);
  a.wait = t; o.wait = Math.max(o.wait, t);
  a.socialCooldown = a.age + 10; o.socialCooldown = o.age + 10;
  const rivals = !!def.behavior?.combat && isMale(def, a) && isMale(def, o) &&
    (!def.sprite.male || (isMaleVariant(def, a) && isMaleVariant(def, o)));
  const light = !rutting(wl, def, a) && sparring(wl, def, a) && sparring(wl, def, o);
  const odds = def.sprite.male?.antlers ? (rutting(wl, def, a) ? 0.95 : light ? 0.85 : 0.25) : 0.6;
  const maySpar = !def.sprite.male?.antlers || rutting(wl, def, a) || light;
  if (!(rivals && maySpar && simRandom() < odds && squareUp(wl, a, o, light))) { a.greetT = o.greetT = t; }
}

// Two rivals walk into a head-to-head stance (close enough for antlers or horns to meet), then
// fight a bout: locked together, shoving back and forth, breaking off and crashing back in
// (drawn in actors.js). The loser gives ground and trots off; the winner stands and watches.
function squareUp(wl, a, o, light = false) {
  const w = wl.game.world, d = dist(a, o);
  if (d < 1e-3) return false;
  const ux = (o.x - a.x) / d, uy = (o.y - a.y) / d;
  // centre to centre: about two body lengths' worth of reach, so lowered heads (not heads and
  // chests) meet; the drawing fine-tunes this to each model's actual antler reach
  const gap = (animalRadius(a) + animalRadius(o)) / 0.65;
  const mx = (a.x + o.x) / 2, my = (a.y + o.y) / 2;
  const def = wl.game.catalog.animals[a.sp], necking = def.behavior?.combat === 'necking';
  // The stance must have room for both: each body (and rack) clear of every trunk, facing the
  // other, and no third animal standing in it. Where the line between them doesn't, the pair
  // turns about its midpoint to find one (0025); with none, they only greet. A stance on a trunk
  // could never be reached, so the bout never began and neither ever turned to face the other.
  const room = (b, x, y, h) => w.inb(Math.floor(x), Math.floor(y)) && passable(w, w.idx(Math.floor(x), Math.floor(y)), b) &&
    !w.fire[w.idx(Math.floor(x), Math.floor(y))] && !inWood(w, b, def, x, y, h) && othersAt(wl, b, x, y, a, o) < 0.04;
  let sa = null, so = null, heading = 0;
  for (const turn of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) {
    const c = Math.cos(turn), s = Math.sin(turn), vx = ux * c - uy * s, vy = ux * s + uy * c, h = Math.atan2(vy, vx);
    const pa = [mx - vx * gap / 2, my - vy * gap / 2], po = [mx + vx * gap / 2, my + vy * gap / 2];
    heading = h + Math.PI / 2;
    if (room(a, ...pa, necking ? heading : h) && room(o, ...po, necking ? heading : h + Math.PI)) { sa = pa; so = po; break; }
  }
  if (!sa) return false;
  const routes = [];
  for (const [b, at] of [[a, sa], [o, so]]) {
    const tile = w.idx(Math.floor(at[0]), Math.floor(at[1]));
    if (tile === w.idx(Math.floor(b.x), Math.floor(b.y))) { routes.push([]); continue; }
    const state = b.state, path = b.path;
    const ok = wl.pathTo(b, j => j === tile, 600);
    const route = ok ? b.path : null;
    b.state = state; b.path = path;
    if (!route) return false;
    routes.push(route);
  }
  const t = light ? 1.5 + simRandom() * 1.5 : 3 + simRandom() * 3, loser = simRandom() < 0.5 ? a.id : o.id;
  for (const [b, at, other] of [[a, sa, o], [o, so, a]]) {
    b.sparStyle = necking ? 'necking' : 'horns'; b.sparHeading = necking ? heading : null;
    b.state = 'spar'; b.sparWith = other.id; b.sparAt = at; b.sparT = t; b.sparLoser = loser; b.sparLight = light; b.sparSince = b.age;
    b.sparPath = routes.shift(); b.socialWith = null; b.socialUntil = 0; b.greet = null;
    b.path = null; b.trip = null; b.follow = false; b.waterTrip = false; b.greetT = 0; b.drinkT = 0; b.drinkAt = null;
  }
  return true;
}

// How much animals other than the pair (on the ground) would overlap one standing at (x, y).
function othersAt(wl, b, x, y, a, o) {
  const sp = wl.spacing, r = animalRadius(b, wl.game.catalog);
  let cost = 0;
  for (const bucket of sp.around(x, y, [])) for (const e of bucket) {
    if (e.a === a || e.a === o || e.band !== 'ground') continue;
    cost += Math.max(0, r + e.r + 0.04 - Math.hypot(x - e.a.x, y - e.a.y));
  }
  return cost;
}

// One step of a bout: get into the stance, face the rival, and when it's over, settle it.
export function sparUpdate(wl, a, def, sp, elapsed = dt(sp, def)) {
  const o = byId(wl, a.sparWith), w = wl.game.world;
  if (!o || o.state !== 'spar' || o.sparWith !== a.id || a.leaving) return endSpar(wl, a, null, false);
  if (a.sparPath?.length) {
    const tile = a.sparPath[a.sparPath.length - 1];
    if (!passable(w, tile, a) || a.age - (a.sparSince ?? a.age) > 1.5) { endSpar(wl, a, null, false); endSpar(wl, o, null, false); return; }
    // (the stance's own tile: on to the stance itself, which squareUp found clear, not the tile's
    // middle, where its tree's trunk may stand. Pressing on that trunk, an antlered buck squeezed
    // through it rack and all)
    const last = a.sparPath.length === 1 && a.sparAt && tile === w.idx(Math.floor(a.sparAt[0]), Math.floor(a.sparAt[1]));
    const [tx, ty] = last ? a.sparAt : [tile % w.w + 0.5, (tile / w.w | 0) + 0.5];
    if (wl.stepToward(a, tx, ty, sp * 0.6) && (a.sparPath.pop(), !a.sparPath.length)) a.sparSince = a.age; // (now the last steps in)
    return;
  }
  if (a.sparAt && Math.hypot(a.x - a.sparAt[0], a.y - a.sparAt[1]) > 0.01) {
    const tile = w.idx(Math.floor(a.sparAt[0]), Math.floor(a.sparAt[1]));
    // (a stance it can't get into, over half a day on: they give it up rather than stand there for good)
    if (!passable(w, tile, a) || a.age - (a.sparSince ?? a.age) > 0.6) { endSpar(wl, a, null, false); endSpar(wl, o, null, false); return; }
    wl.stepToward(a, a.sparAt[0], a.sparAt[1], sp * 0.6);
    // (close is close enough: the last tenth of a tile, wood or a neighbour's shove can deny it,
    // and the stance itself is clear: squareUp)
    if (Math.hypot(a.x - a.sparAt[0], a.y - a.sparAt[1]) < 0.1) { a.x = a.sparAt[0]; a.y = a.sparAt[1]; }
    else return;
  }
  if (a.sparStyle === 'necking') facePoint(a, a.x + Math.cos(a.sparHeading), a.y + Math.sin(a.sparHeading));
  else facePoint(a, o.x, o.y);
  if (o.sparPath?.length || !o.sparAt || Math.hypot(o.x - o.sparAt[0], o.y - o.sparAt[1]) > 0.01) return;
  a.sparT -= elapsed;
  if (a.sparT > 0) return;
  const lost = a.sparLoser === a.id;
  endSpar(wl, a, o, lost);
  endSpar(wl, o, a, !lost);
}
function endSpar(wl, a, rival, lost) {
  const light = a.sparLight; a.sparStyle = null; a.sparHeading = null; a.sparSince = null;
  a.state = 'idle'; a.sparT = 0; a.sparWith = null; a.sparAt = null; a.sparPath = null; a.sparLight = false; a.wait = 2 + simRandom() * 2;
  // Rutting males fight again within days (a beaten one takes longer to come back), and
  // sparring partners within a week; otherwise a match settles things for a good while.
  const rut = RUT.includes(wl.game.month) && antlered(wl.game.catalog.animals[a.sp], a);
  a.rutCooldown = a.age + (rut ? (lost ? 4 : 2) + simRandom() * 2 : light ? 4 + simRandom() * 3 : 12 + simRandom() * 6); a.socialCooldown = a.rutCooldown;
  if (!rival) return;
  if (light) { a.alertT = 0.8 + simRandom() * 0.6; a.wait = 1 + simRandom(); facePoint(a, rival.x, rival.y); return; } // (break off, look, and go back to grazing)
  if (lost) {
    bolt(wl, a, rival, wl.game.catalog.animals[a.sp].speed * 1.5, 0.6 + simRandom() * 0.4, 0.1);
    // a beaten harem bull loses his cows to the winner
    if (a.haremCenter && wl.agents.some(c => c.haremOf === a.id)) rival.haremCenter = a.haremCenter.slice();
    for (const c of wl.agents) if (c.haremOf === a.id) c.haremOf = rival.id;
  } else { a.alertT = 1.5 + simRandom(); a.wait = a.alertT; facePoint(a, rival.x, rival.y); }
}

// ---------------------------------------------------------------- elk harems
// In the rut a bull elk gathers the cows around him into a harem: they graze close by, he
// circles them, drives back any cow that strays, bugles, and charges any other bull that comes
// near. Bulls without cows hang about at the edge of a harem (satellites) and bugle back; a
// satellite that beats the harem bull in a fight takes his cows. After the rut it breaks up.
const HAREM = new Set(['elk']);
const bull = (def, a) => antlered(def, a) && !young(a, def);
export function harem(wl, a, def) {
  if (!HAREM.has(def.key)) return false;
  if (!RUT.includes(wl.game.month)) { a.haremOf = null; return false; }
  return bull(def, a) ? bullDay(wl, a, def) : cowDay(wl, a, def);
}
// Daily: harems break up when the rut ends, and cows whose bull has gone are free again.
export function haremDay(wl) {
  const rut = RUT.includes(wl.game.month);
  for (const a of wl.agents) {
    if (a.haremOf != null && (!rut || !byId(wl, a.haremOf) || byId(wl, a.haremOf).leaving)) { a.haremOf = null; a.haremSlot = null; }
    if (!rut) { a.rutActive = false; a.haremCenter = null; a.haremAngle = null; a.satelliteSlot = null; }
    else if (wl.game.catalog.animals[a.sp].familyHerd && antlered(wl.game.catalog.animals[a.sp], a)) {
      if (!a.rutActive) {
        // An old bachelor-following walk must end too, even without a roaming trip.
        if ((a.trip != null || a.follow) && a.state === 'walk') { a.state = 'idle'; a.path = null; a.wait = 0; }
        a.follow = false; a.slot = null; a.bachelorSlot = null;
        a.familySettled = null; a.familyRetryUntil = null;
      }
      a.rutActive = true; a.trip = null; a.herdOf = null;
    }
  }
}
// Bugles for the soundscape to hear (js/audio/rut-events.js drains this). Kept short, so a
// headless run with nobody listening never piles them up; it doesn't touch the simulation.
export const bugles = [];
function bugle(a, answer = false) {
  a.bugleT = 0.8 + simRandom() * 0.5; a.wait = a.bugleT + 0.3;
  if (bugles.push({ id: a.id, answer }) > 16) bugles.shift();
}
function bullDay(wl, a, def) {
  a.trip = null; // (no wandering off across the map in the rut)
  if (a.thirst > drinkEvery(wl, a, def) && wl.waterhole(a, def)) return true; // lead the harem down to reachable water
  // gather the unclaimed cows nearby (and win back any whose bull is gone or far away)
  const cows = [];
  for (const c of wl.agents) {
    if (c.sp !== a.sp || c.leaving || bull(def, c) || young(c, def) || dist(c, a) > 12) continue;
    const owner = c.haremOf != null && c.haremOf !== a.id ? byId(wl, c.haremOf) : null;
    if (c.haremOf !== a.id && (!owner || owner.leaving || dist(c, owner) > 15)) { // (only a fight takes another bull's cows)
      c.haremOf = a.id;
      // a cow he gathers stops any long walk she was on, rather than leading him off after her
      if (c.state === 'walk' && !c.follow && c.greet == null) { c.trip = null; c.state = 'idle'; c.path = null; c.wait = 0; }
    }
    if (c.haremOf === a.id) cows.push(c);
  }
  if (cows.length && !a.haremCenter) a.haremCenter = [cows.reduce((s, c) => s + c.x, 0) / cows.length, cows.reduce((s, c) => s + c.y, 0) / cows.length];
  // a rival bull close by: charge him (the fight itself is the usual bout). A bull without
  // cows goes for whoever holds them, rather than another bull hanging about at the edge.
  let rival = null, rd = 144;
  for (const o of wl.agents) {
    if (o === a || o.sp !== a.sp || !bull(def, o) || !available(o) || o.rutCooldown > o.age) continue;
    const d2 = (o.x - a.x) ** 2 + (o.y - a.y) ** 2;
    if (d2 >= 144) continue;
    // (a bull with cows defends them: he takes on a rival that comes near the harem, rather than
    // leaving his cows to chase one across the meadow)
    if (cows.length && a.haremCenter && Math.hypot(o.x - a.haremCenter[0], o.y - a.haremCenter[1]) > 7) continue;
    const score = !cows.length && wl.agents.some(c => c.haremOf === o.id) ? d2 * 0.2 : d2;
    if (score < rd) { rd = score; rival = o; }
  }
  if (rival && !(a.rutCooldown > a.age) && simRandom() < 0.6 && invite(wl, a, rival, def)) {
    if (a.state === 'walk') a.run = 1.6;
    return true;
  }
  if (!cows.length) {
    // a satellite: shadow the nearest harem from its edge, bugling back. Bulls leave their
    // bachelor group for the rut and go looking for a harem wherever it is on the map.
    let master = null, md = Infinity;
    for (const o of wl.agents) if (o !== a && o.sp === a.sp && bull(def, o) && !o.leaving && wl.agents.some(c => c.haremOf === o.id)) {
      const d2 = (o.x - a.x) ** 2 + (o.y - a.y) ** 2; if (d2 < md) { md = d2; master = o; }
    }
    if (!master) return false;
    const home = master.haremCenter || [master.x, master.y], far = Math.hypot(a.x - home[0], a.y - home[1]);
    if (far > 12) {
      // too far to hear: walk over (a long search, unlike the short hops around the harem edge)
      const near = (x, y) => Math.hypot(x + 0.5 - home[0], y + 0.5 - home[1]);
      a.satelliteSlot = null;
      if (!wl.pathTo(a, (j, x, y) => near(x, y) < 9, 8000, near)) return false;
      a.run = 1.5;
      return true;
    }
    if (simRandom() < 0.3) { bugle(a, true); facePoint(a, master.x, master.y); return true; }
    if (!a.satelliteSlot) {
      const angle = a.id * 2.39996, radius = 7 + simRandom() * 2;
      a.satelliteSlot = [Math.cos(angle) * radius, Math.sin(angle) * radius];
    }
    return followCervid(wl, a, home, 'satelliteSlot', 1.4);
  }
  if (simRandom() < 0.3) { bugle(a); return true; }
  // the cow furthest from the others, if she's wandered off: go and turn her back
  const cx = cows.reduce((s, c) => s + c.x, 0) / cows.length, cy = cows.reduce((s, c) => s + c.y, 0) / cows.length;
  if (!a.haremCenter || Math.hypot(cx - a.haremCenter[0], cy - a.haremCenter[1]) > 8) a.haremCenter = [cx, cy];
  let stray = null, sd = 16;
  for (const c of cows) { const d2 = (c.x - cx) ** 2 + (c.y - cy) ** 2; if (d2 > sd) { sd = d2; stray = c; } }
  if (stray) {
    // to her far side, so she heads back toward the others
    const d = Math.sqrt(sd), tx = stray.x + (stray.x - cx) / d * 1.2, ty = stray.y + (stray.y - cy) / d * 1.2;
    stray.wait = 0; stray.haremHome = [cx, cy];
    return wl.pathTo(a, (j, x, y) => Math.hypot(x + 0.5 - tx, y + 0.5 - ty) < 1, 900, (x, y) => Math.hypot(x + 0.5 - tx, y + 0.5 - ty));
  }
  // Graze and watch between patrols; advance around the same herd rather than
  // picking a fresh point across it every time and pulling the cows back and forth.
  if (simRandom() < 0.65) { a.wait = 1.5 + simRandom() * 2; return true; }
  a.haremAngle = (a.haremAngle ?? Math.atan2(a.y - cy, a.x - cx)) + 0.7;
  const ang = a.haremAngle, r = 3, tx = a.haremCenter[0] + Math.cos(ang) * r, ty = a.haremCenter[1] + Math.sin(ang) * r;
  return wl.pathTo(a, (j, x, y) => Math.hypot(x + 0.5 - tx, y + 0.5 - ty) < 1, 600, (x, y) => Math.hypot(x + 0.5 - tx, y + 0.5 - ty));
}
function meetRival(wl, a, o) {
  releaseInvitation(wl, a);
  if (o.leaving || dist(a, o) > 2.5 || !['idle', 'walk'].includes(o.state) || !squareUp(wl, a, o)) { a.alertT = 1.2; facePoint(a, o.x, o.y); }
}
function cowDay(wl, a, def) {
  const b = byId(wl, a.haremOf);
  if (!b || b.leaving) { a.haremOf = null; return false; }
  a.trip = null;
  // the harem drinks together: when the bull is at the water, so are the cows
  const w = wl.game.world, bi = w.inb(Math.floor(b.x), Math.floor(b.y)) ? w.idx(Math.floor(b.x), Math.floor(b.y)) : -1;
  const atWater = b.drinkT > 0 || (bi >= 0 && w.distWater[bi] <= 2);
  if (atWater) {
    b.haremCenter = [b.x, b.y];
    if (a.thirst > 1 && wl.waterhole(a, def)) return true;
  }
  // The cows stay around their grazing centre while the bull patrols it.
  // When he leads them to water, follow his current position instead.
  const home = a.haremHome || (b.waterTrip ? [b.x, b.y] : b.haremCenter || [b.x, b.y]);
  a.haremHome = null;
  return followCervid(wl, a, home, 'haremSlot', 1.5);
}

// Arrived at the end of a walk or a flight with something in mind.
export function arrive(wl, a) {
  a.fromFire = false;
  territoryArrive(wl, a);
  if (a.greet != null) {
    const o = byId(wl, a.greet);
    if (o && HAREM.has(wl.game.catalog.animals[a.sp].key) && RUT.includes(wl.game.month) && bull(wl.game.catalog.animals[a.sp], a) && bull(wl.game.catalog.animals[a.sp], o)) meetRival(wl, a, o);
    else meet(wl, a);
  }
  if (a.goal?.carcass != null) {
    const c = wl.carcasses.find(k => k.id === a.goal.carcass);
    a.goal = null;
    // (a vulture spirals down over it first: bird-behavior.js)
    if (c && Math.hypot(c.x - a.x, c.y - a.y) < 1.6 && !circleDown(wl, a, wl.game.catalog.animals[a.sp], c)) feedAt(a, c);
  }
}

// ---------------------------------------------------------------- fire
// Anything that sees, hears or smells a fire close by gets away from it: herds stampede off,
// birds lift out of the smoke, predators drop a hunt or a kill. They run from the burning ground
// as a whole (the flames weighted by how close they are), avoiding burning tiles where they can.
// Checked a few times a game day, only while something is burning.
const FIRE_R = 7;
export function fleeFire(wl) {
  const w = wl.game.world, fires = [];
  for (let i = 0; i < w.n; i++) if (w.fire[i]) fires.push(i);
  if (!fires.length) return;
  for (const a of wl.agents) {
    const def = wl.game.catalog.animals[a.sp];
    if (a.leaving || def.reef || a.move === 'swim') continue;
    if (a.fromFire && (a.state === 'flee' && a.fleeT > 0.3 || a.state === 'fly')) continue; // (already on its way)
    let sx = 0, sy = 0, sw = 0, near = Infinity;
    for (const i of fires) {
      const dx = i % w.w + 0.5 - a.x, dy = (i / w.w | 0) + 0.5 - a.y;
      if (Math.abs(dx) > FIRE_R || Math.abs(dy) > FIRE_R) continue;
      const d2 = dx * dx + dy * dy;
      if (d2 > FIRE_R * FIRE_R) continue;
      const wt = 1 / (d2 + 0.5);
      sx += dx * wt; sy += dy * wt; sw += wt; near = Math.min(near, d2);
    }
    if (!sw) continue;
    // a far-off glow: some wait and watch before going; close flames: everyone goes now
    const d = Math.sqrt(near);
    if (d > 4 && simRandom() < 0.5) { if (a.state === 'idle') { a.alertT = 1; facePoint(a, a.x + sx / sw, a.y + sy / sw); } continue; }
    const threat = { id: null, x: a.x + sx / sw, y: a.y + sy / sw };
    bolt(wl, a, threat, def.speed * (2 + simRandom() * 0.4), 1.2 + simRandom() * 0.8, d < 2 ? 0 : 0.05 + simRandom() * 0.2, 9);
    a.fromFire = true;
  }
}
