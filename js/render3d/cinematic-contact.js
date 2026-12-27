// Tighter occlusion under nearby stems, stones and planted feet. The broad
// shadows under animals and the cast-off fallback under plants stay separate.
import * as THREE from 'three';
import { BORDER, LEVEL } from '../config.js';
import { contactShadow } from './geometry/features.js';
import { GeometryIndex } from './geometry-index.js';
import { withMistFade } from './atmosphere.js';
import { floraChunkKey } from './flora-changes.js';
import { surfaceHeight } from './riverbanks.js';
import { DIP_SLOT, DIP_STRIDE, SPLAY } from './animals/neck-dip.js';
import { CLOSE_PIXELS } from './animals/animal-lod.js';

const RANGE = 8, CAP = 384, FEET = 48;
const smooth = THREE.MathUtils.smoothstep;

// Use the actual soles and hip pivots of the ordinary model shared by both
// distances. Measure at most one new model per frame. No model is built here.
function soles(pool) {
  const { position, aPivot, aPart } = pool.geo.attributes, L = pool.motion.len;
  const feet = Array.from({ length: 4 }, () => ({ y: Infinity, x: 0, z: 0, n: 0 }));
  for (let k = 0; k < position.count; k++) {
    const f = feet[aPart.getX(k) - 1];
    if (!f || position.getY(k) >= f.y) continue;
    f.y = position.getY(k); f.px = aPivot.getX(k); f.py = aPivot.getY(k);
  }
  if (feet.some(f => !Number.isFinite(f.y))) return [];
  for (let k = 0; k < position.count; k++) {
    const f = feet[aPart.getX(k) - 1];
    if (!f || position.getY(k) > f.y + .02 * L) continue;
    f.x += position.getX(k); f.z += position.getZ(k); f.n++;
  }
  for (const f of feet) { f.x /= f.n; f.z /= f.n; }
  return feet;
}

export class GroundContacts {
  constructor(r) {
    this.r = r;
    this.models = new WeakMap();
    this.point = new THREE.Vector3();
    this.matrix = new THREE.Matrix4();
    this.ground = (x, z) => r.terrain.vhDrawn[r.world.vi(x, z)] * LEVEL;
    this.water = (x, z) => {
      const a = r.terrain.shoreVertices, i = r.world.vi(x, z) * 2;
      return a[i + 1] ? a[i] : NaN;
    };

    // One dynamic batch. Drape the three existing rings over the same A-C
    // triangles as the ground. A single tilted plane clips at a bank's crease.
    const src = contactShadow(10), template = new GeometryIndex().get(src);
    this.disc = template.attributes.position;
    this.falloff = template.attributes.color;
    const geo = new THREE.BufferGeometry(), n = this.disc.count * CAP;
    this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.col = new THREE.BufferAttribute(new Uint8Array(n * 4).fill(255), 4, true).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.pos);
    geo.setAttribute('color', this.col);
    this.step = template.index.count;
    const indices = new Uint16Array(CAP * this.step);
    for (let i = 0; i < indices.length; i++) indices[i] = template.index.getX(i % this.step) + Math.floor(i / this.step) * this.disc.count;
    geo.setIndex(new THREE.BufferAttribute(indices, 1));
    src.dispose();
    const material = withMistFade(new THREE.MeshBasicMaterial({
      color: r.actors.shadowMat.color, vertexColors: true, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    }));
    this.mesh = new THREE.Mesh(geo, material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 1;
    this.attributes = [this.pos, this.col];
    this.last = new Float64Array(CAP * 4);
    r.scene.add(this.mesh);
  }

