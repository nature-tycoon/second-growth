// The map: typed arrays per tile, plus generation of the starting farm and the
// decorative surroundings (forest to the north and east, river to the south, road west).

import { MAP_W, MAP_H, BORDER, T, F, LAID, isWater, clamp } from './config.js';
import { activeCatalog } from './data/catalog.js';
import { mulberry32, hash2, valueNoise } from './rng.js';
import { removeTree } from './sim/plants.js';
import { growthLean } from './sim/tree-lean.js';
import { fillPits, creekDownhill, creekFalls, tileDistance, smoothstep } from './maps/landform.js';
import { smoothCourse, rasterCourse, shapeShore, outsideCreek } from './maps/water-shape.js';
import { WATER_FILL } from './sim/waterline.js';

export const STRUCTURES = {
  // old farm buildings are roosts for bats, owls and swallows (roost: true); they can be torn down, and put back up
  house:   { name: 'Farmhouse', w: 3, h: 2, removeCost: 4000, salvage: 0, build: 9000, roost: true },
  barn:    { name: 'Barn', w: 4, h: 3, removeCost: 5000, salvage: 1500, build: 7000, roost: true },
  silo:    { name: 'Silo', w: 2, h: 2, removeCost: 2500, salvage: 800, build: 3500, roost: true },
  shed:    { name: 'Equipment shed', w: 2, h: 2, removeCost: 1200, salvage: 300, build: 2200, roost: true },
  tractor: { name: 'Abandoned tractor', w: 1, h: 1, removeCost: 300, salvage: 900 },
  // the suburb's homes and HOA amenities: people live and swim here, so they can't be removed
  home:    { name: 'Home', w: 3, h: 2, removeCost: 0, salvage: 0, permanent: true, roost: true }, // (bats in the attic)
  clubhouse: { name: 'HOA clubhouse', w: 4, h: 3, removeCost: 0, salvage: 0, permanent: true },
  pool:    { name: 'Community pool', w: 3, h: 2, removeCost: 0, salvage: 0, permanent: true },
  // visitor facilities the player can build
  parking: { name: 'Trailhead parking', w: 2, h: 2, removeCost: 300, salvage: 0, build: 3500, visitor: true },
  center:  { name: 'Visitor center', w: 3, h: 2, removeCost: 1000, salvage: 0, build: 12000, visitor: true },
};

// The river's northern edge, shared by the map and the decorative surroundings.
export const riverRow = (x, h = MAP_H) => h - 6 + Math.round(valueNoise(x, 0, 13, 3) * 2.4 - 1.2); // (h: the map's height)

