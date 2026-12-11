// Where a raptor finished a meal on the ground it leaves a loose ring of feathers (bird prey) or a
// tuft of fur (a mammal), in the prey's colours, that thins out over LIFE game days as the flecks
// blow away one by one: a plucking post, as a real one looks. A meal on a perch drops a few below
// it. Owls swallowing a catch whole (a.prey.gulp) and fish leave none. Decision 0012.
// Drawing only: nothing here is saved or read by the simulation. One small instanced mesh, capped
// at RINGS rings (the oldest goes first), hidden (no draw call) when there are none or when zoomed
// out past NEAR_PPU, and its matrices rewritten only when a fleck comes or goes.
import * as THREE from 'three';
import { withClouds } from './atmosphere.js';
import { LEVEL, isWater } from '../config.js';
import { mulberry32 } from '../rng.js';
import { adultAnimalScale } from './animal-scale.js';

export const RINGS = 24, PER = 14, LIFE = [15, 20];
const CAP = RINGS * PER;
const NEAR_PPU = 40; // (screen pixels a scene unit: about the game's zoom 0.9; at eye level always)
const SCAN = 3; // (frames between looks at who is eating: a meal lasts seconds)

// A feather lying flat, one unit long along x: a slim leaf, the quill end narrow, a little arched.
function featherGeometry() {
  const P = [[-0.5, 0, 0], [-0.15, 0.03, 0.11], [0.2, 0.04, 0.13], [0.5, 0.02, 0], [0.2, 0.04, -0.1], [-0.15, 0.03, -0.08]];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3));
  g.setIndex([0, 1, 5, 1, 2, 5, 2, 4, 5, 2, 3, 4]);
  g.computeVertexNormals();
  return g;
}
const len = d => d.sprite.len || d.sprite.size || 10;

