// The rounds of a hunter whose home range is bigger than the farm (trait `travels`: the cougar). Rather
// than keep to a core, it goes from one lying-up place to the next, over all the ground that suits it:
// along cover, the edges of the woods and beaten trails, round the herds it isn't hunting, a different
// bed each time. After a big kill it beds down near by and goes back to eat until it is finished.
// Its home (0013) is the bed it is using, so water and local wandering start from there. Decision 0013.
import { F, isWater, clamp } from '../config.js';
import { valueNoise } from '../rng.js';
import { preyFor } from '../data/animals.js';
import { huntHunger } from '../data/animal-activity.js';
import { trait } from '../data/animal-kinds.js';
import { passable } from './animal-terrain.js';
import { simRandom } from './sim-random.js';

const LEG = [16, 70], LONG = 130; // (how far a leg goes, in path cost: about 12 to 45 tiles; LONG: when nothing nearer will do)
const REST = [1.5, 3];             // days it lies up at each bed, on the animals' clock
const MEAL = [2.5, 4.5];          // days between its meals at a kill, on the same clock
const KEEP = 10;                  // beds it remembers, so it doesn't go straight back
const SHY = 8;                    // tiles it leaves between itself and prey it isn't out to hunt
const HOLD = 6;                   // and this close to them it stops
const RETRY = 5;                  // days before it looks again when there was no way to any bed

const pick = ([lo, hi]) => lo + simRandom() * (hi - lo);
const away = (w, a, j) => Math.hypot(a.x - (j % w.w + 0.5), a.y - ((j / w.w | 0) + 0.5));
const rounds = a => a.rounds ||= { bed: -1, beds: [], until: null, kill: null, eatAt: 0 };
const covered = (w, j) => w.tree[j] && w.treeG[j] > 0.4 || w.shrub[j] && w.shrubG[j] > 0.4;

export const travels = (def, a) => !!trait(def, 'travels') && !a.leaving && !a.juvenile && a.mom == null && a.passUntil == null;
// A meal at a big kill, to come back to (startFeed, feedAt): it lies up in cover near by until the next.
export function rememberKill(a, c) { const R = rounds(a); R.kill = c.id; R.eatAt = a.age + (a.feedT || 0) + pick(MEAL); R.bed = -1; R.until = R.after = null; }
// The bed it is using or walking to, its home (home-range.js ensureHome), or -1.
export const bedOf = (def, a) => trait(def, 'travels') ? a.rounds?.bed ?? -1 : -1;

// What it does between hunts: lies up, sets off for the next bed, or goes back to its kill.
export function roundsChoose(wl, a, def) {
  if (!travels(def, a)) return false;
  const w = wl.game.world, R = rounds(a);
  const c = R.kill == null ? null : wl.carcasses.find(k => k.id === R.kill && k.meals > 1 && k.t > 1); // (the last of it is left to the scavengers)
  if (!c && R.kill != null) { R.kill = null; R.until = null; }
  // The post-feed wait can outlast the meal timer. First lie up, or try and fail to find a bed.
  if (c && a.age >= R.eatAt && (R.until != null || R.bed < 0 && R.after != null)) {
    R.eatAt = a.age + pick(MEAL);
    if (wl.pathTo(a, (j, x, y) => Math.hypot(x + 0.5 - c.x, y + 0.5 - c.y) < 1.2, 3000)) { a.goal = { carcass: c.id }; return true; }
  }
  if (R.bed >= 0 && away(w, a, R.bed) < 2) {
    if (R.until == null) { R.until = a.age + pick(REST); R.beds.unshift(R.bed); R.beds.length = Math.min(R.beds.length, KEEP); }
    if (a.age < R.until || c) { a.wait = 1 + simRandom() * 1.5; return true; }
  }
  // (put off on the way, by a hunt or a drink: on to the same bed. Rested, or none yet: the next one)
  if (R.bed >= 0 && R.until == null && setOff(wl, a, def, R.bed, null)) return true;
  R.until = null;
  if (a.age < (R.after || 0)) return false;
  if (setOff(wl, a, def, -1, c)) return true;
  R.bed = -1; R.after = a.age + RETRY;
  return false; // (nowhere to go: it potters about where it is, like any other animal)
}