export class World {
  constructor(w = MAP_W, h = MAP_H, catalog = activeCatalog) {
    this.catalog = catalog;
    this.w = w; this.h = h; const n = this.n = w * h;
    const u8 = () => new Uint8Array(n), f32 = () => new Float32Array(n);
    this.terrain = u8(); this.baseMoist = f32(); this.moist = f32(); this.soil = f32();
    this.ground = u8(); this.groundG = f32();
    this.shrub = u8(); this.shrubG = f32();
    this.tree = u8(); this.treeG = f32(); this.treeAge = f32();
    // advance regeneration (0028 §3): a shade-tolerant sapling waiting under the tile's tree, released when it dies
    this.understory = u8(); this.understoryG = f32();
    this.understoryReleased = {}; // (by species key, like treeDeaths: diagnostics, not saved)
    // tree deaths by cause, all and established (removeTree). Declared here, not added later: a
    // property added mid-game changes the world's shape and slows every hot loop that reads it.
    this.treeDeaths = {}; this.treeDeathsEst = {};
    // the share of natural invasive seedlings that take on easier difficulties (updatePlants sets it from game.diff)
    this.invasiveOdds = 1;
    // diagnostics (tools/plant-establishment.mjs): where the seed being tried came from, and a hook that hears why it failed
    this.seedFrom = null; this.seedLog = null;
    // disturbance (0028 §4, sim/disturbance.js): root rot in the soil per tile (saved), and how deep
    // today's drought is (0..1, set daily; treeHazard reads it)
    this.rot = u8(); this.drought = 0;
    this.feature = u8(); this.featureAge = f32();
    // the plant a snag or log was (0028 §5, saved; 0: unknown, put down by the player or the map). Read only while the tile holds one
    this.deadwoodId = u8();
    this.struct = new Int16Array(n).fill(-1);
    // marks laid over the ground without changing it (the reef: 1 = a buoyed snorkel trail, 2 = reef stars;
    // 4 = a canal block, 8 = shade cloth, 16 and 32 = what a beaver pool drowned, 64 = a snag, log, rock pile or brush pile the player placed: PLACED,
    // 128 = gravel people laid: LAID)
    this.marks = u8();
    // the bed carve() gave each creek tile the player dug (NaN elsewhere: the map's own creeks), so
    // gradeDugCreek (maps/landform.js) grades only those. Not saved: a loaded farm takes it from the
    // creek tiles the map as generated doesn't have (game.js)
    this.dugBed = f32().fill(NaN);
    // a drained beaver pond's age as meadow (years, or pending while it drains: sim/beaver-ponds.js),
    // and wallows (sim/wallows.js): how deep a dug wallow is and how much water stands in it (0-255)
    this.meadow = u8(); this.wallow = u8(); this.wallowWet = u8();
    // wire tree guards (sim/tree-guard.js: PLANTED or GUARDED, only while the tile has a tree; saved)
    this.guard = u8();
    // grey squirrels' bark stripping on a living tree's stem (sim/bark-stripping.js: 3 stripped this summer,
    // 2 and 1 the scar in the years after, then healed; only while the tile has a tree; saved)
    this.stripped = u8();
    // leaning trees and storm-snapped deadwood (sim/tree-lean.js: lean goes with the living tree,
    // fall with the snag or log; saved)
    this.lean = u8(); this.fall = u8();
    this.structures = [];
    this.variant = u8();
    // derived
    this.canopy = f32(); this.nbCanopy = f32(); this.habitat = u8(); this.connected = u8();
    this.distWater = u8(); this.distPond = u8(); this.distCover = u8(); this.distForest = u8();
    this.distPerch = u8(); this.distSnag = u8(); this.distLog = u8(); this.distWoody = u8();
    this.distNest = u8(); this.distRocks = u8();
    this.nectar = f32(); this.berries = f32(); this.graze = f32(); this.browse = f32();
    this.insects = f32(); this.waterQ = f32(); this.conifer = u8();
    // terrain height at tile corners, covering the surroundings too
    this.VW = w + BORDER * 2 + 1; this.VH = h + BORDER * 2 + 1;
    this.vh = new Float32Array(this.VW * this.VH);
    this.elevMoist = f32();
    // events and visitors
    this.flood = u8(); this.fire = u8(); this.scorch = f32();
    this.rx = u8(); // controlled burn: 1 = in the burn unit, waiting for the fire; 2 = burning
    this.distTrail = u8(); this.disturb = f32();
    // Fields the sim fills in later, declared here so every world has one shape: a world that
    // grew them in a different order (a fresh farm, then a loaded save) made the hot loops
    // polymorphic and cost a later world's dailyTick about 40%. null = not made yet.
    this.canopyMonth = 0; // (updateCanopy)
    this.distSources = null; // which tiles are sources of which distance field (updateDistances)
    this.seedbank = null; this.bankStrength = 0; // invasive seed bank (maps with definition.seedbank)
    this.acornCaches = []; // the newest acorn caches, for the drawing (sim/acorns.js cacheSpots; not saved)
    this.grazed = null; this.grazedHeld = null; this.herbivory = null; this.browseDamage = null; this.mulchDays = null; // herbivory and mulch
    this.hayDay = null; this.rattled = null; this.today = 0; // hay cuts and yellow rattle (sim/hay.js)
    this.trod = null; this.trailE = null; this.trailS = null; this.trailDensity = null; this.trailMax = null; // game trails
    this.waterLevel = null; this.waterDepth = null; this.waterManaged = null; this.waterOwner = null; this.waterWetDays = null; // HollisWater
    this.bleach = null; this._shore = null; // the reef
    this.bloomTick = 0; this.bloomLast = null; this.bloomSeen = null; this.canopyNet = null; this._canopyPar = null; // Atlanta
    this.hydroDirty = true;
    this.heightDirty = true; this.hv = (this.hv || 0) + 1;
    this.renderDirty = true;
    this.stats = {};
  }
  idx(x, y) { return y * this.w + x; }
  inb(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }

