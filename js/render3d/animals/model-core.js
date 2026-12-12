// Shared animal geometry primitives, paints, body parts and sculpting helpers.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { weldVertices as mergeVertices } from '../geometry/weld.js';

// Body parts the shader knows how to move.
// (a head-part vertex on the skull carries this as its pivot's z: Model.add, neck-dip.js)
const SKULL_Z = 1;
const P = { BODY: 0, LEG_FL: 1, LEG_FR: 2, LEG_BL: 3, LEG_BR: 4, TAIL: 5, WING_L: 6, WING_R: 7, HEAD: 8, TONGUE: 9, FRUIT: 10, SPINE: 11 };
// (SPINE: a snake's body, whose every vertex carries its ring's point on the spine as its pivot)

// ---------------------------------------------------------------- colour helpers
const colorCache = new Map();
function col(c) {
  if (c instanceof THREE.Color) return c;
  let out = colorCache.get(c);
  if (!out) { out = new THREE.Color(c); colorCache.set(c, out); }
  return out;
}
const shade = (c, f) => { const o = col(c).clone(); return f < 0 ? o.multiplyScalar(1 + f) : o.lerp(col('#ffffff'), f); };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const tmp = new THREE.Color();
const solid = c => { const k = col(c); return () => k; };
// countershading: darker back, lighter belly, blended over the part's own height
const grad = (top, bottom, at = -0.2, soft = 0.45) => {
  const a = col(top), b = col(bottom);
  return u => tmp.copy(b).lerp(a, smooth(at - soft, at + soft, u.y));
};
// Cellular (Voronoi) pattern in model space: returns [gap between the two nearest cell points,
// a hash of the nearest cell]. Irregular polygons with seams, for giraffe patches and tortoise plates.
function cells(p, size) {
  const x = p.x / size, y = p.y / size, z = p.z / size, ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  let d1 = 9, d2 = 9, id = 0;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
    const cx = ix + a, cy = iy + b, cz = iz + c;
    const d = Math.hypot(cx + hash3(cx, cy, cz) - x, cy + hash3(cy, cz, cx) - y, cz + hash3(cz, cx, cy) - z);
    if (d < d1) { d2 = d1; d1 = d; id = hash3(cx * 1.3, cy * 1.7, cz * 2.1); } else if (d < d2) d2 = d;
  }
  return [d2 - d1, id];
}
const hash3 = (x, y, z) => { const h = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return h - Math.floor(h); };

// ---------------------------------------------------------------- geometry builder
const SPH = new THREE.SphereGeometry(1, 12, 9);
const SPH_LO = new THREE.SphereGeometry(1, 7, 5);
const SPH_HI = new THREE.SphereGeometry(1, 24, 16); // for bodies that carry fine markings
const SPH_XL = new THREE.SphereGeometry(1, 56, 36); // (a tiger's ruff)
// The close-up model (see Model.close) swaps these spheres for finer ones and gives limbs, tubes
// and lofts CLOSE times the segments, so outlines stay round when an animal fills the screen.
const FINER = new Map([[SPH, new THREE.SphereGeometry(1, 20, 14)], [SPH_LO, new THREE.SphereGeometry(1, 12, 8)], [SPH_HI, new THREE.SphereGeometry(1, 36, 24)]]);
const CLOSE = 1.6;

// A thin flat shape (fins, wing membranes): drawn in 2D, given a hair of thickness, indexed so it
// merges with the rest of the model. plane 'xz' lays it flat (span along z), 'xy' stands it up.
function flat(draw, plane = 'xy', curveSegments = 8) {
  const shape = new THREE.Shape();
  draw(shape);
  let g = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments });
  g.translate(0, 0, -0.5);
  if (plane === 'xz') g.rotateX(Math.PI / 2);
  g.deleteAttribute('uv'); g.clearGroups();
  return mergeVertices(g);
}
const cylCache = new Map();
function cyl(r0, r1, seg = 7, rings = 1) {
  const k = r0.toFixed(3) + '|' + r1.toFixed(3) + '|' + seg + '|' + rings;
  let g = cylCache.get(k);
  if (!g) { g = new THREE.CylinderGeometry(r1, r0, 1, seg, rings, true).translate(0, 0.5, 0); cylCache.set(k, g); }
  return g;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const Q = new THREE.Quaternion(), E = new THREE.Euler(), UP = V(0, 1, 0);
const place = (pos, rot, scl) => new THREE.Matrix4().compose(V(...pos), Q.setFromEuler(E.set(rot[0], rot[1], rot[2])).clone(), V(...scl));

// Wing planforms: a thin two-faced grid in xz. Chord runs along x (leading edge at +0.5), span
// along z from the shoulder (0) to the tip (1, mirrored for the right wing). The grid has
// interior vertices, so feather zones and colour bands can be painted across it.
//   round: songbirds, woodpeckers, owls: bowed leading edge, rounded tip, scalloped feather tips
//   pointed: hummingbirds, ducks, kingfishers, parrots: swept back to a sharp tip
//   fingered: eagles, hawks, herons: broad, with the outer primaries spread like fingers
//   manta: a ray's pectoral fin, in body lengths, from the midline (root deep inside the body) to the tip;
//     an edge function's third value thins the fin toward its tip
const WING_CACHE = new Map();
const PLANFORM = {
  round: t => [0.5 + 0.1 * Math.sin(Math.PI * t) - 0.55 * t ** 4, -0.5 + 0.34 * t * t - 0.05 * Math.abs(Math.sin(Math.PI * t * 7))],
  pointed: t => [0.5 - 0.1 * t - 0.55 * t * t + 0.035 * t ** 8, -0.5 + 0.1 * t + 0.25 * t * t - 0.035 * t ** 8 - 0.03 * Math.abs(Math.sin(Math.PI * t * 5)) * (1 - t)],
  fingered: t => [0.5 + 0.05 * Math.sin(Math.PI * t), -0.5 + 0.22 * t * t - 0.04 * Math.abs(Math.sin(Math.PI * t * 6))],
  manta: t => [0.22 - 0.375 * t ** 1.6, -0.22 + 0.06 * t + 0.04 * Math.sin(Math.PI * t), 1 - 0.75 * t],
};
function wingShape(kind, side) {
  const key = kind + side;
  if (WING_CACHE.has(key)) return WING_CACHE.get(key);
  const pos = [], idx = [];
  // a strip of quads between two edge functions, on both faces
  const strip = (edge, t0, t1, N, M) => {
    for (const face of [0.5, -0.5]) {
      const base = pos.length / 3;
      for (let i = 0; i <= N; i++) {
        const t = t0 + (t1 - t0) * i / N, [le, te, thick = 1] = edge(t);
        for (let j = 0; j <= M; j++) pos.push(te + (le - te) * j / M, face * thick, side * t);
      }
      for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
        const a = base + i * (M + 1) + j, b = a + M + 1;
        // wind each face so it points outward (up for the top, down for the bottom), whichever wing it is
        if ((face > 0) === (side > 0)) idx.push(a, a + 1, b, b, a + 1, b + 1); else idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  };
  if (kind === 'fingered') {
    strip(PLANFORM.fingered, 0, 0.66, 12, 5);
    for (let f = 0; f < 5; f++) {
      const cx = 0.38 - f * 0.16, tip = 1.0 - Math.abs(f - 1.3) * 0.05, w = 0.075;
      strip(t => { const k = (t - 0.6) / (tip - 0.6), half = w * (1 - k * 0.6); const c = cx - k * 0.08; return [c + half, c - half]; }, 0.6, tip, 4, 1);
    }
  } else strip(PLANFORM[kind] || PLANFORM.round, 0, 1, 18, 5);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  WING_CACHE.set(key, g);
  return g;
}

class Model {
  // close: build the close-up model, same shapes in finer segments (see FINER)
  constructor(close = false) { this.parts = []; this.hard = false; this.skull = false; this.coats = []; this.close = close; }
  seg(n) { return this.close ? Math.round(n * CLOSE) : n; }
  finer(geo) { return this.close ? FINER.get(geo) ?? geo : geo; }
  // geo: a unit primitive; m: where it goes; paint(unitPos, worldPos) -> colour.
  // ext: a second placement (wings spread out), blended in by the shader when flying.
  // paintGeo: optional geometry whose positions are handed to paint() instead of geo's own
  // extSrc: optional geometry the ext placement is applied to, when geo itself was pre-shaped
  // hard: horn, antler or tusk, which a kill's skeleton keeps (also everything added while
  // this.hard is set; see build)
  // gloss: 1 a slight shine (a wet nose, hooves; horns, antlers and tusks have it anyway), 2 an eye
  // skull / neck: of the head part, which piece rides the skull rigidly when a grazer dips its neck
  // (neck-dip.js): skull pieces (and every hard one: antlers, horns) turn with the head as one, neck
  // pieces (the default, and a mane laid along the neck: neck: true) bend with the neck. Carried in
  // the head part's pivot z (SKULL_Z). The old nod (no dip) turns a skull piece fully too, only the neck
  // fading out behind the pivot (animal-material.js), so ears and racks never stay behind.
  add(geo, m, paint, { part = P.BODY, pivot = null, ext = null, paintGeo = null, extSrc = null, hard = false, gloss = 0, skull = null, neck = false, ear = false } = {}) {
    if (!paintGeo && !extSrc) geo = this.finer(geo); // (a paint or pose geometry must keep its vertices)
    const unit = geo.clone();
    const paintPos = (paintGeo || unit).attributes.position;
    if (unit.attributes.uv) unit.deleteAttribute('uv');
    const g = unit.clone().applyMatrix4(m);
    const n = g.attributes.position.count;
    const color = new Float32Array(n * 3), u = new THREE.Vector3(), p = new THREE.Vector3();
    const fn = typeof paint === 'function' ? paint : solid(paint);
    for (let i = 0; i < n; i++) {
      u.fromBufferAttribute(paintPos, i);
      p.fromBufferAttribute(g.attributes.position, i);
      const c = fn(u, p);
      color[i * 3] = c.r; color[i * 3 + 1] = c.g; color[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(color, 3));
    // (a coat the shader marks per pixel: the paint coordinate, and which of the model's coats)
    if (fn.coat) {
      // (fn.coatFade(u, p): 1 where the markings show, 0 where the vertex colour shows alone)
      const slot = this.coatSlot(fn.coat), coat = new Float32Array(n * 4), fade = fn.coatFade;
      for (let i = 0; i < n; i++) { coat[i * 4] = paintPos.getX(i); coat[i * 4 + 1] = paintPos.getY(i); coat[i * 4 + 2] = paintPos.getZ(i); coat[i * 4 + 3] = fade ? slot - 0.45 * (1 - fade(u.fromBufferAttribute(paintPos, i), p.fromBufferAttribute(g.attributes.position, i))) : slot; }
      g.setAttribute('aCoat', new THREE.BufferAttribute(coat, 4));
    }
    g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(n).fill(part), 1));
    const onSkull = part === P.HEAD && !neck && (skull ?? (this.skull || hard || this.hard));
    const pv = pivot || [0, 0, 0], piv = new Float32Array(n * 3), pz = onSkull ? SKULL_Z : pv[2];
    for (let i = 0; i < n; i++) { piv[i * 3] = pv[0]; piv[i * 3 + 1] = pv[1]; piv[i * 3 + 2] = pz; }
    g.setAttribute('aPivot', new THREE.BufferAttribute(piv, 3));
    const e = ext ? (extSrc || unit).clone().applyMatrix4(ext) : g;
    g.setAttribute('aExt', e.attributes.position.clone());
    g.setAttribute('aExtN', e.attributes.normal.clone());
    if (hard || this.hard) g.userData = { ...g.userData, hard: true }; // (a clone shares its source's userData)
    if (ear) g.userData = { ...g.userData, ear: true }; // (an ear: tools/ear-ride-check.mjs)
    gloss ||= this.sheen || 0; // (sheen: every part of the model shines that little, a raven's glossy plumage)
    if (gloss) g.userData = { ...g.userData, gloss };
    this.parts.push(g);
  }
  ell(pos, r, paint, o = {}) { this.add(o.fine ? SPH_HI : o.lo ? SPH_LO : SPH, place(pos, o.rot || [0, 0, 0], r), paint, o); }
  // A tapered limb from p0 (radius r0) to p1 (radius r1), with rounded ends.
  limb(p0, p1, r0, r1, paint, o = {}) {
    const a = V(...p0), d = V(...p1).sub(a), len = d.length() || 1e-3;
    const q = new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize());
    this.add(cyl(r0, r1, this.seg(o.seg ?? 7), o.rings), new THREE.Matrix4().compose(a, q, V(1, len, 1)), paint, o);
    if (o.caps !== false) {
      this.add(SPH_LO, place(p0, [0, 0, 0], [r0, r0, r0]), paint, o);
      this.add(SPH_LO, place(p1, [0, 0, 0], [r1, r1, r1]), paint, o);
    }
  }
  // A wing: spread sideways from the shoulder when flying, folded along the flank when not.
  // Folded, it wraps around the curve of the body (radius R about the body's axis at fold):
  // leading edge along the top, primaries reaching back toward the tail.
  // front: how far forward of the fold point the folded wing begins (the shoulder)
  // up: how high round the body the folded wing sits (radians up from the flank's midline)
  // R may be a function of the distance forward of the fold point, giving the body's radius there,
  // so a folded wing hugs a body that narrows toward the tail instead of standing off it.
  // vee: the spread wing raised from the shoulder by that angle (a buzzard soaring in a shallow V).
  // under: a painter for the underside of the spread wing, a sheet of its own just below the flight
  // feathers (a spread wing shows its sheet's lower face from above, and a folded one its upper face
  // outward, so one sheet can't be coloured differently above and below); folded, it lies inside the body.
  wing(side, pivot, span, chord, thick, paint, fold, kind = 'round', R = chord, tilt = 0, foldLen = 1, front = span * 0.5 * foldLen, up = 0.3, vee = 0, under = null) {
    // A thin flight-feather layer, with a shorter, softly raised covert layer over its shoulder.
    // Both stay in the same animated part, preserving the species' spread-wing silhouette.
    for (const layer of under ? [0, 1, 2] : [0, 1]) {
      const coverts = layer === 1, below = layer === 2;
      const shape = coverts ? 'round' : kind, source = wingShape(shape, side);
      const unit = source.clone(), paintGeo = source.clone(), paintPos = paintGeo.attributes.position;
      const spreadPos = unit.attributes.position;
      for (let i = 0; i < spreadPos.count; i++) {
        const x = spreadPos.getX(i), y = spreadPos.getY(i), t = Math.abs(spreadPos.getZ(i));
        if (coverts) {
          const dome = Math.sin(Math.PI * t) * Math.max(0, 1 - 4 * x * x);
          spreadPos.setXYZ(i, x * 0.7 + 0.12, y * 0.65 + 0.9 + dome * 0.5, side * t * 0.66);
          paintPos.setXYZ(i, x * 0.7 + 0.12, y, side * t * 0.66);
        }
      }
      unit.computeVertexNormals();
      const ext = place([pivot[0] - chord * 0.25, pivot[1] - (below ? thick * 0.9 : 0), pivot[2]], [-side * vee, 0, 0], [chord * 1.9, below ? thick * 0.5 : thick, span * 1.7]);
      const g = source.clone(), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), t0 = Math.abs(p.getZ(i));
        const [leading, trailing] = (PLANFORM[shape] || PLANFORM.round)(t0);
        let across = Math.max(0, Math.min(1, (x - trailing) / Math.max(0.001, leading - trailing))) - 0.5;
        let t = coverts ? t0 * 0.66 : t0;
        // Fold spread primaries over one another, keeping their old compact reach.
        if (!coverts && kind === 'fingered' && t > 0.56) {
          across *= 1 - smooth(0.56, 0.64, t) * 0.85;
          t = 0.56 + (t - 0.56) * 0.55;
        }
        // The folded outline is independent of the spread planform: broad near the shoulder,
        // tapering all the way to the tailward tip, instead of a narrow neck and blunt paddle.
        const taper = 0.045 + 0.955 * Math.pow(1 - (coverts ? t : t0), kind === 'pointed' ? 0.85 : 0.65);
        const shoulder = 0.8 + 0.2 * Math.sin(Math.PI * Math.min(1, t / 0.3));
        const width = chord * 0.95 * taper * shoulder;
        const edge = coverts ? 1 - smooth(0.65, 1, t0) : 1;
        const wrap = width * (coverts ? 0.2 + across * 0.72 * edge : across);
        const lift = coverts ? thick * (0.9 + Math.sin(Math.PI * t0) * (1 - 4 * across * across) * 0.6) : 0;
        const along = span * 1.2 * foldLen * t, lx = front - along, Rx = typeof R === 'function' ? R(lx) : R * (1 - 0.3 * t * t), th = up + wrap / Rx;
        const r = (Rx + y * thick * (coverts ? 0.8 : 1.2) + chord * 0.01 + lift) * (below ? 0.55 : 1);
        // Retain the body wrap and upright-body tilt, so the new layers don't stand off the flank.
        const ly = r * Math.sin(th) - along * 0.06, c = Math.cos(tilt), sn = Math.sin(tilt);
        p.setXYZ(i, fold[0] + lx * c - ly * sn, fold[1] + lx * sn + ly * c, side * r * Math.cos(th));
      }
      g.computeVertexNormals();
      this.add(g, new THREE.Matrix4(), below ? under : paint, { part: side > 0 ? P.WING_L : P.WING_R, pivot, ext, extSrc: unit, paintGeo });
      g.dispose(); unit.dispose(); paintGeo.dispose();
    }
  }
  // One of the model's per-pixel coats (see pixelCoat), numbered from 1; the same markings share one.
  coatSlot(coat) {
    const key = JSON.stringify([coat.kind, coat.params, coat.dark.getHex(), coat.mid.getHex()]);
    let k = this.coats.findIndex(c => c.key === key);
    if (k < 0) { k = this.coats.length; this.coats.push({ ...coat, key }); }
    return k + 1;
  }
  build() {
    // (unmarked parts of a marked model carry slot 0, so every part has the same attributes)
    if (this.coats.length) for (const p of this.parts) if (!p.attributes.aCoat) p.setAttribute('aCoat', new THREE.BufferAttribute(new Float32Array(p.attributes.position.count * 4), 4));
    const g = mergeGeometries(this.parts);
    g.userData.coats = this.coats;
    g.computeBoundingSphere();
    // the vertex ranges of the horns, antlers and tusks (render3d/carcass-decay.js keeps them on
    // the skeleton, so a kill stays recognisable)
    // and of everything with a shine (animals/animal-surface.js)
    let offset = 0; g.userData.hard = []; g.userData.gloss = []; g.userData.ears = [];
    for (const p of this.parts) {
      const n = p.attributes.position.count;
      if (p.userData.hard) g.userData.hard.push([offset, offset + n]);
      if (p.userData.ear) g.userData.ears.push([offset, offset + n]); // (the ears: tools/ear-ride-check.mjs)
      if (p.userData.hard && !p.userData.matte || p.userData.gloss) g.userData.gloss.push([offset, offset + n, p.userData.gloss || 1]); // (matte: antlers in velvet)
      offset += n;
    }
    return g;
  }
}

