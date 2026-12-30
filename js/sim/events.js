// Natural disturbance: summer wildfires and winter floods (windstorms, drought and root rot are in disturbance.js).

import { T, F, isWater, clamp, DAYS_PER_YEAR } from '../config.js';
import { removeTree, trySeed, clearUnderstory, fellSnag, snagLife, rottenLog } from './plants.js';
import { disturbanceOn } from './campaign.js';
import { disturbanceDaily } from './disturbance.js';
import { forestDamp } from './environment.js';
import { floodCutoff } from './creek-cutoff.js';

const GRAZED_FUEL = 0.8, GRAZED_LAWN = 0.5; // a grazing lawn has 80% less grass fuel
const GRASSY = { grass: 1, tallgrass: 1, sedge: 0.5, forb: 0.6, tallforb: 0.7 };
const SEVERE_GAP = 4 * DAYS_PER_YEAR; // at most one crown fire every few years
const FIRE_SNAG_G = 0.85; // a tree burned in a fire leaves a snag or log only if it was nearly full grown
const CROWN_BARE = 0.3; // how well a crown fire carries through big trees with nothing under them, against a full shrub layer (1)
const LADDER_FULL = 0.4; // ladder fuel that carries a crown fire fully
const RX_TORCH = 0.08; // a controlled burn's chance, per tile, of climbing a shrub layer into a dry canopy (see rxTorch)
const SHADE_DAMP = 0.5; // how much of a surface fire's dryness a full canopy in leaf takes away
const FLOOD_SAPLING_ODDS = 1 / 8; // a flood-intolerant sapling's daily odds of drowning while the flood stands on it

// A tree that sprouts back from the root (p.resprout: savanna trees, mesquite, broadleaves; not
// conifers) is burned to the ground but not killed, once it's past seedling age (0035): it comes
// back as a sprout on its old roots, keeping its age. Seedlings die. That's the savanna's fire trap:
// with a grass fire every few years, saplings are burned back again and again, and only those that
// grow out of the flames' reach between fires become trees (Bond & Midgley 2001; Higgins et al.
// 2000). Mesquite: grown plants resprout after top-kill and few are root-killed; seedlings are
// vulnerable for their first year or two (Wright et al. 1976; Ansley & Jacoby 1998). A burned
// sprout leaves no snag. ROOT_KILL of the top-killed die anyway.
const SEEDLING_DAYS = 1.5 * DAYS_PER_YEAR, SPROUT = 0.1, ROOT_KILL = 0.1;
function topKill(w, i, p, rng) {
  if (!p.resprout || w.treeAge[i] < SEEDLING_DAYS || rng() < ROOT_KILL) return false;
  w.treeG[i] = Math.min(w.treeG[i], SPROUT);
  return true;
}

// A grass fire burns hottest and longest at the base of a bush standing in tall grass. Lantana
// resprouts after a light fire, but hot fires carried by a heavy grass fuel load kill its seedlings
// and many grown plants (Day et al. 2003, Lantana: current management status, ACIAR), so grassland
// that burns every few years holds it to thicket edges and gullies. A closed thicket shades the
// grass out and the fire in it stays weak, so it survives and resprouts. p.grassFireKill is the
// root-kill chance with full grass on the tile and its four neighbours; less grass, less chance.
function grassAround(w, i) {
  const x = i % w.w, y = (i / w.w) | 0, P = w.catalog.plants;
  let s = 0, n = 0;
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (!w.inb(x + dx, y + dy)) continue;
    const j = w.idx(x + dx, y + dy), g = w.ground[j];
    n++; if (g) s += w.groundG[j] * (GRASS_FUEL[P[g].look.type] ?? 0);
  }
  return n ? s / n : 0;
}
const GRASS_FUEL = { grass: 1, tallgrass: 1 };

export class Events {
  constructor(game) {
    this.game = game;
    this.fireTiles = 0; this.floodTiles = 0;
    this.burned = 0; this.lastFire = -999; this.lastFlood = -999;
    this.fireStart = null; this.floodStart = null;
    // A rare crown fire: hot enough to carry through the canopy. Heat fades over a couple of weeks.
    this.severe = false; this.heat = 0; this.lastSevere = -999; this.severeTiles = [];
    this.routine = false; this.routineSeason = -1; // (a routine grass fire burning now, and the year of the last one's note: 0035)
  }

  get mapDefinition() { return this.game.mapDefinition; }

