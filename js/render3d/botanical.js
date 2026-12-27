// Small botanical forms: thin petals, distinct centres and flower heads attached to stems.
// Each part is one reusable geometry, instanced over whole beds, with a lighter distant form.
import * as THREE from 'three';
import { mulberry32 } from '../rng.js';
import { prep, merge } from './geometry/primitives.js';
import { model } from './models.js';

function stem(a, b, radius, color = 0xffffff, lo = false) {
  const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b), delta = end.clone().sub(start);
  const g = prep(new THREE.CylinderGeometry(radius * 0.65, radius, delta.length(), lo ? 3 : 5), color);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize()));
  const mid = start.add(end).multiplyScalar(0.5);
  return g.translate(mid.x, mid.y, mid.z);
}

// A curved pointed petal/leaf, folded along its centre rather than a round blob.
function petal(x, y, z, angle, length, width, lift, color, lo = false) {
  const n = lo ? 2 : 3, pos = [];
  const at = (t, side) => {
    const w = width * Math.sin(Math.PI * t) * side, reach = t * length;
    return [x + Math.cos(angle) * reach - Math.sin(angle) * w,
      y + lift * t * t + width * 0.14 * Math.abs(side) * Math.sin(Math.PI * t),
      z + Math.sin(angle) * reach + Math.cos(angle) * w];
  };
  // Join the curved edges continuously; the centre line forms a shallow fold.
  // Two segments retain a full-width midpoint in the distant model.
  for (let k = 0; k < n; k++) {
    const a = k / n, b = (k + 1) / n;
    if (k > 0) pos.push(...at(a,0),...at(a,-1),...at(b,-1),...at(a,0),...at(b,1),...at(a,1));
    if (k < n - 1) pos.push(...at(a,0),...at(b,-1),...at(b,0),...at(a,0),...at(b,0),...at(b,1));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  prep(g, color);
  // Thin botanical surfaces catch skylight on both faces, like the game's grass ribbons.
  // Their folded edges must not shade the entire flower as though its petals faced down.
  const normals = g.attributes.normal;
  for (let k = 0; k < normals.count; k++) {
    const n = new THREE.Vector3(normals.getX(k) * 0.4, 0.65 + Math.abs(normals.getY(k)) * 0.35, normals.getZ(k) * 0.4).normalize();
    normals.setXYZ(k, n.x, n.y, n.z);
  }
  return g;
}
function centre(x, y, z, radius, height, color, lo) {
  const g = prep(lo ? new THREE.OctahedronGeometry(1) : new THREE.SphereGeometry(1,8,5), color);
  return g.scale(radius, height, radius).translate(x, y, z);
}
function radial(parts, x, y, z, radius, petals, color, lo, drop = 0, centreColor = '#d6a641', cone = false) {
  const n = lo ? Math.max(5, Math.ceil(petals * 0.65)) : petals;
  for (let j = 0; j < n; j++) parts.push(petal(x, y, z, j / n * Math.PI * 2, radius, radius * (petals > 10 ? 0.13 : 0.28), drop, color, lo));
  parts.push(centre(x, y + (cone ? radius * 0.14 : 0), z, radius * 0.26, radius * (cone ? 0.48 : 0.13), centreColor, lo));
}

// A red elderberry's cone, foot at 0: where its flowers or berries sit, [angle, reach, height, size] each. Uneven, in
// lumps, widest low down, so it is a loose bunch and not a sumac's smooth club.
function coneSpots(n) {
  return Array.from({ length: n }, (_, j) => {
    const t = (j + 0.5) / n, a = j * 2.39996, lump = 0.9 + 0.13 * Math.sin(a * 3 + t * 9);
    return [a, 0.052 * Math.min(1, 0.55 + t * 3) * Math.pow(1 - t, 0.72) * lump, 0.012 + 0.128 * t, 0.0165 - 0.004 * t];
  });
}
function coneHeart(x, y, z, color) { return prep(new THREE.ConeGeometry(0.036, 0.12, 5, 1, true), color).translate(x, y + 0.066, z); }
/** The same cone at play zoom, and zoomed right out: no more triangles than the plain dot (G.blob) other heads use. */
export function coneDot(color, far = false) {
  if (far) return prep(new THREE.OctahedronGeometry(1), color).scale(0.054, 0.076, 0.054).translate(0, 0.07, 0);
  const ring = (top, foot, y0, y1) => prep(new THREE.CylinderGeometry(top, foot, y1 - y0, 5, 1, true), color).translate(0, (y0 + y1) / 2, 0);
  return merge([ring(0.05, 0, 0, 0.034), ring(0.035, 0.05, 0.034, 0.096), ring(0, 0.035, 0.096, 0.146)]);
}

// A snowberry cluster as small as it shows at play zoom, two uneven knots of white; one farther out.
export function marbleDot(color, far = false) {
  const knot = (r, x, y, z) => prep(new THREE.OctahedronGeometry(r), color).rotateY(0.5).translate(x, y, z);
  return far ? knot(0.05, 0, 0, 0) : merge([knot(0.044, 0.014, 0.004, 0), knot(0.036, -0.026, -0.008, 0.012)]);
}

// An oceanspray's plume: hung from 0, bending outward along +x and down, loose and uneven, widest a third of the way down.
const foamRachis = t => [0.062 * t * (1.3 - 0.3 * t), 0.012 + 0.02 * t - 0.185 * t * t - 0.02 * t];
// (soft light on the whole spray, not on each floret: every face turned outward from its heart and up)
function foamLit(g) {
  const p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.set(p.getX(i) - 0.03, 0, p.getZ(i)).normalize().multiplyScalar(0.55); v.y = 0.75; v.normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return g;
}
/** The same plume at play zoom, and zoomed right out: no more triangles than the plain dot (G.blob) other heads use. */
export function foamDot(color, far = false) {
  if (far) return foamLit(prep(new THREE.OctahedronGeometry(1), color).scale(0.055, 0.12, 0.055).rotateZ(0.3).translate(0.035, -0.09, 0));
  // (a long tail between two short ones: spindles, widest near their tops)
  const tail = (sides, r, up, down, x, z, tilt, tone) => merge([prep(new THREE.CylinderGeometry(0, r, up, sides, 1, true), color).translate(0, up / 2, 0), prep(new THREE.CylinderGeometry(r, 0, down, sides, 1, true), color).translate(0, -down / 2, 0)]).rotateZ(tilt).translate(x, -0.035, z);
  return foamLit(merge([tail(4, 0.05, 0.05, 0.17, 0.022, 0, 0.28), tail(3, 0.038, 0.035, 0.105, 0.026, 0.05, 0.4), tail(3, 0.038, 0.035, 0.115, 0.014, -0.05, 0.2)]));
}

// A wild rose: one flat, open flower of five broad, notched petals round a yellow heart, its face tipped outward along +x.
// (bluer than look.flower: the game's warm sun turns a true pink peach)
function wildRose(x, y, z, color, level) {
  const R = [0.058, 0.082, 0.09][level], pos = [], nor = [], col = [], base = new THREE.Color(color), pink = new THREE.Color(base.r, base.g * 0.72, base.b * 1.55), pale = pink.clone().lerp(new THREE.Color(1, 0.82, 1.15), 0.45), gold = new THREE.Color('#f2c02e'), deep = new THREE.Color('#c98a1c');
  const put = (r, a, h, c, out = 0.25) => { pos.push(Math.cos(a) * r, h, Math.sin(a) * r); nor.push(Math.cos(a) * out, 1, Math.sin(a) * out); col.push(c.r, c.g, c.b); };
  for (let j = 0; j < 5; j++) {
    const a = j * 1.2566 + 0.3;
    if (level) { put(0, a, 0, pale); put(R, a + 0.56, 0.012, pink); put(R, a - 0.56, 0.012, pink); continue; } // (from play zoom, one triangle a petal)
    const edge = [[0.62, 0.5], [0.97, 0.4], [1.02, 0.16], [0.93, 0], [1.02, -0.16], [0.97, -0.4], [0.62, -0.5]];
    for (let k = 0; k < 6; k++) { put(0.006, a, 0, pale); for (const [r, b] of [edge[k], edge[k + 1]]) put(R * r, a + b, 0.016 * r * r + 0.006 * Math.abs(b), pink); }
  }
  const n = level === 0 ? 9 : level === 1 ? 5 : 3, r = level ? R * 0.3 : 0.017;
  for (let j = 0; j < n; j++) { const a = j / n * 6.2832, b = (j + 1) / n * 6.2832; put(0, a, 0.02, gold); put(r, b, 0.008, gold, 0.8); put(r, a, 0.008, deep, 0.8); }
  if (!level) for (let j = 0; j < 11; j++) { const a = j * 0.5712; put(0.013, a - 0.12, 0.008, deep); put(0.025, a, 0.013, gold); put(0.013, a + 0.12, 0.008, deep); }
  const g = new THREE.BufferGeometry();
  for (const [key, from] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(key, new THREE.Float32BufferAttribute(from, 3));
  g.normalizeNormals();
  return g.rotateZ(-0.55).translate(x, y, z);
}
/** The same flower at play zoom (10 triangles), and zoomed right out (8): fewer than the plain dot's 20, and no more than its 8. */
export const roseDot = (color, far = false) => wildRose(0, 0, 0, color, far ? 2 : 1);

// Scotch broom in flower: a spray of five wands (the model's own, broom-data.js), from where its stem forks, outward along +x.
const broomWands = () => model('scotchbroom').wands;
const wandAt = ([a, b], t) => a.map((x, k) => x + (b[k] - x) * t);
/** The same spray at play zoom, and zoomed right out: no more triangles than the plain dot (G.blob) other heads use. */
export function broomDot(color, far = false) {
  // (each wand two crossed slips, thickest a third of the way up; lit from above and outward, as one mass)
  const pos = [], nor = [], slip = (a, b, r) => {
    const m = wandAt([a, b], 0.38);
    for (const [c, d] of [[1, 0.3], [-0.3, 1]]) for (const side of [-1, 1]) for (const p of [a, [m[0] + c * r * side, m[1], m[2] + d * r * side], b]) {
      pos.push(...p); const n = new THREE.Vector3(p[0] - m[0] + 0.02, 0, p[2] - m[2]).normalize().multiplyScalar(0.6); n.y = p === a ? 0.45 : 0.8; n.normalize(); nor.push(n.x, n.y, n.z);
    }
  };
  if (far) for (const [w, r] of [[1, 0.055], [2, 0.055]]) slip([0.01, 0.02, 0], broomWands()[w][1], r);
  else for (const w of broomWands()) slip(wandAt(w, 0.1), w[1], 0.026);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  prep(g, color); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
}
// Small pea flowers, four triangles each: an upright, folded banner behind a keel that points away from the wand.
function broomFlowers(color) {
  const pos = [], nor = [], col = [], base = new THREE.Color(color), long = w => Math.hypot(...w[1].map((x, k) => x - w[0][k])), all = broomWands().reduce((s, w) => s + long(w), 0);
  let made = 0;
  broomWands().forEach((wand, w) => {
    const n = w === broomWands().length - 1 ? 42 - made : Math.round(42 * long(wand) / all); made += n;
    for (let j = 0; j < n; j++) {
      const t = 0.14 + 0.84 * (j + 0.5) / n, [x, y, z] = wandAt(wand, t), a = j * 2.39996 + w * 1.3, s = 0.026 * (1.12 - 0.5 * t * t), c = Math.cos(a), d = Math.sin(a);
      const put = (out, up, side) => [x + c * out * s - d * side * s, y + up * s, z + d * out * s + c * side * s];
      const foot = put(0.1, 0, 0), top = put(0.42, 1.05, 0), l = put(0.62, 0.62, 0.62), r = put(0.62, 0.62, -0.62), nose = put(1.15, 0.12, 0), kl = put(0.5, 0.3, 0.26), kr = put(0.5, 0.3, -0.26);
      for (const [f, k, up] of [[[foot, l, top], 1, 0.75], [[foot, top, r], 1, 0.75], [[foot, nose, kl], 0.84, 0.6], [[foot, kr, nose], 0.84, 0.6]]) for (const p of f) {
        pos.push(...p); nor.push(c * (1 - up), up, d * (1 - up)); const m = p === foot ? k * 0.72 : k; col.push(base.r * m, base.g * m, base.b * m);
      }
    }
  });
  const g = prep(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), color);
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}

function heads(form, points, color, lo) {
  const parts = [];
  for (const [x, y, z] of points) {
    if (['spike', 'spire', 'camas'].includes(form)) {
      const levels = lo ? 4 : 6;
      for (let j = 0; j < levels; j++) {
        const a = j * 2.4, t = j / levels, reach = 0.028 * (1 - t * 0.7), yy = y - 0.12 + j * 0.027;
        const xx = x + Math.cos(a) * reach, zz = z + Math.sin(a) * reach;
        radial(parts, xx, yy, zz, (form === 'camas' ? 0.032 : 0.023) * (1 - t * 0.4), form === 'camas' ? 6 : 4, color, true, form === 'spire' ? -0.009 : 0.007, '#e8d9a6');
      }
    } else if (form === 'umbel' || form === 'plume') {
      const n = lo ? 4 : form === 'plume' ? 10 : 8;
      for (let j = 0; j < n; j++) {
        const a = j * 2.4, t = Math.sqrt((j + 0.3) / n), rr = (form === 'plume' ? 0.055 : 0.064) * t;
        const xx = x + Math.cos(a) * rr, zz = z + Math.sin(a) * rr, yy = y + (form === 'plume' ? 0.075 * (1 - t) : 0.015 * (1 - t));
        parts.push(stem([x, y - 0.06, z], [xx, yy, zz], 0.0015, '#8e9856', true));
        radial(parts, xx, yy, zz, 0.017, 5, color, true, 0, '#d4ba69');
      }
    } else if (['puff', 'globe', 'crown'].includes(form)) {
      const n = lo ? 9 : 18;
      for (let j = 0; j < n; j++) {
        const a = j * 2.4, t = (j + 0.5) / n, rr = Math.sqrt(1 - (t * 2 - 1) ** 2) * 0.055;
        const tip = [x + Math.cos(a) * rr, y + (t - 0.5) * 0.095, z + Math.sin(a) * rr];
        parts.push(stem([x, y - 0.02, z], tip, form === 'crown' ? 0.004 : 0.0018, color, true));
        if (!lo) parts.push(centre(...tip, 0.004, 0.003, '#f7d3a4', true));
      }
    } else if (form === 'racemes') {
      // Oregon grape: a tight bunch of upright spires, each of round florets getting smaller to its tip
      const n = lo ? 3 : 5;
      for (let j = 0; j < 4; j++) {
        const a = j * 2.0944, lean = j < 3 ? 0.034 : 0, high = j < 3 ? 0.075 : 0.112;
        for (let k = 0; k < n; k++) {
          const t = (k + 0.4) / n, r = 0.0165 * (1 - t * 0.55), b = k * 2.4 + j;
          parts.push(centre(x + Math.cos(a) * lean * (0.35 + t * 0.65) + Math.cos(b) * 0.005, y - 0.04 + high * t, z + Math.sin(a) * lean * (0.35 + t * 0.65) + Math.sin(b) * 0.005, r, r * 1.1, color, true));
        }
      }
    } else if (form === 'cyme') {
      // red-osier dogwood: a flat, close cluster of tiny flowers on short stalks from one point
      const n = lo ? 7 : 12;
      for (let j = 0; j < 3; j++) { const a = j * 2.0944; parts.push(stem([x, y - 0.03, z], [x + Math.cos(a) * 0.026, y - 0.002, z + Math.sin(a) * 0.026], 0.002, '#a8b070', true)); }
      for (let j = 0; j < n; j++) {
        const a = j * 2.39996, rr = 0.046 * Math.sqrt((j + 0.3) / n);
        parts.push(prep(new THREE.ConeGeometry(0.0155, 0.012, 5, 1, true), color).rotateY(a).translate(x + Math.cos(a) * rr, y + 0.008 * (1 - j / n), z + Math.sin(a) * rr));
      }
    } else if (form === 'cone') {
      // red elderberry: an upright, lumpy cone of tiny creamy flowers on a branch tip (its foot is the point)
      parts.push(stem([x, y - 0.012, z], [x, y + 0.05, z], 0.004, '#9aa864', true), coneHeart(x, y, z, '#cfc79a'));
      for (const [a, rr, yy, r] of coneSpots(lo ? 14 : 44)) parts.push(prep(new THREE.ConeGeometry(r * 1.15, r * 0.9, 5, 1, true), color).rotateX(Math.PI * 0.32 * (1 - yy / 0.15)).rotateY(Math.PI / 2 - a).translate(x + Math.cos(a) * rr, y + yy, z + Math.sin(a) * rr));
    } else if (form === 'wildrose') {
      parts.push(wildRose(x, y, z, color, lo ? 1 : 0));
    } else if (form === 'broom') {
      parts.push(broomFlowers(color).translate(x, y, z));
    } else if (form === 'foam') {
      // oceanspray: a big, loose, hanging plume of tiny cream flowers on side sprigs that droop from a bending stalk
      parts.push(stem([0, 0.004, 0], foamRachis(0.4), 0.003, '#a8a070', true), stem(foamRachis(0.4), foamRachis(0.8), 0.002, '#a8a070', true));
      for (let j = 0; j < 13; j++) {
        const t = (j + 0.4) / 13, a = j * 2.39996, [cx, cy] = foamRachis(t), reach = 0.078 * Math.pow(1 - t, 0.6) * Math.min(1, 0.55 + t * 2.2) * (0.85 + 0.3 * ((j * 7) % 5) / 4), n = t < 0.35 ? 7 : t < 0.7 ? 6 : 4;
        for (let k = 0; k < n; k++) {
          const u = (k + 0.6) / n, b = a + (k % 2 ? 0.22 : -0.22) * u, r = 0.019 * (1 - 0.4 * u) * (1 - 0.25 * t);
          parts.push(prep(new THREE.ConeGeometry(r, r * 1.1, 4, 1, true), color).rotateX(0.7 * u).rotateY(Math.PI / 2 - b).translate(cx + Math.cos(b) * reach * u, cy - 0.045 * u * u, Math.sin(b) * reach * u));
        }
      }
      foamLit(parts[parts.push(merge(parts.splice(2))) - 1]);
    } else if (form === 'bells') {
      // an arching spray of small urn-shaped flowers hanging on short stalks (salal, heaths)
      const n = lo ? 3 : 4, a = 0.6, L = 0.09, fx = Math.cos(a), fz = Math.sin(a);
      const along = t => [x + fx * L * t, y + 0.02 * Math.sin(t * 2.4) - 0.03 * t * t, z + fz * L * t];
      parts.push(stem([x, y, z], along(0.5), 0.0028, '#b2525a', lo), stem(along(0.5), along(1), 0.0022, '#b2525a', lo));
      for (let j = 0; j < n; j++) {
        const p = along((j + 0.7) / (n + 0.4)), b = [p[0], p[1] - 0.016, p[2]];
        parts.push(stem(p, b, 0.0014, '#b2525a', true), centre(b[0], b[1] - 0.008, b[2], 0.0085, 0.012, color, lo));
      }
    } else if (form === 'pinkbells') {
      // snowberry: a few tiny open pink bells nodding in a knot at a twig's end
      for (let j = 0; j < (lo ? 3 : 5); j++) {
        const a = j * 2.39996, rr = j ? 0.017 : 0;
        parts.push(prep(new THREE.CylinderGeometry(0.004, 0.0105, 0.018, 5, 1, false), color).rotateX(0.35).rotateY(a).translate(x + Math.cos(a) * rr, y + 0.004 - 0.005 * (j % 2), z + Math.sin(a) * rr));
      }
    } else if (form === 'catkin') {
      // spiked pepper's fruit: a slim, pale spike that rises from the leaves, then curves over
      const pts = [];
      for (let j = 0; j <= 6; j++) { const t = j / 6, b = t * 1.9; pts.push(new THREE.Vector3(x + Math.sin(b) * 0.075, y + Math.sin(b) * 0.06 + t * 0.015 - t * t * 0.05, z)); }
      const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), lo ? 4 : 10, 0.009, lo ? 4 : 6, false);
      tube.deleteAttribute('uv'); parts.push(prep(tube, color), centre(pts[6].x, pts[6].y, pts[6].z, 0.009, 0.009, color, lo));
    } else if (form === 'claw') {
      // heliconia: boat-shaped bracts alternating up a zigzag stalk, like a lobster's claws
      const n = lo ? 4 : 6;
      parts.push(stem([x, y - 0.04, z], [x, y + 0.02 + n * 0.017, z], 0.0035, color, lo));
      for (let j = 0; j < n; j++) {
        const side = j % 2 ? 1 : -1, yy = y - 0.02 + j * 0.017, len = 0.042 * (1 - j / n * 0.5);
        parts.push(petal(x, yy, z, side > 0 ? 0 : Math.PI, len, 0.019, len * 1.1, color, lo));
      }
    } else if (form === 'pendant') {
      // sausage tree: a long cord hanging from the branch, wine-red cup-shaped flowers open along its end
      const n = lo ? 2 : 4, L = 0.16;
      parts.push(stem([x, y + 0.02, z], [x + 0.008, y - L, z], 0.0016, '#5a4a30', true));
      for (let j = 0; j < n; j++) {
        const t = 1 - j * 0.09, a = j * 2.4, bx = x + 0.008 * t + Math.cos(a) * 0.012, bz = z + Math.sin(a) * 0.012, by = y - L * t;
        parts.push(lo ? centre(bx, by - 0.012, bz, 0.016, 0.018, color, true)
          : turned([[0.004, 0], [0.008, -0.01], [0.016, -0.024], [0.021, -0.034]], color, 7).translate(bx, by, bz));
      }
    } else if (form === 'spathe' || form === 'trumpet') {
      const n = form === 'spathe' ? 7 : 5;
      for (let j = 0; j < n; j++) parts.push(petal(x, y - 0.035, z, j / n * Math.PI * 2, 0.052, 0.024, 0.075, color, lo));
      parts.push(centre(x, y + 0.025, z, 0.009, 0.045, '#e5c252', lo));
    } else {
      const cone = form === 'cone' || form === 'darkdaisy';
      const radius = form === 'waterlily' ? 0.085 : form === 'cone' ? 0.08 : form === 'aster' ? 0.06 : 0.065;
      radial(parts, x, y, z, radius, form === 'aster' ? 16 : form === 'star' ? 5 : 11, color, lo,
        cone ? -0.025 : form === 'waterlily' ? 0.025 : 0.005, cone ? '#70421f' : '#deb64c', cone);
      if (form === 'waterlily' && !lo) radial(parts, x, y + 0.012, z, radius * 0.65, 9, color, true, 0.035);
    }
  }
  return merge(parts);
}