// ---------------------------------------------------------------- mammals
function eyes(m, at, rx, ry, rz, r, part, pivot, color = '#15110e') {
  m.eyeSpot ||= [at[0] + rx, at[1] + ry, rz]; // (where the eyes are, for fitting a kill's skull; eyeAt is for eye-shine)
  const first = m.parts.length;
  // (color may be a painter (u, p), for an iris, pupil and rim drawn on the eyeball: it gets the finer
  // sphere, turned so its pole looks along color.gaze ([forward, up, out]); u.y is then 1 at the
  // pupil's middle, so rings of u.y paint a round pupil and iris)
  for (const side of [1, -1]) {
    let rot = [0, 0, 0];
    if (color && color.gaze) {
      const g = new THREE.Vector3(color.gaze[0], color.gaze[1], side * color.gaze[2]).normalize();
      const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), g));
      rot = [e.x, e.y, e.z];
    }
    m.ell([at[0] + rx, at[1] + ry, side * rz], [r, r, r], color, { lo: typeof color !== 'function', fine: !!(color && color.gaze), part, pivot, gloss: 2, rot });
  }
  for (let i = first; i < m.parts.length; i++) m.parts[i].userData.eye = true; // (not solid body for branch clearance)
}

// A mammal's ear (pinna), shared by every species that has one: a thin leaf of skin rolled into a
// funnel at its root and opening out toward the tip, its hollow facing forward and a little out,
// furred on the back and paler inside, with a rounded rim (no cones or blobs).
//   base: the root (sunk a little into the head), tip: where the ear ends; width: across at its
//   widest. o.shape: 'point' (deer, dogs, cats with tall ears), 'round' (bears, rodents, cats),
//   'leaf' (long and broad: zebras, wildebeest, rabbits). o.face: the way the hollow opens before
//   it's squared to the ear's length (default forward, turned out by o.out, 0..1). o.cup: how deep
//   the hollow is. o.inner: the inside's colour; o.tip and o.tipAt: a darker tip from that share of
//   the length up; o.rim: the edge's colour; o.spot: a spot behind. o.part and o.pivot: the head's (pass the head's options).
const EAR_SHAPE = {
  point: v => Math.pow(1 - v, 0.75) * (0.7 + 1.3 * Math.sqrt(v)) / 1.08,
  round: v => Math.sqrt(Math.max(0, 1 - ((v - 0.4) / 0.6) ** 2)) * (0.85 + 0.15 * v) / 0.95,
  leaf: v => Math.pow(1 - v, 0.55) * (0.65 + 1.1 * Math.sqrt(v)) / 1.12,
  deer: v => Math.pow(1 - v, 0.6) * (0.2 + 1.6 * Math.sqrt(v)) / 1.0, // (broad, pinched in at the root: a deer's)
};
function pinna(m, base, tip, width, color, o = {}) {
  const Y = V(...tip).sub(V(...base)), len = Y.length();
  Y.normalize();
  const out = o.out ?? 0.3, side = Math.sign(base[2]) || 1;
  const Z = o.face ? V(...o.face) : V(1 - out, 0, side * out);
  Z.addScaledVector(Y, -Z.dot(Y)).normalize();
  const X = Y.clone().cross(Z), shape = EAR_SHAPE[o.shape] || EAR_SHAPE.point;
  const W = width / 2, cup = o.cup ?? 0.55, thick = o.thick ?? 0.07, bend = o.bend ?? 0.08;
  const N = m.seg(8), A = m.seg(12), pos = [], u = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const v = i / N, w = W * Math.max(0.03, shape(v)), at = -0.12 + 1.12 * v; // (from a little inside the head)
    const deep = cup * (1 - 0.55 * v), t = len * thick * (1 - 0.6 * v);
    for (let j = 0; j <= A; j++) {
      const a = j / A * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
      // across: the leaf's width; forward: the hollow (edges curl forward round a recessed middle),
      // with the skin's thickness either side of it, and the whole ear bowing back a little
      const x = w * c, z = deep * w * (c * c - 1) + t * sn - bend * len * v * v, y = len * at;
      pos.push(base[0] + X.x * x + Y.x * y + Z.x * z, base[1] + X.y * x + Y.y * y + Z.y * z, base[2] + X.z * x + Y.z * y + Z.z * z);
      u.push(c, v, sn);
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < A; j++) { const a = i * (A + 1) + j, b = a + A + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  g.computeVertexNormals();
  const unitG = new THREE.BufferGeometry(); unitG.setAttribute('position', new THREE.Float32BufferAttribute(u, 3));
  const outer = col(color), inner = o.inner ? col(o.inner) : outer.clone().lerp(col('#ecdccd'), 0.6), tipC = o.tip ? col(o.tip) : null, rim = o.rim ? col(o.rim) : null, spot = o.spot ? col(o.spot) : null;
  const k = new THREE.Color();
  const paint = uu => {
    // inside: the front face, fading to the outer colour toward the rim
    k.copy(outer).lerp(inner, smooth(0.15, 0.6, uu.z) * smooth(0.95, 0.6, Math.abs(uu.x)) * smooth(1, 0.75, uu.y));
    if (rim) k.lerp(rim, smooth(0.8, 0.97, Math.abs(uu.x)));
    if (spot && uu.z < -0.2 && uu.x * uu.x + ((uu.y - 0.5) / 0.6) ** 2 < 0.2) k.copy(spot); // (a tiger's white spot behind)
    if (tipC) k.lerp(tipC, smooth((o.tipAt ?? 0.75) - 0.05, (o.tipAt ?? 0.75) + 0.05, uu.y));
    return k;
  };
  // (an ear on the head always rides the skull: it turns with the head as one, never left behind by a nod or a dip)
  m.add(g, new THREE.Matrix4(), paint, { part: o.part, pivot: o.pivot, paintGeo: unitG, skull: o.part === P.HEAD ? true : null, ear: true });
  // (an ear on the head moves by mood, ear-mood.js: its second placement is never used for a head
  // piece, so aExt carries the ear's root and aExtN its axis root to tip, EAR_FLAG long; the shader
  // turns the ear about its root before the head's nod or dip carries it, so it still rides the skull)
  if (o.part === P.HEAD) {
    const e = m.parts.at(-1), ext = e.attributes.aExt, en = e.attributes.aExtN;
    for (let i = 0; i < ext.count; i++) { ext.setXYZ(i, base[0], base[1], base[2]); en.setXYZ(i, Y.x * EAR_FLAG, Y.y * EAR_FLAG, Y.z * EAR_FLAG); }
  }
}
const EAR_FLAG = 4; // (aExtN this long marks an ear: animal-material.js earTurn; an ordinary aExtN is a unit normal)

// The same ear placed like an upright oval of radii r turned by rot (how the older hand-placed ears
// were laid out): r[1] is half its length, and its thinner other radius the way the hollow opens.
function pinnaAt(m, at, r, rot, color, o = {}) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), Y = V(0, 1, 0).applyQuaternion(q);
  const face = (r[0] <= r[2] ? V(1, 0, 0) : V(0, 0, Math.sign(at[2]) || 1)).applyQuaternion(q);
  const base = [at[0] - Y.x * r[1] * 0.85, at[1] - Y.y * r[1] * 0.85, at[2] - Y.z * r[1] * 0.85];
  pinna(m, base, [at[0] + Y.x * r[1], at[1] + Y.y * r[1], at[2] + Y.z * r[1]], 2.1 * Math.max(r[0], r[2]), color, { face: face.toArray(), ...o });
}

