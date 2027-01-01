import { coyoteReady } from './coyote-sculpt.js';
// Species instance buffers, uploads and active draw counts.
import * as THREE from 'three';
import { withClouds } from '../atmosphere.js';
import { distantElk, elkReady } from './elk.js';
import { beaverReady } from './beaver-sculpt.js';
import { raccoonReady } from './raccoon-sculpt.js';
import { cougarReady } from './cougar.js';
import { bobcatReady } from './bobcat-sculpt.js';
import { buildSpecies } from './animal-model.js';
import { faunaMaterial } from './animal-material.js';
import { withLookShift } from '../look-through.js';
import { arrived, asNeeded } from '../models.js';
import { packEar } from './individual.js';
import { CLOSE_PIXELS, FAR_PIXELS, simplifyAnimal } from './animal-lod.js';

// ---------------------------------------------------------------- instanced pools
// A pool's count for the frame, and its buffers marked for upload up to it (Fauna.end).
function endPool(p) {
  p.mesh.count = p.count;
  p.mesh.visible = p.count > 0;
  if (p.count) {
    p.mesh.instanceMatrix.clearUpdateRanges(); p.mesh.instanceMatrix.addUpdateRange(0, p.count * 16);
    p.anim.clearUpdateRanges(); p.anim.addUpdateRange(0, p.count * 4);
    p.mesh.instanceMatrix.needsUpdate = true; p.anim.needsUpdate = true;
    if (p.grips) for (const a of p.grips) { a.clearUpdateRanges(); a.addUpdateRange(0, p.count * 4); a.needsUpdate = true; }
    if (p.ears) { p.ears.clearUpdateRanges(); p.ears.addUpdateRange(0, p.count * 4); p.ears.needsUpdate = true; }
  }
}
class SpeciesMesh {
  constructor(scene, def, { geo, motion, carcass } = buildSpecies(def), mat = withLookShift(withClouds(faunaMaterial(motion, geo, carcass)))) {
    this.levelReady = motion.otterReady || (motion.coyoteSkin ? coyoteReady : motion.beaverSkin ? beaverReady : motion.raccoonSkin ? raccoonReady : motion.bobcatSkin ? bobcatReady : motion.bearReady);
    this.geo = geo; this.motion = motion; this.scene = scene; this.def = def;
    this.mat = mat; // (the field-guide portraits use faunaMaterial bare)
    this.cap = 0; this.count = 0; this.mesh = null; this.far = null; this.close = null;
    this.ready = true; // (false while a far or close model waits for its coat and shader: Fauna.settle)
    this.grow(16);
  }
  // Separate coat materials must still share the usual model's carcass uniforms,
  // whether fitCarcass runs before or after the other detail levels are built.
  distant() {
    if (this.motion.cougarSkin || this.motion.douglasSkin || this.motion.townsendSkin || this.motion.rabbitSkin || this.motion.pondSkin || this.motion.troutSkin || this.motion.frogSkin || this.motion.birdSkin || this.motion.ownLevels) return this.far ||= new SpeciesMesh(this.scene, null, { geo: buildSpecies(this.def, { far:true }).geo, motion:this.motion }, this.mat);
    if (this.levelReady) {
      if (!this.levelReady('Far')) return null;
      return this.far ||= new SpeciesMesh(this.scene, null, { geo: buildSpecies(this.def, { far:true }).geo, motion:this.motion, carcass: this.mat.userData.carcass });
    }
    if (this.motion.elk && !elkReady(this.geo, 'Far')) return null;
    if (this.motion.elk) return this.far ||= new SpeciesMesh(this.scene, null, { geo: distantElk(this.geo, this.motion.elk), motion:this.motion, carcass: this.mat.userData.carcass });
    return this.far ||= new SpeciesMesh(this.scene, null, { geo: simplifyAnimal(this.geo, this.motion.len), motion: this.motion }, this.mat);
  }
  // The close-up model, built in idle time once an animal of this kind is large on screen (see
  // Fauna.closeUp). It shares motion and the fit even with a separate coat.
  closeUp() {
    return this.close ||= new SpeciesMesh(this.scene, null, { geo: buildSpecies(this.def, { close: true }).geo, motion: this.motion, carcass: this.mat.userData.carcass }, this.motion.elk || this.motion.cougarSkin || this.levelReady ? undefined : this.mat);
  }
  grow(cap) {
    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.dispose(); }
    this.cap = cap;
    this.anim = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    this.anim.setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('aAnim', this.anim);
    this.grips = this.motion.canopyFeet ? ['aGripA', 'aGripB', 'aGripC'].map(name => {
      const attribute = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
      attribute.setUsage(THREE.DynamicDrawUsage); this.geo.setAttribute(name, attribute); return attribute;
    }) : null;
    // (ears by mood, ear-mood.js: back, turn, swivel; and how much of its step is a turn, stride.js turnQ)
    this.ears = this.motion.ears || this.motion.steps ? new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4) : null;
    if (this.ears) { this.ears.setUsage(THREE.DynamicDrawUsage); this.geo.setAttribute('aEar', this.ears); }
    this.mesh = new THREE.InstancedMesh(this.geo, this.mat, cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.scene.add(this.mesh);
  }
}