export class FeatherRings {
  constructor(scene) {
    const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    mat.customProgramCacheKey = () => 'feather-ring';
    this.mesh = new THREE.InstancedMesh(featherGeometry(), withClouds(mat), CAP);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, new THREE.Color()); // (makes the colour buffer)
    this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.visible = false;
    scene.add(this.mesh);
    this.rings = []; this.eating = new Map(); this.game = null; this.shown = -1; this.frame = 0;
    this.rng = mulberry32(0x66656174); // (drawing-only randomness)
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3(); this.c = new THREE.Color();
  }
  clear() { this.rings.length = 0; this.eating.clear(); this.shown = -1; this.mesh.count = 0; this.mesh.visible = false; }

  // Once a frame: notice meals that have ended (pose: the drawn animals, to tell a perch from the
  // ground), then draw what is left of each ring.
  update(game, pose, ppu, eyeLevel) {
    if (game !== this.game) { this.clear(); this.game = game; }
    if (++this.frame % SCAN === 0) this.scan(game, pose);
    const day = game.day;
    let n = 0, changed = false;
    for (let r = this.rings.length - 1; r >= 0; r--) {
      const ring = this.rings[r];
      let live = 0;
      for (const f of ring.flecks) if (day < f.until) live++;
      if (live !== ring.live) { ring.live = live; changed = true; }
      if (!live || day < ring.born) { this.rings.splice(r, 1); changed = true; }
    }
    if (changed) this.shown = -1; // (also when zoomed out: rewrite once it shows again)
    const on = this.rings.length > 0 && (eyeLevel || ppu >= NEAR_PPU);
    this.mesh.visible = on;
    if (!on || !changed && this.shown === this.rings.length) return;
    this.shown = this.rings.length;
    for (const ring of this.rings) for (const f of ring.flecks) {
      if (day >= f.until || n >= CAP) continue;
      this.mesh.setMatrixAt(n, f.m); this.mesh.setColorAt(n, f.c); n++;
    }
    this.mesh.count = n;
    const a = this.mesh.instanceMatrix, c = this.mesh.instanceColor;
    a.clearUpdateRanges(); a.addUpdateRange(0, n * 16); a.needsUpdate = true;
    c.clearUpdateRanges(); c.addUpdateRange(0, n * 3); c.needsUpdate = true;
  }

  // Who is plucking a catch now; a meal seen before and no longer going on has ended (finished, or
  // broken off: the feathers are pulled either way).
  scan(game, pose) {
    for (const e of this.eating.values()) e.seen = false;
    for (const a of game.wildlife.agents) {
      const p = a.prey;
      if (a.state !== 'feed' || !p || a.move !== 'fly' || p.fish || p.gulp) continue;
      let e = this.eating.get(a.id);
      if (!e || e.prey !== p.id) this.eating.set(a.id, e = { prey: p.id, sp: p.sp, x: a.feedAt?.[0] ?? a.x, z: a.feedAt?.[1] ?? a.y, sp0: a.sp, perched: false });
      const st = pose.get(a.id), w = game.world;
      // (on a perch: the simulation landed it on one here (sim/bird-behavior.js perchedAt), and where
      // it is drawn, it stands well above the ground)
      e.perched = a.perchedAt === Math.floor(a.y) * 1e4 + Math.floor(a.x) && (!st || !w.inb(Math.floor(e.x), Math.floor(e.z)) || st.y - w.heightAt(e.x, e.z) * LEVEL > 0.3);
      e.seen = true;
    }
    for (const [id, e] of this.eating) if (!e.seen) { this.eating.delete(id); this.drop(game, e); }
  }

  // A new ring where a meal ended.
  drop(game, e) {
    const w = game.world, cat = game.catalog, pd = cat.animals[e.sp], hd = cat.animals[e.sp0];
    if (!pd || !hd || !w.inb(Math.floor(e.x), Math.floor(e.z)) || isWater(w.terrain[w.idx(Math.floor(e.x), Math.floor(e.z))])) return;
    const rnd = this.rng, feathers = pd.move === 'fly', s = pd.sprite;
    const foot = len(hd) * adultAnimalScale(hd.sprite); // (the bird's drawn length)
    const life = LIFE[0] + rnd() * (LIFE[1] - LIFE[0]), born = game.day;
    const n = e.perched ? (feathers ? 5 : 3) : feathers ? PER : 10;
    // (to scale: a buzzard drawn about a metre to 0.27 of a tile, a ring about a metre across, feathers
    // drawn a little big, as the animals are, to read at play zoom)
    const R = foot * (e.perched ? 1.3 : feathers ? 1.1 : 0.55), L = foot * (feathers ? 0.28 : 0.2);
    const cols = feathers ? [s.breast || s.color, s.breast || s.color, s.color, s.head || s.color] : [s.color, s.belly || s.color, s.dark || s.color];
    const flecks = [];
    for (let k = 0; k < n; k++) {
      // (feathers in a loose ring with a few inside it; fur in a tight tuft)
      const ang = rnd() * Math.PI * 2, rr = R * (feathers && !e.perched ? 0.3 + 0.75 * Math.sqrt(rnd()) : Math.sqrt(rnd()));
      const x = e.x + Math.cos(ang) * rr, z = e.z + Math.sin(ang) * rr;
      const big = feathers && k < 2 ? 1.8 : 1, l = L * big * (0.7 + 0.6 * rnd());
      const y = w.heightAt(Math.min(w.w - 0.001, Math.max(0, x)), Math.min(w.h - 0.001, Math.max(0, z))) * LEVEL + 0.025; // (clear of the ground's own drawing)
      this.q.setFromEuler(this.e.set((rnd() - 0.5) * 0.5, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.4));
      const m = new THREE.Matrix4().compose(this.v.set(x, y, z), this.q, this.s.set(l, l, feathers ? l : l * 2.2));
      const c = new THREE.Color(cols[k % cols.length]).multiplyScalar(0.85 + 0.3 * rnd());
      flecks.push({ m, c, until: born + life * (0.4 + 0.6 * rnd()) });
    }
    if (this.rings.length >= RINGS) this.rings.shift();
    this.rings.push({ born, flecks, live: n, x: e.x, z: e.z, perched: e.perched, fur: !feathers });
    this.shown = -1;
  }
}