  // ---- heights (x, y are corner coordinates; the map's corners run 0..w, 0..h)
  vi(x, y) {
    const vx = clamp(x + BORDER, 0, this.VW - 1), vy = clamp(y + BORDER, 0, this.VH - 1);
    return vy * this.VW + vx;
  }
  vert(x, y) { return this.vh[this.vi(x, y)]; }
  setVert(x, y, h) { this.vh[this.vi(x, y)] = h; }
  corners(x, y) { return [this.vert(x, y), this.vert(x + 1, y), this.vert(x + 1, y + 1), this.vert(x, y + 1)]; }
  tileH(x, y) { return (this.vert(x, y) + this.vert(x + 1, y) + this.vert(x + 1, y + 1) + this.vert(x, y + 1)) / 4; } // (as corners(), without the array: asked often)
  heightAt(fx, fy) {
    const x = Math.floor(fx), y = Math.floor(fy), tx = fx - x, ty = fy - y;
    const a = this.vert(x, y), b = this.vert(x + 1, y), c = this.vert(x, y + 1), d = this.vert(x + 1, y + 1);
    return (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
  }
  // Lower a tile so water sits in it, while the map is made. Only ever lowers. (The player's digging
  // goes through terrain-edit.js, which keeps other water's beds: 0048.)
  carve(x, y, depth) {
    // measure from the highest corner, so digging next to existing water doesn't compound
    const target = Math.max(...this.corners(x, y)) - depth - 0.15;
    for (const [dx, dy] of [[0, 0], [1, 0], [1, 1], [0, 1]]) this.setVert(x + dx, y + dy, Math.min(this.vert(x + dx, y + dy), target));
    this.heightDirty = true; this.hv = (this.hv || 0) + 1;
  }
  flattenRect(x, y, wd, hd) {
    let s = 0, n = 0;
    for (let yy = y; yy <= y + hd; yy++) for (let xx = x; xx <= x + wd; xx++) { s += this.vert(xx, yy); n++; }
    const m = s / n;
    for (let yy = y; yy <= y + hd; yy++) for (let xx = x; xx <= x + wd; xx++) this.setVert(xx, yy, m);
    this.heightDirty = true; this.hv = (this.hv || 0) + 1;
  }

  // cause: why a living tree goes (see removeTree); none while the map is being laid out
  clearPlants(i, cause = null) {
    this.ground[i] = 0; this.groundG[i] = 0;
    this.shrub[i] = 0; this.shrubG[i] = 0;
    this.understory[i] = 0; this.understoryG[i] = 0; // (cleared first: the tile is cleared, nothing is released)
    if (cause && this.tree[i]) removeTree(this, i, cause, null, { deadwood: false });
    this.tree[i] = 0; this.treeG[i] = 0; this.treeAge[i] = 0; this.guard[i] = 0; this.lean[i] = 0; this.stripped[i] = 0;
  }

  // (level: false for the player's buildings, which are levelled through terrain-edit.js, levelBuilding)
  addStructure(type, x, y, cause = null, level = true) {
    const d = this.catalog.structures[type];
    const s = { type, x, y, w: d.w, h: d.h };
    const k = this.structures.length;
    this.structures.push(s);
    for (let yy = y; yy < y + d.h; yy++) for (let xx = x; xx < x + d.w; xx++) {
      const i = this.idx(xx, yy);
      this.struct[i] = k; this.clearPlants(i, cause); this.feature[i] = 0;
    }
    if (level) this.flattenRect(x, y, d.w, d.h);
    return s;
  }

  removeStructure(k) {
    const s = this.structures[k];
    if (!s) return;
    for (let yy = s.y; yy < s.y + s.h; yy++) for (let xx = s.x; xx < s.x + s.w; xx++) {
      const i = this.idx(xx, yy);
      this.struct[i] = -1; this.terrain[i] = T.SOIL;
    }
    this.structures[k] = null;
  }

  setPlant(i, p, g = 0.08, age = 0) {
    if (p.layer === 0) { this.ground[i] = p.id; this.groundG[i] = g; }
    else if (p.layer === 1) { this.shrub[i] = p.id; this.shrubG[i] = g; }
    else { this.tree[i] = p.id; this.treeG[i] = g; this.treeAge[i] = age; this.guard[i] = 0; this.stripped[i] = 0; this.lean[i] = growthLean(this, i); } // (a new tree has no guard yet: sim/tree-guard.js; its lean from the slope and the edge it starts on)
  }
}

// ---------------------------------------------------------------- Farm generation

export function generateFarm(seed = 1987, catalog = activeCatalog) {
  const w = new World(undefined, undefined, catalog);
  const rng = mulberry32(seed);
  const W = w.w, Hh = w.h;
  const riverTop = riverRow;

  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
    const i = w.idx(x, y);
    w.variant[i] = Math.floor(hash2(x, y, 7) * 4);
    w.terrain[i] = T.PASTURE;
    w.soil[i] = 0.26 + valueNoise(x, y, 10, 11) * 0.08;
    w.baseMoist[i] = 0.16 + 0.12 * (y / Hh) + valueNoise(x, y, 12, 5) * 0.12;
    const rt = riverTop(x);
    if (y >= rt) w.terrain[i] = T.RIVER;
    else if (y === rt - 1 && valueNoise(x, 1, 7, 9) > 0.55) w.terrain[i] = T.GRAVEL;
    else if (y >= rt - 6) { w.soil[i] = 0.4; w.baseMoist[i] += 0.08; }
  }