// One smooth body: a tube along x whose oval cross-section swells from haunch to chest and
// rounds off at both ends (no seams between separate blobs). Paint gets (ny, x, side) in
// unit-like coordinates, so countershading and spots work as they do on a sphere.
// tuck: how far the belly line rises toward the hind legs (a waist, as on a deer or a dog, rather
// than a sausage); keel: how far the chest drops between the forelegs. Both shape only the
// underside, so the back keeps its line.
// flatBack (0..1): the back stays level further toward the ends before rounding off (a deer's straight back), the underside as before.
// hump (a share of the chest's depth): the topline alone raised to a peak over the forelegs and falling in one
// straight line to the rump, dropping steeply in front into the neck (a bison's withers), the underside as before.
// lump (a share of the chest's depth): a rounded lump of muscle on the topline at lumpAt (0 rump, 1 chest), narrower than the
// back, rising out of it (a zebu's hump over the shoulders); it leans back a little, steep in front and sloping behind.
function loftBody(m, { x0, x1, cy0, cy1, ry0, ry1, rz0, rz1, sag = 0, shoulderBulk = 0, fine = false, tuck = 0, keel = 0, flatBack = 0, haunchBulk = 0, arch = 0, hump = 0, lump = 0, lumpAt = 0.76, brisket = 0 }, paint, o = {}) {
  const R = m.seg(fine === 3 ? 128 : fine === 2 ? 84 : fine ? 56 : 22), A = m.seg(fine === 3 ? 88 : fine === 2 ? 60 : fine ? 36 : 14), pos = [], idx = [], u = [];
  for (let i = 0; i <= R; i++) {
    const t = i / R, x = x0 + (x1 - x0) * t;
    const w = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(2 * t - 1), 2.6))); // rounded, blunt ends
    const e = t * t * (3 - 2 * t);
    const bulk = shoulderBulk * Math.exp(-(((t - 0.73) / 0.18) ** 2));
    const hb = haunchBulk * Math.exp(-(((t - 0.2) / 0.12) ** 2)), ar = arch * ry0 * Math.exp(-(((t - 0.4) / 0.2) ** 2)); // (haunchBulk: the haunch swelling over the hind legs, so the rump reads apart from the waist; arch: the back rising over the loin)
    const wTop = flatBack ? Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(2 * t - 1), 2.6 + flatBack * 5))) : w;
    const ry = (ry0 + (ry1 - ry0) * e) * w * (1 + bulk + hb * 0.4), ryTop = ry * (w ? wTop / w : 1), rz = (rz0 + (rz1 - rz0) * e) * w * (1 + bulk * 0.5 + hb), cy = cy0 + (cy1 - cy0) * e - sag * Math.sin(t * Math.PI);
    const waist = tuck * Math.exp(-(((t - 0.36) / 0.17) ** 2)), under = 1 - waist + keel * Math.exp(-(((t - 0.7) / 0.14) ** 2));
    const hu = hump ? hump * ry1 * Math.min(1, Math.max(0, (t - 0.05) / 0.73)) ** 1.15 * smooth(1, 0.8, t) : 0;
    const lu = lump ? lump * ry1 * Math.exp(-(((t - lumpAt) / (t > lumpAt ? 0.07 : 0.11)) ** 2)) : 0;
    for (let j = 0; j <= A; j++) {
      const a = j / A * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a), k = smooth(0.15, -0.55, c); // (0 on the back, 1 under the belly)
      const py = cy + c * (flatBack && c > 0 ? ry + (ryTop - ry) * smooth(0, 0.7, c) : ry) * (1 + (under - 1) * k) + (ar + hu) * smooth(-0.3, 0.7, c) + lu * smooth(0.25, 0.92, c);
      // brisket: the chest's front below the neck's root leaning back in one straight slope from the throat to the brisket (a cow's), never a round bulge under the neck; a share of the depth below the root
      const bx = brisket ? brisket * smooth(0.72, 1, t) * Math.max(0, cy1 + ry1 * 0.3 - py) : 0;
      pos.push(x - bx, py, sn * rz * (1 - waist * 0.3 * k) * (1 - 0.25 * lu / ry1 * smooth(0.3, 0.9, c)));
      u.push(2 * t - 1, c, sn);
    }
  }
  for (let i = 0; i < R; i++) for (let j = 0; j < A; j++) {
    const a = i * (A + 1) + j, b = a + A + 1;
    idx.push(a, a + 1, b, b, a + 1, b + 1); // wound so the faces (and normals) point outward
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const unitG = new THREE.BufferGeometry();
  unitG.setAttribute('position', new THREE.Float32BufferAttribute(u, 3));
  m.add(g, new THREE.Matrix4(), paint, { ...o, paintGeo: unitG });
}

// One smooth tube through a run of points (Catmull-Rom, so elbows and curls bend rather than
// kink), with a radius at each point (a number, or [across "up", across the side] for an oval),
// closed off with rounded ends. up: the direction the oval's first radius (and paint's u.y) faces
// at the start. Paint gets (u, p): u.x runs -1..1 along the tube, u.y/u.z round it.
function tube(m, pts, rad, paint, o = {}) {
  const sub = m.seg(o.sub ?? 4), A = m.seg(o.seg ?? 10), n = pts.length;
  const R = rad.map(r => (Array.isArray(r) ? r : [r, r]));
  const at = (i, k) => pts[Math.max(0, Math.min(n - 1, i))][k];
  const S = [], SR = [];
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < sub; j++) {
    const t = j / sub, t2 = t * t, t3 = t2 * t;
    S.push([0, 1, 2].map(k => 0.5 * (2 * at(i, k) + (at(i + 1, k) - at(i - 1, k)) * t + (2 * at(i - 1, k) - 5 * at(i, k) + 4 * at(i + 1, k) - at(i + 2, k)) * t2 + (3 * at(i, k) - at(i - 1, k) - 3 * at(i + 1, k) + at(i + 2, k)) * t3)));
    const e = t * t * (3 - 2 * t);
    SR.push([R[i][0] + (R[i + 1][0] - R[i][0]) * e, R[i][1] + (R[i + 1][1] - R[i][1]) * e]);
  }
  S.push(pts[n - 1].slice()); SR.push(R[n - 1]);
  // tangents and a twist-free frame carried along the tube
  const T = S.map((p, i) => { const a = S[Math.max(0, i - 1)], b = S[Math.min(S.length - 1, i + 1)]; return V(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); });
  let N = V(...(o.up || [0, 1, 0]));
  const frames = T.map(t => { N = N.clone().addScaledVector(t, -N.dot(t)); if (N.lengthSq() < 1e-8) N = Math.abs(t.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0); N.normalize(); return [N.clone(), t.clone().cross(N).normalize()]; });
  // rings, with a rounded cap of a few rings at each end
  const rings = [], cap = o.capRings ?? 3;
  const ring = (c, [nn, bb], ra, rb, tt) => rings.push({ c, nn, bb, ra, rb, tt });
  for (let k = cap; k >= 1; k--) { const ph = (k / cap) * Math.PI / 2, r = SR[0], c = V(...S[0]).addScaledVector(T[0], -Math.sin(ph) * Math.min(r[0], r[1]) * (o.capLen ?? 1)); ring(c, frames[0], r[0] * Math.cos(ph), r[1] * Math.cos(ph), 0); }
  S.forEach((p, i) => ring(V(...p), frames[i], SR[i][0], SR[i][1], i / (S.length - 1)));
  const L = S.length - 1;
  for (let k = 1; k <= cap; k++) { const ph = (k / cap) * Math.PI / 2, r = SR[L], c = V(...S[L]).addScaledVector(T[L], Math.sin(ph) * Math.min(r[0], r[1]) * (o.capLen ?? 1)); ring(c, frames[L], r[0] * Math.cos(ph), r[1] * Math.cos(ph), 1); }
  const pos = [], u = [], idx = [];
  for (const r of rings) for (let j = 0; j <= A; j++) {
    const a = j / A * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    pos.push(r.c.x + r.nn.x * ca * r.ra + r.bb.x * sa * r.rb, r.c.y + r.nn.y * ca * r.ra + r.bb.y * sa * r.rb, r.c.z + r.nn.z * ca * r.ra + r.bb.z * sa * r.rb);
    u.push(o.along ? o.along(r.c, r.tt) : 2 * r.tt - 1, ca, sa); // (along: the paint's u.x from the ring's centre instead, a pangolin's scale rows counted from the nose)
  }
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < A; j++) { const a = i * (A + 1) + j, b = a + A + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const unitG = new THREE.BufferGeometry(); unitG.setAttribute('position', new THREE.Float32BufferAttribute(u, 3));
  m.add(g, new THREE.Matrix4(), paint, { ...o, paintGeo: unitG });
}

// A soft mark or a low ridge laid on a surface already built (the head), so it reads as part of the fur
// rather than a piece stuck on: a strip along pts, found on the surface by casting from `from` (a point
// inside it) through each point, its edges taking the surface's own colour and facing exactly, so only
// its middle shows. targets: the surface's geometries (model space, painted). o.width, o.lift (ridge
// height at the middle) and o.strength (how far toward o.color) may be one value or one per point.
const RAY = new THREE.Raycaster(), RAY_MAT = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
function surfaceStrip(m, targets, from, pts, o) {
  const meshes = targets.map(g => new THREE.Mesh(g, RAY_MAT)), per = (v, i, t) => Array.isArray(v) ? v[i] + (v[Math.min(i + 1, v.length - 1)] - v[i]) * t : v ?? 0;
  const sub = m.seg(o.sub ?? 4), n = pts.length, at = (i, k) => pts[Math.max(0, Math.min(n - 1, i))][k], S = [];
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < sub; j++) {
    const t = j / sub, t2 = t * t, t3 = t2 * t;
    S.push({ p: [0, 1, 2].map(k => 0.5 * (2 * at(i, k) + (at(i + 1, k) - at(i - 1, k)) * t + (2 * at(i - 1, k) - 5 * at(i, k) + 4 * at(i + 1, k) - at(i + 2, k)) * t2 + (3 * at(i, k) - at(i - 1, k) - 3 * at(i + 1, k) + at(i + 2, k)) * t3)), i, t });
  }
  S.push({ p: pts[n - 1], i: n - 1, t: 0 });
  const c = V(...from), tri = new THREE.Triangle(), bc = new THREE.Vector3(), A = V(0, 0, 0), B = V(0, 0, 0), C = V(0, 0, 0);
  const hits = S.map(s => {
    const d = V(...s.p).sub(c).normalize();
    RAY.set(c.clone().addScaledVector(d, 1e3), d.clone().negate());
    const h = RAY.intersectObjects(meshes, false)[0];
    if (!h) return null;
    const g = h.object.geometry, P = g.attributes.position, Nm = g.attributes.normal, Cl = g.attributes.color, f = [h.face.a, h.face.b, h.face.c];
    tri.set(A.fromBufferAttribute(P, f[0]), B.fromBufferAttribute(P, f[1]), C.fromBufferAttribute(P, f[2])).getBarycoord(h.point, bc);
    const w = [bc.x, bc.y, bc.z], mix = (att) => [0, 1, 2].map(k => f.reduce((sum, v, j) => sum + att.getComponent(v, k) * w[j], 0));
    return { p: h.point.clone(), nrm: V(...mix(Nm)).normalize(), col: Cl ? new THREE.Color(...mix(Cl)) : col('#808080'), s };
  }).filter(Boolean);
  if (hits.length < 2) return;
  const K = [-1, -0.5, 0, 0.5, 1], eps = o.eps ?? 0.02, mark = col(o.color ?? '#000000'), pos = [], nrm = [], u = [], cols = [], idx = [];
  hits.forEach((h, i) => {
    const T = hits[Math.min(hits.length - 1, i + 1)].p.clone().sub(hits[Math.max(0, i - 1)].p).normalize(), X = h.nrm.clone().cross(T).normalize();
    const f = i / (hits.length - 1), end = smooth(0, 0.3, f) * smooth(1, 0.7, f); // (both ends fade into the surface: no square edge)
    const w = per(o.width, h.s.i, h.s.t) * (0.4 + 0.6 * end), lift = per(o.lift, h.s.i, h.s.t) * end, str = per(o.strength, h.s.i, h.s.t) * end;
    for (const a of K) {
      const bump = (1 - a * a) ** 2;
      const q = h.p.clone().addScaledVector(X, a * w / 2).addScaledVector(h.nrm, eps + lift * bump);
      pos.push(q.x, q.y, q.z); nrm.push(h.nrm.x, h.nrm.y, h.nrm.z); u.push(a, i, cols.length);
      cols.push(h.col.clone().lerp(mark, str * bump));
    }
  });
  for (let i = 0; i < hits.length - 1; i++) for (let k = 0; k < K.length - 1; k++) { const a = i * K.length + k, b = a + K.length; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  if (hits.some((h, i) => per(o.lift, h.s.i, h.s.t) > 0)) {
    // (a ridge: its own facing in the middle, the surface's at the edges, so it rises out of it without a seam)
    const flat = Float32Array.from(nrm); g.computeVertexNormals();
    const nm = g.attributes.normal;
    for (let v = 0; v < nm.count; v++) { const a = u[v * 3], e = 1 - (1 - a * a) ** 2; const q = V(nm.getX(v), nm.getY(v), nm.getZ(v)).lerp(V(flat[v * 3], flat[v * 3 + 1], flat[v * 3 + 2]), e).normalize(); nm.setXYZ(v, q.x, q.y, q.z); }
  } else g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  const unitG = new THREE.BufferGeometry(); unitG.setAttribute('position', new THREE.Float32BufferAttribute(u, 3));
  m.add(g, new THREE.Matrix4(), uu => cols[Math.round(uu.z)], { ...o, paintGeo: unitG });
}