  // How readily a tile burns right now (0..~1.5).
  fuel(w, i) {
    const t = w.terrain[i];
    // (crusted hardpan is gravel too, but grass rooted in it burns like any other: 0035)
    if (isWater(t) || t === T.ROAD || t === T.TRAIL || (t === T.GRAVEL && !(this.mapDefinition.hardpan && w.ground[i])) || t === T.MUD || w.struct[i] >= 0 || w.flood[i]) return 0;
    let f = t === T.PASTURE ? 0.35 : 0;
    const g = w.ground[i], s = w.shrub[i], tr = w.tree[i];
    // (p.fuel: a grass that burns hotter, like red oat grass. Ground the herds keep cropped short,
    // a grazing lawn, has little left to burn: in the Serengeti, more wildebeest meant less grass,
    // smaller fires and more trees growing up (Holdo et al. 2009, PLoS Biol. 7). Full at
    // grazing pressure GRAZED_LAWN: 0036)
    if (g) { const p = w.catalog.plants[g]; f += w.groundG[i] * (p.fuel ?? (GRASSY[p.look.type] ?? 0.2) * (p.invasive ? 1.1 : 0.7)) * (1 - GRAZED_FUEL * Math.min(1, (w.grazed?.[i] || 0) / GRAZED_LAWN)); }
    if (s) { const p = w.catalog.plants[s]; f += w.shrubG[i] * (p.fuel ?? 0.6); }
    const hot = this.severe && this.heat > 0.3;
    // in a crown fire the canopy itself burns, not just what's under it, and burns best where shrubs
    // carry the flames up into it (so a stand whose understory was burned off slows a crown fire)
    if (tr) f += w.treeG[i] < 0.6 ? 0.5 * w.treeG[i] : hot ? 0.9 * this.heat * (CROWN_BARE + (1 - CROWN_BARE) * Math.min(1, this.ladder(w, i) / LADDER_FULL)) : 0.2;
    const ft = w.feature[i];
    // dead wood feeds a fire, but a rotten log is soaked through and only smoulders: it carries
    // flame hardly better than the litter around it (0028 §6)
    if (ft === F.SNAG || ft === F.LOG || ft === F.BRUSH) f += ft === F.LOG && rottenLog(w, i) ? 0.15 : 0.4;
    if (this.mapDefinition.fuelBonus) f += this.mapDefinition.fuelBonus(w, i); // (Sumatra: drained peat smoulders under the weeds)
    // Under a closed canopy in leaf the litter stays shaded and damp, so a surface fire creeps
    // rather than runs: up to half the dryness at full cover (0028 §6). It's why an intact
    // rainforest or a wet conifer forest rarely burns while the pasture beside it does. w.canopy
    // follows the leaves, so a dry forest that drops them in the dry season gets none of this, and
    // in a crown fire's heat the canopy itself burns.
    const m = w.moist[i] - forestDamp(w, i); // (the canopy's damping is SHADE_DAMP here, not counted twice)
    const dryness = hot ? clamp((0.85 - m) / 0.45, 0, 1)
      : clamp((0.62 - m) / 0.4, 0, 1) * (1 - SHADE_DAMP * clamp((w.canopy[i] - 0.5) / 0.5, 0, 1));
    return f * dryness;
  }

  // Ladder fuel: a shrub layer, brush pile or log under a tree, which carries fire up into its crown.
  ladder(w, i) {
    const s = w.shrub[i], ft = w.feature[i];
    return (s ? w.shrubG[i] * (w.catalog.plants[s].fuel ?? 0.6) : 0) + (ft === F.BRUSH || ft === F.LOG ? 0.3 : 0);
  }

  fuelLoad() {
    const w = this.game.world, rng = this.game.rng;
    let s = 0;
    for (let k = 0; k < 300; k++) s += this.fuel(w, Math.floor(rng() * w.n));
    return s / 300;
  }

  daily() {
    const g = this.game, rng = g.rng, m = g.month;
    this.updateFire();
    this.updateFlood();
    const w = g.world;
    for (let i = 0; i < w.n; i++) if (w.scorch[i] > 0) w.scorch[i] -= 1;

    // In the campaign, fires and floods start in the chapter that teaches them.
    if (!disturbanceOn(g)) return;
    disturbanceDaily(g); // windstorms, drought and root rot (sim/disturbance.js)
    // Late-summer droughts bring fire; visitors add a little risk.
    // (fireRate / fireGap: savannas burn far more often, every dry season, than forests do)
    const cl = this.mapDefinition.climate;
    if (!this.fireTiles && cl.fireMonths.includes(m) && g.dryStreak >= 6 && g.day - this.lastFire > (cl.fireGap ?? 60)) {
      const p = 0.012 * (cl.fireRate ?? 1) * (0.4 + this.fuelLoad() * 1.5) * (1 + g.visitors.traffic * 0.8) * g.diff.disasters;
      if (rng() < p) {
        // Once in a long while a deep drought and a heat wave line up and the fire goes into the crowns.
        const severe = cl.crownFires !== false && g.dryStreak >= 8 && g.day - this.lastSevere > SEVERE_GAP && rng() < 0.3;
        this.ignite(null, severe);
      }
    }
    if (this.severe) this.heat *= 0.93;
    // Long winter rains swell the river.
    if (!this.floodTiles && this.mapDefinition.climate.floodMonths.includes(m) && g.rainStreak >= 3 && g.day - this.lastFlood > 45 && rng() < 0.09 * g.diff.disasters) {
      this.startFlood(0.7 + rng() * 1.1);
    }
  }

