// Waterfalls as drawn (decision 0050): where a creek drops over a ledge (landform.js creekFalls), smooth stones piled
// up both banks and one curtain of water between them, after Cole's chosen picture (tools/waterfall-studio). The same
// falling water, thinner and without stones, spills over a full beaver dam. Drawing only, rebuilt with the water.
//   fallRocks: one opaque mesh. A dark wet face behind the curtain, and STONES round it, each modelled in Blender and
//     seated on the ground it stands on, so raising or lowering a bank never leaves one in the air.
//   fallingWater: one mesh in the creek's own colour and silt (living-water.js), its parts told apart by aFall.w:
//     0 the curtain, 1 foam spreading on the pool, 2 and up mist, -1 the round heaps of foam where it lands.
// A strip is one fall: its lip's two ends [x, z, level] (a), the points under them at its foot (b), and how it falls.
import * as THREE from 'three';
import { LEVEL } from '../config.js';
import { snow } from './snow.js';
import { tuft } from './geometry/groundcover.js';
import shapes from './geometry/fallstone-data.js';

const lin = v => v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
// a small seeded random stream (the same stones and foam for a fall every time it's drawn)
const hashRand = seed => { let h = (seed * 2654435761) >>> 0 || 1; return () => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return h / 4294967296; }; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// A point of a strip's falling water: u across the lip (0-1), t down the tile (0 the lip, 1 the foot). Level over the
// ledge's top, then a t^2 arc: past the brow, even steps of t are even steps of time.
export function fallPoint(s, u, t) {
  const at = (p, k) => p[0][k] + (p[1][k] - p[0][k]) * u;
  const tau = clamp((t - s.run) / (s.travel || 1), 0, 1), lip = at(s.a, 2);
  return [at(s.a, 0) + (at(s.b, 0) - at(s.a, 0)) * t, (lip - (lip - at(s.b, 2)) * tau * tau) * LEVEL + 0.02, at(s.a, 1) + (at(s.b, 1) - at(s.a, 1)) * t];
}

