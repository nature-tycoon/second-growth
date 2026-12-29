// Instanced plants and small features, rebuilt from the world arrays as things grow.

import { isMeadow } from '../sim/beaver-ponds.js';
import { WALLOW_POOL } from '../sim/wallows.js';
import { T, F, LEVEL, BORDER, PLACED, STONES, isWater, clamp } from '../config.js';
import { plantPhase } from '../data/plants.js';
import { rottenLog, DECAY } from '../sim/plants.js';
import { hash2, valueNoise } from '../rng.js';
import * as G from './geometry.js';
import * as Botanical from './botanical.js';
import { flowerForm, fruitForm, grassForm, treeBlossomForm } from '../plant-patterns.js';
import { snowCrown } from './snow.js';
import { farHull, farTrunk, farFronds } from './far-models.js';
import { TreeImpostors } from './tree-impostors.js';
import { waterSurfaceY } from './terrain.js';
import { activeCatalog } from '../data/catalog.js';
import { meadowPatch, patchColor } from './patches.js';
import { BASE_PPU, perspectiveScale } from './actor-view.js';
import { FloraChanges, floraChunkKey, TRAIL_OPENING, CLOSED_CANOPY, phaseOn } from './flora-changes.js';
import { groveForm } from './groves.js';
import { statureShape, treeHeight } from './tree-stature.js';
import { underWater, visibleLevel } from '../sim/waterline.js';
import { paletteLeafColor } from './palettes.js';
import { CanopySite, canopyTile } from './canopy-support.js';
import { PlantView } from './plant-view.js';
import { GeometryIndex } from './geometry-index.js';
import { PlantShadows } from './plant-shadows.js';
import { PlantPool, ChunkedPlantPool, floraVersion } from './plant-pools.js';
import { trailMask } from '../sim/animal-trails.js';
import { GUARDED } from '../sim/tree-guard.js';
import { stubble } from '../sim/hay.js';
const STRAW = [0.82, 0.74, 0.48]; // (hay stubble, sim/hay.js)
import { leanPose, leanShift } from '../sim/tree-lean.js';
import { dryPoint, shrubSpot, SEA_SHAPES, trunkSpot, snagSpot, snagPose, logSpot } from '../sim/ground-obstacles.js';
import { createPlantMaterials } from './plant-materials.js';
const SPROUT_G = 0.3; // the smallest a groundcover seedling is drawn (see the groundcover tufts)

// Preserve public imports used by existing rendering tools.
export { floraVersion } from './plant-pools.js';
export { windGust } from './plant-materials.js';

