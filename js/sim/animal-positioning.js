// Local spacing in tile units, using the same display scale as the models. No geometry or
// physics engine is needed: only animals in neighbouring spatial buckets are compared.
import { drawDef, animalDef } from '../data/animals.js';
import { activeCatalog } from '../data/catalog.js';
import { T, F, isWater, clamp, DAYS_PER_YEAR, lifeAge } from '../config.js';
import { adultAnimalScale } from '../render3d/animal-scale.js';
import { lastDry } from './waterline.js';
import { drawnWet } from './drawn-water.js';
import { inWood, past } from './ground-obstacles.js';
import { trait } from '../data/animal-kinds.js';

// The last answer is kept (walkers ask for their own radius several times a step: shape, steer,
// crowd, the spacing rebuild): it depends only on these fields of the animal and the catalog, so
// the same ones give the same number. (age moves every step, so it never outlives a step)
const LAST = { a: null, catalog: null, sp: -1, id: -1, age: NaN, lag: NaN, juvenile: undefined, passageDef: undefined, r: 0 };
export function animalRadius(a, catalog = activeCatalog) {
  const m = LAST;
  if (m.a === a && m.catalog === catalog && m.age === a.age && m.lag === a.lag && m.sp === a.sp && m.id === a.id &&
    m.juvenile === a.juvenile && m.passageDef === a.passageDef) return m.r;
  const r = radiusOf(a, catalog);
  m.a = a; m.catalog = catalog; m.age = a.age; m.lag = a.lag; m.sp = a.sp; m.id = a.id; m.juvenile = a.juvenile; m.passageDef = a.passageDef; m.r = r;
  return r;
}
function radiusOf(a, catalog) {
  const def = drawDef(animalDef(a, catalog), a), s = def.sprite;
  const age = def.mature > 0 ? clamp(0.55 + 0.45 * lifeAge(a) / (def.mature * DAYS_PER_YEAR), 0.55, 1) : 1;
  return Math.max(0.06, (s.len || s.size || 10) * adultAnimalScale(s) *
    (a.juvenile ? s.juv ?? 0.5 : 1) * age * 0.65);
}

export function facePoint(a, x, y) {
  if (Math.hypot(x - a.x, y - a.y) < 1e-6) return;
  a.heading = Math.atan2(y - a.y, x - a.x);
}

// (a bird that never sits in a crown, a duck, heron or dipper, is on the ground or water under one)
const offCrowns = def => trait(def, 'sitsInCrowns') === false;
// (x, y and grounded: where it would be standing on the ground, without copying the animal)
function layer(w, a, x = a.x, y = a.y, grounded = false) {
  if (a.state === 'dormant') return null;
  if (!grounded && (a.flying || a.alt > 0.05) || a.leaving) return null;
  const tx = Math.floor(x), ty = Math.floor(y);
  if (!w.inb(tx, ty)) return null;
  const i = w.idx(tx, ty), def = w.catalog.animals[a.sp];
  if (def.reef) return 'reef';
  if (a.move === 'tree' || a.move === 'fly' && w.tree[i] && w.treeG[i] > 0.5 &&
    !offCrowns(def)) return 'canopy';
  return isWater(w.terrain[i]) && w.terrain[i] !== T.MARSH ? 'water' : 'ground';
}

// Spacing is rebuilt twice per wildlife substep (several substeps a frame at the faster speeds), so
// the buckets are a flat grid over the map, one array per three-tile square reused each time, and
// the neighbours are walked with plain loops rather than a generator: same buckets, same order.
// (Only animals on the map are bucketed, so a square off the map's edge is always empty.)
// How far a walker veers off its line to pass one in its way (radians): smoothWalk turns no
// further than this toward steer's point, and steer brakes for whoever is walking in that lane.
export const STEER_VEER = 1.0;
// Standing still on the ground: idle, feeding, foraging, picking up or burying an acorn (stash), or a family lead stopped mid-walk to wait
// for its family (a.waitFam: animal-trails.js waitForFamily), which others pass round like any other.
export const standsStill = a => a.state === 'idle' || a.state === 'feed' || a.state === 'forage' || a.state === 'stash' || a.state === 'rub' || a.state === 'shake' || a.state === 'thrash' || a.waitFam?.on != null;
const standing = standsStill;
const HERD_ROOM = 0.85; // (of the two bodies' lengths, centre to centre: about a body length of ground between)
// steer's look ahead, turned by t off its line (dx, dy): can it stand there? The point is left in
// OPEN (no closure or array a call: steer runs for every walker every step).
const OPEN = new Float64Array(2); // (typed: a double kept in a plain variable is boxed afresh on every write)
function openAt(w, a, dx, dy, look, t, canStand) {
  const c = Math.cos(t), s = Math.sin(t), px = a.x + (dx * c - dy * s) * look, py = a.y + (dx * s + dy * c) * look;
  if (!(w.inb(Math.floor(px), Math.floor(py)) && canStand(w, w.idx(Math.floor(px), Math.floor(py)), a))) return false;
  OPEN[0] = px; OPEN[1] = py;
  return true;
}