// A soft round swelling grown out of a surface already built (a whisker pad on the muzzle): a disc of
// rings round the point `at`, cast onto the surface from `from` (inside it), lifted by o.lift in the
// middle and none at the rim, where it takes the surface's own colour and facing, so it has no edge.
// o.r: [across, up] radii; o.color and o.strength tint it toward a colour in the middle.
function surfacePatch(m, targets, from, at, o) {
  const meshes = targets.map(g => new THREE.Mesh(g, RAY_MAT)), c = V(...from), tri = new THREE.Triangle(), bc = V(0, 0, 0), A = V(0, 0, 0), B = V(0, 0, 0), C = V(0, 0, 0);
  const hit = p => {
    const d = V(...p).sub(c).normalize();
    RAY.set(c.clone().addScaledVector(d, 1e3), d.clone().negate());
    const h = RAY.intersectObjects(meshes, false)[0];
    if (!h) return null;
    const g = h.object.geometry, P = g.attributes.position, f = [h.face.a, h.face.b, h.face.c];
    tri.set(A.fromBufferAttribute(P, f[0]), B.fromBufferAttribute(P, f[1]), C.fromBufferAttribute(P, f[2])).getBarycoord(h.point, bc);
    const w = [bc.x, bc.y, bc.z], mix = att => [0, 1, 2].map(k => f.reduce((sum, v, j) => sum + att.getComponent(v, k) * w[j], 0));
    return { p: h.point.clone(), nrm: V(...mix(g.attributes.normal)).normalize(), col: g.attributes.color ? new THREE.Color(...mix(g.attributes.color)) : col('#808080'), coat: g.attributes.aCoat && [0, 1, 2].map(k => f.reduce((sum, v, j) => sum + g.attributes.aCoat.getComponent(v, k) * w[j], 0)).concat(g.attributes.aCoat.getW(f[0])) };
  };
  const mid = hit(at);
  if (!mid) return;
  const N = mid.nrm, X = (Math.abs(N.y) > 0.95 ? V(-1, 0, 0) : V(0, 1, 0)).cross(N).normalize(), Y = N.clone().cross(X).normalize(); // (X across, Y up the surface; on a surface facing straight up, Y runs back toward the tail)
  const rings = m.seg(o.rings ?? 4), segs = m.seg(o.segs ?? 12), mark = col(o.color ?? '#ffffff'), pos = [], nrm = [], u = [], cols = [], idx = [], k = [], coats = [];
  for (let i = 0; i <= rings; i++) for (let j = 0; j < (i ? segs : 1); j++) {
    const f = i / rings, a = j / segs * Math.PI * 2, q = mid.p.clone().addScaledVector(X, Math.cos(a) * f * o.r[0]).addScaledVector(Y, Math.sin(a) * f * o.r[1]);
    const h = i ? hit(q.toArray()) : mid, bump = (1 - f * f) ** 2;
    if (!h) return;
    const v = h.p.clone().addScaledVector(h.nrm, (o.eps ?? 0.02) * (1 - f * 0.5) + (o.lift ?? 0) * bump);
    pos.push(v.x, v.y, v.z); nrm.push(h.nrm.x, h.nrm.y, h.nrm.z); u.push(f, a, cols.length); k.push(bump);
    cols.push(h.col.clone().lerp(mark, (o.strength ?? 0) * bump));
    if (h.coat) coats.push(...h.coat);
  }
  const at0 = (i, j) => i ? 1 + (i - 1) * segs + (j % segs) : 0;
  for (let j = 0; j < segs; j++) idx.push(0, at0(1, j), at0(1, j + 1));
  for (let i = 1; i < rings; i++) for (let j = 0; j < segs; j++) { const a = at0(i, j), b = at0(i, j + 1), cc = at0(i + 1, j), d = at0(i + 1, j + 1); idx.push(a, cc, b, b, cc, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  // (the winding may face either way: turn the faces outward, then blend toward the surface's facing at the rim)
  const nm = g.attributes.normal;
  if (V(nm.getX(0), nm.getY(0), nm.getZ(0)).dot(N) < 0) { const ix = g.index.array; for (let t = 0; t < ix.length; t += 3) { const s0 = ix[t + 1]; ix[t + 1] = ix[t + 2]; ix[t + 2] = s0; } g.computeVertexNormals(); }
  for (let v = 0; v < nm.count; v++) { const q = V(nm.getX(v), nm.getY(v), nm.getZ(v)).lerp(V(nrm[v * 3], nrm[v * 3 + 1], nrm[v * 3 + 2]), 1 - k[v]).normalize(); nm.setXYZ(v, q.x, q.y, q.z); }
  const unitG = new THREE.BufferGeometry(); unitG.setAttribute('position', new THREE.Float32BufferAttribute(u, 3));
  m.add(g, new THREE.Matrix4(), uu => cols[Math.round(uu.z)], { ...o, paintGeo: unitG });
  // (on a surface marked per pixel, the patch carries the surface's own coat coordinates, so spots and stripes run on over it)
  if (coats.length === pos.length / 3 * 4) m.parts[m.parts.length - 1].setAttribute('aCoat', new THREE.BufferAttribute(new Float32Array(coats), 4));
}

// A tail that grows out of the rump, for every tailed mammal (model-pass s1, 2026-12-08): the body
// running on, never a part pushed into it. pts[0] is the tail's root inside the body, wider than the
// tail (rad[0]), so no end shows as it sways; it sways about the point where its line leaves the body's
// surface (found by casting along it); and there, on the close-up model, the body itself swells softly
// round the root (surfacePatch: the body's own colour, facing and coat at its rim), so the fur runs on
// from the croup into the tail with no crease or step. o.fillet: [across, along the back, lift] in
// tail radii (default [2.2, 3, 0.45]; 0 for none), its middle o.rise radii above the exit (default 0.6),
// where the root's fur runs on up over the croup. o.root: for a tail whose pts[0] is on the rump's
// surface, how far in toward the body's middle to root it (a point added there, 1.2 times as wide).
// Other o as tube(). Returns the pivot it sways about.
function rumpTail(m, pts, rad, paint, o = {}) {
  const body = m.bodyGeo, fil = o.fillet ?? [2.2, 3, 0.45];
  if (o.root && body) {
    if (!body.boundingBox) body.computeBoundingBox();
    const c = body.boundingBox.getCenter(V(0, 0, 0)), a = V(...pts[0]), d = c.sub(a).normalize();
    pts = [a.addScaledVector(d, o.root).toArray(), ...pts];
    rad = [Array.isArray(rad[0]) ? rad[0].map(v => v * 1.2) : rad[0] * 1.2, ...rad];
  }
  const r = Math.max(...[].concat(rad[1] ?? rad[0]));
  let exit = null;
  if (body) {
    const mesh = new THREE.Mesh(body, RAY_MAT);
    for (let i = 0; i + 1 < pts.length && !exit; i++) {
      const a = V(...pts[i]), d = V(...pts[i + 1]).sub(a), len = d.length();
      RAY.set(a, d.normalize()); RAY.far = len;
      exit = RAY.intersectObject(mesh, false)[0]?.point ?? null;
      RAY.far = Infinity;
    }
  }
  const pivot = o.pivot ?? (exit ? exit.toArray() : pts[0]);
  tube(m, pts, rad, paint, { ...o, part: P.TAIL, pivot });
  if (exit) { const t = m.parts[m.parts.length - 1]; t.userData = { ...t.userData, rumpExit: true }; } // (its pivot is on the body's surface: warpRump moves it with that spot)
  if (exit && fil && m.close) surfacePatch(m, [body], pts[0], [exit.x, exit.y + r * (o.rise ?? 0.6), exit.z],
    { r: [r * fil[0], r * fil[1]], lift: r * fil[2], rings: 4, segs: 12, eps: 0.004 * r });
  if (exit && fil && m.close) { const f = m.parts[m.parts.length - 1]; f.userData = { ...f.userData, rumpFillet: pivot.map(Math.fround).join() }; } // (warpRump moves it with its tail)
  return pivot; // (for a switch or tuft hung on the tail: it sways with it)
}

// A crest of stiff bristles standing out of a surface already built (a wild pig's spine, a warthog's
// mane; model-pass s5): n tapering spikes at x from x0 to x1 (t 0 to 1), each found on the topmost of
// targets by casting straight down, rooted r * 1.2 inside it so no end shows, standing out along the
// surface's facing and leaning back toward the tail (o.lean), len(t) long with a little jitter. Other
// o as limb(): part, pivot, neck. Cheap: o.seg sides (default 3) and no caps.
function crest(m, targets, x0, x1, n, len, r, paint, o = {}) {
  const meshes = targets.filter(Boolean).map(g => new THREE.Mesh(g, RAY_MAT)), lean = o.lean ?? 0.8;
  for (let k = 0; k < n; k++) {
    const t = n > 1 ? k / (n - 1) : 0, x = x0 + (x1 - x0) * t, z = (o.z ?? 0) + (hash3(k, 3, 3) - 0.5) * r * 1.6; // (o.z: cast that far off the midline, for hair down a flank)
    RAY.set(V(x, 1e4, z), V(0, -1, 0));
    const h = RAY.intersectObjects(meshes, false)[0];
    if (!h) continue;
    const N = h.face.normal.clone(), l = len(t) * (0.75 + hash3(k, 4, 1) * 0.5);
    if (N.y < 0) N.negate();
    const d = N.clone().add(V(-lean, 0, (hash3(k, 2, 2) - 0.5) * 0.4)).normalize();
    m.limb(h.point.clone().addScaledVector(N, -r * 1.2).toArray(), h.point.clone().addScaledVector(d, l).toArray(), r, r * 0.12, paint, { ...o, caps: false, seg: o.seg ?? 3 });
  }
}

// Long hair hanging off a limb or a flank: thin tapering locks falling from points along a line
// (a to b), each a little different in length and lean. down: [dx, dy, dz] per unit of length.
function locks(m, a, b, count, len, r, paint, o = {}, seed = 1, down = [0, -1, 0]) {
  const first = m.parts.length;
  for (let k = 0; k < count; k++) {
    const j = hash3(k, seed, 3.1), j2 = hash3(seed, k, 7.7), t = Math.min(1, Math.max(0, (k + 0.2 + j2 * 0.6) / count));
    const p0 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    // each lock falls in two lengths, kinking a little at the middle, thick at the root so
    // neighbours run together into a ragged curtain rather than a row of spikes
    const l = len * (0.6 + j * 0.8), sx = (j2 - 0.5) * len * 0.35, sz = (j - 0.5) * len * 0.3;
    const p1 = [p0[0] + down[0] * l * 0.5 + sx * 0.6, p0[1] + down[1] * l * 0.5, p0[2] + down[2] * l * 0.5 + sz * 0.4];
    const p2 = [p0[0] + down[0] * l + sx, p0[1] + down[1] * l, p0[2] + down[2] * l + sz];
    const rr = r * (0.9 + j2 * 0.5);
    m.limb(p0, p1, rr, rr * 0.62, paint, { ...o, caps: false, seg: 5 });
    m.limb(p1, p2, rr * 0.62, rr * 0.1, paint, { ...o, caps: false, seg: 5 });
  }
  // a new object per part: a clone shares its cached source's userData, so tagging it in place
  // would tag that source too, and every later part built from it
  for (let i = first; i < m.parts.length; i++) m.parts[i].userData = { ...m.parts[i].userData, canopyFur: true };
}

// Jaguar and ocelot rosettes: broken dark rings with a warmer centre, laid on a jittered grid
// over the coat (u is the unit-sphere-like coordinate every body part is painted with).
// chains: the ocelot's markings stretch into long open blotches running along the body
// (roughly square cells round the body's axis at height by, body length L and depth H; chains:
// longer cells, so the rings stretch into open blotches along the body; drawn per pixel: coatRosettes)
function rosettes(base, dark, belly, chains, { L, H, by }) {
  return pixelCoat('rosettes', grad(base, belly, -0.3, 0.5), [by, H * 0.53, L * (chains ? 0.24 : 0.1), chains ? 2.6 : 1.6, 0.15, chains ? 1 : 0], dark, shade(base, chains ? -0.26 : -0.18));
}

// Jaguar rosettes use one coat coordinate system across the torso and shoulder muscles.
// Jittered, wavy rings and occasional central dots avoid a repeated checkerboard pattern.
// (laid out in model space round the body's axis at height by; drawn per pixel: coatJaguar)
function jaguarCoat(s, H, by) {
  const base = grad(s.color, s.belly, -0.3, 0.5);
  return pixelCoat('jaguar', (u, p) => base({ y: (p.y - by) / (H * 0.55) }), [by, H * 0.55, H * 0.34, 1.55], s.dark, shade(s.color, -0.12));
}

// Small solid spots scattered over a part (a jaguar's legs and head): coatSpots. size: the cell.
function felineSpots(s, H, base = solid(s.color), size = H * 0.15) {
  return pixelCoat('spots', base, [size], s.dark);
}

// Solid round spots on a jittered grid round the body's axis (cheetah, hyena); cells along half
// the body, size the spot radius in cell units: coatDots
function dots(base, dark, cells, size, { L, H, by }) {
  return pixelCoat('dots', base, [by, H * 0.53, L * 0.46 / cells, cells * 0.32, size], dark);
}

// Clouded leopard: big irregular "cloud" blotches in world space, each with a black rim and a
// fill a little darker than the coat, separated by lanes of the paler ground colour: coatClouds
function cloudCoat(base, dark, size) {
  return pixelCoat('clouds', base, [size], dark);
}

// A coat whose markings the shader draws per pixel (COAT_GLSL in animal-material.js), so their
// edges stay sharp however close the camera is and the mesh needn't be fine enough to carry them.
// The vertices take base's colour (the unmarked coat, with its countershading) and carry the
// paint coordinate; kind names the shader's pattern, params its numbers (up to four), dark and
// mid the marks' colours.
// legs: false leaves the markings off a quadruped's legs (a band along the flank, not round each leg).
// A youngster's stripes along the back (coatLines: angles round from the spine and half widths, the
// three 'dark' ones and the pale one all in the stripe colour): four either side, the last low on the flank
const YOUNG_STRIPES = [0.4, 0.07, 0.78, 0.07, 1.14, 0.065, 1.48, 0.06];

function pixelCoat(kind, base, params, dark, mid = dark, { legs = true } = {}) {
  const paint = (u, p) => base(u, p);
  paint.coat = { kind, params, dark: col(dark).clone(), mid: col(mid).clone(), legs };
  return paint;
}

// A mammal's head in one smooth piece: the skull (an oval of radii hr about hp) flowing into a
// tapered muzzle (snout long, from sn; 0 for none), with the bridge of the nose running down from the
// forehead, a brow over the eyes, cheeks below them and a jaw line running back from the chin. The
// skull keeps the old oval's surface round the eyes and between the ears, so eyes, ears, antlers and
// a species' own face pieces sit where they did. Paint gets u as on a sphere (u.x from the back of
// the skull to the nose, u.y up); the muzzle takes the muzzle paint, blended in from the skull's.
const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k / 4; };
function headLoft(m, hp, hr, snout, sn, paint, muzzlePaint, o, hd) {
  const [hx, hy] = hp, [rx, ry, rz] = hr;
  // the muzzle: an oval a little narrower toward the nose; the jaw line runs from under the ear to the chin
  // (a long muzzle narrows to the nose; a cat's short one stays blunt)
  const mx = sn[0] + snout * 0.3, my = sn[1], mry = ry * (o.muzzleDepth ?? 0.55), mrz = rz * (o.muzzleWidth ?? 0.58), // (muzzleWidth: a narrower muzzle side to side)
    taper = o.muzzleTaper ?? smooth(0.55, 1.1, snout / ry); // (muzzleTaper: how much a short muzzle still narrows toward the nose)
  const x0 = hx - rx, x1 = snout ? Math.max(hx + rx, mx + snout) : hx + rx;
  const oval = (cx, cy, a, b, c, x) => { const q = 1 - ((x - cx) / a) ** 2, s = Math.sign(q) * Math.sqrt(Math.abs(q)); return [cy + b * s, cy - b * s, c * s]; };
  const jaw = [hx - rx * 0.35, hy - ry * (o.jawDepth ?? 0.9)], chin = [mx + snout * 0.25, my - mry * 0.93];
  const brow = o.brow ?? 0.08, cheek = o.cheeks ?? 0.08, ex = hx + rx * (o.browAt ?? 0.42); // (browAt: how far forward the brow ridge stands, a share of the skull; a cat's over its forward eyes)
  const hseg = typeof o.headSeg === 'function' ? o.headSeg(m) : o.headSeg; // (a function of the model: finer on the close-up alone)
  const R = m.seg(hseg?.[0] ?? (o.detail ? 30 : 18)), A = m.seg(hseg?.[1] ?? (o.detail ? 24 : 14)), pos = [], idx = [], u = []; // (headSeg: rings along and round the head, for soft face markings without the rest of detail)
  for (let i = 0; i <= R; i++) {
    const s = i / R, x = x0 + (x1 - x0) * (1 - Math.cos(Math.PI * s)) / 2; // (rings closer together at the ends, where it rounds off)
    const sk = oval(hx, hy, rx, ry, rz, x);
    let [top, bot, w] = sk;
    if (snout) {
      const t = Math.min(1, Math.max(0, (x - mx) / snout)), mz = oval(mx, my, snout, mry * (1 - 0.12 * t * taper), mrz * (1 - 0.25 * t * taper), x);
      top = smax(top, mz[0], ry * (o.bridge ?? 0.55)); // (the forehead runs down into the bridge of the nose; bridge: how gently)
      bot = -smax(-bot, -mz[1], ry * 0.3);
      w = smax(w, mz[2], rz * (o.muzzleBlend ?? 0.35)); // (muzzleBlend: how softly the muzzle's sides run back into the cheeks)
      if (x > jaw[0] && x < chin[0]) bot = Math.min(bot, jaw[1] + (chin[1] - jaw[1]) * (x - jaw[0]) / (chin[0] - jaw[0]));
    }
    // (disc: a pig's snout, a straight wedge from the forehead down to a flat round disc at the tip,
    // [disc half-height, half-width] as shares of the skull's ry and rz; no bulb, no stop, no button)
    if (snout && o.disc && x >= hx) {
      const t = (x - hx) / (x1 - hx), dh = ry * o.disc[0], dw = rz * o.disc[1];
      const tt = (my + dh) + (hy + ry * 0.94 - my - dh) * (1 - t), bt = (my - dh) + (hy - ry * 0.72 - my + dh) * (1 - t);
      top = smax(top, tt, ry * 0.12); bot = Math.min(bot, bt);
      w = Math.max(w, dw + (rz * 0.78 - dw) * (1 - t) ** 1.6);
    }
    if (i === 0 || i === R) { top = bot = (top + bot) / 2; w = 0; }
    const cy = (top + bot) / 2, h = Math.max(0, (top - bot) / 2); w = Math.max(0, w);
    // a little squarer than an oval in the muzzle (its sides and the line of the lips)
    const n = 2 + 0.6 * smooth(hx + rx * 0.4, hx + rx * 0.9, x);
    const fb = brow * Math.exp(-(((x - ex) / (rx * 0.28)) ** 2)), fc = cheek * Math.exp(-(((x - hx - rx * 0.15) / (rx * 0.42)) ** 2));
    const fp = o.pads && snout ? o.pads * Math.exp(-(((x - mx - snout * 0.75) / (snout * 0.45)) ** 2)) * smooth(x1, x1 - snout * 0.35, x) : 0; // (none at the very tip, which closes to a point) // (pads: two whisker pads swelling the muzzle's lower front, either side of the cleft)
    const ux = 2 * (x - x0) / (x1 - x0) - 1, ur = Math.sqrt(Math.max(0, 1 - ux * ux));
    for (let j = 0; j <= A; j++) {
      const a = j / A * Math.PI * 2, c = Math.cos(a), sn2 = Math.sin(a);
      const e = (v) => Math.sign(v) * Math.abs(v) ** (2 / n);
      // the brow stands out over the eyes (up and out, on the upper side), the cheeks below and behind them
      const ang = Math.abs(Math.atan2(sn2, c)); // 0 on top, pi underneath
      const out = fb * Math.exp(-(((ang - 0.8) / 0.38) ** 2)) * ry + fc * Math.exp(-(((ang - 1.95) / 0.45) ** 2)) * rz + fp * Math.exp(-(((ang - 2.3) / 0.33) ** 2)) * mrz - (o.cleft ?? 0) * fp * Math.exp(-(((ang - Math.PI) / 0.22) ** 2)) * mrz; // (two pads either side of the midline, with a small cleft dipping between them: cleft)
      // (crown: the skull wider across its upper half, back from the muzzle: a cat's broad head over a narrower jaw)
      const cw = o.crown ? 1 + o.crown * Math.exp(-(((ang - 0.75) / 0.5) ** 2)) * smooth(hx + rx * 0.7, hx + rx * 0.1, x) : 1;
      // (skullUnder: the skull's underside pulled up behind the jaw, a share of its depth, so the head
      // doesn't hang a second chin below the real one; the muzzle and chin are left as they are)
      const uh = o.skullUnder && c < 0 ? 1 - (1 - o.skullUnder) * smooth(hx + rx * 0.9, hx + rx * 0.45, x) : 1;
      pos.push(x, cy + e(c) * h * uh + c * out, (e(sn2) * w + sn2 * out) * cw);
      u.push(ux, c * ur, sn2 * ur);
    }
  }
  for (let i = 0; i < R; i++) for (let j = 0; j < A; j++) { const a = i * (A + 1) + j, b = a + A + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  // (each ring's first and last points are one point down the middle of the face: share their normal, or the seam shows)
  const nm = g.attributes.normal, v = V(0, 0, 0);
  for (let i = 0; i <= R; i++) { const a = i * (A + 1), b = a + A; v.set(nm.getX(a) + nm.getX(b), nm.getY(a) + nm.getY(b), nm.getZ(a) + nm.getZ(b)).normalize(); nm.setXYZ(a, v.x, v.y, v.z); nm.setXYZ(b, v.x, v.y, v.z); }
  const unitG = new THREE.BufferGeometry(); unitG.setAttribute('position', new THREE.Float32BufferAttribute(u, 3));
  // the muzzle's colour comes in where the muzzle leaves the skull (a per-pixel coat keeps its markings over both)
  let fn = typeof paint === 'function' ? paint : solid(paint);
  if (snout && muzzlePaint) {
    const head = fn, mz = typeof muzzlePaint === 'function' ? muzzlePaint : solid(muzzlePaint), a = new THREE.Color(), x0m = hx + rx * 0.55, x1m = hx + rx * 0.9;
    const blend = (uu, p) => { const k = smooth(x0m, x1m, p.x); if (k <= 0) return head(uu, p); a.copy(head(uu, p)); return k >= 1 ? mz(uu, p) : a.lerp(mz(uu, p), k); };
    const pc = head.coat;
    if (pc) { fn = pixelCoat(pc.kind, blend, pc.params, pc.dark, pc.mid); fn.coatFade = (uu, p) => 1 - smooth(x0m, x1m, p.x); } // (no spots on the muzzle)
    else fn = blend;
  }
  m.add(g, new THREE.Matrix4(), fn, { ...hd, paintGeo: unitG });
  m.headGeo = m.parts[m.parts.length - 1]; // (the head as built and painted, for marks laid on it: surfaceStrip)
}

// A horse's head (horse: the zebra builder's equids), from Commons photos of Exmoor ponies and the
// horse's skull: one loft built along the face's own line, from the poll (t 0) to the muzzle tip
// (t 1), never a skull ball with a face joined on. Side on: a straight front line from the broad
// forehead to the nose; under it a big, flat cheek over a deep, round jowl behind and below the eye,
// the lower jaw running forward from it, slimming to the chin groove; a short, deep muzzle with the
// lips and chin filling out its end. Head on: widest across the forehead at the eyes, the cheeks
// flat, narrowing in a wedge to the muzzle. f: { P (the poll, model x and y), ang (the face line's
// angle, below 0 down), Lh (the head's length) }; `back` is how far behind the front line, z out to
// the side, both shares of Lh. Paint gets u as headLoft's (u.x -1 at the poll to 1 at the nose).
function horseFrame(f) {
  // (muzzle: the face from the middle on drawn shorter (below 1) or longer, so a stubbier muzzle keeps the eyes, ears and jowl where they are)
  const { P, Lh } = f, d = [Math.cos(f.ang), Math.sin(f.ang)], n = [-d[1], d[0]], mk = f.muzzle ?? 1;
  const along = t => t < 0.55 ? t : 0.55 + (t - 0.55) * mk, back = a => a < 0.55 ? a : 0.55 + (a - 0.55) / mk;
  return {
    ...f, d, n, along,
    at: (t, b, z = 0) => { const a = along(t); return [P[0] + Lh * (d[0] * a - n[0] * b), P[1] + Lh * (d[1] * a - n[1] * b), Lh * z]; },
    local: p => { const x = p.x - P[0], y = p.y - P[1]; return [back((x * d[0] + y * d[1]) / Lh), -(x * n[0] + y * n[1]) / Lh, p.z / Lh]; },
  };
}
// [t, top (behind the front line), depth, half-width across the top, across the bottom], shares of Lh
const HORSE_HEAD = [
  [0.00, 0.06, 0.14, 0.08, 0.07], [0.07, 0.02, 0.29, 0.09, 0.12], [0.17, 0.0, 0.44, 0.12, 0.165], [0.28, 0.0, 0.53, 0.175, 0.17],
  [0.38, 0.0, 0.51, 0.205, 0.145], [0.5, 0.008, 0.44, 0.17, 0.125], [0.62, 0.012, 0.39, 0.14, 0.11], [0.74, 0.008, 0.34, 0.12, 0.102],
  [0.82, 0.004, 0.32, 0.117, 0.1], [0.9, 0.004, 0.335, 0.125, 0.11], [0.96, 0.015, 0.325, 0.118, 0.106], [1.0, 0.04, 0.29, 0.1, 0.095],
];
function horseHead(m, f, paint, o, hd) {
  const F = f.at ? f : horseFrame(f), prof = f.profile || HORSE_HEAD, { Lh, d, n } = F;
  const row = t => { // (smooth through the table: Catmull-Rom)
    let k = 0; while (k < prof.length - 2 && t > prof[k + 1][0]) k++;
    const a = prof[Math.max(0, k - 1)], b = prof[k], c = prof[k + 1], e = prof[Math.min(prof.length - 1, k + 2)], s = Math.min(1, Math.max(0, (t - b[0]) / (c[0] - b[0]))), s2 = s * s, s3 = s2 * s;
    return [1, 2, 3, 4].map(i => 0.5 * (2 * b[i] + (c[i] - a[i]) * s + (2 * a[i] - 5 * b[i] + 4 * c[i] - e[i]) * s2 + (3 * b[i] - a[i] - 3 * c[i] + e[i]) * s3));
  };
  const hseg = typeof o.headSeg === 'function' ? o.headSeg(m) : o.headSeg; // (headSeg, as headLoft's: a herd animal's lighter usual head)
  const R = m.seg(hseg?.[0] ?? (o.detail ? 34 : 22)), A = m.seg(hseg?.[1] ?? (o.detail ? 24 : 16)), pos = [], idx = [], u = [];
  const sq = o.horseSquare ?? 2.7; // (how square the cross-section: flat cheeks and a flat forehead)
  const tipT = o.horseTip ?? 0.1;
  for (let i = 0; i <= R; i++) {
    const s = i / R, t = (1 - Math.cos(Math.PI * s)) / 2; // (rings closer at the ends, where it rounds off)
    let [top, depth, wt, wb] = row(t);
    // rounded off at the poll (softly, into the neck) and the muzzle's tip, both closing on the middle of the ring
    // (horseTip: how much of the length the muzzle's end rounds off over; less gives a flatter, squarer end, a wildebeest's)
    const k = Math.sqrt(Math.max(0, 1 - Math.max(0, (0.12 - t) / 0.12) ** 2)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 1 + tipT) / tipT) ** 2));
    const mid = top + depth / 2, hh = depth / 2 * k; wt *= k; wb *= k;
    const ux = 2 * t - 1, ur = Math.sqrt(Math.max(0, 1 - ux * ux));
    for (let j = 0; j <= A; j++) {
      const a = j / A * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a), e = v => Math.sign(v) * Math.abs(v) ** (2 / sq);
      const back = mid - e(c) * hh, w = wb + (wt - wb) * smooth(-0.9, 0.7, c), z = e(sn) * w;
      // (the lips and chin reach on past the nostrils along the face: the muzzle's end slants back
      // from the nose to the chin, as in profile photos, not square across the head's line)
      const ts = t + (o.horseChin ?? 0.3) * smooth(0.72, 0.98, t) * (back - top);
      const ta = F.along(ts), x = F.P[0] + Lh * (d[0] * ta - n[0] * back), y = F.P[1] + Lh * (d[1] * ta - n[1] * back);
      pos.push(x, y, Lh * z);
      u.push(ux, c * ur, sn * ur);
    }
  }
  for (let i = 0; i < R; i++) for (let j = 0; j < A; j++) { const a = i * (A + 1) + j, b = a + A + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const nm = g.attributes.normal, v = V(0, 0, 0); // (each ring's seam: one normal, or it shows)
  for (let i = 0; i <= R; i++) { const a = i * (A + 1), b = a + A; v.set(nm.getX(a) + nm.getX(b), nm.getY(a) + nm.getY(b), nm.getZ(a) + nm.getZ(b)).normalize(); nm.setXYZ(a, v.x, v.y, v.z); nm.setXYZ(b, v.x, v.y, v.z); }
  const unitG = new THREE.BufferGeometry(); unitG.setAttribute('position', new THREE.Float32BufferAttribute(u, 3));
  m.add(g, new THREE.Matrix4(), typeof paint === 'function' ? paint : solid(paint), { ...hd, paintGeo: unitG });
  m.headGeo = m.parts[m.parts.length - 1];
  return F;
}