  add(x, z, radius, alpha, soleY) {
    if (this.count >= this.limit) return;
    const d2 = (x - this.x) ** 2 + (z - this.z) ** 2;
    if (d2 >= RANGE * RANGE) return;
    const w = this.r.world;
    // Stop before the horizon melt, even when following an animal beyond the fence.
    const edge = BORDER + Math.min(x, z, w.w - x, w.h - z);
    alpha *= (1 - smooth(d2, 16, RANGE * RANGE)) * smooth(edge, 7.5, 10);
    if (soleY != null) {
      const lift = soleY - surfaceHeight(this.ground, x, z);
      // An embedded hoof is planted. The model stands on bilinear heights,
      // which can be lower than the visible triangles along their diagonal.
      alpha *= 1 - smooth(lift, .12 * radius, .95 * radius);
    }
    if (alpha < .005) return;
    const tx = Math.floor(x), tz = Math.floor(z);
    if (w.inb(tx, tz) && w.flood[w.idx(tx, tz)]) return;
    const terrain = this.r.terrain;
    if (terrain.waterNear[(tz + BORDER) * terrain.TW + tx + BORDER] &&
        surfaceHeight(this.ground, x, z) <= surfaceHeight(this.water, x, z) + .008) return;
    const i = this.count++, o = i * 4, last = this.last;
    if (i < this.kept && x === last[o] && z === last[o + 1] && radius === last[o + 2] && alpha === last[o + 3]) return;
    last[o] = x; last[o + 1] = z; last[o + 2] = radius; last[o + 3] = alpha;
    this.first = Math.min(this.first, i);
    this.end = i + 1;
    const { disc, falloff, pos, col } = this;
    for (let k = 0, j = i * disc.count; k < disc.count; k++, j++) {
      const px = x + radius * disc.getX(k), pz = z + radius * disc.getZ(k);
      const h = surfaceHeight(this.ground, px, pz), tx = Math.floor(px), tz = Math.floor(pz);
      let a = alpha * falloff.getW(k) ** 2;
      if (w.inb(tx, tz) && w.flood[w.idx(tx, tz)]) a = 0;
      else if (terrain.waterNear[(tz + BORDER) * terrain.TW + tx + BORDER]) {
        const level = surfaceHeight(this.water, px, pz);
        if (Number.isFinite(level)) a *= smooth(h - level, .008, .05);
      }
      pos.setXYZ(j, px, h + .001, pz);
      col.array[4 * j + 3] = Math.round(255 * a);
    }
  }

  plants(key, size, opacity) {
    const { flora } = this.r, pool = flora.pools.get(key);
    if (!pool) return;
    const step = flora.chunkSize, reach = RANGE + 1;
    // One extra tile because the source tile owns pieces across the chunk boundary.
    const x0 = Math.floor((this.x - reach + BORDER) / step) * step - BORDER;
    const z0 = Math.floor((this.z - reach + BORDER) / step) * step - BORDER;
    for (let x = x0; x <= this.x + reach; x += step) for (let z = z0; z <= this.z + reach; z += step) {
      const p = pool.subs.get(floraChunkKey(x, z, step));
      if (!p) continue;
      for (let k = 0; k < p.n; k++) {
        const m = p.m[k];
        if (Math.abs(m[12] - this.x) > RANGE || Math.abs(m[14] - this.z) > RANGE) continue;
        this.add(m[12], m[14], Math.min(.42, size * Math.hypot(m[0], m[1], m[2])), opacity);
      }
    }
  }

