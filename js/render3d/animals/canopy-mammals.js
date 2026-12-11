// Primate, sloth and pangolin models.
import { canopyWalkerBends } from '../canopy-walker-profile.js';
import * as THREE from 'three';
import { P, SPH_HI, col, eyes, grad, hash3, locks, loftBody, pinna, pixelCoat, place, rumpTail, sculpt, shade, smooth, solid, surfacePatch, surfaceStrip, tmp, tube } from './model-core.js';

// Sumatran orangutan, clambering over the top of the canopy: no branch of its own (it's drawn on
// an actual woody branch), with long forward arms, bent elbows and short tucked legs.
// Both hands and hand-like feet grip along the wood. Long, ragged rust-orange hair hangs in locks off the arms,
// thighs and flanks. A high domed crown, a small dark bare face with a pale muzzle, and no tail.
// As it moves the arms reach and the legs step, swinging from the shoulders and hips; the head
// dips from the neck.
// Flanged males (flanged) are bigger and heavier, with the famous face: broad, flat cheek pads
// covered in fine pale hair framing it like a dish, a big pendulous throat sac, a long ginger beard
// and moustache, and much longer hair, hanging in capes from the arms.
function orangutan(m, s) {
  const L = s.len, fl = !!s.flanged, U = (x, y, z = 0) => [x * L, y * L, z * L];
  const B = fl ? 1.15 : 1, HL = fl ? 1.75 : 1; // bulk, length of the hair
  const dark = col(s.face), rust = col(s.color), deep = col(s.belly), ginger = col(shade(s.color, 0.22));
  // long hair: streaky, hanging straight down (so the streaks run up and down), darker underneath
  const hair = (u, p) => tmp.copy(rust).lerp(deep, smooth(0.42, 0.05, p.y / L) * 0.6)
    .multiplyScalar(0.74 + hash3(Math.round(p.x * 1.4), Math.round(p.y * 0.25), Math.round(p.z * 1.4)) * 0.4);
  const lock = (u, p) => tmp.copy(rust).lerp(deep, 0.15 + hash3(Math.round(p.x * 3), 2, Math.round(p.z * 3)) * 0.6).lerp(ginger, hash3(Math.round(p.z * 3), 5, Math.round(p.x * 3)) > 0.8 ? 0.4 : 0);
  const skin = col(shade(s.face, -0.1)), pale = tmp.copy(dark).lerp(col('#e0b49a'), 0.72).clone();

  // the body: pot-bellied, leaning forward over the crown
  const T = [U(-0.1, 0.21), U(-0.07, 0.33), U(0.0, 0.46), U(0.08, 0.57)];
  tube(m, T, [[0.1, 0.11], [0.15, 0.16], [0.145, 0.165], [0.1, 0.15]].map(r => [r[0] * L * B, r[1] * L * B]), hair, { up: [1, 0, 0], seg: 16, sub: 4 });
  // locks hanging off the flanks, back and belly
  for (let k = 0; k < 13; k++) {
    const a = Math.PI * 2 * (k + 0.3) / 13, t = 0.35 + (k % 3) * 0.2, c = [T[1][0] + (T[2][0] - T[1][0]) * t, T[1][1] + (T[2][1] - T[1][1]) * t];
    const x = c[0] / L + Math.cos(a) * 0.14 * B, z = Math.sin(a) * 0.155 * B;
    locks(m, U(x, c[1] / L + 0.03, z), U(x * 1.02, c[1] / L - 0.05, z * 1.05), 2, L * 0.17 * (fl ? 1.4 : 1), L * 0.04, lock, {}, k + 1);
  }
  // Long arms in a balanced climbing stance, with curled fingers gripping the wood.
  const arms = [[1, P.LEG_FL, U(0.07, 0.56, 0.13 * B), U(0.19, 0.31, 0.15), U(0.28, 0.13, 0.14), U(0.3, 0.06, 0.14)],
    [-1, P.LEG_FR, U(0.07, 0.56, -0.13 * B), U(0.19, 0.31, -0.15), U(0.28, 0.13, -0.14), U(0.3, 0.06, -0.14)]];
  for (const [side, part, sh, el, wr, hand] of arms) {
    const o = { part, pivot: sh };
    tube(m, [sh, el, wr], [0.075 * B, 0.06 * B, 0.044].map(r => r * L), hair, { ...o, seg: 10, sub: 5 });
    m.limb(wr, hand, L * 0.042, L * 0.046, skin, { ...o, seg: 8 });                                            // the hand
    const dir = [hand[0] - wr[0], 0, hand[2] - wr[2]], dl = Math.hypot(dir[0], dir[2]) || 1;
    for (const f of [-1, 0, 1]) { // long fingers hooked down into the foliage
      const b0 = [hand[0] + f * L * 0.026 * dir[2] / dl, hand[1], hand[2] - f * L * 0.026 * dir[0] / dl];
      m.limb(b0, [b0[0] + dir[0] / dl * L * 0.04, b0[1] - L * 0.055, b0[2] + dir[2] / dl * L * 0.04], L * 0.016, L * 0.011, skin, { ...o, seg: 5 });
    }
    // long hair hanging off the underside of each arm (on a flanged male, a cape of it)
    for (const dz of [L * 0.03, -L * 0.03]) {
      locks(m, [sh[0], sh[1] - L * 0.045, sh[2] + dz], [el[0], el[1] - L * 0.04, el[2] + dz], fl ? 8 : 6, L * 0.16 * HL, L * 0.036 * (fl ? 1.25 : 1), lock, o, side * 3 + dz);
      locks(m, [el[0], el[1] - L * 0.035, el[2] + dz], [wr[0] + (el[0] - wr[0]) * 0.25, wr[1] + (el[1] - wr[1]) * 0.25 - L * 0.03, wr[2] + (el[2] - wr[2]) * 0.25 + dz], fl ? 7 : 5, L * 0.17 * HL, L * 0.032 * (fl ? 1.2 : 1), lock, o, side * 5 + dz);
    }
  }
  // Short bent legs with both hand-like feet pointing along the branch.
  for (const [side, part, kn, an] of [[1, P.LEG_BL, U(-0.12, 0.16, 0.12), U(-0.18, 0.07, 0.12)], [-1, P.LEG_BR, U(-0.12, 0.16, -0.12), U(-0.18, 0.07, -0.12)]]) {
    const hip = U(-0.07, 0.27, side * 0.08 * B), o = { part, pivot: hip };
    tube(m, [hip, kn, an], [0.072 * B, 0.056 * B, 0.042].map(r => r * L), hair, { ...o, seg: 10, sub: 3 });
    const fwd = [1, 0, 0];
    m.ell([an[0] + fwd[0] * L * 0.035, an[1] - L * 0.035, an[2] + fwd[2] * L * 0.035], [L * 0.06, L * 0.026, L * 0.04], skin, { ...o, lo: true, rot: [0, Math.atan2(-fwd[2], fwd[0]), 0] }); // the foot
    for (const f of [-1, 1]) { const b0 = [an[0] + fwd[0] * L * 0.07 - fwd[2] * f * L * 0.018, an[1] - L * 0.035, an[2] + fwd[2] * L * 0.07 + fwd[0] * f * L * 0.018]; m.limb(b0, [b0[0] + fwd[0] * L * 0.02, b0[1] - L * 0.04, b0[2] + fwd[2] * L * 0.02], L * 0.015, L * 0.01, skin, { ...o, seg: 5 }); } // toes curled down
    locks(m, [hip[0] + L * 0.01, hip[1] - L * 0.03, hip[2]], [kn[0], kn[1] - L * 0.03, kn[2]], fl ? 6 : 5, L * 0.12 * (fl ? 1.4 : 1), L * 0.036, lock, o, side * 7);
  }
  // head: a short thick neck, a high domed crown, the small dark face with a pale muzzle
  const HS = fl ? 1.12 : 1, neck = U(0.09, 0.59), hd = { part: P.HEAD, pivot: neck }, hp = U(0.16, 0.7);
  const F = (x, y, z = 0) => [hp[0] + x * L * HS, hp[1] + y * L * HS, z * L * HS], R = (a, b, c) => [a * L * HS, b * L * HS, c * L * HS];
  tube(m, [neck, F(-0.01, -0.02)], [L * 0.085 * B, L * 0.075 * HS], hair, { ...hd, seg: 10, sub: 2, capRings: 2 });
  m.ell(F(-0.015, 0.03), R(0.1, fl ? 0.11 : 0.12, 0.098), hair, hd);                       // crown
  m.ell(F(0.055, -0.012), fl ? R(0.072, 0.1, 0.085) : R(0.07, 0.092, 0.08), skin, hd);       // bare face
  m.ell(F(0.1, -0.058), R(0.052, 0.046, 0.06), pale, hd);                                   // pale muzzle
  m.ell(F(0.135, -0.068), R(0.012, 0.006, 0.035), shade(s.face, 0.1), { ...hd, lo: true }); // mouth line
  m.ell(F(0.1, 0.022), R(0.03, 0.016, 0.06), shade(s.face, 0.06), { ...hd, lo: true });     // brow
  for (const side of [1, -1]) {
    m.ell(F(0.115, 0.002, side * 0.027), R(0.012, 0.012, 0.012), '#140a06', { ...hd, lo: true, gloss: 2 }); // close-set eyes, just out of the bare face
    m.ell(F(0.135, -0.035, side * 0.011), R(0.006, 0.005, 0.006), '#1a120e', { ...hd, lo: true }); // nostrils
    if (!fl) m.ell(F(-0.005, 0, side * 0.09), R(0.016, 0.022, 0.01), skin, { ...hd, lo: true });  // small ears
  }
  m.eyeAt = F(0.115, 0.002, 0.027); m.eyePivot = neck;
  if (!fl) { locks(m, F(0.08, -0.08, -0.04), F(0.08, -0.08, 0.04), 3, L * 0.06, L * 0.025, lock, hd, 9); return; } // a ginger beard
  // the flanged male: fleshy cheek pads curving forward round the face like a shallow dish, dark
  // skin fringed with fine pale ginger hair at the rim; a big throat sac hanging onto the chest; a
  // long ginger beard and moustache
  const fringe = (u, p) => tmp.copy(col('#b8875a')).lerp(col('#dcc0a0'), hash3(Math.round(p.x * 6), Math.round(p.y * 6), Math.round(p.z * 6)) * 0.8);
  for (const side of [1, -1]) {
    const th = side * 0.5, c = Math.cos(th), sn = Math.sin(th), at = (lx, ly, lz) => F(0.07 + lx * c + lz * sn, -0.01 + ly, side * 0.098 + (-lx * sn + lz * c));
    const pad = (u, p) => tmp.copy(skin).lerp(col('#7a6658'), smooth(-0.2, 0.7, u.z * side) * 0.6).lerp(col('#b88a60'), smooth(0.72, 0.97, Math.hypot(u.y, u.z)) * 0.7).multiplyScalar(0.92 + hash3(Math.round(p.x * 4), Math.round(p.y * 4), Math.round(p.z * 4)) * 0.12);
    m.add(SPH_HI, place(at(0, 0, 0), [0, th, 0], R(0.034, 0.105, 0.062)), pad, hd);
    // the fringe of fine hair round the rim: a soft roll of it
    const rim = []; for (let j = 0; j <= 8; j++) { const a = -1.45 + j / 8 * 2.9; rim.push(at(-0.014, 0.1 * Math.sin(a), side * 0.058 * Math.cos(a))); }
    tube(m, rim, rim.map((_, j) => L * (0.012 + 0.008 * Math.sin(j / 8 * Math.PI))), fringe, { ...hd, seg: 6, sub: 3, capRings: 2 });
  }
  const sac = (u, p) => tmp.copy(deep).lerp(rust, smooth(-0.4, 0.6, u.y) * 0.5).multiplyScalar(0.78 + hash3(Math.round(p.x * 1.4), Math.round(p.y * 0.4), Math.round(p.z * 1.4)) * 0.32);
  m.add(SPH_HI, place(F(0.035, -0.19), [0, 0, 0.25], R(0.12, 0.14, 0.13)), sac, hd);        // the throat sac
  const beard = (u, p) => tmp.copy(col('#b0602c')).lerp(col('#d89a5c'), hash3(Math.round(p.x * 3), 1, Math.round(p.z * 3)) * 0.8);
  locks(m, F(0.12, -0.1, -0.06), F(0.12, -0.1, 0.06), 10, L * 0.21, L * 0.015, beard, hd, 11, [0.3, -1, 0]); // long beard
  for (const side of [1, -1]) m.limb(F(0.138, -0.05, side * 0.008), F(0.128, -0.1, side * 0.055), L * 0.012, L * 0.006, beard, { ...hd, seg: 5 }); // moustache
}