  // ------------------------------------------------------------ fire
  ignite(at = null, severe = false, note = null, heat = 1) {
    const g = this.game, w = g.world, rng = g.rng;
    let best = at, bf = 0.25;
    if (best == null) {
      for (let k = 0; k < 60; k++) {
        const i = Math.floor(rng() * w.n);
        let f = this.fuel(w, i);
        if (w.distTrail[i] <= 2) f *= 1 + g.visitors.traffic;
        if (f > bf) { bf = f; best = i; }
      }
    }
    if (best == null) return false;
    this.burned = 0;
    this.lastFire = g.day;
    this.severe = severe; this.heat = severe ? heat : 0; this.severeTiles = [];
    if (severe) this.lastSevere = g.day;
    this.burnTile(best);
    this.fireStart = best;
    const x = best % w.w, y = (best / w.w) | 0;
    // each map names its own causes: [natural, visitors] and optionally a neighbour's burn
    const causes = this.mapDefinition.climate.fireCause;
    const cause = g.visitors.traffic > 0.2 && w.distTrail[best] <= 2 ? causes[1] : (causes[2] && g.rng() < 0.6 ? causes[2] : causes[0]);
    // On a map where grass fires come most dry seasons (climate.routineFires), a natural grass fire is
    // routine (0035): one calm note for the season's first, no alarm, no pause, no banner.
    this.routine = !note && !severe && !!this.mapDefinition.climate.routineFires;
    if (this.routine) {
      const season = Math.floor(g.day / DAYS_PER_YEAR);
      if (this.routineSeason !== season) {
        this.routineSeason = season;
        g.notify(`${cause} has started a grass fire, as it does most dry seasons here. It renews the grass and burns back thorn seedlings; the grown trees mostly survive. Send a fire crew only to protect young trees or buildings.`, 'info', { x: x + 0.5, y: y + 0.5 });
      }
      g.emit('event', 'grassfire');
      return true;
    }
    if (note) g.notify(note, 'fire', { x: x + 0.5, y: y + 0.5 });
    else g.notify(severe
      ? `Crown fire! ${cause} in a heat wave has started a fire hot enough to climb into the treetops. It can burn through forest, leaving standing snags, and meadows will take over the burn. Fire crews can hold the edges.`
      : `Wildfire! ${cause} started a fire in the dry grass. It will spread through dry fuel until rain comes. Send a fire crew (Remove tab) or let it burn: fire renews meadows but kills young forest.`, 'fire', { x: x + 0.5, y: y + 0.5 });
    g.emit('event', 'fire');
    return true;
  }

  burnTile(i) {
    const g = this.game, w = g.world, rng = g.rng;
    w.fire[i] = 2 + Math.floor(rng() * 2);
    w.scorch[i] = 160;
    this.burned++;
    if (this.severe && this.heat > 0.3 && (w.tree[i] || w.shrub[i])) return this.crownBurn(i);
    const gi = w.ground[i], si = w.shrub[i];
    const kill = si ? this.game.catalog.plants[si].grassFireKill : 0;
    const grassKill = kill && rng() < kill * grassAround(w, i); // (read before this fire burns the grass back)
    if (gi) {
      const bank = w.seedbank?.[i];
      // fire clears the weeds and the native seed bank germinates in the ash (on healthy land)
      if (this.game.catalog.plants[gi].sod) w.groundG[i] = Math.min(w.groundG[i], 0.4);
      else if (this.game.catalog.plants[gi].invasive && bank && rng() < (w.bankStrength || 0)) { w.ground[i] = bank; w.groundG[i] = 0.12; }
      else if (this.game.catalog.plants[gi].invasive) w.groundG[i] *= 0.4;
      else w.groundG[i] = Math.min(w.groundG[i], 0.25);
    }
    if (si) {
      if (this.game.catalog.plants[si].resprout && w.shrubG[i] > 0.3 && !grassKill) w.shrubG[i] = 0.12;
      else { w.shrub[i] = 0; w.shrubG[i] = 0; }
    }
    clearUnderstory(w, i); // (saplings waiting under the trees burn, even where the big trees survive)
    const ti = w.tree[i];
    if (ti) {
      const p = this.game.catalog.plants[ti];
      if (w.treeG[i] < 0.5) { if (!topKill(w, i, p, rng)) removeTree(w, i, 'fire', rng, { deadwood: false }); }
      else if (rng() > (p.fireSurvival ?? 0.4) * w.treeG[i] && !topKill(w, i, p, rng)) removeTree(w, i, 'fire', rng, { minG: FIRE_SNAG_G }); // (only a big tree leaves a snag or log; smaller ones burn up)
    }
    this.burnFeaturesAndWildlife(i);
  }