export function wildflowerParts(form, seed, color, lo = false) {
  const rng = mulberry32(seed), foliage = [], points = [];
  const low = form === 'waterlily', spike = ['spike', 'spire', 'camas', 'plume'].includes(form);
  const n = low || form === 'globe' || form === 'spathe' ? 1 : 2;
  for (let k = 0; k < n; k++) {
    const a = k * 2.4 + rng(), x = Math.cos(a) * 0.035, z = Math.sin(a) * 0.035;
    const h = low ? 0.065 : (spike ? 0.37 : form === 'umbel' ? 0.31 : 0.27) * (0.85 + rng() * 0.25);
    const tip = [x + 0.018, h, z + 0.009]; points.push(tip);
    if (low) foliage.push(stem([tip[0],0.006,tip[2]],tip,0.0025,0xffffff,lo));
    else {
      foliage.push(stem([x, 0, z], tip, 0.004, 0xffffff, lo));
      for (let j = 0; j < (lo ? 3 : 5); j++) foliage.push(petal(x, 0.025, z, a + j * 2.4, 0.13, 0.045, 0.055, 0xffffff, lo));
      for (let j = 0; j < (lo ? 2 : 4); j++) {
        const angle = a + j * 2.4, yy = h * (0.17 + j * 0.13);
        foliage.push(petal(x, yy, z, angle, form === 'camas' ? 0.15 : 0.11, form === 'camas' ? 0.012 : 0.035, 0.035, 0xffffff, lo));
      }
      if (form === 'spike') for (let j = 0; j < (lo ? 5 : 7); j++) foliage.push(petal(x, 0.08, z, j / 7 * 6.28, 0.095, 0.015, 0.012, 0xffffff, lo));
    }
  }
  if (low) foliage.push(prep(new THREE.CylinderGeometry(0.075, 0.075, 0.003, lo ? 8 : 14)).translate(0, 0.005, 0));
  const seedHeads = points.map(([x, y, z]) => centre(x, y, z, 0.02, spike ? 0.045 : 0.022, '#73604a', lo));
  return { foliage: merge(foliage), blossom: heads(form, points, color, lo), seed: merge(seedHeads) };
}