  const rect = (x0, y0, x1, y1, fn) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (w.inb(x, y)) fn(w.idx(x, y), x, y);
  };

  // Plowed fields
  const FIELDS = [[6, 40, 45, 67], [60, 52, 114, 76], [76, 4, 114, 22]];
  const field = i => { w.terrain[i] = T.FIELD; w.soil[i] = 0.1 + rng() * 0.05; };
  for (const [x0, y0, x1, y1] of FIELDS) rect(x0, y0, x1, y1, field);

  // Farmstead yard
  rect(15, 14, 40, 33, (i, x, y) => {
    if (valueNoise(x, y, 3, 21) > 0.3) { w.terrain[i] = T.GRAVEL; w.marks[i] |= LAID; }
    w.soil[i] = 0.18;
  });

  // Roads: county access from the west to the farmstead lane, and the river road.
  rect(0, 27, 64, 27, i => { w.terrain[i] = T.ROAD; });
  rect(0, 75, 58, 75, i => { w.terrain[i] = T.ROAD; });
  rect(56, 74, 60, 76, i => { if (w.terrain[i] !== T.ROAD) { w.terrain[i] = T.GRAVEL; w.marks[i] |= LAID; } });

  // The drainage ditch: a straightened creek, runs from a spring in the north to the river.
  // (dug with rounded corners, as a real ditch is: a creek never turns on the tile grid's right
  // angles, 0054. It still passes the culvert at (54, 75))
  const ditch = rasterCourse(smoothCourse([[69.5, 1.5], [69.5, 45.5], [54.5, 45.5], [54.5, Hh + 0.5]]));
  // (the ditch as farms made before 0054 have it, with square corners: loading one doesn't take
  // those tiles for creek the player dug, game.js)
  w.formerCreek = new Set();
  for (let y = 40; y <= 50; y++) for (let x = 50; x <= 74; x++) if ((x === 69 && y <= 45) || (y === 45 && x >= 54 && x <= 69) || (x === 54 && y >= 45)) w.formerCreek.add(w.idx(x, y));
  for (const [x, y] of ditch) {
    if (!w.inb(x, y)) break;
    const i = w.idx(x, y);
    if (w.terrain[i] === T.RIVER) break;
    w.terrain[i] = T.CREEK;
  }
  // Culvert where the river road crosses the ditch: blocks fish passage.
  w.feature[w.idx(54, 75)] = F.CULVERT;

  // Muddy stock pond
  const pcx = 93, pcy = 37;
  rect(84, 30, 102, 45, (i, x, y) => {
    const d = ((x - pcx) / 5.2) ** 2 + ((y - pcy) / 3.4) ** 2;
    if (d <= 1) w.terrain[i] = T.POND;
    else if (d <= 1.8) w.terrain[i] = T.MUD;
  });

  // Structures
  w.addStructure('house', 18, 18);
  w.addStructure('barn', 27, 16);
  w.addStructure('silo', 33, 17);
  w.addStructure('shed', 19, 29);
  w.addStructure('tractor', 32, 30);
  w.addStructure('tractor', 87, 66);

  // Fences
  const fence = (x, y, gap = 0) => {
    if (!w.inb(x, y)) return;
    const i = w.idx(x, y);
    const t = w.terrain[i];
    if (t === T.CREEK || t === T.RIVER || t === T.ROAD || t === T.POND || w.struct[i] >= 0) return;
    if (gap && rng() < gap) return;
    w.feature[i] = F.FENCE;
  };
  for (let x = 0; x < W; x++) fence(x, 0);
  for (let y = 0; y < Hh - 9; y++) fence(W - 1, y);
  for (let y = 0; y < Hh - 9; y++) fence(0, y);
  const fenceRect = (x0, y0, x1, y1, gap) => {
    for (let x = x0; x <= x1; x++) { fence(x, y0, gap); fence(x, y1, gap); }
    for (let y = y0; y <= y1; y++) { fence(x0, y, gap); fence(x1, y, gap); }
  };
  fenceRect(4, 38, 47, 69, 0.12);
  fenceRect(81, 27, 106, 47, 0.15);
  fenceRect(74, 2, 116, 24, 0.2);

  // Remnant trees
  const plant = (key, x, y, g = 1, ageYears = 30) => {
    const i = w.idx(x, y);
    if (w.struct[i] >= 0) return;
    w.setPlant(i, catalog.plant[key], g, ageYears * 120);
    w.soil[i] = Math.max(w.soil[i], 0.45);
  };
  plant('maple', 25, 24, 1, 70);
  plant('fir', 13, 16, 1, 60);
  plant('fir', 12, 22, 1, 45);
  plant('fir', 16, 12, 1, 50);
  plant('oak', 49, 10, 1, 120);
  plant('oak', 44, 14, 0.8, 60);
  plant('cottonwood', 87, 81, 1, 30);
  plant('cottonwood', 99, 82, 1, 25);
  plant('cottonwood', 104, 81, 0.8, 18);
  w.feature[w.idx(73, 79)] = F.SNAG;

  // Invasives along fences, ditch banks and waste corners
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
    const i = w.idx(x, y);
    const t = w.terrain[i];
    if (t === T.CREEK || t === T.RIVER || t === T.POND || t === T.ROAD || w.struct[i] >= 0) continue;
    let nearDitch = false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy;
      if (w.inb(xx, yy) && w.terrain[w.idx(xx, yy)] === T.CREEK) nearDitch = true;
    }
    if (nearDitch) {
      if (rng() < 0.6) w.setPlant(i, catalog.plant.canarygrass, 0.7 + rng() * 0.3);
      if (rng() < 0.28) w.setPlant(i, catalog.plant.blackberry, 0.6 + rng() * 0.4);
    }
    if (w.feature[i] === F.FENCE && x > 0 && y > 0 && x < W - 1 && rng() < 0.3) w.setPlant(i, catalog.plant.blackberry, 0.5 + rng() * 0.5);
    if (t === T.MUD && rng() < 0.35) w.setPlant(i, catalog.plant.canarygrass, 0.6);
    const riverBank = y >= riverTop(x) - 4;
    if (riverBank && t !== T.GRAVEL && rng() < 0.35) w.setPlant(i, catalog.plant.canarygrass, 0.8);
    if (riverBank && rng() < 0.12) w.setPlant(i, catalog.plant.blackberry, 0.8);
  }
  // Blackberry thickets by the river road and the barn, broom on the dry hill.
  const blob = (cx, cy, rx, ry, key, dens) => {
    rect(cx - rx, cy - ry, cx + rx, cy + ry, (i, x, y) => {
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
      const t = w.terrain[i];
      if (d < 1 && rng() < dens * (1.2 - d) && w.struct[i] < 0 && t !== T.ROAD && t !== T.CREEK && t !== T.RIVER && t !== T.POND)
        w.setPlant(i, catalog.plant[key], 0.6 + rng() * 0.4);
    });
  };
  blob(10, 79, 7, 3, 'blackberry', 0.9);
  blob(39, 35, 4, 3, 'blackberry', 0.8);
  blob(58, 10, 7, 6, 'broom', 0.8);
  blob(108, 49, 4, 3, 'blackberry', 0.8);

  // A few native survivors hanging on: a scrappy alder woodlot, willows by the river, a hedgerow.
  blob(60, 34, 4, 3, 'alder', 0.55);
  blob(60, 34, 5, 4, 'salmonberry', 0.35);
  blob(70, 82, 4, 2, 'willow', 0.5);
  blob(6, 30, 3, 3, 'snowberry', 0.5);
  for (let x = 48; x <= 58; x++) if (rng() < 0.45) plant('rose', x, 50, 0.9, 5);

  generateHeights(w, FIELDS, pnwLand(w));
  // The ditch comes in from the old forest under the north fence (2026-11-22: it began a row in, at a
  // spring), through the north fence (no fence over the water: Cole, 2026-11-23), held shut to arrivals while the
  // fence stands either side (fencedCreek, waterGapClosed in fence-gate.js, 0053). Laid after the land: in
  // the creek from the start it shifted the planting's random draws and moved the waterfall a tile
  // (creekFalls picks its ledge along the whole steep reach), and the intro film is staged on both.
  // Its bed is cut down to a little above the ditch's next tile, so it still runs downhill (0044).
  // Its west corner is cut down too, so its water draws over the bank there about two tiles wide, as
  // it is beyond the fence (one drew as a neck between it and the ditch: Cole). Not a second creek
  // tile: that moved the dipper off the creek and halved the opening's planted trees (dipper-check,
  // opening-lapse-check).
  { const cx = pnwNorthCreek(0), i = w.idx(cx, 0), bed = Math.max(w.vert(cx, 1), w.vert(cx + 1, 1)) + 0.05;
    w.terrain[i] = T.CREEK; w.clearPlants(i); if (w.feature[i] === F.FENCE) w.feature[i] = 0;
    for (const vx of [cx - 1, cx, cx + 1]) w.setVert(vx, 0, Math.min(w.vert(vx, 0), bed)); }
  for (const st of w.structures) if (st) w.flattenRect(st.x, st.y, st.w, st.h);
  w.hydroDirty = true;
  return w;
}

