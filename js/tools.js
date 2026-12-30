// Tool definitions and tile mutations. Player controls and scripted plans apply
// these through ToolActions, which handles eligibility, money and stroke completion.

import { T, F, PLACED, LAID, STONES, isWater, DAYS_PER_YEAR } from './config.js';
import { MIX, L } from './data/plants.js';
import { ANIMAL, many } from './data/animals.js';
import { plantSuit, removeTree } from './sim/plants.js';
import { onBiome, mapCatalog } from './biome.js';
import { MULCH_DAYS } from './sim/ecological-pressure.js';
import { plantAffinity } from './plant-patterns.js';
import { hash2 } from './rng.js';
import { digWater, shiftGround, gradeLevel, gradeTile, levelBuilding, GRADE_REACH } from './terrain-edit.js';
import { assertCatalogTools } from './data/contracts.js';
import { PLANTED, GUARDED, GUARD_COST, GUARD_YEARS, guarded } from './sim/tree-guard.js';
import { cutHay, hayTimingNote } from './sim/hay.js';

const land = t => !isWater(t);

// Build once per map. Every callback closes over that catalog's species and names.
/** @param {import('./data/catalog.js').MapCatalog} catalog
 * @returns {Object<string,import('./data/contracts.js').ToolDefinition>} */
