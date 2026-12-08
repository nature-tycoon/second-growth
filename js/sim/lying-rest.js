// Resting grazers (decision 0066): ruminants lie down to chew the cud for a good part of the day,
// more at midday and at night (8-10 hours a day in real cattle and deer); horses doze standing on
// three legs and lie only briefly; pigs lie flat. A rest is a bout of its own, longer than the
// ordinary pause between steps (1-2 days, too short to lie down in), asked between walks in
// chooseTarget. Lying is the idle state with `restPose` set ('lie', 'doze' or 'flat'), never a
// state of its own (0056); the drawing folds the legs (render3d/animals/lie-pose.js).
//
// A resting animal stays as watchful as a standing one: the urgent vigilance (0006) runs as for
// any idle animal, and the look round that chooseTarget would give it at the end of each ordinary
// pause still comes every LOOK days (restStep); anything that alarms it (alertT), a neighbour come
// to greet it or any change of state gets it up at once (wake). A herd lies down with its leader
// and gets up when it does.
import { trait } from '../data/animal-kinds.js';
import { watch } from './animal-life.js';
import { drinkEvery } from './home-range.js';
import { shallows } from './animal-terrain.js';
import { simRandom } from './sim-random.js';
import { animalRadius } from './animal-positioning.js';
import { inRut } from './cervid-groups.js';
import { isMaleVariant } from '../data/animals.js';

// share: of its time a leader (or a lone animal) rests, kept as a balance owed as primates' is (0049),
// so it holds however its decisions fall; bout length (days: one is about 1.4 s at normal speed);
// 'stand': the share of a horse's rests it lies down for, briefly
export const REST_STYLE = {
  cud: { pose: 'lie', share: 0.3, bout: [4, 7] },
  stand: { pose: 'doze', share: 0.25, bout: [2.5, 5], lie: 0.15, lieBout: [1.2, 2.5] },
  flat: { pose: 'flat', share: 0.35, bout: [5, 8] },
};
const OWED = 10; // (days of rest owed or ahead at most)
const LOOK = 1.5;   // days between a resting animal's looks round, as often as an ordinary pause ends
const NEAR = 64;    // a follower lies down by its leader (or a calf by its mother) within 8 tiles (squared)
// (the drawn sun, game.todU, as primate-behavior.js: 0 dawn, 0.42 noon, 0.86 sunset; headless unset, flat)
const NOON = 0.42, DAYLIGHT = 0.86, DAWN_END = 0.975;
export function restShare(share, u) {
  if (u == null) return share;
  if (u > DAYLIGHT && u < DAWN_END) return Math.min(0.9, share * 2); // (cattle and deer lie most of the night)
  return share * (0.7 + 0.6 * Math.max(0, Math.cos(2 * Math.PI * (u - NOON) / DAYLIGHT))); // (and through the midday heat)
}
export const resting = a => a.state === 'idle' && !!a.restPose && a.restUntil > a.age;
export const lyingDown = a => resting(a) && a.restPose !== 'doze';

// Two others of its kind within a body length and a half: it steps off to its place first (herds keep a
// body length between them, 0025; lying down in a knot they held it for the whole rest, motion sweep clump).
function crowded(wl, a) {
  const r = animalRadius(a, wl.game.catalog) / 0.65 * 1.6; let n = 0;
  for (const o of wl.agents) if (o !== a && o.sp === a.sp && !o.leaving && o.mom !== a.id && a.mom !== o.id && Math.abs(o.x - a.x) < r && Math.abs(o.y - a.y) < r && Math.hypot(o.x - a.x, o.y - a.y) < r && ++n >= 2) return true;
  return false;
}
function lie(a, pose, bout, lead = null, after = 0) {
  a.state = 'idle'; a.path = null; a.follow = false; // (a trip it was on goes on after)
  a.wait = bout; a.restUntil = a.age + bout; a.restPose = pose; a.restWith = lead ? lead.id : null;
  if (!lead) a.restBal = (a.restBal || 0) - bout; // (paid up front; a rest cut short is refunded: wake)
  a.restLook = LOOK * (0.5 + simRandom() * 0.5);
  a.restFrom = a.age + after; // (drawn going down from then: a herd one after another)
}