// A pillar leg (model-pass-3 s3 and s7; Cole: rhinos, elephants and the hippo "still have tube legs", then
// "way worse and chunky looking. They should slim to the ankle"): a straight column under the body, heavy
// where it leaves the body (the thigh, or the upper arm and elbow, broad front to back), its radius
// falling evenly all the way down to a clearly slimmer wrist or ankle a fifth of the way up, then
// spreading into a broad round foot, flat on the ground. Never a thick block that steps in halfway down,
// a swollen shank or a knee ball, and never swept back: the shank stands upright over the foot, only the
// thigh's top reaches back into the rump inside the body. x, z: the leg's line; top: where it starts inside
// the body; leg: the belly's height; r0, r1: the upper and lower leg's radii. o: thigh (the thigh's or
// upper arm's half-length front to back where it leaves the body, a share of r0), ankle (the waist, a
// share of r1), foot (the foot's radius, a share of r1), wrist (the waist's height, a share of leg), taper
// (the fall's power: 1 even, more spends the bulk higher up), side (its width across there, a share of r0), reach (how far back of the leg line its middle sits there, a share of its half-length), hock (how far a hind shank leans back to the
// hock; 0 upright), rings (rings from the body to the wrist), seg, sub, capRings. The rings are laid out
// here and drawn with sub 1, so the radius falls evenly between them (tube eases between rings). Returns
// the foot's centre on the ground, its radius and the leg's back line at half height.
function pillarLeg(m, x, z, top, leg, r0, r1, hind, paint, lo, o = {}) {
  const th = o.thigh ?? (hind ? 1.3 : 1.15), ra = r1 * (o.ankle ?? 0.84), fr = r1 * (o.foot ?? 1.12), wy = leg * (o.wrist ?? 0.2), sole = fr * 0.12; // (sole: the last ring's height; the cap below it is as short, so the foot stands flat on the ground)
  const pw = o.taper ?? 1.15, hk = o.hock ?? 0, K = o.rings ?? 5, out = Math.max(leg * 0.9, top); // (out: the taper starts at the hip, not the belly line: the chest and rump curve up in front of and behind the leg, and a leg full width up to there showed as a block on a post)
  // (the first ring sits well up inside the body, drawn in toward the middle and narrower across, so
  // no rim of the leg's top shows on the flank; the thigh's top reaches back into the rump there)
  const pts = [[x - r0 * (hind ? 0.38 : 0.06), top + r0 * 0.7, z * 0.65]], rad = [[r0 * th * 0.92, r0 * 0.6]];
  const ux = -r0 * th * (o.reach ?? (hind ? 0.22 : 0.08)), ox = r0 * th, oz = r0 * (o.side ?? 0.96); // (where it leaves the body: broad front to back, its middle a little back, so the front line runs straight down and the back slopes in)
  for (let i = 0; i <= K; i++) {
    const t = 1 - i / K, f = t ** pw, y = wy + (out - wy) * t; // (t 1 at the body, 0 at the wrist)
    const lean = hind ? -r1 * 0.12 * hk * Math.sin(Math.PI * (1 - t)) : 0; // (a hint of a hock behind, if asked)
    pts.push([x + ux * t + lean, y, z]);
    rad.push([ra + (ox - ra) * f, ra + (oz - ra) * f]);
  }
  // the foot: spreading from the slim wrist or ankle into a broad round pad, its front a little forward
  pts.push([x + r1 * 0.08, wy * 0.5, z], [x + r1 * 0.08, sole, z]); // (its last two in line, so the sole's ring lies level: a tilted one sank its back edge into the ground)
  rad.push([fr * 0.93, fr * 0.92], [fr, fr * 0.97]);
  tube(m, pts, rad, paint, { ...lo, up: [1, 0, 0], sub: o.sub ?? 1, seg: o.seg ?? lo.seg ?? 14, capRings: o.capRings ?? 2, capLen: 0.12 / 0.97 });
  const tm = (leg * 0.5 - wy) / (out - wy);
  return { foot: [pts[pts.length - 1][0], 0, z], r: fr, back: x + ux * tm - (ra + (ox - ra) * tm ** pw) };
}

