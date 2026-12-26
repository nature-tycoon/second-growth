// The ground: a heightmap mesh textured with the tile art, a water surface, flood water,
// diorama edges around the whole valley, the property line, and tile overlays.

import * as THREE from 'three';
import { T, BORDER, LEVEL, isWater, clamp } from '../config.js';
import { plantPhase } from '../data/plants.js';
import { extTerrain } from '../world.js';
import * as S from '../render/sprites.js';
import { withClouds } from './atmosphere.js';
import { hash2 } from '../rng.js';
export { buildAtlas } from './terrain-atlas.js';
import { noiseTexture, groundDetail, waves, floodLook, fallLook, rockIce } from './terrain-materials.js';
import { withSnowTops } from './snow.js';
import { trailSurface } from '../sim/animal-trails.js';
import { TRAIL_RESOLUTION } from '../data/animal-trails.js';
import { meadowPatch, patchColor } from './patches.js';
import { Riverbanks, bankAllowed, surfaceHeight } from './riverbanks.js';
import { PALETTES, paletteLeafColor, pastureColor } from './palettes.js';
import { WATER_FILL } from '../sim/waterline.js';
import { FALL_MIN } from '../maps/landform.js';
import { surfaceLook, bedMaterial } from './living-water.js';
import { buildWater as buildWaterMesh, flowCoords } from './water-build.js';
import { stubble } from '../sim/hay.js';
const STUBBLE = [0.88, 0.8, 0.54]; // (the colour of fresh hay stubble)

// Does a water tile have a corner the shore pass lifted out of its water (0054): one above the tile's
// fill line that no other water tile touches? (A steep creek's high side is shared with the creek above.)
// (corner and neighbour offsets as flat constants: it runs on every water tile of every repaint)
const LIFT_CORNER = [0, 0, 1, 0, 1, 1, 0, 1], LIFT_TOUCH = [0, 0, -1, 0, 0, -1, -1, -1];
function liftedCorner(w, x, y, t) {
  const L = Math.min(w.vert(x, y), w.vert(x + 1, y), w.vert(x + 1, y + 1), w.vert(x, y + 1)) + WATER_FILL[t] + 0.02;
  for (let c = 0; c < 8; c += 2) {
    const vx = x + LIFT_CORNER[c], vy = y + LIFT_CORNER[c + 1];
    if (w.vert(vx, vy) <= L) continue;
    let others = 0;
    for (let o = 0; o < 8; o += 2) {
      const tx = vx + LIFT_TOUCH[o], ty = vy + LIFT_TOUCH[o + 1];
      if ((tx !== x || ty !== y) && w.inb(tx, ty) && isWater(w.terrain[w.idx(tx, ty)])) others++;
    }
    if (!others) return true;
  }
  return false;
}

// Grass, soil and water colours come from the world’s map catalog.

const lin = v => v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
// (the tint texture stores a colour square-root encoded: clamp(v / 1.5, 0, 1), written out so it runs per tile)
const encTint = v => { const q = v / 1.5; return Math.round(Math.sqrt(q < 0 ? 0 : q > 1 ? 1 : q) * 255); };
const hexRgb = h => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
const mixRgb = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
// A ground tile's two triangles: its corners in drawing order (A C B, A D C), as offsets into
// the corner cycle A B C D, and scratch space for the corner vertex indices (repainting runs
// over every tile, so it allocates nothing per tile).
const TRI_CORNER = [0, 2, 1, 0, 3, 2], TRI_VERTS = new Int32Array(6);

// Restoration should read as richer, not just different (aesthetics s5): native groundcover's tint
// is a little deeper and more saturated than the pasture round it; invasive, exotic and weedy
// cover and bare pasture a little flatter; bare earth darker and wetter beside water.
// Reef keeps its own substrate colours (no palette); a savanna's restored grass is deepened but
// barely saturated, so it stays gold-green rather than turning lime.
const RESTORED = { value: 0.93, sat: 1.14, savannaSat: 1.05 }, DEGRADED = { sat: 0.86 }, WET_SOIL = 0.2;
const resat = (c, sat, value = 1) => { const l = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11; return c.map(v => Math.max(0, (l + (v - l) * sat) * value)); };
const degraded = p => p.invasive || p.exotic || p.weedy;

// Tint for groundcover: a meadow's color comes from what's growing in it.
function turfColor(p, month, season, catalog) {
  const pasture = pastureColor(catalog.definition.id, season, catalog.definition.look.pasture[season]);
  // The ground and blades share the same seasonal palette, with quieter ground contrast.
  if (!PALETTES[catalog.definition.id]) {
    // Preserve reef substrate colouring, where the registry includes corals and animals.
    const phase = plantPhase(p, month);
    let base = mixRgb(pasture, hexRgb(p.look.leaf), .55);
    if (p.look.type === 'tallgrass' || p.look.type === 'grass') {
      if (phase === 'late' || phase === 'fall') base = mixRgb(base, hexRgb(p.look.dry || '#c9b77e'), .3);
      if (phase === 'winter') base = mixRgb(base, [.62, .58, .44], .4);
    }
    if (phase === 'spring') base = mixRgb(base, [.72, .84, .48], .3);
    base = mixRgb(base, pasture, .25);
    return base.map((v, k) => v / [.86, .88, .8][k]);
  }
  const base = mixRgb(pasture, paletteLeafColor(p, plantPhase(p, month), catalog.definition.id), .42);
  // divide out the turf texture's own brightness
  return [base[0] / 0.86, base[1] / 0.88, base[2] / 0.8];
}

// How far water fills each kind of basin above its lowest corner, in height levels.
const FILL = WATER_FILL;
// How far (tiles) the drawn water reads the ground's heights beyond its own tiles: the bank ring
// (one), a pond's spill scan (two past it), the smoothed waterline (one more), riverbank stones.
// A height edit farther than this from every drawn water tile leaves the water mesh as it was.
const WATER_REACH = 4;
// grow area a (world tiles, inclusive) to take in b
const unite = (a, b) => { a.x0 = Math.min(a.x0, b.x0); a.y0 = Math.min(a.y0, b.y0); a.x1 = Math.max(a.x1, b.x1); a.y1 = Math.max(a.y1, b.y1); return a; };
// A waterfall's drawn ledge (buildFalls): the water runs level over the rock's top for FALL_RUN of the
// fall's tile, then falls on its arc over FALL_TRAVEL more (landing just short of the foot, where the
// tile's ramp is still under the arc: the tile grid can't hold a sheer face).
const FALL_RUN = 0.4, FALL_TRAVEL = 0.55;
// a small seeded random stream (the same rock and streaks for a fall every time it's drawn)
const hashRand = seed => { let h = (seed * 2654435761) >>> 0 || 1; return () => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return h / 4294967296; }; };
const DAM_SPILL_WIDTH = 0.85; // (of a dam edge's length: a full dam spills thinly over most of each mound across the channel)

// Height of the water surface on a tile, in scene units (null on dry land).
export function waterSurfaceY(w, x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  if (!w.inb(xi, yi)) return null;
  const i = w.idx(xi, yi), t = w.terrain[i];
  if (w.waterManaged?.[i]) {
    const level = w.waterLevel[i];
    if (!Number.isFinite(level)) return null;
    const bed = surfaceHeight((xx, yy) => w.vert(xx, yy), x, y);
    return level > bed ? level * LEVEL : null;
  }
  if (!isWater(t)) return null;
  return (Math.min(...w.corners(xi, yi)) + FILL[t]) * LEVEL;
}

export { flowCoords }; // (the current's coordinates: water-build.js, read by the flood too)