const nearHerd = (herds, x, y, r) => { for (let k = 0; k < herds.length; k += 2) if ((herds[k] - x) ** 2 + (herds[k + 1] - y) ** 2 < r * r) return true; return false; };

// The way to its bed `to`, or to a new one it picks (near `kill`, when it has one), as one bounded
// cheapest-way search from where it stands: a few milliseconds, about once in ten of the animals' days.
let cost = null, from = null, seen = null, herdD = null, stamp = 0; // (herdD: how far each tile is from the nearest prey, up to SHY)
function setOff(wl, a, def, to, kill) {
  const w = wl.game.world, W = w.w, suit = wl.suit[a.sp], R = a.rounds;
  if (!w.inb(Math.floor(a.x), Math.floor(a.y))) return false;
  if (!seen || seen.length < w.n) { cost = new Float32Array(w.n); from = new Int32Array(w.n); seen = new Int32Array(w.n); herdD = new Float32Array(w.n); }
  stamp++;
  const hunting = !kill && a.hunger >= huntHunger(def) && a.age >= (a.stalkAfter || 0); // (then it goes where the herds are, not round them)
  const herds = [], diet = new Set((preyFor(def, wl.game) || []).map(k => wl.game.catalog.animal[k]?.index));
  for (const o of wl.agents) if (diet.has(o.sp) && !o.leaving) herds.push(o.x, o.y);
  if (!hunting) {
    herdD.fill(SHY);
    for (let k = 0; k < herds.length; k += 2) {
      const hx = herds[k], hy = herds[k + 1];
      for (let y = Math.max(0, Math.floor(hy - SHY)); y <= Math.min(w.h - 1, hy + SHY); y++) for (let x = Math.max(0, Math.floor(hx - SHY)); x <= Math.min(W - 1, hx + SHY); x++) {
        const d = Math.hypot(hx - x, hy - y), j = y * W + x; if (d < herdD[j]) herdD[j] = d;
      }
    }
  }
  const salt = a.id * 31 + R.beds.length + (R.beds[0] ?? 0), heap = [], start = w.idx(Math.floor(a.x), Math.floor(a.y));
  const push = (j, g) => { const e = [g, j]; heap.push(e); let k = heap.length - 1; while (k) { const up = (k - 1) >> 1; if (heap[up][0] <= g) break; heap[k] = heap[up]; k = up; } heap[k] = e; };
  const pop = () => { const top = heap[0], e = heap.pop(); if (heap.length) { let k = 0; while (k * 2 + 1 < heap.length) { let n = k * 2 + 1; if (n + 1 < heap.length && heap[n + 1][0] < heap[n][0]) n++; if (e[0] <= heap[n][0]) break; heap[k] = heap[n]; k = n; } heap[k] = e; } return top; };
  // How hard a step is: easy under trees and brush, along their edge and on a beaten trail, dear out in
  // the open, through water, on a steep slope and close to the herds. The noise bends it with the land.
  const step = (i, j) => {
    const x = j % W, y = (j / W) | 0;
    let s = covered(w, j) ? 0.75 : w.nbCanopy[j] > 0.15 ? 0.95 : 1.5;
    const worn = (Math.abs(i - j) === 1 ? w.trailE : w.trailS)?.[Math.min(i, j)] || 0;
    if (worn > 0.09) s -= 0.25;
    if (isWater(w.terrain[j])) s += 1.5;
    if (x === 0 || y === 0 || x === W - 1 || y === w.h - 1) s += 2;
    s += Math.min(0.6, Math.abs(w.tileH(x, y) - w.tileH(i % W, (i / W) | 0)) * 0.3) + 0.5 * valueNoise(x, y, 4, salt);
    return hunting ? s : s + (SHY - herdD[j]) * 1.5;
  };
  // (a herd close by that it isn't hunting: it turns its back on them, rather than walking through)
  let hx = 0, hy = 0, hd = 9;
  if (!hunting && !kill) for (let k = 0; k < herds.length; k += 2) { const d = Math.hypot(herds[k] - a.x, herds[k + 1] - a.y); if (d < hd) { hd = d; hx = (herds[k] - a.x) / (d || 1); hy = (herds[k + 1] - a.y) / (d || 1); } }
  let best = -1, bs = 0;
  cost[start] = 0; from[start] = -1; seen[start] = stamp; push(start, 0);
  while (heap.length) {
    const [g, i] = pop();
    if (g !== cost[i] && Math.abs(g - cost[i]) > 1e-4) continue;
    if (g > LONG || to < 0 && best >= 0 && g > LEG[1]) break;
    if (i === to) { best = i; break; }
    const x = i % W, y = (i / W) | 0;
    if (to < 0 && suit[i] > 0.3 && covered(w, i) && w.distWater[i] > 1 && w.feature[i] !== F.FENCE) {
      let sc = suit[i] * (0.7 + 0.6 * simRandom());
      if (kill) { const d = Math.hypot(x + 0.5 - kill.x, y + 0.5 - kill.y); sc *= d < 2 || d > 5.5 ? 0.02 : 1; }
      else if (g < LEG[0]) sc = 0;
      else {
        for (let k = 0; k < R.beds.length; k++) sc *= clamp(Math.hypot(R.beds[k] % W - x, (R.beds[k] / W | 0) - y) / 20 + k / (KEEP + 6), 0.03, 1);
        sc *= Math.min(1, 0.2 + Math.hypot(a.x - x, a.y - y) / 30);
        if (hx || hy) { const l = Math.hypot(x + 0.5 - a.x, y + 0.5 - a.y) || 1; if (((x + 0.5 - a.x) * hx + (y + 0.5 - a.y) * hy) / l > 0.2) sc *= 0.05; }
        if (hunting && nearHerd(herds, x, y, 10)) sc *= 1.6;
      }
      if (sc > bs) { bs = sc; best = i; }
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const xx = x + dx, yy = y + dy;
      if (!w.inb(xx, yy)) continue;
      const j = w.idx(xx, yy);
      if (w.fire[j] || !passable(w, j, a)) continue;
      const h = g + step(i, j);
      if (seen[j] === stamp && h >= cost[j]) continue;
      seen[j] = stamp; cost[j] = h; from[j] = i; push(j, Math.fround(h));
    }
  }
  if (best < 0 || best === start || to >= 0 && best !== to) return false;
  const path = [];
  for (let i = best; i !== start && i >= 0; i = from[i]) path.push(i);
  a.path = path; a.state = 'walk'; R.bed = best; R.until = null;
  return true;
}