export function createTools(catalog) {
  const { plants: PLANTS, plant: PLANT, mixes: MIXES, animals: ANIMALS, definition: biome, structures: STRUCTURES } = catalog;
  function clearForWater(w, i) {
    w.clearPlants(i, 'player');
    if (w.feature[i] !== F.CULVERT) w.feature[i] = 0;
  }

  function dig(terrain) {
    return (game, i) => {
      const w = game.world, t = w.terrain[i];
      if (t === terrain || t === T.RIVER || t === T.ROAD || w.struct[i] >= 0 || w.feature[i] === F.CULVERT || w.feature[i] === F.DAM) return null;
      const wasLand = land(t);
      if (terrain === T.MARSH) {
        // keep wetland plants that can handle standing water
        if (w.tree[i] && !PLANTS[w.tree[i]].mangrove && !PLANTS[w.tree[i]].swampTree) removeTree(w, i, 'player', null, { deadwood: false });
        if (w.shrub[i] && !PLANTS[w.shrub[i]].wetOK) { w.shrub[i] = 0; w.shrubG[i] = 0; }
        if (w.ground[i] && !PLANTS[w.ground[i]].wetOK && !PLANTS[w.ground[i]].aquatic) { w.ground[i] = 0; w.groundG[i] = 0; }
        if (w.feature[i] !== F.LOG) w.feature[i] = 0;
      } else clearForWater(w, i);
      if (t === T.TRAIL && terrain !== T.MARSH) w.feature[i] = 0;
      w.terrain[i] = terrain;
      w.soil[i] = Math.max(w.soil[i], 0.3);
      digWater(w, i); // (heights go through the one edit path, which keeps other water's beds: 0048)
      if (wasLand) game.stats.dug++;
      w.hydroDirty = true;
      return true;
    };
  }

  const TOOLS = {};
  const tool = t => { TOOLS[t.key] = Object.assign({ brush: true, size: 1 }, t); return TOOLS[t.key]; };

  // ---------------------------------------------------------------- landscape
  tool({ key: 'pond', cat: 'land', name: 'Dig pond', cost: 60, icon: { terrain: T.POND },
    desc: 'Deep, open water for ducks, turtles, fish and beavers.', apply: dig(T.POND) });
  tool({ key: 'marsh', cat: 'land', name: 'Shallow marsh', cost: 35, icon: { terrain: T.MARSH },
    desc: 'Knee-deep water where cattails, frogs and herons thrive.', apply: dig(T.MARSH) });
  tool({ key: 'creek', cat: 'land', name: 'Creek channel', cost: 45, icon: { terrain: T.CREEK }, size: 0, course: true,
    desc: 'Carve a flowing creek. Connect it to the river so fish can swim in. Try adding some bends.', apply: dig(T.CREEK) });
  tool({ key: 'fill', cat: 'land', name: 'Fill & grade', cost: 25, icon: { terrain: T.SOIL },
    desc: 'Grade the ground level at the height where you start, filling in water as loose bare soil. Roads and gravel stay (Demolish takes up roads and gravel people laid).',
    apply: (game, i, random, stroke) => {
      const w = game.world, t = w.terrain[i], x = i % w.w, y = (i / w.w) | 0;
      if (t === T.RIVER || w.struct[i] >= 0 || w.feature[i] === F.CULVERT) return null;
      if (t === T.ROAD && biome.fixedRoads) return null; // (the suburb's streets and driveways stay)
      // one level across the whole stroke: the height where it starts (the brush's centre), so a
      // dragged stroke leaves a flat pad, cut into the slope uphill and built up downhill
      const at = stroke?.last && w.inb(stroke.last.x, stroke.last.y) ? stroke.last : { x, y };
      const level = stroke ? (stroke.level ??= gradeLevel(w, at.x, at.y)) : gradeLevel(w, x, y);
      const fills = isWater(t) || t === T.MUD;
      // (graded, but they stay: roads and gravel lots come up with Demolish; notifyOutcome says so)
      if (t === T.GRAVEL && stroke) stroke[w.marks[i] & LAID ? 'laidGravel' : 'gravel'] ??= i;
      if (t === T.ROAD && stroke) stroke.road ??= i;
      // (land too far above or below the level is left: the pad stops where the slope gets too steep)
      if (!isWater(t) && Math.abs(w.tileH(x, y) - level) > GRADE_REACH) { if (stroke) stroke.steep ??= i; return null; }
      if (fills) {
        w.terrain[i] = T.SOIL;
        if (w.feature[i] === F.DAM || w.feature[i] === F.BOARDWALK) w.feature[i] = 0;
        if (isWater(t)) { w.clearPlants(i, 'player'); w.hydroDirty = true; }
      }
      const moved = gradeTile(w, x, y, level, t === T.POND || t === T.MARSH);
      if (moved) w.hydroDirty = true; // (the water beside it may now spill onto it, or no longer reach it)
      return fills || moved ? true : null;
    } });
  tool({ key: 'rip', cat: 'land', name: 'Loosen soil', cost: 4, icon: { terrain: T.FIELD },
    desc: 'Break up compacted fields and old pasture sod so native seeds can take hold.',
    apply: (game, i) => {
      const w = game.world, t = w.terrain[i];
      // (on maps with crusted hardpan, like the Serengeti range, this breaks the crust too)
      if (t !== T.FIELD && t !== T.PASTURE && !(biome.hardpan && t === T.GRAVEL)) return null;
      if (biome.buoyTrails && t !== T.GRAVEL) return null; // (reef stars go over rubble, not sand)
      w.terrain[i] = T.SOIL;
      w.soil[i] = Math.min(1, w.soil[i] + 0.04);
      if (w.ground[i] && PLANTS[w.ground[i]].invasive) { w.ground[i] = 0; w.groundG[i] = 0; }
      if (biome.buoyTrails) w.marks[i] |= 2; // (the reef: steel reef stars, pegged over the rubble)
      else turnUpStones(game, i);
      return true;
    } });
  tool({ key: 'mulch', cat: 'land', name: 'Compost & mulch', cost: 10, icon: { terrain: T.DUFF },
    desc: 'Spread compost and wood chips. Gives worn-out soil a head start.',
    apply: (game, i) => {
      const w = game.world, t = w.terrain[i];
      if (isWater(t) || t === T.ROAD || w.struct[i] >= 0) return null;
      const protect = game.diff.ecology && !biome.look.underwater;
      if (w.soil[i] >= 0.75 && (!protect || w.mulchDays?.[i] >= MULCH_DAYS - 30)) return null;
      w.soil[i] = Math.max(w.soil[i], Math.min(0.8, w.soil[i] + 0.15));
      if (protect) {
        const mulch = w.mulchDays ||= new Uint16Array(w.n);
        mulch[i] = MULCH_DAYS;
      }
      return true;
    } });

  function reshape(amt) {
    return (game, i, random, stroke) => {
      const w = game.world;
      // (nor a creek: reshaping one undid the grading its fish swim by; fill and re-dig it instead.
      // Cole, 2026-11-15. notifyOutcome says so once)
      if (w.terrain[i] === T.CREEK && stroke) stroke.creek ??= i;
      if (w.terrain[i] === T.RIVER || w.terrain[i] === T.CREEK || w.struct[i] >= 0) return null;
      // (beside water or a building only the land's corners move: 0048)
      if (!shiftGround(w, i, amt)) return null;
      // a half-moon pit dug into hardpan cracks the crust, so rain and seed can get in
      if (amt < 0 && biome.hardpan && w.terrain[i] === T.GRAVEL) { w.terrain[i] = T.SOIL; w.soil[i] = Math.min(1, w.soil[i] + 0.03); }
      return true;
    };
  }
  tool({ key: 'raise', cat: 'land', name: 'Raise ground', cost: 14, icon: { svg: 'raise' },
    desc: 'Build up a berm or knoll. Higher ground drains drier, which suits oak, fescue and Oregon sunshine.', apply: reshape(0.45) });
  tool({ key: 'lower', cat: 'land', name: 'Lower ground', cost: 14, icon: { svg: 'lower' },
    desc: 'Scoop out a swale. Hollows collect water and stay moist, which suits sedge, camas and cedar.', apply: reshape(-0.45) });

  // ---------------------------------------------------------------- planting
  // fenceLine: a hedge or living-fence mix, planted right in a fence line (see strokeTiles). On a
  // fence tile every stake or shrub is set (no gaps), starts as a well-rooted cutting, and any lawn
  // under the fence is dug out as a planting strip first.
  // spaced: a single kind of tree. The first tile of a stroke always gets its tree, so a click
  // plants one; after that a tree never sits directly beside another planted in the same stroke, and about
  // one tile in four is left open, so a dragged or wide brush sets out an uneven stand of trees
  // rather than a solid block of them, one to every tile.
  function plantTool(source, cost, density, fenceLine = false, spaced = false) {
    const species = Array.isArray(source) ? source.map(k => PLANT[k]) : [PLANT[source]];
    return (game, i, rng, stroke) => {
      const w = game.world;
      const layer = species[0].layer;
      const ids = layer === 0 ? w.ground : layer === 1 ? w.shrub : w.tree;
      const inFence = fenceLine && w.feature[i] === F.FENCE;
      if (inFence && w.ground[i] && PLANTS[w.ground[i]].sod) { w.ground[i] = 0; w.groundG[i] = 0; if (w.terrain[i] === T.PASTURE) w.terrain[i] = T.SOIL; }
      if (w.ground[i] && PLANTS[w.ground[i]].sod) { // lawn: nothing takes until the sod is dug out
        if (!game.flags.sodHint) { game.flags.sodHint = true; game.notify('Nothing can be planted into lawn. Lift the sod first with Remove → Pull invasives, then plant.', 'info'); }
        return 'unsuitable';
      }
      // a sown farm ley (exotic groundcover: the Weald's ryegrass) is harrowed and overseeded: groundcover
      // sown over it takes the tile. Without this the meadow brush did nothing on a map that starts all ley.
      const ley = layer === 0 && w.ground[i] && PLANTS[w.ground[i]].exotic;
      if (ids[i] && !ley) { if (stroke) stroke.occupied = (stroke.occupied || 0) + 1; return null; } // (counted, so a stroke that planted nothing can say why: tool-actions notifyOutcome)
      if (!inFence && rng() > density) return null;
      if (spaced && stroke?.count && (rng() > 0.78 || besidePlanted(w, i, stroke))) return null;
      // each seed ends up where it suits best: weight by suitability
      let total = 0;
      const s = species.map(p => {
        const v = plantSuit(w, i, p);
        const q = v > TAKES ? v * v * (species.length > 1 ? plantAffinity(p, i % w.w, Math.floor(i / w.w)) : 1) : 0;
        total += q; return q;
      });
      if (total <= 0) return 'unsuitable';
      let r = rng() * total, pick = species[0];
      for (let k = 0; k < species.length; k++) { r -= s[k]; if (r <= 0) { pick = species[k]; break; } }
      if (ley && !game.flags.leyHint) { game.flags.leyHint = true; game.notify('Sown into the old ley: the ryegrass is harrowed out where the seed goes in. Yellow rattle in the mix keeps the grass from closing back over.', 'info'); }
      w.setPlant(i, pick, inFence ? 0.3 : 0.1);
      game.stats.planted++;
      // a native groundcover sown where invasives were pulled out: the ground is taken back for good
      if (pick.layer === 0 && game.flags.pulled?.[i]) { delete game.flags.pulled[i]; game.stats.pulledCovered = (game.stats.pulledCovered || 0) + 1; }
      // tallies for the campaign: trees planted, and shrubs or trees planted right beside the creek
      if (pick.layer === 2) { game.stats.treesPlanted = (game.stats.treesPlanted || 0) + 1; w.guard[i] = PLANTED; } // (so guards can be offered after beavers cut one: sim/tree-guard.js)
      if (pick.layer > 0) {
        const x = i % w.w, y = (i / w.w) | 0;
        let creek = false;
        for (let dy = -1; dy <= 1 && !creek; dy++) for (let dx = -1; dx <= 1; dx++) if (w.inb(x + dx, y + dy) && w.terrain[w.idx(x + dx, y + dy)] === T.CREEK) { creek = true; break; }
        if (creek) game.stats.creekPlanted = (game.stats.creekPlanted || 0) + 1;
      }
      return true;
    };
  }


  // Planting tools come from the active map's plants and seed mixes (rebuilt when the map changes).
  function addPlantTools() {
  for (const m of MIXES) {
    tool({ key: m.key, cat: 'plants', sub: 'mixes', name: m.name, cost: m.cost, icon: { plant: m.species[0], mix: m.species },
      desc: m.desc, species: m.species, layer: m.layer, size: m.layer === 2 ? 2 : 2, fenceLine: !!m.fenceLine,
      apply: plantTool(m.species, m.cost, m.density, !!m.fenceLine) });
  }
  for (const p of PLANTS) {
    if (!p || !p.native || p.invasive) continue; // (the reef's native nuisances, algae and starfish, aren't for planting)
    const density = p.layer === L.GROUND ? 0.8 : p.layer === L.SHRUB ? 0.5 : 0.35;
    tool({ key: 'plant_' + p.key, cat: 'plants', sub: p.tab || ['ground', 'shrub', 'tree'][p.layer], // (tab: a tab of its own, like the reef's island plants)
      name: p.name, cost: p.cost,
      icon: { plant: p.key }, desc: p.desc, species: [p.key], layer: p.layer, size: p.layer === 2 ? 0 : 1,
      apply: plantTool(p.key, p.cost, p.layer === 2 ? 1 : density, false, p.layer === 2) });
  }
  }
  // whether a tile next to i already got a plant from this stroke
  function besidePlanted(w, i, stroke) {
    const x = i % w.w, y = (i / w.w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { // (side by side only: diagonal neighbours are a natural spacing)
      if (w.inb(x + dx, y + dy) && stroke.changed.includes(w.idx(x + dx, y + dy))) return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- habitat features
  function featureTool(f, needsLand = true) {
    return (game, i) => {
      const w = game.world, t = w.terrain[i];
      if (w.struct[i] >= 0 || w.feature[i]) return null;
      if (needsLand && (isWater(t) || t === T.ROAD)) return null;
      if (f === F.LOG && t === T.CREEK) return null;
      w.feature[i] = f; w.featureAge[i] = 0; w.deadwoodId[i] = 0; w.marks[i] |= PLACED; // (placed by the player: Demolish can take it out again)
      if (f === F.SNAG || f === F.NESTBOX) { /* stands among plants */ }
      else if (w.tree[i] && w.treeG[i] > 0.3) { w.feature[i] = 0; return null; }
      return true;
    };
  }
  tool({ key: 'snag', cat: 'features', name: 'Snag', cost: 150, brush: false, icon: { feature: F.SNAG },
    desc: 'A standing dead tree. Woodpeckers carve holes in it, and owls, bats and other hole-nesters move in after them.', apply: featureTool(F.SNAG) });
  tool({ key: 'log', cat: 'features', name: 'Fallen log', cost: 80, brush: false, icon: { feature: F.LOG },
    desc: 'Basking spot for turtles, cover for wrens and newts, and a nursery for hemlock and huckleberry. Can go in ponds.',
    apply: (game, i) => { const w = game.world; if (w.terrain[i] === T.POND || w.terrain[i] === T.MARSH) { if (w.feature[i]) return null; w.feature[i] = F.LOG; w.featureAge[i] = 0; w.deadwoodId[i] = 0; w.marks[i] |= PLACED; return true; } return featureTool(F.LOG)(game, i); } });
  tool({ key: 'rocks', cat: 'features', name: 'Rock pile', cost: 60, brush: false, icon: { feature: F.ROCKS },
    desc: 'Sun-warmed shelter for snakes and lizards.', apply: featureTool(F.ROCKS) });
  tool({ key: 'brush', cat: 'features', name: 'Brush pile', cost: 30, brush: false, icon: { feature: F.BRUSH },
    desc: 'Instant cover for rabbits and wrens while shrubs grow in. Rots into soil over a few years.', apply: featureTool(F.BRUSH) });
  tool({ key: 'nestbox', cat: 'features', name: 'Nest box', cost: 120, brush: false, icon: { feature: F.NESTBOX },
    desc: 'Stand-in tree cavity for wood ducks and roosting bats until the forest grows old.', apply: featureTool(F.NESTBOX) });
  // A wire cage round a young tree (sim/tree-guard.js), brushed over a planting: beavers and browsers leave
  // it alone until it has outgrown the cage. Any tree on land young enough for one, planted or wild.
  if (!biome.look.underwater) tool({ key: 'guard', cat: 'features', name: 'Tree guard', cost: GUARD_COST, size: 1, icon: { svg: 'guard' },
    desc: `A wire cage round a young tree. Beavers can't fell it and deer and elk can't browse it, until it outgrows the cage in about ${GUARD_YEARS} years and the cage comes off.`,
    apply: (game, i) => {
      const w = game.world, p = PLANTS[w.tree[i]];
      if (!p || guarded(w, i) || p.aquatic || p.mangrove || isWater(w.terrain[i]) || w.treeAge[i] >= GUARD_YEARS * DAYS_PER_YEAR - DAYS_PER_YEAR) return null; // (not one coming off within the year)
      w.guard[i] = GUARDED;
      return true;
    } });

  // ---------------------------------------------------------------- removal
  tool({ key: 'pull', cat: 'remove', name: 'Pull invasives', cost: 8, icon: { plant: 'blackberry' }, size: 1,
    desc: 'Dig out Himalayan blackberry, Scotch broom and reed canarygrass. Native plants are left alone.',
    apply: (game, i) => {
      const w = game.world;
      let n = 0;
      if (w.ground[i] && PLANTS[w.ground[i]].invasive) {
        if (PLANTS[w.ground[i]].sod && w.terrain[i] === T.PASTURE) w.terrain[i] = T.SOIL; // lifting the sod leaves bare clay
        w.ground[i] = 0; w.groundG[i] = 0; n++;
        // remember where the ground was cleared, so sowing natives there afterwards can be counted
        const pulled = game.flags.pulled ||= {};
        if (Object.keys(pulled).length < 4000) pulled[i] = 1;
      }
      if (w.shrub[i] && PLANTS[w.shrub[i]].invasive) { w.shrub[i] = 0; w.shrubG[i] = 0; n++; }
      if (w.tree[i] && PLANTS[w.tree[i]].invasive) { removeTree(w, i, 'player', null, { deadwood: false }); n++; } // mesquite, leucaena
      if (!n) return null;
      game.stats.removed += n;
      return true;
    } });
  tool({ key: 'burn', cat: 'remove', name: 'Controlled burn', cost: 3, icon: { svg: 'fire' }, size: 2,
    desc: 'A cool, careful fire keeps meadows open, the way Coast Salish peoples tended camas prairies. Paint the area to burn and the crew lights it: the fire creeps across it over a few days, burning off underbrush, saplings, invasive grass and brush piles. Native meadow plants resprout and big trees come through. Cheap, but it can get away from you in dry weather, and under trees with a thick shrub layer it can climb into the canopy as a crown fire: burn after rain, and cut a firebreak around the area first. Rain puts it out.',
    apply: (game, i) => {
      const w = game.world;
      if (isWater(w.terrain[i]) || w.struct[i] >= 0 || w.terrain[i] === T.ROAD || w.terrain[i] === T.TRAIL) return null;
      if (w.fire[i] || w.rx[i] || w.scorch[i] > 60) return null; // already burning, or burned just now
      const fuel = w.ground[i] || w.shrub[i] || (w.tree[i] && w.treeG[i] < 0.45) || w.feature[i] === F.BRUSH || w.terrain[i] === T.PASTURE;
      if (!fuel) return null;
      w.rx[i] = 1;
      // light it here and there along the line; the rest catches as the fire creeps through
      if (!game.events.rxBurning || game.rng() < 0.2) game.events.igniteRx(i);
      return true;
    } });
  tool({ key: 'clear', cat: 'remove', name: 'Clear vegetation', cost: 6, icon: { terrain: T.SOIL }, size: 1,
    desc: 'Remove every plant on the tile, native or not.',
    apply: (game, i) => {
      const w = game.world;
      if (!w.ground[i] && !w.shrub[i] && !w.tree[i]) return null;
      w.clearPlants(i, 'player');
      // down to bare soil (lifting old pasture sod or lawn with it): a firebreak fire can't cross
      if (w.terrain[i] === T.PASTURE) w.terrain[i] = T.SOIL;
      return true;
    } });
  tool({ key: 'clearcut', cat: 'remove', name: 'Cut trees', cost: 12, icon: { svg: 'axe' }, size: 1,
    desc: 'Fell the trees and leave everything else: grass, shrubs and wildflowers stay. Bigger trees leave a stump that rots away over a few years.',
    apply: (game, i) => {
      const w = game.world;
      if (!w.tree[i]) return null;
      const big = w.treeG[i] > 0.25;
      removeTree(w, i, 'player', null, { deadwood: false });
      if (big && !w.feature[i]) { w.feature[i] = F.STUMP; w.featureAge[i] = 0; }
      game.stats.treesCut = (game.stats.treesCut || 0) + 1;
      return true;
    } });
  // (habitat management, as grazing is: a hay meadow cut once a year in July stays flowery; sim/hay.js, 0062)
  tool({ key: 'hay', cat: 'remove', name: 'Cut hay', cost: 4, icon: { svg: 'scythe' }, size: 1,
    desc: 'Mow a meadow for hay. Cut in July, after the wildflowers have seeded (yellow rattle\'s ripe pods rattle when they\'re ready): it knocks back the grass and the scrub seedlings, and leaves room for more flowers next year. Cut in spring and the flowers lose that year\'s seed. Grown bushes and trees are mowed around.',
    apply: (game, i, random, stroke) => {
      if (!cutHay(game, i, land)) return null;
      if (stroke && !stroke.hayNoted) { stroke.hayNoted = true; const n = hayTimingNote(game); if (n) game.notify(n[0], n[1]); }
      return true;
    } });
  tool({ key: 'demolish', cat: 'remove', name: 'Demolish', cost: 0, icon: { svg: 'demolish' }, size: 0,
    desc: 'Tear out fences, old buildings, roads, gravel lots, the road culvert, or habitat features you placed. Natural snags, logs, stumps and rocks stay. Buildings and machinery sell for salvage.',
    costFor: (game, i) => {
      if (naturalFeature(game.world, i)) return 0;
      const w = game.world;
      if (w.struct[i] >= 0) { const s = w.structures[w.struct[i]]; const d = STRUCTURES[s.type]; return d.permanent ? 0 : d.removeCost - d.salvage; }
      const f = w.feature[i];
      if ((w.terrain[i] === T.TRAIL || (w.marks[i] & 1)) && !f) return 2;
      if (w.terrain[i] === T.ROAD && !f) return biome.fixedRoads ? 0 : 15;
      if (w.terrain[i] === T.GRAVEL && (w.marks[i] & LAID) && !f) return 15; // (a gravel lot: as a road)
      if (f === F.CULVERT) return 4000;
      if (f === F.DIKE) return 60;
      if (biome.fixedRoads && f === F.BOARDWALK && (w.terrain[i - 1] === T.ROAD || w.terrain[i + 1] === T.ROAD)) return 0;
      if (f === F.FENCE) return 10;
      if (f === F.DAM) return w.marks[i] & 4 ? 0 : 25; // (a beaver dam: canal blocks stay)
      if (f) return 20;
      return 0;
    },
    apply: (game, i, random, stroke) => {
      const w = game.world;
      if (w.struct[i] >= 0) {
        const s = w.structures[w.struct[i]];
        if (STRUCTURES[s.type].permanent) {
          if (!game.flags.permanentHint) { game.flags.permanentHint = true; game.notify('People live here: the homes, the clubhouse and the streets stay. Work around them. Every yard can still be a garden.', 'info'); }
          return null;
        }
        game.notify(`${STRUCTURES[s.type].name} removed. The ground underneath is bare soil now.`, 'info');
        w.removeStructure(w.struct[i]);
        return true;
      }
      const f = w.feature[i];
      if (w.marks[i] & 1 && !f) { w.marks[i] &= ~1; return true; } // (lift the buoys)
      if (w.terrain[i] === T.TRAIL && !f) { w.terrain[i] = T.SOIL; return true; }
      // a road: dug up to bare soil (except the suburb's streets, which people drive on)
      if (w.terrain[i] === T.ROAD && !f) {
        if (biome.fixedRoads) { if (!game.flags.permanentHint) { game.flags.permanentHint = true; game.notify('People live here: the homes, the clubhouse and the streets stay. Work around them. Every yard can still be a garden.', 'info'); } return null; }
        w.terrain[i] = T.SOIL; w.soil[i] = Math.min(w.soil[i], 0.12); w.hydroDirty = true;
        return true;
      }
      // gravel people laid (a farmyard, a pull-out, riprap): taken up to the bare soil under it. What grew
      // there before isn't known, so it's bare ground for seed to find. Natural gravel stays.
      if (w.terrain[i] === T.GRAVEL && (w.marks[i] & LAID) && !f) {
        w.terrain[i] = T.SOIL; w.soil[i] = Math.min(w.soil[i], 0.12); w.marks[i] &= ~LAID; w.hydroDirty = true;
        return true;
      }
      if (f === F.DAM) {
        if (w.marks[i] & 4) return null;
        game.wildlife.breakDam(i);
        game.notify('Beaver dam pulled apart. The pond is draining and the creek runs through again. Beavers still living nearby may build another.', 'info', { x: i % w.w + 0.5, y: ((i / w.w) | 0) + 0.5 });
        return true;
      }
      if (!f) return null;
      if (naturalFeature(w, i)) {
        if (!game.flags.deadwoodHint) { game.flags.deadwoodHint = true; game.notify('Natural snags, logs, stumps and rocks stay: they are habitat, and they rot back into the soil on their own. Demolish only takes out what people built or placed.', 'info'); }
        return null;
      }
      if (biome.fixedRoads && f === F.BOARDWALK && (w.terrain[i - 1] === T.ROAD || w.terrain[i + 1] === T.ROAD)) return null; // the street's bridge over the creek stays
      if (f === F.DIKE) {
        // breach it: cut through to tidal marsh, and the pond behind starts to drain (see the map's daily)
        w.feature[i] = 0; w.terrain[i] = T.MARSH; w.clearPlants(i, 'player'); w.hydroDirty = true;
        if (!game.flags.breachHint) { game.flags.breachHint = true; game.notify('The dike is breached. Over the next few weeks the tide will flood in and out of the old pond, and it will turn to tidal mud and marsh. Mangrove seedlings will drift in on the tide and take root, fastest next to healthy mangroves.', 'good', { x: i % w.w + 0.5, y: ((i / w.w) | 0) + 0.5 }); }
        return true;
      }
      if (f === F.CULVERT) {
        w.feature[i] = 0; w.hydroDirty = true;
        game.notify('The culvert is out! The creek now flows freely into the river, and fish can reach the upper creek.', 'good');
        if (stroke) stroke.culvert = true; // (farm_opened: ui/opening.js)
      } else {
        // (the boundary fence, on the map's edge: farm_opened, ui/opening.js)
        if (f === F.FENCE && stroke) { const x = i % w.w, y = (i / w.w) | 0; if (x === 0 || y === 0 || x === w.w - 1) stroke.boundaryFence = (stroke.boundaryFence || 0) + 1; }
        w.feature[i] = 0; w.marks[i] &= ~PLACED;
      }
      return true;
    } });

  tool({ key: 'firecrew', cat: 'remove', name: 'Fire crew', cost: 40, icon: { svg: 'crew' }, size: 2,
    desc: 'Call in a crew to put out a wildfire. Only works on tiles that are burning.',
    apply: (game, i) => game.events.extinguish(i) || null });

  // ---------------------------------------------------------------- visitors
  const openLand = (w, i) => !isWater(w.terrain[i]) && w.terrain[i] !== T.ROAD && w.struct[i] < 0;
  tool({ key: 'trail', cat: 'visitors', name: 'Nature trail', cost: 6, icon: { terrain: T.TRAIL }, size: 0,
    desc: 'A packed-earth footpath. Connect it to a trailhead parking lot. The crew clears fallen logs and stumps in the way. Trails also act as firebreaks, but people on them disturb shy wildlife nearby.',
    apply: (game, i) => {
      const w = game.world;
      if (biome.buoyTrails) { // (the reef: a line of buoys at the surface; the reef underneath is left alone)
        if (w.struct[i] >= 0 || (w.marks[i] & 1)) return null;
        w.marks[i] |= 1;
        return true;
      }
      if (!openLand(w, i) || w.terrain[i] === T.TRAIL) return null;
      const f = w.feature[i];
      // (a trail crew cuts through a fallen log or a stump in the way; standing snags stay: owls and woodpeckers live in them)
      if (f && ![F.FENCE, F.BRUSH, F.ROCKS, F.LOG, F.STUMP].includes(f)) return null;
      w.terrain[i] = T.TRAIL; w.feature[i] = 0; w.deadwoodId[i] = 0; w.marks[i] &= ~PLACED;
      w.ground[i] = 0; w.groundG[i] = 0; w.shrub[i] = 0; w.shrubG[i] = 0;
      if (w.tree[i] && w.treeG[i] < 0.6) removeTree(w, i, 'player', null, { deadwood: false });
      return true;
    } });
  tool({ key: 'boardwalk', cat: 'visitors', name: 'Boardwalk', cost: 45, icon: { feature: F.BOARDWALK }, size: 0,
    desc: 'A raised walkway across marsh, ponds and creeks, so the trail can take people right into the wetlands.',
    apply: (game, i) => {
      const w = game.world, t = w.terrain[i];
      if (!(t === T.MARSH || t === T.POND || t === T.CREEK || t === T.MUD) || w.feature[i]) return null;
      w.feature[i] = F.BOARDWALK;
      return true;
    } });
  tool({ key: 'blind', cat: 'visitors', name: 'Viewing blind', cost: 900, brush: false, icon: { feature: F.BLIND },
    desc: 'A screened hide beside a trail. Visitors see more wildlife and bother it far less. Its keepers clear the brush round it, so wildfire passes it by.',
    apply: (game, i) => {
      const w = game.world;
      if (!openLand(w, i) || w.feature[i] || w.terrain[i] === T.TRAIL) return null;
      w.feature[i] = F.BLIND; w.shrub[i] = 0; if (w.tree[i]) removeTree(w, i, 'player', null, { deadwood: false });
      unsettle(game);
      return true;
    } });
  tool({ key: 'build_road', cat: 'visitors', name: 'Gravel road', cost: 40, icon: { terrain: T.ROAD }, size: 0,
    desc: 'Lay a farm road. Visitors drive in on roads, and trailhead parking has to sit beside one. Roads block nothing, but they are bare ground for wildlife.',
    apply: (game, i) => {
      const w = game.world, t = w.terrain[i];
      if (isWater(t) || t === T.ROAD || w.struct[i] >= 0) return null;
      const f = w.feature[i];
      if (f && f !== F.FENCE && f !== F.BRUSH && f !== F.ROCKS && f !== F.LOG) return null;
      w.terrain[i] = T.ROAD; w.feature[i] = 0;
      w.clearPlants(i, 'player');
      return true;
    } });
  function buildTool(type, desc, { cat = 'visitors', needsRoad = true, done = null } = {}) {
    const d = STRUCTURES[type];
    return tool({ key: 'build_' + type, cat, name: needsRoad ? d.name : 'Rebuild ' + d.name.toLowerCase(), cost: d.build, brush: false, icon: { svg: type },
      desc, footprint: [d.w, d.h],
      apply: (game, i) => {
        const w = game.world, x = i % w.w, y = (i / w.w) | 0;
        const why = buildSpot(game, d, x, y, needsRoad, type);
        if (why === 'edge') return 'blocked';
        if (why) {
          // (a refusal says where it can go instead: a new player left 4 s after two bare refusals)
          const near = nearestBuildSpot(game, d, x, y, needsRoad, type);
          const there = near ? ` It fits about ${near.dist} tiles ${near.dir}: click this note to look there.` : needsRoad ? ' Lay a Gravel road (Visitors tab) to open up a spot for it.' : '';
          game.notify((why === 'ground' ? `Not enough clear, dry ground for the ${d.name.toLowerCase()} here.` : `The ${d.name.toLowerCase()} has to sit right beside a road${type === 'center' ? ' or parking lot' : ''} so people can drive in.`) + there, 'warn', near?.loc);
          return 'blocked';
        }
        for (let yy = y; yy < y + d.h; yy++) for (let xx = x; xx < x + d.w; xx++) {
          const j = w.idx(xx, yy);
          w.terrain[j] = T.GRAVEL;
        }
        levelBuilding(w, w.addStructure(type, x, y, 'player', false));
        unsettle(game);
        const doneText = TOOLS['build_' + type].doneText ?? done; // (the roosts say it in their own map's words)
        if (doneText) { game.notify(doneText, 'good'); return true; }
        game.notify(type === 'parking' ? 'Trailhead parking built. Now lay a trail out from it into the best habitat.' : 'The visitor center is open. Visitors give more, and the gift shop and exhibits raise your rating.', 'good');
        return true;
      } });
  }
  // (built where animals stand: each still one is settled afresh, out of the new footprint: ground-obstacles.js settleBody)
  function unsettle(game) { for (const a of game.wildlife?.agents || []) a.settleKey = null; }
  // Why a building can't go with its corner at (x, y): 'edge', 'ground', 'road', or null when it fits
  // (`inside`: every footprint tile inside the property too; the stroke itself checks only the corner).
  function buildSpot(game, d, x, y, needsRoad, type, inside = false) {
    const w = game.world, map = game.mapDefinition;
    let road = false;
    for (let yy = y; yy < y + d.h; yy++) for (let xx = x; xx < x + d.w; xx++) {
      if (!w.inb(xx, yy)) return 'edge';
      const j = w.idx(xx, yy);
      if (!openLand(w, j) || w.terrain[j] === T.TRAIL || w.feature[j] === F.CULVERT || (inside && map.canEdit && !map.canEdit(game, j))) return 'ground';
    }
    if (!needsRoad) return null;
    for (let yy = y - 1; yy <= y + d.h; yy++) for (let xx = x - 1; xx <= x + d.w; xx++) {
      if (!w.inb(xx, yy)) continue;
      const j = w.idx(xx, yy), t = w.terrain[j];
      if (t === T.ROAD || (w.struct[j] >= 0 && w.structures[w.struct[j]]?.type === 'parking')) road = true;
    }
    return road ? null : 'road';
  }
  // The closest corner where it fits, with a rough distance and compass word, or null.
  function nearestBuildSpot(game, d, x, y, needsRoad, type) {
    const w = game.world;
    let best = null, bestD = Infinity;
    for (let yy = 0; yy < w.h; yy++) for (let xx = 0; xx < w.w; xx++) {
      const dd = (xx - x) ** 2 + (yy - y) ** 2;
      if (dd >= bestD || buildSpot(game, d, xx, yy, needsRoad, type, true)) continue; // (a spot inside the property)
      best = { x: xx, y: yy }; bestD = dd;
    }
    if (!best) return null;
    const dx = best.x - x, dy = best.y - y, ns = dy < 0 ? 'north' : 'south', ew = dx < 0 ? 'west' : 'east';
    const dir = Math.abs(dy) > 2 * Math.abs(dx) ? ns : Math.abs(dx) > 2 * Math.abs(dy) ? ew : ns + '-' + ew;
    return { dist: Math.max(1, Math.round(Math.sqrt(bestD))), dir: 'to the ' + dir, loc: { x: best.x + d.w / 2, y: best.y + d.h / 2 } };
  }
  buildTool('parking', 'Where visitors park and start their walk. Must be next to a road. Holds about 220 visitors a month.');
  buildTool('center', 'Exhibits, a gift shop and restrooms. Visitors give more and rate the preserve higher. Must be next to a road or parking lot.');
  // Farm buildings you tore down can go back up. Old buildings are roosts for bats, owls and swallows.
  const roost = { cat: 'features', needsRoad: false };
  const ROOSTS = ['barn', 'shed', 'house', 'silo'];
  for (const type of ROOSTS) buildTool(type, '', roost);
  // (named after this map's own buildings: a cattle shed in Pará, a boma on the Serengeti)
  function nameRoosts() {
    for (const type of ROOSTS) {
      const n = STRUCTURES[type].name.toLowerCase(), t = TOOLS['build_' + type];
      t.name = 'Rebuild ' + n;
      t.desc = `Put the ${n} back up. Old buildings are roosts: bats move into the roof space, and owls and swallows nest inside.`;
      t.doneText = `The ${n} is back up.`;
    }
  }

  // ---------------------------------------------------------------- wildlife introductions
  function addWildlifeTools() {
  for (const a of ANIMALS) {
    if (!a.intro) continue;
    tool({ key: 'intro_' + a.key, cat: 'wildlife', name: a.name, cost: a.intro, brush: false, icon: { animal: a.key },
      desc: a.desc, animal: a.key, hint: a.hint,
      apply: (game, i) => {
        const w = game.world, x = i % w.w, y = (i / w.w) | 0;
        const err = game.wildlife.canIntroduce(a, x, y);
        if (err) { game.notify(err, 'warn'); return 'blocked'; }
        const out = game.wildlife.introduce(a, x, y);
        game.notify(`You released ${out.length} ${many(a)}. Now it's up to the habitat.`, 'good', out[0]);
        game.flags['intro_' + a.key] = true;
        return true;
      } });
  }
  }

  nameRoosts();
  for (const [key, text] of Object.entries(biome.toolText || {})) Object.assign(TOOLS[key], text);
  for (const t of biome.tools || []) tool({ ...t, mapTool: true });
  addPlantTools();
  addWildlifeTools();
  assertCatalogTools({ ...catalog, tools: TOOLS });
  return TOOLS;
}

export const TOOLS = {};
onBiome(b => {
  const catalog = mapCatalog(b.id);
  catalog.tools ||= createTools(catalog);
  for (const key in TOOLS) delete TOOLS[key];
  Object.assign(TOOLS, catalog.tools);
});

export const bestSuit = (game, i, keys) => Math.max(...keys.map(k => plantSuit(game.world, i, game.catalog.plant[k])));
// A seed takes on a tile whose suitability for it is over this; a planting stroke where none of the
// tool's species does is refused as "unsuitable ground" (plantTool), and the brush preview's red is the same.
export const TAKES = 0.2;
// What a planting tool would do on tile i, without planting: 'lawn' (refused: lift the sod first),
// 'taken' (the layer already has a plant there, the tool skips it), or the best suitability among
// its species, refused at TAKES or under. The same rule as plantTool's, for the brush preview
// (input.js updateHover), so its green and red are where the brush takes and where it's refused.
export function plantVerdict(game, tool, i) {
  const w = game.world, plants = game.catalog.plants, layer = game.catalog.plant[tool.species[0]].layer;
  const sod = w.ground[i] && plants[w.ground[i]]?.sod;
  if (sod && !(tool.fenceLine && w.feature[i] === F.FENCE)) return 'lawn'; // (a hedge mix digs the lawn out of a fence line)
  const ids = layer === 0 ? w.ground : layer === 1 ? w.shrub : w.tree;
  const ley = layer === 0 && w.ground[i] && plants[w.ground[i]]?.exotic && !sod;
  if (ids[i] && !ley && !sod) return 'taken';
  return bestSuit(game, i, tool.species);
}

export const CATEGORIES = [
  { key: 'inspect', name: 'Inspect', icon: 'inspect', desc: 'Click tiles and animals to learn about them.' },
  { key: 'land', name: 'Landscape', icon: 'shovel', desc: 'Shape water and soil.' },
  { key: 'plants', name: 'Plant', icon: 'sprout', desc: 'Brush in native plants.' },
  { key: 'features', name: 'Habitat', icon: 'log', desc: 'Place snags, logs and shelters.' },
  { key: 'remove', name: 'Remove', icon: 'axe', desc: 'Pull invasives and tear out the old farm.' },
  { key: 'wildlife', name: 'Wildlife', icon: 'paw', desc: 'Reintroduce species that can\'t get here on their own.' },
  { key: 'visitors', name: 'Visitors', icon: 'hiker', desc: 'Trails and facilities. Visitors earn money but disturb shy wildlife.' },
];

export const PLANT_TABS = [
  { key: 'mixes', name: 'Seed mixes' }, { key: 'ground', name: 'Groundcover' },
  { key: 'shrub', name: 'Shrubs' }, { key: 'tree', name: 'Trees' }, { key: 'cay', name: 'Island plants' },
];

export const BRUSH_SIZES = [0, 1, 2, 3, 5];

// The tiles a stroke works on: the brush, except that a hedge or living-fence mix brushed over a
// fence plants only along the fence, so a rough stroke gives a clean, unbroken line. (Brushed
// where there's no fence, it plants like any other mix, to start a new hedge.)
export function strokeTiles(w, tool, x, y, r) {
  const tiles = brushTiles(w, x, y, r);
  if (!tool.fenceLine) return tiles;
  const fence = tiles.filter(i => w.feature[i] === F.FENCE);
  return fence.length ? fence : tiles;
}

// Tiles covered by a brush of radius r centred on (x, y).
export function brushTiles(w, x, y, r) {
  const out = [];
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (dx * dx + dy * dy > r * r + r * 0.8) continue;
    const xx = x + dx, yy = y + dy;
    if (w.inb(xx, yy)) out.push(w.idx(xx, yy));
  }
  return out;
}

// Loosening the soil turns up the odd stone (0035). Whether a tile hides any is fixed (a hash), so
// working it again finds nothing new. The map's `stones` sets how stony its ground is: glacial till
// is full of cobbles, deep tropical soils and river silt have hardly any. Riverside ground is
// alluvium (a quarter as stony). They're nature's: Demolish leaves them (no PLACED mark), and
// featureAge STONES (config.js) draws them as a small heap rather than a rock pile.
function turnUpStones(game, i) {
  const w = game.world, odds = (game.catalog.definition.stones ?? 0) * (w.distWater[i] <= 3 ? 0.25 : 1);
  if (!odds || w.feature[i] || w.tree[i] || hash2(i % w.w, (i / w.w) | 0, 71) >= odds) return;
  w.feature[i] = F.ROCKS; w.featureAge[i] = STONES; w.marks[i] &= ~PLACED;
  if (!game.flags.stonesTurned) {
    game.flags.stonesTurned = true;
    game.notify('Loosening the soil turned up some stones. Snakes, lizards and beetles shelter under them, so they can stay where they lie.', 'info', { x: i % w.w + 0.5, y: ((i / w.w) | 0) + 0.5 });
  }
}

// What a tool costs on this tile at the current difficulty (salvage earnings aren't scaled).
export function toolCost(game, tool, i) {
  const c = tool.costFor ? tool.costFor(game, i) : tool.cost;
  return c > 0 ? Math.round(c * (game.diff?.costs ?? 1)) : c;
}
// Deadwood and rock that nature put here (fire, windthrow, a tree dying, the map's own boulders):
// Demolish leaves it. Snags, logs, rock piles and brush piles the player placed carry marks bit PLACED,
// so code that leaves new natural deadwood on a tile clears that bit (see removeTree).
export function naturalFeature(w, i) {
  const f = w.feature[i];
  return f === F.STUMP || ((f === F.SNAG || f === F.LOG || f === F.ROCKS || f === F.BRUSH) && !(w.marks[i] & PLACED));
}
export function listPrice(game, tool) { return Math.round(tool.cost * (game.diff?.costs ?? 1)); }

export { MIX, ANIMAL };