// Cascade foothills (0044): the farm on the valley floor by the river, the land rising ever more
// steeply into forested spurs and draws to the north, about 44 m from the river to the north fence
// and more beyond it. The ditch runs in a swale it has cut.
function pnwLand(w) {
  const ditch = tileDistance(w, i => w.terrain[i] === T.CREEK, 8);
  const ty = y => clamp((w.h - 4 - y) / (w.h - 4), 0, 1.4);
  const rise = y => 21 * smoothstep(0.42, 1.45, ty(y)) ** 1.6; // (levels the foothills add over the valley)
  return {
    drain: true,
    falls: true, // (Cascade creeks drop over basalt ledges: the ditch's steep reach in the foothills gets one)
    base(x, y, h) {
      const hill = smoothstep(0.42, 1.2, ty(y));
      let up = rise(y);
      // spurs and draws running down the hillside, stronger the higher it gets
      // (only ever adding height, so they can't leave a rim where they ease out down the hill)
      up += valueNoise(x + 9, y * 1.8, 11, 211) * 3 * hill + valueNoise(x, y, 5, 213) * 0.7 * hill;
      if (y < 0) up += -y * 0.6; // (steeper still in the forest beyond the fence)
      // the ditch's swale, deeper up the hill where the water has cut further down
      const d = w.inb(x, y) ? ditch[w.idx(x, y)] : 255;
      if (d < 8) up -= (0.5 + 1.6 * hill) * (1 - d / 8) ** 2;
      return h + up;
    },
  };
}

