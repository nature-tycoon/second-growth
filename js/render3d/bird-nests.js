// Birds' nests in spring, drawing only (sim/bird-nests.js decides who nests where and when; idea
// batch grazing-necks s5). Four small instanced meshes, each hidden (no draw call at all) when
// empty, which is most of the year:
//   bowls   a cup in a fork or a shrub, a flat stick platform on a crown's top, a grassy scrape on
//           the ground: one twiggy bowl shape scaled and tinted by type; it grows while it is built
//           and sags and shrinks through its last empty month
//   holes   the dark mouth of a hole in a trunk or snag, or of a burrow in a creek bank
//   chicks  a few downy heads in the bowl, gaping up when a parent lands with food (one at a time
//           at a hole's mouth); bigger by the day until they fledge at the month's end
//   bits    the twig or the grub in a parent's bill (at the model's mouth, like held-acorns.js)
//   ducklings  a duck's brood (leadsBrood): in the scrape at first, then, once she leads them off
//           (sim/bird-nests.js LEAVE), trailing after her in a line on land and bunched close behind
//           her on the water; where each one is lives here only (this.broods), the sim has her alone
// A colony's platforms (sim colonial, nest.k) sit round one crown, the first on top, the rest a
// little out and lower (colonyUp).
// The followed or selected bird's nest (and brood) is drawn again into a twin of each mesh kept on
// the lens's layer, so the lens (look-through.js) shows it faintly through the leaves as it shows the
// bird: lookMeshes, passed to drawLookThrough with the branch it sits on. Nothing more is drawn
// unless a nesting bird is followed.
// Only nests big enough on screen are drawn (a few pixels: so only nearby, or zoomed in), at most
// CAP, so the cost stays a few dozen instances in four draw calls in the nesting month.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { withClouds } from './atmosphere.js';
import { LEVEL } from '../config.js';
import { treeHeight, treeLevel } from './tree-stature.js';
import { treeTrunk, snagSpot, snagTop } from '../sim/ground-obstacles.js';
import { leanShift } from '../sim/tree-lean.js';
import { adultAnimalScale } from './animal-scale.js';
import { nestPhase, calendar, onSnag, HOLE_H, SIT, LEAVE, MOUTH } from '../sim/bird-nests.js';
import { trait } from '../data/animal-kinds.js';
import { LOOK_LAYER, withLookShift } from './look-through.js';
import { snagBank } from './actors-fly.js';
import { F as FEAT } from '../config.js';

const CAP = 32, MIN_PX = 4; // nests drawn at once; the least a nest's width on screen for it to be drawn
// how far up the tree as built (treeLevel's scale), and the bowl's width as a share of the bird's length
const UP = { cup: 0.5, platform: 0.97 };
const colonyUp = k => UP.platform - 0.08 * k; // (a heronry's other platforms, lower round the crown)
const BROOD_CAP = 96, LOOK_NEAR = 10; // ducklings drawn at once; how near the followed bird its nest is shown through cover (tiles)
const WIDTH = { cup: 1.35, platform: 1.9, ground: 1.3, hole: 0.3, bank: 0.34 };
const TINT = { cup: '#a08763', platform: '#8c7356', ground: '#b3a27c' };
const birdLen = def => (def.sprite.len || def.sprite.size || 10) * adultAnimalScale(def.sprite);