// Sunda pangolin: an arched body and a long, thick, tapering tail, all armoured in big overlapping
// scales like a pine cone; a small pointed head, short legs, and big curved claws on the forefeet.
// (model-pass-2 s6, after the armadillo's one-sculpt shell: one smooth skin each for the body, the tail
// and the head, the scales drawn on them per pixel (coatFish kind 9), where hundreds of little
// ellipsoids were; the rows counted back from the nose so they run on from body to tail and head)
function pangolin(m, s) {
  const L = s.len;
  // the spine from nose to tail tip: [x, y, half-height, half-width]
  const SP = [[0.64, 0.13, 0.02, 0.02], [0.52, 0.18, 0.08, 0.075], [0.38, 0.24, 0.12, 0.11], [0.22, 0.31, 0.18, 0.17], [0.0, 0.37, 0.21, 0.19],
    [-0.22, 0.33, 0.19, 0.18], [-0.42, 0.23, 0.13, 0.14], [-0.72, 0.13, 0.085, 0.1], [-1.0, 0.07, 0.045, 0.055], [-1.18, 0.045, 0.015, 0.02]].map(r => r.map(v => v * L));
  const at = x => {
    for (let k = 1; k < SP.length; k++) if (x >= SP[k][0]) { const a = SP[k - 1], b = SP[k], t = (x - b[0]) / (a[0] - b[0]); return b.map((v, n) => v + (a[n] - v) * t); }
    return SP[SP.length - 1];
  };
  // scale rows back from the nose: a row every 0.42 of the local radius (plates about as long as wide)
  const ROW = [], dx = L * 0.005;
  for (let x = SP[0][0], n = 0; x >= SP[SP.length - 1][0] - dx; x -= dx) { ROW.push(n); const [, , ry, rz] = at(x); n += dx / Math.max(L * 0.016, 0.42 * (ry + rz) / 2); }
  const rowAt = c => { const i = (SP[0][0] - c.x) / dx, k = Math.max(0, Math.min(ROW.length - 2, Math.floor(i))); return ROW[k] + (ROW[k + 1] - ROW[k]) * Math.max(0, Math.min(1, i - k)); };
  const skin = col(shade(s.belly, -0.3)).clone().lerp(col('#8a6e66'), 0.55), belly = col(s.belly), sc = col(s.color), out = col('#000').clone(); // (the bare face a pinkish grey-brown)
  const scales = paint => pixelCoat('fish', paint, [9, 16 / (2 * Math.PI), 0, 0, 0, 0, 0, 0], shade(s.color, -0.55), shade(s.belly, 0.05)); // (coatFish 9; one coat for every piece, so one slot)
  const pts = (x0, x1, n) => Array.from({ length: n }, (_, i) => { const x = x0 + (x1 - x0) * i / (n - 1), [, y, ry, rz] = at(x); return { p: [x, y, 0], r: [ry, rz] }; });
  const lay = (P0, paint, o) => tube(m, P0.map(q => q.p), P0.map(q => q.r), paint, { up: [0, 1, 0], along: rowAt, ...o });
  // the body: scaled down the sides, the soft pale belly bare
  const body = scales(u => out.copy(sc).lerp(belly, smooth(-0.35, -0.6, u.y)));
  body.coatFade = u => smooth(-0.62, -0.38, u.y);
  lay(pts(L * 0.42, -L * 0.46, 8), body, { sub: 4, seg: 16, capRings: 3 });
  // the tail: as thick as the body where it leaves it (rooted inside), scaled all round
  lay(pts(-L * 0.32, SP[SP.length - 1][0], 8), scales(solid(s.color)), { sub: 4, seg: 14, capRings: 3, part: P.TAIL, pivot: [-L * 0.4, L * 0.2, 0] });
  // the head: small, pointed and smooth; the scales come forward over the crown and the back of the
  // head to between the eyes, the snout, face and throat bare (model-pass-3 s4, Cole: the head read as
  // ridged, and should be scaled on top: the crown's scales ran out behind the eyes in a ragged edge and
  // a 12-sided skin showed its facets as ridges down the face; now 16 sides close up)
  const shell = (u, p) => Math.max(smooth(L * 0.43, L * 0.39, p.x) * smooth(-0.75, -0.45, u.y), smooth(L * 0.48, L * 0.445, p.x) * smooth(-0.45, -0.15, u.y), smooth(0.15, 0.42, u.y) * smooth(L * 0.545, L * 0.505, p.x)); // (neck, back of the head down to the cheek, crown)
  const face = scales((u, p) => out.copy(skin).lerp(sc, shell(u, p)));
  face.coatFade = shell; // (where the scales show)
  lay(pts(L * 0.34, SP[0][0], 6), face, { seg: m.close ? 16 : 12, capRings: 2, part: P.HEAD, pivot: [L * 0.36, L * 0.22, 0] });
  const hd = { part: P.HEAD, pivot: [L * 0.36, L * 0.22, 0] };
  eyes(m, [L * 0.5, L * 0.18, 0], 0, L * 0.02, L * 0.07, L * 0.012, P.HEAD, hd.pivot); // (small, on the head's surface)
  m.ell([L * 0.625, L * 0.115, 0], [L * 0.015, L * 0.014, L * 0.016], '#2a1a16', { ...hd, lo: true }); // nose
  // legs: short and stout; long, curved claws on the forefeet, folded under as it walks on its knuckles
  const claw = '#d8c8a4', leg = shade(s.color, -0.2);
  for (const [x, side, part] of [[L * 0.22, 1, P.LEG_FL], [L * 0.22, -1, P.LEG_FR], [-L * 0.22, 1, P.LEG_BL], [-L * 0.22, -1, P.LEG_BR]]) {
    const hip = [x, L * 0.22, side * L * 0.1], foot = [x + L * 0.03, L * 0.035, side * L * 0.12], o = { part, pivot: hip }, front = part < P.LEG_BL;
    m.limb(hip, foot, L * (front ? 0.05 : 0.06), L * 0.04, leg, o);
    m.ell([foot[0] + L * 0.02, L * 0.03, foot[2]], [L * 0.055, L * 0.03, L * 0.045], skin, { ...o, lo: true });
    for (const t of [-1, 0, 1]) {
      const c0 = [foot[0] + L * 0.05, L * 0.04, foot[2] + t * L * 0.022], cl = front ? L * 0.07 : L * 0.035;
      m.limb(c0, [c0[0] + cl * 0.7, c0[1] + cl * 0.2, c0[2]], L * 0.011, L * 0.008, claw, { ...o, caps: false });
      m.limb([c0[0] + cl * 0.7, c0[1] + cl * 0.2, c0[2]], [c0[0] + cl, L * 0.006, c0[2]], L * 0.008, L * 0.003, claw, { ...o, caps: false });
    }
  }
}

