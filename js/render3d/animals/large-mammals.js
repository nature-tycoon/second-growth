// Capybaras, tapirs, armadillos and hippos.
import { P, SPH_HI, col, eyes, grad, hash3, loftBody, pillarLeg, pinna, pinnaAt, pixelCoat, place, sculpt, shade, smooth, stumpLegs, tmp, tube, YOUNG_STRIPES } from './model-core.js';

// Capybara: a barrel with its rump higher than its shoulders, no neck to speak of, and a huge
// blunt, boxy head with the eyes, ears and nostrils all set high (so it can swim almost hidden).
function capybara(m, s) {
  const L = s.len, H = L * 0.5, leg = L * 0.17, by = leg + H * 0.5;
  const fur = u => tmp.copy(col(s.color)).lerp(col(s.belly), smooth(-0.1, -0.75, u.y))
    .multiplyScalar(0.9 + hash3(Math.round(u.x * 22), Math.round(u.y * 10), Math.round(u.z * 10)) * 0.16);
  loftBody(m, { x0: -L * 0.46, x1: L * 0.3, cy0: by + H * 0.1, cy1: by, ry0: H * 0.56, ry1: H * 0.48, rz0: H * 0.46, rz1: H * 0.42, sag: H * 0.03 }, fur);
  const neck = [L * 0.24, by + H * 0.05, 0], hd = { part: P.HEAD, pivot: neck };
  const face = grad(shade(s.color, -0.05), s.belly, -0.2, 0.5);
  // the head: one long, deep box with rounded edges, carried nose down. Square in profile, with a
  // flat, broad front (the upper lip overhangs the chin a little) and the cheeks deepest at the back.
  // (local x runs from the back of the skull, -a, to the nose, +a; y up; z to the side)
  const a = H * 0.5, b = H * 0.3, tilt = -0.28, hc = [L * 0.4, by + H * 0.06], cs = Math.cos(tilt), sn = Math.sin(tilt);
  const box = d => {
    const x = a * Math.sign(d.x) * Math.abs(d.x) ** 0.4, t = (x / a + 1) / 2;
    let y = b * Math.sign(d.y) * Math.abs(d.y) ** 0.6 * (d.y < 0 ? 1.15 - 0.3 * t : 1 - 0.08 * t);
    const z = H * (0.28 - 0.04 * t) * Math.sign(d.z) * Math.abs(d.z) ** 0.6;
    return [x + (y < 0 ? y * 0.15 * t : 0), y, z];
  };
  const at = ([x, y, z]) => [hc[0] + x * cs - y * sn, hc[1] + x * sn + y * cs, z];
  const dir = (x, y, z) => { const l = Math.hypot(x, y, z); return { x: x / l, y: y / l, z: z / l }; };
  const nose = col(shade(s.color, -0.3)).clone(); // (the dark, broad nose pad is painted on the flat front, flush)
  m.skull = true; // (the whole head rides the skull: model-core Model.add)
  sculpt(m, d => at(box(d)), (d, p) => face(d).lerp(nose, smooth(0.72, 0.9, d.x) * smooth(-0.35, 0.05, d.y)), hd);
  for (const side of [1, -1]) {
    m.ell(at([a * 0.93, b * 0.5, side * H * 0.09]), [H * 0.03, H * 0.028, H * 0.045], '#1a120c', { ...hd, lo: true, rot: [0, 0, tilt] }); // nostrils high on the front
    const eye = at(box(dir(-0.22, 0.6, side * 0.78)).map(v => v * 0.97));
    m.ell(eye, [H * 0.042, H * 0.04, H * 0.03], '#140e0a', { ...hd, lo: true, gloss: 2 }); // small eyes, high and back
    m.eyeSpot = [eye[0], eye[1], Math.abs(eye[2])];
    const ear = at([-a * 0.82, b * 0.92, side * H * 0.15]);
    pinnaAt(m, ear, [H * 0.045, H * 0.075, H * 0.07], [side * -0.3, 0, 0.2], shade(s.color, -0.3), { ...hd, shape: 'round', cup: 0.35, inner: '#9a6a62' }); // little round ears, high and far back
  }
  m.skull = false;
  const lc = shade(s.color, -0.22), r0 = H * 0.17, r1 = H * 0.12;
  stumpLegs(m, [[L * 0.2, H * 0.24, by - H * 0.1, r0, r1, lc], [L * 0.2, -H * 0.24, by - H * 0.1, r0, r1, lc],
    [-L * 0.28, H * 0.26, by, r0 * 1.2, r1, lc], [-L * 0.28, -H * 0.26, by, r0 * 1.2, r1, lc]], '#2a1e16');
}