  // A stand-replacing burn: the canopy dies standing, the understory and duff burn off,
  // and the tile is left open for fireweed and grasses.
  crownBurn(i) {
    const w = this.game.world, rng = this.game.rng;
    w.ground[i] = 0; w.groundG[i] = 0;
    const si = w.shrub[i];
    if (si && this.game.catalog.plants[si].resprout && w.shrubG[i] > 0.5 && rng() < 0.3) w.shrubG[i] = 0.08;
    else { w.shrub[i] = 0; w.shrubG[i] = 0; }
    clearUnderstory(w, i);
    const ti = w.tree[i];
    if (ti) {
      const p = this.game.catalog.plants[ti];
      if (w.treeG[i] < 0.5) { if (!topKill(w, i, p, rng)) removeTree(w, i, 'fire', rng, { deadwood: false }); }
      // even thick-barked firs rarely survive a crown fire (broadleaves and savanna trees sprout back from the root)
      else if (rng() > (p.fireSurvival ?? 0.4) * 0.2 && !topKill(w, i, p, rng)) removeTree(w, i, 'fire', rng, { snagOdds: 0.9, minG: FIRE_SNAG_G });
    }
    this.severeTiles.push(i);
    this.burnFeaturesAndWildlife(i);
  }

  burnFeaturesAndWildlife(i) {
    const g = this.game, w = g.world, rng = g.rng;
    const f = w.feature[i];
    // (a viewing blind stands: its keepers clear the brush round it, and people paid $900 for it)
    if (f === F.BRUSH || f === F.FENCE || f === F.NESTBOX || (f === F.LOG && rng() < 0.5)) w.feature[i] = 0;
    // a grass fire brings dead trees down; in a forest it burns through the rotten base of an old
    // snag (one past its standing age), while those it just killed stand (0028 §5)
    else if (f === F.SNAG && (this.mapDefinition.savanna || w.featureAge[i] > snagLife(w, i) * 120) && rng() < 0.5) fellSnag(w, i);
    w.soil[i] = Math.min(1, w.soil[i] + 0.03);
    // wildlife caught in the flames
    const wl = g.wildlife;
    for (const map of wl.suit) map[i] = 0;
    const x = i % w.w, y = (i / w.w) | 0;
    for (const a of wl.agents.slice()) {
      if (a.leaving || a.move === 'fly' || a.move === 'swim') continue;
      if (Math.floor(a.x) !== x || Math.floor(a.y) !== y) continue;
      const def = this.game.catalog.animals[a.sp];
      if (def.speed < 0.7 && rng() < 0.4) wl.remove(a, 'fire');
      else { a.state = 'idle'; a.wait = 0; }
    }
  }

