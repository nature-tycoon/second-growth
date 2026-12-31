// Wildlife's numbers (part of the Wildlife class, sim/animals.js): habitat suitability and room
// (K), births, deaths and arrivals each month, animals leaving the map, the daily tick, and
// releases by the player.

import { T, F, isWater, clamp, DAYS_PER_YEAR, lifeAge } from '../config.js';
import { many, cap, preyFor, preyPer, isMale, isMaleVariant } from '../data/animals.js';
import { trait } from '../data/animal-kinds.js';
import { browseSapling, hungryPredator, foodDeparture } from './ecological-pressure.js';
import { canStartHunt, leaveBody, haremDay } from './animal-life.js';
import { inRut } from './cervid-groups.js';
import { shelteredDormant } from './animal-dormancy.js';
import { grazeDay, decayGrazing } from './grazing.js';
import { herbivoryDay, rubSapling } from './herbivory.js';
import { stripBark, barkDay } from './bark-stripping.js';
import { decayTrails } from './animal-trails.js';
import { wallowVisit } from './wallows.js';
import { mastFeed } from './acorns.js';
import { decayRisk } from './predation-risk.js';
import { dormancySeason } from '../data/animal-dormancy.js';
import { huntHunger } from '../data/animal-activity.js';
import { passable, canLand } from './animal-terrain.js';
import { simRandom } from './sim-random.js';
import { swimDepth } from './waterline.js';
import { strandedDies } from './fish-wriggle.js';
import { crossingColumn } from './migration-route.js';
import { territory, livesAlone, Animal, inRiver, spotIn, WITH_MOM } from './wildlife-shared.js';
import { waitAtFence, waitingAtFence, waterGapClosed } from './fence-gate.js';

const LEAVE_DAYS = 20; // (days a leaving animal has to get off the map: a walk off takes one or two)

export const migrationFenceCount = w => {
  let count = 0;
  for (let x = 0; x < w.w; x++) if (w.feature[w.idx(x, 0)] === F.FENCE) count++;
  return count;
};

export function arrivalFinding(def, st) {
  if (st.pop > 0 || st.discovered || def.quick) return 1;
  const ramp = def.season ? def.season.length / 12 : 1;
  return clamp(((st.ready || 0) - 3 * ramp) / (16 * ramp), 0, 1);
}

// Young born here that leave home once independent to find a patch of their own: the walkers and
// waders that don't live in herds (herds and deer families keep their young with them).
const disperses = def => !def.herd && !def.familyHerd && !def.patrol && !def.reef && (def.move === 'ground' || def.move === 'semi');

// Why a species' last animal went (speciesLost): its habitat still holds one (natural), its prey or
// hosts are too few (prey), or the habitat itself is too small (habitat). From the month's capacity.
function lossCause(def, st) {
  const need = def.minK ?? 1;
  if (st.K >= need) return 'natural'; // (and so new ones can still move in: immigration needs K >= minK)
  const food = Math.min(st.preyK ?? Infinity, st.hostK ?? Infinity);
  return food < need && (st.habitatK ?? 0) >= need ? 'prey' : 'habitat';
}

export class WildlifePopulation {
  updateGlobals() {
    const w = this.game.world, st = w.stats || {};
    const g = this.g;
    let conWater = 0, isoWater = 0, oaks = 0, grown = 0;
    const plants = this.game.catalog.plants;
    for (let i = 0; i < w.n; i++) {
      if (w.tree[i] && w.treeG[i] > 0.75) { grown++; if (plants[w.tree[i]]?.masting) oaks++; } // (grown oaks bearing acorns: mastFeed)
      if (!isWater(w.terrain[i]) || w.terrain[i] === T.RIVER) continue;
      if (w.waterQ[i] > 0.45) { if (w.connected[i]) conWater++; else isoWater++; }
    }
    // food for fish-eaters and frog-eaters: whatever swims or croaks on this map
    let fish = 0, frogs = 0;
    for (const a of this.game.catalog.animals) {
      const p = this.state[a.index].pop;
      if (a.move === 'swim' && !a.notPrey) fish += a.special === 'salmon' ? p * 0.5 : p;
      if (a.sprite.kind === 'frog') frogs += p * 0.5;
    }
    g.fishIndex = fish + this.salmon.juveniles * 0.2 + conWater / 12 + isoWater / 30;
    g.cleanWater = conWater; // clean ponds, creeks and marsh linked to the river
    g.mastTrees = oaks; g.grownTrees = grown;
    g.frogIndex = frogs;
    g.snagCount = st.snags || 0;
    g.nestboxCount = st.nestboxes || 0;
    // roosts: old farm buildings (lofts, attics, silos), not parking lots or visitor centers
    g.structureCount = w.structures.filter(s => s && this.game.catalog.structures[s.type]?.roost).length;
    g.berryTiles = st.berry || 0;
    g.forestTiles = st.forest || 0;
    g.matureTiles = st.mature || 0;
    g.meadowTiles = st.meadow || 0;
    g.bigTrees = st.bigTrees || 0;
    g.stats = st; // (map-specific counts, e.g. the suburb's canopy network)
    const m = this.game.month;
    g.salmonBonus = (m >= 7 && m <= 9) ? Math.min(0.6, this.salmon.spawners / 10) : this.salmon.everSpawned ? 0.1 : 0;
  }

  computeSuitability() { for (const _ of this.suitabilityWork()); }