// Between walks: lie down (or doze) for a rest bout, or not. Followers of a herd go by their leader.
export function restChoose(wl, a, def) {
  const style = REST_STYLE[trait(def, 'rests')];
  if (!style || a.leaving || a.fromFire || a.dormancy || a.drinkT || a.socialWith != null) return false;
  // (a migrating herd on the move grazes as it goes, 0052: it rests only between trips, and half as much)
  if (def.crossing && (a.trip != null || a.landed || a.follow)) return false;
  // (an antlered male in the rut hardly lies down: he guards his hinds and meets challengers, and barely
  // eats or rests for weeks. Lying, a harem bull was never challenged: cervid-behavior-check, 2026-12-07)
  if (def.sprite.male?.antlers && inRut(wl.game) && isMaleVariant(def, a)) return false;
  if (wl.drinks(def) && a.thirst >= drinkEvery(wl, a, def)) return false; // (due a drink: water first, as waterhole goes)
  const w = wl.game.world, x = Math.floor(a.x), y = Math.floor(a.y);
  if (!w.inb(x, y)) return false;
  const i = w.idx(x, y);
  if (w.fire[i] || shallows(w, i) || w.distWater[i] === 0) return false;
  // (a calf lies down by its mother, a herd by its leader)
  const mom = a.mom != null ? wl.ids.get(a.mom) : null, lead = mom && !mom.leaving ? mom : def.herd ? wl.herdLeader(a) : a;
  {
    if (lead && lead !== a) {
      if (!resting(lead) || (lead.x - a.x) ** 2 + (lead.y - a.y) ** 2 > NEAR || crowded(wl, a)) return false;
      lie(a, lead.restPose, Math.max(1, lead.restUntil - a.age + (simRandom() - 0.5) * 0.6), lead);
      return true;
    }
  }
  // (the rest owed: its share of the time since it last asked, by the time of day)
  const now = a.age, el = a.restAsked == null ? 0 : Math.min(30, now - a.restAsked);
  if (a.restAsked == null) a.restBal = (simRandom() - 0.3) * 6 * style.share; // (one just arrived starts part way through its day)
  a.restAsked = now;
  a.restBal = Math.max(-OWED, Math.min(OWED, a.restBal + restShare(style.share, wl.game.todU) * el * (def.crossing ? 0.5 : 1)));
  if (a.restBal <= 0) return false;
  const brief = style.lie && simRandom() < style.lie, [b0, b1] = brief ? style.lieBout : style.bout;
  lie(a, brief ? 'lie' : style.pose, b0 + simRandom() * (b1 - b0));
  if (def.herd) herdLies(wl, a, def);
  return true;
}
// A herd lies down together (cattle, deer and antelope rest in step): the leader's herd standing
// about it with room to lie, and their calves by them, go down with it, each a moment after the last;
// one still walking to its place joins when it gets there (restChoose).
function herdLies(wl, lead, def) {
  for (const o of wl.agents) {
    if (o === lead || o.sp !== lead.sp || o.leaving || o.fromFire || def.crossing && (o.trip != null || o.landed || o.follow) || o.restPose || o.state !== 'idle' || o.drinkT || o.socialWith != null || o.alertT > 0 || o.dormancy) continue;
    if ((o.x - lead.x) ** 2 + (o.y - lead.y) ** 2 > NEAR || wl.drinks(def) && o.thirst >= drinkEvery(wl, o, def) || crowded(wl, o)) continue;
    const mom = o.mom != null ? wl.ids.get(o.mom) : null;
    if (!(mom ? mom === lead || mom.herdOf === lead.id || wl.herdLeader(mom) === lead : wl.herdLeader(o) === lead)) continue;
    const w = wl.game.world, x = Math.floor(o.x), y = Math.floor(o.y);
    if (!w.inb(x, y) || w.fire[w.idx(x, y)] || shallows(w, w.idx(x, y)) || w.distWater[w.idx(x, y)] === 0) continue;
    lie(o, lead.restPose, Math.max(1, lead.restUntil - o.age + (simRandom() - 0.5) * 0.6), lead, 0.1 + simRandom() * 0.6);
  }
}

// Each step of a resting animal (animals.js idle case, before its wait counts down): up at once when
// anything stirs it, up with its leader, and a look round every LOOK days.
export function restStep(wl, a, def, dt) {
  if (!a.restPose) return;
  if (!resting(a) || a.alertT > 0 || a.socialWith != null || a.greetT > 0 || a.drinkT) { wake(a); return; }
  if (a.restWith != null) {
    const lead = wl.ids.get(a.restWith);
    if (!lead || !resting(lead)) { a.restWith = null; a.wait = Math.min(a.wait, 0.1 + simRandom() * 0.4); return; }
  }
  if ((a.restLook -= dt) <= 0) { a.restLook = LOOK; if (watch(wl, a, def)) wake(a); }
}
// Up: the rest is over (its wait may run on; a change of state takes it from here).
export function wake(a) {
  if (a.restUntil > a.age) { // (cut short: up and on, not standing out the rest of the bout; a leader's rest refunded)
    if (a.restWith == null) a.restBal = (a.restBal || 0) + a.restUntil - a.age;
    a.wait = Math.min(a.wait, Math.max(a.alertT || 0, 0.3));
  }
  a.restPose = null; a.restUntil = 0; a.restWith = null;
}