  animals() {
    const fauna = this.r.actors.fauna, eye = fauna.eye;
    let measured = false;
    // The lens subject gets first claim on the fixed foot budget, even in a herd.
    const tracked = fauna.tracked;
    for (let pass = tracked.length ? 0 : 1; pass < 2; pass++) {
      for (const base of fauna.species.values()) {
        if (base.def.move !== 'ground' || base.motion.sprawl || base.motion.slither || base.motion.primate) continue;
        const mo = base.motion;
        for (let p = base; p; p = p.close) {
          if (!p.count) continue;
          const n = pass ? p.count : tracked.length;
          for (let j = 0; j < n; j++) {
            if (!pass && tracked[j].pool !== p) continue;
            const i = pass ? j : tracked[j].k;
            if (i >= p.count) continue;
            if (pass && tracked.length && tracked.some(t => t.pool === p && t.k === i)) continue;
            if (this.count >= this.limit) return;
            const a = p.anim.array, o = i * 4;
            if (a[o + 2] !== 0 || a[o] < -99999) continue; // no leaps, folded legs or remains
            p.mesh.getMatrixAt(i, this.matrix);
            const m = this.matrix.elements, length = mo.len * this.matrix.getMaxScaleOnAxis();
            const ppu = eye ? eye.scale / Math.max(.05, Math.hypot(m[12] - eye.x, m[13] - eye.y, m[14] - eye.z)) : fauna.pixelsPerUnit;
            const strength = smooth(length * ppu, CLOSE_PIXELS, 120);
            if (!strength || Math.abs(m[12] - this.x) > RANGE || Math.abs(m[14] - this.z) > RANGE) continue;
            if (!this.models.has(base)) {
              if (measured) continue;
              this.models.set(base, soles(base)); measured = true;
            }
            // The ordinary alternating swing and bob from animatePart. During
            // a grazing dip the foreleg folds in place and splays out slightly.
            const feet = this.models.get(base), gait = Math.min(1.35, a[o + 1]), beat = Math.sin(a[o]);
            const dip = mo.dip ? Math.max(0, a[o + 3] - DIP_SLOT) : 0;
            const swing = mo.rabbitSkin ? 0 : beat * mo.leg * gait * (1 - DIP_STRIDE * Math.min(1, dip));
            const c = Math.cos(swing), s = Math.sin(swing), bob = mo.rabbitSkin ? 0 : Math.abs(beat) * mo.bob * gait; // (a hopping rabbit's soles are planted: brush-rabbit.js)
            for (let k = 0; k < feet.length; k++) {
              const f = feet[k], dx = f.x - f.px, dy = f.y - f.py, sn = k === 0 || k === 3 ? s : -s;
              const z = f.z + (k < 2 ? Math.sign(f.z) * f.py * SPLAY * dip : 0);
              const q = this.point.set(f.px + dx * c - dy * sn, f.py + dy * c + dx * sn + bob, z).applyMatrix4(this.matrix);
              this.add(q.x, q.z, .12 * length, strength * (this.r.sun.castShadow ? .42 : .34), q.y);
            }
          }
        }
      }
    }
  }

  update(center, opacity) {
    const { terrain, sun } = this.r, banks = terrain.banks;
    this.x = center.x; this.z = center.z;
    if (this.hv !== terrain.hv || this.waterAt !== terrain.waterAt || this.flood !== terrain.flood) {
      this.hv = terrain.hv; this.waterAt = terrain.waterAt; this.flood = terrain.flood;
      this.kept = 0;
    }
    this.first = CAP; this.end = this.count = 0;
    // Keep static slots first so a pair of lifted feet doesn't move an entire
    // wood in the buffer. The existing full-size plant contact stands in alone
    // while cast shadows are disabled, including an emergency drop.
    this.limit = CAP - FEET;
    if (sun.castShadow) this.plants('contact', .68, .38);
    const rock = sun.castShadow ? .35 : .41;
    this.plants('rocks:0', .4, rock);
    this.plants('rocks:1', .4, rock);
    for (let z = Math.floor(this.z - RANGE); z <= this.z + RANGE; z++) for (let x = Math.floor(this.x - RANGE); x <= this.x + RANGE; x++) {
      const stones = banks.stonesAt(x, z);
      if (stones) for (const p of stones) if (!p.wet) this.add(p.x, p.z, p.size * 2.15, rock);
    }
    this.limit = this.count + FEET;
    this.animals();
    this.kept = this.count;
    this.mesh.material.opacity = opacity;
    this.mesh.geometry.setDrawRange(0, this.count * this.step);
    this.mesh.visible = this.count > 0;
    if (this.end) {
      for (const attr of this.attributes) {
        const size = this.disc.count * attr.itemSize;
        attr.clearUpdateRanges();
        attr.addUpdateRange(this.first * size, (this.end - this.first) * size);
        attr.needsUpdate = true;
      }
    }
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