// Siamang (a gibbon), swinging below the real tree scaffold with alternating
// catches. Its resting pose grips with the right hand, freeing the left for fruit;
// both arms have a second climbing pose for the next handover. Legs tuck below. All shaggy black, with a small round head
// and the big bare grey throat sac blown up under the chin.
function siamang(m, s) {
  const L = s.len, bY = L * 1.38, black = col(s.color), sacC = col(s.sac);
  const fur = (u, p) => tmp.copy(black).multiplyScalar(1 + hash3(Math.round(p.x * 2), Math.round(p.y * 0.6), Math.round(p.z * 2)) * 0.9);
  const skin = col(shade(s.color, 0.08));
  // a slim body hanging straight down from the high arm
  tube(m, [[L * 0.0, L * 0.42, 0], [L * 0.01, L * 0.58, 0], [L * 0.03, L * 0.76, 0], [L * 0.05, L * 0.88, 0]],
    [[L * 0.085, L * 0.09], [L * 0.11, L * 0.115], [L * 0.105, L * 0.13], [L * 0.07, L * 0.11]], fur, { up: [1, 0, 0], seg: 12, sub: 3 });
  // Right hand supports the resting body; it releases after the left catches.
  const sh1 = [L * 0.05, L * 0.84, L * 0.1], grip = { part: P.LEG_FR, pivot: sh1 }, hand = [L * 0.14, bY - L * 0.025, L * 0.02];
  tube(m, [sh1, [L * 0.13, L * 1.1, L * 0.12], hand], [L * 0.055, L * 0.042, L * 0.034], fur, { ...grip, seg: 8, sub: 4 });
  m.ell([hand[0], hand[1], hand[2]], [L * 0.04, L * 0.045, L * 0.035], skin, { ...grip, lo: true });
  m.ell([hand[0] + L * 0.02, bY + L * 0.035, hand[2] * 0.4], [L * 0.05, L * 0.02, L * 0.035], skin, { ...grip, lo: true }); // hooked fingers
  // the free arm, reaching far out ahead for the next hold
  const sh2 = [L * 0.04, L * 0.84, -L * 0.1], fl = { part: P.LEG_FL, pivot: sh2 }, h2 = [L * 0.6, L * 1.02, -L * 0.1];
  tube(m, [sh2, [L * 0.32, L * 0.8, -L * 0.18], h2], [L * 0.055, L * 0.042, L * 0.032], fur, { ...fl, seg: 8, sub: 4 });
  m.ell(h2, [L * 0.05, L * 0.03, L * 0.03], skin, { ...fl, lo: true, rot: [0, 0, 0.6] });
  m.limb([h2[0] + L * 0.03, h2[1] + L * 0.02, h2[2]], [h2[0] + L * 0.05, h2[1] + L * 0.05, h2[2]], L * 0.014, L * 0.01, skin, { ...fl, seg: 6 }); // fingers curled to catch
  // shaggy hair off the arms
  locks(m, [sh1[0], sh1[1] + L * 0.02, sh1[2] + L * 0.03], [L * 0.13, L * 1.05, L * 0.16], 4, L * 0.06, L * 0.022, fur, grip, 2, [-0.6, -0.8, 0.2]);
  locks(m, [sh2[0] + L * 0.04, sh2[1] - L * 0.03, sh2[2]], [L * 0.32, L * 0.8, -L * 0.17], 4, L * 0.045, L * 0.03, fur, fl, 4);
  // head: small and round, a black face, the throat sac below
  const neck = [L * 0.05, L * 0.86, 0], hd = { part: P.HEAD, pivot: neck }, hp = [L * 0.1, L * 1.0, 0], hr = L * 0.085;
  tube(m, [neck, [L * 0.08, L * 0.95, 0]], [L * 0.06, L * 0.055], fur, { ...hd, seg: 8, sub: 2, capRings: 2 });
  m.ell(hp, [hr, hr * 1.02, hr * 0.95], fur, hd);
  m.ell([hp[0] + hr * 0.5, hp[1] - hr * 0.08, 0], [hr * 0.58, hr * 0.7, hr * 0.72], '#1e1a18', hd);   // bare face
  m.ell([hp[0] + hr * 0.85, hp[1] - hr * 0.4, 0], [hr * 0.35, hr * 0.3, hr * 0.42], '#2a2522', hd);   // muzzle
  m.ell([hp[0] + hr * 0.8, hp[1] + hr * 0.3, 0], [hr * 0.26, hr * 0.14, hr * 0.66], '#262120', { ...hd, lo: true }); // brow
  eyes(m, hp, hr * 0.92, hr * 0.12, hr * 0.3, hr * 0.12, P.HEAD, neck, '#3a2414');
  m.eyeAt = [hp[0] + hr * 0.92, hp[1] + hr * 0.12, hr * 0.3]; m.eyePivot = neck;
  // the throat sac: bare, grey-pink, blown up as big as the head
  m.ell([hp[0] + hr * 0.45, hp[1] - hr * 1.2, 0], [hr * 0.85, hr * 0.8, hr * 0.92], u => tmp.copy(sacC).multiplyScalar(0.62).lerp(col(s.sac), smooth(-0.3, 0.8, u.x * 0.6 + u.y * 0.5) * 0.8).lerp(col('#b08880'), 0.15), hd);
  // legs drawn up under it, knees forward, long hand-like feet
  for (const side of [1, -1]) {
    const hip = [L * 0.0, L * 0.45, side * L * 0.06], kn = [L * 0.17, L * 0.38, side * L * 0.1], an = [L * 0.08, L * 0.24, side * L * 0.09];
    const o = { part: side > 0 ? P.LEG_BL : P.LEG_BR, pivot: hip };
    tube(m, [hip, kn, an], [L * 0.055, L * 0.042, L * 0.032], fur, { ...o, seg: 8, sub: 3 });
    m.ell([an[0] + L * 0.04, an[1] - L * 0.02, an[2]], [L * 0.055, L * 0.022, L * 0.03], skin, { ...o, lo: true, rot: [0, 0, 0.3] });
  }
}