// Lowland tapir: pear-shaped (heavy rounded rump, narrow shoulders), the head carried low with
// a short drooping trunk, a stiff little mane, white-rimmed ears and a stub of a tail.
// Malayan tapir (saddle): black, with a clean-edged white saddle wrapped round the back half of the
// body from behind the shoulders to the rump; no mane.
function tapir(m, s) {
  const L = s.len, H = s.h, leg = s.leg, by = leg + H * 0.5;
  const hide = grad(shade(s.color, 0.08), s.belly, -0.2, 0.5);
  const white = s.saddle ? grad(s.saddle, shade(s.saddle, -0.12), -0.1, 0.6) : null;
  // the saddle's front edge stands just behind the shoulders, leaning back a little toward the belly
  const body0 = s.saddle ? (u, p) => (p.x < L * 0.1 - (by + H * 0.3 - p.y) * 0.18 ? white(u) : hide(u)) : hide;
  // (stripes: a calf's pale stripes along its back and sides, data/animals.js youngLook; drawn per pixel)
  const body = s.stripes ? pixelCoat('lines', body0, YOUNG_STRIPES, s.stripes, s.stripes, { legs: false }) : body0;
  loftBody(m, { x0: -L * 0.47, x1: L * 0.32, cy0: by + H * 0.08, cy1: by - H * 0.02, ry0: H * 0.6, ry1: H * 0.44, rz0: H * 0.48, rz1: H * 0.35, sag: H * 0.05, fine: !!s.saddle }, body);
  const neck = [L * 0.28, by + H * 0.06, 0], hd = { part: P.HEAD, pivot: neck };
  const hp = [L * 0.48, by - H * 0.08, 0];
  m.limb(neck, [hp[0] - H * 0.12, hp[1] + H * 0.04, 0], H * 0.32, H * 0.25, hide, hd);
  m.skull = true; // (the head rides the skull, the neck and mane before and after it don't: model-core Model.add)
  m.ell(hp, [H * 0.36, H * 0.25, H * 0.2], hide, { ...hd, rot: [0, 0, -0.3] });
  // the trunk: tapering and curling down, pale at the lip
  const t0 = [hp[0] + H * 0.3, hp[1] - H * 0.12, 0], t1 = [t0[0] + H * 0.2, t0[1] - H * 0.1, 0], t2 = [t1[0] + H * 0.06, t1[1] - H * 0.16, 0];
  m.limb(t0, t1, H * 0.1, H * 0.075, shade(s.color, 0.05), hd);
  m.limb(t1, t2, H * 0.075, H * 0.05, shade(s.color, 0.1), hd);
  m.ell([hp[0] + H * 0.18, hp[1] - H * 0.2, 0], [H * 0.16, H * 0.07, H * 0.13], shade(s.belly, 0.25), hd); // pale lips and chin
  m.skull = false;
  if (!s.saddle) m.limb([hp[0] - H * 0.05, hp[1] + H * 0.2, 0], [neck[0] - H * 0.15, neck[1] + H * 0.34, 0], H * 0.07, H * 0.05, shade(s.color, -0.3), hd); // mane
  for (const side of [1, -1]) {
    m.ell([hp[0] + H * 0.08, hp[1] + H * 0.06, side * H * 0.17], [H * 0.04, H * 0.04, H * 0.03], '#0e0c0a', { ...hd, lo: true, gloss: 2, skull: true });
    m.eyeSpot = [hp[0] + H * 0.08, hp[1] + H * 0.06, H * 0.17]; // (eyes)
    pinnaAt(m, [hp[0] - H * 0.14, hp[1] + H * 0.3, side * H * 0.14], [H * 0.04, H * 0.13, H * 0.09], [side * -0.35, 0, 0.3], shade(s.color, -0.1), { ...hd, shape: 'round', rim: s.rim, tip: s.rim, tipAt: 0.9 });
  }
  const lc = shade(s.color, -0.1), r0 = H * 0.19, r1 = H * 0.13;
  stumpLegs(m, [[L * 0.22, H * 0.2, by - H * 0.05, r0, r1, lc], [L * 0.22, -H * 0.2, by - H * 0.05, r0, r1, lc],
    [-L * 0.28, H * 0.24, by, r0 * 1.25, r1, lc], [-L * 0.28, -H * 0.24, by, r0 * 1.25, r1, lc]], '#1a1614');
  m.ell([-L * 0.48, by + H * 0.2, 0], [H * 0.07, H * 0.09, H * 0.06], s.saddle || s.color, { part: P.TAIL, pivot: [-L * 0.46, by + H * 0.2, 0], lo: true });
}