// Terrain of any tile, including the decorative surroundings.
export function extTerrain(w, x, y) {
  if (w.inb(x, y)) return w.terrain[w.idx(x, y)];
  if (y >= w.h + 3) return y === w.h + 3 ? T.GRAVEL : T.PASTURE;
  if (y >= riverRow(x, w.h)) return T.RIVER;
  return T.DUFF;
}

// A valley sloping from the foothills in the north down to the river, with rolling
// pasture, fields the old farmers leveled, and water sitting in its own hollows.
// A map with its own landform (0044) passes `land.base(x, y, h)`: the levels to use instead of
// this valley's `h`, before the water is carved. With `land.drain` the land is made to drain
// downhill (no closed hollows, creek beds falling to the river) and each pond keeps its own level.
export function generateHeights(w, fields, land = null) {
  const B = BORDER;
  const inField = (x, y) => fields.some(([x0, y0, x1, y1]) => x >= x0 && x <= x1 + 1 && y >= y0 && y <= y1 + 1);
  for (let y = -B; y <= w.h + B; y++) for (let x = -B; x <= w.w + B; x++) {
    const t = clamp((w.h - 4 - y) / (w.h - 4), 0, 1.4);
    let h = 5.2 * Math.pow(t, 1.15);
    if (y < 0) h += -y * 0.3;
    if (x > w.w) h += (x - w.w) * 0.1;
    if (y > w.h + 3) h = 0.2 + (y - w.h - 3) * 0.3;
    const n = (valueNoise(x + 50, y + 50, 16, 31) - 0.5) * 2.4 + (valueNoise(x + 50, y + 50, 6, 37) - 0.5) * 0.6;
    const nearRiver = clamp((riverRow(x, w.h) - 1 - y) / 9, 0, 1);
    h += n * (inField(x, y) ? 0.25 : 1) * (y > w.h + 3 ? 0.5 : nearRiver);
    w.setVert(x, y, land ? land.base(x, y, h) : h);
  }
  if (land?.drain) fillPits(w, (x, y) => extTerrain(w, x, y) === T.RIVER || extTerrain(w, x - 1, y - 1) === T.RIVER);
  // water tiles sit below their banks
  const pondCorners = [];
  for (let y = -B; y < w.h + B; y++) for (let x = -B; x < w.w + B; x++) {
    const t = extTerrain(w, x, y);
    if (t === T.RIVER) for (const [dx, dy] of [[0, 0], [1, 0], [1, 1], [0, 1]]) w.setVert(x + dx, y + dy, -0.7);
    else if (t === T.CREEK) w.carve(x, y, 0.45);
    else if (t === T.MARSH) w.carve(x, y, 0.2);
    else if (t === T.POND) pondCorners.push([x, y]);
  }
  // (one level for all the ponds, the lowest; a map that drains gives each pond its own)
  const ponds = land?.drain ? pondGroups(w, pondCorners) : [pondCorners];
  for (const pond of ponds) if (pond.length) {
    let lo = Infinity;
    for (const [x, y] of pond) lo = Math.min(lo, ...w.corners(x, y));
    for (const [x, y] of pond) for (const [dx, dy] of [[0, 0], [1, 0], [1, 1], [0, 1]]) w.setVert(x + dx, y + dy, lo - 0.5);
    // dug into a slope, a pond needs a bank on its low side that stands above its water, as farm
    // ponds have (else the water model spills it down the whole hillside)
    if (land?.drain) {
      const bank = lo - 0.5 + WATER_FILL[T.POND] + 0.15, own = new Set(pond.map(([x, y]) => x + ',' + y));
      for (const [x, y] of pond) for (let dy = -1; dy <= 2; dy++) for (let dx = -1; dx <= 2; dx++) {
        const vx = x + dx, vy = y + dy;
        if ([[0, 0], [-1, 0], [0, -1], [-1, -1]].some(([ox, oy]) => own.has((vx + ox) + ',' + (vy + oy)))) continue; // (the pond's own corners)
        if (w.vert(vx, vy) < bank) w.setVert(vx, vy, bank);
      }
    }
  }
  if (land?.drain) creekDownhill(w);
  if (land?.falls) creekFalls(w); // (after the creeks fall to the river: a fall gathers a steep reach's drop at one ledge)
  shapeShore(w); // (last: the land at the water's edge follows a smooth waterline, not the tiles' steps, 0054)
  w.heightDirty = true;
}