// Monkey faces (model-pass s8), one shared head for every monkey but the apes (the langur's since model-pass-2 s9):
// one smooth skin (sculpt) holding a round cranium flattened in front into the bare face, a brow
// ridge over close-set, forward-facing eyes, a muzzle and, where the animal has one, a deep jaw and
// throat. Each face type (sprite faceType) is a row of numbers in head radii (x forward, y up, z out):
//   cran: the cranium's radii; face: where the flat face stands; eye: [up, apart, radius];
//   brow: [depth, height, width]; muzzle: [length, centre height, depth, width]; jaw: [x, y, rx, ry, rz]
//   (a howler's deep jaw over the swollen hyoid, under a beard); skin: [centre height, up, across]
//   of the oval of bare skin; cap: a dark crown from this height (sloping down to the nape); ears:
//   [radius] or 0 (hidden in the fur); cheeks/blaze/rings: pale fur and skin marks.
// Colours come from the sprite: skin (bare face), hood (fur framing it), cheeks, rings, iris.
const MONKEY_FACE = {
  // howlers: a low flat crown and a low brow, small close-set eyes, a projecting muzzle over a deep
  // jaw and throat swelling under a beard, the small ears lost in the fur; the face bare and black
  // (roar: the open mouth of the dawn roar, howler-roar.js, at [x, y] under the nose)
  howler: { cran: [0.86, 0.7, 0.78], cranX: -0.06, face: 0.56, eye: [0.06, 0.19, 0.12], eyeIn: 0.03, brow: [0.09, 0.07, 0.36], muzzle: [0.62, -0.26, 0.34, 0.32], jaw: [0.14, -0.6, 0.64, 0.56, 0.46], skin: [-0.12, 0.5, 0.42], ears: 0, beard: true, iris: '#6a4020', roar: [1.02, -0.48] },
  // spider monkeys: a small round head, a flat bare face, a short muzzle, pale rings of skin round
  // the eyes and the muzzle, white cheeks and a pale blaze on the brow (white-cheeked); the small
  // ears lie hidden in the fur
  spider: { cran: [0.86, 0.86, 0.8], face: 0.66, eye: [0.12, 0.2, 0.125], brow: [0.09, 0.07, 0.34], muzzle: [0.3, -0.28, 0.26, 0.28], skin: [-0.08, 0.5, 0.38], ears: 0, cheeks: true, blaze: true, rings: true, iris: '#6a4220' },
  // capuchins: a round head, a black cap on the crown, the bare pink face in a pale hood over the
  // forehead, cheeks and throat, round dark eyes, a short muzzle, the small ears hidden in the hood
  capuchin: { cran: [0.88, 0.88, 0.84], face: 0.66, eye: [0.12, 0.2, 0.13], brow: [0.09, 0.07, 0.36], muzzle: [0.28, -0.3, 0.28, 0.29], skin: [-0.1, 0.42, 0.34], cap: 0.42, ears: 0, iris: '#6a4020' },
  // macaques: a long, doglike muzzle, a jutting brow, smaller eyes, a dark cap and paler cheek fur
  macaque: { cran: [0.88, 0.84, 0.84], face: 0.58, eye: [0.16, 0.19, 0.12], eyeIn: 0.04, brow: [0.12, 0.09, 0.38], muzzle: [0.8, -0.3, 0.34, 0.33], jaw: [0.35, -0.44, 0.6, 0.3, 0.32], skin: [-0.05, 0.45, 0.36], cap: 0.2, ears: 0.2, cheeks: true, iris: '#8a5a26' },
  // langurs (model-pass-2 s9): a round head and a short muzzle (a leaf eater's), the bare black face
  // inside a ring of white fur (halo: sprite face), a dark band over the brow rising into a tall,
  // pointed crest on the crown, raked a little back and narrow side to side (crest: [x, y, rx, ry, rz],
  // grown in the skin like the brow), the ears hidden in the fur
  langur: { cran: [0.86, 0.84, 0.8], face: 0.64, eye: [0.1, 0.2, 0.125], brow: [0.1, 0.07, 0.36], muzzle: [0.3, -0.3, 0.27, 0.27], skin: [-0.1, 0.46, 0.34], ears: 0, halo: true, crest: [-0.16, 0.86, 0.3, 0.62, 0.15], iris: '#5a3818' },
};