export function blossomHead(form, color, lo = false) { return heads(form, [[0, 0, 0]], color, lo); }
// A tree's blossom head zoomed right out: under a pixel, so the fewest triangles that still carry its colour.
export function blossomDot(color) { return prep(new THREE.TetrahedronGeometry(0.03), color); }

export function grassHeads(form, seed, lo = false) {
  const rng = mulberry32(seed), parts = [], n = lo ? 2 : 3;
  for (let k = 0; k < n; k++) {
    const x = (rng() - 0.5) * 0.06, z = (rng() - 0.5) * 0.06, h = (form === 'savannagrass' ? 0.9 : form === 'papyrus' ? 0.62 : 0.35) * (0.85 + rng() * 0.2);
    parts.push(stem([x, 0.03, z], [x + 0.025, h, z], 0.002, '#c5b780', lo));
    for (let j = 0; j < (lo ? 3 : 6); j++) {
      const a = j * 2.4, reach = form === 'papyrus' ? 0.12 : 0.048, yy = h - (form === 'papyrus' ? 0 : j * 0.012);
      parts.push(petal(x + 0.025, yy, z, a, reach, form === 'papyrus' ? 0.003 : 0.009, -reach * 0.55,
        form === 'savannagrass' ? '#b68b57' : form === 'papyrus' ? '#7b9851' : '#c5b780', lo));
    }
  }
  return merge(parts);
}