// Nine-banded armadillo (from Commons photos): a long, high-domed carapace whose edge hangs down
// over short legs nearly to the ground: a scapular shield over the shoulders and a pelvic shield over
// the hips, both covered in small pale-edged scutes, with eight to ten narrow bands across the middle
// between them; a long, narrow head tapering to a pointed snout, a small armoured shield on top, tall
// upright ears set close behind it, tiny eyes; a long armoured tail tapering to a point, ringed with
// scutes; the soft belly and legs grey-pink. The shell and its bands are one sculpted surface, the
// bands drawn per pixel (coatRings), so it costs no more than the old dome.
function armadillo(m, s) {
  const L = s.len, edge = L * 0.095, top = L * 0.32, Rx = L * 0.34, Rz = L * 0.2, cx = -L * 0.02;
  const shellC = col(s.color).clone(), pale = col(shade(s.belly, -0.02)).clone(), skin = col('#b39c8c').clone(), out = col('#000').clone();
  // the shell: an oval dome over a skirt that falls straight down at the sides, the soft belly drawn
  // in under it; the shields mottled with pale scutes, the skirt's rim pale
  const shellPaint = u => {
    if (u.y < -0.12) return out.copy(skin).lerp(pale, 0.35);
    const scute = hash3(Math.round(u.x * 15), Math.round(u.y * 7), Math.round(u.z * 8));
    out.copy(shellC).multiplyScalar(0.9 + scute * 0.18).lerp(pale, 0.35 * smooth(0.18, 0.02, u.y));
    return out;
  };
  const shell = pixelCoat('rings', shellPaint, [29, 0.16, 0, 0.36, 0.665, 2, -0.08, 2], shade(s.color, -0.4)); // (nine bands across the middle; none on the belly)
  sculpt(m, d => {
    const up = d.y > 0, sx = d.x * (d.x > 0 ? Rx * 0.94 : Rx), pull = up ? 1 : 1 - 0.18 * Math.min(1, -d.y * 3);
    const y = up ? edge + d.y * top * (1 - 0.06 * d.x) : edge + d.y * L * 0.035;
    return [cx + sx * pull, y, d.z * Rz * pull * (up ? 1 + 0.08 * (1 - d.y) : 1)];
  }, shell, {}, SPH_HI);
  // the head: long and narrow, pointing down and forward, the shield on top the shell's colour
  const neck = [L * 0.27, L * 0.18, 0], hd = { part: P.HEAD, pivot: neck };
  const headPaint = u => out.copy(skin).lerp(shellC, smooth(0.15, 0.55, -u.y) * smooth(0.55, 0.1, u.x)).multiplyScalar(0.94 + hash3(Math.round(u.x * 9), Math.round(u.y * 4), Math.round(u.z * 4)) * 0.1);
  tube(m, [[L * 0.24, L * 0.19, 0], [L * 0.35, L * 0.175, 0], [L * 0.43, L * 0.145, 0], [L * 0.51, L * 0.1, 0], [L * 0.575, L * 0.065, 0]],
    [[L * 0.075, L * 0.07], [L * 0.07, L * 0.064], [L * 0.055, L * 0.047], [L * 0.03, L * 0.027], [L * 0.013, L * 0.013]], headPaint, { ...hd, sub: 3, seg: 10, capRings: 2, up: [0, -1, 0] }); // (the tube's seam underneath: u.y is 1 there)
  m.ell([L * 0.578, L * 0.064, 0], [L * 0.009, L * 0.013, L * 0.014], '#5a4642', { ...hd, lo: true, gloss: 1 }); // (the small, blunt nose pad)
  eyes(m, [L * 0.41, L * 0.17, 0], 0, 0, L * 0.047, L * 0.011, P.HEAD, neck);
  for (const side of [1, -1]) pinna(m, [L * 0.355, L * 0.215, side * L * 0.035], [L * 0.33, L * 0.33, side * L * 0.07], L * 0.068, shade(s.color, 0.02), { ...hd, shape: 'point', inner: '#c4a89a', cup: 0.45, out: 0.35 }); // (tall, upright, close together)
  // the tail: long and armoured, ringed with scutes, tapering to a point, held low
  const base = [-L * 0.3, L * 0.16, 0], to = { part: P.TAIL, pivot: [-L * 0.34, L * 0.15, 0] };
  tube(m, [base, [-L * 0.38, L * 0.14, 0], [-L * 0.6, L * 0.1, 0], [-L * 0.84, L * 0.06, 0], [-L * 1.02, L * 0.035, 0]],
    [L * 0.07, L * 0.058, L * 0.036, L * 0.018, L * 0.005], pixelCoat('rings', u => out.copy(shellC).multiplyScalar(0.96 - 0.08 * u.y), [15, 0.14, 0, 0.12, 1.01, 2, -2, 0], shade(s.color, -0.3)), { ...to, sub: 3, seg: 7, capRings: 2, up: [0, -1, 0] });
  // short, stout legs, mostly under the skirt, with long claws on the forefeet (close up only)
  for (const [x, side, part] of [[L * 0.15, 1, P.LEG_FL], [L * 0.15, -1, P.LEG_FR], [-L * 0.16, 1, P.LEG_BL], [-L * 0.16, -1, P.LEG_BR]]) {
    const hip = [x, L * 0.13, side * L * 0.1], foot = [x + L * 0.015, L * 0.025, side * L * 0.11], lo = { part, pivot: hip };
    tube(m, [hip, [x, L * 0.07, side * L * 0.11], foot], [L * 0.055, L * 0.04, L * 0.032], skin, { ...lo, sub: 2, seg: 7, capRings: 2 });
    if (m.close) for (const t of [-1, 0, 1]) m.limb([foot[0] + L * 0.02, L * 0.015, foot[2] + t * L * 0.013], [foot[0] + L * (x > 0 ? 0.05 : 0.035), L * 0.004, foot[2] + t * L * 0.016], L * 0.005, L * 0.002, '#4a3e36', { ...lo, caps: false, seg: 4 });
  }
}