// A monkey's eye: a brown iris round a round black pupil, painted on the eyeball turned to look ahead,
// both eyes the same way (eyes() gaze), the iris filling what shows.
function primateEye(iris) {
  const ir = col(iris).clone(), pupil = col('#070505').clone(), o = new THREE.Color();
  const paint = u => (u.y > 0.94 ? pupil : u.y > 0 ? o.copy(pupil).lerp(ir, smooth(0.95, 0.86, u.y)) : pupil);
  paint.gaze = [1, 0.02, 0.18];
  return paint;
}

const sdEll = (x, y, z, rx, ry, rz) => { const k0 = Math.hypot(x / rx, y / ry, z / rz), k1 = Math.hypot(x / rx / rx, y / ry / ry, z / rz / rz); return k0 * (k0 - 1) / (k1 || 1e-6); };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };
const HEAD_CLOSE = new THREE.SphereGeometry(1, 30, 20), HEAD_FAR = new THREE.SphereGeometry(1, 16, 12);
const MOUTH = [new THREE.SphereGeometry(1, 8, 6), new THREE.SphereGeometry(1, 5, 3)]; // (the roar's mouth: fixed spheres, not refined on the close-up)
const MUZZLE_AXIS = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, -0.35, 0).normalize());

function monkeyHead(m, s, hp, hr, hd) {
  const F = MONKEY_FACE[s.faceType] || MONKEY_FACE.capuchin, [ml, my, mh, mw] = F.muzzle, fx = F.face, [ey, ez, er] = F.eye;
  // the head's skin as a distance (in head radii): the cranium cut flat in front, the brow, muzzle and jaw blended in
  const field = (x, y, z) => {
    let d = sdEll(x - (F.cranX ?? 0), y - 0.04, z, ...F.cran);
    d = -smin(-d, -(x - fx), 0.2); // (a soft cut: the flat face)
    d = smin(d, sdEll(x - fx + F.brow[0] * 0.3, y - ey - er * 1.15, z, F.brow[0], F.brow[1], F.brow[2]), 0.08);
    d = smin(d, sdEll(x - fx - ml * 0.5 + 0.22, y - my, z, ml * 0.5 + 0.22, mh, mw), 0.14);
    if (F.jaw) d = smin(d, sdEll(x - F.jaw[0], y - F.jaw[1], z, F.jaw[2], F.jaw[3], F.jaw[4]), 0.2);
    if (F.crest) { const [cx, cy, rx, ry, rz] = F.crest, h = y - cy; d = smin(d, sdEll(x - cx + h * 0.25, h, z, rx * (1 - 0.6 * smooth(-0.2, 0.6, h)), ry, rz * (1 - 0.5 * smooth(-0.2, 0.6, h))), 0.22); } // (tapering to its point, raked back)
    return d;
  };
  const O = [0.12, -0.14, 0], D = new THREE.Vector3();
  const surf = d => { // (the outermost crossing along a ray from inside, so the muzzle and jaw come out whole)
    D.copy(d).applyQuaternion(MUZZLE_AXIS);
    let t = 0;
    for (let k = 1; k <= 160; k++) { const q = k * 0.015; if (field(O[0] + D.x * q, O[1] + D.y * q, O[2] + D.z * q) < 0) t = q; }
    let a = t, b = t + 0.015;
    for (let k = 0; k < 10; k++) { const c = (a + b) / 2; if (field(O[0] + D.x * c, O[1] + D.y * c, O[2] + D.z * c) < 0) a = c; else b = c; }
    return [hp[0] + (O[0] + D.x * a) * hr, hp[1] + (O[1] + D.y * a) * hr, (O[2] + D.z * a) * hr];
  };
  const fur = col(s.color).clone(), base = col(s.hood || s.color).clone(), skin = col(s.skin || shade(s.color, -0.2)).clone();
  const cap = col(s.cap || shade(s.color, -0.4)).clone(), pale = col(s.cheeks || s.belly).clone(), out = new THREE.Color();
  const halo = F.halo && col(s.face).clone(), crestC = F.crest && col(s.crest).clone();
  const [sy, sh, sw] = F.skin, nose = col(shade(s.skin || s.color, -0.55)).clone(), tipX = fx + ml, noseY = my + mh * (ml > 0.7 ? 0.4 : 0.5);
  const paint = (d, p) => {
    const x = (p.x - hp[0]) / hr, y = (p.y - hp[1]) / hr, z = p.z / hr, az = Math.abs(z);
    out.copy(base);
    if (F.cap != null) out.lerp(cap, smooth(-0.08, 0.1, y - F.cap - 0.3 * Math.max(0, x)));
    if (F.beard) out.multiplyScalar(1 - 0.25 * smooth(-0.3, -0.65, y) * hash3(Math.round(x * 9), 1, Math.round(z * 12))); // (the beard: long, streaky)
    out.multiplyScalar(0.88 + hash3(Math.round(x * 7), Math.round(y * 16), Math.round(z * 7)) * 0.18); // (hair)
    // pale cheeks beside the face (sideburns), and a spider monkey's small pale blaze above the brow
    if (F.cheeks) out.lerp(pale, smooth(0.2, 0.42, az) * smooth(0.75, 0.45, az) * smooth(0.2, -0.1, y) * smooth(-0.75, -0.35, y) * smooth(-0.1, 0.35, x) * (F.blaze ? 0.75 : 0.5));
    if (F.blaze) out.lerp(pale, smooth(0.3, 0.6, x) * smooth(ey + er, ey + er + 0.2, y) * smooth(0.26, 0.06, az + (y - ey - er - 0.1) * 0.5) * smooth(0.7, 0.45, y) * 0.65);
    // a langur's ring of white fur round the face (wider at the cheeks and chin), and the dark band
    // over the brow running up into its crest
    const q = Math.hypot((y - sy) / sh, z / sw);
    if (halo) out.lerp(halo, smooth(2.05, 1.45, Math.hypot((y - sy) / (sh * (y > sy ? 0.85 : 1.2)), z / (sw * 1.15))) * smooth(fx - 0.85, fx - 0.45, x) * smooth(0.95, 1.4, q)); // (its inner edge soft: hard against the face it showed the mesh as a saw edge)
    if (crestC) out.lerp(crestC, smooth(sy + sh * 1.32, sy + sh * 1.62, y + 0.12 * Math.max(0, x)) * 0.9);
    // the bare face: an oval round the eyes and down the muzzle (not under a howler's beard)
    const oval = smooth(1, 0.72, q), front = smooth(fx - 0.2, fx - 0.04, x);
    const muzzle = smooth(fx - 0.04, fx + 0.12, x) * smooth(my - mh * (F.beard ? 0.55 : 0.95), my - mh * (F.beard ? 0.25 : 0.6), y);
    out.lerp(skin, Math.max(front * oval, muzzle));
    out.lerp(nose, smooth(1, 0.55, Math.hypot((y - noseY) / (mh * 0.36), z / (mw * (ml > 0.7 ? 0.5 : 0.66)))) * smooth(tipX - 0.5, tipX - 0.3, x) * 0.85); // (the nose: broad and flat with the nostrils set wide, a New World monkey's, or narrower at the tip of a long muzzle)
    if (F.rings && !m.close) out.lerp(col(s.rings), front * Math.max(smooth(er * 1.9, er * 1.2, Math.hypot(y - ey, az - ez)), muzzle * 0.7)); // (the usual model paints the pale rings)
    return out;
  };
  sculpt(m, surf, paint, hd, m.close ? HEAD_CLOSE : HEAD_FAR); // (the usual model no dearer than the old ball head)
  const head = m.parts[m.parts.length - 1], from = [hp[0], hp[1] - hr * 0.1, 0], H = (x, y, z) => [hp[0] + x * hr, hp[1] + y * hr, z * hr];
  m.headGeo = head;
  // pale rings of bare skin round the eyes and over the muzzle, laid on the face
  if (F.rings && m.close) {
    const ring = { ...hd, color: s.rings, strength: 0.85, rings: 3, eps: hr * 0.02 };
    for (const side of [1, -1]) surfacePatch(m, [head], from, H(fx, ey, side * ez), { ...ring, r: [er * hr * 1.75, er * hr * 1.6] });
    surfacePatch(m, [head], from, H(fx + ml + 0.3, my - 0.04, 0), { ...ring, r: [mw * hr * 1.05, mh * hr * 1.05], strength: 0.7 });
  }
  // on the close-up, the mouth's line under the nose, back toward each corner
  if (m.close) surfaceStrip(m, [head], from, [-0.6, -0.3, 0, 0.3, 0.6].map(k => H(tipX + 0.4 - Math.abs(k) * 0.3, my - mh * 0.45 + Math.abs(k) * 0.06, k * mw)), { ...hd, color: shade(s.skin || s.color, -0.55), strength: 0.5, width: hr * 0.04, eps: hr * 0.012 });
  // the dawn roar's open mouth, on the close-up only (model-pass-2 s9): a dark oval tipped back with
  // the head, the upper canines at its top corners, in the tongue slot, which the canopy walkers'
  // shader draws shrunk to nothing at its centre (aExt) and opens with the roar (howler-roar.js)
  if (F.roar && m.close) {
    const [rx, ry] = F.roar, at = H(rx, ry, 0), mo = { ...hd, part: P.TONGUE, ext: place(at, [0, 0, 0], [1e-5, 1e-5, 1e-5]) };
    // (a thin oval lying along the muzzle's front, which slopes back under it to the chin: a ball here read as a red nose)
    m.add(MOUTH[0], place(at, [0, 0, -0.85], [hr * 0.05, hr * 0.21, hr * 0.17]), '#140605', mo); // (inside, its rim the face's own dark lips)
    for (const side of [1, -1]) m.add(MOUTH[1], place(H(rx + 0.1, ry + 0.11, side * 0.085), [0, 0, -0.85], [hr * 0.025, hr * 0.06, hr * 0.025]), '#e4dccb', mo); // (the upper canines)
  }
  // eyes: close-set in the flat face, under the brow, looking ahead
  const ex = fx - (F.eyeIn ?? 0.07) - er * 0.12; // (well forward: half the eyeball out of the face, the brow over it)
  if (m.close) { // (painted, on the plain sphere turned to look ahead: the finest sphere cost 3k more for two eyes)
    const paint = primateEye(s.iris || F.iris), first = m.parts.length;
    m.eyeSpot ||= H(ex, ey, ez);
    for (const side of [1, -1]) {
      const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...paint.gaze).multiply(new THREE.Vector3(1, 1, side)).normalize()));
      m.ell(H(ex, ey, side * ez), [er * hr, er * hr, er * hr], paint, { ...hd, gloss: 2, rot: [e.x, e.y, e.z] });
    }
    for (let i = first; i < m.parts.length; i++) m.parts[i].userData.eye = true;
  } else eyes(m, hp, ex * hr, ey * hr, ez * hr, er * hr, P.HEAD, hd.pivot, '#140d09');
  m.eyeAt = H(ex + er, ey, ez); m.eyePivot = hd.pivot;
  // small round ears low on the side of the head, set back (none to see on a howler)
  if (F.ears) for (const side of [1, -1]) pinna(m, H(-0.08, 0.02, side * F.cran[2] * 0.86), H(-0.14, 0.02 + F.ears * 1.9, side * (F.cran[2] + F.ears * 0.5)), F.ears * hr * 1.6, s.hood || s.color, { ...hd, shape: 'round', cup: 0.5, face: [0.55, 0, side], inner: s.skin || shade(s.color, 0.2) });
}