  updateFire() {
    const g = this.game, w = g.world, rng = g.rng;
    let count = 0, lit = 0;
    const raining = g.weather === 'rain' || g.weather === 'snow';
    this.updateRx(raining);
    // a fire front moves a tile a day; through cured savanna grass it runs further (climate.fireSpeed
    // steps a day, 0035), so a dry-season grass fire can cross the plains before the next shower
    const steps = this.severe ? 1 : this.mapDefinition.climate.fireSpeed ?? 1;
    for (let step = 0; step < steps; step++) {
      const next = [];
      for (let i = 0; i < w.n; i++) {
        if (!w.fire[i] || w.rx[i] === 2) continue;
        if (raining) { w.fire[i] = 0; continue; }
        if (!step) { count++; w.fire[i]--; } // (a tile burns for its days, however far the front runs)
        const x = i % w.w, y = (i / w.w) | 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const xx = x + dx, yy = y + dy;
          if (!w.inb(xx, yy)) continue;
          const j = w.idx(xx, yy);
          if (w.fire[j] || w.scorch[j] > 60) continue;
          // fire runs uphill faster
          const up = clamp(1 + (w.tileH(xx, yy) - w.tileH(x, y)) * 0.6, 0.6, 1.8);
          if (rng() < (this.severe ? 0.42 + 0.12 * this.heat : 0.42) * (this.mapDefinition.climate.fireSpread ?? 1) * this.fuel(w, j) * up * (dx && dy ? 0.7 : 1)) next.push(j);
        }
      }
      for (const j of next) if (!w.fire[j]) { this.burnTile(j); lit++; }
      if (raining || !next.length) break;
    }
    const was = this.fireTiles;
    this.fireTiles = count + lit;
    if (was && !this.fireTiles && this.severe) {
      const n = this.reseedBurn();
      g.notify(`The crown fire is out after ${this.burned} tiles burned. ${n.snags} standing snags are left where the forest was. ` +
        this.mapDefinition.text.crownOut, 'info');
      this.severe = false; this.heat = 0;
      w.hydroDirty = true;
      g.emit('event', 'fire-out');
    } else if (was && !this.fireTiles && this.routine) {
      this.routine = false; // (a routine grass fire goes out quietly: the journal has it, no toast)
      w.hydroDirty = true;
      g.emit('event', 'fire-out');
    } else if (was && !this.fireTiles) {
      g.notify(raining
        ? `Rain has put out the fire after ${this.burned} tiles burned. ${this.mapDefinition.text.fireOutRain}`
        : `The fire burned itself out after ${this.burned} tiles. ${this.mapDefinition.text.fireOut}`, 'info');
      w.hydroDirty = true;
      g.emit('event', 'fire-out');
    }
  }

  // After a crown fire: the canopy is gone, so light pours in and pioneers seed the burn.
  reseedBurn() {
    const g = this.game, w = g.world, rng = g.rng;
    g.refreshEnvironment();
    let snags = 0;
    for (const i of this.severeTiles) {
      if (w.feature[i] === F.SNAG) snags++;
      if (w.ground[i] || w.tree[i] || isWater(w.terrain[i])) continue;
      w.seedFrom = 'burn';
      if (rng() < 0.65) trySeed(w, this.game.catalog.plant[this.mapDefinition.burnSeeds[Math.floor(rng() * this.mapDefinition.burnSeeds.length)]], i, rng);
    }
    this.severeTiles = [];
    return { snags };
  }

  extinguish(i) {
    const w = this.game.world;
    if (!w.fire[i]) return false;
    w.fire[i] = 0;
    if (w.rx[i]) w.rx[i] = 0;
    return true;
  }

  // ------------------------------------------------------------ controlled burns
  // The player paints a burn unit and the crew lights it. The fire creeps through the unit from
  // day to day, low and cool, and the crew holds the edges, but not always: an ember can carry
  // into dry fuel outside, and then it's a wildfire (see rxEscape).
  igniteRx(i) {
    const w = this.game.world, rng = this.game.rng;
    const torch = this.rxTorch(i);
    if (torch && rng() < torch) {
      // the flames climbed the shrubs into the canopy: the crew can't hold a crown fire
      const g = this.game, heat = clamp(0.5 + 0.4 * this.rxDrought(), 0.5, 1);
      const note = 'Your controlled burn has gone into the treetops! The flames climbed the dry shrubs under the trees into the canopy, and now it\'s a crown fire that can burn through forest. Send a fire crew (Remove tab). Under trees, burn only after rain, and clear the shrubs and saplings beneath them first (Clear vegetation).';
      w.rx[i] = 0;
      g.stats.rxCrownFires = (g.stats.rxCrownFires || 0) + 1;
      if (!this.fireTiles && this.lastFire !== g.day) return void this.ignite(i, true, note, heat);
      // a wildfire that already got away from the burn goes up into the crowns with it
      this.severe = true; this.heat = heat; this.lastSevere = g.day; this.severeTiles = [];
      this.burnTile(i);
      g.notify(note, 'fire', { x: i % w.w + 0.5, y: ((i / w.w) | 0) + 0.5 });
      g.emit('event', 'fire');
      return;
    }
    w.rx[i] = 2;
    w.fire[i] = 1 + (rng() < 0.6 ? 1 : 0);
    w.scorch[i] = 130;
    this.rxBurning = (this.rxBurning || 0) + 1;
    this.rxBurned = (this.rxBurned || 0) + 1;
    this.burnUnderbrush(i);
  }

  // What a cool burn takes: underbrush, saplings, invasive grass, brush piles and some old logs.
  // Native meadow plants are burned back and resprout; resprouting shrubs come back from the root;
  // big trees are scorched but live. On healthy land the native seed bank comes up in the ash.
  burnUnderbrush(i) {
    const g = this.game, w = g.world, rng = g.rng;
    const gi = w.ground[i];
    if (gi) {
      const bank = w.seedbank?.[i];
      if (this.game.catalog.plants[gi].sod) w.groundG[i] = Math.min(w.groundG[i], 0.5); // lawn browns off and grows back
      else if (this.game.catalog.plants[gi].invasive && bank && rng() < (w.bankStrength || 0) + 0.2) { w.ground[i] = bank; w.groundG[i] = 0.12; }
      else if (this.game.catalog.plants[gi].invasive) { w.ground[i] = 0; w.groundG[i] = 0; }
      else w.groundG[i] = Math.min(w.groundG[i], 0.3);
    }
    const si = w.shrub[i];
    if (si) {
      if (this.game.catalog.plants[si].resprout && !this.game.catalog.plants[si].invasive && w.shrubG[i] > 0.3) w.shrubG[i] = 0.15;
      else { w.shrub[i] = 0; w.shrubG[i] = 0; }
    }
    clearUnderstory(w, i);
    if (w.tree[i] && w.treeG[i] < 0.45) removeTree(w, i, 'fire', rng, { deadwood: false });
    const f = w.feature[i];
    if (f === F.BRUSH || (f === F.LOG && rng() < 0.25) || (f === F.STUMP && rng() < 0.3)) w.feature[i] = 0;
    w.soil[i] = Math.min(1, w.soil[i] + 0.02);
    g.stats.burned = (g.stats.burned || 0) + 1;
    // animals get out of the way of a slow, low fire
    const x = i % w.w, y = (i / w.w) | 0;
    for (const a of g.wildlife.agents) if (Math.floor(a.x) === x && Math.floor(a.y) === y && a.move !== 'fly' && a.move !== 'swim') { a.state = 'idle'; a.wait = 0; }
  }

  // How dry the weather has been, for a controlled burn: 0 just after rain, 1 after a dry week and a half.
  rxDrought() { return clamp(this.game.dryStreak / 8 - 0.25, 0, 1.25); }

  // The chance a burning tile torches. It takes ladder fuel: a shrub layer (or a brush pile or log)
  // under a big tree carries the flames up into its crown. Then it's how dry the tile is, how long
  // since rain, and the fire season. Open meadow can't torch; a burn after rain won't.
  rxTorch(i) {
    const g = this.game, w = g.world, cl = this.mapDefinition.climate;
    if (cl.crownFires === false || this.severe || !w.tree[i] || w.treeG[i] < 0.6) return 0;
    const ladder = this.ladder(w, i);
    if (!ladder) return 0;
    const dry = clamp((0.75 - w.moist[i] + forestDamp(w, i)) / 0.4, 0, 1), season = cl.fireMonths.includes(g.month) ? 1 : 0.3;
    return RX_TORCH * Math.min(ladder, 1.5) * dry * this.rxDrought() * season * g.diff.disasters;
  }

  // The chance, each day, that the burn escapes into a tile next to it. It takes fuel (cleared
  // ground, roads, trails and water don't carry it, so a firebreak works), and the risk climbs
  // with how dry that fuel is, how long it's been since rain, and the fire season: a burn after
  // rain is fairly safe, and one in a heavy stand of dry grass in a drought is a real gamble.
  rxEscape(j) {
    const g = this.game, w = g.world;
    if (this.fireTiles || w.fire[j] || w.scorch[j] > 60) return 0;
    const dry = clamp(g.dryStreak / 6, 0.25, 1.5), season = this.mapDefinition.climate.fireMonths.includes(g.month) ? 1.5 : 0.7;
    return 0.0065 * this.fuel(w, j) * dry * season * g.diff.disasters;
  }

  // Each day: burning tiles in the unit catch their unburned neighbours in it, then go out.
  updateRx(raining) {
    const g = this.game, w = g.world, rng = g.rng;
    let burning = 0, waiting = 0, doused = 0, first = -1, escaped = -1;
    const next = [];
    for (let i = 0; i < w.n; i++) {
      const r = w.rx[i];
      if (!r) continue;
      if (r === 1) {
        if (w.scorch[i] > 60 && !w.fire[i]) { w.rx[i] = 0; continue; } // a wildfire got here first
        waiting++; if (first < 0) first = i;
        continue;
      }
      if (raining) { w.fire[i] = 0; w.rx[i] = 0; doused++; continue; }
      burning++;
      if (w.fire[i]) w.fire[i]--;
      if (!w.fire[i]) w.rx[i] = 0;
      const x = i % w.w, y = (i / w.w) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy || !w.inb(x + dx, y + dy)) continue;
        const j = w.idx(x + dx, y + dy);
        if (w.rx[j] === 1 && rng() < (dx && dy ? 0.35 : 0.6)) next.push(j);
        else if (!w.rx[j] && !(dx && dy) && escaped < 0 && rng() < this.rxEscape(j)) escaped = j;
      }
    }
    if (escaped >= 0) {
      g.stats.rxEscapes = (g.stats.rxEscapes || 0) + 1;
      this.ignite(escaped, false, 'Your controlled burn has jumped the line! An ember carried into dry fuel outside the burn area, and now it\'s a wildfire that will spread until rain comes. Send a fire crew (Remove tab). Burning after rain, outside the fire season, and cutting a firebreak around the area first (Clear vegetation) all make this far less likely.');
    }
    for (const j of next) if (w.rx[j] === 1) this.igniteRx(j);
    if (raining && (waiting || doused)) {
      for (let i = 0; i < w.n; i++) w.rx[i] = 0;
      if (this.rxBurned) g.notify(`Rain put out your controlled burn after ${this.rxBurned} tiles. Paint the rest again on a dry day.`, 'info');
      this.rxBurning = 0; this.rxBurned = 0;
      return;
    }
    // a patch the fire couldn't reach on its own gets lit by the crew
    if (!next.length && !burning && waiting && first >= 0) this.igniteRx(first);
    let still = 0; for (let i = 0; i < w.n; i++) if (w.rx[i]) still++;
    this.rxBurning = still;
    if (!still && this.rxBurned) {
      g.notify(`The controlled burn is out: ${this.rxBurned} tiles of underbrush burned. The native plants will push up through the ash in a few weeks.`, 'good');
      this.rxBurned = 0;
      w.hydroDirty = true;
    }
  }

  // ------------------------------------------------------------ flood
  // How much of a flood the farm's wetlands soak up (0..0.6).
  sponge() {
    const g = this.game, w = g.world;
    let wetland = 0;
    for (let i = 0; i < w.n; i++) if (w.terrain[i] === T.MARSH || w.terrain[i] === T.POND) wetland++;
    wetland += g.wildlife.dams * 8;
    return clamp(wetland / 380, 0, 0.6);
  }

  // Dry land a flood of this strength would reach (1 = underwater), after the wetlands' share.
  floodReach(intensity) {
    const w = this.game.world, out = new Uint8Array(w.n);
    const eff = intensity * (1 - this.sponge());
    this.reachFrom(eff, (j) => { if (!isWater(w.terrain[j])) out[j] = 1; });
    return out;
  }

  // For the Flood risk overlay: 2 = floods most winters, 1 = only in a big flood, 0 = safe.
  floodRisk() {
    const common = this.floodReach(1.0), big = this.floodReach(1.8), out = new Uint8Array(common.length);
    for (let i = 0; i < out.length; i++) out[i] = common[i] ? 2 : big[i] ? 1 : 0;
    return out;
  }

  startFlood(intensity) {
    const g = this.game, w = g.world, rng = g.rng;
    const sponge = this.sponge();
    const eff = intensity * (1 - sponge);
    const days = 4 + Math.round(intensity * 4);
    let flooded = 0;
    this.reachFrom(eff, j => { if (!isWater(w.terrain[j]) && !w.flood[j]) { w.flood[j] = days; flooded++; } });
    this.finishFlood(intensity, sponge, flooded);
  }

  // Walk out from the river and every creek over land that sits only a little above them
  // ("height above nearest drainage"): wide on the river's floodplain, narrow along creeks. Every
  // creek, above a culvert or below, dug or the map's: storm water runs in all of them, and a culvert
  // passes water though it stops fish (w.connected is fish passage only, 0034). The river's floodplain
  // and the creeks' banks are walked apart and joined, so a creek beside the river never takes a tile
  // the river would have flooded (each walk keeps the first source to reach a tile, as before). The
  // river's walk runs on over a creek too, as high water backs up a creek's mouth.
  reachFrom(eff, visit) {
    const w = this.game.world, seen = new Uint8Array(w.n);
    this.walkFrom(eff, true, j => { seen[j] = 1; visit(j); });
    this.walkFrom(eff, false, j => { if (!seen[j]) visit(j); });
  }

  walkFrom(eff, river, visit) {
    const w = this.game.world, src = river ? T.RIVER : T.CREEK;
    const reach = river ? 9 : 3, limit = eff * (river ? 1.1 : 0.45);
    const srcH = new Float32Array(w.n), dist = new Uint8Array(w.n).fill(255);
    const q = [];
    for (let i = 0; i < w.n; i++) {
      if (w.terrain[i] === src) { srcH[i] = w.tileH(i % w.w, (i / w.w) | 0); dist[i] = 0; q.push(i); }
    }
    for (let h = 0; h < q.length; h++) {
      const i = q[h];
      if (dist[i] >= reach) continue;
      const x = i % w.w, y = (i / w.w) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = x + dx, yy = y + dy;
        if (!w.inb(xx, yy)) continue;
        const j = w.idx(xx, yy);
        if (dist[j] !== 255 || w.struct[j] >= 0) continue;
        dist[j] = dist[i] + 1; srcH[j] = srcH[i];
        if (w.tileH(xx, yy) - srcH[j] > limit) continue;
        visit(j);
        q.push(j);
      }
    }
  }

  finishFlood(intensity, sponge, flooded) {
    const g = this.game, w = g.world, rng = g.rng;
    this.lastFlood = g.day;
    if (!flooded) return;
    this.floodTiles = flooded;
    // big floods can blow out beaver dams. One the beavers are keeping is breached: its pond drops,
    // and it stands lower until they raise it again in the building months; one they've left
    // washes out (0034)
    let broke = 0;
    for (let i = 0; i < w.n; i++) {
      if (w.feature[i] !== F.DAM || (w.marks[i] & 4) || rng() >= 0.12 * intensity) continue;
      if (w.featureAge[i] > 30 || !g.water) { g.wildlife.breakDam(i); broke++; }
      else g.water.breachDam(i); // (its pond drops, and it stands lower until they raise it again)
    }
    // a big flood may cut across a tight bend of a creek, leaving the old loop as marsh (0054)
    const cut = floodCutoff(g, intensity, sponge);
    const soak = Math.round(sponge * 100);
    // point the notice at the middle of the flooded ground
    let sx = 0, sy = 0, n = 0;
    for (let i = 0; i < w.n; i++) if (w.flood[i]) { sx += i % w.w; sy += (i / w.w) | 0; n++; }
    g.notify(`${this.mapDefinition.text.flood} After days of rain the river spilled over ${flooded} tiles of low ground.` +
      (soak >= 10 ? ` Your wetlands soaked up about ${soak}% of it.` : ' More marshes and ponds would soak some of it up.') +
      (broke ? ` The high water broke ${broke} beaver dam${broke > 1 ? 's' : ''}.` : '') +
      (cut ? ' It also cut a new channel across a tight bend of the creek, leaving the old loop as marsh.' : ''), 'flood',
      n ? { x: sx / n + 0.5, y: sy / n + 0.5 } : null);
    g.emit('event', 'flood');
    if (cut) {
      // a quiet journal line and a short-lived minimap ring where it was cut (the notice points at the flooded ground's middle)
      const mid = cut.course[(cut.course.length / 2) | 0], at = { x: (mid % w.w) + 0.5, y: ((mid / w.w) | 0) + 0.5 };
      g.notify('A flood cut a new channel across a tight bend of the creek. The old loop is marsh now.', 'info', at, { journal: true });
      g.emit('creek-cut', at);
      g.emit('event', 'creek-cut');
    }
  }

  updateFlood() {
    if (!this.floodTiles) return;
    const g = this.game, w = g.world, rng = g.rng;
    let count = 0;
    for (let i = 0; i < w.n; i++) {
      if (!w.flood[i]) continue;
      count++;
      const gi = w.ground[i], si = w.shrub[i], ti = w.tree[i];
      if (gi) { const p = this.game.catalog.plants[gi]; if (!p.wetOK && !p.aquatic) { w.groundG[i] -= 0.05; if (w.groundG[i] <= 0) { w.ground[i] = 0; w.groundG[i] = 0; } } }
      if (si && !this.game.catalog.plants[si].wetOK && w.shrubG[i] < 0.35) { w.shrub[i] = 0; w.shrubG[i] = 0; }
      // a sapling that can't take wet feet may drown over the days the water stands, not on the first
      // day: a young riparian tree may ride out a short winter flood (1/8 a day: an 8-day flood takes about
      // two thirds; at 1/25 PNW's weedy floodplain cover rose against a control, ideas phone-creeks-fish s5b)
      if (ti && !this.game.catalog.plants[ti].wetOK && this.game.catalog.plants[ti].moist[1] < 0.95 && w.treeG[i] < 0.3 && rng() < FLOOD_SAPLING_ODDS) removeTree(w, i, 'flood', rng, { deadwood: false });
      w.flood[i]--;
      if (!w.flood[i]) {
        // receding water leaves fresh silt and a scatter of floodplain seeds
        w.soil[i] = Math.min(1, w.soil[i] + 0.04);
        w.seedFrom = 'flood';
        if (rng() < 0.12) trySeed(w, this.game.catalog.plant[this.mapDefinition.floodSeeds[Math.floor(rng() * this.mapDefinition.floodSeeds.length)]], i, rng);
      }
    }
    const was = this.floodTiles;
    this.floodTiles = count;
    if (was && !count) {
      if (!g.flags.floodExplained) g.notify(`The floodwaters have gone down, leaving fresh silt. ${this.mapDefinition.text.floodOut}`, 'info');
      g.flags.floodExplained = true;
      g.emit('event', 'flood-out');
    }
  }

  serialize() {
    return { lastFire: this.lastFire, lastFlood: this.lastFlood, fireTiles: this.fireTiles, floodTiles: this.floodTiles, burned: this.burned,
      severe: this.severe, heat: this.heat, lastSevere: this.lastSevere, severeTiles: this.severeTiles, routine: this.routine, routineSeason: this.routineSeason };
  }
  load(d) { if (d) Object.assign(this, d); }
}