// A kill's decay, carried in its animation phase (it never moves): below -100000, strip, wither and
// dry (0-1) in 64 steps each. The shader (animal-material.js) decodes it and reads the phase as 0.
// Live phases only grow from 0.
export function carcassPhase({ strip = 0, wither = 0, dry = 0 }) {
  const q = v => Math.round(Math.min(1, Math.max(0, v)) * 63);
  return -(100000 + q(strip) + q(wither) * 64 + q(dry) * 4096);
}

// Visitors use the same instanced models, one pool per look.
export const PERSON_LOOKS = Array.from({ length: 8 }, (_, look) => ({ key: 'person' + look, sprite: { kind: 'person', look } }));
export const SNORKEL_LOOKS = Array.from({ length: 8 }, (_, look) => ({ key: 'snorkel' + look, sprite: { kind: 'person', look, snorkel: true } }));

const CLOSE_STALE = 3; // (frames since a kind was last large on screen before a busy page stops building its close-up)

export class Fauna {
  constructor(scene) {
    this.scene = scene;
    this.species = new Map(); this.keys = new WeakMap();
    // Rendering switch: draw simplified models for animals smaller than FAR_PIXELS on screen.
    // Ecology, poses, contact and picking never read it.
    this.farModels = true; this.pixelsPerUnit = Infinity;
    // and close-up models for animals larger than CLOSE_PIXELS, built one at a time when the page is idle
    this.closeModels = true; this.closeWanted = new Set(); this.closeBuilding = false; this.frame = 0;
    this.prepare = null; // (the renderer's: a mesh's coat sent to the graphics chip and its shader finished, off the frame)
    this.waits = asNeeded; // (only on the game's own page, as its models: checks and review pages draw a new animal at once)
    this.opening = false; this.nearWanted = new Map(); // (looks asked for before they were built: shown)
    this.farWanted = new Set(); // (kinds small on screen whose distant model waits for idle time, see distant)
    this.tracked = [];
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3();
    this.yAxis = new THREE.Vector3(0, 1, 0); this.zAxis = new THREE.Vector3(0, 0, 1); this.xAxis = new THREE.Vector3(1, 0, 0); this.qp = new THREE.Quaternion();
  }
  pool(def) {
    const key = this.modelKey(def);
    let p = this.species.get(key);
    if (!p) { p = new SpeciesMesh(this.scene, def); this.species.set(key, p); }
    return p;
  }
  // (asked several times per animal per frame: the string is kept per look, made again only if its key or map changes)
  modelKey(def) {
    const kept = this.keys.get(def);
    if (kept && kept.key === def.key && kept.mapId === def.mapId) return kept.s;
    const s = `${def.mapId || 'shared'}:${def.key}`;
    this.keys.set(def, { key: def.key, mapId: def.mapId, s });
    return s;
  }
  motion(def) { return this.pool(def).motion; }
  // May this look be drawn this frame? Not until its model is downloaded, built, and its coat and shader are
  // ready: drawn sooner, the frame waits for all of it (up to a second on an iPhone, 0081). Asking is what
  // starts that. Where models load up front (node, checks, review pages: waits), and while the opening view is built behind the loading screen,
  // it's built on the spot.
  shown(def) {
    if (!arrived(def)) return false;
    if (!this.waits || !this.prepare || this.opening) return true;
    const key = this.modelKey(def), p = this.species.get(key);
    if (!p) { this.nearWanted.set(key, def); this.buildLater(); return false; }
    if (!p.settled) this.settle(p);
    return p.ready;
  }
  // The tip of its snout at rest, in model units: the middle of its foremost points (a snake grips its
  // catch there, actors-common.js preyInJaws). Measured once per model.
  snout(def) {
    const p = this.pool(def);
    if (!p.snout) {
      const pos = p.geo.attributes.position, box = p.motion.revealBounds, from = box.max.x - (box.max.x - box.min.x) * 0.03, sum = [0, 0, 0];
      let n = 0;
      for (let i = 0; i < pos.count; i++) if (pos.getX(i) >= from) { sum[0] += pos.getX(i); sum[1] += pos.getY(i); sum[2] += pos.getZ(i); n++; }
      p.snout = sum.map(v => v / n);
    }
    return p.snout;
  }
  // How far forward of its origin the model reaches with its head fully lowered (antler or horn
  // tips, in model units): two rivals stand so these just interlock. Measured once per model.
  headReach(def) {
    const p = this.pool(def);
    if (p.reach == null) {
      const pos = p.geo.attributes.position, part = p.geo.attributes.aPart, piv = p.geo.attributes.aPivot;
      const ang = -(p.motion.head ?? 0.9), c = Math.cos(ang), s = Math.sin(ang);
      let reach = 0;
      for (let k = 0; k < pos.count; k++) {
        let x = pos.getX(k);
        if (part.getX(k) > 7.5) x = piv.getX(k) + (x - piv.getX(k)) * c - (pos.getY(k) - piv.getY(k)) * s;
        reach = Math.max(reach, x);
      }
      p.reach = reach;
    }
    return p.reach;
  }
  // How far forward of its origin the model's nose reaches, in model units (a wrasse feeding on
  // a starfish puts its mouth on it). Measured once per model.
  noseReach(def) {
    const p = this.pool(def);
    if (p.nose == null) {
      const pos = p.geo.attributes.position;
      let nose = 0;
      for (let k = 0; k < pos.count; k++) nose = Math.max(nose, pos.getX(k));
      p.nose = nose;
    }
    return p.nose;
  }
  // How tall the model stands, in model units (eye level steps back from a giraffe or an
  // elephant by it: the sprite's own numbers leave out a giraffe's neck). Measured once per model.
  height(def) { return this.box(def).height; }
  // Its longest side, nose to tail or feet to head, in model units (watch mode zooms in by it).
  extent(def) { const b = this.box(def); return Math.max(b.height, b.len); }
  box(def) {
    const p = this.pool(def);
    if (!p.box) { p.geo.computeBoundingBox(); const b = p.geo.boundingBox; p.box = { height: b.max.y - b.min.y, len: b.max.x - b.min.x, x0: b.min.x, x1: b.max.x, y0: b.min.y, y1: b.max.y, half: Math.max(b.max.z, -b.min.z) }; }
    return p.box;
  }
  // pixelsPerUnit: screen pixels per scene unit this frame (Infinity draws every animal in detail).
  // eye: { x, y, z, scale } for a perspective camera (see perspectiveScale), whose pixels per unit
  // fall off with each animal's distance.
  begin(pixelsPerUnit = Infinity, eye = null) {
    this.pixelsPerUnit = pixelsPerUnit; this.eye = eye; this.frame++;
    this.tracked = []; // (where the tracked animals went this frame, for look-through.js)
    for (const p of this.species.values()) { p.count = 0; if (p.far) p.far.count = 0; if (p.close) p.close.count = 0; }
  }
  // Has the renderer get a new model ready to draw: its coat loaded and on the graphics chip, its shader
  // linked. Drawn before that, the frame waits for both (50-240 ms for a sculpted animal's first sight). Until
  // then distant and closeUp keep the usual model on screen. Something stuck is drawn anyway after 5 seconds.
  async settle(p) {
    if (!p || !this.prepare || p.settled) return p?.settled;
    p.ready = false;
    let timer;
    p.settled = Promise.race([this.prepare(p.mesh), new Promise(r => { timer = setTimeout(r, 5000); })])
      .catch(() => {}).then(() => { clearTimeout(timer); p.ready = true; });
    return p.settled;
  }
  // The close-up model if it's ready; otherwise null, and it's built when the page is next idle
  // (one per idle moment: the finest take a few tens of milliseconds, several times that on a slow
  // laptop). When the wait times out instead (a busy page with no idle time between frames), only a
  // kind still drawn large in the last few frames is built; one the camera has left is dropped from
  // the queue, and asked for again the next time it's large on screen.
  closeUp(near) {
    near.closeFrame = this.frame;
    if (near.close || !near.def) return near.close?.ready ? near.close : null;
    if (near.motion.cougarSkin && !cougarReady()) return null;
    if (near.levelReady && !near.levelReady('Close')) return null;
    if (near.motion.elk && !elkReady(near.geo,'Elk')) return null;
    this.closeWanted.add(near);
    this.buildLater();
    return null;
  }
  // The distant model if it's ready. Otherwise the usual model stands in for it and the distant
  // one is built when the page is next idle, like a close-up: built on the spot, it was a second
  // long pause in the frame that first drew a kind (a slow laptop: tens of milliseconds more on
  // top of the usual model's own build). In node, with no idle time, it's built on the spot.
  distant(near) {
    if (near.far) return near.far.ready ? near.far : near;
    if (typeof window === 'undefined') return near.distant();
    if (near.levelReady && !near.levelReady('Far')) return near;
    if (near.motion.elk && !elkReady(near.geo,'Far')) return near;
    near.farFrame = this.frame;
    this.farWanted.add(near);
    this.buildLater();
    return near;
  }
  // One waiting model per idle moment: animals not on screen at all until theirs is built, then distant
  // models (cheaper than close ones). When the wait
  // times out (a busy page), a kind no longer drawn at that size is dropped from the queue first.
  buildLater() {
    if (this.closeBuilding || typeof window === 'undefined') return;
    this.closeBuilding = true;
    const idle = window.requestIdleCallback ? f => window.requestIdleCallback(f, { timeout: 1000 }) : f => setTimeout(f, 50);
    const step = deadline => {
      if (deadline?.didTimeout) {
        for (const p of this.farWanted) if (p.far || this.frame - p.farFrame > CLOSE_STALE) this.farWanted.delete(p);
        for (const p of this.closeWanted) if (this.frame - p.closeFrame > CLOSE_STALE) this.closeWanted.delete(p);
      }
      const look = this.nearWanted.entries().next().value;
      const far = look ? null : this.farWanted.values().next().value, next = look || far ? null : this.closeWanted.values().next().value;
      if (look) { this.nearWanted.delete(look[0]); this.settle(this.pool(look[1])); }
      else if (far) { this.farWanted.delete(far); this.settle(far.distant()); }
      else if (next) { this.closeWanted.delete(next); this.settle(next.closeUp()); }
      if (this.nearWanted.size || this.farWanted.size || this.closeWanted.size) idle(step); else this.closeBuilding = false;
    };
    idle(step);
  }
  // One animal this frame. scale converts model pixels to scene units. detail keeps the full
  // model whatever its size (the selected or followed animal). remains, for a kill:
  // { strip, wither, dry } (see carcassDecay in render3d/carcass-decay.js): its flesh drawn back onto
  // its bones, and its coat dulled as it dries.
  // ear: [back, turn, swivel] (ear-mood.js), or null for ears at rest. turn: its step's turn and its head's lead in one number (turn-bend.js packTurn).
  add(def, x, y, z, yaw, scale, phase, gait, fly, graze, pitch = 0, roll = 0, grips = null, detail = false, remains = null, ear = null, turn = 0, shade = 0, rack = 0) {
    const near = this.pool(def);
    const e = this.eye, ppu = e ? e.scale / Math.max(0.05, Math.hypot(x - e.x, y - e.y, z - e.z)) : this.pixelsPerUnit;
    const pixels = near.motion.len * scale * ppu;
    const p = this.farModels && !detail && pixels < FAR_PIXELS ? this.distant(near)
      : this.closeModels && Number.isFinite(pixels) && pixels > CLOSE_PIXELS && this.closeUp(near) || near;
    if (p.count >= p.cap) {
      // carry over what this frame has already written, then grow
      const oldM = p.mesh.instanceMatrix.array.slice(0, p.count * 16), oldA = p.anim.array.slice(0, p.count * 4), n = p.count;
      const oldGrips = p.grips?.map(a => a.array.slice(0, n * 4)), oldEars = p.ears?.array.slice(0, n * 4);
      p.grow(p.cap * 2);
      p.mesh.instanceMatrix.array.set(oldM); p.anim.array.set(oldA); p.count = n;
      oldGrips?.forEach((a, i) => p.grips[i].array.set(a));
      if (oldEars) p.ears.array.set(oldEars);
    }
    const k = p.count++;
    if (detail) this.tracked.push({ pool: p, k });
    this.q.setFromAxisAngle(this.yAxis, yaw);
    if (pitch) this.q.multiply(this.qp.setFromAxisAngle(this.zAxis, pitch)); // nose up or down (a leaping fish)
    if (roll) this.q.multiply(this.qp.setFromAxisAngle(this.xAxis, roll)); // over on its side (a kill)
    this.m.compose(this.v.set(x, y, z), this.q, this.s.set(scale, scale, scale));
    p.mesh.setMatrixAt(k, this.m);
    const a = p.anim.array;
    a[k * 4] = remains ? carcassPhase(remains) : phase; a[k * 4 + 1] = gait; a[k * 4 + 2] = fly; a[k * 4 + 3] = grips ? Math.min(-1, graze) : graze; // (on a branch -1 says gripping; a howler's roar rides below it: howler-roar.js)
    if (p.ears) { const e = p.ears.array; e[k * 4] = packEar(ear ? ear[0] : 0, shade); e[k * 4 + 1] = packEar(ear ? ear[1] : 0, rack); e[k * 4 + 2] = ear ? ear[2] : 0; e[k * 4 + 3] = turn; }
    if (p.grips) {
      // Four xyz offsets occupy three attributes, staying within WebGL's
      // minimum attribute budget. Primates do not use the grazing slot.
      // (written straight in, the same twelve numbers in the same order, without making arrays for
      // them per animal per frame; anything but four Vector3s goes the general way)
      const ga = p.grips[0], gb = p.grips[1], gc = p.grips[2];
      if (!grips) { ga.setXYZW(k, 0, 0, 0, 0); gb.setXYZW(k, 0, 0, 0, 0); gc.setXYZW(k, 0, 0, 0, 0); }
      else if (grips.length === 4 && grips[0]?.isVector3 && grips[1]?.isVector3 && grips[2]?.isVector3 && grips[3]?.isVector3) {
        const a = grips[0], b = grips[1], c = grips[2], d = grips[3];
        ga.setXYZW(k, a.x, a.y, a.z, b.x); gb.setXYZW(k, b.y, b.z, c.x, c.y); gc.setXYZW(k, c.z, d.x, d.y, d.z);
      } else {
        const offsets = grips.flatMap(v => v.toArray());
        p.grips.forEach((attribute, i) => attribute.setXYZW(k, ...offsets.slice(i * 4, i * 4 + 4)));
      }
    }
  }
  end() {
    for (const near of this.species.values()) {
      endPool(near);
      if (near.far) endPool(near.far);
      if (near.close) endPool(near.close);
    }
  }
  clear() { this.begin(); this.end(); }
}