  // computeSuitability in parts, a few species at a time (see Game.dayWork).
  *suitabilityWork() {
    const w = this.game.world;
    this.updateGlobals();
    // What every species' loop asks of a tile besides its own suitability, read once rather than
    // once per species: 1 burning, 2 flooded, 4 river, 8 creek.
    const n = w.n, tile = this.tileFlags?.length === n ? this.tileFlags : (this.tileFlags = new Uint8Array(n));
    for (let i = 0; i < n; i++) {
      const t = w.terrain[i];
      tile[i] = (w.fire[i] ? 1 : w.flood[i] ? 2 : 0) | (t === T.RIVER ? 4 : t === T.CREEK ? 8 : 0);
    }
    const disturb = w.disturb;
    for (const def of this.game.catalog.animals) {
      const map = this.suit[def.index];
      let sum = 0, calmSum = 0, rawSum = 0, salmonHabitat = 0;
      // The river is the neighbours' habitat: animals pass through it, but it counts little toward what lives here.
      const shy = def.shy, onLand = def.move === 'ground', salmon = def.special === 'salmon';
      for (let i = 0; i < n; i++) {
        const raw = def.suit(w, i), f = tile[i];
        let calm = raw;
        let s = raw * (1 - shy * disturb[i]);
        if (f & 1) { s = 0; calm = 0; }
        else if (f & 2 && onLand) { s *= 0.15; calm *= 0.15; }
        map[i] = s;
        const weight = f & 4 ? 0.12 : 1;
        sum += s * weight; calmSum += calm * weight; rawSum += raw * weight;
        if (salmon && s > 0.25 && f & 8) salmonHabitat++;
      }
      const st = this.state[def.index];
      st.suitSum = sum;
      st.baseK = sum / def.hr;
      st.calmK = calmSum / def.hr;
      st.rawK = rawSum / def.hr;
      st.resourceFactor = clamp(def.req(this.g), 0, 1.5);
      let K = st.baseK * st.resourceFactor;
      st.habitatK = K;
      st.preyK = null; st.hostK = null;
      // species it lives off without hunting (vultures follow the herds, dung beetles their dung)
      if (def.needs) {
        let host = 0;
        for (const hk of def.needs) if (this.game.catalog.animal[hk]) host += this.state[this.game.catalog.animal[hk].index].pop;
        st.hostK = host / def.needsPer;
        K = Math.min(K, st.hostK);
      }
      // The spawning run uses qualifying creek tiles, rather than the ordinary capacity rule.
      if (def.special === 'salmon') { st.salmonHabitat = salmonHabitat; K = salmonHabitat / def.hr; }
      // the acorn crop that fed it, for the acorn-eaters (sim/acorns.js: up after a mast autumn)
      K *= mastFeed(this.game, def, this.g.mastTrees, this.g.grownTrees, this.g.stats?.land);
      st.K = Math.min(def.max, K);
      // fewer where a predator it dreads lives (greys in a pine marten's wood keep to the ground and
      // breed less), on top of what it kills: the whole cut once one is here (a marten's range is
      // bigger than the farm)
      if (def.fewerWith) for (const pk in def.fewerWith) {
        const p = this.game.catalog.animal[pk];
        if (p && this.state[p.index].pop > 0) st.K *= 1 - def.fewerWith[pk];
      }
      if (def.index % 6 === 5) yield;
    }
    this.sharePrey();
  }

  // Hunters share their prey (decision 0037). Each prey animal is split between the hunting species
  // that eat it, rather than counted whole by every one of them: lions, hyenas, cheetahs and
  // leopards had each counted the same gazelle, so there was one hunter for every six prey.
  // A hunter's own share is in proportion to how many prey it would need to fill the room its
  // habitat gives it; the others' claims are what they eat now, their numbers here (up to that
  // room). A hunter that isn't here eats nothing: counting the room of absent ones, the bass's
  // room for ten (fifty bluegill, where there were fifteen) left Atlanta's otters half an otter's
  // worth of the creek, so they could never arrive.
  sharePrey() {
    const game = this.game, cat = game.catalog, hunters = [], claim = new Float64Array(cat.animals.length);
    for (const def of cat.animals) {
      const diet = preyFor(def, game);
      if (!diet) continue;
      const st = this.state[def.index], per = preyPer(def, game);
      const want = Math.min(def.max, st.K) * per; // (st.K is still its habitat and hosts here)
      const eats = Math.min(want, st.pop * per);
      hunters.push({ def, st, diet, per, want, eats });
      for (const pk of diet) if (cat.animal[pk]) claim[cat.animal[pk].index] += eats;
    }
    for (const h of hunters) {
      let prey = 0;
      for (const pk of h.diet) {
        const p = cat.animal[pk], all = p ? claim[p.index] - h.eats + h.want : 0;
        if (all > 0) prey += this.state[p.index].pop * h.want / all;
      }
      h.st.preyK = prey / h.per;
      h.st.K = Math.min(h.st.K, h.st.preyK);
    }
  }

  // -------------------------------------------------------------- spawning
  spawn(def, x, y, opts = {}) {
    const id = this.nextId++, [ox, oy] = spotIn({ id }, x * 977 + y, true); // (not all on one point: a litter, a flock released together)
    const a = Object.assign(new Animal(), {
      id, sp: def.index, key: def.key, move: def.move,
      x: x + 0.5 + ox, y: y + 0.5 + oy, tx: x + 0.5, ty: y + 0.5, path: null,
      state: 'idle', wait: simRandom() * 2, age: opts.age ?? def.mature * DAYS_PER_YEAR * (1 + simRandom() * 2),
      // (a draw once spent on a left/right `facing` for the 2D drawing, kept so seeded runs keep their animals)
      phase: (simRandom(), simRandom() * 10), hunger: simRandom() * 3,
      flying: false, alt: 0, leaving: false, spawner: !!opts.spawner, juvenile: !!opts.juvenile,
    });
    a.heading = a.phase * Math.PI / 5; // an initial direction without another random draw
    if (opts.flyIn) { a.flying = true; a.alt = 1; a.state = 'fly'; a.tx = x + 0.5; a.ty = y + 0.5; a.x = opts.fromX; a.y = opts.fromY; }
    this.agents.push(a);
    this.ids?.set(id, a);
    this.spacingDirty = true;
    const st = this.state[def.index];
    if (opts.outside) return a; // (beyond the boundary fence: not here yet, see fence-gate.js)
    st.pop++;
    if (!st.discovered && !opts.silent) {
      st.discovered = true;
      this.game.onDiscover(def, a);
    } else if (!st.discovered) st.discovered = true;
    return a;
  }