// A monkey's hand or foot on the close-up (model-pass-2 s9), in place of the usual model's ball: a
// flat palm on the branch, three fingers (a foot's toes as two) curled down over its outer side and
// the thumb (or big toe) down its inner side, so the grip closes round the wood. thumb: its length, 0 for none (a spider
// monkey's hands); size: a foot's longer sole. Every point stays above the palm's underside, so the
// grips' support height (animal-model.js supportY, the lowest limb point) is the ball hand's.
function monkeyHand(m, [x, z], side, L, paint, o, thumb, size) {
  const k = L * size, y = L * 0.03, pal = { ...o, lo: true }, dig = { ...o, seg: 3, sub: 1, capRings: 1 };
  m.ell([x, y + k * 0.004, z], [k * 0.05, k * 0.024, k * 0.038], paint, pal);
  for (const [f, reach] of size > 1 ? [[0.02, 0.95], [-0.012, 0.95]] : [[0.024, 0.9], [0.002, 1], [-0.02, 0.85]]) { // (a foot: two toes, broader, for the triangle budget)
    const fx = x + k * f, r = k * (size > 1 ? 0.0125 : 0.0105), w = k * 0.022 * reach;
    tube(m, [[fx, y + k * 0.008, z + side * k * 0.018], [fx + k * 0.008, y + k * 0.006, z + side * (k * 0.018 + w)], [fx + k * 0.006, y - k * 0.014, z + side * (k * 0.022 + w * 1.25)]], [r, r * 0.95, r * 0.8], paint, dig);
  }
  if (thumb > 0) {
    const tx = x - k * 0.018, r = k * 0.012, w = k * 0.026 * thumb;
    tube(m, [[tx, y + k * 0.006, z - side * k * 0.016], [tx + k * 0.01, y + k * 0.004, z - side * (k * 0.016 + w)], [tx + k * 0.016, y - k * 0.014, z - side * (k * 0.02 + w * 1.15)]], [r, r * 0.95, r * 0.8], paint, dig);
  }
}