// A shallow twiggy bowl about one unit across and a quarter high, hollow on top: a lathe turned
// from a rim profile, its rim roughened so it reads as woven twigs, not a pot.
function bowlGeometry() {
  const pts = [[0, 0.02], [0.3, 0], [0.43, 0.07], [0.5, 0.22], [0.47, 0.33], [0.36, 0.29], [0.27, 0.16], [0, 0.13]].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(pts, 12), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z);
    const n = 1 + 0.08 * Math.sin(a * 7 + y * 20) + 0.05 * Math.sin(a * 13);
    p.setXYZ(i, x * n, y + (r > 0.4 ? 0.035 * Math.sin(a * 9) + 0.02 * Math.sin(a * 23) : 0), z * n);
  }
  // woven: light and dark strands wound round it, the hollow darker
  const g2 = g.toNonIndexed(), q = g2.attributes.position, col = new Float32Array(q.count * 3);
  for (let i = 0; i < q.count; i++) {
    const x = q.getX(i), y = q.getY(i), z = q.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z);
    const strand = 0.5 + 0.5 * Math.sin(a * 17 + y * 55) * Math.sin(a * 5 - y * 30);
    const v = (0.62 + 0.5 * strand) * (r < 0.36 && y > 0.1 ? 0.55 : 1);
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = v;
  }
  g2.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g2.deleteAttribute('uv'); g2.computeVertexNormals();
  return g2;
}
// A dark disc one unit across facing +x (a hole's mouth).
const holeGeometry = () => new THREE.CircleGeometry(0.5, 10).rotateY(Math.PI / 2);
// A downy head one unit across, its bill (yellow at the gape) pointing up.
function chickGeometry() {
  const paint = (g, hex) => {
    const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g.toNonIndexed();
  };
  const head = paint(new THREE.SphereGeometry(0.5, 7, 5), '#c2b49a'); // (pale down)
  const bill = paint(new THREE.ConeGeometry(0.26, 0.5, 6).translate(0, 0.55, 0.05), '#f2b03a'); // (the bright gape parents feed into)
  const g = mergeGeometries([head, bill]);
  g.deleteAttribute('uv'); g.computeVertexNormals();
  return g;
}
// A downy duckling one unit long, facing +z: a round body, dark brown above and yellow below, a
// round head with a yellow face, a stub of a bill.
function ducklingGeometry() {
  const brown = new THREE.Color('#5b4730'), yellow = new THREE.Color('#d9c46e'), bill = new THREE.Color('#4a3e2c');
  const paint = (g, pick) => {
    g = g.toNonIndexed();
    const p = g.attributes.position, a = new Float32Array(p.count * 3), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { pick(c, p.getX(i), p.getY(i), p.getZ(i)); a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  };
  const body = paint(new THREE.SphereGeometry(0.5, 8, 6).scale(0.8, 0.62, 1).translate(0, 0.3, -0.05), (c, x, y) => c.copy(y > 0.36 ? brown : yellow));
  const head = paint(new THREE.SphereGeometry(0.27, 7, 5).translate(0, 0.66, 0.33), (c, x, y, z) => c.copy(y > 0.78 || z < 0.25 ? brown : yellow));
  const nib = paint(new THREE.ConeGeometry(0.08, 0.2, 5).rotateX(Math.PI / 2).translate(0, 0.62, 0.62), c => c.copy(bill));
  const g = mergeGeometries([body, head, nib]);
  g.deleteAttribute('uv'); g.computeVertexNormals();
  return g;
}
// A twig (or a grub): one unit long along x.
const bitGeometry = () => new THREE.CylinderGeometry(0.04, 0.05, 1, 4).rotateZ(Math.PI / 2);

function instanced(scene, geo, key, cap, vertexColors = false, tinted = !vertexColors, look = false) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors, side: key === 'nest-hole' ? THREE.DoubleSide : THREE.FrontSide });
  mat.customProgramCacheKey = () => key + (look ? '-look' : '');
  const mesh = new THREE.InstancedMesh(geo, look ? withLookShift(withClouds(mat)) : withClouds(mat), cap);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  if (tinted) mesh.setColorAt(0, new THREE.Color(1, 1, 1)); // (a colour per instance, times the vertex colours)
  mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false;
  if (look) { mesh.layers.set(LOOK_LAYER); mesh.castShadow = false; } // (drawn only in the lens's pass)
  scene.add(mesh);
  const p = { mesh, n: 0 };
  if (!look) p.look = instanced(scene, geo, key, Math.min(cap, 8), vertexColors, tinted, true); // (its twin for the followed bird's nest)
  return p;
}