// ---- Fruit, close up: berry clusters, hips, pods and the big tree fruits, in place of a single
// coloured lump. One geometry per form and colour, instanced over every plant bearing it; from
// afar and at play zoom the pools draw a plain dot instead (flora.js).
function ball(x, y, z, r, color, facets = false, sy = 1) {
  const g = prep(facets ? new THREE.IcosahedronGeometry(1, 0) : new THREE.SphereGeometry(1, 6, 4), color);
  return g.scale(r, r * sy, r).translate(x, y, z);
}
// A round fruit drawn on a turned profile ([radius, y] pairs, top to bottom), optionally ribbed.
function turned(profile, color, segs, ribs = 0, rib = 0) {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segs);
  if (ribs) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 1 + rib * Math.cos(ribs * Math.atan2(p.getZ(i), p.getX(i))); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  }
  g.computeVertexNormals();
  return prep(g, color);
}
// Spikes or hairs standing out of a ball, spread evenly over it.
function spikes(parts, x, y, z, r, n, len, width, color) {
  for (let j = 0; j < n; j++) {
    const v = 1 - 2 * (j + 0.5) / n, s = Math.sqrt(1 - v * v), a = j * 2.39996;
    const d = [Math.cos(a) * s, v, Math.sin(a) * s];
    const at = t => [x + d[0] * (r + t), y + d[1] * (r + t), z + d[2] * (r + t)];
    const g = prep(new THREE.CylinderGeometry(0, width, len, 3, 1, true), color);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...d)));
    const m = at(len * 0.5 - 0.002); parts.push(g.translate(...m));
  }
}