// Pond tiles in touching groups (8-way): each is one pond.
function pondGroups(w, tiles) {
  const key = (x, y) => x + ',' + y, left = new Map(tiles.map(p => [key(...p), p])), groups = [];
  for (const [k, p] of left) {
    left.delete(k);
    const g = [p];
    for (let h = 0; h < g.length; h++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const kk = key(g[h][0] + dx, g[h][1] + dy), q = left.get(kk);
      if (q) { left.delete(kk); g.push(q); }
    }
    groups.push(g);
  }
  return groups;
}

// ---------------------------------------------------------------- Surroundings (render only)

// The ditch's course beyond the north fence (drawn only, outsideCreek), by rows north of the fence:
// a forest creek coming down from the north-west into the ditch. It swings west at once so the intro
// film's stage, the salmonberry opening at x 69 where the buck browses and the cougar creeps
// (tools/intro-film-plan.mjs ANIMALS, x 67-71, rows -6 to -1), stays dry ground: two tiles clear of the
// cougar's ferns. It turns 45° at most, gentler than 0054's limit. (Its bed's cut reaches the corners
// of the buck's tiles: run intro-film-motion after changing it or the gorge, GORGE in water-shape.js)
const PNW_NORTH = [69, 68, 67, 66, 65, 64, 63, 63, 63, 63, 64, 64, 65, 65, 66];
// (the film's stage keeps its ground on the gorge's east bank: every corner of the tiles the buck runs
// and the cougar creeps and stands on, so neither tips into it. Only those: kept a tile wider, by the
// fence the creek had to turn 50° within one row to clear them, Cole: "angular", batch phone-creeks-fish s9)
const PNW_KEEP_FROM = { [-1]: 70, [-2]: 70, [-3]: 69, [-4]: 68, [-5]: 67, [-6]: 67, [-7]: 67 };
export const pnwNorthKeep = (vx, vy) => vy >= -7 && vy <= -1 && vx <= 73 && vx >= PNW_KEEP_FROM[vy];
export const pnwNorthCreek = y => PNW_NORTH[Math.min(PNW_NORTH.length - 1, Math.max(0, -y))];

// Hollis farm surroundings: conifer forest north and east, fields and blackberry west, the river south.
export function pnwBorderCell(x, y, r, r2, world) {
  let t = T.DUFF, tree = 0, g = 0, shrub = 0, ground = 0;
  const rt = riverRow(x);
  if (y >= world.h + 3) {
    // far bank of the river
    t = y === world.h + 3 ? T.GRAVEL : T.PASTURE;
    if (y > world.h + 3 && r < 0.45) { tree = r2 < 0.6 ? world.catalog.plant.cottonwood.id : world.catalog.plant.alder.id; g = 0.8 + r2 * 0.2; }
    if (y > world.h + 3 && r > 0.6) shrub = world.catalog.plant.willow.id;
  } else if (y >= rt) {
    t = T.RIVER;
  } else if (x < 0) {
    if (x === -2) t = T.ROAD;
    else if (x === -1) { t = T.PASTURE; if (r < 0.3) shrub = world.catalog.plant.blackberry.id; }
    else if (y < 0) { t = T.DUFF; tree = world.catalog.plant.fir.id; g = 0.7 + r2 * 0.3; if (r < 0.2) tree = 0; }
    else { t = T.FIELD; if (x === -3 && r < 0.5) shrub = world.catalog.plant.blackberry.id; }
  } else if (y < 0 || x >= world.w) {
    t = T.DUFF;
    ({ tree, g, shrub, ground } = pnwOldForest(x, y, r, r2, world));
  }
  return { t, tree, g, shrub, ground };
}