// ------------------------------------------------------------------ the stones
const WARM = [0.55, 0.51, 0.46], BLUE = [0.45, 0.48, 0.5], PALE = [0.62, 0.6, 0.56], DARK = [0.42, 0.4, 0.37], WET = [0.2, 0.2, 0.19], BED = [0.44, 0.4, 0.32];
// Each stone: x across from the middle of the stream, t down the tile, h its middle (0 the pool, 1 the lip), half sizes
// (across, up, along), turn, shape, colour, moss (0-1) and how wet the spray keeps it (0-1).
const STONES = [
  // behind the curtain, seen faintly through it and past its edges
  { x: -0.22, t: 0.5, h: 0.62, s: [0.16, 0.13, 0.13], turn: 0.3, k: 1, c: DARK, wet: 1 },
  { x: 0.06, t: 0.52, h: 0.58, s: [0.17, 0.13, 0.13], turn: -0.4, k: 2, c: BLUE, wet: 1 },
  { x: 0.27, t: 0.55, h: 0.46, s: [0.14, 0.14, 0.13], turn: 0.9, k: 0, c: DARK, wet: 1 },
  { x: -0.1, t: 0.63, h: 0.28, s: [0.19, 0.11, 0.12], turn: 0.1, k: 3, c: WARM, wet: 1 },
  // the two great stones the lip runs between
  { x: -0.58, t: 0.36, h: 0.88, s: [0.3, 0.17, 0.22], turn: 0.25, k: 0, c: WARM, moss: 0.6, wet: 0.2 },
  { x: 0.57, t: 0.3, h: 0.9, s: [0.28, 0.17, 0.23], turn: -0.35, k: 1, c: WARM, moss: 0.4, wet: 0.2 },
  // stacked under them, down to the pool
  { x: -0.5, t: 0.66, h: 0.44, s: [0.23, 0.15, 0.17], turn: 0.5, k: 2, c: BLUE, moss: 0.45, wet: 0.4 },
  { x: 0.51, t: 0.62, h: 0.48, s: [0.21, 0.15, 0.17], turn: 0.2, k: 3, c: BLUE, moss: 0.15, wet: 0.4 },
  { x: -0.46, t: 0.93, h: 0.1, s: [0.17, 0.11, 0.14], turn: -0.3, k: 1, c: DARK, moss: 0.4, wet: 0.5 },
  { x: 0.5, t: 0.92, h: 0.12, s: [0.21, 0.12, 0.15], turn: 0.4, k: 0, c: WARM, moss: 0.35, wet: 0.5 },
  // out on the banks
  { x: -0.93, t: 0.52, h: 1, s: [0.16, 0.12, 0.13], turn: 0.5, k: 3, c: PALE, moss: 0.1, bank: 1 },
  { x: -0.8, t: 0.86, h: 0.7, s: [0.2, 0.13, 0.15], turn: -0.6, k: 0, c: WARM, moss: 0.45, bank: 1 },
  { x: -0.66, t: 1.18, h: 0.4, s: [0.17, 0.09, 0.12], turn: 0.4, k: 4, c: PALE, bank: 1 },
  { x: 0.92, t: 0.4, h: 1, s: [0.14, 0.11, 0.12], turn: -0.2, k: 4, c: PALE, moss: 0.15, bank: 1 },
  { x: 0.8, t: 0.76, h: 0.7, s: [0.18, 0.13, 0.15], turn: 0.9, k: 2, c: DARK, moss: 0.5, bank: 1 },
  { x: 0.7, t: 1.16, h: 0.4, s: [0.15, 0.09, 0.12], turn: -0.8, k: 1, c: PALE, bank: 1 },
  { x: -0.6, t: 0.0, h: 1, s: [0.15, 0.1, 0.12], turn: 0.2, k: 4, c: BLUE, moss: 0.1, bank: 1 },
  { x: 0.62, t: -0.08, h: 1, s: [0.13, 0.08, 0.11], turn: 1.4, k: 3, c: PALE, bank: 1 },
  // round the pool's edge
  { x: -0.47, t: 1.42, h: 0.05, s: [0.12, 0.08, 0.1], turn: 0.9, k: 2, c: WARM, wet: 0.3, bank: 1 },
  { x: 0.5, t: 1.44, h: 0.05, s: [0.09, 0.06, 0.08], turn: 0.1, k: 4, c: BLUE, wet: 0.3, bank: 1 },
];
const TUFTS = [[-1.06, 0.76, 1.3], [-0.9, 1.1, 1.1], [1.04, 0.6, 1.25], [0.93, 0.98, 1.3], [-0.84, 0.18, 1.1], [0.84, 0.12, 1]]; // x, t, size