function quadruped(m, s, o) {
  const L = o.bodyLen ?? s.len, H = o.H, leg = o.leg, W = o.wide ?? 1; // (bodyLen: a drawn length other than the sprite's len, which the simulation reads)
  const by = leg + H * 0.5;
  const base = grad(s.color, s.belly || s.color, -0.3, 0.5);
  // spotted coats (bobcat): small dark rosettes on the back and flanks
  const coat = o.coat ? o.coat(base) : o.dots ? dots(base, o.dots[0], o.dots[1], o.dots[2], { L, H, by }) : o.rosettes ? rosettes(s.color, s.dark, s.belly, s.chains, { L, H, by })
    : o.spots ? (u => (u.y > -0.35 && hash3(Math.round(u.x * 16), Math.round(u.y * 8), Math.round(u.z * 8)) > 0.7 ? col(o.spots) : base(u))) : base;
  loftBody(m, {
    x0: -L * 0.47, x1: L * (o.front ?? 0.45), // (front: where the chest ends, as a share of the length; less pulls a bulging chest back under the neck)
    cy0: by + H * (o.hip ?? 0.02), cy1: by + H * (o.shoulder ?? 0.04),
    ry0: H * 0.52 * (o.haunch ?? 1), ry1: H * 0.54 * (o.chest ?? 1),
    rz0: H * 0.42 * W * (o.rumpW ?? 1), rz1: H * 0.41 * W, sag: H * (o.sag ?? 0.04), shoulderBulk: o.shoulderBulk ?? 0, fine: (typeof o.bodyFine === 'function' ? o.bodyFine(m) : o.bodyFine) ?? (coat.coat ? o.coatFine ?? 1 : o.fine && !o.detail ? 2 : o.fine || false), // (bodyFine: the trunk's rings set outright, or a function of the model: a big herd's lighter usual loft; a per-pixel coat needs only a smooth outline; coatFine: false keeps a small animal's plain one)
    tuck: o.tuck ?? 0.4, keel: o.keel ?? 0.1, flatBack: o.flatBack ?? 0, haunchBulk: o.haunchBulk ?? 0, arch: o.arch ?? 0, hump: o.hump ?? 0, lump: o.lump ?? 0, lumpAt: o.lumpAt ?? 0.76, brisket: o.brisket ?? 0, // (rumpW: the hindquarters that much narrower side to side, a bison's)
  }, coat);
  m.bodyGeo = m.parts[m.parts.length - 1]; // (the trunk as built and painted, for a tail grown out of it: rumpTail)
  const firstPart = m.parts.length - 1, hx = -L * (o.hindX ?? 0.25); // (hindX: the hind legs that much further back, under a hunched rump: a mouse-deer's)
  const rump = rumpEnd(L, H, leg, by + H * (o.hip ?? 0.02), hx, o);
  if (o.extra) o.extra(m, { L, H, leg, by, W, coat });
  // legs: upper and lower segment, swinging from the hip
  const lc = o.legColor || shade(s.color, -0.2);
  // The upper leg wears the coat of the flank it leaves (never the pale belly below it), shading
  // into the leg's own colour toward the knee. A per-pixel coat (spots, rosettes) is drawn from
  // the model's position, so its markings run on down the leg over the blended colour; a leg with
  // markings of its own keeps them.
  const flank = V(0, 0, 0), upper = new THREE.Color(), lower = new THREE.Color(), knee = Math.min(leg * 0.72, by - H * 0.3);
  const legPaint = c => {
    if (c && c.coat) return c;
    const blend = (u, p) => {
      const k = smooth(by - H * 0.4, knee, p.y);
      if (k >= 1) return typeof c === 'function' ? c(u, p) : col(c);
      flank.set(Math.max(-1, Math.min(1, p.x / (L * 0.46))), Math.max(-0.05, Math.min(1, (p.y - by) / (H * 0.53))), Math.max(-1, Math.min(1, p.z / (H * 0.42 * W))));
      upper.copy(coat(flank, p)); lower.copy(typeof c === 'function' ? c(u, p) : col(c));
      return upper.lerp(lower, k);
    };
    const pc = coat.coat;
    return pc && pc.legs ? pixelCoat(pc.kind, blend, pc.params, pc.dark, pc.mid) : blend;
  };
  // (one smooth tube per leg, bending at the joints, rather than straight pieces with a ball at each)
  const smoothLegs = o.smoothLegs ?? true;
  const spots = [[L * 0.26, 1, P.LEG_FL], [L * 0.26, -1, P.LEG_FR], [hx, 1, P.LEG_BL], [hx, -1, P.LEG_BR]];
  for (const [x, side, part] of spots) {
    // set in far enough that even thick upper legs stay inside the body's outline
    const z = side * Math.min(H * 0.24, H * 0.42 - o.legR0) * W, hip = [x, by - H * 0.05, z];
    const r0 = o.legR0, r1 = o.legR1, rm = (r0 + r1) * 0.55, hind = part >= P.LEG_BL;
    const c = part < P.LEG_BL && o.frontLeg ? o.frontLeg : lc, lo = { part, pivot: hip, rings: o.legRings, seg: o.legSeg, sub: typeof o.legSub === 'function' ? o.legSub(m) : o.legSub }; // (legSub may be a function of the model: finer bends on the close-up only)
    let foot = [x, r1, z];
    // The leg starts as the thigh (or shoulder): wide from front to back where it leaves the body,
    // narrowing to the knee, so it grows out of the body instead of hanging under it like a post.
    // (Felines shape their own scapulae and haunches; pillar legs are thick enough.)
    // Only long legs show a thigh: on a short-legged animal (raccoon, otter, beaver) the thigh is
    // inside the body, and widening the leg just makes it fat. lk: 0 for legs half the body's
    // depth or shorter, 1 for legs as long as it is deep (deer, antelope, coyote).
    const thigh = o.muscles !== false && !o.straight, lk = smooth(0.5, 0.95, leg / H);
    const rx = r0 + (Math.max(r0 * (hind ? 1.3 : 1.1), H * (hind ? 0.22 : 0.17)) - r0) * lk, rz = Math.max(r0, Math.min(r0 * (1 + 0.1 * lk), H * 0.42 * W - Math.abs(z) * 0.8));
    if (o.straight) { // pillar legs (elephant, rhino): thick at the thigh or elbow, tapering to a plain wrist or ankle and a round foot
      const p = pillarLeg(m, x, z, hip[1], leg, r0, r1, hind, legPaint(c), lo, o.pillar);
      if (o.foot) o.foot(m, p.foot, p.r, lo, hind);
      continue;
    } else if (hind) {
      // thigh forward to the stifle, shin back to the hock, then a straight cannon to the foot
      const b = Math.min(r0 * 0.9, leg * 0.14), stifle = [x + b * 0.55, leg * 0.66, z], hock = [x - b, leg * 0.3, z];
      foot = [x - b * 0.55, r1, z];
      if (thigh) {
        // The back of the thigh (the hamstring) runs from the point of the buttock down to the hock,
        // so the rump slopes into the leg: the thigh's top reaches back to the rump, its front
        // edge staying where it was.
        // On a long leg the stifle (the true knee) sits up at the belly line, as on a deer, so what
        // shows below the body is the shin sloping back to the hock, not a knee jutting forward.
        // (The middle point lies on the line to the stifle, so the curve can't overshoot.)
        // (thighBack: the back of the thigh reaches that much further toward the tail and up into the rump, a cat's)
        const tb = o.thighBack ?? 0, front = x + rx, back = Math.max(-L * 0.41, front - H * 0.9) - tb, tr = rx + ((front - back) / 2 - rx) * lk;
        const knee = [x + b * ((o.kneeFwd ?? 0.3) - 0.25 * lk), leg * (o.stifle ?? 0.66 + 0.24 * lk), z] // (stifle: the knee's height, a share of the leg; lower gives a longer thigh tapering to it);
        const top = [front - tr, by - H * 0.02 * lk + (hip[1] - by) * (1 - lk) + H * (o.thighUp ?? 0), z], // (thighUp: the thigh's top raised toward the tail, so the thigh makes the back of the rump: a deer's)
          mid = [(top[0] + knee[0]) / 2, (top[1] + knee[1]) / 2, z], mr = (tr + r0) / 2;
        const tz = o.thighZ ?? 1, tp = o.thighTaper ?? 0; // (thighZ: the thigh's top that much narrower side to side, so it stays inside a slim rump; thighTaper: the top end narrowing into the rump instead of ending round: a deer's)
        const hk = [x - b * (o.hockBack ?? 0.6), hock[1], z]; // (kneeFwd, hockBack: how far forward the stifle and back the hock sit, shares of b; the old 0.55 and 1 made the thigh point forward and the shin swoop back under the shorter rump: Cole, 2026-12-10, "the lower leg ... swooped backwards")
        tube(m, [top, mid, knee, hk, foot], [[tr * (1 - tp), rz * tz * (1 - tp * 0.5)], [mr, rz * 0.92 * (1 + tz) / 2], [r0 * 0.85, r0 * 0.75], r1 * 1.05, r1], legPaint(c), { ...lo, up: [1, 0, 0] });
      }
      else if (smoothLegs) tube(m, [hip, stifle, hock, foot], [r0, r0 * 0.72, r1 * 1.05, r1], c, lo);
      else { m.limb(hip, stifle, r0, r0 * 0.75, c, lo); m.limb(stifle, hock, r0 * 0.7, r1 * 1.05, c, lo); m.limb(hock, foot, r1 * 1.05, r1, c, lo); }
    } else {
      // upper arm back to the elbow, forearm down to a slightly forward wrist
      const b = Math.min(r0 * 0.9, leg * 0.14), elbow = [x - b * 0.35, leg * 0.62, z], wrist = [x + b * 0.15, leg * 0.26, z];
      foot = [x + b * 0.1, r1, z];
      if (thigh) {
        // (the elbow, too, sits up against the chest on a long leg, the forearm running straight down)
        const el = [elbow[0], leg * (0.62 + 0.2 * lk), z], mid = [(hip[0] + el[0]) / 2, (hip[1] + el[1]) / 2, z];
        const st = o.shoulderTaper ?? 0, top = st ? [hip[0] + rx * 0.15 * st, hip[1] + H * 0.12 * st, z * (1 - 0.15 * st)] : hip; // (shoulderTaper: the top of the foreleg narrowing up into the chest, as the shoulder blade does, with no rim showing on the flank)
        tube(m, [top, mid, el, wrist, foot], [[rx * (1 - st * 0.35), rz * (1 - st * 0.5)], [(rx + rm) / 2, rz * (0.92 - 0.12 * st)], [rm * 1.05, rm], r1 * 1.08, r1], legPaint(c), { ...lo, up: [1, 0, 0] });
      }
      else if (smoothLegs) tube(m, [hip, elbow, wrist, foot], [r0, rm, r1 * 1.08, r1], c, lo);
      else { m.limb(hip, elbow, r0, rm, c, lo); m.limb(elbow, wrist, rm, r1 * 1.08, c, lo); m.limb(wrist, foot, r1 * 1.08, r1, c, lo); }
    }
    if (o.nails) for (const t of [-1, 0, 1]) m.ell([foot[0] + r1 * 0.91, r1 * 0.5, z + t * r1 * 0.57], [r1 * 0.22, r1 * 0.26, r1 * 0.23], '#a89e8d', lo);
    if (o.foot) o.foot(m, foot, r1, lo, hind);
    else if (o.hoof && o.splitHoof) for (const toe of [-1, 1]) m.ell([foot[0] + r1 * 0.2, r1 * 0.75, z + toe * r1 * 0.52], [r1 * 1.25, r1 * 0.85, r1 * 0.48], o.hoof, { part, pivot: hip, gloss: 1 });
    else if (o.hoof) m.ell([foot[0] + r1 * 0.2, r1 * 0.75, z], [r1 * 1.3, r1 * 0.85, r1 * 1.15], o.hoof, { part, pivot: hip, lo: true, gloss: 1 });
    else if (o.paws && (o.toes || smoothLegs)) {
      // (paw: a paw broader than the slim ankle above it, grown up from the ground, never into it)
      const pw = o.paw ?? 1;
      const ph = o.pawH ?? 1, pz = o.pawW ?? 1; // (pawH, pawW: the paw's height and width, shares of the old; a cat's compact paw is low and no wider than the ankle's line, so no cuff rings the ankle)
      m.ell([foot[0] + r1 * 0.45 * pw, r1 * (0.63 + 0.62 * (pw - 1)) * ph, z], [r1 * 1.35 * pw, r1 * 0.62 * pw * ph, r1 * 1.1 * pw * pz], c, { part, pivot: hip, fine: o.detail });
      if (o.toes) for (const t of (o.toes === 4 ? [-1.5, -0.5, 0.5, 1.5] : [-1, 0, 1])) m.ell([foot[0] + r1 * (1.15 - 0.12 * Math.abs(t) * (o.toes === 4 ? 1 : 0)) * pw, r1 * (0.48 + 0.38 * (pw - 1)) * ph, z + t * r1 * (o.toes === 4 ? 0.36 : 0.52) * pw * pz], [r1 * 0.42 * pw, r1 * 0.38 * pw * ph, r1 * (o.toes === 4 ? 0.26 : 0.32) * pw * pz], c, { part, pivot: hip }); // (toes: 4 for a cat's four soft toes, the middle two furthest forward)
    }
    else if (o.paws) m.ell([foot[0] + r1 * 0.4, r1 * 0.72, z], [r1 * 1.4, r1 * 0.75, r1 * 1.12], c, { part, pivot: hip, lo: true });
  }

  // head and neck, which dip together when grazing
  const neck = [L * 0.3, by + H * 0.12, 0];
  const hp = o.head, hr = o.headR;
  const hc = o.headPaint || (o.headColor ? grad(o.headColor, s.belly || o.headColor, -0.4, 0.5) : coat);
  const hd = { part: P.HEAD, pivot: neck, fine: o.detail };
  const nc = typeof o.neckColor === 'function' ? o.neckColor : o.neckColor ? solid(o.neckColor) : hc; // (a painter: the neck marked apart from the face, an ocelot's)
  if (o.neckPath) tube(m, o.neckPath, o.neckRadii, nc, { ...hd, seg: (typeof o.neckSeg === 'function' ? o.neckSeg(m) : o.neckSeg) ?? 16, sub: (typeof o.neckSub === 'function' ? o.neckSub(m) : o.neckSub) ?? 6, capRings: o.neckCaps ?? 3 }); // (neckSeg and neckSub may be functions of the model, as legSub: a lighter far neck)
  else if (o.neckR) {
    // rooted low and back in the chest, deep and flattened from side to side where it leaves the
    // shoulders, narrowing up to the head (a straight pipe of one width read as a head on a stick)
    const end = [hp[0] - hr[0] * 0.3, hp[1] - hr[1] * 0.2, 0], r = o.neckR, root = [neck[0] - r * 0.5, Math.min(neck[1], end[1]) - r * 0.35, 0];
    const mid = [(root[0] + end[0]) / 2 + r * 0.1, (root[1] + end[1]) / 2 + r * 0.12, 0];
    tube(m, [root, mid, end], [[r * 1.45, r * 1.12], [r * 1.05, r * 0.9], [r * 0.85, r * 0.78]], nc, { ...hd, seg: (typeof o.neckSeg === 'function' ? o.neckSeg(m) : o.neckSeg) ?? (o.detail ? 14 : 10), sub: 3, capRings: 2 });
  }
  if (o.neckPath || o.neckR) m.neckGeo = m.parts[m.parts.length - 1]; // (the neck as built, for a mane grown out of it: crest)
  const sn = [hp[0] + hr[0] * 0.78, hp[1] - hr[1] * 0.28, 0];
  m.skull = true; // (from here to the face, the head part rides the skull: Model.add)
  const headFrom = m.parts.length; // (faceDrop bends the face from here on)
  if (o.roundHead) { // (a ball for the skull and another for the muzzle, for a species the shaped head doesn't suit)
    m.ell(hp, hr, hc, hd);
    if (!o.noMuzzle) m.ell([sn[0] + o.snout * 0.3, sn[1], 0], [o.snout, hr[1] * 0.55, hr[2] * 0.58], o.muzzle || hc, hd);
  } else if (o.horse) m.horse = horseHead(m, o.horse, hc, o, hd); // (horse: a horse's long head along its face line; the builder's face() places the rest on m.horse)
  else headLoft(m, hp, hr, o.noMuzzle ? 0 : o.snout, sn, hc, o.muzzle, o, hd);
  m.noseAt = [o.nose !== false ? sn[0] + o.snout * 1.22 + hr[1] * 0.2 : sn[0] + o.snout * 1.3, sn[1] + hr[1] * 0.1]; m.browAt = [hp[0] + hr[0] * 0.2, hp[1] + hr[1]]; // (for review tools)
  if (o.nose !== false) m.ell([sn[0] + o.snout * 1.22, sn[1] + hr[1] * 0.1, 0], [hr[1] * 0.2 * (o.noseSize ?? 1), hr[1] * 0.17 * (o.noseSize ?? 1), hr[1] * 0.22 * (o.noseSize ?? 1)], o.noseColor ?? '#1c1714', { ...hd, lo: true, gloss: 1 });
  eyes(m, hp, hr[0] * (o.eyeFwd ?? 0.42), hr[1] * (o.eyeUp ?? 0.28), hr[2] * (o.eyeOut ?? 0.78), o.eyeR ?? Math.max(0.55, H * 0.045), P.HEAD, neck, o.eyeFar && !m.close ? o.eyeFar : o.eyeColor); // (eyeFar: a plain colour on the usual model, where a painted eye is a pixel or two: a herd animal's)
  m.eyeAt = [hp[0] + hr[0] * (o.eyeFwd ?? 0.42), hp[1] + hr[1] * (o.eyeUp ?? 0.28), hr[2] * (o.eyeOut ?? 0.78)]; m.eyePivot = neck; // for eye-shine at night: forward, up, apart
  if (o.mask) m.ell([hp[0] + hr[0] * 0.4, hp[1] + hr[1] * 0.2, 0], [hr[0] * 0.35, hr[1] * 0.3, hr[2] * 1.02], s.dark, hd);
  const ec = o.earColor || shade(s.color, -0.1);
  for (const side of [1, -1]) {
    const base = [hp[0] + hr[0] * (o.earFwd ?? -0.2), hp[1] + hr[1] * (o.earUp ?? 0.75), side * hr[2] * (o.earSide ?? 0.55)]; // (earFwd, earUp, earSide: where the root sits on the skull; a cat's lower and wider, a deer's further back)
    if (o.ears === 'none') continue;
    // (earShape, earInner, earTip, earTipAt, earRim and earCup fine-tune the shared pinna)
    const look = { ...hd, inner: o.earInner, tip: o.earTip, tipAt: o.earTipAt, rim: o.earRim, cup: o.earCup, spot: o.earSpot }; // (earSpot: a pale spot on the back of a dark ear, an ocelot's or a tiger's)
    if (o.ears === 'round') {
      const tip = [base[0] - o.ear * 0.12, base[1] + o.ear * 0.85, base[2] + side * o.ear * 0.3];
      if (side > 0) m.earMarks = { base: [base[0] + o.ear * (o.earWidth ?? 0.95) * 0.45, base[1]], tip: [tip[0], tip[1]] }; // (for review tools: the ear's front root and tip, side on)
      pinna(m, base, tip, o.ear * (o.earWidth ?? 0.95), ec, { ...look, shape: o.earShape ?? 'round', cup: o.earCup ?? 0.4, out: o.earTurn ?? 0.35 }); // (earTurn: how far the opening turns out to the side)
    } else {
      const tip = [base[0] - o.ear * (o.earBack ?? 0.25), base[1] + o.ear * (o.earRise ?? 1), base[2] + side * o.ear * (o.earOut ?? 0.35)]; // (earRise: how far the tip stands up; low for a cow's ears held out sideways)
      if (side > 0) m.earMarks = { base: [base[0] + o.ear * (o.earW ?? 0.32) * 2.2 * 0.45, base[1]], tip: [tip[0], tip[1]] }; // (for review tools, as for round ears)
      pinna(m, base, tip, o.ear * (o.earW ?? 0.32) * 2.2, ec, { ...look, shape: o.earShape ?? 'point', out: o.earTurn }); // (earTurn: the hollow turned out to the side, a deer's)
      if (o.tufts) m.limb(tip, [tip[0], tip[1] + o.ear * 0.35, tip[2]], o.ear * 0.05, o.ear * 0.01, s.dark, { ...hd, caps: false }); // (a lynx's tuft of hair)
    }
  }
  if (o.antlers) { m.hard = true; o.antlers(m, hp, hr, hd); m.hard = false; } // (antlers, horns, ossicones)
  if (o.face) o.face(m, hp, hr, hd, sn); // (a mane or beard laid along the neck passes neck: true)
  if (o.faceDrop) { const W = bendFace(m.parts.slice(headFrom), hp, hr, o.faceDrop); if (m.eyeAt) m.eyeAt = [...W(m.eyeAt[0], m.eyeAt[1]), m.eyeAt[2]]; } // (a warthog's long face sloping down to its disc; the eye goes with it)
  m.skull = false;
  if (o.tail) o.tail(m, { L, H, leg, by, W, coat, part: P.TAIL });
  if (rump) warpRump(m.parts.slice(firstPart), rump);
}