// Monkeys walk the branches on all fours with the prehensile tail curled up behind; every face is
// monkeyHead's, by sprite faceType.
// Howlers: black, a deep bearded jaw; red-handed with rusty hands, feet and tail tip, mantled with a
// golden fringe along the flanks (mantle).
// Spider monkey: pot-bellied and long in every limb.
// White-faced capuchin: a pale hood over the throat, chest and shoulders (hood).
// Thomas's langur (crest): grey above and white below, a tall pointed black crest on the crown, a
// black bare face in a ring of white fur, and a long tail that hangs down behind instead of curling.
// Southern pig-tailed macaque (shortTail): sturdy and brown, grizzled darker down the back, and a
// short, thin tail carried in an arch like a pig's.
// (The siamang and other apes (ape) have their own builder: see siamang.)
// The head sits on a short neck growing out of the shoulders, which is where it dips from.
function monkey(m, s, onBranches = false) {
  const L = s.len, long = !!s.long, mac = !!s.shortTail, legL = L * (long ? 0.62 : 0.45), by = legL;
  // A branch is held between the hands/feet. A broad ground-walking stance
  // leaves all four grips visibly floating beside a narrow canopy limb.
  const stance = onBranches ? .04 : .12;
  const limbC = shade(s.color, -0.05), hands = s.hands || (mac ? shade(s.face || s.color, -0.25) : limbC);
  const g0 = grad(s.color, s.belly, -0.2, 0.5);
  // the macaque's coat is grizzled, darker down the middle of the back
  const fur = mac ? u => tmp.copy(g0(u)).lerp(col(shade(s.color, -0.35)), u.y > 0.8 && u.x > -0.7 ? 0.5 : 0).multiplyScalar(0.9 + hash3(Math.round(u.x * 20), Math.round(u.y * 8), Math.round(u.z * 8)) * 0.18) : g0;
  // hood: a pale cape over the chest and the front of the shoulders (a capuchin's); mantle: a long
  // golden fringe of hair low along each flank (a mantled howler's), both soft-edged and streaky
  const hood = s.hood && col(s.hood).clone(), mantle = s.mantle && col(s.mantle).clone();
  const coat = !hood && !mantle ? fur : u => {
    const c = fur(u);
    if (hood) c.lerp(hood, smooth(0.42, 0.75, u.x) * smooth(0.95, 0.55, u.y - (u.x - 0.75) * 1.2));
    if (mantle) c.lerp(mantle, smooth(0.6, 0.9, Math.abs(u.z)) * smooth(0.5, 0.15, u.y) * smooth(-0.6, -0.25, u.y) * smooth(0.7, 0.35, Math.abs(u.x + 0.05)) * (0.35 + hash3(Math.round(u.x * 22), 3, Math.round(u.z * 4)) * 0.4));
    return c;
  };
  loftBody(m, { x0: -L * 0.34, x1: L * 0.3, cy0: by + L * 0.02, cy1: by + L * 0.1, ry0: L * 0.17, ry1: L * 0.16, rz0: L * 0.14, rz1: L * 0.13, sag: L * (long ? 0.03 : 0.01), fine: mac }, coat);
  m.bodyGeo = m.parts[m.parts.length - 1]; // (the trunk, for the tail grown out of it: rumpTail)
  const hr = L * (mac ? 0.12 : 0.13), hp = mac ? [L * 0.45, by + L * 0.21, 0] : [L * 0.44, by + L * 0.24, 0];
  const neck = [L * 0.2, by + L * 0.1, 0], hd = { part: P.HEAD, pivot: neck };
  tube(m, [neck, [hp[0] - hr * 0.5, hp[1] - hr * 0.3, 0]], [L * 0.095, hr * 0.68], hood ? u => tmp.copy(hood).lerp(col(s.color), smooth(0.35, 0.8, u.y)) : fur, { ...hd, seg: 10, sub: 2, capRings: 2 }); // the neck (a hood's pale throat, dark nape)
  monkeyHead(m, s, hp, hr, hd);
  const bends = canopyWalkerBends(L, by / L);
  // a capuchin's cream hood runs on over the shoulders and down the upper arms to about the elbow
  const arm = hood ? (u, p) => tmp.copy(col(limbC)).lerp(hood, smooth(by * 0.62, by * 0.86, p.y)) : limbC;
  for (const side of [1, -1]) {
    const sh = [L * 0.22, by + L * 0.06, side * L * 0.1], fl = { part: side > 0 ? P.LEG_FL : P.LEG_FR, pivot: sh };
    const el = s.canopyWalkerMotion ? bends[side > 0 ? 0 : 1] : [L * 0.26, by * 0.5, side * L * 0.12];
    m.limb(sh, el, L * 0.065, L * 0.05, arm, fl);
    const fore = s.canopyWalkerMotion ? { ...fl, pivot: el } : fl;
    m.limb(el, [L * 0.3, L * 0.04, side * L * stance], L * 0.05, L * 0.04, limbC, fore);
    if (m.close) monkeyHand(m, [L * 0.315, side * L * stance], side, L, hands, fore, s.thumb ?? 1, 1);
    else m.ell([L * 0.32, L * 0.03, side * L * stance], [L * 0.06, L * 0.03, L * 0.045], hands, { ...fore, lo: true });
    const hip = [-L * 0.26, by, side * L * 0.1], hl = { part: side > 0 ? P.LEG_BL : P.LEG_BR, pivot: hip };
    const kn = s.canopyWalkerMotion ? bends[side > 0 ? 2 : 3] : [-L * 0.16, by * 0.52, side * L * 0.13];
    m.limb(hip, kn, L * 0.08, L * 0.055, limbC, hl);
    const shin = s.canopyWalkerMotion ? { ...hl, pivot: kn } : hl;
    m.limb(kn, [-L * 0.24, L * 0.04, side * L * stance], L * 0.055, L * 0.04, limbC, shin);
    if (m.close) monkeyHand(m, [-L * 0.205, side * L * stance], side, L, hands, shin, 1, 1.15); // (every monkey's foot has its big toe, the spider monkey's too)
    else m.ell([-L * 0.2, L * 0.03, side * L * stance], [L * 0.07, L * 0.03, L * 0.045], hands, { ...shin, lo: true });
  }
  if (s.shortTail) {
    // a short, thin tail arching up and over like a pig's
    // (one tube grown out of the rump, rumpTail: no joints between pieces)
    rumpTail(m, [[-L * 0.3, by + L * 0.08, 0], [-L * 0.37, by + L * 0.15, 0], [-L * 0.43, by + L * 0.24, 0], [-L * 0.5, by + L * 0.22, 0], [-L * 0.54, by + L * 0.12, 0]],
      [L * 0.04, L * 0.03, L * 0.025, L * 0.02, L * 0.012], limbC, { seg: 7, sub: 3, capRings: 2 });
    return;
  }
  if (s.crest) {
    // a langur's long tail hangs down behind in a loose curve, the tip trailing back
    const n = 10, pts = [[-L * 0.26, by + L * 0.05, 0]], rad = [L * 0.05];
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      pts.push([-L * 0.32 - L * 0.22 * t - L * 0.5 * t * t, by + L * 0.04 - by * 0.8 * Math.sin(t * Math.PI * 0.6) / Math.sin(Math.PI * 0.6), 0]); rad.push(L * 0.04 * (1 - t * 0.4));
    }
    rumpTail(m, pts, rad, limbC, { seg: 7, sub: 2, capRings: 2 }); // (one tube grown out of the rump: no joints between pieces)
    return;
  }
  // the tail rises behind in a long arc and curls at the tip
  const pts = [], n = 12, tl = L * (long ? 1.5 : 1.2);
  for (let k = 0; k <= n; k++) {
    const t = k / n, a = t * Math.PI * 1.25;
    pts.push([-L * 0.32 - Math.sin(a * 0.8) * tl * 0.45 + (t > 0.75 ? (t - 0.75) * tl * 0.6 : 0), by + L * 0.05 + (1 - Math.cos(a * 0.8)) * tl * 0.32, 0]);
  }
  // one tube grown out of the rump (rumpTail), the tip in the hands' colour where they're coloured
  const tipC = s.hands ? col(s.hands).clone() : null, tailC = col(limbC).clone(), tc = u => tipC && u.x > 0.62 ? tmp.copy(tailC).lerp(tipC, smooth(0.62, 0.72, u.x)) : tailC;
  rumpTail(m, [[-L * 0.26, by + L * 0.05, 0], ...pts], [L * 0.055, ...pts.map((_, k) => L * 0.045 * (1 - k / n * 0.5))], tc, { seg: 7, sub: 2, capRings: 2 });
}