export function fallRocks(strips, world, mat) {
  const falls = strips.filter(s => s.rocks);
  if (!falls.length) return null;
  const pos = [], nor = [], col = [], rock = [], idx = [];
  const put = (p, n, c, r) => { pos.push(...p); nor.push(...n); col.push(...c); rock.push(...r); return pos.length / 3 - 1; };
  const groundY = (x, z) => { // (the ground's height at a point, between its tile's corners)
    const x0 = Math.floor(x), z0 = Math.floor(z), fx = x - x0, fz = z - z0, v = (a, b) => world.vert(clamp(a, 0, world.w), clamp(b, 0, world.h));
    return ((v(x0, z0) * (1 - fx) + v(x0 + 1, z0) * fx) * (1 - fz) + (v(x0, z0 + 1) * (1 - fx) + v(x0 + 1, z0 + 1) * fx) * fz) * LEVEL;
  };
  const stones = [];
  for (const s of falls) {
    const X = [s.a[1][0] - s.a[0][0], s.a[1][1] - s.a[0][1]], Z = [s.b[0][0] - s.a[0][0], s.b[0][1] - s.a[0][1]]; // (across and downstream, each a tile long)
    const mid = [(s.a[0][0] + s.a[1][0]) / 2, (s.a[0][1] + s.a[1][1]) / 2], lip = (s.a[0][2] + s.a[1][2]) / 2 * LEVEL, foot = (s.b[0][2] + s.b[1][2]) / 2 * LEVEL;
    const spot = (x, t) => [mid[0] + X[0] * x + Z[0] * t, mid[1] + X[1] * x + Z[1] * t], turned = (x, y, z) => [X[0] * x + Z[0] * z, y, X[1] * x + Z[1] * z];
    // the face behind the curtain: from under the bed upstream, over the ledge just below the water, round its brow
    // and down into the ground
    const U = [-0.14, 0.02, 0.18, 0.34, 0.5, 0.66, 0.82, 0.98, 1.14], base = pos.length / 3, back = s.run;
    const prof = [[-0.3, null], [-0.02, 0.9], [back * 0.5, 0.965], [back - 0.04, 0.95], [back + 0.05, 0.86], [back + 0.13, 0.66], [back + 0.24, 0.46], [back + 0.35, 0.27], [back + 0.43, 0.12], [back + 0.5, -0.2]];
    for (const u of U) for (const [t, h] of prof) {
      const [x, z] = spot(u - 0.5, t);
      const y = h == null ? groundY(x, z) - 0.015 : foot + (lip - foot) * h - (u < 0 || u > 1 ? 0.05 : 0), top = t < back - 0.02;
      put([x, y, z], [0, 1, 0], (top ? BED : WET).map(lin), [top ? 0 : 1, 0, top ? 0.2 : 1]); // (its top is the creek's own bed, rising to the lip)
    }
    for (let c = 1; c < U.length; c++) for (let p = 0; p < prof.length - 1; p++) { const a = base + (c - 1) * prof.length + p, b = a + prof.length; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    s.face = [base, pos.length / 3];
    // where each stone sits: near its place in the pile, never clear of the ground under it nor lost beneath it
    const seated = STONES.map(q => {
      const [x, z] = spot(q.x, q.t), g = groundY(x, z);
      let y = foot + (lip - foot) * q.h;
      if (q.bank) y = clamp(y, g + q.s[1] * 0.1, g + q.s[1] * 0.45);
      return { q, c: [x, y, z], r: Math.cbrt(q.s[0] * q.s[1] * q.s[2]) };
    });
    for (const me of seated) {
      const { q, c } = me, [P, N, T] = shapes[q.k], b0 = pos.length / 3, cos = Math.cos(q.turn), sin = Math.sin(q.turn), wet = q.wet || 0;
      const tone = q.c.map(lin);
      for (let i = 0; i < P.length; i += 3) {
        const spin = (x, y, z) => turned(x * cos + z * sin, y, z * cos - x * sin);
        const d = spin(P[i] / 1000 * q.s[0], P[i + 1] / 1000 * q.s[1], P[i + 2] / 1000 * q.s[2]);
        const n = spin(N[i] / q.s[0], N[i + 1] / q.s[1], N[i + 2] / q.s[2]), l = Math.hypot(...n) || 1;
        for (let k = 0; k < 3; k++) n[k] /= l;
        const p = [c[0] + d[0], c[1] + d[1], c[2] + d[2]];
        // (shade where it meets its neighbours and the ground)
        let dim = clamp(0.5 - (p[1] - groundY(p[0], p[2])) / 0.16, 0, 0.45) * (q.bank ? 1 : 0.4);
        for (const o of seated) if (o !== me) {
          const e = [o.c[0] - p[0], o.c[1] - p[1], o.c[2] - p[2]], dd = Math.hypot(...e);
          if (dd < o.r * 2.6) dim += 0.75 * clamp((o.r * 2.6 - dd) / (o.r * 1.8), 0, 1) * clamp(0.15 + (n[0] * e[0] + n[1] * e[1] + n[2] * e[2]) / dd, 0, 1);
        }
        const light = 1 - Math.min(0.68, dim);
        put(p, n, tone.map(v => v * light), [wet > 0.9 ? 1 : wet, q.moss || 0, wet]);
      }
      for (const i of T) idx.push(b0 + i);
      stones.push({ x: c[0], z: c[2], bottom: c[1] - q.s[1] * 0.8, top: c[1] + q.s[1], bank: !!q.bank });
    }
    TUFTS.forEach(([x, t, size], n) => {
      const g = tuft('sedge', 91 + n * 7, true), P = g.attributes.position, C = g.attributes.color, [gx, gz] = spot(x, t), y = groundY(gx, gz) - 0.01, b0 = pos.length / 3;
      for (let i = 0; i < P.count; i++) {
        const sh = C ? C.getX(i) : 1;
        put([gx + P.getX(i) * size, y + P.getY(i) * size, gz + P.getZ(i) * size], [0, 1, 0], [lin(0.5) * sh, lin(0.63) * sh, lin(0.28) * sh], [0, -1, 0]);
      }
      if (g.index) for (const i of g.index.array) idx.push(b0 + i); else for (let i = 0; i < P.count; i++) idx.push(b0 + i);
      g.dispose();
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aRock', new THREE.Float32BufferAttribute(rock, 3)); // ice, moss (-1 grass), wet
  g.setIndex(idx);
  g.computeVertexNormals(); // (for the faces behind the water; the stones bring their dense masters' own)
  for (const s of falls) nor.splice(s.face[0] * 3, (s.face[1] - s.face[0]) * 3, ...g.attributes.normal.array.subarray(s.face[0] * 3, s.face[1] * 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const mesh = new THREE.Mesh(g, mat);
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.renderOrder = -1.5; // (after the ground, before the water's bed layer (-1): what stands under water is tinted as the bed is)
  mesh.userData.stones = stones;
  return mesh;
}

// How much a waterfall has frozen (0-1, GLSL, from the shared eased snowpack uSnow): none until a couple of snowy days
// have settled, full after four; it thaws as the snowpack melts (game.js).
export const FALL_ICE = 'smoothstep(0.3, 0.75, uSnow)';
// The stones' surface: moss on what faces the sky, dark where the spray keeps them wet, and in a cold snap a
// blue-white glaze in vertical runs over the wet of them (the dry tops take snow instead: withSnowTops).
export function rockLook(mat, noise) {
  mat.onBeforeCompile = shader => {
    // (its own name for the snowpack: withSnowTops on the same material declares uSnow)
    Object.assign(shader.uniforms, { uIceSnow: snow.uSnow, uNoiseR: { value: noise } });
    shader.vertexShader = 'attribute vec3 aRock;\nvarying vec3 vRock;\nvarying vec3 vRockPos;\nvarying float vRockUp;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vRock = aRock; vRockPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vRockUp = normal.y;`);
    shader.fragmentShader = 'uniform float uIceSnow;\nuniform sampler2D uNoiseR;\nvarying vec3 vRock;\nvarying vec3 vRockPos;\nvarying float vRockUp;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      if (vRock.y > -0.5) {
        float mottle = texture2D(uNoiseR, vRockPos.xz * 0.9 + vRockPos.y * 0.7).r;
        diffuseColor.rgb *= 0.86 + 0.28 * mottle;
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.5, 0.52, 0.54), vRock.z * (0.75 + 0.5 * mottle));
        float moss = step(0.01, vRock.y) * smoothstep(0.0, 0.2, vRockUp * 0.6 + (mottle - 0.5) * 0.8 + vRock.y * 0.5 - 0.64);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.165, 0.045) * (0.7 + 0.7 * texture2D(uNoiseR, vRockPos.xz * 3.1).r), moss * 0.92);
        float ice = ${FALL_ICE.replace('uSnow', 'uIceSnow')} * vRock.x;
        if (ice > 0.001) {
          float run = texture2D(uNoiseR, vec2((vRockPos.x + vRockPos.z) * 1.7, vRockPos.y * 0.35)).r;
          float glaze = ice * smoothstep(0.35 - ice * 0.25, 0.6 - ice * 0.25, run);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.88, 0.95), glaze * 0.9);
        }
      }`);
  };
  mat.customProgramCacheKey = () => 'fall-stones';
  return mat;
}

// ------------------------------------------------------------------ the water
const ROWS = 14, COLS = 10, UPSTREAM = 0.3; // (the curtain starts this far above the lip, unseen, so no line shows where creek becomes fall)
export function fallingWater(strips, waterAt, mat) {
  if (!strips.length) return null;
  const pos = [], col = [], nor = [], fall = [], idx = [], from = [];
  const drawn = (x, z, least) => { const y = waterAt?.(x, z); return Number.isFinite(y) ? Math.max(y, least) : least; };
  const curtains = [];
  for (const s of strips) {
    const rnd = hashRand(s.seed ?? 7), P = (u, t) => fallPoint(s, u, t);
    const put = (p, n, u, f) => { const c = s.colour[u < 0.5 ? 0 : 1]; pos.push(...p); nor.push(...n); col.push(lin(c[0]), lin(c[1]), lin(c[2])); fall.push(...f); from.push(s.tile ?? -1); return pos.length / 3 - 1; };
    const dx = s.b[0][0] - s.a[0][0], dz = s.b[0][1] - s.a[0][1], l = Math.hypot(dx, dz) || 1, wide = Math.hypot(s.a[1][0] - s.a[0][0], s.a[1][1] - s.a[0][1]);
    const ax = (s.a[1][0] - s.a[0][0]) / wide, az = (s.a[1][1] - s.a[0][1]) / wide; // (along the lip)
    // the curtain: over the ledge's top, then falling; it narrows a little at the brow and spreads at its foot
    const rows = [...(s.run ? [-UPSTREAM, -0.12, 0, s.run * 0.5] : []), ...Array.from({ length: ROWS + 1 }, (_, r) => s.run + s.travel * r / ROWS)], first = pos.length / 3;
    rows.forEach((t, r) => {
      const tau = (t - s.run) / (s.travel || 1), edge = s.edge - 0.035 * Math.max(0, tau) ** 2;
      for (let c = 0; c <= COLS; c++) {
        const v = c / COLS, u = edge + (1 - 2 * edge) * v, p = P(u, t);
        if (t < 0) p[1] = drawn(p[0], p[2], p[1] - 0.012) + 0.012;
        // (a slow swell across it, so it isn't a flat board)
        if (tau > 0) { const out = 0.03 * Math.min(1, tau * 2) * Math.sin(v * 17 + s.seed) * (s.rocks ? 1 : 0.4); p[0] += dx / l * out; p[2] += dz / l * out; }
        put(p, [0, 1, 0], v, [v, s.run ? tau : Math.max(0, tau), s.thick, 0]);
      }
      if (r) for (let c = 0; c < COLS; c++) { const b = first + (r - 1) * (COLS + 1) + c, n = b + COLS + 1; idx.push(b, n, b + 1, b + 1, n, n + 1); }
    });
    curtains.push([first, pos.length / 3]);
    const least = Math.max(s.b[0][2], s.b[1][2]) * LEVEL;
    // foam on the pool: a broad patch laid on the drawn water, longer downstream; rings of it spread and break up
    if (s.foam) {
      const land = P(0.5, s.run + s.travel), RINGS = [0, 0.22, 0.45, 0.72, 1], AROUND = 20, fb = pos.length / 3;
      RINGS.forEach((rr, ri) => {
        for (let q = 0; q <= AROUND; q++) {
          const ang = q / AROUND * Math.PI * 2, across = Math.cos(ang) * rr * s.foam, along = Math.sin(ang) * rr * s.foam * (Math.sin(ang) > 0 ? 1.45 : 0.4);
          const x = land[0] + ax * across + dx / l * along, z = land[2] + az * across + dz / l * along;
          put([x, drawn(x, z, least) + 0.012, z], [0, 1, 0], 0, [rr, q / AROUND, s.thick, 1]);
        }
        if (ri) for (let q = 0; q < AROUND; q++) { const b = fb + (ri - 1) * (AROUND + 1) + q, n = b + AROUND + 1; idx.push(b, b + 1, n, b + 1, n + 1, n); }
      });
    }
    // round heaps of foam where it lands, each jostling on its own clock
    for (let h = 0; h < (s.heaps || 0); h++) {
      const u = s.edge + (1 - 2 * s.edge) * (h % (s.heaps / 2) + 0.2 + rnd() * 0.6) / (s.heaps / 2), front = h >= s.heaps / 2, size = (front ? 0.028 : 0.04) + rnd() * rnd() * 0.06;
      const c = P(u, s.run + s.travel * (front ? 1.08 : 0.97) + rnd() * 0.05), y = drawn(c[0], c[2], least), ph = rnd(), hb = pos.length / 3, SIDES = 7, UP = [-0.2, 0.35, 0.95, Math.PI / 2];
      UP.forEach((e, ei) => { for (let q = 0; q <= SIDES; q++) {
        const a = q / SIDES * Math.PI * 2, n = [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)];
        put([c[0] + n[0] * size * 1.3, y + n[1] * size * 0.75, c[2] + n[2] * size * 1.3], [n[0] * 0.42, 0.58 + n[1] * 0.42, n[2] * 0.42], 0, [ph, Math.max(0, n[1]), s.thick, -1]);
        if (ei && q < SIDES) { const b = hb + (ei - 1) * (SIDES + 1) + q, t = b + SIDES + 1; idx.push(b, t, b + 1, b + 1, t, t + 1); }
      } });
    }
    // mist: one light, soft puff over the landing (a few patches of it), drawn after the water it hangs over
    for (let m = 0; m < (s.mist || 0); m++) {
      const at = P(0.2 + 0.6 * (m + 0.5) / s.mist, s.run + s.travel * (0.95 + 0.15 * rnd())), size = 0.24 + 0.12 * rnd(), ph = 2 + rnd() * 0.9, y = least + 0.08 + rnd() * 0.06, mb = pos.length / 3;
      for (const [cu, cv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) put([at[0], y, at[2]], [0, 1, 0], 0, [cu, cv, size, ph]);
      idx.push(mb, mb + 1, mb + 2, mb, mb + 2, mb + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aFall', new THREE.Float32BufferAttribute(fall, 4));
  g.setAttribute('aQual', new THREE.BufferAttribute(new Float32Array(from.length).fill(0.6), 1)); // (terrain.js refreshWaterQuality)
  g.setIndex(idx);
  g.computeVertexNormals(); // (the curtains' own, facing up and downstream; the other parts bring theirs)
  for (const [a, b] of curtains) nor.splice(a * 3, (b - a) * 3, ...g.attributes.normal.array.subarray(a * 3, b * 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const mesh = new THREE.Mesh(g, mat);
  mesh.renderOrder = 3; // (over the water it pours into)
  mesh.userData.from = from;
  return mesh;
}
// Each fall runs as clean or as silty as the tile it falls on.
export function fallQuality(mesh, world) {
  const a = mesh.geometry.attributes.aQual;
  mesh.userData.from.forEach((i, k) => { a.array[k] = i >= 0 ? world.waterQ[i] : 0.6; });
  a.needsUpdate = true;
}

export const FALL_SPEED = 1.1; // (how much of a fall's time passes in a second: 5 m takes about one)
// How falling water looks. The curtain: aFall.x across it (0-1), aFall.y time since the brow (0, to 1 at the pool), aFall.z
// how full it runs. Patterns ride that time, so they gather speed and draw out as they drop. Clear
// water stays one solid sheet, glassy at the brow and whiter as it falls; silty water parts into streams.
// Foam: aFall.x out from the landing (0-1), aFall.y round it (0-1). Mist: aFall.xy the corner (-1..1), aFall.z its size;
// it fades out as a tile gets small on screen (viewH: the view's height in CSS pixels), so a wide view draws none.
export function fallLook(mat, time, noise, viewH) {
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uTime: time, uNoiseW: { value: noise }, uViewH: viewH, uSnow: snow.uSnow });
    shader.vertexShader = 'uniform float uTime;\nuniform float uViewH;\nattribute vec4 aFall;\nattribute float aQual;\nvarying vec4 vFall;\nvarying float vFade;\nvarying float vClean;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vFall = aFall; vFade = 1.0; vClean = smoothstep(0.2, 0.56, aQual);
      if (aFall.w > 1.5) transformed.y += sin(uTime * 0.6 + aFall.w * 9.0) * 0.03;
      if (aFall.w < -0.5) transformed += (normal * 0.012 + vec3(0.0, 0.01, 0.0)) * sin(uTime * (3.0 + aFall.x * 2.5) + aFall.x * 40.0);`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      if (aFall.w > 1.5) {
        // how many pixels a tile spans on screen here: puffs fade out as it gets small (a wide view, or far off)
        float ppu = (isPerspectiveMatrix(projectionMatrix) ? projectionMatrix[1][1] / max(-mvPosition.z, 0.01) : projectionMatrix[1][1]) * uViewH * 0.5;
        vFade = smoothstep(28.0, 55.0, ppu);
        float breathe = 1.0 + 0.12 * sin(uTime * 0.45 + aFall.w * 5.0);
        mvPosition.xy += aFall.xy * aFall.z * breathe * step(0.001, vFade);
        gl_Position = projectionMatrix * mvPosition;
      }`);
    shader.fragmentShader = 'uniform float uTime;\nuniform float uSnow;\nuniform sampler2D uNoiseW;\nvarying vec4 vFall;\nvarying float vFade;\nvarying float vClean;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        // (silt tints the white of it too)
        vec3 foamC = mix(vec3(0.62, 0.52, 0.38), vec3(0.84, 0.91, 0.92), vClean);
        // winter ice (FALL_ICE): after a few snowy days the edges freeze, the centre keeps running
        float ice = ${FALL_ICE};
        vec3 iceC = vec3(0.8, 0.9, 0.97);
        if (vFall.w < -0.5) {
          diffuseColor.rgb = foamC * mix(vec3(0.66, 0.75, 0.78), vec3(0.88), smoothstep(0.1, 0.8, vFall.y));
          diffuseColor.a = smoothstep(0.0, 0.6, vFall.y) * 0.9;
        } else if (vFall.w < 0.5) {
          float u = vFall.x, v = vFall.y, full = vFall.z;
          // the creek's own colour with the pale sky on it, or its silt (living-water.js surfaceLook)
          vec3 water = mix(vec3(0.235, 0.175, 0.105), diffuseColor.rgb * vec3(0.4, 0.42, 0.38) + vec3(0.055, 0.075, 0.075), vClean);
          // (everything on it drops FALL_SPEED of the way down a second, as water does down 5 m)
          float fell = v - uTime * ${FALL_SPEED.toFixed(2)};
          float strand = texture2D(uNoiseW, vec2(u * 2.1 + 0.4, fell * 0.17)).r;
          float fine = texture2D(uNoiseW, vec2(u * 4.6 + 0.31, fell * 0.42)).r;
          float clots = texture2D(uNoiseW, vec2(u * 3.1 + 0.7, fell * 1.15)).r;
          // silty water runs as separate streams, clear water as one solid sheet (Cole, 2026-12-26); between, the gaps close as
          // the creek clears. Four of them open below the brow, widest half way down, and narrow again in the spray at the foot. Each wanders
          // and breathes slowly about its own place, its edges frayed by what falls past: torn by noise alone, the curtain
          // lost half its width at times
          float whole = 1.0, torn = 0.0, murk = 1.0 - vClean;
          if (murk > 0.001) for (int k = 0; k < 4; k++) {
            float i = float(k), top = 0.24 + 0.1 * sin(i * 2.7 + uTime * 0.17);
            float mid = 0.17 + i * 0.22 + 0.03 * sin(uTime * 0.23 + i * 2.4) + (strand - 0.5) * 0.06;
            float wide = (0.046 + 0.02 * sin(uTime * 0.31 + i * 4.0) + (1.0 - full) * 0.03) * smoothstep(top, top + 0.32, v) * (1.0 - 0.75 * smoothstep(0.68, 1.0, v)) * (0.6 + 0.8 * clots) * murk;
            float past = abs(u - mid) - wide, there = smoothstep(0.0, 0.012, wide);
            whole = min(whole, 1.0 - there * (1.0 - smoothstep(-0.006, 0.01, past)));
            torn = max(torn, there * (1.0 - smoothstep(0.006, 0.04, past)));
          }
          float brow = smoothstep(0.53, 0.66, strand * 0.65 + fine * 0.35) * smoothstep(-0.05, 0.1, v) * (1.0 - smoothstep(0.2, 0.42, v)) * smoothstep(0.36, 0.52, clots);
          float white = clamp(max(max(torn, brow * 0.85), smoothstep(0.35, 1.05, v) * (0.2 + clots * 1.15)), 0.0, 1.0);
          // (light caught on the bend of the lip)
          float bend = smoothstep(-0.35, 0.05, v) * (1.0 - smoothstep(0.05, 0.35, v));
          diffuseColor.rgb = mix(water * (0.85 + 0.5 * fine) + vec3(0.1, 0.14, 0.15) * bend * smoothstep(0.42, 0.6, fine) * vClean, foamC, white);
          float sides = min(u, 1.0 - u) + (fine - 0.5) * 0.05;
          diffuseColor.a = whole * mix(0.86, 0.96, white) * smoothstep(0.0, 0.06, sides) * mix(0.75 * smoothstep(-1.3, -0.45, v), 1.0, smoothstep(-0.45, 0.0, v))
            * (1.0 - smoothstep(0.8, 1.0, v + (clots - 0.5) * 0.3)); // (gone, raggedly, into the foam at its foot)
          if (ice > 0.001) {
            // a solid rim at each side, and from it columns of ice hanging down the face, each its
            // own length (icicles off the lip); frozen still, glassy blue-white, no streaks moving
            float side = min(u, 1.0 - u), col = texture2D(uNoiseW, vec2(u * 3.7 + 0.13, 0.41)).r;
            float reach = ice * (0.12 + 0.18 * col); // (at most 0.3 of the width each side: the middle keeps running)
            float len = ice * (0.2 + 1.1 * texture2D(uNoiseW, vec2(u * 6.1, 0.77)).r);
            float frozen = max(1.0 - smoothstep(reach * 0.45, reach * 0.55, side),
              (1.0 - smoothstep(reach * 0.85, reach, side)) * (1.0 - smoothstep(len * 0.85, len, v))) * smoothstep(-0.5, -0.1, v);
            float glint = texture2D(uNoiseW, vec2(u * 9.0, v * 0.6)).r;
            diffuseColor.rgb = mix(diffuseColor.rgb, iceC * (0.86 + 0.2 * glint), frozen);
            diffuseColor.a = mix(diffuseColor.a, 0.88 * smoothstep(0.0, 0.03, u) * smoothstep(1.0, 0.97, u), frozen);
          }
        } else if (vFall.w < 1.5) {
          float r = vFall.x, a = vFall.y;
          vec2 p = vec2(cos(a * 6.28318), sin(a * 6.28318)) * r;
          float n1 = texture2D(uNoiseW, p * 0.3 + vec2(0.13, -uTime * 0.012)).r;
          float n2 = texture2D(uNoiseW, p * 0.85 * (1.0 - 0.12 * sin(uTime * 0.3)) + vec2(uTime * 0.02, 0.4)).r;
          // rings pushed outward, their line wandering, broken where the noise runs low
          float wave = fract(r * 3.8 - uTime * 0.16 + (n1 - 0.5) * 2.2 + (n2 - 0.5) * 0.7);
          float line = smoothstep(0.0, 0.1, wave) * (1.0 - smoothstep(0.1, 0.34 - r * 0.12, wave));
          float ring = line * smoothstep(0.36, 0.47, n2 + (1.0 - r) * 0.14) * (1.0 - smoothstep(0.62, 1.0, r));
          float churn = smoothstep(0.42, 0.6, n2 * 0.6 + n1 * 0.4 + (0.36 - r) * 0.9);
          diffuseColor.rgb = foamC;
          diffuseColor.a = max(churn * (1.0 - smoothstep(0.3, 0.55, r)), ring * 0.8) * min(1.0, vFall.z) * 0.92;
          if (ice > 0.001) {
            // shelf ice round the plunge pool's rim, ragged at its inner edge (the churn keeps the middle open)
            float ni = texture2D(uNoiseW, vec2(a * 3.0 + 0.2, r * 0.8)).r;
            float shelf = ice * smoothstep(0.78 - ice * 0.25, 0.92 - ice * 0.25, r + (ni - 0.5) * 0.35) * (1.0 - smoothstep(0.8, 0.88, r + (n1 - 0.5) * 0.7));
            diffuseColor.rgb = mix(foamC, iceC * (0.9 + 0.15 * ni), shelf);
            diffuseColor.a = max(diffuseColor.a * (1.0 - shelf), shelf * 0.85);
          }
        } else {
          float d = length(vFall.xy);
          float n = texture2D(uNoiseW, vFall.xy * 0.22 + vec2(uTime * 0.02, -uTime * 0.035) + fract(vFall.w)).r;
          diffuseColor.rgb = vec3(0.92, 0.95, 0.96);
          diffuseColor.a = (1.0 - smoothstep(0.1, 1.0, d)) * (0.55 + 0.45 * n) * 0.3 * vFade;
        }
      }`);
  };
  mat.customProgramCacheKey = () => 'falling-water';
  return mat;
}