export class Terrain {
  constructor(scene, atlas) {
    this.scene = scene;
    this.atlas = atlas;
    this.time = { value: 0 };
    // which texture each tile shows, for the ground shader: slot, rotation, crisp-edged or not
    this.noise = noiseTexture();
    this.tiles = { density: { value: null }, trailVisible: { value: 1 }, soil: { value: new THREE.Color() }, tint: { value: null }, tex: { value: null }, origin: { value: new THREE.Vector2() }, size: { value: new THREE.Vector2(1, 1) }, wet: { value: 0 }, hRange: { value: new THREE.Vector2(0, 1) } };
    this.material = withClouds(groundDetail(new THREE.MeshLambertMaterial({ map: atlas.tex, vertexColors: true }), this.noise, this.tiles));
    this.rain = { value: 0 }; this.sky = { value: new THREE.Color(0.8, 0.86, 0.9) };
    this.waterMat = withClouds(surfaceLook(waves(new THREE.MeshPhongMaterial({ vertexColors: true, transparent: true, opacity: 1, shininess: 210, specular: 0x9fb4bd, depthWrite: false }), this.time, 1), this.time, this.noise, this.rain));
    // what lies under the water, darkened and lit through it: drawn first, over the same mesh (living-water.js)
    this.sunny = { value: 1 }; // (how strongly the sun throws light on the bed: scene.js)
    this.bedMat = bedMaterial(this.time, this.noise, this.sunny);
    // floodwater: silty, running downhill (see buildFlood)
    // (one even muddy sheet with a soft edge, not the river's depth tint and silt plume: terrain-materials.js)
    this.floodMat = withClouds(floodLook(waves(new THREE.MeshPhongMaterial({ vertexColors: true, transparent: true, opacity: 1, shininess: 110, specular: 0x9aaab0, depthWrite: false }), this.time, 0.45), this.time, this.noise, this.rain, this.sky));
    // falling water (waterfalls, dam spills) and the wet rock ledge a fall pours off: see buildFalls
    this.viewH = { value: 800 }; // (the view's height in CSS pixels: scene.js sets it each frame, for the mist's fade)
    this.fallMat = withClouds(fallLook(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }), this.time, this.noise, this.viewH));
    // (in a cold snap the wet rock glazes with ice and its dry tops take snow like the ground: rockIce, withSnowTops)
    this.rockMat = withClouds(withSnowTops(rockIce(new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 30, specular: 0x283032 }), this.noise), 0.8));
    this.skirtMat = withClouds(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    this.overlayMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.previewMat = this.overlayMat.clone();
    this.banks = new Riverbanks(scene);
    this.bankTerrainAt = (x, y) => this.terrainAt(x, y);
  }

  // The Fast graphics setting draws the ground with one texture pick per pixel instead of two.
  setFast(on, lite = false) {
    for (const mat of [this.waterMat, this.bedMat]) {
      const defines = mat.defines ||= {};
      if (!!defines.WATER_FAST === on) continue;
      if (on) defines.WATER_FAST = 1; else delete defines.WATER_FAST;
      mat.needsUpdate = true;
    }
    for (const mat of [this.material, this.waterMat, this.bedMat]) {
      const defines = mat.defines ||= {};
      if (!!defines.LIGHT_DETAIL === lite) continue;
      if (lite) defines.LIGHT_DETAIL = 1; else delete defines.LIGHT_DETAIL;
      mat.needsUpdate = true;
    }
    this.banks.setFast(on);
    const d = this.material.defines || (this.material.defines = {});
    if (!!d.GROUND_FAST === on) return;
    if (on) d.GROUND_FAST = 1; else delete d.GROUND_FAST;
    this.material.needsUpdate = true;
  }

  // (Re)build everything for a world.
  setWorld(world, border) {
    this.catalog = world.catalog;
    this.world = world; this.border = border; this.snowT = null;
    this.X0 = -BORDER; this.Y0 = -BORDER;
    this.TW = world.w + BORDER * 2; this.TH = world.h + BORDER * 2;
    const n = this.TW * this.TH;
    // (each tile's meadow patch, meadowPatch: fixed by where the tile is, so worked out on its first repaint)
    this.patchAt = new Array(n);
    for (const m of [this.mesh, this.water, this.falls, this.spills, this.fallRock, this.flood, this.skirt, this.line, this.overlay, this.preview]) if (m) { this.scene.remove(m); m.geometry.dispose(); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 18), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 18), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 18), 3));
    g.setAttribute('aSnow', new THREE.BufferAttribute(new Float32Array(n * 6), 1));
    g.setAttribute('aDugBank', new THREE.BufferAttribute(new Uint8Array(n * 6), 1, true));
    g.setAttribute('aShore', new THREE.BufferAttribute(new Float32Array(n * 12), 2));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 12), 2));
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.renderOrder = -2; // (first, so the water can stain it before anything stands on it: living-water.js)
    this.mesh.receiveShadow = true;
    this.scene.add(this.mesh);
    this.tint = new Float32Array(n * 3);
    this.vDugBank = new Uint8Array((this.TW + 1) * (this.TH + 1));
    this.tileData = new Uint8Array(n * 4);
    this.tiles.tex.value?.dispose();
    const dt = new THREE.DataTexture(this.tileData, this.TW, this.TH, THREE.RGBAFormat, THREE.UnsignedByteType);
    dt.magFilter = dt.minFilter = THREE.NearestFilter; dt.generateMipmaps = false; dt.flipY = false; dt.needsUpdate = true;
    this.tiles.tex.value = dt;
    this.tintData = new Uint8Array(n * 4);
    this.tiles.tint.value?.dispose();
    const tt = new THREE.DataTexture(this.tintData, this.TW, this.TH, THREE.RGBAFormat, THREE.UnsignedByteType);
    tt.magFilter = tt.minFilter = THREE.LinearFilter; tt.generateMipmaps = false; tt.flipY = false; tt.needsUpdate = true;
    this.tiles.tint.value = tt;
    const R = TRAIL_RESOLUTION;
    this.trailData = new Uint8Array(n * R * R);
    this.tiles.density.value?.dispose();
    const trails = new THREE.DataTexture(this.trailData, this.TW * R, this.TH * R, THREE.RedFormat, THREE.UnsignedByteType);
    trails.magFilter = trails.minFilter = THREE.LinearFilter; trails.generateMipmaps = false; trails.flipY = false; trails.unpackAlignment = 1; trails.needsUpdate = true;
    this.tiles.density.value = trails;
    this.tiles.soil.value.fromArray(world.catalog.definition.look.soil).convertSRGBToLinear().multiplyScalar(0.72);
    this.tiles.origin.value.set(this.X0, this.Y0); this.tiles.size.value.set(this.TW, this.TH);
    this.water = null; this.falls = null; this.spills = null; this.fallRock = null; this.flood = null; this.overlay = null; this.preview = null;
    this.wc = null; // (the water's cache: water-build.js)
    this.updateHeights();
  }

  h(x, y) { return this.world.vert(x, y) * LEVEL; }

  terrainAt(x, y) {
    const w = this.world;
    if (w.inb(x, y)) return w.terrain[w.idx(x, y)];
    const bi = this.border.bi(x, y);
    return bi < 0 ? extTerrain(w, x, y) : this.border.terrain[bi];
  }

  updateHeights() {
    const w = this.world, g = this.mesh.geometry;
    this.writeGround(0, 0, this.TW - 1, this.TH - 1);
    for (const name of ['position', 'normal']) { g.attributes[name].clearUpdateRanges(); g.attributes[name].needsUpdate = true; }
    g.computeBoundingSphere();
    this.heightRange();
    this.hv = w.hv; this.vhDrawn = w.vh.slice();
    this.buildSkirt();
    this.buildLine();
    this.buildWater(true);
    this.liftOverlay();
  }

  // Positions and normals of the ground's tiles tx0..tx1, ty0..ty1 (terrain tiles, inclusive).
  writeGround(tx0, ty0, tx1, ty1) {
    const g = this.mesh.geometry, pos = g.attributes.position.array, nor = g.attributes.normal.array;
    const vn = (x, y) => {
      const dx = (this.h(x + 1, y) - this.h(x - 1, y)) / 2, dy = (this.h(x, y + 1) - this.h(x, y - 1)) / 2;
      const l = Math.hypot(dx, 1, dy);
      return [-dx / l, 1 / l, -dy / l];
    };
    for (let ty = ty0; ty <= ty1; ty++) {
      let o = (ty * this.TW + tx0) * 18;
      for (let tx = tx0; tx <= tx1; tx++) {
        const x = tx + this.X0, y = ty + this.Y0;
        const A = [x, y], B = [x + 1, y], C = [x + 1, y + 1], D = [x, y + 1];
        for (const [vx, vy] of [A, C, B, A, D, C]) {
          pos[o] = vx; pos[o + 1] = this.h(vx, vy); pos[o + 2] = vy;
          const nn = vn(vx, vy);
          nor[o] = nn[0]; nor[o + 1] = nn[1]; nor[o + 2] = nn[2];
          o += 3;
        }
      }
    }
  }

  // the map's own height range, for shading hollows and rises (5th to 95th percentile, so one
  // tall peak or a deep river doesn't flatten everything else)
  heightRange() {
    const w = this.world, hs = [];
    for (let y = 0; y <= w.h; y += 2) for (let x = 0; x <= w.w; x += 2) hs.push(this.h(x, y)); hs.sort((a, b) => a - b);
    this.tiles.hRange.value.set(hs[Math.floor(hs.length * 0.05)], hs[Math.floor(hs.length * 0.95)] + 0.01);
  }

  // After the land is reshaped (a brush stroke, undo, a flood's cut-off), redraw only what moved:
  // the corners that changed since the last drawing (compared with a copy of the heights, so any
  // edit is caught), the ground's tiles round them (their normals read one corner further), the
  // overlay, the skirt and the dashed farm line only where the patch reaches them, and the water
  // only if it lies near enough to read those heights (WATER_REACH). Every value written is the
  // one a whole-map updateHeights writes, so the patch's edge meets the untouched land exactly.
  // holdWater: leave a needed water rebuild for later (the renderer paces it during a stroke).
  // Returns 'all' (it redrew the whole map), or { area, water }: area (world tiles, inclusive) is
  // the ground the surface repaint must cover (the changed tiles and any shore the water moved);
  // water is 'same', 'built' or 'held'.
  reshape(holdWater = false) {
    const w = this.world, vh = w.vh, old = this.vhDrawn, TW = this.TW, TH = this.TH, VW = TW + 1;
    if (!old || old.length !== vh.length || w.VW !== VW) { this.updateHeights(); return 'all'; }
    let cx0 = Infinity, cy0 = Infinity, cx1 = -1, cy1 = -1;
    for (let k = 0; k < vh.length; k++) if (vh[k] !== old[k]) {
      const cx = k % VW, cy = (k / VW) | 0;
      if (cx < cx0) cx0 = cx; if (cx > cx1) cx1 = cx; if (cy < cy0) cy0 = cy; if (cy > cy1) cy1 = cy;
    }
    const prevHv = this.hv;
    this.hv = w.hv;
    if (cx1 < 0) { // (a version bump with no height moved: what was current stays current)
      if (this.topHv === prevHv) this.topHv = this.hv;
      if (!this.waterPending && this.waterKey(true) === this.waterKeyLand) this.waterK = this.waterKey();
      return { area: null, water: 'same' };
    }
    // (no size limit: a wide box, say a stroke's shore shaped again far off, still costs less than the
    // whole map, whose water rebuild is most of it; the surface repaint sets its own limit)
    old.set(vh);
    const g = this.mesh.geometry;
    // the ground: tiles with a corner within one of a changed corner (that corner's normal reads it)
    const tx0 = Math.max(0, cx0 - 2), ty0 = Math.max(0, cy0 - 2), tx1 = Math.min(TW - 1, cx1 + 1), ty1 = Math.min(TH - 1, cy1 + 1);
    this.writeGround(tx0, ty0, tx1, ty1);
    const k0 = ty0 * TW + tx0, k1 = ty1 * TW + tx1 + 1;
    for (const name of ['position', 'normal']) {
      const attr = g.attributes[name];
      attr.addUpdateRange(k0 * 18, (k1 - k0) * 18); attr.needsUpdate = true; // (added to any not yet uploaded: three.js clears them once sent)
    }
    // (the bounds only grow, for culling: a whole recount over every vertex is most of a patch's cost)
    if (g.boundingSphere) {
      let lo = Infinity, hi = -Infinity;
      for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) { const h = vh[cy * VW + cx] * LEVEL; if (h < lo) lo = h; if (h > hi) hi = h; }
      for (const [x, z] of [[cx0, cy0], [cx1, cy0], [cx0, cy1], [cx1, cy1]]) for (const y of [lo, hi]) g.boundingSphere.expandByPoint(new THREE.Vector3(x + this.X0, y, z + this.Y0));
    }
    this.heightRange();
    // the skirt round the drawn land, and the dashed line round the farm, only where they run
    if (cx0 <= 0 || cy0 <= 0 || cx1 >= TW || cy1 >= TH) this.buildSkirt();
    {
      const fx0 = -this.X0, fy0 = -this.Y0, fx1 = fx0 + w.w, fy1 = fy0 + w.h; // (the farm's edge, in corners)
      const crossesX = c => cx0 <= c && c <= cx1 && cy1 >= fy0 && cy0 <= fy1, crossesY = c => cy0 <= c && c <= cy1 && cx1 >= fx0 && cx0 <= fx1;
      if (crossesX(fx0) || crossesX(fx1) || crossesY(fy0) || crossesY(fy1)) this.buildLine();
    }
    // the tiles touching a changed corner, in world tiles
    const area = { x0: cx0 - 1 + this.X0, y0: cy0 - 1 + this.Y0, x1: cx1 + this.X0, y1: cy1 + this.Y0 };
    this.liftOverlay(area);
    // each tile's highest corner, for updateSurface (snow lies by it): kept in step, so the ground
    // can still be repainted as a patch, unless the land's own lowest or highest tile moved
    if (this.top && this.topHv === prevHv) {
      const top = this.top;
      for (let ty = Math.max(0, cy0 - 1); ty <= Math.min(TH - 1, cy1); ty++) for (let tx = Math.max(0, cx0 - 1); tx <= Math.min(TW - 1, cx1); tx++) {
        const a = ty * VW + tx;
        top[ty * TW + tx] = Math.max(vh[a], vh[a + 1], vh[a + VW + 1], vh[a + VW]);
      }
      let lo = Infinity, hi = -Infinity;
      for (let k = 0; k < top.length; k++) { const h = top[k]; if (h < lo) lo = h; if (h > hi) hi = h; }
      if (lo === this.topLo && hi === this.topHi) this.topHv = this.hv;
    }
    // The water reads the heights only within a few tiles of itself (its bank ring, the spill
    // round a pond, the smoothed waterline, the riverbanks' stones): an edit farther from any
    // drawn water than that, with no water dug or filled, leaves it exactly as it was. Near it, the
    // water redraws only what the edit reaches (water-build.js).
    let water = 'same';
    const near = this.waterNear && this.waterK != null && (this.waterKey(true) !== this.waterKeyLand || (() => {
      const m = this.waterNear;
      for (let ty = Math.max(0, cy0 - 1 - WATER_REACH); ty <= Math.min(TH - 1, cy1 + WATER_REACH); ty++)
        for (let tx = Math.max(0, cx0 - 1 - WATER_REACH); tx <= Math.min(TW - 1, cx1 + WATER_REACH); tx++) if (m[ty * TW + tx]) return true;
      return false;
    })());
    // (a rebuild held earlier in the stroke stays owed, though this sample is far from the water)
    if (!this.waterNear || near || this.waterPending) {
      if (holdWater) { water = 'held'; this.waterPending = true; }
      else { this.buildWater(); water = 'built'; if (this.shoreMoved) unite(area, this.shoreMoved); }
    } else this.waterK = this.waterKey();
    return { area, water };
  }

  // Reshaped ground moves the overlay with it, in place: the mesh, its colours and whether it shows
  // all stay, so an overlay that's on stays on through a Raise or Lower drag. (It was thrown away
  // here and only made again on the scene's next overlay refresh, up to 800 ms later, so it blinked
  // off after every stroke.) Same vertex order as quadMesh.
  liftOverlay(area = null) {
    const o = this.overlay;
    if (!o) return;
    const w = this.world, pos = o.geometry.attributes.position.array;
    const x0 = area ? Math.max(0, area.x0) : 0, y0 = area ? Math.max(0, area.y0) : 0;
    const x1 = area ? Math.min(w.w - 1, area.x1) : w.w - 1, y1 = area ? Math.min(w.h - 1, area.y1) : w.h - 1;
    for (let y = y0; y <= y1; y++) {
      let k = (y * w.w + x0) * 18 + 1;
      for (let x = x0; x <= x1; x++)
        for (const [vx, vy] of [[x, y], [x + 1, y + 1], [x + 1, y], [x, y], [x, y + 1], [x + 1, y + 1]]) { pos[k] = this.h(vx, vy) + 0.03; k += 3; }
    }
    o.geometry.attributes.position.needsUpdate = true;
    if (!area) o.geometry.computeBoundingSphere();
  }

  // Textures and colors: what's on each tile this season.
  // With `area` ({ x0, y0, x1, y1 }, world tiles, inclusive) only that patch is repainted and sent
  // to the graphics chip, for brush strokes: a whole-map repaint uploads about 3 MB, several
  // times a second while painting, which older built-in graphics can't keep up with. Anything
  // that changes the whole map (a new month, reshaped land, another world) repaints everything.
  updateSurface(game, area = null) {
    const w = this.world, B = this.border, g = this.mesh.geometry;
    const uv = g.attributes.uv.array, col = g.attributes.color.array;
    const month = game.month, season = game.season;
    const tint = this.tint;
    // These textures share a neutral base. Restore their colours in the filtered
    // tint, in linear RGB, so high contrast edges blend even on Fast.
    const turf = new THREE.Color(S.TURF_BASE);
    const relative = base => {
      const c = new THREE.Color(base);
      c.r /= turf.r; c.g /= turf.g; c.b /= turf.b;
      return c;
    };
    const litter = relative(game.catalog.definition.look.litter || S.DUFF_BASE);
    const bed = relative(S.BED_BASE);
    const rubble = game.catalog.definition.look.underwater ? relative(S.GRAVEL_BASE) : null;
    const TW = this.TW, TH = this.TH, VW = TW + 1;
    // how readily each tile holds snow: open high ground most, under trees less, water not at all
    const snowT = this.snowT || (this.snowT = new Float32Array(this.TW * this.TH));
    // a patch: its tiles plus two around them (shade and canopy reach that far), and a ring
    // more for the shared corners that blend them into their neighbours
    let span = null;
    if (area && this.paintedSeason === season && this.paintedMonth === month && this.topHv === this.hv && this.top && this.vCol) {
      const m = 2, tx0 = Math.max(0, area.x0 - this.X0 - m), ty0 = Math.max(0, area.y0 - this.Y0 - m);
      const tx1 = Math.min(TW - 1, area.x1 - this.X0 + m), ty1 = Math.min(TH - 1, area.y1 - this.Y0 + m);
      // (a big patch costs about as much as the whole map, so just do that)
      if (tx1 >= tx0 && ty1 >= ty0 && (tx1 - tx0 + 1) * (ty1 - ty0 + 1) < TW * TH * 0.35) span = { tx0, ty0, tx1, ty1 };
    }
    const T0 = span ? span : { tx0: 0, ty0: 0, tx1: TW - 1, ty1: TH - 1 };
    const C0 = span ? { cx0: T0.tx0, cy0: T0.ty0, cx1: T0.tx1 + 1, cy1: T0.ty1 + 1 } : { cx0: 0, cy0: 0, cx1: TW, cy1: TH };
    const R0 = span ? { tx0: Math.max(0, T0.tx0 - 1), ty0: Math.max(0, T0.ty0 - 1), tx1: Math.min(TW - 1, T0.tx1 + 1), ty1: Math.min(TH - 1, T0.ty1 + 1) } : T0;
    if (!span) { this.refreshWaterQuality(); this.paintedSeason = season; this.paintedMonth = month; }
    this.lastPaint = span ? (R0.tx1 - R0.tx0 + 1) * (R0.ty1 - R0.ty0 + 1) : TW * TH;
    // each tile's highest corner, kept until the land is reshaped
    if (this.topHv !== this.hv || !this.top) {
      const top = this.top = new Float32Array(this.TW * this.TH);
      let lo = Infinity, hi = -Infinity;
      for (let ty = 0; ty < this.TH; ty++) for (let tx = 0; tx < this.TW; tx++) {
        const x = tx + this.X0, y = ty + this.Y0;
        const h = Math.max(w.vert(x, y), w.vert(x + 1, y), w.vert(x + 1, y + 1), w.vert(x, y + 1));
        top[ty * this.TW + tx] = h; if (h < lo) lo = h; if (h > hi) hi = h;
      }
      this.topLo = lo; this.topHi = hi; this.topHv = this.hv;
    }
    const top = this.top, hLo = this.topLo, hHi = this.topHi;
    // (this runs on every tile at every repaint, part a day on slow laptops: the map's definition is
    // looked up once, not per tile, and the colour kept in three numbers, not a new array per step.
    // Each step is the same arithmetic as mixRgb, in the same order, so the ground paints the same to
    // the bit: checked against the per-tile arrays it replaced on every map, seasons and years in,
    // 2026-12-15. Keep that if you edit it: no reordered sums or products.)
    const def = game.catalog.definition, look = def.look, plants = game.catalog.plants;
    const litterLook = look.litter, moss = look.borderMoss, underwater = look.underwater;
    const mudC = look.mud, soilC = look.soil;
    const turfCache = new Map(), atlasAt = [];
    // grassland of any kind shares one texture, tinted by what grows there
    const pasture = pastureColor(def.id, season, look.pasture[season]).map((v, q) => v / [0.86, 0.88, 0.8][q]);
    const barePasture = PALETTES[def.id] ? resat(pasture, DEGRADED.sat) : pasture; // (grazed-out pasture, nothing native in it)
    const pr = pasture[0], pg = pasture[1], pb = pasture[2];
    const sandTrail = def.sandBed ? pastureColor(def.id, season, look.pasture[season]).map(v => v * 1.04) : null; // (a snorkel trail is just marked with buoys over the sand)
    const mossBed = moss ? moss.map(v => v * 0.8) : null;
    const gravelKind = def.hardpan && !def.sandBed ? 255 : look.sand ? 150 : 200; // (earth, sand, stones)
    const X0 = this.X0, Y0 = this.Y0, atlas = this.atlas, td = this.tileData, tintData = this.tintData;
    const terrain = w.terrain, variant = w.variant, canopyA = w.canopy, groundA = w.ground, groundGA = w.groundG;
    const treeA = w.tree, treeGA = w.treeG, shrubA = w.shrub, shrubGA = w.shrubG, patchAt = this.patchAt;
    const R = TRAIL_RESOLUTION, width = TW * R, sourceWidth = w.w * R, trailData = this.trailData, density = w.trailDensity;
    for (let ty = T0.ty0; ty <= T0.ty1; ty++) for (let tx = T0.tx0; tx <= T0.tx1; tx++) {
      const x = tx + X0, y = ty + Y0, k = ty * TW + tx;
      const inside = w.inb(x, y);
      const i = inside ? w.idx(x, y) : -1;
      const bi = inside ? -1 : B.bi(x, y);
      const t = inside ? terrain[i] : (bi >= 0 ? B.terrain[bi] : extTerrain(w, x, y));
      const v = inside ? variant[i] : ((x * 7 + y * 13) & 3);
      const water = isWater(t);
      let tex = t, cr = 1, cg = 1, cb = 1;
      // how much bare earth shows, for the close-up soil the shader paints, whether it's mud, and what
      // kind of ground: gravel is crusted hardpan on Serengeti, sand where the map says so, and stones
      // elsewhere (the reef's rubble too)
      let bare = t === T.SOIL || t === T.MUD || t === T.FIELD || t === T.GRAVEL ? 1 : 0;
      // (a water tile whose outer corner stands out of the water, where the shore cuts across it
      // (0054): its bed shows there, so it's drawn as the wet mud of a shore, not a square of pond bed)
      const shore = inside && water && t !== T.RIVER && liftedCorner(w, x, y, t);
      const mud = t === T.MUD || shore;
      if (shore) bare = 1;
      const kind = t !== T.GRAVEL ? 255 : gravelKind;
      if (shore) { tex = S.TURF; cr = mudC[0]; cg = mudC[1]; cb = mudC[2]; }
      else if (t === T.MARSH) { tex = S.TURF; cr = 0.52; cg = 0.58; cb = 0.42; }
      else if (t === T.TRAIL && def.sandBed) { tex = S.TURF; cr = sandTrail[0]; cg = sandTrail[1]; cb = sandTrail[2]; }
      // pond beds share the marsh's soft texture (just darker), so the two blend at their edges
      else if (t === T.POND) { tex = S.TURF; cr = 0.4; cg = 0.44; cb = 0.34; }
      // (the creek beyond the fence, outsideCreek: on a mossy forest floor its bed is moss too, as a
      // forest stream's stones are; where the farm's bank stays natural beside it, the bed out of the
      // water showed as bare brown earth)
      else if (!inside && t === T.CREEK && moss) { tex = S.TURF; cr = mossBed[0]; cg = mossBed[1]; cb = mossBed[2]; bare = 0; }
      else if (water) { tex = S.BED; cr = 0.7; cg = 0.66; cb = 0.58; }
      else {
        const canopy = inside ? canopyA[i] : 0;
        const gid = inside ? groundA[i] : (bi >= 0 ? B.ground[bi] : 0);
        const gg = inside ? groundGA[i] : 1;
        if (tex === T.PASTURE) { tex = S.TURF; const c = gid ? pasture : barePasture; cr = c[0]; cg = c[1]; cb = c[2]; }
        else if (tex === T.SOIL) { tex = S.TURF; cr = soilC[0]; cg = soilC[1]; cb = soilC[2]; }
        else if (tex === T.MUD) { tex = S.TURF; cr = mudC[0]; cg = mudC[1]; cb = mudC[2]; }
        if (gid && gg > 0.12 && t !== T.TRAIL) {
          const p = plants[gid];
          // (look.litter, the open ground round them, is its own colour: sprites.js; only where they
          // grow thick, so a patch frays into the grass round it instead of ending in a stamped edge)
          if ((p.look.type === 'fern' || p.look.type === 'skunk') && (!litterLook || gg > 0.3)) { tex = T.DUFF; if (litterLook) { cr = 1; cg = 1; cb = 1; } }
          else if (tex !== T.DUFF) {
            let tc = turfCache.get(gid);
            if (!tc) {
              tc = turfColor(p, month, season, game.catalog);
              if (PALETTES[def.id]) tc = degraded(p) ? resat(tc, DEGRADED.sat) : resat(tc, def.savanna ? RESTORED.savannaSat : RESTORED.sat, RESTORED.value);
              turfCache.set(gid, tc);
            }
            const f = clamp((gg - 0.12) * 2, 0, 1);
            bare *= 1 - f;
            if (p.layer === 0 && !p.aquatic) tc = patchColor(tc, patchAt[k] || (patchAt[k] = meadowPatch(x + 0.5, y + 0.5)), 1); // (the same patches as the tufts on it)
            if (tex === S.TURF) { cr = pr + (tc[0] - pr) * f; cg = pg + (tc[1] - pg) * f; cb = pb + (tc[2] - pb) * f; }
            else if (gg > 0.35) { tex = S.TURF; cr = pr + (tc[0] - pr) * f; cg = pg + (tc[1] - pg) * f; cb = pb + (tc[2] - pb) * f; }
            else { cr = 1 + (0.85 - 1) * f; cg = 1 + (1 - 1) * f; cb = 1 + (0.8 - 1) * f; }
          }
        }
        // the old forest round a farm (border tiles with a fern floor): moss and needles, where bare
        // duff between the trunks read as thin, cut woods (look.borderMoss, PNW)
        if (!inside && moss && gid && plants[gid].look.type === 'fern') { tex = S.TURF; cr = moss[0]; cg = moss[1]; cb = moss[2]; bare = 0; }
        // under a closing canopy the ground fades into shaded forest floor
        if (canopy > 0.3 && t !== T.ROAD && t !== T.GRAVEL && t !== T.TRAIL) {
          if (canopy > 0.6 && (tex === T.FIELD || tex === T.SOIL)) tex = S.TURF;
          const f = clamp((canopy - 0.3) * 1.2, 0, 0.7);
          cr = cr + (0.5 - cr) * f; cg = cg + (0.45 - cg) * f; cb = cb + (0.33 - cb) * f;
          bare *= 1 - f;
        }
        // a little soft shade where trunks and shrubs meet the ground, so they sit in the land
        const tid2 = inside ? treeA[i] : (bi >= 0 ? B.tree[bi] : 0), sid2 = inside ? shrubA[i] : (bi >= 0 ? B.shrub[bi] : 0);
        const tg = inside ? treeGA[i] : 0.9, sg = inside ? shrubGA[i] : 0.9;
        if (tid2 && tg > 0.25) { const s = 1 - 0.14 * Math.min(1, tg); cr *= s; cg *= s; cb *= s; }
        else if (sid2 && sg > 0.3) { const s = 1 - 0.08 * Math.min(1, sg); cr *= s; cg *= s; cb *= s; }
        // ground the player can't work yet (the suburb's other yards) is washed out toward grey
        if (inside && def.locked?.(game, i)) {
          const l = (cr * 0.3 + cg * 0.59 + cb * 0.11) * 1.08, lb = l * 0.96;
          cr = cr + (l - cr) * 0.55; cg = cg + (l - cg) * 0.55; cb = cb + (lb - cb) * 0.55;
        }
        if (inside && (w.marks[i] & 1)) { cr = cr + (1 - cr) * 0.24; cg = cg + (1 - cg) * 0.24; cb = cb + (0.96 - cb) * 0.24; } // (a snorkel trail: just a faint line on the seabed under the buoys)
        if (inside && look.groundTint) { const c = look.groundTint(w, i, [cr, cg, cb]); if (c) { cr = c[0]; cg = c[1]; cb = c[2]; } } // (Sumatra: dark peat showing through)
        // (bare earth by water is darker, damp: the shore's mud grading into the bank)
        // (only the tiles touching water: a ground patch repaints one tile beyond what changed, so a
        // wider band could lag behind a dug pond until the next whole repaint)
        if (inside && bare > 0.3 && w.distWater[i] <= 1 && !underwater) { const s = 1 - WET_SOIL * bare; cr *= s; cg *= s; cb *= s; }
        if (inside && w.hayDay && gid && gg > 0.12) { // (cut for hay: pale stubble, sim/hay.js)
          const f = stubble(w, i, game.day);
          if (f) { const m = 0.7 * f; cr = cr + (STUBBLE[0] - cr) * m; cg = cg + (STUBBLE[1] - cg) * m; cb = cb + (STUBBLE[2] - cb) * m; }
        }
        if (inside && w.scorch[i] > 0) {
          const f = clamp(w.scorch[i] / 160, 0, 1) * 0.7;
          cr = cr + (0.22 - cr) * f; cg = cg + (0.2 - cg) * f; cb = cb + (0.18 - cb) * f; bare = Math.max(bare, f);
        }
      }
      {
        const canopyS = inside ? canopyA[i] : (bi >= 0 && B.tree?.[bi] ? 0.7 : 0.2);
        const elev = (top[k] - hLo) / Math.max(0.01, hHi - hLo);
        snowT[k] = water ? 0 : (1 - canopyS * 0.55) * (0.75 + elev * 0.55);
      }
      // a map can colour the land beyond its edge itself (Chinandega's volcano: ash, not grass)
      const own = !inside && !water && look.borderTint ? look.borderTint(x, y, [cr, cg, cb]) : null;
      if (own) { cr = own[0]; cg = own[1]; cb = own[2]; }
      const b = 0.95 + hash2(x, y, 5) * 0.1;
      const dim = inside || own ? 1 : 0.8;
      const k3 = k * 3, k4 = k * 4;
      tint[k3] = lin(cr * b * dim); tint[k3 + 1] = lin(cg * b * dim); tint[k3 + 2] = lin(cb * b * dim);
      const base = tex === T.DUFF ? litter : tex === S.BED ? bed : tex === T.GRAVEL ? rubble : null;
      if (base) {
        tint[k3] *= base.r; tint[k3 + 1] *= base.g; tint[k3 + 2] *= base.b;
      }
      // (the tint texture: the colour as stored, square-root encoded)
      tintData[k4] = encTint(tint[k3]); tintData[k4 + 1] = encTint(tint[k3 + 1]); tintData[k4 + 2] = encTint(tint[k3 + 2]);
      // UVs, rotated per tile so repeats don't line up
      const ak = tex * 64 + v; // (season is fixed for the whole pass)
      let at = atlasAt[ak];
      if (!at) {
        const key = atlas.uv[`${tex}|${season}|${v}`] ? `${tex}|${season}|${v}` : `${T.PASTURE}|${season}|0`;
        const r = atlas.uv[key], cell = new Float32Array(12), rot = v & 3;
        // (corners 0-3 of the atlas cell are (r0,r1) (r2,r1) (r2,r3) (r0,r3); the tile's six vertices
        // take corners A C B A D C, rotated by the variant: the same for every tile of one key)
        for (let j = 0; j < 6; j++) {
          const q = (rot + TRI_CORNER[j]) & 3;
          cell[j * 2] = q === 0 || q === 3 ? r[0] : r[2]; cell[j * 2 + 1] = q < 2 ? r[1] : r[3];
        }
        at = atlasAt[ak] = { uv: cell, slot: atlas.slot[key] };
      }
      const crisp = t === T.ROAD || t === T.TRAIL || t === T.FIELD;
      // Filter this mask with the colour. Only textures with the same neutral base blend.
      tintData[k4 + 3] = !crisp && (tex === S.TURF || base) ? 255 : 0;
      const trail = inside && trailSurface(w, i);
      td[k4] = at.slot; td[k4 + 1] = (t === T.FIELD ? 0 : (v & 3) * 64) + Math.round(bare * 31) + (mud ? 32 : 0); // plowed furrows all run the same way; low bits: bare earth, mud
      td[k4 + 2] = crisp ? 0 : kind; td[k4 + 3] = trail ? 255 : 0;
      const cell = at.uv, o = k * 12;
      for (let j = 0; j < 12; j++) uv[o + j] = cell[j];
      // the trail wear on the tile, at the trail texture's finer grain
      if (trail) for (let dy = 0; dy < R; dy++) {
        const target = (ty * R + dy) * width + tx * R, source = (y * R + dy) * sourceWidth + x * R;
        for (let dx = 0; dx < R; dx++) trailData[target + dx] = Math.round(Math.min(1, (density ? density[source + dx] : 0) || 0) * 255);
      } else for (let dy = 0; dy < R; dy++) {
        const target = (ty * R + dy) * width + tx * R;
        for (let dx = 0; dx < R; dx++) trailData[target + dx] = 0;
      }
    }
    // blend colors at shared corners so neighbouring tiles fade into each other: each corner
    // averages the (up to four) tiles that meet there, worked out once for the whole map
    const vc = this.vCol && this.vCol.length === VW * (TH + 1) * 3 ? this.vCol : (this.vCol = new Float32Array(VW * (TH + 1) * 3));
    const bank = this.vDugBank;
    const vs = this.vSnow && this.vSnow.length === VW * (TH + 1) ? this.vSnow : (this.vSnow = new Float32Array(VW * (TH + 1)));
    // (whether each tile round these corners is a dug creek, looked up once a tile rather than once
    // for each of its four corners)
    const dugBed = w.dugBed, dugT = this.dugT && this.dugT.length === TW * TH ? this.dugT : (this.dugT = new Uint8Array(TW * TH));
    for (let ty = Math.max(0, C0.cy0 - 1); ty <= Math.min(TH - 1, C0.cy1); ty++) for (let tx = Math.max(0, C0.cx0 - 1); tx <= Math.min(TW - 1, C0.cx1); tx++) {
      const x = tx + X0, y = ty + Y0;
      dugT[ty * TW + tx] = w.inb(x, y) && terrain[y * w.w + x] === T.CREEK && Number.isFinite(dugBed[y * w.w + x]) ? 1 : 0;
    }
    for (let cy = C0.cy0; cy <= C0.cy1; cy++) for (let cx = C0.cx0; cx <= C0.cx1; cx++) {
      let r = 0, gg = 0, bb = 0, n = 0, sv = 0, dry = true, dug = 0;
      for (let dy = -1; dy <= 0; dy++) for (let dx = -1; dx <= 0; dx++) {
        const tx = cx + dx, ty = cy + dy;
        if (tx < 0 || ty < 0 || tx >= TW || ty >= TH) continue;
        const k = ty * TW + tx;
        r += tint[k * 3]; gg += tint[k * 3 + 1]; bb += tint[k * 3 + 2]; n++;
        dug += dugT[k];
        const s = snowT[k];
        sv += s; if (s === 0) dry = false;
      }
      const o = (cy * VW + cx) * 3;
      vc[o] = r / n; vc[o + 1] = gg / n; vc[o + 2] = bb / n;
      // Shared coverage across bed and bank, even where a plowed field keeps its straight furrows.
      bank[cy * VW + cx] = dug * 63;
      vs[cy * VW + cx] = dry ? sv / n : sv / n * 0.5; // (snow thins out where it meets water)
    }
    const dugBank = g.attributes.aDugBank.array;
    const sa = g.attributes.aSnow.array, shore = g.attributes.aShore.array, shoreV = this.shoreVertices;
    for (let ty = R0.ty0; ty <= R0.ty1; ty++) for (let tx = R0.tx0; tx <= R0.tx1; tx++) {
      const k = ty * TW + tx;
      const a = ty * VW + tx, b = a + 1, c = a + VW + 1, d = a + VW;
      // keep a little of the tile's own color so edges stay readable
      const r0 = tint[k * 3], g0 = tint[k * 3 + 1], b0 = tint[k * 3 + 2];
      // crisp surfaces (a one-tile driveway, a trail) keep their own colour instead of taking on the lawn's
      const crisp = td[k * 4 + 2] === 0;
      const o = k * 18;
      const corner = TRI_VERTS; corner[0] = corner[3] = a; corner[1] = corner[5] = c; corner[2] = b; corner[4] = d;
      if (crisp) for (let j = 0; j < 18; j += 3) { col[o + j] = r0; col[o + j + 1] = g0; col[o + j + 2] = b0; }
      else {
        const r8 = r0 * 0.08, g8 = g0 * 0.08, b8 = b0 * 0.08;
        for (let j = 0; j < 6; j++) {
          const v = corner[j] * 3, at = o + j * 3;
          col[at] = vc[v] * 0.92 + r8; col[at + 1] = vc[v + 1] * 0.92 + g8; col[at + 2] = vc[v + 2] * 0.92 + b8;
        }
      }
      // snow affinity, blended at corners like the colours so its edges fade too
      const so = k * 6;
      sa[so] = vs[a]; sa[so + 1] = vs[c]; sa[so + 2] = vs[b]; sa[so + 3] = vs[a]; sa[so + 4] = vs[d]; sa[so + 5] = vs[c];
      const eligible = !underwater && bankAllowed(w, B, this.bankTerrainAt, tx + X0, ty + Y0);
      const field = crisp && this.terrainAt(tx + X0, ty + Y0) === T.FIELD;
      const so2 = k * 12;
      for (let j = 0; j < 6; j++) {
        const v = corner[j];
        dugBank[so + j] = eligible || field ? bank[v] : 0;
        shore[so2 + j * 2] = eligible ? shoreV[v * 2] : 0;
        shore[so2 + j * 2 + 1] = eligible ? shoreV[v * 2 + 1] : 0;
      }
    }
    // Three keeps the last published arrays on the GPU. Stage a day's rows in the
    // existing CPU arrays, then upload all rows together, including trails and tint.
    if (area?.dailyBand && !area.lastBand && span) return;
    this.banks.refresh(game.month);
    this.tiles.density.value.needsUpdate = true;
    // (the tile textures are small, 70 KB each, so they always go up whole)
    this.tiles.tex.value.needsUpdate = true; this.tiles.tint.value.needsUpdate = true;
    // send up only the rows the patch covers (tiles are stored row by row)
    const k0 = R0.ty0 * TW + R0.tx0, k1 = R0.ty1 * TW + R0.tx1 + 1;
    for (const [name, per] of [['color', 18], ['aSnow', 6], ['aShore', 12], ['aDugBank', 6], ['uv', 12]]) {
      const attr = g.attributes[name];
      attr.clearUpdateRanges();
      if (span && !area.dailyBand) attr.addUpdateRange(k0 * per, (k1 - k0) * per);
      attr.needsUpdate = true;
    }
  }

  // A new day's repaint as bands of rows, for the renderer to paint one a frame: a whole-map
  // repaint is a noticeable pause on older laptops, and a day's growth barely changes a band
  // before the next one follows. Each band is a patch repaint working from today's month and
  // season, so once all are done the ground matches a whole-map repaint exactly; a new month or
  // season goes in bands too, published together on the last frame. null when
  // it must all go at once: reshaped land, or nothing painted yet in this world.
  dayBands(game, count = 4) {
    if (this.topHv !== this.hv || !this.top || !this.vCol) return null;
    this.refreshWaterQuality(); // (otherwise only a whole-map repaint refreshes these)
    this.paintedSeason = game.season; this.paintedMonth = game.month;
    const rows = Math.ceil(this.TH / count), bands = [];
    for (let ty = 0; ty < this.TH; ty += rows) {
      bands.push({ dailyBand: true, lastBand: ty + rows >= this.TH, x0: this.X0, y0: this.Y0 + ty, x1: this.X0 + this.TW - 1, y1: this.Y0 + Math.min(this.TH, ty + rows) - 1 });
    }
    return bands;
  }

  quadMesh(tiles, lift, material, colorFn, alpha = false) {
    const n = tiles.length;
    const pos = new Float32Array(n * 18), col = new Float32Array(n * 6 * (alpha ? 4 : 3)), nor = new Float32Array(n * 18);
    let o = 0, oc = 0;
    const cs = alpha ? 4 : 3;
    for (const [x, y, hTop] of tiles) {
      const c0 = colorFn(x, y);
      const c = [lin(c0[0]), lin(c0[1]), lin(c0[2]), c0[3]];
      for (const [vx, vy] of [[x, y], [x + 1, y + 1], [x + 1, y], [x, y], [x, y + 1], [x + 1, y + 1]]) {
        pos[o] = vx; pos[o + 1] = (hTop != null ? hTop : this.h(vx, vy)) + lift; pos[o + 2] = vy;
        nor[o + 1] = 1;
        o += 3;
        for (let q = 0; q < cs; q++) col[oc + q] = c[q];
        oc += cs;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, cs));
    return new THREE.Mesh(g, material);
  }

  // Water lies level in its basin and spills a tile onto the banks; wherever the ground rises
  // above it, the ground hides it. So shorelines follow the land's contours instead of tile edges.
  // The water and flood meshes only change when the water does (dug ponds, a beaver dam, a flood,
  // reshaped ground), so each new day checks a cheap fingerprint before rebuilding them.
  // land: leave out the heights' version (Terrain.reshape asks whether anything else changed)
  waterKey(land = false) {
    const w = this.world, t = w.terrain;
    let h = land ? 0 : (w.hv | 0) >>> 0;
    for (let i = 0; i < w.n; i++) {
      if (isWater(t[i])) h = Math.imul(h ^ (i * 16 + t[i]), 16777619) >>> 0;
      if (w.waterManaged?.[i] && Number.isFinite(w.waterLevel[i])) h = Math.imul(h ^ (i * 113 + Math.round(w.waterLevel[i] * 100)), 16777619) >>> 0;
    }
    // (a dam starting or stopping spilling, or raised, redraws its spill)
    for (const d of w.damSpills || []) h = Math.imul(h ^ (d.site * 7 + Math.round(d.crest * 100) * 131071 + d.edges.length), 16777619) >>> 0;
    return h;
  }
  floodKey() {
    const w = this.world, f = w.flood;
    let h = (2166136261 ^ (this.waterK | 0)) >>> 0; // (it lies on the water's surface where they meet)
    for (let i = 0; i < w.n; i++) if (f[i]) h = Math.imul(h ^ i, 16777619) >>> 0;
    return h;
  }
  refreshWater() { if (this.waterKey() !== this.waterK) this.buildWater(); }
  refreshFlood() { if (this.floodKey() !== this.floodK) this.buildFlood(); }

  buildWater(whole = false) {
    this.waterK = this.waterKey(); this.waterKeyLand = this.waterKey(true); this.waterPending = false;
    buildWaterMesh(this, whole);
  }

  // Waterfalls (landform.js creekFalls): over each tile where the creek's sheet drops FALL_MIN or
  // more, the water runs over a rock ledge and pours off its brow into the pool at the tile's foot.
  // The tile grid can't hold a sheer face (the ground under a fall is a steep ramp), so the ledge is
  // drawn: a slab of dark rock standing on the ramp, its top under the water at the lip level for
  // FALL_RUN of the tile, then a face curving down behind the falling sheet, and wings reaching into
  // the banks either side that taper into the ground (fallRock, one opaque mesh). The water leaves the
  // brow and falls on a t^2 arc over FALL_TRAVEL of the tile; it thins as it falls and tears into
  // white streaks, foam boils out round where it lands, and a little mist hangs over the pool
  // (fallMesh: one mesh for all of them, fallLook's material). None where there are none.
  // A full beaver dam's spill is the same falling water, thinner, without rock or mist (`spills`):
  // over the crest of each mound across the channel and down its downstream face (damSpill).
  buildFalls(tiles, tileDrop, wet, vLevel, vColor, vertexFlow) {
    for (const m of [this.falls, this.spills, this.fallRock]) if (m) { this.scene.remove(m); m.geometry.dispose(); }
    this.falls = this.spills = this.fallRock = null;
    const TW = this.TW, X0 = this.X0, Y0 = this.Y0, w = this.world, strips = [], spills = [];
    // a strip: its lip's two ends [x, z, level] (a), the points under them at its foot (b), and how it falls
    for (const k of tiles) if (wet[k] && tileDrop[k] >= FALL_MIN) {
      const x = (k % TW) + X0, y = Math.floor(k / TW) + Y0;
      if (!w.inb(x, y)) continue; // (the creek beyond the fence, outsideCreek, comes down the foothills as white cascade water, not a ledge a tile)
      const c = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]], L = c.map(([vx, vy]) => vLevel(vx, vy));
      // the lip: the tile's edge with the highest water; the foot the edge opposite it
      let lip = 0, best = -Infinity;
      for (let e = 0; e < 4; e++) { const m = L[e] + L[(e + 1) % 4]; if (m > best) { best = m; lip = e; } }
      const a0 = lip, a1 = (lip + 1) % 4, b0 = (lip + 3) % 4, b1 = (lip + 2) % 4; // (a0-a1 the lip, b0 under a0, b1 under a1)
      const at = e => [c[e][0], c[e][1], L[e]];
      strips.push({ a: [at(a0), at(a1)], b: [at(b0), at(b1)], ground: [w.vert(...c[a0]), w.vert(...c[a1])], run: FALL_RUN, travel: FALL_TRAVEL, edge: 0.1, thick: 1, foam: 0.6, mist: true, seed: k, colour: [vColor(...c[a0]), vColor(...c[a1])] });
    }
    for (const d of w.damSpills || []) this.damSpill(d, spills, vColor);
    this.falls = this.fallMesh(strips); this.spills = this.fallMesh(spills); this.fallRock = this.ledge(strips);
  }
  // One mesh of falling water (null for none): each strip's sheet, its foam, its mist.
  fallMesh(strips) {
    if (!strips.length) return null;
    const R = 10, C = 5, pos = [], col = [], nor = [], fall = [], idx = [], sheet = [];
    const put = (p, n, cc, f) => { pos.push(...p); nor.push(...n); col.push(lin(cc[0]), lin(cc[1]), lin(cc[2])); fall.push(...f); return pos.length / 3 - 1; };
    for (const s of strips) {
      const rnd = hashRand(s.seed ?? 7);
      const P = (u, t) => this.fallPoint(s, u, t), drop = (s.a[0][2] + s.a[1][2] - s.b[0][2] - s.b[1][2]) / 2;
      // the sheet: rows down it (two over the ledge top, then R falling), columns across; thick in the
      // middle and at the lip, thinning toward its ragged edges and as it falls
      const rows = [0, s.run * 0.5, ...Array.from({ length: R + 1 }, (_, r) => s.run + s.travel * (r / R))].filter((t, i, a) => i === 0 || t > a[i - 1] + 1e-6);
      const colT = Array.from({ length: C + 1 }, () => 0.75 + rnd() * 0.25), base = pos.length / 3;
      rows.forEach((t, r) => {
        const tau = Math.max(0, (t - s.run) / (s.travel || 1));
        for (let ci = 0; ci <= C; ci++) {
          const u = s.edge + (1 - 2 * s.edge) * ci / C, mid = 1 - Math.abs(ci / C - 0.5) * 2;
          const th = s.thick * colT[ci] * (0.35 + 0.65 * Math.min(1, mid * 2.2)) * (1 - 0.6 * tau);
          put(P(u, t), [0, 1, 0], s.colour[ci < C / 2 ? 0 : 1], [ci / C, t * (1 + drop * LEVEL * 2), th, 0]);
        }
        if (r) for (let ci = 0; ci < C; ci++) { const b = base + (r - 1) * (C + 1) + ci, n = b + C + 1; sheet.push(b, n, b + 1, b + 1, n, n + 1); }
      });
      idx.push(...sheet.splice(0));
      // foam: a disc on the water where it lands, boiling outward
      if (s.foam) {
        const land = P(0.5, s.run + s.travel), RAD = s.foam, RS = 12, rings = [0, 0.35, 0.7, 1];
        const dx = s.b[0][0] - s.a[0][0], dz = s.b[0][1] - s.a[0][1], l = Math.hypot(dx, dz) || 1; // (downstream: the disc sits a little past where it lands)
        const cx = land[0] + dx / l * RAD * 0.35, cz = land[2] + dz / l * RAD * 0.35, fb = pos.length / 3;
        // (on the drawn water there: a pond's surface can stand over the foot's own level)
        const wa = this.waterAt?.(cx, cz), fy = Math.max(Math.max(s.b[0][2], s.b[1][2]) * LEVEL, Number.isFinite(wa) ? wa : -Infinity) + 0.012;
        rings.forEach((rr, ri) => {
          for (let q = 0; q <= RS; q++) {
            const ang = q / RS * Math.PI * 2;
            put([cx + Math.cos(ang) * rr * RAD, fy, cz + Math.sin(ang) * rr * RAD], [0, 1, 0], s.colour[0], [rr, q / RS, s.thick, 1]);
          }
          if (ri) for (let q = 0; q < RS; q++) { const b = fb + (ri - 1) * (RS + 1) + q, n = b + RS + 1; idx.push(b, n, b + 1, b + 1, n, n + 1); }
        });
      }
      // mist: a few soft puffs over the pool, drawn after the water they hang over
      if (s.mist) {
        const fy = Math.max(s.b[0][2], s.b[1][2]) * LEVEL;
        for (let m = 0; m < 4; m++) {
          const at = P(0.2 + 0.6 * rnd(), s.run + s.travel * (0.85 + 0.25 * rnd())), size = 0.28 + 0.22 * rnd(), ph = 2 + rnd() * 0.9, y = fy + 0.06 + m * 0.07 + rnd() * 0.05, mb = pos.length / 3;
          for (const [cu, cv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) put([at[0], y, at[2]], [0, 1, 0], s.colour[0], [cu, cv, size, ph]);
          idx.push(mb, mb + 1, mb + 2, mb, mb + 2, mb + 3);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('aFall', new THREE.Float32BufferAttribute(fall, 4));
    g.setIndex(idx);
    // (the sheet's own normals, facing up and downstream; foam and mist keep theirs pointing up)
    const ng = new THREE.BufferGeometry(); ng.setAttribute('position', g.attributes.position); ng.setIndex(idx.filter((_, i) => fall[idx[i - i % 3] * 4 + 3] === 0 && fall[idx[i - i % 3 + 1] * 4 + 3] === 0)); ng.computeVertexNormals();
    const nn = ng.attributes.normal.array; for (let v = 0; v < fall.length / 4; v++) if (fall[v * 4 + 3] === 0) { nor[v * 3] = nn[v * 3]; nor[v * 3 + 1] = nn[v * 3 + 1]; nor[v * 3 + 2] = nn[v * 3 + 2]; }
    g.attributes.normal.array.set(nor);
    const mesh = new THREE.Mesh(g, this.fallMat);
    mesh.renderOrder = 3; // (over the water it pours into)
    this.scene.add(mesh);
    return mesh;
  }
  // A point of a strip's falling water: u across the lip (0-1, beyond it to either side for the
  // rock's wings), t down the tile (0 the lip, 1 the foot); level over the ledge's top, then a t^2 arc.
  fallPoint(s, u, t) {
    const lp = [0, 1, 2].map(k => s.a[0][k] + (s.a[1][k] - s.a[0][k]) * u), fp = [0, 1, 2].map(k => s.b[0][k] + (s.b[1][k] - s.b[0][k]) * u);
    const tau = Math.max(0, Math.min(1, (t - s.run) / (s.travel || 1))), lv = lp[2] - (lp[2] - fp[2]) * tau * tau;
    return [lp[0] + (fp[0] - lp[0]) * t, lv * LEVEL + 0.02, lp[1] + (fp[1] - lp[1]) * t];
  }
  // The rock a fall pours off (null for none): per fall, columns across from one bank to the other, each
  // a profile from under the bed upstream, over the ledge's top just under the water, round its brow
  // and down a face behind the falling sheet into the ground; the outer columns lie along the ramp
  // under the banks, so the wings taper into them. Wet and dark behind the water, drier and mossy
  // on top of the wings.
  ledge(strips) {
    const falls = strips.filter(s => s.mist);
    if (!falls.length) return null;
    const pos = [], col = [], ice = [], idx = [], w = this.world;
    const groundY = (x, z) => { // (the ground's height at a point, between its tile's corners)
      const x0 = Math.floor(x), z0 = Math.floor(z), fx = x - x0, fz = z - z0, v = (a, b) => w.vert(Math.max(0, Math.min(w.w, a)), Math.max(0, Math.min(w.h, b)));
      return ((v(x0, z0) * (1 - fx) + v(x0 + 1, z0) * fx) * (1 - fz) + (v(x0, z0 + 1) * (1 - fx) + v(x0 + 1, z0 + 1) * fx) * fz) * LEVEL;
    };
    const U = [-0.5, -0.3, -0.12, 0.05, 0.3, 0.5, 0.7, 0.95, 1.12, 1.3, 1.5];
    const wetC = [0.3, 0.31, 0.3], rockC = [0.47, 0.45, 0.41], mossC = [0.36, 0.42, 0.24];
    for (const s of falls) {
      const rnd = hashRand(s.seed * 31 + 5), base = pos.length / 3;
      const lipY = u => (s.a[0][2] + (s.a[1][2] - s.a[0][2]) * u) * LEVEL - 0.012, footY = u => (s.b[0][2] + (s.b[1][2] - s.b[0][2]) * u) * LEVEL;
      const bedY = u => (s.ground[0] + (s.ground[1] - s.ground[0]) * u) * LEVEL;
      // the profile: [t down the tile, height (1 at the lip, 0 at the foot)]
      const prof = [[-0.18, null], [0.02, 1], [s.run * 0.6, 1.01], [s.run - 0.03, 0.985], [s.run + 0.02, 0.9]];
      for (const tau of [0.3, 0.5, 0.7, 0.88, 1.05]) prof.push([s.run - 0.02 + s.travel * 0.5 * tau, 1 - tau * tau]);
      for (let ci = 0; ci < U.length; ci++) {
        const u = U[ci], outer = ci === 0 || ci === U.length - 1, wing = u < 0 || u > 1, bulge = (rnd() - 0.5) * 0.08, lift = (rnd() - 0.5) * 0.04;
        prof.forEach(([t, h], pi) => {
          const ly = lipY(u), fy = footY(u);
          let y = h == null ? bedY(u) - 0.05 : fy + (ly - fy) * h + (pi > 1 ? lift : 0);
          let tt = t + (pi > 3 ? bulge + (rnd() - 0.5) * 0.06 : 0);
          if (pi > 1) y += (rnd() - 0.5) * 0.03;
          // (the wings sink toward their ends, the end columns under the bank's ramp: they taper into the bank)
          const ramp = bedY(u) - (ly - fy) * Math.max(0, tt) - 0.04, sink = outer ? 1 : wing ? 0.45 : 0;
          if (h != null) y = Math.min(y, y + (ramp - y) * sink);
          // (and never far over the real bank, however it's been raised or lowered: an outcrop by the
          // fall, under the ground toward the wings' ends)
          const q = this.fallPoint(s, u, tt), tx = Math.floor(q[0]), tz = Math.floor(q[2]);
          if (w.inb(tx, tz) && !isWater(w.terrain[w.idx(tx, tz)])) y = Math.min(y, groundY(q[0], q[2]) + (outer ? -0.04 : Math.abs(u - Math.min(1, Math.max(0, u))) < 0.2 ? 0.06 : 0.01));
          pos.push(q[0], y, q[2]);
          const top = pi > 0 && pi < 4, c = !wing && !top ? wetC : wing && top && rnd() < 0.7 ? mossC : pi > 3 ? (wing ? rockC.map(v => v * 0.8) : wetC) : rockC, j = 0.9 + rnd() * 0.2;
          col.push(lin(c[0] * j), lin(c[1] * j), lin(c[2] * j));
          ice.push(top ? 0 : wing ? (pi > 3 ? 0.55 : 0.3) : 1); // (where the spray wets it: rockIce)
        });
        if (ci) for (let pi = 0; pi < prof.length - 1; pi++) {
          const a = base + (ci - 1) * prof.length + pi, b = a + prof.length;
          idx.push(a, a + 1, b, b, a + 1, b + 1);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('aIce', new THREE.Float32BufferAttribute(ice, 1));
    g.setIndex(idx);
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, this.rockMat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    this.scene.add(mesh);
    return mesh;
  }
  // A full dam's spill: over each mound whose tile below is water (the channel, not a dam end on a
  // bank), a thin sheet DAM_SPILL_WIDTH of the edge wide leaves the crest on the mound's line (bowed
  // upstream as flora.js draws it) and falls into the water half a tile below.
  damSpill(d, strips, vColor) {
    const w = this.world, [ax, ay] = d.axis, x = d.site % w.w, y = (d.site / w.w) | 0;
    const across = e => (e[0] % w.w - x) * ay - (((e[0] / w.w) | 0) - y) * ax, half = Math.max(1, ...d.edges.map(e => Math.abs(across(e))));
    for (const e of d.edges) {
      const below = e[1], bx = below % w.w, by = (below / w.w) | 0;
      if (!isWater(w.terrain[below]) || w.waterManaged?.[below]) continue;
      const foot = Math.min(...w.corners(bx, by)) + FILL[w.terrain[below]];
      if (d.crest - foot < 0.03) continue; // (water standing up to the crest below: nothing to fall)
      const p = across(e), bow = 0.16 * (1 - (p / (half + 1)) ** 2);
      const mx = (e[0] % w.w + bx) / 2 + 0.5 - ax * bow, mz = ((e[0] / w.w) | 0) / 2 + by / 2 + 0.5 - ay * bow;
      const sx = ay * DAM_SPILL_WIDTH / 2, sz = -ax * DAM_SPILL_WIDTH / 2, out = 0.5 + bow; // (along the line, wound as a fall's lip is, and down to the foot)
      const lip = [[mx - sx, mz - sz, d.crest + 0.01], [mx + sx, mz + sz, d.crest + 0.01]];
      const c = vColor(bx, by);
      strips.push({ a: lip, b: lip.map(([px, pz]) => [px + ax * out, pz + ay * out, foot]), run: 0, travel: 1, edge: 0.04, thick: 0.7, foam: 0.34, mist: false, seed: e[0] * 3 + e[1], colour: [c, c] });
    }
  }

  // How clean the water is at each corner: the simulation's water quality on the tiles around it.
  // Water beyond the property runs moderately clean; the reef's sea is always clear.
  refreshWaterQuality() {
    const a = this.water?.geometry.attributes.aQual;
    if (!a) return;
    const w = this.world, p = this.water.geometry.attributes.position.array, sea = !!this.catalog.definition.look.underwater;
    // (worked out once a corner: up to six vertices share one)
    const VW = this.TW + 1, nv = VW * (this.TH + 1), X0 = this.X0, Y0 = this.Y0;
    if (!this.qualAt || this.qualAt.length !== nv) this.qualAt = new Float32Array(nv);
    const at = this.qualAt.fill(NaN);
    for (let v = 0; v < a.count; v++) {
      const vx = Math.round(p[v * 3]), vy = Math.round(p[v * 3 + 2]), ci = (vy - Y0) * VW + vx - X0;
      if (at[ci] === at[ci]) { a.array[v] = at[ci]; continue; }
      let s = 0, n = 0;
      for (let dy = -1; dy <= 0; dy++) for (let dx = -1; dx <= 0; dx++) {
        const x = vx + dx, y = vy + dy;
        if (!isWater(this.terrainAt(x, y))) continue;
        s += sea ? 1 : w.inb(x, y) ? w.waterQ[w.idx(x, y)] : 0.6; n++;
      }
      a.array[v] = at[ci] = n ? s / n : 0.6;
    }
    a.needsUpdate = true;
  }

  // Floodwater: a shallow, silty sheet over the flooded land in the living-water look. It follows
  // the ground rather than lying level (a flood spreads over the floodplain's slopes), a little
  // deeper where it covers a whole stretch, and dips under the ground at its edges so the
  // waterline follows the land's contours instead of tile squares. Its depth at a corner comes from
  // how much of the ground within a couple of tiles is under water, so the depth, and the waterline
  // where it crosses zero, are smooth and rounded; a corner touching dry ground is always under it,
  // so the waterline lies inside the flooded tiles (it was cut off along their edges). The shader
  // (floodLook) draws it one even colour and thins it to nothing at that waterline.
  // It runs downhill, carrying the drifting silt and streaks of the water shader with it.
  // Over the river or creek it rose from it carries on at that water's surface for a few tiles,
  // thinning with distance from the flooded ground, so the silt clouds out into the channel
  // instead of ending in a staircase along the river's tile edges.
  buildFlood() {
    this.floodK = this.floodKey();
    const w = this.world;
    if (this.flood) { this.scene.remove(this.flood); this.flood.geometry.dispose(); this.flood = null; }
    const land = [];
    for (let i = 0; i < w.n; i++) if (w.flood[i]) land.push(i);
    if (!land.length) return;
    const R = 3; // (how far out over the water the silt reaches, in tiles)
    const TW = this.TW, TH = this.TH, X0 = this.X0, Y0 = this.Y0;
    const flooded = (x, y) => w.inb(x, y) && w.flood[w.idx(x, y)] > 0;
    const water = (x, y) => isWater(this.terrainAt(x, y));
    // the water tiles within reach of the flooded ground (beyond the property too: the river runs on)
    const tiles = land.map(i => [i % w.w, (i / w.w) | 0]), seen = new Set();
    for (const i of land) {
      const x0 = i % w.w, y0 = (i / w.w) | 0;
      for (let y = y0 - R; y <= y0 + R; y++) for (let x = x0 - R; x <= x0 + R; x++) {
        const k = (y - Y0) * TW + x - X0;
        if (x < X0 || y < Y0 || x >= X0 + TW || y >= Y0 + TH || seen.has(k) || !water(x, y)) continue;
        seen.add(k); tiles.push([x, y]);
      }
    }
    // how far a corner is from the flooded ground: the nearest flooded tile's centre
    const reach = (vx, vy) => {
      let best = Infinity;
      for (let y = Math.floor(vy) - R - 1; y <= vy + R; y++) for (let x = Math.floor(vx) - R - 1; x <= vx + R; x++)
        if (flooded(x, y)) best = Math.min(best, Math.hypot(x + 0.5 - vx, y + 0.5 - vy));
      return best;
    };
    // how much of the land around a corner is under water (flooded, or the river it rose from):
    // the four tiles touching it, and a smooth share of those within FR tiles (nearer ones weigh more)
    const wetK = new Map(); // (worked out once a tile: share and cover ask each many times)
    const wetTile = (x, y) => { const k = (y + 8192) * 16384 + x + 8192; let e = wetK.get(k); if (e === undefined) wetK.set(k, e = flooded(x, y) || water(x, y)); return e; };
    const cover = (vx, vy) => Number(wetTile(vx - 1, vy - 1)) + Number(wetTile(vx, vy - 1)) + Number(wetTile(vx - 1, vy)) + Number(wetTile(vx, vy));
    const FR = 2.3, share = (vx, vy) => {
      let s = 0, n = 0;
      for (let y = Math.floor(vy) - 3; y <= vy + 2; y++) for (let x = Math.floor(vx) - 3; x <= vx + 2; x++) {
        const q = ((x + 0.5 - vx) ** 2 + (y + 0.5 - vy) ** 2) / (FR * FR);
        if (q >= 1) continue;
        const k = (1 - q) * (1 - q); s += k * Number(wetTile(x, y)); n += k;
      }
      return s / n;
    };
    // the colour of the water it shades into
    const wc = this.catalog.definition.look.water, COL = { [T.POND]: wc.pond, [T.CREEK]: wc.creek, [T.RIVER]: wc.river, [T.MARSH]: wc.marsh };
    const beside = (vx, vy) => {
      let n = 0; const c = [0, 0, 0];
      for (const [dx, dy] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) {
        const t = this.terrainAt(vx + dx, vy + dy);
        if (!isWater(t)) continue;
        c[0] += COL[t][0]; c[1] += COL[t][1]; c[2] += COL[t][2]; n++;
      }
      return n ? c.map(e => e / n) : null;
    };
    const shore = (vx, vy) => { // (the river's drawn surface at a corner, in height levels, or NaN)
      const tx = vx - X0, ty = vy - Y0, k = (ty * (TW + 1) + tx) * 2, s = this.shoreVertices;
      return s && tx >= 0 && ty >= 0 && tx <= TW && ty <= TH && s[k + 1] ? s[k] / LEVEL : NaN;
    };
    const DRY = -0.08, FULL = 0.2; // (in height levels: under the ground at the edge, over a whole stretch)
    const depthAt = sh => { const f = clamp((sh - 0.45) / 0.45, 0, 1); return DRY + (FULL - DRY) * f * f * (3 - 2 * f); };
    const vert = (x, y) => w.vert(clamp(x, 0, w.w), clamp(y, 0, w.h));
    const muddy = this.catalog.definition.look.flood || [0.46, 0.41, 0.28, 0.96]; // (turbid: the grass hardly shows through)
    // Each tile is a fan of four triangles round a centre vertex, which keeps them in the ground's own
    // two triangles (split A-C), so the depth stays exact; the centre lets a strip of flood one tile
    // wide, whose every corner touches dry ground, still hold water in its middle (CENTRE_MIN).
    const CENTRE_MIN = 0.05;
    const n = tiles.length * 12;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 4);
    const dep = new Float32Array(n), flow = new Float32Array(n * 2), bend = new Float32Array(n), qual = new Float32Array(n);
    const corner = new Map();
    const fade = (vx, vy) => { const t = clamp((reach(vx, vy) - 0.75) / (R - 0.25), 0, 1); return t * t * (3 - 2 * t); };
    const cornerAt = (vx, vy) => {
      const ck = vy * 4096 + vx;
      let c = corner.get(ck);
      if (c) return c;
      const cv = cover(vx, vy), g = w.vert(vx, vy), S = shore(vx, vy);
      let d = depthAt(share(vx, vy));
      if (cv < 4) d = Math.min(d, -0.01); // (a corner touching dry ground: the waterline lies inside the flood)
      let h = g + d, river = false;
      // (on the river: at its surface; this wins over the dry-ground clamp, as before, so no seam at the bank)
      if (S === S && S + 0.01 > h) { h = S + 0.01; d = Math.min(h - g, 0.42); river = true; }
      // downhill, quicker on steeper ground
      let fx = vert(vx - 1, vy) - vert(vx + 1, vy), fy = vert(vx, vy - 1) - vert(vx, vy + 1);
      const l = Math.hypot(fx, fy);
      if (l > 1e-4) { const sp = clamp(l * 2.5, 0.2, 0.8) / l; fx *= sp; fy *= sp; } else fx = fy = 0;
      // silty and opaque over the flooded ground, thinning into the river's own colour beyond it
      const m = fade(vx, vy);
      const near = beside(vx, vy), rgb = near ? muddy.map((e, k) => e + (near[k] - e) * m) : muddy;
      // (aDepth shades it and fades its edge: over the river it is no deeper to the eye than over the land)
      c = { x: vx, y: vy, g, h, d: Math.min(d, FULL), fx, fy, rgb, q: 0.12 + 0.5 * m, a: muddy[3] * (1 - m), river };
      corner.set(ck, c);
      return c;
    };
    // the current's coordinates are laid out on the corners alone (flowCoords takes whole-number corners)
    const quads = tiles.map(([x, y]) => [cornerAt(x, y), cornerAt(x + 1, y), cornerAt(x + 1, y + 1), cornerAt(x, y + 1)]);
    const cp = new Float32Array(quads.length * 12), cf = new Float32Array(quads.length * 8);
    quads.forEach((q, i) => q.forEach((c, k) => { const o = i * 4 + k; cp[o * 3] = c.x; cp[o * 3 + 2] = c.y; cf[o * 2] = c.fx; cf[o * 2 + 1] = c.fy; }));
    const cc = flowCoords(cp, cf, quads.length * 4), cur = new Float32Array(n * 2);
    let v = 0;
    const put = (c, cu0, cu1) => {
      pos[v * 3] = c.x; pos[v * 3 + 1] = c.h * LEVEL; pos[v * 3 + 2] = c.y; nor[v * 3 + 1] = 1;
      dep[v] = c.d; flow[v * 2] = c.fx; flow[v * 2 + 1] = c.fy; qual[v] = c.q; cur[v * 2] = cu0; cur[v * 2 + 1] = cu1;
      col[v * 4] = lin(c.rgb[0]); col[v * 4 + 1] = lin(c.rgb[1]); col[v * 4 + 2] = lin(c.rgb[2]); col[v * 4 + 3] = c.a;
      v++;
    };
    quads.forEach((q, i) => {
      const [x, y] = tiles[i], avg = f => (f(q[0]) + f(q[1]) + f(q[2]) + f(q[3])) / 4;
      // the centre: on the ground's A-C diagonal; over the river (or beside it) the corners' mean
      let h, d;
      const g = (q[0].g + q[2].g) / 2;
      if (q.some(c => c.river) || !flooded(x, y)) { h = avg(c => c.h); d = h - g; }
      else { d = Math.max(depthAt(share(x + 0.5, y + 0.5)), CENTRE_MIN); h = g + d; }
      const m = { x: x + 0.5, y: y + 0.5, h, d: Math.min(d, FULL), fx: avg(c => c.fx), fy: avg(c => c.fy), q: avg(c => c.q), a: muddy[3] * (1 - fade(x + 0.5, y + 0.5)), // (its own fade: out at the reach's end, as the corners)
        rgb: [0, 1, 2].map(k => avg(c => c.rgb[k])) };
      // (the current's coordinates: the mean of its flowing corners; still ones have none)
      let mc0 = 0, mc1 = 0, mn = 0;
      for (let k = 0; k < 4; k++) if (Math.hypot(q[k].fx, q[k].fy) >= 0.01) { mc0 += cc[(i * 4 + k) * 2]; mc1 += cc[(i * 4 + k) * 2 + 1]; mn++; }
      if (mn) { mc0 /= mn; mc1 /= mn; }
      // (M, next, previous round A B C D: facing up, as the ground's A C B)
      for (let k = 0; k < 4; k++) {
        const nx = (k + 1) % 4;
        put(m, mc0, mc1); put(q[nx], cc[(i * 4 + nx) * 2], cc[(i * 4 + nx) * 2 + 1]); put(q[k], cc[(i * 4 + k) * 2], cc[(i * 4 + k) * 2 + 1]);
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
    geo.setAttribute('aDepth', new THREE.BufferAttribute(dep, 1));
    geo.setAttribute('aFlow', new THREE.BufferAttribute(flow, 2));
    geo.setAttribute('aCurrent', new THREE.BufferAttribute(cur, 2));
    geo.setAttribute('aBend', new THREE.BufferAttribute(bend, 1));
    geo.setAttribute('aQual', new THREE.BufferAttribute(qual, 1));
    // (floodwater keeps its own edge)
    geo.setAttribute('aRound', new THREE.BufferAttribute(new Float32Array(qual.length).fill(99), 1));
    geo.setAttribute('aWhite', new THREE.BufferAttribute(new Float32Array(qual.length), 1));
    geo.setAttribute('aRibbon', new THREE.BufferAttribute(new Float32Array(qual.length).fill(99), 1));
    this.flood = new THREE.Mesh(geo, this.floodMat);
    this.flood.renderOrder = 3;
    this.scene.add(this.flood);
  }

  // Soil walls around the whole valley, like a diorama.
  buildSkirt() {
    if (this.skirt) { this.scene.remove(this.skirt); this.skirt.geometry.dispose(); }
    const base = -3 * LEVEL;
    const pos = [], col = [];
    const L = c => c.map(lin);
    const grass = L([0.42, 0.5, 0.28]), soil = L([0.46, 0.34, 0.22]), deep = L([0.26, 0.2, 0.16]), blue = L([0.2, 0.4, 0.5]);
    const seg = (x1, y1, x2, y2, water) => {
      const h1 = this.h(x1, y1), h2 = this.h(x2, y2);
      const lip = water ? 0.35 : 0.08;
      const bands = [[0, lip, water ? blue : grass, soil], [lip, null, soil, deep]];
      for (const [a, b, c1, c2] of bands) {
        const t1 = h1 - a, t2 = h2 - a;
        const b1 = b == null ? base : h1 - b, b2 = b == null ? base : h2 - b;
        pos.push(x1, t1, y1, x2, t2, y2, x2, b2, y2, x1, t1, y1, x2, b2, y2, x1, b1, y1);
        col.push(...c1, ...c1, ...c2, ...c1, ...c2, ...c2);
      }
    };
    const x0 = this.X0, y0 = this.Y0, x1 = this.X0 + this.TW, y1 = this.Y0 + this.TH;
    for (let x = x0; x < x1; x++) { seg(x, y0, x + 1, y0, isWater(this.terrainAt(x, y0))); seg(x, y1, x + 1, y1, isWater(this.terrainAt(x, y1 - 1))); }
    for (let y = y0; y < y1; y++) { seg(x0, y, x0, y + 1, isWater(this.terrainAt(x0, y))); seg(x1, y, x1, y + 1, isWater(this.terrainAt(x1 - 1, y))); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    this.skirt = new THREE.Mesh(g, this.skirtMat);
    this.scene.add(this.skirt);
  }

  buildLine() {
    if (this.line) { this.scene.remove(this.line); this.line.geometry.dispose(); this.line.material.dispose(); }
    const w = this.world, pts = [];
    const add = (x, y) => pts.push(new THREE.Vector3(x, Math.max(this.h(x, y), -0.2) + 0.05, y));
    for (let x = 0; x <= w.w; x++) add(x, 0);
    for (let y = 1; y <= w.h; y++) add(w.w, y);
    for (let x = w.w - 1; x >= 0; x--) add(x, w.h);
    for (let y = w.h - 1; y >= 0; y--) add(0, y);
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    this.line = new THREE.Line(g, new THREE.LineDashedMaterial({ color: 0xfff2cc, dashSize: 0.45, gapSize: 0.3, transparent: true, opacity: 0.8 }));
    this.line.computeLineDistances();
    this.scene.add(this.line);
  }

  // Colored tile overlay for the whole map (colors: Float32Array of rgba per map tile).
  setOverlay(colors) {
    const w = this.world;
    if (!colors) { if (this.overlay) this.overlay.visible = false; return; }
    if (!this.overlay) {
      const tiles = [];
      for (let y = 0; y < w.h; y++) for (let x = 0; x < w.w; x++) tiles.push([x, y]);
      this.overlay = this.quadMesh(tiles, 0.03, this.overlayMat, () => [0, 0, 0, 0], true);
      this.overlay.renderOrder = 4;
      this.scene.add(this.overlay);
    }
    this.overlay.visible = true;
    const col = this.overlay.geometry.attributes.color.array;
    for (let i = 0; i < w.n; i++) {
      const r = lin(colors[i * 4]), g = lin(colors[i * 4 + 1]), b = lin(colors[i * 4 + 2]), a = colors[i * 4 + 3];
      for (let v = 0; v < 6; v++) { const o = (i * 6 + v) * 4; col[o] = r; col[o + 1] = g; col[o + 2] = b; col[o + 3] = a; }
    }
    this.overlay.geometry.attributes.color.needsUpdate = true;
  }

  setPreview(list) {
    if (this.preview) { this.scene.remove(this.preview); this.preview.geometry.dispose(); this.preview = null; }
    if (!list || !list.length) return;
    const w = this.world;
    this.preview = this.quadMesh(list.map(p => [p.i % w.w, (p.i / w.w) | 0]), 0.045, this.previewMat, (x, y) => list.find(p => p.i === w.idx(x, y)).rgba, true);
    this.preview.renderOrder = 5;
    this.scene.add(this.preview);
  }
}
