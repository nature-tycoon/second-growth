// Compare the inputs used to draw plants, rather than coupling rendering to every tool and
// ecological system that can alter them. No hashes or quantization: small growth still shows.
import { TRAIL_RESOLUTION } from '../data/animal-trails.js';
import { TRAIL_THRESHOLD, TRAIL_FULL } from '../data/animal-trails.js';
import { BORDER, clamp } from '../config.js';
import { plantPhaseOn, DAY_PHASED } from '../data/plants.js';

// How cool a tile is for its leaf-out day (plantPhaseOn): 0 on the map's lowest ground, 1 on its
// highest. Worked out once per world and shape of the land.
const COOL = new WeakMap();
export function phenoCool(w) {
  let c = COOL.get(w);
  if (!c || c.hv !== w.hv) {
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < w.vh.length; i++) { const h = w.vh[i]; if (h < lo) lo = h; if (h > hi) hi = h; }
    const span = hi - lo > 0.5 ? hi - lo : Infinity; // (flat land: no cool ground)
    c = { hv: w.hv, at: (x, y) => clamp((w.tileH(x, y) - lo) / span, 0, 1) };
    COOL.set(w, c);
  }
  return c.at;
}
// The phase each plant is drawn in today (see plantPhaseOn)
// Phases step every PHASE_STEP days (each step turns a few plants; stepping daily redrew every
// region every day through spring and autumn for little visible gain)
export const PHASE_STEP = 2;
const phaseDay = day => day - day % PHASE_STEP;
export function phaseOn(game) {
  const cool = phenoCool(game.world), day = phaseDay(game.day);
  return (p, x, y) => plantPhaseOn(p, day, x, y, cool(x, y));
}
const phased = new WeakMap(); // (catalog -> per plant id, does its look change by the day)
const dayPhased = catalog => { let a = phased.get(catalog); if (!a) phased.set(catalog, a = catalog.plants.map(p => !!p && DAY_PHASED(p))); return a; };

// A plant is left out of a trail where trailMask passes TRAIL_OPENING (Flora.rebuild). trailMask
// is a blend of wear samples, so wear that stays at or below TRAIL_CLEAR never opens a gap, and
// changes there are not changes to the plants. (a hair lower, against rounding at the line)
export const TRAIL_OPENING = 0.05;
const TRAIL_CLEAR = TRAIL_THRESHOLD + TRAIL_OPENING * (TRAIL_FULL - TRAIL_THRESHOLD) - 1e-6;

// A plant's growth draws only its own tile, except that a wood's edge fringe (Flora.forestEdge)
// echoes trees past this growth and shrubs past this one up to two tiles away.
const NEIGHBOUR_GROWTH = { groundG: Infinity, shrubG: 0.3, treeG: 0.45 };
export const CLOSED_CANOPY = 0.5;

const FIELDS = ['ground', 'groundG', 'shrub', 'shrubG', 'tree', 'treeG', 'variant', 'feature', 'featureAge', 'marks', 'terrain', 'bleach', 'canopy', 'trailDensity', 'meadow', 'wallow', 'wallowWet', 'guard', 'stripped', 'hayDay'];
const BORDER_FIELDS = ['tree', 'treeG', 'shrub', 'ground'];
// Also read for plants under shade and beside water, but set by the simulation: they choose which
// tiles of a changing region are worked out afresh (see `tiles`), not which regions change.
// Canopy belongs in FIELDS: seasonal shade can change forest-floor geometry in a region
// whose plant identities and growth haven't changed.
const TILE_FIELDS = ['distWater', 'waterLevel', 'waterManaged'];
const differ = (a, b) => a !== b && !(a !== a && b !== b); // (two missing water levels are the same)
// Each beaver dam's drawn shape (its crest and its edges, bank to bank): its mounds follow the
// water model, not the tile fields, so a dam raised a step is compared here (flora.js draws them
// from the dam's own tile).
const damShapes = game => new Map((game.water?.basins || []).filter(b => b.kind === 'dam').map(b => [b.site, `${b.crest.toFixed(4)}|${(b.dam || []).join(';')}`]));
export const floraChunkKey = (x, y, size) => Math.floor((x + BORDER) / size) * 65536 + Math.floor((y + BORDER) / size);