  remove(a, cause) {
    this.spacingDirty = true;
    const k = this.agents.indexOf(a);
    if (k >= 0) this.agents.splice(k, 1);
    this.ids?.delete(a.id);
    if (!a.leaving) this.state[a.sp].pop = Math.max(0, this.state[a.sp].pop - 1);
    if (this.game.selectedAgent === a) this.game.selectedAgent = null;
    if (cause === 'predation' || cause === 'starved') this.game.stats.deaths = (this.game.stats.deaths || 0) + 1;
  }

  randomPassableNear(def, x, y, r) {
    const w = this.game.world;
    for (let k = 0; k < 20; k++) {
      const xx = Math.round(x + (simRandom() * 2 - 1) * r), yy = Math.round(y + (simRandom() * 2 - 1) * r);
      if (!w.inb(xx, yy)) continue;
      const i = w.idx(xx, yy);
      if (passable(w, i, def) && canLand(w, i, def) && (def.move !== 'swim' || isWater(w.terrain[i]))) return [xx, yy];
    }
    return null;
  }

  // Try to bring a group of this species in from one of its source edges.
  recruitmentRoom(def) {
    if (!def.strictMax) return Infinity;
    // Count departing animals too: they still occupy the diorama until they leave.
    const present = this.agents.filter(a => a.sp === def.index).length;
    return Math.max(0, Math.min(def.max, Math.ceil(this.state[def.index].K)) - present);
  }

  // at: { edge, at } tries that one spot (a first visit's opening: the deer's first try made at once).
  immigrate(def, n, returning = false, at = null) {
    n = Math.min(n, this.recruitmentRoom(def));
    if (n <= 0) return 0;
    if (def.crossing) return this.crossRiver(def, n);
    const w = this.game.world, rng = this.game.rng;
    const edge = at ? at.edge : def.sources[Math.floor(rng() * def.sources.length)];
    let placed = 0, blocked = null;
    for (let tries = 0; tries < (at ? 1 : 16) && placed < n; tries++) {
      let x, y;
      if (at) { x = edge === 'N' ? at.at : edge === 'E' ? w.w - 1 : 0; y = edge === 'N' ? 0 : at.at; }
      else if (edge === 'N') { x = Math.floor(rng() * w.w); y = 0; }
      else if (edge === 'S') { x = Math.floor(rng() * w.w); y = w.h - 1; }
      else if (edge === 'E') { x = w.w - 1; y = Math.floor(rng() * (w.h - 6)); }
      else { x = 0; y = Math.floor(rng() * (w.h - 6)); }
      if (def.move === 'fly') {
        // fly in from beyond the edge toward good habitat
        const t = this.bestTileSample(def, x, y, 16, 20);
        const fx = edge === 'W' ? -3 : edge === 'E' ? w.w + 3 : x;
        const fy = edge === 'N' ? -3 : edge === 'S' ? w.h + 3 : y;
        this.spawn(def, t[0], t[1], { flyIn: true, fromX: fx, fromY: fy });
        placed++;
        continue;
      }
      if (edge === 'S' || def.move === 'swim') {
        // arrive via the river
        let found = -1;
        for (let k = 0; k < 30; k++) {
          const xx = Math.floor(rng() * w.w);
          for (let yy = w.h - 1; yy > w.h - 6; yy--) {
            const i = w.idx(xx, yy);
            if (w.terrain[i] === T.RIVER) { found = i; break; }
          }
          if (found >= 0) break;
        }
        if (found < 0) continue;
        x = found % w.w; y = (found / w.w) | 0;
        if (def.move === 'ground') {
          // walk up from the riverbank
          while (y > 0 && !passable(w, w.idx(x, y), def)) y--;
        }
      }
      // (a tree squirrel that runs over the ground comes in along a hedge or across a field to the
      // nearest grown tree in from the edge; else it could arrive only where a tree stands on the edge)
      if (def.move === 'tree' && trait(def, 'crossesGround') && !passable(w, w.idx(x, y), def)) [x, y] = nearestTree(w, def, x, y, edge);
      const i = w.idx(x, y);
      if (!passable(w, i, def) || waterGapClosed(w, i)) {
        if (w.feature[i] === F.FENCE || waterGapClosed(w, i)) blocked ??= edge === 'N' ? x : y;
        continue;
      }
      const c = this.spawn(def, x, y);
      c.wait = 0;
      placed++;
    }
    // Stopped by the fence: they stand a while at the forest edge beyond it, and come in if a gap
    // opens near them (fence-gate.js). One group waits at a time.
    if (!placed && blocked != null && edge !== 'S' && def.move === 'ground' && !waitingAtFence(this, def)) {
      const group = waitAtFence(this, def, n, edge, blocked);
      if (!this.state[def.index].blockedNotified && this.game.flags.opening?.stage !== 'fence') { // (a first visit's opening says it with its prompt)
        this.state[def.index].blockedNotified = true;
        const dir = { N: 'north', E: 'east', W: 'west' }[edge];
        this.game.notify(`${cap(many(def))} came to the ${dir} edge, but the old boundary fence stopped them. They're waiting at the forest edge: tear out the fence and they'll come in.`, 'warn', group[0]);
      }
    } else if (!placed && blocked != null && !this.state[def.index].blockedNotified && this.game.flags.opening?.stage !== 'fence') {
      this.state[def.index].blockedNotified = true;
      const dir = { N: 'north', E: 'east', W: 'west', S: 'south' }[edge];
      this.game.notify(`${cap(many(def))} tried to wander in from the ${dir}, but the old boundary fence stopped them. Tearing out fences opens a wildlife corridor.`, 'warn');
    }
    return placed;
  }