// Brown-throated three-toed sloth, in its classic pose: hanging under a branch from long arms
// and legs hooked on by curved claws, a shaggy algae-tinged coat, and a small round face with a
// dark stripe through each eye.
function sloth(m, s) {
  const L = s.len, bY = L * 0.95, cy = L * 0.5;
  const shag = u => tmp.copy(col(s.color)).lerp(col('#7a8a52'), hash3(Math.round(u.x * 7), Math.round(u.y * 5), 11) > 0.72 ? 0.35 : 0)
    .multiplyScalar(0.82 + hash3(Math.round(u.x * 14), Math.round(u.y * 8), Math.round(u.z * 8)) * 0.3);
  loftBody(m, { x0: -L * 0.36, x1: L * 0.28, cy0: cy, cy1: cy + L * 0.02, ry0: L * 0.17, ry1: L * 0.15, rz0: L * 0.18, rz1: L * 0.16, sag: -L * 0.05 }, shag);
  const claw = '#e0d8c0', parts = [P.LEG_FL, P.LEG_FR, P.LEG_BL, P.LEG_BR];
  [[L * 0.18, 1, L * 0.36], [L * 0.18, -1, L * 0.36], [-L * 0.26, 1, -L * 0.4], [-L * 0.26, -1, -L * 0.4]].forEach(([x, side, hx], k) => {
    const sh = [x, cy + L * 0.06, side * L * 0.12], o = { part: parts[k], pivot: sh };
    const el = [(x + hx) / 2 + (k < 2 ? L * 0.06 : -L * 0.06), (cy + bY) / 2 + L * 0.02, side * L * 0.15];
    const hand = [hx, bY - L * 0.04, side * L * 0.07];
    m.limb(sh, el, L * 0.07, L * 0.058, shag, o);
    m.limb(el, hand, L * 0.058, L * 0.045, shag, o);
    // three long hooked claws curling over the top of the branch
    for (const t of [-1, 0, 1]) {
      const c0 = [hand[0] + t * L * 0.02, bY + L * 0.06, hand[2]], c1 = [hand[0] + t * L * 0.02 + (k < 2 ? L * 0.04 : -L * 0.04), bY + L * 0.03, hand[2] - side * L * 0.05];
      m.limb(hand, c0, L * 0.014, L * 0.011, claw, { ...o, caps: false });
      m.limb(c0, c1, L * 0.011, L * 0.005, claw, { ...o, caps: false });
    }
  });
  // the head, turned up to look ahead; pale face, dark eye stripes, a little black nose
  const neck = [L * 0.26, cy + L * 0.02, 0], hd = { part: P.HEAD, pivot: neck }, hp = [L * 0.42, cy - L * 0.01, 0], hr = L * 0.145;
  m.limb(neck, hp, L * 0.12, L * 0.1, shag, hd);
  m.ell(hp, [hr, hr * 0.95, hr], shag, hd);
  m.ell([hp[0] + hr * 0.55, hp[1] - hr * 0.05, 0], [hr * 0.5, hr * 0.72, hr * 0.82], s.face, hd);
  for (const side of [1, -1]) {
    m.ell([hp[0] + hr * 0.92, hp[1] + hr * 0.12, side * hr * 0.34], [hr * 0.12, hr * 0.13, hr * 0.36], s.mask, { ...hd, rot: [side * 0.45, 0, 0] });
  }
  eyes(m, hp, hr * 0.98, hr * 0.14, hr * 0.33, hr * 0.085, P.HEAD, neck);
  m.ell([hp[0] + hr * 1.03, hp[1] - hr * 0.25, 0], [hr * 0.14, hr * 0.11, hr * 0.16], '#2a2018', { ...hd, lo: true });
  m.ell([hp[0] + hr * 0.6, hp[1] - hr * 0.72, 0], [hr * 0.35, hr * 0.25, hr * 0.5], shade(s.color, -0.3), hd); // the brown throat
}

export { monkey, orangutan, pangolin, siamang, sloth };