// The old forest on the farm's north and east sides (drawn only: nothing in the simulation reads
// the border). Mature Douglas-fir, western hemlock and redcedar with a few bigleaf maples, a tree
// on nearly every tile; an uneven edge one to three tiles deep of shrubs, ferns and younger alder,
// maple and fir, as a forest meets a field; the odd treefall gap of vine maple and huckleberry;
// and where the creek comes out of it, a line of salmonberry with alder and redcedar either side.
const OPEN_ROWS = 7;
function pnwOldForest(x, y, r, r2, world) {
  const P = world.catalog.plant, east = y >= 0;
  const d = Math.max(-y, x - world.w + 1); // (tiles into the forest from the farm's edge)
  const edge = 1.2 + valueNoise((east ? y : x) + 300, east ? 7 : 3, 5, 61) * 2.6 + (hash2(x, y, 62) - 0.5) * 0.8;
  const pick = (u, mix) => { for (const [k, p] of mix) if ((u -= p) < 0) return P[k].id; return P[mix[mix.length - 1][0]].id; };
  const wet = cx => !east && world.inb(cx, 0) && [0, 1, 2].some(cy => world.terrain[world.idx(cx, cy)] === T.CREEK); // (its spring sits a row or two in)
  // (a creek running in, not a ditch dug along the fence: the border is rebuilt on load; the opening
  // only OPEN_ROWS deep, by the fence where the buck browses in the intro film: carried on in a
  // straight line it stood as a strip of bushes up the forest with no creek in it once the creek beyond
  // the fence turned west, outsideCreek, Cole 2026-11-23)
  const creekAt = cx => d <= OPEN_ROWS && wet(cx) && !(wet(cx - 1) && wet(cx + 1));
  let tree = 0, g = 0, shrub = 0, ground = P.swordfern.id;
  if (creekAt(x)) shrub = P.salmonberry.id;
  else if (creekAt(x - 1) || creekAt(x + 1)) {
    tree = r2 < 0.55 ? P.alder.id : P.cedar.id; g = 0.75 + hash2(x, y, 45) * 0.25;
    if (r < 0.6) shrub = P.salmonberry.id;
  } else if (d < edge) {
    // (mostly evergreen: a first visit opens in March, when alder, maple and most shrubs are bare)
    if (r < 0.3) { tree = pick(r2, [['fir', 0.4], ['hemlock', 0.25], ['cedar', 0.2], ['alder', 0.15]]); g = 0.45 + hash2(x, y, 45) * 0.3; }
    if (r > 0.15) shrub = pick(hash2(x, y, 63), [['salal', 0.3], ['oregongrape', 0.25], ['salmonberry', 0.2], ['vinemaple', 0.15], ['elderberry', 0.1]]);
    if (hash2(x, y, 64) < 0.15) ground = 0;
  } else if (valueNoise(x + 500, y + 500, 3, 65) > 0.86) {
    shrub = r2 < 0.5 ? P.vinemaple.id : r2 < 0.75 ? P.huckleberry.id : P.salal.id;
  } else if (r < 0.95) {
    tree = pick(r2, east ? [['fir', 0.5], ['hemlock', 0.24], ['cedar', 0.19], ['maple', 0.07]]
      : [['fir', 0.46], ['hemlock', 0.3], ['cedar', 0.19], ['maple', 0.05]]);
    g = 0.88 + hash2(x, y, 45) * 0.12;
    const u = hash2(x, y, 66);
    if (u < 0.1) shrub = pick(u / 0.1, [['salal', 0.4], ['huckleberry', 0.25], ['oregongrape', 0.2], ['vinemaple', 0.15]]);
  } else shrub = P.vinemaple.id;
  return { tree, g, shrub, ground };
}

// The land around the property: forest, neighbours' fields, the river and its far bank.
// Each map supplies cell(x, y, r, r2, world) describing one outside tile.
export class Border {
  constructor(world, cell = pnwBorderCell) {
    this.world = world;
    const B = BORDER, W = world.w + B * 2, Hh = world.h + B * 2;
    this.W = W; this.H = Hh;
    this.terrain = new Uint8Array(W * Hh);
    this.tree = new Uint8Array(W * Hh); this.treeG = new Float32Array(W * Hh);
    this.shrub = new Uint8Array(W * Hh); this.ground = new Uint8Array(W * Hh);
    for (let by = 0; by < Hh; by++) for (let bx = 0; bx < W; bx++) {
      const x = bx - B, y = by - B;
      if (world.inb(x, y)) continue;
      const i = by * W + bx;
      const c = cell(x, y, hash2(x, y, 41), hash2(x, y, 43), world);
      this.terrain[i] = c.t; this.tree[i] = c.tree || 0; this.treeG[i] = c.g || 0; this.shrub[i] = c.shrub || 0; this.ground[i] = c.ground || 0;
    }
    // the starting creek runs on beyond the north fence (drawing only: its bed is carved north of row 0)
    const course = world.catalog?.definition?.northCreek;
    if (course) outsideCreek(world, this, course, B, world.catalog.definition.northCreekKeep, world.catalog.definition.northCreekHalf);
  }
  bi(x, y) {
    const bx = x + BORDER, by = y + BORDER;
    if (bx < 0 || by < 0 || bx >= this.W || by >= this.H) return -1;
    return by * this.W + bx;
  }
}