  // The migration: the herd comes over the river from the far bank at the crossing in the middle
  // of the map, swimming in a long column, and climbs out onto the plains. They're only passing
  // through on their way north to the park, so while the north fence cuts that route, they don't come.
  crossRiver(def, n) {
    const w = this.game.world, rng = this.game.rng, st = this.state[def.index];
    const fence = migrationFenceCount(w);
    if (fence > 4) {
      if (!st.blockedNotified) {
        st.blockedNotified = true;
        this.game.notify(`${cap(many(def))} came to the river crossing, but turned back: the fence along the north edge cuts the migration route through to the park. Tear it out and the herds can pass through.`, 'warn');
      }
      return 0;
    }
    // (where the grass beyond the far bank is greenest this year; groups arriving while a crossing is
    // under way join it: 0052)
    const cx = this.crossingAt && this.game.day < this.crossingAt.until ? this.crossingAt.x : crossingColumn(this.game, def);
    let bank = w.h - 1;
    while (bank > 0 && isWater(w.terrain[w.idx(cx, bank)])) bank--;
    // (the crocodiles know; a big enough herd is the keystone moment once it's swimming, see momentsUpdate)
    this.crossingAt = { x: cx, bank, until: this.game.day + 12, moment: n >= 6 || !!this.crossingAt?.moment && this.game.day < this.crossingAt.until };
    const lag = rng() * 4; // groups that arrive the same month string out along the crossing
    for (let k = 0; k < n; k++) {
      // a loose crowd: bunched in the middle, stragglers out to the sides and well behind
      const spread = (rng() + rng() + rng() - 1.5) * 5.5;
      const x = clamp(cx + Math.round(spread), 0, w.w - 1);
      const a = this.spawn(def, x, w.h - 1);
      // (start on the grass past the far bank, which the surroundings draw from w.h + 3, so the
      // whole column wades in: starting closer put the front of it mid-river from the start)
      a.x = x + 0.1 + rng() * 0.8; a.y = w.h + 4 + lag + rng() * 4 + k * 0.12;
      a.pace = 0.8 + rng() * 0.45;
      const path = [];
      for (let y = Math.max(0, bank - 3 - Math.floor(rng() * 3)); y <= w.h - 1; y++) path.push(w.idx(x, y));
      a.path = path; a.state = 'walk'; a.wait = 0; a.landed = true;
    }
    return n;
  }