// The rump ends over the hind legs (model-pass-2 s1, 2026-12-08; Cole: "I don't like how the rhino or
// really any animal's butt protrudes past its hind legs"). Seen side on, the point of the buttock sits
// about over the back of the hock, and below it the hamstring runs down and forward into the leg; the
// loft's round end stood 12-17% of the body's length behind the hocks, a shelf over the thighs. So the
// trunk behind a point a little in front of the hips is drawn in toward it (f) until its end is
// o.buttock (a share of the length, default 0.03) behind the hock's back line, its lower half the
// more (o.rumpTuck), so the underside sweeps up into the thigh. The legs never move (feet and gait are
// the simulation's); the tail and everything on the rump move with it (warpRump). rumpEnd: false keeps
// the old long rump.
function rumpEnd(L, H, leg, cy, hx, o) {
  if (o.rumpEnd === false) return null;
  const r0 = o.legR0, r1 = o.legR1, b = Math.min(r0 * 0.9, leg * 0.14);
  const hock = o.straight ? hx - r0 * 0.08 - (r0 + r1) * 0.56 : hx - b - r1 * 1.05; // (the back of the hock, or of a pillar leg at half height: pillarLeg's back)
  const x0 = -L * 0.47, xc = hx + L * (o.rumpFrom ?? 0.04), S = xc - x0, end = Math.min(x0 + L * 0.2, hock - L * (o.buttock ?? 0.03));
  const c = Math.min(0.9, 2 * (1 - (xc - end) / S)); // (how much the trunk is squeezed at its very end, easing in from none at xc)
  return c <= 0 ? null : {
    xc, S, c, cy, H, end: xc - S * (1 - c / 2), tuck: o.rumpTuck ?? 0.45, drop: o.rumpDrop ?? (o.straight ? 0.9 : 0.3), legLo: leg * 0.5 + (cy - H * 0.55 - leg * 0.5) * (1 - smooth(0.5, 0.95, leg / H)), legHi: cy - H * 0.35, soft: H * 0.3, // (legLo: a long leg's thigh is drawn in down to halfway down the leg, a short one's only inside the body, so it never leans)
    wide: o.rumpWide ?? 0.16, keep: o.thighKeep ?? 0.15, reach: o.thighReach ?? 0.75, // (rumpWide: the upper rump that much broader across, two round haunches rather than a ridge; thighKeep: how much of the thigh's front moves forward with its back)
    top: o.rumpTop ?? (o.straight ? 1 : 0), // (rumpTop: the share of the squeeze the croup takes; the rest of the rump keeps its length and only the buttock below draws in over the hock, so the back swoops down to the tail: model-pass-3 s6, Cole, "stubby and ends really sharply rather than swooping to the rear"; pillar-legged animals keep the full squeeze)
  };
}
// [x, y] after the rump is drawn in: squeezed toward xc the more the further back (smoothly, so no
// crease where it starts), the lower half the more (tuck), and the croup rounding down over the end
// into the buttock (drop; pulling the top forward too folded the mesh: Cole, "a little too squared off at the top", the pig and badger)
function rumpXY(r, x, y) {
  if (x >= r.xc) return [x, y];
  const u = (r.xc - x) / r.S, I = u < 1 ? u ** 3 - u ** 4 / 2 : u - 0.5;
  const ease = v => (v < r.soft ? v * v / (2 * r.soft) : v - r.soft / 2); // (eased in from the middle, so the trunk takes no crease there)
  const low = ease(Math.max(0, r.cy - y)), high = Math.max(0, y - r.cy), e = smooth(0, 1, u);
  const k = 1 + (r.top - 1) * smooth(r.cy - r.H * 0.45, r.cy + r.H * 0.15, y); // (the croup squeezed less than the buttock below it)
  return [x + k * r.c * r.S * I + e * r.tuck * low, y - e * r.drop * high * high / (high + r.soft * 0.5)];
}
// how much broader across the rump is drawn, by place (model-pass-3 s1; Cole: lion and cougar rumps
// "narrow and pinched at the top" from three-quarters behind): the upper half behind the hips spreads
// out to two full haunches, most over the hip joints, easing back in toward the tail
function rumpZ(r, x, y) {
  if (x >= r.xc) return 1;
  const u = (r.xc - x) / r.S;
  return 1 + r.wide * smooth(0, 0.35, u) * smooth(r.cy - r.H * 0.25, r.cy + r.H * 0.15, y);
}
// The hind thigh goes forward with the rump as a whole, not squeezed toward the hips (model-pass-3 s1;
// Cole: thighs "slender from the side on all animals"): its back moves as the rump's surface at that
// height does, its front by keep of that, so it keeps most of its width from stifle to buttock and fills
// the haunch. Inside and just under the body, fading out by legLo so the lower leg never leans.
function thighWarp(r, g) {
  const p = g.attributes.position; let xb = Infinity, xf = -Infinity;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > r.legHi) { xb = Math.min(xb, p.getX(i)); xf = Math.max(xf, p.getX(i)); }
  if (!(xf > xb)) return (x, y, z) => [x, y, z];
  return (x, y, z) => {
    const k = smooth(r.legLo, r.legHi, y); if (k <= 0) return [x, y, z];
    const [X, Y] = rumpXY(r, xb, y), u = Math.min(1, Math.max(0, (xf - x) / (xf - xb))), d = (X - xb) * (r.keep + (r.reach - r.keep) * u);
    return [x + d * k, y + (Y - y) * k * u, z * (1 + (rumpZ(r, x, y) - 1) * k)];
  };
}
// Draw in the trunk and whatever lies on it (BODY parts), the normals with it, the hind thighs with it
// so they still make the back of the rump, and carry the tail along (TAIL parts move as one, by what
// its root moved). Feet, forelegs and head never move.
function warpRump(parts, r) {
  const e = 1e-3, n = V(0, 0, 0), trunk = parts[0], key = pv => [pv.getX(0), pv.getY(0), pv.getZ(0)].join();
  // The rump's back surface at a tail's own height, cast forward from inside the trunk: a tail keeps its
  // height and slides onto the drawn-in surface, so the croup rounding down never pulls its root down
  // the buttock (Cole: "their tails come from the middle of their butts").
  const back = (y, z) => { RAY.set(V(r.xc, y, z), V(-1, 0, 0)); trunk.boundingSphere = trunk.boundingBox = null; return RAY.intersectObject(new THREE.Mesh(trunk, RAY_MAT), false)[0]?.point.x; };
  const tails = parts.filter(g => g.attributes.aPart.getX(0) === P.TAIL).sort((a, b) => !!b.userData.rumpExit - !!a.userData.rumpExit); // (a rumpTail first: a switch or tuft hung on its pivot moves with it)
  const anchor = new Map(), moved = new Map();
  for (const g of tails) {
    const pv = g.attributes.aPivot, k = key(pv);
    if (anchor.has(k)) continue;
    const y = pv.getY(0), z = g.userData.rumpExit ? pv.getZ(0) : 0, x = back(y, z);
    if (!g.boundingBox) g.computeBoundingBox();
    const px = g.userData.rumpExit ? pv.getX(0) : Math.max(r.xc - r.S, (g.boundingBox.min.x + g.boundingBox.max.x) / 2);
    anchor.set(k, { y, z, x, fall: rumpXY(r, px, y)[0] - px }); // (fall: what the warp alone would move it, where no surface is found)
  }
  const body = (x, y, z) => { const [X, Y] = rumpXY(r, x, y); return [X, Y, z * rumpZ(r, x, y)]; };
  const J = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const g of parts) {
    const id = g.attributes.aPart.getX(0), W = id === P.BODY && !g.userData.rumpFillet ? body : id === P.LEG_BL || id === P.LEG_BR ? thighWarp(r, g) : null;
    if (W) for (const [pa, na] of [['position', 'normal'], ['aExt', 'aExtN']]) {
      const p = g.attributes[pa], nm = g.attributes[na];
      if (!p) continue;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        if (x >= r.xc && W === body || W !== body && y <= r.legLo) continue;
        const [X, Y, Z] = W(x, y, z);
        p.setXYZ(i, X, Y, Z);
        if (!nm) continue;
        // (normals by the inverse transpose of the warp's Jacobian, length kept: the cofactors)
        for (let c = 0; c < 3; c++) { const a = [x, y, z], b = [x, y, z]; a[c] += e; b[c] -= e; const A = W(...a), B = W(...b); for (let rr = 0; rr < 3; rr++) J[rr][c] = (A[rr] - B[rr]) / (2 * e); }
        n.fromBufferAttribute(nm, i); const len = n.length(), nx = n.x, ny = n.y, nz = n.z;
        const C = (a, b, c, d) => J[a][b] * J[c][d] - J[a][d] * J[c][b];
        n.set(C(1, 1, 2, 2) * nx - C(1, 0, 2, 2) * ny + C(1, 0, 2, 1) * nz, -C(0, 1, 2, 2) * nx + C(0, 0, 2, 2) * ny - C(0, 0, 2, 1) * nz, C(0, 1, 1, 2) * nx - C(0, 0, 1, 2) * ny + C(0, 0, 1, 1) * nz);
        n.setLength(len);
        nm.setXYZ(i, n.x, n.y, n.z);
      }
    }
  }
  for (const [k, a] of anchor) { const x = a.x != null ? back(a.y, a.z) : null; moved.set(k, x != null ? x - a.x : a.fall); }
  // tails, and the fillets swelling round their roots, move as one by what their anchor moved
  for (const g of parts) {
    const tail = g.attributes.aPart.getX(0) === P.TAIL, dx = moved.get(tail ? key(g.attributes.aPivot) : g.userData.rumpFillet);
    if (!dx || !tail && !g.userData.rumpFillet) continue;
    for (const a of tail ? ['position', 'aExt', 'aPivot'] : ['position', 'aExt']) { const at = g.attributes[a]; for (let i = 0; i < at.count; i++) at.setX(i, at.getX(i) + dx); }
    g.boundingBox = g.boundingSphere = null;
  }
  trunk.boundingBox = trunk.boundingSphere = null;
}