// How big a tree's blossom heads are drawn: a puff or panicle is many tiny flowers, so it is drawn
// as big as the whole cluster, or a tree in full bloom reads as bare from the play camera.
const BLOSSOM_SIZE = { waterlily: 1.3, puff: 2, plume: 2, trumpet: 1.4, pendant: 1.2 };
// How far a crown reaches out from its trunk, by direction and height (in the shape's own units),
// measured once per shape from its leaves, so flowers and fruit sit on its real, lumpy surface
// rather than float off an idealised oval. reach(a, y) is the farthest leaf in that slice, reach.top the highest.
const REACH_A = 16, REACH_Y = 8;
function crownReach(geo) {
  const p = geo.attributes.position, bins = new Float32Array(REACH_A * REACH_Y);
  let y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const span = Math.max(y1 - y0, 1e-6);
  const bin = (a, y) => {
    const ai = ((Math.floor((a / (Math.PI * 2) + 1) * REACH_A) % REACH_A) + REACH_A) % REACH_A;
    return Math.min(REACH_Y - 1, Math.max(0, Math.floor((y - y0) / span * REACH_Y))) * REACH_A + ai;
  };
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), k = bin(Math.atan2(z, x), p.getY(i));
    bins[k] = Math.max(bins[k], Math.hypot(x, z));
  }
  const reach = (a, y) => bins[bin(a, y)];
  reach.top = y1; // (the crown's highest leaf)
  // Points on the crown's outside for blossoms: on its upper half, facing up or out (reach.up), and
  // round its lower edge, facing down, for flowers that hang (reach.down). On a real leaf, so a
  // head never hovers over a dip between two lumps.
  const n = geo.attributes.normal, up = [], down = [], seen = new Set();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z), out = r > 1e-6 ? (n.getX(i) * x + n.getZ(i) * z) / r : 0;
    const key = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`; if (seen.has(key)) continue; seen.add(key);
    const t = (y - y0) / span, rim = r >= reach(Math.atan2(z, x), y) * 0.8;
    if (t > 0.45 && n.getY(i) + out * 0.6 > 0.45 && (rim || t > 0.8)) up.push(x, y, z);
    else if (t < 0.45 && t > 0.1 && rim && n.getY(i) < 0.1) down.push(x, y, z);
  }
  reach.up = up; reach.down = down;
  return reach;
}
const rgb = h => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
// A colony's colour morph (look.morphs, the reef's corals and sponges), the same colony keeping
// its colour from one redraw to the next; any other plant keeps its own leaf colour.
const MORPHS = new Map();
const morph = (p, x, y, col) => {
  const m = p.look.morphs; if (!m) return col;
  let c = MORPHS.get(m); if (!c) MORPHS.set(m, c = m.map(rgb));
  const k = c[(hash2(x, y, 23) * m.length) | 0], b = c[0]; // (morphs[0] is the species' own leaf colour)
  return [k[0] * col[0] / (b[0] || 1), k[1] * col[1] / (b[1] || 1), k[2] * col[2] / (b[2] || 1)];
};
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const FLOOR_FERN = [0.32, 0.46, 0.22]; // (forest-floor ferns: see the floor in rebuild)
const floorFernModel = catalog => catalog.plants.find(p => p?.look?.type === 'fern' && p.look.model)?.look.model;
const vary = (c, x, y, salt, amt = 0.08) => { const f = 1 + (hash2(x, y, salt) - 0.5) * amt * 2; return [c[0] * f, c[1] * f, c[2] * f]; };
// Each tree crown its own shade of its species' green, so a mixed forest doesn't read as a
// plantation: lighter or darker by up to `value`, and a few degrees warmer (yellower) or cooler
// (bluer) by up to `hue`. The map's look sets how much (look.crownVary: rainforests most); conifers
// vary less. An instance colour, so it reaches the far cards too (0042) at no cost per frame.
// `sat` lifts the colour of what lives in the water (the reef's corals and sponges, which the sea's
// blue-green otherwise greys out).
const CROWN_VARY = { value: 0.085, hue: 0.03 };
const saturate = (c, s) => { const l = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11; return [l + (c[0] - l) * s, l + (c[1] - l) * s, l + (c[2] - l) * s].map(v => Math.max(0, v)); };
const crownVary = (c, x, y, cv, conifer, aquatic) => {
  const k = conifer ? 0.6 : 1;
  const f = 1 + (hash2(x, y, 12) - 0.5) * cv.value * 2 * k, h = (hash2(x, y, 31) - 0.5) * cv.hue * 2 * k;
  const v = [c[0] * f * (1 + h), c[1] * f, c[2] * f * (1 - h * 1.5)];
  return aquatic && cv.sat ? saturate(v, cv.sat) : v;
};

export function leafColor(p, phase) {
  return paletteLeafColor(p, phase, p.mapId || 'pnw');
}

const STEM = { dogwood: '#b0302a', willow: '#c8923a', vinemaple: '#8f8a4c', salmonberry: '#b8935a', huckleberry: '#86ad4a', redelder: '#97897a', oceanspray: '#8b7c69', snowberry: '#8f7f6d', nootkarose: '#8b5847' };
const BLOOMS_KEPT = 6;
const SPADIX = '#e4d48c'; // (a corpse flower's spadix, unless its look gives a head colour)
const FROND_CROWNS = new Set(['palm', 'oilpalm', 'fanpalm', 'banana', 'cecropia']); // (tree shapes whose far crown is a star of leaves: far-models.js farFronds)
const FAR_BUILT = new Set(['brain', 'tablecoral']); // (tree shapes whose builder makes its own far crown, lod 3: geometry/corals.js)
const BLEACHED = [0.95, 0.94, 0.9]; // coral that has lost its algae: the white skeleton shows through
// shrub looks with a geometry of their own; everything else is a generic leafy mound
// Broadleaf shrubs drawn by growth habit rather than one shared mound (see G.shrub).
const SHRUB_HABIT = {
  salmonberry: 'arching', rose: 'arching', oceanspray: 'arching', beautyberry: 'arching', sweetspire: 'arching',
  elderberry: 'vase', dogwood: 'vase', spicebush: 'vase', azalea: 'vase', hamelia: 'vase', piper: 'vase', vismia: 'vase', croton: 'vase',
  huckleberry: 'airy', snowberry: 'airy', grewia: 'airy', cornizuelo: 'airy',
  lantana: 'sprawl',
  hydrangea: 'bigleaf', castor: 'bigleaf', seagrape: 'bigleaf', cacao: 'bigleaf',
};
// Where a crown-of-thorns starfish sits up on top of the coral it's eating (or, with no coral
// under it, on the seabed): [x, y, z] in scene units. A humphead wrasse eating it puts its mouth here.
export function climberSpot(w, catalog, i, hAt, tg = w.treeG[i]) {
  const x = i % w.w, y = (i / w.w) | 0, tp = catalog.plants[w.tree[i]];
  if (!tp) { const sx = x + 0.5 + (hash2(x, y, 3) - 0.5) * 0.4, sz = y + 0.5 + (hash2(x, y, 4) - 0.5) * 0.4; return [sx, hAt(sx, sz), sz]; }
  const tsc = (0.2 + 0.8 * tg) * (0.78 + hash2(x, y, 9) * 0.42) * (tp.look.scale ?? 1);
  const sx = x + 0.5 + (hash2(x, y, 3) - 0.5) * 0.45, sz = y + 0.5 + (hash2(x, y, 4) - 0.5) * 0.45, h = treeHeight(tp, 0.4) * tsc * 0.85;
  const [lx, lz] = leanShift(w, i, h); // (up in a leaning tree, it leans with it: sim/tree-lean.js)
  return [sx + lx, hAt(sx, sz) + h, sz + lz];
}
// (look.habit on a bush: one of the habits above, so a species elsewhere borrows a habit the map already draws)
const BUSH_HABITS = new Set(Object.values(SHRUB_HABIT));
export const shrubShape = p => p.look.model || SHRUB_HABIT[p.key] || (BUSH_HABITS.has(p.look.habit) ? p.look.habit : SHRUB_SHAPES.includes(p.look.type) ? p.look.type : 'shrub');
// Where a wallow's dish lies in its tile, and how big it is (sim/wallows.js): [x, z, scale].
const wallowSpot = (w, x, y, i) => [x + 0.3 + hash2(x, y, 211) * 0.4, y + 0.3 + hash2(x, y, 212) * 0.4, 0.7 + Math.min(1, w.wallow[i] / 140) * 0.6];
const STAR_LEAVES = new Set(['star', 'daisy', 'darkdaisy', 'aster', 'cone', 'crown', 'trumpet', 'puff', 'claw']); // (two stems, plain leaves: wildflowerParts)
const grassyWet = type => type === 'sedge' || type === 'cattail' || type === 'tule' || type === 'lily' || type === 'papyrus';
export const SHRUB_SHAPES = ['bramble', 'willow', 'broom', 'salal', 'holly', 'vinemaple', 'heliconia', 'bamboo', 'aloe', 'cactus',
  'rattan', 'pandan', 'ginger', // (Sumatra)
  'softcoral', 'seafan', 'anemone', 'clam', 'starfish', 'sponge', 'mushroom', 'seastar']; // (the last row: the reef)

// Groundcover clumps (drawing only): how thick a tile's sward is drawn, 0.3 (a thin gap between
// clumps) .. 1.9 (a clump's heart), about 1 on average, from noise a couple of tiles across.
export function clumpMask(x, y) {
  const m = valueNoise(x + 401, y + 257, 2.2, 97) * 0.75 + hash2(x, y, 98) * 0.25;
  return 0.3 + 1.6 * Math.pow(m, 1.5) * 1.15;
}
// The point a 2-tile cell's grass gathers round, clamped into tile (x, y)
function sharedClump(x, y) {
  const cx = Math.floor(x / 2), cz = Math.floor(y / 2);
  const px = cx * 2 + 0.3 + hash2(cx, cz, 901) * 1.4, pz = cz * 2 + 0.3 + hash2(cx, cz, 902) * 1.4;
  return [clamp(px, x + 0.2, x + 0.8), clamp(pz, y + 0.2, y + 0.8)];
}
// A bush's size beyond its growth: patches of larger and smaller bushes a few tiles across, and a
// bush with bushes on all four sides drawn larger so a thicket's heart closes into one mass.
function bushStature(w, x, y, i, inside, sid) {
  let k = 0.72 + valueNoise(x + 77, y + 191, 4.5, 99) * 0.56;
  if (inside && x > 0 && y > 0 && x < w.w - 1 && y < w.h - 1 && w.shrub[i - 1] && w.shrub[i + 1] && w.shrub[i - w.w] && w.shrub[i + w.w]) k *= 1.22;
  return k;
}

export class Flora {
  // impostors: options for far crowns drawn as baked cards (tree-impostors.js; needs a renderer
  // to bake them, Renderer.draw), or null for none (headless checks)
  constructor(scene, { chunkSize = 24, incremental = true, cullInstances = true, indexedGeometry = true, cullShadows = true, catalog = activeCatalog, impostors = null } = {}) {
    this.catalog = catalog;
    this.scene = scene;
    this.cullInstances = cullInstances; this.plantView = new PlantView(scene);
    this.geometryIndex = new GeometryIndex(indexedGeometry); this.plantShadows = new PlantShadows(scene, cullShadows);
    this.chunkSize = chunkSize; this.incremental = incremental;
    this.changes = new FloraChanges(chunkSize);
    this.editRegions = new Set();
    this.wetTufts = new Map();
    this.wind = { value: 0 };
    Object.assign(this, createPlantMaterials(this.wind));
    this.impostors = impostors ? new TreeImpostors(this.wind, impostors) : null;
    this.treeSites = new Map(); this.canopyPools = new Map(); this.canopyVisible = new Set();
    this.pools = new Map();
    this.geos = new Map(); this.blooms = new Map(); // (blooms: keepBloom)
    this.view = [0, true, true, 0];
    this.far = true; // (far models with the valley in view, see setZoom; false reverts to the distant ones, for comparing)
    this.grassBelow = 0.5; // hide individual blades below this zoom, keeping the coloured ground
    this.farBelow = 0.5; // (on Fast, the zoom under which the far models show: see setFarBelow)
  }

  geo(key, build) {
    let g = this.geos.get(key);
    if (!g) {
      g = build();
      // baked shading (see geometry.js): leafy masses darker inside, grass at its foot, the rest where it meets the ground
      if (g?.isBufferGeometry) G.bakeAO(g, key.startsWith('tuft') ? 'blade' : key.startsWith('shrub') ? 'crown' : 'base');
      this.geos.set(key, g);
    }
    return g;
  }
  // buildMid: the in-between model, or 'lo' to show the distant one at play zoom too;
  // opts.far: a far model, made from the distant one (true: see far-models.js) or by its own builder
  pool(key, build, mat, { far = false, ...opts } = {}, buildLo = null, buildMid = null) {
    let p = this.pools.get(key);
    if (!p) {
      const geo = this.geo(key, build);
      const geoLo = buildLo ? this.geo(key + ':lo', buildLo) : geo;
      let geoFar = null;
      if (typeof far === 'function') geoFar = this.geo(key + ':far', far);
      else if (far) { // (made from the distant model, its colours already shaded)
        if (!this.geos.has(key + ':far')) this.geos.set(key + ':far', farHull(geoLo) || false); // (false: none)
        geoFar = this.geos.get(key + ':far') || null;
      }
      let geoMid = buildMid === 'lo' ? geoLo : buildMid ? this.geo(key + ':mid', buildMid) : geo;
      if (typeof buildMid === 'function' && geoMid !== geo && geoMid.attributes.position.count === geo.attributes.position.count) { this.geos.delete(key + ':mid'); geoMid.dispose(); geoMid = geo; } // (no lighter after all)
      p = new ChunkedPlantPool(() => new PlantPool(this.scene, geo, mat, { ...opts, geoLo, geoMid, geoFar, geometryIndex: this.geometryIndex }), this);
      p.setView(...this.view);
      this.pools.set(key, p);
    }
    return p;
  }

  // A spot on tile (x, y) clear of the drawn water: the given one if it stands well above the
  // waterline, otherwise the nearest point of a small grid that does, or failing that the
  // tile's highest point. (Well above: a trunk right at the water's edge still reads as wading.)
  dryPoint(w, x, y, px, pz) { return dryPoint(w, x, y, px, pz); }

  // A soft shadow disc of radius r at (x, z), tilted to lie on the slope.
  contactShadow(hAt, x, z, r) {
    const e = 0.3, sx = (hAt(x + e, z) - hAt(x - e, z)) / (2 * e), sz = (hAt(x, z + e) - hAt(x, z - e)) / (2 * e);
    this.pool('contact', () => G.contactShadow(), this.contact, { shadow: false, kind: 'contact', far: () => G.contactShadow(5) }, () => G.contactShadow(8), 'lo')
      .add(x, hAt(x, z) + 0.02, z, r, 1, r, 0, [1, 1, 1], -Math.atan(sz), Math.atan(sx));
  }

  // How much a treeless tile sits on a wood's edge: nearby mature trees (within two tiles) on open,
  // unbuilt land, with a patchy noise so the fringe is ragged. Returns the strength and a nearby
  // tree and shrub species to echo, or null.
  forestEdge(w, x, y, i) {
    const t = w.terrain[i];
    if (isWater(t) || t === T.ROAD || t === T.TRAIL || t === T.FIELD || w.struct[i] >= 0 || w.feature[i]) return null;
    let n = 0, tree = 0, shrub = 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      if (!dx && !dy || !w.inb(x + dx, y + dy)) continue;
      const j = w.idx(x + dx, y + dy), near = Math.max(Math.abs(dx), Math.abs(dy)) === 1 ? 1 : 0.45;
      if (w.tree[j] && w.treeG[j] > 0.45 && w.catalog.plants[w.tree[j]]?.layer === 2 && !w.catalog.plants[w.tree[j]].aquatic) {
        n += near; if (!tree || hash2(x + dx, y + dy, 615) < 0.4) tree = w.tree[j];
      }
      if (w.shrub[j] && w.shrubG[j] > 0.3 && (!shrub || hash2(x + dx, y + dy, 616) < 0.4)) shrub = w.shrub[j];
    }
    if (n < 1) return null;
    const e = Math.min(1, n / 4) * (0.45 + 0.9 * valueNoise(x, y, 3.5, 617));
    return e > 0.15 ? { e: Math.min(1, e), tree, shrub } : null;
  }

  // Where the flowers on each tile were drawn, up to BLOOMS_KEPT a tile, for a hummingbird to hang at (actors-hover.js):
  // [x, y, z, out x, out z], the last two the way a bush's flower faces, 0 for one in the grass.
  keepBloom(i, x, y, z, ox = 0, oz = 0) {
    const list = this.blooms.get(i);
    if (!list) this.blooms.set(i, [[x, y, z, ox, oz]]); else if (list.length < BLOOMS_KEPT) list.push([x, y, z, ox, oz]);
  }

  // How high a Blender-built plant's own flowers stand, for keepBloom.
  bloomTop(model) {
    const key = `bloomtop:${model}`;
    if (!this.geos.has(key)) { const g = G.sculptedBloom(model); g.computeBoundingBox(); this.geos.set(key, g.boundingBox.max.y * 0.92); g.dispose(); }
    return this.geos.get(key);
  }

  // Points on a shrub's outer, upper surface, lifted clear of the leaves so heads sit on them rather
  // than in them. A shrub is several lumpy masses: only the points on the outermost shell count,
  // the farthest from the centre in their own direction, not those tucked between two masses.
  shrubSpots(key) {
    let spots = this.geos.get(key + ':spots');
    if (!spots) {
      const g = this.geos.get(key), p = g.attributes.position, nor = g.attributes.normal;
      if (g.userData.spots) { this.geos.set(key + ':spots', g.userData.spots); return g.userData.spots; } // (a Blender-built bush brings its own)
      let top = 0;
      for (let i = 0; i < p.count; i++) top = Math.max(top, p.getY(i));
      const cy = top * 0.35, bin = (x, y, z) => Math.floor((Math.atan2(z, x) / Math.PI + 1) * 6) % 12 * 4 + Math.min(3, Math.max(0, Math.floor(Math.atan2(y - cy, Math.hypot(x, z)) / (Math.PI / 2) * 4)));
      const far = new Float32Array(48), cand = [];
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        if (y < top * 0.4 || nor.getY(i) < -0.1) continue;
        const d = Math.hypot(x, y - cy, z), b = bin(x, y, z);
        far[b] = Math.max(far[b], d); cand.push([x, y, z, d, b, i]);
      }
      spots = [];
      for (const [x, y, z, d, b, i] of cand) if (d > far[b] * 0.93) {
        const lift = 0.035;
        spots.push([x + nor.getX(i) * lift, y + Math.max(0.3, nor.getY(i)) * lift, z + nor.getZ(i) * lift]);
      }
      if (!spots.length) spots.push([0, top, 0]);
      this.geos.set(key + ':spots', spots);
    }
    return spots;
  }

  // Berries that stay on as the leaves turn and fall (look.winterBerries: the snowberry): a cluster to a twig end, never two,
  // at the same ends in leaf and bare. (key: the bush's pool, for its spots)
  twigBerries(p, key, x, y, g, sx, sy, sz, sc, rot, dim) {
    const form = fruitForm(p), col = p.look.berry, spots = this.shrubSpots(key), cr = Math.cos(rot), sr = Math.sin(rot);
    const heads = this.pool(`shrubfruit:${form}:${col}`, () => Botanical.fruitHead(form, col), this.grass, { shadow: false, kind: 'shrub', far: () => Botanical.marbleDot(col, true) }, () => Botanical.marbleDot(col), 'lo');
    for (let k = 0, n = 4 + Math.round(g * 5), first = Math.floor(hash2(x, y, 110) * spots.length); k < n; k++) {
      const [ox, oy, oz] = spots[(first + k * 7) % spots.length];
      heads.add(sx + (ox * cr + oz * sr) * sc, sy + oy * sc, sz + (-ox * sr + oz * cr) * sc, sc, sc, sc, hash2(x, y, 130 + k) * 6.28, [dim, dim, dim]);
    }
  }

  // Simpler models when zoomed out; grass blades vanish once they'd be too small to see.
  // [lod for trees and shrubs, grass visible, shrub shadows, lod for grass]
  // Grass is by far the most instances, so it switches to its light version well before close-up.
  // The Fast graphics setting (the default on phones) keeps the simple models until you're
  // zoomed right in, hides grass blades sooner, drops shrub shadows, and draws half the tufts.
  setZoom(zoom, force = false) {
    this.zoom = zoom;
    // (trees: the close model only once zoomed right in, the in-between one at play zoom, and the
    // far models once a tile is under about 16 pixels across, or 23 on Fast (farBelow: sooner on a
    // phone, which draws one pixel a point). The camera has no
    // perspective, so every plant on screen is drawn at the same scale and the zoom alone says
    // how small they are. Eye level has perspective: there each plant's own distance says, eyeCuts.)
    const far = this.far;
    const v = this.light
      ? [far && zoom < this.farBelow ? 3 : zoom < 1.4 ? 1 : zoom < 2.2 ? 2 : 0, zoom > this.grassBelow, false, zoom < 1.8 ? 1 : 0]
      : [far && zoom < 0.36 ? 3 : zoom < 0.5 ? 1 : zoom < 1.35 ? 2 : 0, zoom > 0.34, zoom > 0.7, zoom < 1.1 ? 1 : 0];
    if (!force && this.view && v.every((x, k) => x === this.view[k])) return;
    this.view = v;
    for (const p of this.pools.values()) p.setView(...v);
  }

  // The zoom under which Fast shows the far models: a phone draws one pixel a point, so its crowns
  // are as few pixels across at its opening zoom as a 1.5x laptop's are at 0.5.
  setFarBelow(zoom, grassBelow = 0.5) {
    if (zoom === this.farBelow && grassBelow === this.grassBelow) return;
    this.grassBelow = grassBelow;
    this.farBelow = zoom;
    this.setZoom(this.zoom ?? 1, true);
  }

  // Far models (see far-models.js) on or off; off keeps the distant models at every zoom, for
  // comparing the two.
  setFar(on) {
    on = !!on;
    if (on === this.far) return;
    this.far = on;
    this.setZoom(this.zoom ?? 1, true);
  }

  // Far crowns as baked cards (tree-impostors.js) on or off; off keeps the far models, for comparing.
  setImpostors(on) {
    if (!this.impostors || this.impostors.enabled === !!on) return;
    this.impostors.enabled = !!on;
    this.setZoom(this.zoom ?? 1, true);
  }
  // Bakes any new crowns' pictures, then shows their cards (a renderer's job: see Renderer.draw).
  bakeImpostors(gl) {
    if (this.impostors?.bake(gl)) this.setZoom(this.zoom ?? 1, true);
  }

  // a tree climbers can use, remembered with the tile's plants
  site(i, s) { this.treeSites.set(i, s); if (this.rec) this.rec.site = s; }

  // Reuse the existing region queue on a detail switch. Replaying one of
  // these tiles unchanged would bring back its separate flower dots.
  setWetStems(on) {
    if (!!this.wetStems === on) return false;
    this.wetStems = on;
    for (const [tile, region] of this.wetTufts) {
      this.stale[tile] = 1;
      (this.waitingRegions ||= new Set()).add(region);
    }
    return this.wetTufts.size > 0;
  }

  // returns true when the plants need rebuilding to match
  setLight(on) {
    on = !!on;
    if (on === !!this.light) return false;
    this.light = on;
    this.setZoom(this.zoom ?? 1, true);
    this.setLightingDepth(this.lightingDepth !== false);
    return true;
  }

  // Crowns and trunks catch neighbouring branch shadows in the full landscape lighting.
  setLightingDepth(on) {
    floraVersion.n++;
    this.lightingDepth = on;
    const receive = on && !this.light && !this.catalog.definition.look.underwater;
    for (const [key, pool] of this.pools) if (key.startsWith('crown:') || key.startsWith('trunk:')) {
      for (const p of pool.subs.values()) {
        p.receive = receive;
        if (p.mesh) p.mesh.receiveShadow = receive;
      }
    }
  }

  setFade(on) {
    floraVersion.n++;
    for (const m of [this.foliage, this.shrubs, this.bark]) { m.transparent = on; m.opacity = on ? (m === this.bark ? .55 : .28) : 1; m.depthWrite = !on; m.needsUpdate = true; }
  }

  updateView(camera, viewportHeight = 0) { return this.plantView.update(this, camera, floraVersion.n, this.cullInstances, this.eyeCuts(perspectiveScale(camera, viewportHeight))); }
  // Eye level has perspective, so a plant's size on screen falls off with its distance. Each is drawn
  // with the model the usual view would use for a plant that size (setZoom's own zooms, at BASE_PPU
  // pixels a tile): its close model near by, the in-between one farther off, then the distant one.
  // (Drawn with the close model out to the haze, plants were three quarters of an eye-level frame: 0081.)
  eyeCuts(scale) {
    if (!scale) return null;
    const at = zoom => scale / (BASE_PPU * zoom), far = Infinity;
    // (on Fast, eyeDetail already shows the in-between trees and the light grass)
    const plants = this.light ? [far, at(1.4)] : [at(1.35), at(0.5)], grass = this.light ? null : [far, at(1.1)];
    const top = this.view?.[0] ?? 0;
    return source => {
      if (source.kind === 'grass') return source.geoLo === source.geo || source.bloom ? null : grass;
      // (a plant without a model of its own at a level goes on as it is, in the same batch)
      const [mid, low] = plants, near = source.geoFor(top), between = source.geoFor(2), distant = source.geoFor(1);
      // (blossom and fruit have only dots for both, made for the view from above: blobs from the side, so they wait)
      const a = between === near || between === distant ? far : mid, b = distant === (a < far ? between : near) ? far : low;
      return a < far || b < far ? [Math.min(a, b), b] : null;
    };
  }
  syncShadows() { this.plantShadows.sync(this, floraVersion.n); }
  updateShadows(light, camera) { this.plantShadows.update(this, light, camera, floraVersion.n); }
  setOptimizations({ indexedGeometry = this.geometryIndex.enabled, cullShadows = this.plantShadows.enabled,
    panMargin = this.plantView.panMargin, incrementalView = this.plantView.incremental } = {}) {
    this.plantView.configure({ panMargin, incremental: incrementalView });
    if (indexedGeometry === this.geometryIndex.enabled && cullShadows === this.plantShadows.enabled) return;
    this.geometryIndex.enabled = indexedGeometry; this.plantShadows.setEnabled(cullShadows, this);
    for (const pool of this.pools.values()) pool.setView(...pool.view);
    for (const pool of this.canopyPools.values()) pool.setView(pool.lod, true, true);
    floraVersion.n++; this.plantShadows.floraVersion = -1; this.plantShadows.version++;
  }

  // The occupied branches in view, drawn with a tracked animal through the leaves round it
  // (look-through.js), so a climber is seen on its branch.
  lookNear() { const out = []; for (const p of this.canopyPools.values()) if (p.mat === this.canopyBark && p.mesh?.visible && p.mesh.count) out.push(p.mesh); return out; }

  showCanopySites(sites) {
    if (sites.size === this.canopyVisible.size && [...sites].every(s => this.canopyVisible.has(s))) return;
    this.canopyVisible = sites;
    for (const p of this.canopyPools.values()) p.begin();
    for (const site of sites) {
      let p = this.canopyPools.get(site.geo);
      if (!p) { p = new PlantPool(this.scene, site.geo, this.canopyBark, { shadow: false, receive: true, geometryIndex: this.geometryIndex }); this.canopyPools.set(site.geo, p); }
      p.add(...site.transform, site.color);
      if (site.crown) {
        const { geo, color } = site.crown;
        let crown = this.canopyPools.get(geo);
        if (!crown) { crown = new PlantPool(this.scene, geo, this.canopyCrown, { shadow: false, receive: true, geometryIndex: this.geometryIndex }); this.canopyPools.set(geo, crown); }
        crown.add(...site.transform, color);
      }
    }
    for (const p of this.canopyPools.values()) p.end();
  }

  // The most recent brush position goes first, followed by its edited neighbours. A day's
  // growth or a season change may already have queued regions on the other side of the map.
  prioritize(x, y) {
    this.editFocus = floraChunkKey(x, y, this.chunkSize);
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      this.editRegions.add(floraChunkKey(x + dx, y + dy, this.chunkSize));
    }
  }

  // Rebuild changed source regions. World and graphics changes rebuild fully. Heights
  // invalidate every tile too, but a budgeted terrain brush spreads them across regions.
  // maxRegions: rebuild at most this many changed regions now and leave the rest for the next
  // call (a day's growth or a new season changes nearly every region, and doing them all in one
  // frame is a visible hitch). Returns true while regions are still waiting.
  // A changed region is drawn again, but only its tiles near a change are worked out afresh (a
  // brush stroke touches a few tiles of a 24-tile region): every other tile repeats the plants
  // it drew last time, exactly, from this.tileCache. A tile stays marked stale (this.stale) from
  // the change until it is worked out again, even if its region waits for a later call.
  rebuild(game, force = false, maxRegions = Infinity) {
    this.catalog = game.catalog;
    const w = game.world, B = game.border, month = game.month, phaseAt = phaseOn(game); // (leaf-out by the day: plantPhaseOn)
    const saved = this.changes.saved, GW = w.w + BORDER * 2, N = GW * (w.h + BORDER * 2);
    // While a day's regions are still waiting, work through them without comparing the whole map
    // again: the snapshot isn't refreshed either (see remember below), so the next comparison
    // still sees every change since. A brush edit always compares at once.
    const queued = this.incremental && !force && maxRegions < Infinity && this.waitingRegions?.size > 0 && !this.editRegions.size
      && saved?.world === w && saved.border === B && saved.light === !!this.light && saved.month === month;
    let dirty = queued ? this.waitingRegions
      : this.incremental && !force ? this.changes.find(game, this.light) : null;
    if (!dirty && this.incremental && !force && maxRegions < Infinity && saved?.world === w && saved.border === B && saved.light === !!this.light) {
      // A height edit on the same farm: keep the conservative invalidation, without turning
      // every sample of a digging/reshaping stroke into one complete forest rebuild.
      dirty = new Set();
      for (let y = -BORDER; y < w.h + BORDER; y += this.chunkSize) for (let x = -BORDER; x < w.w + BORDER; x += this.chunkSize) {
        dirty.add(floraChunkKey(x, y, this.chunkSize));
      }
    }
    // When a new month dirties the whole map mid-pass, serve the oldest
    // regions first. Restarting in the north every time can leave winter trees
    // at the south edge for an entire spring. Brush focus still goes first below.
    if (dirty && !queued && this.waitingRegions?.size)
      dirty = Object.assign(new Set([...this.waitingRegions, ...dirty]), { tiles: dirty.tiles });
    this.waitingRegions = null;
    if (this.tileCache?.length !== N) { this.tileCache = new Array(N); this.stale = new Uint8Array(N); }
    const cache = this.tileCache, stale = this.stale;
    // (without the changed tiles, a new season or a different world: every tile afresh)
    // The first region already marked every stale tile for the pass.
    if (!queued) {
      if (!dirty?.tiles) stale.fill(1);
      else for (let k = 0; k < N; k++) stale[k] |= dirty.tiles[k];
    }
    if (dirty && this.editRegions.size) {
      const ordered = new Set();
      if (this.editRegions.has(this.editFocus) && dirty.has(this.editFocus)) ordered.add(this.editFocus);
      for (const k of this.editRegions) if (dirty.has(k)) ordered.add(k);
      for (const k of dirty) ordered.add(k);
      dirty = ordered;
    }
    if (dirty && dirty.size > maxRegions) {
      const all = [...dirty];
      dirty = new Set(all.slice(0, maxRegions)); this.waitingRegions = new Set(all.slice(maxRegions));
    }
    for (const k of this.editRegions) if (!this.waitingRegions?.has(k)) this.editRegions.delete(k);
    this.lastRebuild = { full: !dirty, tiles: 0, worked: 0, regions: dirty?.size ?? null };
    if (dirty && !dirty.size) return false;
    if (!dirty) { this.treeSites.clear(); this.wetTufts.clear(); }
    for (const p of this.pools.values()) p.begin(dirty);
    const dots = this.pool('dot', () => G.blob(0xffffff), this.small, { shadow: false });
    const x0 = -BORDER, y0 = -BORDER, x1 = w.w + BORDER, y1 = w.h + BORDER;
    const hAt = (x, y) => w.heightAt(x, y) * LEVEL;
    const seaY = game.catalog.definition.look.underwater ? game.catalog.definition.look.underwater.level * LEVEL : null;
    const crownLook = game.catalog.definition.look.crownVary ?? CROWN_VARY; // (how much crowns vary: crownVary)

    // (only the changed regions' tiles, in the same order as a pass over the whole map)
    const size = this.chunkSize, all = [[x0, x1]], rows = dirty ? new Map() : null;
    if (rows) for (const k of dirty) { const cy = k % 65536, cx = (k - cy) / 65536; (rows.get(cy) || rows.set(cy, []).get(cy)).push(cx); }
    if (rows) for (const [cy, xs] of rows) rows.set(cy, xs.sort((a, b) => a - b).map(cx => [Math.max(x0, cx * size - BORDER), Math.min(x1, (cx + 1) * size - BORDER)]));
    const floorFern = floorFernModel(game.catalog); // (the map's own Blender-built fern, where it has one)
    for (let y = y0; y < y1; y++) for (const [xa, xb] of rows ? rows.get(Math.floor((y + BORDER) / size)) || [] : all) for (let x = xa; x < xb; x++) {
      this.activeChunk = floraChunkKey(x, y, this.chunkSize);
      if (dirty && !dirty.has(this.activeChunk)) continue;
      this.lastRebuild.tiles++;
      const inside = w.inb(x, y);
      const i = inside ? w.idx(x, y) : -1;
      this.blooms.delete(i);
      const bi = inside ? -1 : B.bi(x, y);
      if (!inside && bi < 0) continue;
      const canopyKey = canopyTile(w, B, x, y);
      this.treeSites.delete(canopyKey);
      const tk = (y + BORDER) * GW + x + BORDER, kept = this.incremental && !stale[tk] ? cache[tk] : null;
      // (a dam's height follows the water behind it, so it is always worked out afresh)
      if (kept && !(inside && w.feature[i] === F.DAM)) {
        for (let n = 0; n < kept.n; n++) kept.pools[n].replay(kept.vals, n * 19);
        // (a new site each rebuild, as when worked out afresh: climbers expect one)
        if (kept.site) { const k = kept.site; this.treeSites.set(canopyKey, new CanopySite(k.geo, k.transform, k.color, k.tile, k.plant, k.cell, k.crown)); }
        continue;
      }
      this.lastRebuild.worked++; stale[tk] = 0;
      const rec = this.rec = this.incremental ? (cache[tk] ||= { n: 0, pools: [], vals: [], site: null }) : null;
      if (rec) {
        rec.n = 0; rec.site = null;
        if (rec.wet) { this.wetTufts.delete(tk); rec.wet = false; }
      }
      const v = (inside ? w.variant[i] : (x * 7 + y * 13)) & 1;
      let tid = inside ? w.tree[i] : B.tree[bi];
      let sid = inside ? w.shrub[i] : B.shrub[bi];
      const gid = inside ? w.ground[i] : B.ground[bi];
      const dim = inside ? 1 : 0.82;
      const aquaticTile = game.catalog.definition.look.underwater || isWater(inside ? w.terrain[i] : B.terrain[bi]);
      // a land tile beside water: a carved channel's water reaches part-way up it, so plants here
      // keep to the dry side of the drawn waterline (see waterline.js)
      const bankTile = inside && !aquaticTile && w.distWater[i] <= 2 && visibleLevel(w, x, y) != null;
      // where the property's own woods meet open ground, a soft fringe: saplings, edge shrubs and
      // taller grass, so a stand thins into meadow instead of stopping at a line (drawn only)
      const edge = inside && !tid ? this.forestEdge(w, x, y, i) : null;
      let fringeG = 0, fringeS = 0;
      if (edge) {
        if (hash2(x, y, 611) < edge.e * 0.32) { tid = edge.tree; fringeG = 0.14 + hash2(x, y, 612) * 0.2; }
        else if (!sid && edge.shrub && hash2(x, y, 613) < edge.e * 0.4) { sid = edge.shrub; fringeS = 0.45 + hash2(x, y, 614) * 0.3; }
      }

      // ---- groundcover tufts
      // (a fresh sowing, g 0.1, is drawn as a scatter of seedlings as large as at SPROUT_G, so a
      // first stroke shows from the default zoom; growth itself is unchanged)
      if (gid) {
        const p = game.catalog.plants[gid];
        const g = inside ? w.groundG[i] : 1;
        const type = p.look.type;
        const form = flowerForm(p), drawType = grassForm(p);
        const tall = ['savannagrass', 'dropseed', 'papyrus'].includes(drawType);
        const grassy = type === 'grass' || type === 'tallgrass' || type === 'sedge';
        // (lush: on maps whose wildflower gardens are the payoff, a mature bed is drawn thick and full)
        const lush = game.catalog.definition.look.lush && (type === 'forb' || type === 'tallforb') && g >= 0.3;
        const titan = type === 'titan'; // (one to a tile, a little tree of a leaf, so drawn with the shrubs)
        const bunch = !!p.look.bunch; // (a bunchgrass whose model is a whole bunch: fewer of them, apart, with ground between)
        const solid = !!p.look.mat; // (a grass that runs underground into one unbroken stand: as many tufts, but spread evenly, not in clumps with bare gaps)
        const n0 = titan ? 1 : bunch ? (g < 0.65 ? 3 : 4) : lush ? (g < 0.65 ? 4 : 6) : g < 0.3 ? 4 : g < 0.65 ? (grassy ? 4 : 3) : (type === 'fern' || type === 'skunk' || type === 'tallforb' ? 3 : grassy ? 7 : 4); // a healthy sward fills its tile
        // meadow patches: thicker, taller and deeper green in some places, thinner and more golden in others
        const pt = meadowPatch(x + 0.5, y + 0.5), aquaticT = type === 'lily' || type === 'cattail' || type === 'tule';
        // wildflowers bloom in drifts: thick in the lush patches, a few stragglers in the thin ones,
        // about as many in all, so a meadow shows patches of colour rather than an even sprinkle
        const drift = 0.35 + 1.6 * clamp((pt.lush - 0.3) / 0.4, 0, 1);
        // and a sward comes in clumps a couple of tiles across with thin, near-bare ground between
        // (clumpMask): a tile's tufts run from one to nearly twice the usual
        const mask = aquaticT || titan || lush || solid ? 1 : clumpMask(x, y);
        const n = solid ? Math.floor(n0 * (this.light ? 0.5 : 1) + hash2(x, y, 19) * 0.99) // (on Light graphics half of seven is three on some tiles and four on others)
          : Math.max(1, Math.round((aquaticT ? n0 : n0 * (0.6 + pt.lush * 0.8) * mask) * (this.light ? 0.5 : 1)));
        const phase = phaseAt(p, x, y);
        // (cut for hay a short while ago: short, pale stubble, no flowers or seed heads; sim/hay.js)
        const stub = inside && !aquaticT ? stubble(w, i, game.day) : 0;
        // (a modelled spring bulb, once its flowers are over: its leaves lie down and wither to straw until next spring)
        const spent = !!(p.look.model && p.dormant) && phase !== 'bloom' && phase !== 'spring' && (phase !== 'green' || p.dormant.includes(month));
        const look = spent && phase !== 'winter' ? 'fall' : phase, col0 = aquaticT ? leafColor(p, look) : patchColor(leafColor(p, look), pt);
        const col = stub ? col0.map((c, j) => c + (STRAW[j] - c) * 0.55 * stub) : col0;
        const hy = stub ? 1 - 0.6 * stub : spent ? 0.45 : solid && phase === 'winter' ? 0.6 : 1; // (a mat's dead leaves sink into thatch for the winter, under its standing stalks)
        // grasses grow in clumps: one or two centres per tile that the tufts gather round
        // (a beaver meadow's sedge stands on tussocks: hummocks of root and old leaf, one under each clump: 0034)
        const tussock = inside && type === 'sedge' && isMeadow(w, i);
        const clumps = tussock ? 2 : bunch || solid ? 0 : grassy || form && !p.aquatic ? 1 + (hash2(x, y, 17) < 0.5 ? 1 : 0) : 0;
        if (tussock) for (let c = 0; c < clumps; c++) {
          const hx = x + 0.2 + hash2(x, y, 14 + c) * 0.6, hz = y + 0.2 + hash2(x, y, 15 + c) * 0.6, hs = 0.8 + hash2(x, y, 16 + c) * 0.5;
          this.pool(`hummock:${v}`, () => G.hummock(1200 + v), this.grass, { shadow: false, kind: 'grass' }).add(hx, hAt(hx, hz) - 0.005, hz, hs, hs * (0.6 + 0.4 * g), hs, hash2(x, y, 18 + c) * 6.28, vary([dim, dim, dim], x, y, c));
        }
        // (flower forms whose leaves and stems are drawn alike share one leaf model and its pools, so a
        // daisy beside a buttercup costs no extra draw calls: botanical.js wildflowerParts)
        const leafForm = form && STAR_LEAVES.has(form) ? 'star' : form;
        // Spend the two tuft variants on plain and flowering plants. Both
        // use the grass material, so wind and distance fade share one origin.
        // (a model has its stalks joined on already, so the wetland setting changes nothing in it)
        const joins = type === 'cattail' && !p.look.model, wet = joins && this.wetStems;
        if (joins && rec) { rec.wet = true; this.wetTufts.set(tk, this.activeChunk); }
        const single = G.isSingleSculpt(p.look.model); // (one shape, its heads on its own stems: the bulrush)
        const variant = wet || single ? 0 : v;
        const tseed = 100 + variant * 17 + (leafForm || drawType).length;
        const bloomT = titan && phase === 'bloom' ? 'titanbloom' : type; // (in its rare flowering, the corpse flower is a spathe instead of a leaf)
        // (a Blender-built plant brings its own leaves, and its own flowers in its bloom months: sculpted.js)
        const model = p.look.model, ownBloom = G.hasSculptedBloom(model);
        let botanical;
        if (form && !model) {
          const key = `botanical:${form}:${p.look.flower}:${v}`;
          botanical = this.geos.get(key);
          if (!botanical) {
            botanical = Botanical.wildflowerParts(form, tseed, p.look.flower);
            botanical.lo = Botanical.wildflowerParts(form, tseed, p.look.flower, true);
            botanical.blossom.computeBoundingBox(); botanical.blossomTop = botanical.blossom.boundingBox.max.y * 0.92;
            this.geos.set(key, botanical);
          }
        }
        const flowerLeaves = form && !model && (type === 'forb' || type === 'tallforb');
        const mat = tall || solid ? this.tallGrass : this.grass; // (stout stems sway less: in the soft grass's wind, tall plumes cross)
        const pool = titan ? this.pool(`tuft:${bloomT}:${v}`, () => G.tuft(bloomT, tseed), this.shrubs, { kind: 'shrub' }, () => G.tuft(bloomT, tseed, true))
          : flowerLeaves ? this.pool(`tuft:flower:${leafForm}:${v}`, () => botanical.foliage, mat, { shadow: false, kind: 'grass' }, () => botanical.lo.foliage)
          : form && !model ? this.pool(`tuft:flower:${type}:${leafForm}:${v}`, () => G.merge([G.tuft(drawType,tseed),botanical.foliage]), mat, { shadow: false, kind: 'grass' }, () => G.merge([G.tuft(drawType,tseed,true),botanical.lo.foliage]))
          : model ? this.pool(`tuft:${model}:${variant}`, () => G.sculpted(model, variant), mat, { shadow: false, kind: 'grass' }, () => G.sculpted(model, variant, true))
          : this.pool(`tuft:${drawType}:${variant}`, () => G.tuft(drawType, tseed), mat, { shadow: false, kind: 'grass' }, () => G.tuft(drawType, tseed, true));
        const spike = wet && phase !== 'spring' && !stub
          ? this.pool(`tuft:wet:${p.look.flowerHead || 'spike'}:${p.look.head}:${p.look.leaf}`,
            () => G.tuft(drawType, tseed + 17, false, p.look), mat, { shadow: false, kind: 'grass' },
            () => G.tuft(drawType, tseed + 17, true, p.look)) : null;
        const blossoms = ownBloom && phase === 'bloom' ? this.pool(`flower:${model}`, () => G.sculptedBloom(model), mat, { shadow: false, kind: 'grass', bloom: true }, () => G.sculptedBloom(model, true))
          : form && !model && phase === 'bloom' ? this.pool(`flower:${form}:${p.look.flower}:${v}`, () => botanical.blossom, this.grass, { shadow: false, kind: 'grass', bloom: true }, () => botanical.lo.blossom) : null;
        const flowerTop = !blossoms ? 0 : ownBloom ? this.bloomTop(model) : botanical.blossomTop;
        const stalksUp = p.look.evergreen ? month > 0 && month < 8 : phase !== 'spring' && !(bunch && phase === 'winter'); // (an evergreen has no spring or winter phase: its stalks stand April to October)
        const stalks = G.hasSculptedHeads(model) && stalksUp && !stub ? this.pool(`heads:${model}`, () => G.sculptedHeads(model), mat, { shadow: false, kind: 'grass' }, () => G.sculptedHeads(model, true)) : null;
        const headCol = stalks && rgb(p.look.ripe && phase !== 'green' ? p.look.ripe : p.look.head); // (look.ripe: heads that change colour once the summer green is over)
        const petals = ownBloom ? rgb(p.look.flower).map(c => c * dim) : [dim, dim, dim]; // (its flowers take the flower colour here; the others carry theirs)
        const seedHeads = G.hasSculptedSeed(model) ? (phase === 'late' || phase === 'fall' ? this.pool(`seed:${model}`, () => G.sculptedSeed(model), mat, { shadow: false, kind: 'grass' }, () => G.sculptedSeed(model, true)) : null)
          : flowerLeaves && (phase === 'late' || phase === 'fall' || phase === 'winter') ? this.pool(`seed:${leafForm}:${v}`, () => botanical.seed, this.grass, { shadow: false, kind: 'grass' }, () => botanical.lo.seed) : null;
        const grassHeads = tall && g > 0.55 ? this.pool(`grasshead:${drawType}:${v}`, () => Botanical.grassHeads(drawType, tseed), mat, { shadow: false, kind: 'grass' }, () => Botanical.grassHeads(drawType, tseed, true)) : null;
        // parts in a colour of their own: the pitchers (always), the spadix (in flower)
        const acc = type === 'pitcher' ? this.pool(`tuft:acc:pitcher:${v}`, () => G.accent('pitcher', tseed), this.grass, { shadow: false, kind: 'grass' }, () => G.accent('pitcher', tseed, true))
          : bloomT === 'titanbloom' ? this.pool(`tuft:acc:titanbloom:${v}`, () => G.accent('titanbloom', tseed), this.shrubs, { kind: 'shrub' }, () => G.accent('titanbloom', tseed, true)) : null;
        const accCol = type === 'pitcher' ? rgb(p.look.flower || '#a8442e') : rgb(p.look.head || SPADIX);
        for (let k = 0; k < n; k++) {
          let px = x + 0.08 + hash2(x, y, 20 + k) * 0.84, pz = y + 0.08 + hash2(x, y, 40 + k) * 0.84;
          if (bunch || solid) { px = x + 0.04 + (hash2(x, y, 20) + k * 0.7549) % 1 * 0.92; pz = y + 0.04 + (hash2(x, y, 40) + k * 0.5698) % 1 * 0.92; } // (evenly spread, never on top of each other)
          if (titan) { px = x + 0.3 + hash2(x, y, 20) * 0.4; pz = y + 0.3 + hash2(x, y, 40) * 0.4; }
          if (clumps && k % 3 !== 2) { // two in three tufts close in round a clump; the rest scatter between
            const c = k % clumps, a = hash2(x, y, 21 + k) * 6.28, r = Math.sqrt(hash2(x, y, 41 + k)) * 0.2;
            // (the first clump leans toward a centre shared by a 2-tile cell, so clumps run across
            // tile edges instead of repeating once a tile; a tussock keeps its hummock)
            const [cxp, czp] = c === 0 && !tussock ? sharedClump(x, y) : [x + 0.2 + hash2(x, y, 14 + c) * 0.6, y + 0.2 + hash2(x, y, 15 + c) * 0.6];
            px = clamp(cxp + Math.cos(a) * r, x + 0.04, x + 0.96); pz = clamp(czp + Math.sin(a) * r, y + 0.04, y + 0.96);
          }
          // Keep the plant opening aligned with the actual narrow track, not the whole tile.
          // A faint trail is grass trodden flat, thinning as it wears to earth; the plants along its
          // sides are cropped and knocked down, and grass leans away from the track.
          let trod = 1, lean = 0, away = 0;
          if (inside && !p.aquatic && w.trailDensity && trailMask(w, i, px - x, pz - y, 0.2) > TRAIL_OPENING) {
            const worn = trailMask(w, i, px - x, pz - y, 0.06);
            if (worn > TRAIL_OPENING) {
              if (!grassy || worn > 0.6 || hash2(x, y, 130 + k) < 0.3 + worn) continue;
              trod = 0.5;
            } else trod = 0.68 + hash2(x, y, 130 + k) * 0.22;
            if (grassy && !tall) {
              const u = px - x, v = pz - y, e = 0.14;
              const gx = trailMask(w, i, u + e, v) - trailMask(w, i, u - e, v), gz = trailMask(w, i, u, v + e) - trailMask(w, i, u, v - e);
              away = Math.atan2(gz, -gx) + (hash2(x, y, 150 + k) - 0.5) * 1.2; lean = -(trod === 0.5 ? 0.85 : 0.45);
            }
          }
          if (inside && w.wallow[i]) { const [wx, wz, ws] = wallowSpot(w, x, y, i); if (Math.hypot(px - wx, pz - wz) < 0.32 * ws) continue; } // (nothing grows in a wallow's trodden mud)
          const sc = (0.35 + 0.6 * Math.max(g, SPROUT_G)) * (0.85 + hash2(x, y, 60 + k) * 0.3) * (lush ? 1.12 : 1) * (aquaticT ? 1 : 0.88 + pt.lush * 0.26) * (edge && grassy ? 1 + edge.e * 0.35 : 1) * trod; // (grass grows taller where the woods shelter it)
          // lily pads float on the water surface instead of sitting on the pond bed
          if (bankTile && !aquaticT && !grassyWet(type) && underWater(w, px, pz)) continue; // (dry-land groundcover doesn't grow in the creek)
          const py = type === 'lily' && inside && isWater(w.terrain[i]) ? (waterSurfaceY(w, px, pz) ?? hAt(px, pz)) + 0.01 : hAt(px, pz) + (tussock && k % 3 !== 2 ? 0.035 * (0.6 + 0.4 * g) : 0);
          const turn = lean ? away : hash2(x, y, 80 + k) * 6.28;
          (spike && k % 2 === 0 ? spike : pool).add(px, py, pz, sc, sc * hy, sc, turn, bloomT === 'titanbloom' ? rgb(p.look.flower || '#6a1a2a').map(c => c * dim) : vary(col.map(c => c * dim), x, y, k), 0, lean);
          if (stalks && (single || k % 2 === 0)) stalks.add(px, py, pz, sc, sc, sc, turn, vary(headCol.map(c => c * dim), x, y, k, 0.035), 0, lean);
          if (blossoms && !stub && hash2(x, y, 110 + k) < drift) { blossoms.add(px, py, pz, sc, sc, sc, turn, vary(petals, x, y, k, 0.035), 0, lean); if (inside) this.keepBloom(i, px, py + flowerTop * sc, pz); }
          if (!stub && seedHeads && k % 2 === 0) seedHeads.add(px, py, pz, sc, sc, sc, turn, [dim, dim, dim], 0, lean);
          if (!stub && grassHeads && (drawType === 'papyrus' || k % 2 === 0)) grassHeads.add(px, py, pz, sc, sc, sc, turn, [dim, dim, dim], 0, lean);
          if (acc) acc.add(px, py, pz, sc, sc, sc, turn, vary(accCol.map(c => c * dim), x, y, 70 + k));
          if (stub) continue; // (stubble: no flowers or seed heads standing above the cut)
          // flowers, seed heads and spathes
          if (phase === 'bloom' && p.look.flower && !acc && !titan && !form) {
            const fc = rgb(p.look.flower);
            if (type === 'tallforb') for (let f = 0; f < 3 && hash2(x, y, 110 + k) < drift; f++) dots.add(px, py + (0.22 + f * 0.04) * sc, pz, 0.8, 1.3, 0.8, 0, fc);
            else if (type === 'skunk') dots.add(px, py + 0.12, pz, 1.6, 2.6, 1.6, 0, fc);
            else for (let f = 0, nf = Math.round((lush ? 4 : 3) * drift); f < nf; f++) { const ds = lush ? 1.15 : 0.9; dots.add(px + (hash2(x, y, 90 + k * 3 + f) - 0.5) * 0.14, py + 0.14 * sc + f * 0.02, pz + (hash2(x, y, 95 + k * 3 + f) - 0.5) * 0.14, ds, ds, ds, 0, fc); }
          }
          // (lush: the gardens are left standing through fall and winter: dark cones and pale plumes, silvered by frost)
          if (lush && !form && (phase === 'fall' || phase === 'winter') && p.look.flower && k % 2 === 0) {
            const plume = p.look.seed === 'plume', frost = phase === 'winter' ? 0.45 : 0;
            const sc0 = plume ? [0.86, 0.82, 0.7] : [0.24, 0.17, 0.12];
            const c = [sc0[0] + (0.9 - sc0[0]) * frost, sc0[1] + (0.92 - sc0[1]) * frost, sc0[2] + (0.95 - sc0[2]) * frost];
            if (plume) dots.add(px, py + 0.2 * sc, pz, 1.1, 2.2, 1.1, 0, c);
            else dots.add(px, py + 0.16 * sc, pz, 1.2, 1.2, 1.2, 0, c);
          }
          if (joins && !wet && phase !== 'spring' && k % 2 === 0) dots.add(px, py + 0.5 * sc, pz, 0.9, 2.8, 0.9, 0, rgb(p.look.head));
        }
      }

      // ---- the forest floor: under a closed canopy, a drift of leaves, a dead branch, mushrooms
      // and moss, and ferns where nothing else grows (drawn only). Keeps a young or old forest's
      // floor from reading as bare dirt, close up and through the see-through window.
      if (inside && tid && !aquaticTile && !bankTile && w.treeG[i] > 0.45 && w.canopy[i] > CLOSED_CANOPY && !game.catalog.definition.look.underwater && (!this.light || hash2(x, y, 701) < 0.5)) {
        const lv = (x * 3 + y * 5) & 3, ox = hash2(x, y, 3) - 0.5, oz = hash2(x, y, 4) - 0.5;
        // (on the far side of the tile from the trunk: see trees below)
        const lx = x + 0.5 - Math.sign(ox || 1) * (0.22 + hash2(x, y, 702) * 0.1), lz = y + 0.5 - Math.sign(oz || 1) * (0.22 + hash2(x, y, 703) * 0.1);
        this.pool(`litter:${lv}`, () => G.floorLitter(760 + lv), this.small, { shadow: false, kind: 'grass' })
          .add(lx, hAt(lx, lz), lz, 1.4, 1.4, 1.4, hash2(x, y, 704) * 6.28, vary([dim, dim, dim], x, y, 705, 0.06));
        if (!gid && !game.catalog.definition.savanna) {
          const fern = this.pool(`floorfern:${v}`, () => floorFern ? G.sculpted(floorFern, v) : G.tuft('fern', 730 + v), this.grass, { shadow: false, kind: 'grass' }, () => floorFern ? G.sculpted(floorFern, v, true) : G.tuft('fern', 730 + v, true));
          for (let k = 0, n = hash2(x, y, 706) < 0.4 ? 2 : 3; k < n; k++) {
            const fx = x + 0.15 + hash2(x, y, 707 + k) * 0.7, fz = y + 0.15 + hash2(x, y, 709 + k) * 0.7, fs = 0.8 + hash2(x, y, 711 + k) * 0.5;
            if (w.trailDensity && trailMask(w, i, fx - x, fz - y, 0.1) > TRAIL_OPENING) continue; // (trodden out)
            fern.add(fx, hAt(fx, fz), fz, fs, fs, fs, hash2(x, y, 713 + k) * 6.28, vary(FLOOR_FERN.map(c => c * dim), x, y, 715 + k));
          }
        }
      }

      // ---- shrubs
      if (sid) {
        const p = game.catalog.plants[sid];
        const g = fringeS || (inside ? w.shrubG[i] : 1);
        const phase = fringeS ? plantPhase(p, month) : phaseAt(p, x, y); // (an edge fringe's bush goes by the month: flora-changes doesn't track it)
        // (a bush sharing a tile with a tree grows at the far side of the tile from the trunk, not
        // inside it; a blue sea star lies on the sand beside its coral: shrubSpot)
        let [sx, sz] = shrubSpot(x, y, p, !!tid);
        if (bankTile) [sx, sz] = this.dryPoint(w, x, y, sx, sz);
        let sy = hAt(sx, sz);
        if (p.look.climbs && tid) [sx, sy, sz] = climberSpot(w, game.catalog, i, hAt, inside ? w.treeG[i] : 0.9);
        const sc = (0.32 + 0.6 * g) * (p.look.small ? 0.8 : 1) * (p.look.scale ?? 1) * (0.8 + hash2(x, y, 6) * 0.35) // (look.scale: a plant drawn bigger or smaller than its shape's usual size)
          * (aquaticTile ? 1 : bushStature(w, x, y, i, inside, sid)); // (patches of big old bushes and young ones; a thicket's heart grows into one mass)
        const rot = hash2(x, y, 7) * 6.28;
        if (p.look.deciduous && phase === 'winter') {
          const stem = rgb(STEM[p.look.model] || STEM[p.key] || '#7a6a52');
          const model = p.look.model, own = G.hasBareShrub(model), tseed = 200 + v * 31 + (model || '').length; // (a sculpted bush keeps its stems through the year: the seed its leaves have below)
          const twigs = own ? this.pool(`twig:${model}:${v}`, () => G.sculptedBareShrub(model, tseed, 0), this.bark, { far: () => G.sculptedBareShrub(model, tseed, 3) }, () => G.sculptedBareShrub(model, tseed, 1), () => G.sculptedBareShrub(model, tseed, 2))
            : this.pool(`twig:${v}`, () => G.twigs(300 + v), this.bark);
          twigs.add(sx, sy, sz, sc, sc * (p.key === 'willow' && !own ? 1.6 : 1), sc, rot, stem.map(c => c * dim));
          if (p.look.winterBerries && own && g > 0.3) this.twigBerries(p, `twig:${model}:${v}`, x, y, g, sx, sy, sz, sc, rot, dim);
        } else {
          const type = p.look.type;
          const shape = shrubShape(p);
          let col = vary(morph(p, x, y, leafColor(p, phase)).map(c => c * dim), x, y, 8, 0.045);
          if (p.aquatic && crownLook.sat) col = saturate(col, crownLook.sat); // (sponges, sea fans: as the corals)
          if (inside && w.bleach && p.bleach && w.bleach[i] > 0) col = mixc(col, BLEACHED, w.bleach[i]);
          const sseed = 200 + v * 31 + shape.length;
          this.pool(`shrub:${shape}:${v}`, () => G.shrub(shape, sseed), this.shrubs, { kind: 'shrub', far: G.FAR_SHRUBS.has(shape) || G.isSculptedShrub(shape) ? () => G.shrub(shape, sseed, 3) : true }, () => G.shrub(shape, sseed, 1), () => G.shrub(shape, sseed, 2)).add(sx, sy, sz, sc, sc, sc, rot, col);
          if (!aquaticTile && !SEA_SHAPES.has(shape)) this.contactShadow(hAt, sx, sz, 0.34 * sc);
          // a giant clam's shells are pale and chalky, whatever colour its mantle is
          if (shape === 'clam') this.pool(`clamshell:${v}`, () => G.clamShell(sseed), this.shrubs, { kind: 'shrub', far: () => G.clamShell(sseed, 3) }, () => G.clamShell(sseed, 1), 'lo').add(sx, sy, sz, sc, sc, sc, rot, vary([0.86, 0.84, 0.76].map(c => c * dim), x, y, 10, 0.05));
          // torch ginger's flowers are torches on stalks of their own, and pandan's fruit hangs under its tufts, not dots among the leaves
          const accCol = shape === 'ginger' && phase === 'bloom' ? p.look.flower : shape === 'pandan' && phase === 'fruit' ? p.look.berry : null;
          if (accCol && g > 0.3) this.pool(`shrub:acc:${shape}:${v}`, () => G.accent(shape, sseed), this.shrubs, { kind: 'shrub', far: () => G.accent(shape, sseed, 3) }, () => G.accent(shape, sseed, 1)).add(sx, sy, sz, sc, sc, sc, rot, vary(rgb(accCol).map(c => c * dim), x, y, 9, 0.06));
          const twigEnds = p.look.winterBerries && (phase === 'fruit' || phase === 'fall');
          if (twigEnds && g > 0.3) this.twigBerries(p, `shrub:${shape}:${v}`, x, y, g, sx, sy, sz, sc, rot, dim);
          const dotCol = accCol || twigEnds ? null : phase === 'bloom' && p.look.flower ? rgb(p.look.flower) : phase === 'fruit' && p.look.berry ? rgb(p.look.berry) : null;
          if (dotCol && g > 0.3) {
            const n = 4 + Math.round(g * 5);
            const flowering = phase === 'bloom', fruiting = !flowering;
            const flowerShape = p.look.flowerHead || (p.key === 'buttonbush' ? 'puff' : shape === 'heliconia' ? 'claw' : p.key === 'hydrangea' || p.look.plume ? 'plume'
              : p.key === 'elderberry' || p.key === 'lantana' || p.key === 'oceanspray' ? 'umbel'
              : p.key === 'salal' ? 'bells'
              : p.key === 'aloe' || p.key === 'sweetspire' ? 'spike' : 'star'); // (look.flowerHead: a bush's own head form)
            const fruit = fruiting && p.key !== 'piper' ? fruitForm(p) : null; // (spiked pepper's fruit is a curved spike, not a berry)
            const headShape = flowering ? flowerShape : p.key === 'piper' ? 'catkin' : fruit;
            const headCol = flowering ? p.look.flower : p.look.berry;
            const heads = headShape ? this.pool(`${fruit ? 'shrubfruit' : 'shrubflower'}:${headShape}:${headCol}`, () => fruit ? Botanical.fruitHead(fruit, headCol) : Botanical.blossomHead(headShape, headCol), this.grass, { shadow: false, kind: 'shrub', far: () => headShape === 'cone' ? Botanical.coneDot(headCol, true) : headShape === 'foam' ? Botanical.foamDot(headCol, true) : headShape === 'wildrose' ? Botanical.roseDot(headCol, true) : headShape === 'broom' ? Botanical.broomDot(headCol, true) : G.blob(headCol, headShape === 'rosehips' ? 0.05 : 0.035, 3) }, () => headShape === 'cone' ? Botanical.coneDot(headCol) : headShape === 'foam' ? Botanical.foamDot(headCol) : headShape === 'broom' ? Botanical.broomDot(headCol) : headShape === 'wildrose' ? Botanical.roseDot(headCol) : G.blob(headCol, headShape === 'rosehips' ? 0.05 : 0.035), 'lo') : null; // (from afar, and at play zoom, a dot of colour is all a flower head or berry cluster shows, or a red elderberry's cone, or an oceanspray's hanging plume, or a rose's open face, or a Scotch broom's spray)
            // flowers and fruit sit on the bush's own outer surface, wherever its leaves actually are
            const spots = this.shrubSpots(`shrub:${shape}:${v}`);
            const cr = Math.cos(rot), sr = Math.sin(rot);
            for (let k = 0; k < n; k++) {
              const broom = headShape === 'broom', foam = headShape === 'foam' || headShape === 'wildrose' || headShape === 'rosehips', [ox, oy, oz] = spots[foam || broom ? (Math.floor(hash2(x, y, 110) * spots.length) + k) % spots.length : Math.floor(hash2(x, y, 110 + k) * spots.length)]; // (one plume, rose or bunch of hips to a branch tip, or spray of broom to a stem, never two)
              const wx = ox * cr + oz * sr, wz = -ox * sr + oz * cr, fx = sx + wx * sc, fy = sy + oy * sc, fz = sz + wz * sc;
              // (a bell spray arches along the bush's surface, not out into the air; its spray points 0.6 rad round in its own frame)
              const yaw = headShape === 'bells' ? 0.6 - Math.atan2(wz, wx) - (hash2(x, y, 130 + k) < 0.5 ? 1.4 : -1.4) : broom ? -Math.atan2(wz, wx) : foam ? -Math.atan2(wz, wx) + (hash2(x, y, 130 + k) - 0.5) : hash2(x, y, 130 + k) * 6.28; // (a plume carries on its branch's arch, outward and down; a rose faces outward; broom flowers lie exactly on their stems' own wands)
              if (flowering && inside) this.keepBloom(i, fx, fy, fz, wx, wz);
              if (heads) heads.add(fx, fy, fz, sc, sc, sc, yaw, [dim, dim, dim]);
              else dots.add(fx, fy, fz, 1, 1, 1, 0, dotCol);
            }
          }
        }
      }

      // ---- trees
      if (tid) {
        const p = game.catalog.plants[tid];
        const g = fringeG || (inside ? w.treeG[i] : (B.treeG[bi] || 0.9));
        const baseShape = G.TREE_SHAPES[p.look.type];
        const habit = p.look.habit || (['oak', 'whiteoak', 'willowoak', 'guanacaste', 'genizaro'].includes(p.key) ? 'spread'
          : ['cottonwood', 'tulippoplar', 'sweetgum', 'blackcherry', 'magnolia'].includes(p.key) ? 'spire'
          : p.key === 'dogwood' && p.layer === 2 ? 'layered'
          : ['redbud', 'riverbirch', 'vinemaple'].includes(p.key) ? 'vase' : baseShape.habit); // (look.habit: a species' own, spread, spire, vase, layered or round)
        const shapeDef = statureShape(p, habit === baseShape.habit ? baseShape : { ...baseShape, habit }); // (as tall as the species grows: tree-stature.js)
        const phase = p.conifer ? 'green' : fringeG ? plantPhase(p, month) : phaseAt(p, x, y); // (likewise an edge sapling)
        const [tx, tz] = trunkSpot(w, x, y, p, bankTile); // (animals walk round it there: sim/ground-obstacles.js)
        const ty = hAt(tx, tz) - 0.02;
        const sc = (0.2 + 0.8 * g) * (0.78 + hash2(x, y, 9) * 0.42) * (p.look.scale ?? 1);
        // a wire tree guard round it (sim/tree-guard.js): a cage round a sapling, a looser ring round a grown trunk
        if (inside && w.guard[i] === GUARDED) { const gs = 0.8 + 0.6 * g; this.pool('treeguard', () => G.treeGuard(), this.bark, { far: () => G.treeGuardFar() }, () => G.treeGuard(1), 'lo').add(tx, ty + 0.015, tz, gs, 0.9 + 0.2 * g, gs, hash2(x, y, 14) * 6.28, [dim, dim, dim]); }
        const grove = groveForm(x, y, g, shapeDef);
        const sx = sc * grove.width, sy = sc * grove.height, sz = sc * grove.width;
        // its own turn, and a lean from the slope, an edge or a storm (sim/tree-lean.js): Euler XYZ, as the pools compose it
        const [ex, rot, ez] = leanPose(w, i, hash2(x, y, 10) * 6.28);
        const pose = [tx, ty, tz, sx, sy, sz, rot, ex, ez];
        // Fruit and blossom follow the same stretched scaffold as the crown, leaning with it.
        const ca = Math.cos(ex), sa = Math.sin(ex), cb = Math.cos(rot), sb = Math.sin(rot), cc = Math.cos(ez), sc3 = Math.sin(ez);
        const onTree = (lx, ly, lz) => {
          const px = lx * sx, py = ly * sy, pz = lz * sz;
          const x1 = cc * px - sc3 * py, y1 = sc3 * px + cc * py; // (about z, then y, then x)
          const x2 = cb * x1 + sb * pz, z2 = -sb * x1 + cb * pz;
          return [tx + x2, ty + ca * y1 - sa * z2, tz + sa * y1 + ca * z2];
        };
        // a band of bark grey squirrels stripped (sim/bark-stripping.js): fresh and pale this summer, a
        // darker scar for two years after; up the stem below the crown, where they strip pole-stage trees
        if (inside && w.stripped[i] && !p.conifer) {
          const s = w.stripped[i], v = Math.floor(hash2(x, y, 15) * 3), tone = (s === 3 ? 1.25 : s === 2 ? 0.85 : 0.6) * dim;
          const trunkH = (shapeDef.kind === 'broad' ? G.forkHeight(shapeDef) : shapeDef.trunkH ?? shapeDef.height * (shapeDef.fork ?? 0.62)) + (shapeDef.lift ?? 0) /* (below the first limb, wherever the habit forks) */, up = 0.4 + 0.3 * hash2(x, y, 16);
          const r = (shapeDef.trunkR ?? 0.06) * (1 - 0.45 * up) * 1.05, tall = Math.min(trunkH * (0.16 + 0.1 * hash2(x, y, 17)), trunkH * (0.92 - up)); // (follows the stem's taper, below the first limb)
          this.pool(`barkstrip:${v}`, () => G.barkStrip(v), this.bark, {}, null, 'lo').add(...onTree(0, up * trunkH, 0), r * sx, tall * sy, r * sz, rot, [tone, tone * 0.97, tone * 0.92], ex, ez);
        }
        const bark = rgb(p.look.bark).map(c => c * dim);
        const key = `${p.look.type}:${p.key}:${v}:${shapeDef.lift ?? 0}`;
        const build = (lod = 0) => G.treeParts(shapeDef, 500 + v * 13 + p.id, lod);
        if (!p.conifer && phase === 'winter') {
          const twigs = shapeDef.model ? 500 + v * 13 + p.id : 700 + v; // (a sculpted tree keeps its limbs through the year)
          const bare = this.pool(`bare:${key}`, () => G.bareTree(shapeDef, twigs), this.bark, { far: () => G.bareTree(shapeDef, twigs, 3) }, () => G.bareTree(shapeDef, twigs, 1));
          bare.add(tx, ty, tz, sx, sy, sz, rot, bark, ex, ez);
          if (!fringeG && !p.aquatic) this.site(canopyKey, new CanopySite(this.geos.get(`bare:${key}`), pose, bark, canopyKey, p.id, [x, y]));
        } else {
          let shape = this.geos.get(`treeparts:${key}`);
          if (!shape) {
            shape = build(); shape.lo = build(1); shape.mid = build(G.MID);
            snowCrown(shape.crown); snowCrown(shape.lo.crown); if (shape.mid.crown !== shape.crown) snowCrown(shape.mid.crown);
            shape.far = { crown: FAR_BUILT.has(shapeDef.kind) ? build(3).crown : FROND_CROWNS.has(shapeDef.kind) ? farFronds(shape.lo.crown) : farHull(shape.lo.crown, { rings: shapeDef.kind === 'conifer' }), trunk: farTrunk(shape.lo.trunk) };
            this.geos.set(`treeparts:${key}`, shape);
          }
          if (!this.pools.has(`crown:${key}`)) {
            const receive = () => this.lightingDepth !== false && !this.light && !game.catalog.definition.look.underwater;
            const geoCard = this.impostors?.card(`crown:${key}`, shape.crown) || null;
            const crown = new ChunkedPlantPool(() => new PlantPool(this.scene, shape.crown, this.foliage, { geoLo: shape.lo.crown, geoMid: shape.mid.crown, geoFar: shape.far.crown, shadowGeo: shape.lo.crown, geoCard, cardMat: geoCard?.userData.material, receive: receive(), geometryIndex: this.geometryIndex }), this);
            const trunkP = new ChunkedPlantPool(() => new PlantPool(this.scene, shape.trunk, this.bark, { geoLo: shape.lo.trunk, geoMid: shape.mid.trunk, geoFar: shape.far.trunk, shadowGeo: shape.lo.trunk, receive: receive(), geometryIndex: this.geometryIndex }), this);
            crown.setView(...this.view); trunkP.setView(...this.view);
            this.pools.set(`crown:${key}`, crown); this.pools.set(`trunk:${key}`, trunkP);
          }
          let leaf = morph(p, x, y, leafColor(p, phase));
          if (phase === 'fall') leaf = mixc(leaf, rgb(p.look.leaf), hash2(x, y, 11) * 0.35);
          if (inside && w.bleach && w.bleach[i] > 0) leaf = mixc(leaf, BLEACHED, w.bleach[i]); // (a coral bleaching in a marine heatwave)
          const crownColor = crownVary(G.crownTint(shape.crown, leaf).map(c => c * dim * grove.tint), x, y, crownLook, p.conifer, p.aquatic);
          if (!fringeG && !p.aquatic) this.site(canopyKey, new CanopySite(shape.trunk, pose, bark, canopyKey, p.id, [x, y], { geo: shape.crown, color: crownColor }));
          this.pools.get(`crown:${key}`).add(tx, ty, tz, sx, sy, sz, rot, crownColor, ex, ez);
          this.pools.get(`trunk:${key}`).add(tx, ty, tz, sx, sy, sz, rot, bark, ex, ez);
          if (!aquaticTile) this.contactShadow(hAt, tx, tz, (shapeDef.rx ?? shapeDef.radius ?? 0.35) * sx * 1.05);
          const blossom = phase === 'bloom' && shapeDef.rx && g > 0.45 ? treeBlossomForm(p) : null;
          if (blossom) {
            // (big crowns, the genízaro's umbrella, carry more heads, so they read as covered in flowers;
            // full heads close up only, the lighter ones at play zoom, a dot of colour zoomed right out)
            const flowers = this.pool(`treeflower:${blossom}:${p.look.flower}`, () => Botanical.blossomHead(blossom, p.look.flower), this.grass,
              { shadow: false, far: () => Botanical.blossomDot(p.look.flower) }, () => Botanical.blossomHead(blossom, p.look.flower, true), 'lo');
            const n = Math.round((blossom === 'puff' ? 18 : 12) * Math.max(1, shapeDef.rx / 0.65)), hang = blossom === 'pendant';
            const size = sc * (BLOSSOM_SIZE[blossom] ?? 0.85);
            // (on leaves on the upper half of the crown, where the camera sees them; the sausage tree's
            // flowers hang on long cords from its lower edge)
            const spots = (shape.reach ??= crownReach(shape.crown))[hang ? 'down' : 'up'];
            for (let k = 0; k < n && spots.length; k++) {
              const j = Math.floor(hash2(x + k, y, k + 133) * spots.length / 3) * 3, a = k * 2.4;
              // (a trumpet's petals start below its centre, so it stands up out of the leaves on its base)
              const pos = onTree(spots[j], spots[j + 1] + (hang ? -0.01 : blossom === 'trumpet' ? 0.045 : -0.005), spots[j + 2]);
              if (inside && p.nectar) this.keepBloom(i, ...pos, pos[0] - tx, pos[2] - tz);
              flowers.add(...pos, size, size, size, rot + a, [dim, dim, dim]);
            }
          }
          // trees with a fruit part of their own (the oil palm's bunches) show it, in the berry colour, once old enough to bear
          if (shape.fruit && phase === 'fruit' && p.look.berry && g > 0.45) {
            if (!this.pools.has(`fruit:${key}`)) {
              const fp = new ChunkedPlantPool(() => new PlantPool(this.scene, shape.fruit, this.bark, { geoLo: shape.lo.fruit, geometryIndex: this.geometryIndex }), this);
              fp.setView(...this.view); this.pools.set(`fruit:${key}`, fp);
            }
            this.pools.get(`fruit:${key}`).add(tx, ty, tz, sx, sy, sz, rot, vary(rgb(p.look.berry).map(c => c * dim), x, y, 14, 0.08), ex, ez);
          }
          // fruit trees (durian, rambutan, mangosteen...) hang their fruit round the outside of the crown in season
          const palmTops = p.look.hangFruit && shapeDef.kind === 'palm' && shape.trunk.userData.canopyTrunks?.filter(t => t.from[1] > 0.01).map(t => t.to);
          if (p.look.hangFruit && phase === 'fruit' && p.look.berry && g > 0.6 && (shapeDef.rx || palmTops?.length)) {
            // (on the surface of the crown, around its middle, where the camera can see them)
            const fc = rgb(p.look.berry).map(c => c * dim), fs = (p.look.fruitSize || 1.3) * 1.3, ry = shapeDef.ry ?? 0.4;
            const fy = shapeDef.height + (shapeDef.lift ?? 0) - ry * 1.1, rr = shapeDef.rx * 0.78 + Math.min(shapeDef.rx, ry) * 0.5;
            // (close up each is its own fruit, spiny, hairy, capped or in pods; from afar and at play zoom, the same dot as before)
            const fruit = fruitForm(p);
            const hung = fruit && this.pool(`treefruit:${fruit}:${p.look.berry}`, () => Botanical.fruitHead(fruit, p.look.berry), this.grass, { shadow: false, far: () => G.blob(p.look.berry, 0.035, 3).scale(1, 1.15, 1) }, () => G.blob(p.look.berry, 0.035).scale(1, 1.15, 1), 'lo');
            const reach = shapeDef.rx && (shape.reach ??= crownReach(shape.crown));
            for (let k = 0; k < 9; k++) {
              const a = k * 2.4 + hash2(x + k, y, 15), d = rr * (0.92 + hash2(x, y + k, 16) * 0.12);
              let at;
              if (palmTops) { // (a palm's bunches hang just under the fronds, round each stem's top)
                if (k >= palmTops.length * 3) break;
                const top = palmTops[k % palmTops.length];
                at = onTree(top[0] + Math.cos(a) * 0.035, top[1] - 0.06, top[2] + Math.sin(a) * 0.035);
              } else if (p.look.fruitOnWood) { // (the jícaro's gourds grow straight out of its trunk and main limbs)
                const t = hash2(x + k, y + k, 17), dd = k < 3 ? shapeDef.trunkR * 1.3 : shapeDef.rx * (0.15 + t * 0.35), top = shapeDef.trunkH + (shapeDef.lift ?? 0);
                at = onTree(Math.cos(a) * dd, k < 3 ? top * (0.45 + t * 0.4) : top + (shapeDef.height - shapeDef.trunkH) * t * 0.4, Math.sin(a) * dd);
              } else { // (the stalk's top just inside the leaves, so the fruit hangs from them)
                const hy = fy + (hash2(x + k, y + k, 17) - 0.5) * 0.25, hd = reach(a, hy) ? reach(a, hy) * (0.9 + hash2(x, y + k, 16) * 0.05) : d;
                at = onTree(Math.cos(a) * hd, hy, Math.sin(a) * hd);
              }
              if (hung) hung.add(...at, fs, fs, fs, rot + a, [dim, dim, dim]);
              else dots.add(...at, fs, fs * 1.15, fs, rot + a, fc);
            }
          }
        }
      }

      if (!inside) continue;

      // a snorkel trail on the reef is marked out with a line of orange buoys at the surface
      if (seaY != null && (w.marks[i] & 1) && hAt(x + 0.5, y + 0.5) < seaY) {
        if ((x * 3 + y * 5) % 3 === 0) {
          dots.add(x + 0.5, seaY + 0.005, y + 0.5, 2.3, 1.5, 2.3, 0, [0.98, 0.5, 0.16]);
          dots.add(x + 0.5, seaY + 0.05, y + 0.5, 0.5, 1.6, 0.5, 0, [0.95, 0.95, 0.92]); // its little pole
        }
        // ...strung together with a floating rope
        for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) {
          if (!w.inb(x + dx, y + dy) || !(w.marks[w.idx(x + dx, y + dy)] & 1)) continue;
          if (dx && dy && ((w.marks[w.idx(x + dx, y)] & 1) || (w.marks[w.idx(x, y + dy)] & 1))) continue; // (no rope across a corner already roped)
          const len = Math.hypot(dx, dy);
          dots.add(x + 0.5 + dx / 2, seaY + 0.008, y + 0.5 + dy / 2, len / 0.07, 0.22, 0.22, -Math.atan2(dy, dx), [0.95, 0.9, 0.7]);
        }
      }

      // shade cloth strung just under the surface over the reef in a heatwave
      if (seaY != null && (w.marks[i] & 8)) this.pool('shadecloth', () => G.shadeCloth(), this.small, { shadow: true }).add(x + 0.5, seaY - 0.035, y + 0.5, 1, 1, 1, 0, [0.12, 0.17, 0.15]);

      // reef stars laid over the rubble: bare sand-coated steel at first, then, as the coral tied
      // onto them grows, crusted over with pink coralline algae and settling into the rubble,
      // until the coral has grown over them altogether
      // (and a bare one crusts over with the coralline algae spreading across its rubble, low and pink)
      const crust = Math.max(w.tree[i] ? clamp(w.treeG[i] / 0.45, 0, 1) : 0, w.ground[i] && game.catalog.plants[w.ground[i]].crustOK ? w.groundG[i] * 0.85 : 0);
      if ((w.marks[i] & 2) && crust < 1) {
        const rx = x + 0.5, rz = y + 0.5, s = 0.85 * (1 - 0.3 * crust);
        this.pool('reefstar', () => G.reefStar(77), this.small).add(rx, hAt(rx, rz) - 0.01 - 0.035 * crust, rz, s, s * (1 - 0.5 * crust), s, hash2(x, y, 19) * 1.05,
          mixc([0.84, 0.78, 0.64], [0.6, 0.47, 0.5], Math.min(1, crust * 1.4)).map(c => c * dim));
      }

      // ---- a wallow (sim/wallows.js): a dish of mud, with water standing in it after rain
      if (inside && w.wallow[i]) {
        const [wx, wz, ws] = wallowSpot(w, x, y, i);
        const wy = Math.max(hAt(wx - 0.2, wz), hAt(wx + 0.2, wz), hAt(wx, wz - 0.2), hAt(wx, wz + 0.2)) + 0.004; // (over the ground all round it)
        this.pool('wallow', () => G.wallowDish(1300), this.small).add(wx, wy, wz, ws, 1, ws, hash2(x, y, 213) * 6.28, [dim, dim, dim]);
        if (w.wallowWet[i] >= WALLOW_POOL) { const f = Math.min(1, w.wallowWet[i] / Math.max(1, w.wallow[i])); this.pool('wallowwater', () => G.wallowWater(), this.small).add(wx, wy + 0.003, wz, ws * (0.55 + 0.45 * f), 1, ws * (0.55 + 0.45 * f), 0, [dim, dim, dim]); }
      }
      // ---- features
      const f = w.feature[i];
      if (!f) continue;
      const cx = x + 0.5, cz = y + 0.5, cy = hAt(cx, cz);
      const rot = hash2(x, y, 13) * 6.28;
      switch (f) {
        // deadwood stands and lies where the tree did, not in the tile's middle (0035: sim/ground-obstacles.js)
        case F.SNAG: {
          const [sx, sz] = snagSpot(w, x, y, bankTile), [lx, lz, sh] = snagPose(w, x, y, i);
          this.pool(`snag:${v}`, () => G.snag(900 + v), this.bark).add(sx, hAt(sx, sz) - 0.02, sz, 1, sh, 1, rot, [0.62, 0.58, 0.52], lx, lz);
          break;
        }
        case F.LOG: {
          // a rotten log (0028 §5) has slumped into the ground under a coat of moss, and sinks into the grass
          const soft = rottenLog(w, i), wet = isWater(w.terrain[i]);
          const [lx, lz, yaw] = logSpot(w, x, y, bankTile);
          const ly = wet ? w.tileH(x, y) * LEVEL + 0.02 : Math.min(hAt(lx + Math.cos(yaw) * 0.4, lz - Math.sin(yaw) * 0.4), hAt(lx - Math.cos(yaw) * 0.4, lz + Math.sin(yaw) * 0.4), hAt(lx, lz));
          // a sound log weathers silver-grey and beds into the ground as it heads for rotten, so a
          // burn's fallen trees settle into the meadow rather than standing out as fresh timber
          // (its bark sloughs off within a few years, so the grey comes first: the tint pulls the warm
          // brown toward grey, less red and a little more blue; much more and the sculpted log, greyer to start with, turns blue)
          const age = clamp(w.featureAge[i] / (DECAY.rotten * 120), 0, 1), bare = Math.min(1, age * 3);
          this.pool('log', () => G.log(), this.bark).add(lx, ly - (soft ? 0.03 : 0.035 * age), lz, 1, soft ? 0.62 : 1 - 0.15 * age, 1, yaw,
            soft ? (game.catalog.definition.savanna ? [0.7, 0.68, 0.62] : [0.62, 0.78, 0.56]) : [1 - 0.16 * bare, 1 - 0.04 * bare, 1 + 0.08 * bare]); // (no moss on the dry savanna)
          break;
        }
        case F.STUMP: {
          const rot2 = Math.min(1, w.featureAge[i] / 360), s = 0.85 + hash2(x, y, 17) * 0.4;
          this.pool(`stump:${v}`, () => G.stump(990 + v), this.bark).add(cx, cy - 0.01, cz, s, s * (1 - 0.45 * rot2), s, rot, [1 - 0.35 * rot2, 1 - 0.38 * rot2, 1 - 0.4 * rot2]);
          break;
        }
        case F.ROCKS: {
          // stones turned up by loosening the soil (tools.js STONES): a small, low heap off the tile's middle
          if (w.featureAge[i] === STONES && !(w.marks[i] & PLACED)) {
            const s = 0.45 + hash2(x, y, 72) * 0.25, sx = x + 0.3 + hash2(x, y, 73) * 0.4, sz = y + 0.3 + hash2(x, y, 74) * 0.4;
            this.pool(`rocks:${v}`, () => G.sculptedRocks(v), this.small).add(sx, hAt(sx, sz) - 0.01, sz, s, s * 0.8, s, rot, [0.92, 0.9, 0.86]);
          } else this.pool(`rocks:${v}`, () => G.sculptedRocks(v), this.small).add(cx, cy, cz, 1, 1, 1, rot, [1, 1, 1]);
          break;
        }
        case F.BRUSH: this.pool('brush', () => G.brushPile(970), this.bark).add(cx, cy, cz, 1, 1, 1, rot, [1, 1, 1]); break;
        case F.NESTBOX: this.pool('nestbox', () => G.nestbox(), this.bark).add(cx, cy, cz, 1, 1, 1, rot, [1, 1, 1]); break;
        case F.BLIND: this.pool('blind', () => G.blind(), this.bark).add(cx, cy, cz, 1, 1, 1, Math.round(rot / 1.57) * 1.57, [1, 1, 1]); break;
        case F.BOARDWALK: {
          const surf = w.tileH(x, y) * LEVEL + 0.05;
          const ns = (xx, yy) => w.inb(xx, yy) && (w.feature[w.idx(xx, yy)] === F.BOARDWALK || w.terrain[w.idx(xx, yy)] === T.TRAIL || w.terrain[w.idx(xx, yy)] === T.ROAD); // (a street bridge runs with the street)
          const alongX = ns(x - 1, y) || ns(x + 1, y);
          this.pool('boardwalk', () => G.boardwalk(), this.bark, { shadow: true, receive: true }).add(cx, surf, cz, 1, 1, 1, alongX ? Math.PI / 2 : 0, [1, 1, 1]);
          break;
        }
        case F.FENCE: {
          const picket = !!game.catalog.definition.look.picket; // (the suburb's white picket fences)
          if (picket) this.pool('picketpost', () => G.picketPost(), this.bark).add(cx, cy, cz, 1, 1, 1, 0, [1, 1, 1]);
          else this.pool('fencepost', () => G.fencePost(), this.bark).add(cx, cy, cz, 1, 1, 1, rot * 0.1, [1, 1, 1]);
          const rail = picket ? this.pool('picketrail', () => G.picketRail(), this.bark) : this.pool('fencerail', () => G.fenceRail(), this.bark);
          const broken = !picket && hash2(x, y, 55) < 0.15;
          if (x + 1 < w.w && w.feature[w.idx(x + 1, y)] === F.FENCE) {
            const dh = hAt(cx + 1, cz) - cy;
            rail.add(cx, cy, cz, Math.hypot(1, dh), broken ? 0.6 : 1, 1, 0, [1, 1, 1], 0, Math.atan2(dh, 1));
          }
          if (y + 1 < w.h && w.feature[w.idx(x, y + 1)] === F.FENCE) {
            const dh = hAt(cx, cz + 1) - cy;
            rail.add(cx, cy, cz, Math.hypot(1, dh), 1, 1, -Math.PI / 2, [0.92, 0.92, 0.92], 0, Math.atan2(dh, 1));
          }
          break;
        }
        case F.DAM: case F.CULVERT: {
          const wet = (xx, yy) => w.inb(xx, yy) && isWater(w.terrain[w.idx(xx, yy)]);
          const vertical = wet(x, y - 1) || wet(x, y + 1);
          const surf = Math.max(...w.corners(x, y)) * LEVEL;
          if (f === F.DAM && (w.marks[i] & 4)) this.pool('canalblock', () => G.canalBlock(985), this.bark).add(cx, w.tileH(x, y) * LEVEL, cz, 1, 1, 1, vertical ? 0 : Math.PI / 2, [1, 1, 1]); // (a canal block across a drainage canal)
          else if (f === F.DAM) {
            const basin = game.water?.basins.find(b => b.kind === 'dam' && b.site === i), pool = this.pool('dam', () => G.beaverDam(), this.bark);
            if (basin?.dam?.length) {
              // One mound on each edge the dam holds, bank to bank across the creek (damLine in
              // hollis-water.js), its top at the crest and its ends running out where the bank rises
              // to meet it, bowed a little upstream toward the middle as beaver dams are. The model's
              // sticks slope down its +z face, which goes downstream (the axis).
              const [ax, ay] = basin.axis, angle = Math.atan2(ax, ay), top = basin.crest * LEVEL;
              const across = e => (e[0] % w.w - x) * ay - (((e[0] / w.w) | 0) - y) * ax, half = Math.max(1, ...basin.dam.map(e => Math.abs(across(e))));
              for (const e of basin.dam) {
                const p = across(e), bow = 0.16 * (1 - (p / (half + 1)) ** 2);
                const mx = (e[0] % w.w + e[1] % w.w) / 2 + 0.5 - ax * bow, mz = ((e[0] / w.w) | 0) / 2 + ((e[1] / w.w) | 0) / 2 + 0.5 - ay * bow;
                const baseY = hAt(mx, mz) + .03;
                if (top - baseY < -.02) continue; // (an end on ground already above the water)
                pool.add(mx, baseY, mz, 1.15, Math.max(.5, (top - baseY + .025) / .16), 1, angle, vary([1, 1, 1], mx, mz, 986, .07));
              }
            } else {
              const baseY = w.tileH(x, y) * LEVEL + .03;
              const damHeight = basin ? Math.max(1, (basin.crest * LEVEL - baseY + .025) / .16) : 1;
              const angle = basin ? Math.atan2(...basin.axis) : vertical ? 0 : Math.PI / 2;
              pool.add(cx, baseY, cz, 1, damHeight, 1, angle, [1, 1, 1]);
            }
          }
          else this.pool('culvert', () => G.culvert(), this.small).add(cx, surf, cz, 1, 1, 1, vertical ? 0 : Math.PI / 2, [1, 1, 1]);
          break;
        }
      }
    }
    this.rec = null;
    for (const p of this.pools.values()) p.end(dirty);
    if (this.incremental && !queued) this.changes.remember(game, this.light);
    // (after the last queued region, one more call compares the map for what changed meanwhile)
    return !!this.waitingRegions || queued;
  }
}