export function fruitHead(form, color) {
  const parts = [], twig = '#6b6a3a', calyx = '#5b6a34';
  if (form === 'drupelets') {
    // a blackberry or salmonberry: one berry of packed drupelets under a green calyx
    for (let j = 0; j < 13; j++) {
      const v = 1 - 2 * (j + 0.5) / 13, s = Math.sqrt(1 - v * v), a = j * 2.39996;
      parts.push(ball(Math.cos(a) * s * 0.012, -0.016 + v * 0.015, Math.sin(a) * s * 0.012, 0.0068, color, true));
    }
    parts.push(stem([0, 0.012, 0], [0, -0.002, 0], 0.0018, twig, true));
    for (let j = 0; j < 5; j++) parts.push(petal(0, -0.001, 0, j * 1.2566, 0.014, 0.005, -0.004, calyx, true));
  } else if (form === 'umbel') {
    // elderberry: a broad flat-topped spray of tiny berries on fine stalks
    for (let j = 0; j < 5; j++) {
      const a = j * 1.2566, hub = [Math.cos(a) * 0.026, -0.004, Math.sin(a) * 0.026];
      parts.push(stem([0, -0.02, 0], hub, 0.0013, '#7a3a3a', true));
      for (let b = 0; b < 3; b++) { const c = a + (b - 1) * 0.55, rr = 0.026 + (b === 1 ? 0.012 : 0.006); parts.push(ball(Math.cos(c) * rr, -0.004 - 0.003 * (b % 2), Math.sin(c) * rr, 0.0062, color, true)); }
    }
  } else if (form === 'cyme') {
    // red-osier dogwood: a flat, close cluster of round white berries on red stalks
    for (let j = 0; j < 3; j++) { const a = j * 2.0944; parts.push(stem([0, -0.03, 0], [Math.cos(a) * 0.026, -0.002, Math.sin(a) * 0.026], 0.002, '#8a2f2a', true)); }
    for (let j = 0; j < 13; j++) {
      const a = j * 2.39996, rr = 0.044 * Math.sqrt((j + 0.3) / 13);
      parts.push(prep(new THREE.OctahedronGeometry(0.0115), color).rotateY(a).translate(Math.cos(a) * rr, 0.008 * (1 - j / 13), Math.sin(a) * rr));
    }
  } else if (form === 'cone') {
    // red elderberry: a heavy, lumpy cone of small round berries standing on a branch tip
    parts.push(stem([0, -0.012, 0], [0, 0.05, 0], 0.004, '#8a5a3a', true), coneHeart(0, 0, 0, '#8a1a1c'));
    for (const [a, rr, yy, r] of coneSpots(36)) parts.push(prep(new THREE.OctahedronGeometry(r), color).rotateX(0.7).rotateY(a * 1.7).rotateZ(0.5).translate(Math.cos(a) * rr, yy, Math.sin(a) * rr));
  } else if (form === 'whorl') {
    // beautyberry: dense rings of small berries clasping the stem at each leaf node
    parts.push(stem([-0.04, -0.012, 0], [0.04, 0.012, 0], 0.0022, twig, true));
    for (const nx of [-0.018, 0.022]) for (let j = 0; j < 8; j++) {
      const a = j * 0.785, ny = nx * 0.3;
      parts.push(ball(nx + (j % 2 - 0.5) * 0.006, ny + Math.cos(a) * 0.011, Math.sin(a) * 0.011, 0.0068, color, true));
    }
  } else if (form === 'hips') {
    // rose hips: oval, glossy, with the dried sepals at the tip
    for (const [x, z] of [[0, 0], [0.024, 0.012]]) {
      parts.push(stem([x * 0.3, 0.012, z * 0.3], [x, -0.004, z], 0.0016, twig, true), ball(x, -0.017, z, 0.011, color, false, 1.35));
      for (let j = 0; j < 4; j++) parts.push(petal(x, -0.033, z, j * 1.571, 0.009, 0.0025, -0.003, '#4a3a24', true));
    }
  } else if (form === 'rosehips') {
    // Nootka rose: two or three big, round, smooth hips hanging on short red stalks, each with a dry crown at its foot
    for (const [x, y, z, r] of [[0.004, -0.044, -0.004, 0.0185], [0.034, -0.034, 0.018, 0.016], [-0.02, -0.03, 0.026, 0.0145]]) {
      const hip = prep(new THREE.SphereGeometry(1, 6, 3), color).scale(r, r * 1.08, r).translate(x, y, z), n = hip.attributes.normal, p = hip.attributes.position;
      for (let i = 0; i < n.count; i++) n.setXYZ(i, (p.getX(i) - x) / r, (p.getY(i) - y) / r + 0.15, (p.getZ(i) - z) / r); // (round, not faceted)
      hip.normalizeNormals();
      parts.push(hip, stem([x, y + r, z], [0, 0.002, 0], 0.0018, '#8a4a34', true), prep(new THREE.ConeGeometry(0.0075, 0.012, 4, 1, true), '#4a3a24').translate(x, y - r * 1.08 - 0.004, z));
    }
  } else if (form === 'pod') {
    // cacao: a long ridged pod hanging on a short stalk
    parts.push(stem([0, 0.01, 0], [0, -0.012, 0], 0.003, twig, true));
    parts.push(turned([[0.001, -0.01], [0.016, -0.022], [0.024, -0.045], [0.022, -0.075], [0.012, -0.098], [0.001, -0.108]], color, 10, 5, 0.12));
  } else if (form === 'tuna') {
    // prickly pear fruit: barrel-shaped, standing on the pad's rim, the top flat and dimpled
    for (const [x, z, s] of [[0, 0, 1], [0.026, 0.006, 0.85]]) {
      const g = turned([[0.004, 0.034], [0.012, 0.036], [0.016, 0.03], [0.017, 0.016], [0.012, 0.004], [0.004, 0]], color, 8);
      parts.push(g.scale(s, s, s).translate(x, 0, z));
    }
  } else if (form === 'grape') {
    // a hanging bunch, broad at the top and narrowing down a drooping stalk (sea grape, rattan, Oregon grape)
    parts.push(stem([0, 0.006, 0], [0.006, -0.058, 0], 0.0016, twig, true));
    for (let j = 0; j < 10; j++) {
      const t = (j + 0.5) / 10, a = j * 2.39996, rr = 0.011 * (1.2 - t * 0.7);
      parts.push(ball(0.006 * t + Math.cos(a) * rr, -0.006 - t * 0.05, Math.sin(a) * rr, 0.0075, color, true));
    }
  } else if (form === 'spiky') {
    // durian and terap: a big fruit covered in stout spines, hanging from its stalk
    parts.push(stem([0, 0.02, 0], [0, -0.006, 0], 0.003, twig, true), ball(0, -0.036, 0, 0.032, color, false, 1.12));
    spikes(parts, 0, -0.036, 0, 0.031, 26, 0.012, 0.0055, color);
  } else if (form === 'hairy') {
    // rambutan: a bunch of red fruit, each covered in soft hairs
    parts.push(stem([0, 0.02, 0], [0, -0.004, 0], 0.002, twig, true));
    for (const [x, y, z] of [[-0.016, -0.02, 0], [0.016, -0.022, 0.006], [0, -0.04, -0.012]]) {
      parts.push(stem([0, -0.004, 0], [x, y + 0.016, z], 0.0013, twig, true), ball(x, y, z, 0.016, color, false, 1.1));
      spikes(parts, x, y, z, 0.015, 14, 0.009, 0.0022, color);
    }
  } else if (form === 'capped') {
    // mangosteen: round, deep purple, under a thick green calyx
    parts.push(stem([0, 0.016, 0], [0, -0.004, 0], 0.0025, twig, true), ball(0, -0.032, 0, 0.03, color, false, 0.92));
    for (let j = 0; j < 4; j++) parts.push(petal(0, -0.006, 0, j * 1.571 + 0.4, 0.02, 0.011, -0.006, calyx));
  } else if (form === 'gourd') {
    // jícaro (calabash): a big, hard, round green gourd on a stout stalk straight out of the wood
    parts.push(stem([0, 0.012, 0], [0, -0.004, 0], 0.004, twig, true), ball(0, -0.034, 0, 0.032, color, false, 0.94));
  } else if (form === 'oblong') {
    // cempedak: a long, warty cylinder of a fruit hanging straight down
    parts.push(stem([0, 0.02, 0], [0, -0.004, 0], 0.0035, twig, true));
    parts.push(turned([[0.002, -0.002], [0.018, -0.008], [0.025, -0.03], [0.026, -0.07], [0.02, -0.1], [0.002, -0.11]], color, 9, 9, 0.05));
  } else if (form === 'pods') {
    // petai and jengkol: a bunch of long flat pods, twisting as they hang
    parts.push(stem([0, 0.02, 0], [0, -0.008, 0], 0.0025, twig, true));
    for (let j = 0; j < 5; j++) {
      const pts = [];
      for (let k = 0; k <= 6; k++) { const t = k / 6; pts.push(new THREE.Vector3(0.012 + t * 0.03 + Math.sin(t * 2.4) * 0.012, -0.008 - t * 0.12 + t * t * 0.02, Math.sin(t * 3.2 + j) * 0.008)); }
      const g = prep(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.0075, 5, false), color);
      g.scale(1, 1, 0.38).rotateY(j * 1.2566 + 0.3); parts.push(g);
    }
  } else if (form === 'beads') {
    // red huckleberry: three single round berries, each on its own fine stalk, held apart under a spray of leaves
    for (let j = 0; j < 3; j++) {
      const a = j * 2.0944, x = Math.cos(a) * 0.028, z = Math.sin(a) * 0.028, y = -0.012 - 0.009 * j;
      parts.push(stem([x * 0.9, 0.012, z * 0.9], [x, y + 0.012, z], 0.0013, '#6f9440', true), ball(x, y, z, 0.0135, color));
    }
  } else if (form === 'marbles') {
    // snowberry: a tight cluster of plump round berries on one short stalk, a big one in front and the rest packed behind it
    parts.push(stem([0, 0.008, 0], [0, -0.012, 0], 0.002, twig, true));
    for (const [x, y, z, r] of [[0.014, -0.004, 0.003, 0.019], [-0.010, 0, 0.014, 0.018], [-0.008, 0.003, -0.014, 0.0175], [0.007, -0.026, 0.011, 0.017], [0.005, -0.025, -0.012, 0.0165], [-0.015, -0.021, 0, 0.017]]) {
      const g = ball(x, y, z, r, color), c = g.attributes.color, p = g.attributes.position; // (waxy: grey-green where each berry tucks under, or the cluster is a flat white flower)
      for (let k = 0; k < c.count; k++) { const t = Math.min(1, Math.max(0, ((p.getY(k) - y) / r + 1) * 0.62 + (y + 0.026) * 6)); c.setXYZ(k, c.getX(k) * (0.62 + 0.38 * t), c.getY(k) * (0.68 + 0.32 * t), c.getZ(k) * (0.62 + 0.38 * t)); }
      parts.push(g);
    }
  } else if (form === 'figs') {
    // figs: round, in twos and threes along a twig
    parts.push(stem([-0.03, 0.004, 0], [0.03, -0.004, 0], 0.0026, twig, true));
    for (const [x, z] of [[-0.02, 0.012], [0, -0.012], [0.02, 0.012]]) parts.push(ball(x, -0.012, z, 0.014, color, false, 1.05));
  } else {
    // a small cluster of berries on short stalks (huckleberry, snowberry, spicebush and most bushes)
    for (let j = 0; j < 5; j++) {
      const a = j * 2.39996, rr = 0.014 + 0.006 * (j % 2), b = [Math.cos(a) * rr, -0.01 - 0.007 * (j % 3), Math.sin(a) * rr];
      parts.push(stem([0, 0.008, 0], b, 0.0012, twig, true), ball(...b, 0.0105, color));
    }
  }
  return merge(parts);
}