// A face that slopes down (faceDrop; model-pass-2 s3, a warthog's: Cole, "the muzzle sticks straight
// out like a pig's"): the head as built (skull, eyes, ears, muzzle, disc and every face piece on it)
// carried nose down about a point on the top line at `at` (a share of the skull's half-length from its
// middle; -1, the back of the skull: the whole head tipped as one), by `ang` (rad) reached over `ramp`
// of the length to the face's end `to`, then eased back by `dish` of it toward the tip so the face's
// top line is dished (concave). A bend in front of the eyes (at > 0, a short ramp) folded the face off
// the skull at a sharp kink and creased the jaw ("majorly fucked up", Cole 2026-12-08): keep the ramp
// at 0 and the dish small. Head-part pieces only, so the neck and its mane stay; normals bent with it
// (their length kept: 0018). Returns the warp, for points kept beside the model (the eye).
function bendFace(parts, hp, hr, f) {
  const xs = hp[0] + hr[0] * (f.at ?? 0.15), ys = hp[1] + hr[1], span = Math.max(1e-3, f.to - xs), e = 1e-3;
  const phi = x => { const t = (x - xs) / span, rp = f.ramp ?? 0; return t <= 0 ? 0 : f.ang * ((rp > 0 ? smooth(0, rp, t) : 1) - (f.dish ?? 0) * smooth(rp, 1, t)); };
  const W = (x, y) => { const a = -phi(x), c = Math.cos(a), s = Math.sin(a), dx = x - xs, dy = y - ys; return [xs + dx * c - dy * s, ys + dx * s + dy * c]; };
  const n = V(0, 0, 0);
  for (const g of parts) {
    if (g.attributes.aPart.getX(0) !== P.HEAD) continue;
    for (const [pa, na] of [['position', 'normal'], ['aExt', 'aExtN']]) {
      const p = g.attributes[pa], nm = g.attributes[na];
      if (!p) continue;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i);
        if (x <= xs) continue;
        const q = W(x, y), qx1 = W(x + e, y), qx0 = W(x - e, y), qy1 = W(x, y + e), qy0 = W(x, y - e);
        const a = (qx1[0] - qx0[0]) / (2 * e), c = (qx1[1] - qx0[1]) / (2 * e), b = (qy1[0] - qy0[0]) / (2 * e), d = (qy1[1] - qy0[1]) / (2 * e);
        p.setXY(i, q[0], q[1]);
        if (!nm) continue;
        n.fromBufferAttribute(nm, i); const len = n.length();
        n.set(d * n.x - c * n.y, -b * n.x + a * n.y, n.z * (a * d - b * c)).setLength(len); // (the inverse transpose of the bend's Jacobian)
        nm.setXYZ(i, n.x, n.y, n.z);
      }
      p.needsUpdate = true;
    }
    g.boundingBox = null; g.boundingSphere = null;
  }
  return W;
}

// ---------------------------------------------------------------- Sumatra's big three
// The tiger and elephant are built part by part (not from the generic quadruped), in
// "sprite pixels" scaled from the sprite's len. Each returns its motion settings.
const ellHi = (m, pos, r, paint, o = {}) => m.add(SPH_HI, place(pos, o.rot || [0, 0, 0], r), paint, o);
// Linear lookup into a body profile [[x, cy, ry, rz]...] (for laying folds and hair on its surface)
function profileAt(B, x) {
  if (x <= B[0][0]) return B[0].slice(1);
  for (let k = 1; k < B.length; k++) if (x <= B[k][0]) { const a = B[k - 1], b = B[k], t = (x - a[0]) / (b[0] - a[0]); return [1, 2, 3].map(n => a[n] + (b[n] - a[n]) * t); }
  return B[B.length - 1].slice(1);
}
// A point on that body's surface: th is the angle round from the spine (0) toward side +z (pi/2)
function onProfile(B, x, th, lift = 1) { const [cy, ry, rz] = profileAt(B, x); return [x, cy + Math.cos(th) * ry * lift, Math.sin(th) * rz * lift]; }
// One smooth closed surface shaped by a function of direction (a sculpted sphere): fn(d) returns the
// point for unit direction d. Paint gets (d, p). The sphere's seam is welded so it shades smoothly.
const sculptBase = new Map();
function sculpt(m, fn, paint, o = {}, geo = SPH_HI) {
  geo = m.finer(geo);
  let unit = sculptBase.get(geo);
  if (!unit) { unit = geo.clone(); unit.deleteAttribute('uv'); unit.deleteAttribute('normal'); unit = mergeVertices(unit); sculptBase.set(geo, unit); }
  const g = unit.clone(), p = g.attributes.position, d = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { d.fromBufferAttribute(unit.attributes.position, i); const q = fn(d); p.setXYZ(i, q[0], q[1], q[2]); }
  g.computeVertexNormals();
  m.add(g, new THREE.Matrix4(), paint, { ...o, paintGeo: unit });
}

// ---------------------------------------------------------------- Amazon oddities
// Four short legs swinging from the hips: [x, z, top, r0, r1, colour] for front then back.
function stumpLegs(m, legs, hoof) {
  const parts = [P.LEG_FL, P.LEG_FR, P.LEG_BL, P.LEG_BR];
  legs.forEach(([x, z, top, r0, r1, c], k) => {
    const hip = [x, top, z], o = { part: parts[k], pivot: hip };
    m.limb(hip, [x + r1 * 0.2, r1, z], r0, r1, c, o);
    if (hoof) m.ell([x + r1 * 0.35, r1 * 0.6, z], [r1 * 1.25, r1 * 0.7, r1 * 1.1], hoof, { ...o, lo: true });
  });
}

export { Model, P, SKULL_Z, EAR_FLAG, SPH, SPH_HI, SPH_XL, cells, crest, horseFrame, surfacePatch, surfaceStrip, YOUNG_STRIPES, cloudCoat, pixelCoat, col, cyl, ellHi, eyes, felineSpots, flat, grad, hash3, jaguarCoat, locks, loftBody, onProfile, pillarLeg, pinna, pinnaAt, place, quadruped, rumpTail, sculpt, shade, smooth, solid, stumpLegs, tmp, tube, wingShape };
