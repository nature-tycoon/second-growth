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
import { nestPhase, calendar, HOLE_H } from '../sim/bird-nests.js';
import { snagBank } from './actors-fly.js';
import { F as FEAT } from '../config.js';

const CAP = 32, MIN_PX = 4; // nests drawn at once; the least a nest's width on screen for it to be drawn
// how far up the tree as built (treeLevel's scale), and the bowl's width as a share of the bird's length
const UP = { cup: 0.5, platform: 0.97 };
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
// A twig (or a grub): one unit long along x.
const bitGeometry = () => new THREE.CylinderGeometry(0.04, 0.05, 1, 4).rotateZ(Math.PI / 2);

function instanced(scene, geo, key, cap, vertexColors = false, tinted = !vertexColors) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors, side: key === 'nest-hole' ? THREE.DoubleSide : THREE.FrontSide });
  mat.customProgramCacheKey = () => key;
  const mesh = new THREE.InstancedMesh(geo, withClouds(mat), cap);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  if (tinted) mesh.setColorAt(0, new THREE.Color(1, 1, 1)); // (a colour per instance, times the vertex colours)
  mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false;
  scene.add(mesh);
  return { mesh, n: 0 };
}

// Where a nest sits: { x, y, z } of the bowl's foot (a hole's middle), the hole's outward facing
// (nx, nz), and where the bird sits on it (sitY). Null when its tree or snag is gone.
export function nestSpot(flora, game, w, nest, def) {
  const i = nest.i, tx = i % w.w, ty = i / w.w | 0, len = birdLen(def);
  const ground = (x, z) => w.heightAt(x, z) * LEVEL;
  if (nest.type === 'cup' || nest.type === 'platform' || nest.type === 'hole' && w.tree[i]) {
    if (!w.tree[i]) return nest.type === 'cup' && w.shrub[i] ? shrubSpot(w, nest, ground, len) : null;
    const t = treeTrunk(w, tx, ty);
    if (!t) return null;
    const site = flora?.treeSites.get(i), up = nest.type === 'hole' ? HOLE_H : UP[nest.type];
    let y;
    if (site?.geo) {
      if (!site.geo.boundingBox) site.geo.computeBoundingBox();
      y = site.transform[1] + treeLevel(site.geo, up) * site.transform[4];
    } else y = ground(t[0], t[1]) + treeHeight(game.catalog.plants[w.tree[i]]) * w.treeG[i] * up * 0.8;
    const [lx, lz] = leanShift(w, i, y - ground(t[0], t[1])); // (up a leaning trunk: sim/tree-lean.js)
    const c = Math.cos(nest.side), s = Math.sin(nest.side);
    if (nest.type === 'platform') return { x: t[0] + lx, y, z: t[1] + lz, sitY: y + len * 0.1 };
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
  if (nest.type === 'bank') { // (the burrow's mouth in the bank just under its lip, facing the water)
    const dx = nest.x - (tx + 0.5), dz = nest.y - (ty + 0.5), l = Math.hypot(dx, dz) || 1;
    return { x: nest.x + dx / l * 0.12, y: ground(nest.x, nest.y) - 0.03, z: nest.y + dz / l * 0.12, nx: dx / l, nz: dz / l, sitY: ground(nest.x, nest.y) };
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
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3();
    this.e = new THREE.Euler(); this.col = new THREE.Color(); this.dir = new THREE.Vector3(); this.X = new THREE.Vector3(1, 0, 0);
    this.colors = Object.fromEntries(Object.entries(TINT).map(([k, v]) => [k, new THREE.Color(v)]));
    this.twig = new THREE.Color('#6b5236'); this.grub = new THREE.Color('#9fb05a'); this.dark = new THREE.Color('#120c08');
  }
  begin() { for (const p of [this.bowls, this.holes, this.chicks, this.bits]) p.n = 0; }
  put(p, x, y, z, sx, sy, sz, q, color) {
    if (p.n >= p.mesh.instanceMatrix.count) return;
    this.m.compose(this.v.set(x, y, z), q, this.s.set(sx, sy, sz));
    p.mesh.setMatrixAt(p.n, this.m);
    if (color) p.mesh.setColorAt(p.n, color);
    p.n++;
  }
  // The twig or food in a parent's bill: at the mouth, pointing along its heading.
  bit(x, y, z, yaw, len, load) {
    this.q.setFromEuler(this.e.set(0, yaw + 0.25, 0.1));
    this.put(this.bits, x, y, z, len, len * (load === 'food' ? 2.4 : 1), len * (load === 'food' ? 2.4 : 1), this.q, load === 'food' ? this.grub : this.twig);
  }
  // Every nest under way or still standing, by the calendar (after the animals: the parents' own
  // drawing reads nestSpot for where to sit).
  draw(A, game, w, size, time) {
    const t = calendar(game);
    let shown = 0;
    for (const a of game.wildlife.agents) {
      const nest = a.nest;
      if (!nest || a.leaving || shown >= CAP) continue;
      const p = nestPhase(nest, t);
      if (!p) continue;
      const def = game.catalog.animals[a.sp], len = birdLen(def), wide = len * WIDTH[nest.type];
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
      if (p.phase !== 'chicks') continue;
      // the chicks: low in the cup, heads up and gaping when a parent lands, growing to fledging
      const n = nest.n, h = len * (0.2 + 0.14 * p.u), rim = wide * flat * 0.3;
      for (let k = 0; k < n; k++) {
        const ang = nest.side + Math.PI + (k - (n - 1) / 2) * 0.9, rr = Math.min(wide * 0.2, 0.07); // (on the trunk side, never in the bark: the parent feeds them from the outer rim, sim/bird-nests.js RIM)
        const up = home ? 0.9 + 0.15 * Math.sin(time * 9 + k * 2) : 0.15 + 0.1 * Math.sin(time * 1.3 + k * 1.7 + a.id);
        this.q.setFromEuler(this.e.set(home ? 0 : 0.6 * Math.cos(ang), 0, home ? 0 : 0.6 * Math.sin(ang)));
        this.put(this.chicks, at.x + Math.cos(ang) * rr, at.y + rim * 0.7 + up * h * 0.6, at.z + Math.sin(ang) * rr, h, h * (home ? 1.15 : 1), h, this.q);
      }
    }
  }
  end() {
    for (const p of [this.bowls, this.holes, this.chicks, this.bits]) {
      const n = p.n, mesh = p.mesh;
      mesh.count = n; mesh.visible = n > 0;
      if (!n) continue;
      const a = mesh.instanceMatrix;
      a.clearUpdateRanges(); a.addUpdateRange(0, n * 16); a.needsUpdate = true;
      if (mesh.instanceColor) { mesh.instanceColor.clearUpdateRanges(); mesh.instanceColor.addUpdateRange(0, n * 3); mesh.instanceColor.needsUpdate = true; }
    }
  }
}