export class AnimalSpacing {
  constructor() { this.grid = []; this.gw = 0; this.gh = 0; this.entries = []; this.filled = []; this.fill = new Int32Array(0); this.around9 = []; }
  rebuild(w, agents) {
    this.w = w;
    // (one square of margin all round, for the squares round an animal at the edge)
    const gw = Math.ceil(w.w / 3) + 2, gh = Math.ceil(w.h / 3) + 2;
    if (gw !== this.gw || gh !== this.gh) {
      this.gw = gw; this.gh = gh;
      this.grid = Array.from({ length: gw * gh }, () => []);
      this.fill = new Int32Array(gw * gh); this.filled.length = 0;
    }
    // Each bucket is written over in place, entry by entry in the agents' order, and cut to its new
    // length at the end, rather than emptied and pushed afresh (emptied, an array lets go of its
    // store and grows it again: twice a substep for every bucket). Same entries, same order.
    // (filled: the indices of the buckets that held anyone last time; fill: how many each holds now)
    const grid = this.grid, fill = this.fill, filled = this.filled, was = filled.length;
    for (let k = 0; k < was; k++) fill[filled[k]] = 0;
    // (entry records are reused from the last rebuild rather than made afresh each time)
    const pool = this.entries, catalog = w.catalog; let n = 0;
    // Three-tile buckets also accommodate the largest boosted reef models.
    for (const a of agents) {
      const band = layer(w, a);
      if (band == null) continue;
      const e = pool[n] ||= { a: null, band: null, r: 0, moved: 0, age: NaN, lag: NaN, juvenile: undefined, sp: -1, passageDef: undefined, catalog: null, id: -1 }; n++;
      // (its radius kept from the last rebuild while nothing it depends on has changed: animalRadius.
      // Between a step's second rebuild and the next step's first, no animal has aged)
      if (!(e.a === a && e.age === a.age && e.lag === a.lag && e.juvenile === a.juvenile && e.sp === a.sp && e.id === a.id && e.passageDef === a.passageDef && e.catalog === catalog)) {
        e.r = radiusOf(a, catalog); e.age = a.age; e.lag = a.lag; e.juvenile = a.juvenile; e.sp = a.sp; e.passageDef = a.passageDef; e.catalog = catalog; e.id = a.id;
      }
      e.a = a; e.band = band; e.moved = 0;
      const b = (Math.floor(a.y / 3) + 1) * gw + Math.floor(a.x / 3) + 1, c = fill[b];
      if (!c) filled.push(b);
      grid[b][c] = e; fill[b] = c + 1;
    }
    pool.length = n;
    // (a bucket emptied since last time, then each one filled now, cut to what it holds)
    for (let k = 0; k < was; k++) { const b = filled[k]; if (!fill[b]) grid[b].length = 0; }
    let m = 0;
    for (let k = was; k < filled.length; k++) { const b = filled[k], bucket = grid[b]; if (bucket.length !== fill[b]) bucket.length = fill[b]; filled[m++] = b; }
    filled.length = m;
  }
  // The non-empty buckets round (x, y), row by row. Pass `out` when a loop over one call's buckets
  // could call this again.
  around(x, y, out = this.around9) {
    // (written over in place and cut to length, not emptied and pushed: emptied, the array lets go
    // of its store and grows it again on every call)
    let n = 0;
    const bx = Math.floor(x / 3) + 1, by = Math.floor(y / 3) + 1, gw = this.gw, gh = this.gh, grid = this.grid;
    for (let yy = by - 1; yy <= by + 1; yy++) {
      if (yy < 0 || yy >= gh) continue;
      for (let xx = bx - 1; xx <= bx + 1; xx++) {
        if (xx < 0 || xx >= gw) continue;
        const bucket = grid[yy * gw + xx];
        if (bucket.length) out[n++] = bucket;
      }
    }
    if (out.length !== n) out.length = n;
    return out;
  }
  compatible(a, e, band = layer(this.w, a)) {
    return e.a !== a && band === e.band && (band !== 'reef' ||
      Math.abs((this.w.catalog.animals[a.sp].sprite.swim ?? 0.3) - (this.w.catalog.animals[e.a.sp].sprite.swim ?? 0.3)) < 0.18);
  }
  crowd(a, x, y) {
    let cost = 0;
    const r = animalRadius(a, this.w.catalog);
    const band = layer(this.w, a, x, y, true);
    for (const bucket of this.around(x, y)) for (const e of bucket) if (this.compatible(a, e, band)) {
      const reach = r + e.r + 0.04;
      if (past(x - e.a.x, y - e.a.y, reach)) continue; // (out of touch, it adds nothing: past in ground-obstacles.js)
      cost += Math.max(0, reach - Math.hypot(x - e.a.x, y - e.a.y));
    }
    return cost;
  }
  // One standing still (grazing, resting) right in front of it and touching: steer curves round
  // before contact, so this is one hemmed in, pressing into it (walkStep: a follower stops there).
  // Returns its band ('ground' or 'water'), else null. (A follower stops only on the ground, where
  // herd room then spreads them: stopped touching in the river, a hippo pod stayed clumped.)
  standingAhead(a) {
    const band = layer(this.w, a);
    if (band !== 'ground' && band !== 'water') return null;
    const r = animalRadius(a, this.w.catalog), hx = Math.cos(a.heading ?? 0), hy = Math.sin(a.heading ?? 0);
    for (const bucket of this.around(a.x, a.y)) for (const e of bucket) {
      if (!this.compatible(a, e, band) || !standing(e.a)) continue;
      const ox = e.a.x - a.x, oy = e.a.y - a.y;
      if (past(ox, oy, r + e.r + 0.04)) continue;
      const d = Math.hypot(ox, oy);
      if (d < r + e.r + 0.04 && ox * hx + oy * hy > d * 0.7) return band;
    }
    return null;
  }
  // Grazing herd mates leave about a body length of clear ground between them (0025): bodies
  // centre to centre about 1.7 lengths apart. How far short of that (x, y) is, summed over them.
  // (Not for a calf at its mother's side, nor along the bank, where a herd drinks shoulder to shoulder.)
  herdRoom(a, x, y) {
    const def = this.w.catalog.animals[a.sp];
    if (!def.herd || a.mom != null) return 0;
    let short = 0;
    const r = animalRadius(a, this.w.catalog);
    for (const bucket of this.around(x, y)) for (const e of bucket) {
      if (e.a === a || e.a.sp !== a.sp || e.band !== 'ground' || e.a.mom === a.id) continue;
      const room = (r + e.r) / 0.65 * HERD_ROOM;
      if (past(x - e.a.x, y - e.a.y, room)) continue;
      short += Math.max(0, room - Math.hypot(x - e.a.x, y - e.a.y));
    }
    return short;
  }
  restSpot(a, j, ox, oy) {
    const x = j % this.w.w, y = (j / this.w.w) | 0;
    const cost = (px, py) => this.crowd(a, px, py) + this.herdRoom(a, px, py) * 0.2;
    let best = [x + 0.5 + ox, y + 0.5 + oy], score = cost(...best);
    for (let k = 0; k < 8; k++) {
      const angle = (a.id * 2.39996) + k * Math.PI / 4;
      const p = [x + 0.5 + Math.cos(angle) * 0.34, y + 0.5 + Math.sin(angle) * 0.34];
      const s = cost(...p) + 0.015;
      if (s < score) { best = p; score = s; }
    }
    return best;
  }
  // Walking past others: look a little way ahead and curve round anyone in the way, before
  // touching, rather than walking into them and being shoved aside. Keeps to the side it chose so
  // it doesn't wobble, and slows to edge past when there's no room either side. Returns a nearer
  // point to head for and a pace factor, or null to walk straight on.
  steer(a, tx, ty, canStand) {
    const w = this.w, band = layer(w, a);
    if (band == null || band === 'reef') return null;
    let dx = tx - a.x, dy = ty - a.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.05) return null;
    dx /= d; dy /= d;
    const r = animalRadius(a, this.w.catalog), look = Math.min(d, r * 2 + 0.6);
    let needL = 0, needR = 0, any = false; // clearance angle needed passing on the left or the right
    for (const bucket of this.around(a.x, a.y)) for (const e of bucket) {
      if (!this.compatible(a, e, band)) continue;
      const ox = e.a.x - a.x, oy = e.a.y - a.y, reach = r + e.r + 0.04;
      const along = ox * dx + oy * dy, lat = oy * dx - ox * dy; // (lat > 0: it's on the left)
      if (along <= 0.02 || along > look + reach || Math.abs(lat) >= reach) continue;
      // coming the other way: both keep to their own right, so they don't mirror each other's dodge
      const coming = Math.cos(e.a.heading ?? 0) * dx + Math.sin(e.a.heading ?? 0) * dy < -0.5;
      const toward = e.a.state === 'walk' && coming;
      const at = Math.max(0.15, along);
      needL = Math.max(needL, Math.atan2(reach + lat, at) + (toward ? 0.6 : 0));
      needR = Math.max(needR, Math.atan2(reach - lat, at));
      any = true;
    }
    if (!any) { a.avoidSide = 0; return null; }
    // the cheaper side (0 left, 1 right), unless it's already committed to one that still works
    let side = needL < needR ? 0 : 1;
    if (a.avoidSide && (a.avoidSide > 0 ? needL : needR) < 1.3) side = a.avoidSide > 0 ? 0 : 1;
    let need = side === 0 ? needL : needR;
    if (!openAt(w, a, dx, dy, look, Math.min(need, 1.3) * (side === 0 ? 1 : -1), canStand)) {
      side = 1 - side; need = side === 0 ? needL : needR;
      if (!openAt(w, a, dx, dy, look, Math.min(need, 1.3) * (side === 0 ? 1 : -1), canStand)) return null;
    }
    const px = OPEN[0], py = OPEN[1];
    a.avoidSide = side === 0 ? 1 : -1;
    // (and nearly touching one in front, it waits a moment rather than walking into it: one
    // following along behind another, or edging through a resting herd: 0025. In front means in
    // the lane it actually walks, turned aside as far as a walker veers (STEER_VEER), not on the
    // straight line to its target: braking for one it was already stepping round held herds up
    // on half their walking steps through a grazing herd)
    const veer = clamp(Math.min(need, 1.3) * (side === 0 ? 1 : -1), -STEER_VEER, STEER_VEER);
    const ux = dx * Math.cos(veer) - dy * Math.sin(veer), uy = dx * Math.sin(veer) + dy * Math.cos(veer);
    let ahead = Infinity, edging = false; // (room left before it touches the nearest one in that lane)
    for (const bucket of this.around(a.x, a.y)) for (const e of bucket) {
      if (!this.compatible(a, e, band)) continue;
      const ox = e.a.x - a.x, oy = e.a.y - a.y, reach = r + e.r + 0.04, along = ox * ux + oy * uy;
      if (along <= 0.02 || along > look + reach || Math.abs(oy * ux - ox * uy) >= reach * 0.7) continue;
      // (one on a chase or in flight coming at it won't give way: it steps aside rather than waiting
      // in its path, where a bass hunting up a creek pushed another along backwards)
      if (Math.cos(e.a.heading ?? 0) * dx + Math.sin(e.a.heading ?? 0) * dy < -0.5 && (e.a.state === 'hunt' || e.a.state === 'flee')) continue;
      // (nor for one standing still: it won't move off, so waiting behind it only creeps; it edges
      // round instead, easing to 0.65 while it's in the lane (only near contact, walkers pressed
      // into resting buffalo herds). Braking behind a grazing deer held a family's followers at a
      // crawl for up to 12 seconds, queued nose to tail: 2026-11-19. The same in the water: hippos
      // and crocodiles crept through the river behind one resting there)
      if (band !== 'canopy' && standing(e.a)) { edging = true; continue; }
      ahead = Math.min(ahead, along - reach);
    }
    const brake = ahead < 0.08 ? clamp(0.15 + ahead * 5, 0.15, 1) : edging ? 0.65 : 1;
    return [px, py, Math.min(brake, need > 1.3 ? 0.35 : 1 - 0.3 * Math.min(1, need / 1.3))];
  }

  separate(dt, canStand) {
    const w = this.w;
    this.comparisons = 0;
    // Standing, drinking or eating, an animal holds its ground against those walking past: they
    // give way round it, rather than shoving it aside. Between two standing on top of each other,
    // the one only standing about shuffles over (one drinking or eating stays put).
    const settled = a => standsStill(a) || a.drinkT > 0;
    const grazing = a => (a.state === 'idle' || a.state === 'forage') && !(a.drinkT > 0) && !a.juvenile;
    const herd = a => !!w.catalog.animals[a.sp].herd;
    const yields = a => a.state === 'idle' && !(a.drinkT > 0);
    const shift = (e, dx, dy, amount) => {
      const a = e.a;
      // (nudges no quicker than a slow step, except in a chase where everything moves fast)
      const budget = Math.min(0.12, dt * (a.state === 'flee' || a.state === 'hunt' || a.state === 'play' ? 1.8 : settled(a) ? 0.45 : 0.7));
      // A push straight back against the last one is how a crowd that can't spread out (a troop
      // packed into one treetop, a herd jammed against a bank) starts ping-ponging every frame:
      // damp it, so a packed group settles into a slight overlap rather than shaking.
      const back = e.band !== 'reef' && (a.pushX || 0) * dx + (a.pushY || 0) * dy < -0.2; // (fish just veer round each other)
      const d = Math.min(amount * (back ? 0.2 : 1), budget - e.moved);
      if (d <= 0) return false;
      if (a.state === 'rub' && a.rub?.phase !== 'turn') return false; // (up against its tree: others step round it)
      if (a.state === 'shake' && !a.shake?.to) return false; // (paws planted)
      if (a.state === 'thrash' && a.thrash?.phase !== 'turn') return false; // (his antlers on a stem: the same)
      if (a.state === 'bask' && ['climb', 'rest', 'slip'].includes(a.bask?.phase)) return false; // (a turtle up on its log)
      if (a.state === 'spar') return false; // (rivals in a bout hold their ground; others step round them)
      // Drinking animals yield along the bank, not backwards away from the water.
      if (a.drinkT > 0 && a.drinkAt) {
        const hx = Math.cos(a.heading), hy = Math.sin(a.heading), dot = dx * hx + dy * hy;
        dx -= dot * hx; dy -= dot * hy;
      }
      const nx = a.x + dx * d, ny = a.y + dy * d;
      const x = Math.floor(nx), y = Math.floor(ny);
      if (!w.inb(x, y)) return false;
      const j = w.idx(x, y), old = w.idx(Math.floor(a.x), Math.floor(a.y));
      if (!canStand(w, j, a) || w.struct[j] >= 0 ||
        (w.feature[j] === F.FENCE && this.w.catalog.animals[a.sp].fenced) ||
        isWater(w.terrain[j]) !== isWater(w.terrain[old])) return false;
      // Never slip diagonally through a blocked corner.
      if (x !== Math.floor(a.x) && y !== Math.floor(a.y) &&
        (!canStand(w, w.idx(x, Math.floor(a.y)), a) || !canStand(w, w.idx(Math.floor(a.x), y), a))) return false;
      // (nor shoved into a trunk or log it keeps clear of: ground-obstacles.js)
      const def = this.w.catalog.animals[a.sp];
      if (e.band === 'ground' && inWood(w, a, def, nx, ny) && !inWood(w, a, def, a.x, a.y)) return false;
      a.x = nx; a.y = ny; e.moved += d;
      a.pushX = dx; a.pushY = dy;
      // a reef fish nudged aside veers that way, rather than drifting sideways
      if (e.band === 'reef') {
        let turn = Math.atan2(dy, dx) - a.heading;
        turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
        if (Math.abs(turn) < Math.PI * 0.75) a.heading += clamp(turn, -d * 3, d * 3);
      }
      return true;
    };
    const near = [];
    // (compatible, spelled out for the thousands of pairs a step: the ids kept on the entries by
    // rebuild, then the band; only reef fish need the depth test. The same pairs)
    for (const e of this.entries) {
      const ae = e.a, eid = e.id, band = e.band;
      for (const bucket of this.around(ae.x, ae.y, near)) for (const f of bucket) {
        if (eid >= f.id || f.a === ae || f.band !== band || band === 'reef' && !this.compatible(ae, f, band)) continue;
        const a = ae, b = f.a;
        if (a.state === 'hunt' && a.target === b.id || b.state === 'hunt' && b.target === a.id) continue;
        if (a.state === 'spar' && a.sparWith === b.id) continue; // (rivals locked head to head)
        this.comparisons++;
        let dx = a.x - b.x, dy = a.y - b.y;
        // (clearly apart: skip the square root, the slow part of a packed herd's thousands of pairs)
        const reach = e.r + f.r + 0.02 + 1e-6;
        if (dx * dx + dy * dy > reach * reach) {
          // Grazing herd mates standing closer than a body length's clear ground drift apart, a
          // little at a time, as a grazing herd spreads out (0025). Not drinking, nor a calf by its mother.
          if (a.sp !== b.sp || !herd(a) || !grazing(a) || !grazing(b) || a.mom === b.id || b.mom === a.id) continue;
          const room = (e.r + f.r) / 0.65 * HERD_ROOM, d2 = dx * dx + dy * dy;
          if (d2 >= room * room || e.band !== 'ground') continue;
          const d = Math.sqrt(d2), gap = (room - d) * 0.04;
          shift(e, dx / d, dy / d, gap); shift(f, -dx / d, -dy / d, gap);
          continue;
        }
        let d = Math.hypot(dx, dy);
        const overlap = e.r + f.r + 0.025 - d;
        if (overlap <= 0.005) continue;
        if (d < 1e-6) { const angle = (a.id + b.id * 7) * 2.39996; dx = Math.cos(angle); dy = Math.sin(angle); d = 1; }
        dx /= d; dy /= d;
        if (e.band !== 'reef' && (settled(a) || settled(b))) {
          if (!settled(a) || !settled(b)) {
            const aStill = settled(a), still = aStill ? e : f, walker = aStill ? f : e, s = aStill ? -1 : 1;
            // (one hemmed in, getting nowhere: those only standing about shuffle aside to let it through)
            const squeeze = yields(still.a) && walker.a.moveProgress?.stalled > 0.5;
            if (shift(walker, dx * s, dy * s, overlap * (squeeze ? 0.5 : 1)) && !squeeze || !yields(still.a)) continue;
            shift(still, -dx * s, -dy * s, overlap * (squeeze ? 0.5 : 1));
            continue;
          }
          if (yields(a) !== yields(b)) {
            const aYields = yields(a), mover = aYields ? e : f, s = aYields ? 1 : -1;
            if (shift(mover, dx * s, dy * s, overlap)) continue;
          }
        }
        const ea = shift(e, dx, dy, overlap * 0.5), fb = shift(f, -dx, -dy, overlap * 0.5);
        if (!ea && fb) shift(f, -dx, -dy, overlap * 0.5);
        if (!fb && ea) shift(e, dx, dy, overlap * 0.5);
      }
    }
    for (const e of this.entries) if (!e.moved && e.a.pushX) { e.a.pushX = 0; e.a.pushY = 0; }
  }
}