  // Count occupied and committed destinations once per decision. A bounded stencil avoids
  // scanning the population for every tile in a long roaming search. Include airborne arrivals.
  destinationUse(sp, except = null) {
    const w = this.game.world, use = new Map(), keep = Math.max(1, territory(this.game.catalog.animals[sp]));
    const r = Math.ceil(keep);
    for (const o of this.agents) {
      if (o === except || o.sp !== sp || o.leaving) continue;
      const dest = o.state === 'walk' && o.path?.length ? o.path[0] : null;
      const x = dest != null ? dest % w.w : Math.floor(o.state === 'fly' ? o.tx : o.x);
      const y = dest != null ? (dest / w.w | 0) : Math.floor(o.state === 'fly' ? o.ty : o.y);
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (!w.inb(x + dx, y + dy)) continue;
        const weight = 1 - Math.hypot(dx, dy) / (keep + 0.5);
        if (weight <= 0) continue;
        const j = w.idx(x + dx, y + dy); use.set(j, (use.get(j) || 0) + weight);
      }
    }
    return use;
  }

  bestTileSample(def, x, y, r, n, a = null) {
    const w = this.game.world, map = this.suit[def.index], use = this.destinationUse(def.index, a);
    let best = [clamp(x, 0, w.w - 1), clamp(y, 0, w.h - 1)], bs = -1;
    for (let k = 0; k < n; k++) {
      const xx = Math.round(x + (simRandom() * 2 - 1) * r), yy = Math.round(y + (simRandom() * 2 - 1) * r);
      if (!w.inb(xx, yy)) continue;
      if (!canLand(w, w.idx(xx, yy), def)) continue;
      const s = map[w.idx(xx, yy)] * (0.6 + 0.4 * simRandom()) / (1 + 1.5 * (use.get(w.idx(xx, yy)) || 0));
      if (s > bs) { bs = s; best = [xx, yy]; }
    }
    // Sampling can miss a narrow bank. Find the nearest landing tile only in that case.
    best = best.map(Math.floor);
    if (!canLand(w, w.idx(...best), def)) {
      let nearest = best, distance = Infinity;
      for (let i = 0; i < w.n; i++) {
        if (!canLand(w, i, def)) continue;
        const xx = i % w.w, yy = (i / w.w) | 0;
        const d = (xx - best[0]) ** 2 + (yy - best[1]) ** 2;
        if (d < distance) { distance = d; nearest = [xx, yy]; }
      }
      return nearest;
    }
    return best;
  }

  // -------------------------------------------------------------- monthly population dynamics
  monthly() { for (const _ of this.monthlyWork()); }

  *monthlyWork() {
    const game = this.game, rng = game.rng, m = game.month;
    this.recount();
    yield* this.suitabilityWork();

    // migrants coming and going this month, announced together below
    const left = [], back = [];
    for (const def of this.game.catalog.animals) {
      const st = this.state[def.index];
      if (def.special === 'salmon') { this.salmonMonth(def, st); continue; }
      const inSeason = !def.season || def.season.includes(m);
      const mine = this.agents.filter(a => a.sp === def.index && !a.leaving);
      let pop = mine.length;
      const passing = mine.filter(a => a.passUntil != null).length; // (hunters passing through: not residents)
      const K = st.K;

      if (!inSeason) {
        if (pop > 0) {
          st.lastYear = pop;
          for (const a of mine) this.leave(a);
          // announce a species' departure the first time; after that it's routine
          game.flags.leftSeen ||= {};
          if (!game.flags.leftSeen[def.key]) { game.flags.leftSeen[def.key] = true; left.push(`${pop} ${pop === 1 ? def.name.toLowerCase() : many(def)}`); }
        }
        continue;
      }

      // returning migrants remember the place
      if (def.season && m === def.season[0] && st.lastYear > 0 && pop === 0) {
        const n = Math.max(1, Math.min(st.lastYear, Math.ceil(K)));
        let placed = 0;
        for (let k = 0; k < n; k++) placed += this.immigrate(def, 1, true);
        if (placed) back.push({ text: `${placed} ${placed === 1 ? def.name.toLowerCase() : many(def)}`, a: this.agents[this.agents.length - 1] });
        st.lastYear = 0;
        pop += placed;
      }

      // births
      if (def.breed.includes(m) && pop - passing >= 2 && pop < K) {
        const adults = mine.filter(a => a.passUntil == null && a.state !== 'dormant' && lifeAge(a) >= def.mature * DAYS_PER_YEAR && !hungryPredator(game, a, def));
        // (the young follow a female: in family herds the adults without the male look, otherwise any
        // female adult, or any adult at all if there are no females)
        const females = def.familyHerd ? null : adults.filter(a => !isMale(def, a));
        const mothers = def.familyHerd ? adults.filter(a => !isMaleVariant(def, a)) : females.length ? females : adults;
        // (among those that live alone each mother has her litter before any has a second: drawn with
        // replacement, a few voles bore most of the month's litters, and a dozen young lay on one spot.
        // And one with room round her breeds before one in a crowd, as voles do: as many young, born
        // where the ground is empty)
        const kin = livesAlone(def) ? mine.slice() : null;
        const roomy = kin ? (list, from) => {
          let best = 0, least = Infinity;
          for (let q = 0; q < list.length; q++) {
            const k = (from + q) % list.length, f = list[k];
            let n = 0;
            for (const o of kin) if ((o.x - f.x) ** 2 + (o.y - f.y) ** 2 < 9) n++;
            if (n < least) { least = n; best = k; }
          }
          return best;
        } : (list, from) => from;
        let due = mothers.slice();
        const pairs = def.familyHerd ? (adults.length > mothers.length ? mothers.length : 0) : Math.floor(adults.length / 2);
        for (let p = 0; p < pairs && pop < K * 1.15; p++) {
          if (rng() > 0.75 * (1 - pop / Math.max(K, 1))) continue;
          if (!due.length) due = mothers.slice();
          const pick = Math.floor(rng() * due.length);
          const parentA = kin || def.familyHerd ? due.splice(roomy(due, pick), 1)[0] : due[pick];
          const n = def.litter[0] + Math.floor(rng() * (def.litter[1] - def.litter[0] + 1));
          for (let k = 0; k < n && this.recruitmentRoom(def) > 0; k++) {
            const pos = this.randomPassableNear(def, parentA.x - 0.5, parentA.y - 0.5, 1) || [Math.floor(parentA.x), Math.floor(parentA.y)];
            const young = this.spawn(def, pos[0], pos[1], { age: 0 });
            if (WITH_MOM[def.key]) young.mom = parentA.id;
            if (disperses(def)) young.disperse = true; // (once independent it leaves home: see disperse())
            kin?.push(young);
            pop++; st.births++;
          }
          if (st.births === n) game.notify(`${cap(many(def))} have raised young here for the first time!`, 'good', parentA);
        }
      }

      // deaths and departures
      const over = pop > K * 1.1 ? (pop - K) / pop : 0;
      for (const a of mine) {
        const dormant = shelteredDormant(this, a, def);
        if (!dormant && hungryPredator(game, a, def) && rng() < 0.2) {
          this.leave(a); foodDeparture(game, a); pop--; continue;
        }
        let p = 1 / (def.life * 12);
        // Sheltered winter residents use reduced reserves rather than being forced
        // out by seasonal food scarcity. Natural/age mortality still applies.
        if (!dormant && over) p += 0.3 * over;
        if (!dormant && K < 0.5) p += 0.12;
        if (lifeAge(a) > def.life * DAYS_PER_YEAR * 1.3) p += 0.35;
        if (rng() < p) {
          // most "deaths" when habitat is poor are really animals moving on
          if (!dormant && (K < def.minK || rng() < 0.4)) this.leave(a);
          else { leaveBody(this, a); this.remove(a, 'natural'); } // (old age, hunger, sickness: the body stays)
          pop--;
        }
      }

      // immigration: a species has to find new habitat first, so the odds build up over the months
      // it stays good (and a returning migrant population always knows the way)
      st.ready = K >= def.minK ? (st.ready || 0) + 1 : 0;
      if (K >= def.minK && pop < K && !dormancySeason(game, def)) {
        // seasonal visitors only count their months here, so they catch on proportionally faster
        // (quick: butterflies, bees and hummingbirds find a new garden within weeks, not seasons)
        const res = pop - passing;
        const finding = arrivalFinding(def, { ...st, pop: res });
        const chance = def.mig * (res === 0 ? 1 : 0.35) * clamp((K - res) / K + 0.2, 0, 1) * game.diff.arrivals * finding;
        if (rng() < chance) {
          const n = def.groupSize[0] + Math.floor(rng() * (def.groupSize[1] - def.groupSize[0] + 1));
          this.immigrate(def, n);
        }
      }
    }
    // one message for the whole seasonal movement, with the explanation only the first time
    const list = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0];
    if (back.length) {
      game.notify(`Migrants are back for the season: ${list(back.map(b => b.text))}.`, 'good', back[0].a);
    }
    if (left.length) {
      const first = !game.flags.migrantsExplained;
      game.flags.migrantsExplained = true;
      const lt = this.game.catalog.definition.text?.migrantsLeave; // (a map where migrants leave at a different time of year, like the reef's winter mantas)
      game.notify(lt ? `${lt[0]}: ${list(left)}.${first ? ' ' + lt[1] : ''}` : `Heading south for the winter: ${list(left)}.${first ? ' They remember good habitat and come back in spring if it is still here.' : ''}`, 'info');
    }
    this.recount();
    this.speciesLost(m);
  }

  // A resident species whose last animal went this month. Why decides how it's told: with its
  // habitat still here it's nature (a vole crash, an old animal, a hunt), kept to the journal; with
  // the habitat or the prey gone, the player can do something, so it's a warning that says what.
  // Migrants gone for their off season aren't losses (they're announced as leaving, above).
  speciesLost(m) {
    const game = this.game, cat = game.catalog, here = new Int32Array(cat.animals.length);
    for (const a of this.agents) if (!a.leaving && a.passUntil == null) here[a.sp]++;
    for (const def of cat.animals) {
      const st = this.state[def.index], was = st.residents || 0;
      st.residents = here[def.index];
      if (here[def.index]) { st.since ??= game.day; st.lostCause = null; } else st.since = null; // (living here since: goals.js's year-long fallback)
      if (!was || here[def.index] || def.domestic || def.special || def.season && !def.season.includes(m)) continue;
      const cause = st.lostCause = lossCause(def, st);
      if (game.day - (st.lostNoted ?? -1e9) < DAYS_PER_YEAR) continue; // (one note a year for a species that comes and goes)
      st.lostNoted = game.day;
      if (cause === 'natural' && def.intro && !(def.mig > 0)) {
        game.notify(`The ${many(def)} here have died out. Their habitat is still here, but no wild ones live near enough to find it: release more from the Wildlife tools.`, 'warn');
      } else if (cause === 'natural') {
        game.notify(`The ${many(def)} here have died out for now. Their numbers rise and fall on their own, and their habitat is still here, so new ones will move in.`, 'info', null, { journal: true });
      } else if (cause === 'prey') {
        const food = (def.prey || def.needs || []).filter(k => cat.animal[k]).map(k => many(cat.animal[k]));
        game.notify(`The last ${many(def)} have left: too few ${food.length > 1 ? food.slice(0, -1).join(', ') + ' and ' + food.at(-1) : food[0]} here to live on. Habitat for those brings them back.`, 'warn');
      } else {
        game.notify(`The last ${many(def)} have left: the farm no longer has room for them. What they need: ${def.hint}`, 'warn');
      }
    }
  }

  leave(a) {
    if (a.leaving) return;
    a.bird = null; a.birdGoal = null; a.birdGround = false; a.bask = null;
    a.socialWith = null; a.socialUntil = 0; a.greet = null;
    a.leaving = true;
    this.state[a.sp].pop = Math.max(0, this.state[a.sp].pop - 1);
    const def = this.game.catalog.animals[a.sp], w = this.game.world;
    const edge = def.sources[Math.floor(simRandom() * def.sources.length)];
    if (a.move === 'swim' || (edge === 'S' && a.move !== 'fly')) { a.tx = a.x; a.ty = w.h + 2; }
    else if (edge === 'N') { a.tx = a.x + (def.herd ? (simRandom() - 0.5) * 10 : 0); a.ty = -3; }
    else if (edge === 'S') { a.tx = a.x; a.ty = w.h + 3; }
    else if (edge === 'E') { a.tx = w.w + 3; a.ty = a.y; }
    else { a.tx = -3; a.ty = a.y; }
    a.state = 'leave'; a.path = null; a.thrash = null; a.slide = null;
    for (const o of this.agents) if (o.mom === a.id && !o.leaving) { this.leave(o); o.tx = a.tx + (simRandom() - 0.5); o.ty = a.ty + (simRandom() - 0.5); }
    if (def.herd) { // a herd moves off in dribs and drabs (not one in the water, though), the young and the old dropping back
      const years = lifeAge(a) / DAYS_PER_YEAR, prime = years >= (def.mature || 0) && !(def.life && years > def.life * 0.7);
      a.leaveWait = inRiver(this, a) ? 0 : simRandom() * 6; a.pace = (prime ? 0.9 : 0.65) + simRandom() * 0.4;
    }
    if (a.move === 'fly') { a.flying = true; }
    this.leaveRoute(a);
  }

  // Walkers head off the map round ponds and buildings rather than straight through them. Rivers
  // they still swim (the way out may lie across one, as the migration's does), and fences they
  // still cross on the way out, as before.
  leaveRoute(a) {
    const w = this.game.world, x0 = Math.floor(a.x), y0 = Math.floor(a.y);
    const def = this.game.catalog.animals[a.sp], reef = !!def.reef;
    if (a.move === 'swim' && !reef) return this.swimOut(a);
    if ((a.move !== 'ground' && !reef) || !w.inb(x0, y0)) return;
    const out = a.ty < 0 ? (x, y) => y === 0 : a.ty > w.h ? (x, y) => y === w.h - 1 : a.tx > w.w ? (x) => x === w.w - 1 : (x) => x === 0;
    if (out(x0, y0)) return;
    // The migration wades straight through a pond, as it swims the river, and takes a path only
    // round a building in its way: routing a herd round a pond sent it up the two columns beside
    // the pond in two straight files.
    const wades = !!def.crossing;
    const pass = reef ? (w, j) => passable(w, j, a) : (w, j) => w.struct[j] < 0 && (wades || w.terrain[j] !== T.POND);
    if (wades) {
      const ex = clamp(a.tx, 0, w.w - 0.01), ey = clamp(a.ty, 0, w.h - 0.01), n = Math.ceil(Math.hypot(ex - a.x, ey - a.y) / 0.4);
      let clear = true;
      for (let k = 1; k <= n && clear; k++) clear = pass(w, w.idx(Math.floor(a.x + (ex - a.x) * k / n), Math.floor(a.y + (ey - a.y) * k / n)), a);
      if (clear) { a.path = null; a.state = 'leave'; return; }
    }
    const ok = this.pathTo(a, (j, x, y) => out(x, y), w.n, (x, y) => Math.hypot(x + 0.5 - a.tx, y + 0.5 - a.ty), null, pass);
    a.state = 'leave';
    if (!ok) a.path = null;
  }

  // Fish leave down the water to wherever it runs off the map, not straight south: young coho
  // reared in a creek that joins the river far from the south edge were pressed against its bank
  // for good. With no way out by water they head south as before (and see LEAVE_DAYS).
  swimOut(a) {
    const w = this.game.world, x0 = Math.floor(a.x), y0 = Math.floor(a.y);
    if (!w.inb(x0, y0)) return;
    const edge = (x, y) => x === 0 || y === 0 || x === w.w - 1 || y === w.h - 1;
    let to = edge(x0, y0) ? w.idx(x0, y0) : -1;
    // (through water deep enough to swim: a marsh can be dry)
    const wet = (w, j, a) => passable(w, j, a) && swimDepth(w, j % w.w + 0.5, ((j / w.w) | 0) + 0.5) > 0;
    if (to < 0 && this.pathTo(a, (j, x, y) => edge(x, y), w.n, null, null, wet)) to = a.path[0];
    a.state = 'leave';
    if (to < 0) { a.path = null; return; }
    const x = to % w.w, y = (to / w.w) | 0;
    a.tx = x === 0 ? -3 : x === w.w - 1 ? w.w + 3 : x + 0.5;
    a.ty = y === 0 ? -3 : y === w.h - 1 ? w.h + 3 : y + 0.5;
  }

  // -------------------------------------------------------------- daily behaviour
  daily() {
    decayRisk(this);
    const game = this.game, w = game.world, rng = game.rng, ecology = !!game.diff.ecology;
    // Repeated crossings wear trails during movement; unused routes recover daily.
    decayTrails(w);
    decayGrazing(w);
    herbivoryDay(game); // (where the big herbivores spent the day, in kg/ha: 0033)
    barkDay(game); // (last summer's bark stripping weathers to a scar: bark-stripping.js)
    for (let i = 0; i < w.n; i++) {
      if (ecology && w.browseDamage?.[i] > 0) w.browseDamage[i] = w.browseDamage[i] < 0.001 ? 0 : w.browseDamage[i] * 0.94;
    }
    haremDay(this);
    this.damDay();
    this.rangingVisits();
    for (const a of this.agents.slice()) {
      // (an animal that can't find its way off the map slips away unseen rather than staying for
      // ever: stuck coho fry once piled up by the thousand over centuries, never ageing, 2026-11)
      if (a.leaving && a.gate) continue; // (waiting at a boundary fence: fence-gate.js says how long)
      if (a.leaving) { if ((a.leaveDays = (a.leaveDays || 0) + 1) > LEAVE_DAYS) this.remove(a, 'left'); continue; }
      const def = this.game.catalog.animals[a.sp];
      // (a hunter passing through moves on when its days are up, once it has finished a chase)
      if (a.passUntil != null && game.day >= a.passUntil && (!a.hunt || game.day >= a.passUntil + 3)) { this.leave(a); continue; }
      const x = Math.floor(a.x), y = Math.floor(a.y);
      if (!w.inb(x, y)) continue;
      const i = w.idx(x, y);
      // (a fish left in a pool drying down, with no deep water it can reach, dies: fish-wriggle.js)
      if (strandedDies(this, a, def)) { this.remove(a, 'natural'); continue; }
      a.hunger += shelteredDormant(this, a, def) ? def.behavior.dormancy.rate : 1;
      if (a.state === 'dormant') continue;
      grazeDay(game, def, x, y);
      rubSapling(game, a, def, x, y);
      stripBark(game, a, def, x, y); // (grey squirrels in early summer: bark-stripping.js)
      // A family that has settled into a feed-and-rest range moves on to another patch about once
      // a year, so elk that came in from the north find the meadows further south (see 0003).
      if (a.range && def.familyHerd && a.state === 'idle' && !a.juvenile && !(inRut(game) && isMaleVariant(def, a)) && this.herdLeader(a) === a && rng() < 1 / 120) {
        const range = a.range; a.range = null;
        if (!this.roam(a, def)) a.range = range;
      }

      const diet = preyFor(def, game);
      if (diet && canStartHunt(a) && a.hunger > huntHunger(def) && rng() < 0.4) this.startHunt(a, def, diet);

      wallowVisit(this.game, a, def, i); // (the heavy herbivores' wallows: wallows.js)
      if (def.damBuilder) this.beaverDay(a, x, y, i);
      else if (def.browseRate && a.state === 'idle') {
        const s = w.shrub[i];
        if (s && !this.game.catalog.plants[s].invasive && w.shrubG[i] > 0.3) w.shrubG[i] -= def.browseRate;
        // (a sapling set in the fence line is out of reach, behind the wire)
        if (ecology) browseSapling(game, a, def);
        else if (w.tree[i] && w.treeG[i] < 0.4 && w.feature[i] !== F.FENCE) w.treeG[i] = Math.max(0.05, w.treeG[i] - 0.01);
      }
    }
  }

  // A hunter whose range runs over the neighbouring land too (trait `ranges`: a coyote's covers
  // several farms) crosses this one now and then while none live here, if the farm has prey to
  // hunt: it comes in from its side, hunts a few days, and goes on its rounds (a.visit: the day it
  // leaves: a.passUntil). One at a time, and it doesn't breed here. Once some settle (the monthly
  // arrivals), the visits stop. None during a first visit's opening, while deer wait at the fence.
  rangingVisits() {
    const game = this.game, stage = game.flags.opening?.stage;
    if (stage === 'fence' || stage === 'culvert') return;
    for (const def of game.catalog.animals) {
      if (!trait(def, 'ranges')) continue;
      const st = this.state[def.index];
      if (st.pop > 0 || !(st.habitatK >= def.minK) || dormancySeason(game, def)) continue;
      // (prey here now, not last month's count: enough to feed some of one)
      let prey = 0;
      const diet = preyFor(def, game) || [];
      for (const pk of diet) if (game.catalog.animal[pk]) prey += this.state[game.catalog.animal[pk].index].pop;
      if (prey / preyPer(def, game) < 0.3) continue;
      if (this.agents.some(a => a.sp === def.index)) continue; // (one still leaving counts too)
      // (the wildlife stream, not game.rng: weather and fires draw from that one, decision 0035)
      if (simRandom() >= game.diff.arrivals / 20) continue;
      const n = this.agents.length;
      const entry = this.entryNearPrey(def, diet);
      if (!this.immigrate(def, 1, false, entry) || this.agents.length <= n) continue;
      const a = this.agents[this.agents.length - 1];
      a.passUntil = game.day + 5 + Math.floor(simRandom() * 6);
      // It comes in on its rounds looking for a meal: hungry, and heading straight for where the
      // prey is (a.trip), so it hunts in the days it is here, rather than arriving fed or wandering
      // the edge and leaving before it has hunted.
      a.hunger = Math.max(a.hunger, huntHunger(def));
      if (entry) a.trip = entry.toward;
    }
  }

  // Where a passing hunter comes in: it knows its rounds, so it crosses onto the farm from its side
  // at the open edge spot closest to prey here, not at a random spot that may be the far side it
  // would never cross in a visit of days (it walks a few tiles a day). toward: that prey's tile,
  // where it heads. null: no prey, or no open spot.
  entryNearPrey(def, diet) {
    const w = this.game.world, preySet = new Set(diet.map(k => this.game.catalog.animal[k]?.index));
    const prey = this.agents.filter(o => preySet.has(o.sp) && !o.leaving && o.state !== 'dormant');
    let best = null, bd = Infinity;
    for (const edge of def.sources) {
      if (edge === 'S') continue; // (from the south they come up from the river: immigrate)
      const len = edge === 'N' ? w.w : w.h - 6;
      for (let k = 0; k < len; k++) {
        const x = edge === 'N' ? k : edge === 'E' ? w.w - 1 : 0, y = edge === 'N' ? 0 : k, i = w.idx(x, y);
        if (!passable(w, i, def) || waterGapClosed(w, i)) continue;
        for (const p of prey) {
          const d = (x + 0.5 - p.x) ** 2 + (y + 0.5 - p.y) ** 2;
          if (d < bd) { bd = d; best = { edge, at: k, toward: w.idx(Math.floor(p.x), Math.floor(p.y)) }; }
        }
      }
    }
    return best;
  }

  // At watch pace the animals' clock runs ahead of the calendar (lifePace: calendar days per animal
  // day). A hunt tried at any moment, rather than once a day, passes only that share of the time,
  // so a hungry hunter that misses doesn't get several more tries a day and eat its prey out.
  paced() { return !(this.lifePace < 1) || simRandom() < this.lifePace; }

  // -------------------------------------------------------------- introductions
  canIntroduce(def, x, y) {
    const w = this.game.world;
    if (!w.inb(x, y)) return 'Off the property.';
    const i = w.idx(x, y);
    if (!passable(w, i, def) || !canLand(w, i, def) || (def.move === 'swim' && !isWater(w.terrain[i]))) return def.move === 'swim' ? 'Fish need to be released into water.' : 'They can\'t be released here.';
    this.computeSuitability();
    const st = this.state[def.index];
    if (def.season && !def.season.includes(this.game.month)) return `${cap(many(def))} are away at this time of year. Release them in spring, when they would be arriving.`;
    if (st.K < def.minK * 0.8) return `There isn't enough habitat yet (room for ${st.K.toFixed(1)}; needs ${def.minK}). ${def.hint}`;
    return null;
  }

  introduce(def, x, y) {
    const n = Math.max(def.groupSize[1], 2);
    const out = [];
    for (let k = 0; k < n; k++) {
      const pos = k === 0 ? [x, y] : (this.randomPassableNear(def, x, y, 1) || [x, y]);
      out.push(this.spawn(def, pos[0], pos[1], { silent: true }));
    }
    return out;
  }
}

// The nearest tile a tree dweller can stand on, up to REACH_IN tiles in from where it reached the
// edge (searched outward row by row from the edge, no random numbers); the spot itself when none.
const REACH_IN = 12;
function nearestTree(w, def, x, y, edge) {
  for (let d = 0; d <= REACH_IN; d++) {
    for (let s = 0; s <= d; s++) for (const side of s ? [-1, 1] : [1]) {
      const along = s * side;
      const xx = edge === 'E' ? x - d : edge === 'W' ? x + d : x + along, yy = edge === 'N' ? y + d : edge === 'S' ? y - d : y + along;
      if (w.inb(xx, yy) && passable(w, w.idx(xx, yy), def)) return [xx, yy];
    }
  }
  return [x, y];
}