// Where a nest sits: { x, y, z } of the bowl's foot (a hole's middle), the hole's outward facing
// (nx, nz), and where the bird sits on it (sitY). Null when its tree or snag is gone.
export function nestSpot(flora, game, w, nest, def) {
  const i = nest.i, tx = i % w.w, ty = i / w.w | 0, len = birdLen(def);
  const ground = (x, z) => w.heightAt(x, z) * LEVEL;
  if (nest.type === 'platform' && onSnag(w, i)) { // (on a big snag's broken top: sim/bird-nests.js)
    const bank = snagBank(w, tx, ty, i), [bx, bz] = snagSpot(w, tx, ty, bank);
    const y = ground(bx, bz) - 0.02 + snagTop(w, tx, ty, i, bank)[2];
    return { x: nest.x, y, z: nest.y, sitY: y + len * 0.1 };
  }
  if (nest.type === 'cup' || nest.type === 'platform' || nest.type === 'hole' && w.tree[i]) {
    if (!w.tree[i]) return nest.type === 'cup' && w.shrub[i] ? shrubSpot(w, nest, ground, len) : null;
    if (nest.type === 'platform' && w.treeG[i] <= 0.5) return null; // (its snag fell, leaving a sapling)
    const t = treeTrunk(w, tx, ty);
    if (!t) return null;
    const site = flora?.treeSites.get(i), up = nest.type === 'hole' ? HOLE_H : nest.k ? colonyUp(nest.k) : UP[nest.type];
    let y;
    if (site?.geo) {
      if (!site.geo.boundingBox) site.geo.computeBoundingBox();
      y = site.transform[1] + treeLevel(site.geo, up) * site.transform[4];
    } else y = ground(t[0], t[1]) + treeHeight(game.catalog.plants[w.tree[i]]) * w.treeG[i] * up * 0.8;
    const [lx, lz] = leanShift(w, i, y - ground(t[0], t[1])); // (up a leaning trunk: sim/tree-lean.js)
    const c = Math.cos(nest.side), s = Math.sin(nest.side);
    if (nest.type === 'platform') return nest.k ? { x: nest.x + lx, y, z: nest.y + lz, sitY: y + len * 0.1 } : { x: t[0] + lx, y, z: t[1] + lz, sitY: y + len * 0.1 }; // (on the trunk's top, or for a heronry's others round the crown where the sim put it: sim/bird-nests.js nestSpot)
    if (nest.type === 'hole') return { x: t[0] + lx + c * t[2] * 1.02, y, z: t[1] + lz + s * t[2] * 1.02, nx: c, nz: s };
    const off = Math.hypot(nest.x - t[0], nest.y - t[1]); // (in the fork, against the trunk, where the sim put it: sim/bird-nests.js nestSpot)
    return { x: t[0] + lx + c * off, y, z: t[1] + lz + s * off, sitY: y + len * 0.08 };
  }
  if (nest.type === 'hole') {
    if (w.feature[i] === FEAT.NESTBOX) return { box: true, x: tx + 0.5, y: ground(tx + 0.5, ty + 0.5), z: ty + 0.5, sitY: ground(tx + 0.5, ty + 0.5) + 0.65 };
    if (w.feature[i] !== FEAT.SNAG) return null;
    const bank = snagBank(w, tx, ty, i), [bx, bz] = snagSpot(w, tx, ty, bank), [sx, sz, sh] = snagTop(w, tx, ty, i, bank);
    const gy = ground(bx, bz) - 0.02, c = Math.cos(nest.side), s = Math.sin(nest.side), k = 0.8;
    return { x: bx + (sx - bx) * k + c * 0.07, y: gy + sh * k, z: bz + (sz - bz) * k + s * 0.07, nx: c, nz: s, sitY: gy + sh };
  }
  if (nest.type === 'bank') { // (the burrow's mouth in the bank just under its lip, facing the water: sim/bird-nests.js bankLip)
    const face = nest.face ?? nest.side, c = Math.cos(face), s = Math.sin(face), x = nest.x + c * MOUTH, z = nest.y + s * MOUTH;
    return { x, y: ground(x, z) + len * 0.05, z, nx: c, nz: s, sitY: ground(nest.x, nest.y) };
  }
  const y = ground(nest.x, nest.y) - 0.01;
  return { x: nest.x, y, z: nest.y, sitY: y + len * 0.02 };
}
// A cup in a shrub with no tree: low in the bush (nightingales, wrens).
function shrubSpot(w, nest, ground, len) {
  const y = ground(nest.x, nest.y) + 0.22 * w.shrubG[nest.i]; // (low in the bush, about where its leaves start)
  return { x: nest.x, y, z: nest.y, sitY: y + len * 0.04 };
}

