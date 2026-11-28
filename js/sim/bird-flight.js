// How long a bird stays on the wing per flight, by its flight style (decision 0039). Most flights
// are the short hops bird-behavior.js picks; a long flight here is a few legs flown without
// landing (a.bout), turning at each leg's point no more than a circle's 45° step.
import { trait } from '../data/animal-kinds.js';
import { clamp, isWater } from '../config.js';
import { canLand } from './animal-terrain.js';
import { simRandom } from './sim-random.js';
import { territoryRadius } from './animal-territory.js';
export { FLIGHT_STYLES } from '../data/animal-kinds.js';

// 'soar' rides the air in wide circles (hawks, eagles, vultures), 'waterfowl' flies fast and far
// between waters (ducks), 'aerial' feeds or travels on the wing (seabirds), 'wade' flies between
// shallows (herons, cranes), 'perch' hops from perch to perch (most songbirds, parrots), 'still'
// sits and waits on a perch and flies only short hops (owls, perch-hunting raptors).
export const flightStyle = def => trait(def, 'flightStyle') ?? (def.soar ? 'soar' : trait(def, 'wades') ? 'wade' : 'perch');

// Per style: the chance a decision is a long flight, how far away it lands (tiles), and how many
// laps it circles its landing spot before it comes down (radius in tiles). Real songbirds mostly
// hop perch to perch and only now and then cross the country; ducks fly fast and far between
// waters and circle once or twice before dropping in; seabirds sweep about on the wing.
export const BOUTS = {
  perch: { chance: 0.08, reach: [14, 30], laps: [0, 0], r: [0, 0] },
  waterfowl: { chance: 0.25, reach: [10, 35], laps: [0.75, 1.5], r: [3, 5] },
  aerial: { chance: 0.6, reach: [8, 25], laps: [1, 2], r: [4, 7] },
};
const STEP = Math.PI / 4, SWITCH = 1; // (circle points 45° apart; it turns for the next one a tile short)
const between = ([lo, hi]) => lo + simRandom() * (hi - lo);

// Start a long flight if its style rolls one and a landing spot `good(i)` lies in reach. True when
// it's on its way.
export function longFlight(wl, a, def, good) {
  const bout = BOUTS[flightStyle(def)];
  if (!bout || simRandom() >= bout.chance) return false;
  const w = wl.game.world, [lo, hi] = bout.reach, keep = within(wl, a, def);
  let to = -1;
  for (let k = 0; k < 60 && to < 0; k++) {
    const d = lo + simRandom() * (hi - lo), h = simRandom() * Math.PI * 2;
    const x = Math.floor(a.x + Math.cos(h) * d), y = Math.floor(a.y + Math.sin(h) * d);
    if (w.inb(x, y) && x > 1 && y > 1 && x < w.w - 2 && y < w.h - 2) { const i = w.idx(x, y); if (canLand(w, i, def) && !w.fire[i] && keep(x + 0.5, y + 0.5) && good(i)) to = i; }
  }
  if (to < 0) return false;
  const tx = to % w.w + 0.3 + simRandom() * 0.4, ty = (to / w.w | 0) + 0.3 + simRandom() * 0.4, legs = [];
  const laps = between(bout.laps);
  if (laps > 0) {
    // round its landing spot, from the side it comes in on, the circle tightening as it comes down
    const r = between(bout.r), dir = simRandom() < 0.5 ? -1 : 1, n = Math.max(2, Math.round(laps * 8)), th = Math.atan2(a.y - ty, a.x - tx);
    for (let s = 1; s <= n; s++) {
      const rr = r * (1 - 0.6 * s / n);
      legs.push([clamp(tx + Math.cos(th + dir * s * STEP) * rr, 1, w.w - 1), clamp(ty + Math.sin(th + dir * s * STEP) * rr, 1, w.h - 1)]);
    }
  } else {
    // a gentle curve: one point off the straight line, a fifth to a third of the way out to the side
    const dx = tx - a.x, dy = ty - a.y, off = (0.2 + simRandom() * 0.13) * (simRandom() < 0.5 ? -1 : 1);
    legs.push([clamp(a.x + dx / 2 - dy * off, 1, w.w - 1), clamp(a.y + dy / 2 + dx * off, 1, w.h - 1)]);
  }
  legs.push([tx, ty]);
  a.bout = { legs, k: 0 };
  a.tx = legs[0][0]; a.ty = legs[0][1];
  a.state = 'fly'; a.flying = true; a.path = null; a.bird = null; a.birdGround = false;
  return true;
}

// Where a long flight may land: inside its home range or territory when it has one, so it isn't
// called straight back (home-range.js homeChoose, animal-territory.js territorialChoose).
function within(wl, a, def) {
  const w = wl.game.world, h = a.home, t = a.territory;
  const hc = h && [h.center % w.w + 0.5, (h.center / w.w | 0) + 0.5], tc = t && [t.home % w.w + 0.5, (t.home / w.w | 0) + 0.5];
  const tr = t ? territoryRadius(def, a) : 0;
  return (x, y) => (!hc || Math.hypot(x - hc[0], y - hc[1]) < h.r) && (!tc || Math.hypot(x - tc[0], y - tc[1]) < tr);
}

// Each step of a flight (Wildlife.update 'fly', before it steps): on a long flight, a tile short of
// a leg's point it turns for the next. A bird sent somewhere else meanwhile (a.tx no longer the
// leg's point: a scare, a hunt) has left its long flight.
// With `reached` (stepToward got there in one step: a fast bird or a big step) it turns for the
// next leg whatever the distance. True when it has a further leg to fly. A new bout object each leg,
// never k changed in place: the undo snapshots share the agent's fields (Wildlife.serialize).
export function flyLeg(a, reached = false) {
  const b = a.bout;
  if (!b) return false;
  const leg = b.legs[b.k];
  if (!leg || leg[0] !== a.tx || leg[1] !== a.ty) { a.bout = null; return false; }
  if (b.k === b.legs.length - 1) return false;
  if (!reached && Math.hypot(a.tx - a.x, a.ty - a.y) >= SWITCH) return false;
  const k = b.k + 1;
  a.bout = { legs: b.legs, k }; a.tx = b.legs[k][0]; a.ty = b.legs[k][1];
  return true;
}

// Over what water a duck comes down (isWater, for longFlight's `good`).
export const onWater = w => i => isWater(w.terrain[i]);