export class FloraChanges {
  constructor(size) { this.size = size; this.saved = null; }
  find(game, light) {
    const s = this.saved, w = game.world, b = game.border;
    this.trailsWaiting = false;
    if (!s || s.world !== w || s.border !== b || s.light !== !!light) return null;
    // Heights affect interpolated plant positions, water levels and connecting rails. Keep
    // this uncommon operation conservative; graphics changes also rebuild fully.
    for (let i = 0; i < w.vh.length; i++) if (w.vh[i] !== s.height[i]) return null;
    const dirty = new Set();
    // A new season changes every region, but as regions rather than one complete rebuild, so the
    // renderer can spread it over a few frames (see Flora.rebuild's maxRegions)
    if (s.month !== game.month) {
      for (let y = -BORDER; y < w.h + BORDER; y += this.size) for (let x = -BORDER; x < w.w + BORDER; x += this.size) dirty.add(floraChunkKey(x, y, this.size));
      return dirty;
    }
    // `tiles`: within those regions, the tiles whose plants must be worked out again; the rest
    // are as they were drawn last time (see Flora.rebuild)
    const GW = w.w + BORDER * 2, GH = w.h + BORDER * 2, tiles = dirty.tiles = new Uint8Array(GW * GH);
    // Leaf-out and leaf fall go plant by plant over weeks: on a new day, the tiles whose plants
    // changed phase (most days a few in each region in spring and autumn, none in summer)
    if (s.day != null && s.day !== phaseDay(game.day)) {
      const P = game.catalog.plants, on = dayPhased(game.catalog), cool = phenoCool(w);
      const turned = (id, x, y) => {
        if (!id || !on[id]) return false;
        const c = cool(x, y);
        return plantPhaseOn(P[id], s.day, x, y, c) !== plantPhaseOn(P[id], phaseDay(game.day), x, y, c);
      };
      for (let y = -BORDER; y < w.h + BORDER; y++) for (let x = -BORDER; x < w.w + BORDER; x++) {
        const inside = x >= 0 && y >= 0 && x < w.w && y < w.h, src = inside ? w : b, i = inside ? y * w.w + x : b.bi(x, y);
        if (turned(src.tree[i], x, y) || turned(src.shrub[i], x, y) || turned(src.ground[i], x, y)) {
          dirty.add(floraChunkKey(x, y, this.size)); tiles[(y + BORDER) * GW + x + BORDER] = 1;
        }
      }
    }
    const touch = (x, y) => {
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const gx = x + dx + BORDER, gy = y + dy + BORDER;
        if (gx >= 0 && gy >= 0 && gx < GW && gy < GH) tiles[gy * GW + gx] = 1;
      }
    };
    const mark = (x, y) => {
      // Adjacent boardwalks, fences and snorkel ropes depend on their neighbours, and a wood's
      // edge fringe on trees up to two tiles away.
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) dirty.add(floraChunkKey(x + dx, y + dy, this.size));
      touch(x, y);
    };
    for (const f of FIELDS) {
      const a = w[f], old = s.inside[f];
      if (!a && !old) continue;
      const trail = f === 'trailDensity', scale = trail ? TRAIL_RESOLUTION : 1, width = w.w * scale;
      // Animals wear trails with nearly every step. The plants take up the wear once a game day,
      // as the ground's trail does (Terrain.updateSurface), rather than redrawing a region every
      // frame; until then the saved wear stays as last compared (see remember).
      if (trail && a && old && a.length === old.length && s.trailDay === game.day) { this.trailsWaiting = true; continue; }
      if (trail) s.trailDay = game.day;
      const touchValue = i => mark(Math.floor((i % width) / scale), Math.floor(i / width / scale));
      if (trail && a && old && a.length === old.length) { for (let i = 0; i < a.length; i++) if (a[i] !== old[i] && (a[i] > TRAIL_CLEAR || old[i] > TRAIL_CLEAR)) touchValue(i); continue; }
      // Shade changes a little every day as trees grow, but plants read it only as whether their
      // own tile is under a closed canopy (Flora.rebuild's forest floor).
      if (f === 'canopy' && a && old && a.length === old.length) {
        for (let i = 0; i < a.length; i++) if (a[i] !== old[i] && (a[i] > CLOSED_CANOPY) !== (old[i] > CLOSED_CANOPY)) {
          const x = i % w.w, y = (i / w.w) | 0;
          dirty.add(floraChunkKey(x, y, this.size)); tiles[(y + BORDER) * GW + x + BORDER] = 1;
        }
        continue;
      }
      // Deadwood ages a day at a time, and its age draws only its own tile (a log weathering, a
      // snag shortening, a stump rotting); a feature appearing or going is `feature`, below.
      // Groundcover identity, like growth, affects just its own tile. A flood
      // can remove hundreds of tufts. Only trees and shrubs seed the fringe.
      if ((f === 'featureAge' || f === 'ground') && a && old && a.length === old.length) {
        for (let i = 0; i < a.length; i++) if (a[i] !== old[i]) {
          const x = i % w.w, y = (i / w.w) | 0;
          dirty.add(floraChunkKey(x, y, this.size)); tiles[(y + BORDER) * GW + x + BORDER] = 1;
        }
        continue;
      }
      const edge = NEIGHBOUR_GROWTH[f];
      if (edge !== undefined && a && old && a.length === old.length) {
        for (let i = 0; i < a.length; i++) {
          if (a[i] === old[i]) continue;
          const now = a[i], was = old[i], x = i % w.w, y = (i / w.w) | 0;
          if ((now > edge) !== (was > edge)) { mark(x, y); continue; }
          dirty.add(floraChunkKey(x, y, this.size)); tiles[(y + BORDER) * GW + x + BORDER] = 1;
        }
        continue;
      }
      if (a && old && a.length === old.length) { for (let i = 0; i < a.length; i++) if (a[i] !== old[i]) touchValue(i); continue; }
      for (let i = 0; i < Math.max(a?.length || 0, old?.length || 0); i++) if ((a?.[i] ?? 0) !== (old?.[i] ?? 0)) touchValue(i);
    }
    const dams = damShapes(game);
    for (const [site, shape] of dams) if (s.dams?.get(site) !== shape) mark(site % w.w, Math.floor(site / w.w));
    for (const f of BORDER_FIELDS) {
      const a = b[f], old = s.outside[f];
      for (let i = 0; i < a.length; i++) if (a[i] !== old[i]) mark(i % b.W - BORDER, Math.floor(i / b.W) - BORDER);
    }
    for (const f of TILE_FIELDS) {
      const a = w[f], old = s.inside[f];
      if (!a && !old) continue;
      if (!a || !old || a.length !== old.length) { dirty.tiles = null; break; } // (all afresh)
      for (let i = 0; i < w.n; i++) if (differ(a[i], old[i])) touch(i % w.w, Math.floor(i / w.w));
    }
    return dirty;
  }
  remember(game, light) {
    const w = game.world, b = game.border;
    const s = this.saved && this.saved.world === w && this.saved.border === b ? this.saved : {
      world: w, border: b, height: w.vh.slice(), inside: {}, outside: {}
    };
    s.month = game.month; s.day = phaseDay(game.day); s.dams = damShapes(game); s.light = !!light; s.height.set(w.vh);
    const trailsWaiting = this.trailsWaiting && s === this.saved; this.trailsWaiting = false;
    for (const [fields, source, target] of [[[...FIELDS, ...TILE_FIELDS], w, s.inside], [BORDER_FIELDS, b, s.outside]]) for (const f of fields) {
      if (trailsWaiting && f === 'trailDensity') continue; // (the wear these plants were drawn with)
      const a = source[f];
      if (!a) { delete target[f]; continue; }
      if (!target[f] || target[f].length !== a.length) target[f] = a.slice();
      else target[f].set(a);
    }
    this.saved = s;
  }
}