// Hippo: a huge grey barrel slung low on stumpy legs, and a head that is mostly muzzle: a wide,
// flared box with the nostrils, eyes and little ears all set on top so it can lie almost
// hidden in the water. Pinkish skin around the eyes, the mouth and underneath.
function hippo(m, s) {
  // (model-pass-2 s2: the barrel drawn a quarter longer than the sprite's len and a little shallower,
  // belly kept, so it reads long and low as in side-on photos; the old one stood nearly as deep as long.
  // The head, legs and tail move with it: L is the drawn length, as the rhino's)
  const L = s.len * 1.25, H = s.h, leg = s.leg, by = leg + H * 0.5;
  const pink = col(s.belly), grey = col(s.color);
  const hide = u => tmp.copy(grey).lerp(pink, smooth(-0.35, -0.85, u.y) * 0.75)
    .multiplyScalar(0.94 + hash3(Math.round(u.x * 16), Math.round(u.y * 8), Math.round(u.z * 8)) * 0.1);
  loftBody(m, { x0: -L * 0.48, x1: L * 0.34, cy0: by + H * 0.01, cy1: by - H * 0.02, ry0: H * 0.6, ry1: H * 0.57, rz0: H * 0.6, rz1: H * 0.58, sag: H * 0.03, fine: true }, hide);
  const neck = [L * 0.27, by + H * 0.08, 0], hd = { part: P.HEAD, pivot: neck };
  const face = u => tmp.copy(grey).lerp(pink, smooth(-0.1, -0.8, u.y) * 0.8);
  m.limb(neck, [L * 0.4, by + H * 0.05, 0], H * 0.5, H * 0.42, face, hd);                                      // thick neck
  m.skull = true; // (the rest of the head rides the skull: model-core Model.add)
  m.ell([L * 0.45, by + H * 0.12, 0], [H * 0.36, H * 0.34, H * 0.36], face, hd);                               // skull
  m.ell([L * 0.62, by - H * 0.02, 0], [H * 0.34, H * 0.3, H * 0.44], face, hd);                                // the broad, flared muzzle
  m.ell([L * 0.6, by - H * 0.26, 0], [H * 0.32, H * 0.14, H * 0.38], shade(s.belly, -0.08), hd);              // heavy lower jaw
  m.limb([L * 0.53, by - H * 0.14, H * 0.36], [L * 0.53, by - H * 0.14, -H * 0.36], H * 0.1, H * 0.1, shade(s.belly, -0.2), { ...hd, caps: false }); // the long mouth line
  for (const side of [1, -1]) {
    const z = side * H * 0.15;
    m.ell([L * 0.7, by + H * 0.22, z], [H * 0.09, H * 0.08, H * 0.1], face, hd);                              // nostril bumps
    m.ell([L * 0.74, by + H * 0.27, z], [H * 0.035, H * 0.025, H * 0.045], '#2a1c1c', { ...hd, lo: true });
    m.ell([L * 0.47, by + H * 0.4, side * H * 0.22], [H * 0.1, H * 0.09, H * 0.09], face, hd);                // eye turrets
    m.ell([L * 0.5, by + H * 0.42, side * H * 0.27], [H * 0.055, H * 0.05, H * 0.035], pink, { ...hd, lo: true });
    m.ell([L * 0.51, by + H * 0.43, side * H * 0.29], [H * 0.03, H * 0.03, H * 0.02], '#140c0a', { ...hd, lo: true, gloss: 2 });
    m.eyeAt = [L * 0.51, by + H * 0.43, H * 0.29]; m.eyePivot = neck;
    pinnaAt(m, [L * 0.39, by + H * 0.48, side * H * 0.2], [H * 0.04, H * 0.08, H * 0.05], [side * -0.4, 0, 0.3], shade(s.color, -0.2), { ...hd, shape: 'round', cup: 0.35 }); // little ears
    // the lower tusk: rooted in the heavy jaw near its front corner, rising out through the lip
    // just behind the muzzle's front, its tip showing against the upper lip (model-pass-3 s3; Cole: "the
    // hippo's tusks float": it had hung in the air off the lip's corner)
    tube(m, [[L * 0.668, by - H * 0.27, side * H * 0.21], [L * 0.69, by - H * 0.19, side * H * 0.265], [L * 0.706, by - H * 0.11, side * H * 0.3]], [H * 0.045, H * 0.036, H * 0.014], '#ece4d4', { ...hd, sub: 2, seg: 6, capRings: 1, hard: true });
  }
  m.skull = false;
  // short pillar legs (pillarLeg; model-pass-3 s3, Cole: "tube legs"): thick at the top, a plain wrist or
  // ankle, a broad round foot with four short toes, each with a nail (close up only: a pixel or two at play zoom); the hind ones set back under the rump
  const lc = (u, p) => tmp.copy(grey).lerp(pink, 0.18 * smooth(leg * 0.9, 0, p.y)).multiplyScalar(0.96), nail = shade(s.color, -0.12); // (the flank's grey, a little pink toward the feet)
  for (const [x, z, top, r0, part] of [[L * 0.2, H * 0.29, by - H * 0.1, H * 0.26, P.LEG_FL], [L * 0.2, -H * 0.29, by - H * 0.1, H * 0.26, P.LEG_FR],
    [-L * 0.32, H * 0.3, by - H * 0.05, H * 0.28, P.LEG_BL], [-L * 0.32, -H * 0.3, by - H * 0.05, H * 0.28, P.LEG_BR]]) {
    const hind = part >= P.LEG_BL, o = { part, pivot: [x, top, z] };
    const f = pillarLeg(m, x, z, top, leg, r0, H * 0.2, hind, lc, o, { thigh: 1.05, ankle: 0.97, foot: 1.1, wrist: 0.24, hock: 0.3, seg: 8, sub: 1, capRings: 1 });
    if (m.close) for (const t of [-0.75, -0.25, 0.25, 0.75]) m.ell([f.foot[0] + Math.cos(t) * f.r * 0.9, f.r * 0.2, z + Math.sin(t) * f.r * 0.9], [f.r * 0.1, f.r * 0.14, f.r * 0.16], nail, { ...o, lo: true, rot: [0, -t, 0] });
  }
  const tb = [-L * 0.47, by + H * 0.2, 0];
  m.ell([-L * 0.51, by + H * 0.02, 0], [H * 0.05, H * 0.16, H * 0.08], s.color, { part: P.TAIL, pivot: tb, rot: [0, 0, -0.3] }); // short flattened tail
}

export { armadillo, capybara, hippo, tapir };