// How far a drinker's middle stands from the drawn water, in body lengths. Every model's forefeet are about 0.3 of its
// length ahead of its middle, and with its head down its muzzle is further on than that: so the feet stay on the bank
// and the muzzle is over the water, whatever its size (drink-reach-check measures every species).
export const DRINK_STAND = 0.33;
const OUT = 1.1, INSET = 0.4; // (tiles out from the bank tile's middle: how far it looks for the drawn water, and stands at most, clear of the water tile by more than waterhole's arrival)
const SPREAD = [-1, -0.5, 0.5, 1].map(s => [Math.cos(s) * 0.9, Math.sin(s) * 0.9]);
// A bank to drink at: the drawn water in reach from it (a river's can lie most of a tile out from its bank tile), and room.
export const inReach = bank => !!bank && !(bank.short > 0.05);
export const drinkable = bank => inReach(bank) && bank.crowd < 0.08;

// A real shoreline edge and several places along it. Distance-to-water fields alone can
// describe a dry diagonal corner; the animal needs an actual water tile to face.
export function shoreSpot(w, a, j, spacing, canStand) {
  if (!canStand(w, j, a) || w.struct[j] >= 0) return null;
  const land = a.move === 'ground' && !w.catalog.animals[a.sp]?.reef; // (a land walker drinks from the bank, never standing in the water: 0025)
  if (land && isWater(w.terrain[j])) return null;
  if (a.move === 'fly' && w.tree[j] && w.treeG[j] > 0.5 &&
    !offCrowns(w.catalog.animals[a.sp])) return null;
  const x = j % w.w, y = (j / w.w) | 0;
  // (a walker goes by the drawn water; a bird, which bathes and wades here too, by the simulated waterline)
  const wet = a.move !== 'fly' ? drawnWet(w) : null, stand = animalRadius(a, w.catalog) / 0.65 * DRINK_STAND;
  let best = null, score = Infinity;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (!w.inb(x + dx, y + dy)) continue;
    const water = w.idx(x + dx, y + dy);
    if (!isWater(w.terrain[water]) || w.feature[water] === F.CULVERT || w.struct[water] >= 0) continue;
    for (let k = 0; k < 5; k++) {
      const t = 0.18 + k * 0.16, cx = dx ? x + 0.5 : x + t, cy = dy ? y + 0.5 : y + t; // (t along the edge; distances from here, out toward the water)
      const wx = cx + dx * 0.55, wy = cy + dy * 0.55; // (faces the water tile itself, straight ahead)
      let px, py, short = 0;
      if (wet) {
        // Out from the landward side to the first drawn water, then back by its reach.
        // (past any other water behind: a neck of land between two)
        let out = -0.9;
        while (out < OUT && wet(cx + dx * out, cy + dy * out)) out += 0.06;
        if (out >= OUT) continue;
        while (out < OUT && !wet(cx + dx * out, cy + dy * out)) out += 0.06;
        for (const b of [0.03, 0.015]) if (out < OUT && wet(cx + dx * (out - b), cy + dy * (out - b))) out -= b;
        let at = Math.min(out - stand, INSET);
        // (a shore on the slant or a bend: back until the water to either side isn't nearer than that either)
        for (let n = 0; n < 12 && SPREAD.some(([c, s]) => wet(cx + dx * (at + stand * c) - dy * s * stand, cy + dy * (at + stand * c) + dx * s * stand)); n++) at -= 0.025;
        px = cx + dx * at; py = cy + dy * at; short = Math.max(0, out - INSET - stand);
      } else {
        // Stand at the simulated waterline, not the tile edge: a carved creek's water reaches part-way
        // up the bank tile, so walk from the landward side toward the water and stop where it's
        // still dry (where the water covers the near approach, start further back).
        let sx = cx - dx * 0.9, sy = cy - dy * 0.9, dry = lastDry(w, sx, sy, wx, wy, 18);
        if (!dry) { sx -= dx * 0.9; sy -= dy * 0.9; dry = lastDry(w, sx, sy, wx, wy, 30); }
        if (!dry) continue;
        const back = Math.min(0.12, Math.hypot(dry[0] - sx, dry[1] - sy)); // (the body stands a little up the bank)
        px = dry[0] - dx * back; py = dry[1] - dy * back;
      }
      if (!w.inb(Math.floor(px), Math.floor(py))) continue;
      const pj = w.idx(Math.floor(px), Math.floor(py));
      if (pj !== j && (!canStand(w, pj, a) || w.struct[pj] >= 0 || (land || !wet) && isWater(w.terrain[pj]))) continue;
      const crowd = spacing.crowd(a, px, py), spot = { x: px, y: py, water: [wx, wy], crowd, short };
      // (one it can drink at before any it can't: a full place in reach mustn't hide a free one)
      const s = crowd * 8 + short * 4 + Math.hypot(a.x - px, a.y - py) + (drinkable(spot) ? 0 : 100);
      if (s < score) { score = s; best = spot; }
    }
  }
  return best;
}