// Walking up on prey it isn't out to hunt (it has eaten, has just tried, or is off to drink): it goes
// round, the way planned again when the herd has moved across it, and come close all the same it
// stops and holds still a while, letting them move on (noticePrey, animal-life.js).
export function goRound(wl, a, def) {
  if (a.state !== 'walk' || !travels(def, a) || a.goal) return;
  const R = rounds(a), next = a.path?.[a.path.length - 1];
  if (next == null) return;
  const diet = preyFor(def, wl.game), W = wl.game.world.w, nx = next % W + 0.5, ny = (next / W | 0) + 0.5;
  let near = SHY, closing = false;
  for (const o of wl.agents) {
    const d = Math.hypot(o.x - a.x, o.y - a.y);
    if (d < near && !o.leaving && diet.includes(wl.game.catalog.animals[o.sp].key)) { near = d; closing = Math.hypot(o.x - nx, o.y - ny) < d; }
  }
  if (!closing) return;
  if (near < HOLD && a.age >= (R.hold || 0)) {
    if (a.age - (R.heldAt ?? -99) > 4) R.holds = 0; // (another herd, another day)
    R.heldAt = a.age;
    // (still in its way after four waits: to another bed, away from them; or past them, if it is off to drink)
    if ((R.holds = (R.holds || 0) + 1) > 4) { R.holds = 0; R.hold = a.age + 4; if (!a.waterTrip) { R.bed = -1; setOff(wl, a, def, -1, null); } return; }
    a.state = 'idle'; a.path = null; a.wait = 1 + simRandom(); return;
  }
  if (R.bed >= 0 && a.path[0] === R.bed && a.age >= (R.round || 0)) { R.round = a.age + 0.6; setOff(wl, a, def, R.bed, null); }
}