export class BirdNests {
  constructor(scene) {
    this.bowls = instanced(scene, bowlGeometry(), 'nest-bowl', CAP, true, true);
    this.holes = instanced(scene, holeGeometry(), 'nest-hole', CAP);
    this.chicks = instanced(scene, chickGeometry(), 'nest-chick', CAP * 4, true);
    this.bits = instanced(scene, bitGeometry(), 'nest-bit', CAP);
    this.ducklings = instanced(scene, ducklingGeometry(), 'nest-duckling', BROOD_CAP, true);
    this.broods = new Map(); // hen id -> { pts: [{ x, z, yaw, wob }], t, hx, hz, spd } (where her ducklings are: drawing only)
    this.tracked = false; // (putting the followed bird's nest into the lens twins too)
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3();
    this.e = new THREE.Euler(); this.col = new THREE.Color(); this.dir = new THREE.Vector3(); this.X = new THREE.Vector3(1, 0, 0);
    this.colors = Object.fromEntries(Object.entries(TINT).map(([k, v]) => [k, new THREE.Color(v)]));
    this.twig = new THREE.Color('#6b5236'); this.grub = new THREE.Color('#9fb05a'); this.dark = new THREE.Color('#120c08');
  }
  get pools() { return [this.bowls, this.holes, this.chicks, this.bits, this.ducklings]; }
  begin() { this.tracked = false; for (const p of this.pools) { p.n = 0; p.look.n = 0; } }
  put(p, x, y, z, sx, sy, sz, q, color) {
    if (this.tracked && p.look) this.put(p.look, x, y, z, sx, sy, sz, q, color);
    if (p.n >= p.mesh.instanceMatrix.count) return;
    this.m.compose(this.v.set(x, y, z), q, this.s.set(sx, sy, sz));
    p.mesh.setMatrixAt(p.n, this.m);
    if (color) p.mesh.setColorAt(p.n, color);
    p.n++;
  }
  // The twins holding the followed bird's nest this frame, for the lens's pass (look-through.js).
  lookMeshes() { const out = []; for (const p of this.pools) if (p.look.n) out.push(p.look.mesh); return out; }
  // The twig or food in a parent's bill: at the mouth, pointing along its heading.
  bit(x, y, z, yaw, len, load) {
    this.q.setFromEuler(this.e.set(0, yaw + 0.25, 0.1));
    this.put(this.bits, x, y, z, len, len * (load === 'food' ? 2.4 : 1), len * (load === 'food' ? 2.4 : 1), this.q, load === 'food' ? this.grub : this.twig);
  }
  // Every nest under way or still standing, by the calendar (after the animals: the parents' own
  // drawing reads nestSpot for where to sit).
  draw(A, game, w, size, time) {
    const t = calendar(game), dt = Math.min(0.1, Math.max(0, time - (this.lastTime ?? time))), broods = this.broods;
    this.lastTime = time; this.drew = true;
    let shown = 0;
    for (const id of broods.keys()) broods.get(id).seen = false;
    for (const a of game.wildlife.agents) {
      const nest = a.nest;
      this.tracked = false;
      if (!nest || a.leaving) continue;
      const p = nestPhase(nest, t);
      if (!p) continue;
      const def = game.catalog.animals[a.sp], len = birdLen(def), wide = len * WIDTH[nest.type];
      // (the followed or selected bird's nest, while it is near the bird and in use, goes to the lens too)
      this.tracked = (a === A.followAgent || a === game.selectedAgent) && p.phase !== 'empty' && Math.hypot(a.x - nest.x, a.y - nest.y) < LOOK_NEAR;
      // a duck's brood, out of the nest and after her (drawn wherever she is, nest on screen or not)
      const led = p.phase === 'chicks' && trait(def, 'leadsBrood') && t - nest.start - SIT >= LEAVE;
      if (led) this.brood(A, game, w, a, nest, len, size, time, dt);
      if (shown >= CAP) continue; // (a brood is kept up past the cap: else it would start again at the nest)
      // (a first, rough cull on the nest's tile before working out its exact spot; nest.x, y are tiles)
      const gy = w.heightAt(nest.x, nest.y) * LEVEL;
      if (!(size(nest.x, gy, nest.y) * wide * 2 >= MIN_PX) || A.view.enabled && !A.view.visible(nest.x, gy - 1, gy + 40, nest.y, 1)) continue;
      const at = nestSpot(A.flora, game, w, nest, def);
      if (!at || at.box) continue; // (a nest box draws its own hole: flora.js)
      const px = size(at.x, at.y, at.z) * wide;
      if (!(px >= MIN_PX) || A.view.enabled && !A.view.visible(at.x, at.y - 0.2, at.y + 0.3, at.z, wide)) continue;
      shown++;
      // build: it grows from a few twigs; empty: it sags and shrinks away through its last third
      const grow = p.phase === 'build' ? 0.3 + 0.7 * Math.min(1, p.u * 1.2) : 1;
      const fade = p.phase === 'empty' ? Math.min(1, (1 - p.u) * 3) : 1;
      const home = a.state === 'bird' && a.bird?.nest; // (a parent on it)
      if (at.nx != null) { // a hole or a burrow's mouth, facing out
        if (p.phase === 'chicks' && !led && trait(def, 'leadsBrood')) this.inScrape({ x: nest.x, y: w.heightAt(nest.x, nest.y) * LEVEL, z: nest.y }, nest, len, time, true); // (a wood duck's: at the tree's foot, about to jump down)
        this.q.setFromUnitVectors(this.X, this.dir.set(at.nx, 0, at.nz));
        const r = wide * Math.sqrt(grow) * (0.6 + 0.4 * fade);
        this.put(this.holes, at.x, at.y, at.z, r, r * 1.15, r, this.q, this.dark);
        // a chick's head at the mouth now and then, more often as they grow
        if (p.phase === 'chicks' && (home || Math.sin(time * 0.7 + a.id) > 0.6 - p.u * 0.8)) {
          const h = len * (0.12 + 0.08 * p.u);
          this.q.identity();
          this.put(this.chicks, at.x + at.nx * h * 0.3, at.y + h * 0.1, at.z + at.nz * h * 0.3, h, h, h, this.q);
        }
        continue;
      }
      this.q.setFromEuler(this.e.set(0, nest.side, 0));
      const flat = nest.type === 'platform' ? 0.5 : nest.type === 'ground' ? 0.45 : 1;
      this.col.copy(this.colors[nest.type] || this.colors.cup).multiplyScalar(0.75 + 0.25 * fade);
      this.put(this.bowls, at.x, at.y, at.z, wide * grow * (0.75 + 0.25 * fade), wide * flat * grow * fade, wide * grow * (0.75 + 0.25 * fade), this.q, this.col);
      if (p.phase !== 'chicks' || led) continue;
      if (trait(def, 'leadsBrood')) { this.inScrape(at, nest, len, time); continue; } // (ducklings, not gaping heads: their mother doesn't feed them)
      // the chicks: low in the cup, heads up and gaping when a parent lands, growing to fledging
      const n = nest.n, h = len * (0.2 + 0.14 * p.u), rim = wide * flat * 0.3;
      for (let k = 0; k < n; k++) {
        const ang = nest.side + Math.PI + (k - (n - 1) / 2) * 0.9, rr = Math.min(wide * 0.2, 0.07); // (on the trunk side, never in the bark: the parent feeds them from the outer rim, sim/bird-nests.js RIM)
        const up = home ? 0.9 + 0.15 * Math.sin(time * 9 + k * 2) : 0.15 + 0.1 * Math.sin(time * 1.3 + k * 1.7 + a.id);
        this.q.setFromEuler(this.e.set(home ? 0 : 0.6 * Math.cos(ang), 0, home ? 0 : 0.6 * Math.sin(ang)));
        this.put(this.chicks, at.x + Math.cos(ang) * rr, at.y + rim * 0.7 + up * h * 0.6, at.z + Math.sin(ang) * rr, h, h * (home ? 1.15 : 1), h, this.q);
      }
    }
    this.tracked = false;
  }
  // A duck's ducklings still at the nest: bunched in the scrape (or, at a tree hole, waiting at its foot).
  inScrape(at, nest, len, time, foot = false) {
    const h = len * 0.26;
    for (let k = 0; k < nest.n; k++) {
      const ang = nest.side + k * Math.PI * 2 / (nest.n - 1), r = k ? len * 0.3 : 0; // (one in the middle, the rest round it, side by side not piled)
      this.q.setFromEuler(this.e.set(0, ang + 1.2 + 0.2 * Math.sin(time * 0.8 + k), 0));
      this.put(this.ducklings, at.x + Math.cos(ang) * r, at.y + (foot ? 0 : len * 0.02), at.z + Math.sin(ang) * r, h, h, h, this.q);
    }
  }
  // A brood led off: each duckling runs after the one ahead (the first after her), keeping a small
  // gap, so on the move they string out in a line on her track and when she stops they bunch close
  // round her; on the water they float and bob. They go no faster than a little over her pace (her
  // drawn speed), so a sudden move of hers is run after, not jumped to; while she flies (put up by a
  // hawk) they keep still where they are. Drawn when a few pixels across, like the nests.
  brood(A, game, w, a, nest, len, size, time, dt) {
    const st = A.pose.get(a.id), hx = st ? st.x : a.x, hz = st ? st.z : a.y;
    let b = this.broods.get(a.id);
    if (!b || b.nestAt !== nest.start) {
      const pts = [];
      for (let k = 0; k < nest.n; k++) pts.push({ x: nest.x + Math.cos(k * 2.4) * len * 0.12, z: nest.y + Math.sin(k * 2.4) * len * 0.12, yaw: k * 2.4, wob: k * 1.7 + a.id });
      this.broods.set(a.id, b = { pts, nestAt: nest.start, hx, hz, spd: 0 });
    }
    b.seen = true;
    const hs = dt > 0 ? Math.hypot(hx - b.hx, hz - b.hz) / dt : 0;
    b.spd += (Math.min(hs, 3) - b.spd) * Math.min(1, dt * 3); b.hx = hx; b.hz = hz;
    const flying = a.flying || a.state === 'fly', h = len * 0.28, gap = h * 1.8;
    const most = (b.spd * 1.6 + len * 0.8) * dt; // (how far a duckling can run this frame)
    let px = hx, pz = hz, still = b.spd < len * 0.15;
    const yaw = st ? st.yaw : -(a.heading || 0); // (her facing: forward is (cos, -sin) of it, as drawCatch reads it)
    for (let k = 0; k < b.pts.length; k++) {
      const d = b.pts[k];
      // (when she is still, each keeps its own place round her, drifting a little, not a queue)
      let tx = px, tz = pz, want = k ? gap : gap * 1.3;
      if (still) { const ang = Math.PI - yaw + (k - (b.pts.length - 1) / 2) * 0.8 + 0.25 * Math.sin(time * 0.4 + d.wob); tx = hx + Math.cos(ang) * gap * (1.4 + 0.5 * (k % 2)); tz = hz + Math.sin(ang) * gap * (1.4 + 0.5 * (k % 2)); want = 0; }
      const dx = tx - d.x, dz = tz - d.z, dist = Math.hypot(dx, dz);
      if (!flying && dist > want + 1e-4) {
        const step = Math.min(dist - want, most);
        d.x += dx / dist * step; d.z += dz / dist * step;
        if (step > 1e-4) { let dy = Math.atan2(dx, dz) - d.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); d.yaw += dy * Math.min(1, dt * 8); }
      }
      px = d.x; pz = d.z;
    }
    // drawn if big enough on screen
    const g0 = w.heightAt(b.pts[0].x, b.pts[0].z) * LEVEL;
    if (!(size(b.pts[0].x, g0, b.pts[0].z) * h * 4 >= MIN_PX) || A.view.enabled && !A.view.visible(b.pts[0].x, g0 - 1, g0 + 2, b.pts[0].z, 1)) return;
    for (const d of b.pts) {
      const ground = w.heightAt(d.x, d.z) * LEVEL, water = A.terrain?.waterAt?.(d.x, d.z);
      const afloat = Number.isFinite(water) && water > ground + h * 0.3;
      const y = afloat ? water - h * 0.28 + Math.sin(time * 2.1 + d.wob) * h * 0.04 : ground + Math.abs(Math.sin(time * 9 + d.wob)) * h * 0.06 * Math.min(1, b.spd * 4);
      this.q.setFromEuler(this.e.set(0, d.yaw, 0));
      this.put(this.ducklings, d.x, y, d.z, h, h, h, this.q);
    }
  }
  end() {
    if (this.drew) for (const id of this.broods.keys()) if (!this.broods.get(id).seen) this.broods.delete(id); // (only after a frame that drew the nests)
    this.drew = false;
    for (const q of this.pools) for (const p of [q, q.look]) {
      const n = p.n, mesh = p.mesh;
      mesh.count = n; mesh.visible = n > 0;
      if (!n) continue;
      const a = mesh.instanceMatrix;
      a.clearUpdateRanges(); a.addUpdateRange(0, n * 16); a.needsUpdate = true;
      if (mesh.instanceColor) { mesh.instanceColor.clearUpdateRanges(); mesh.instanceColor.addUpdateRange(0, n * 3); mesh.instanceColor.needsUpdate = true; }
    }
  }
}
