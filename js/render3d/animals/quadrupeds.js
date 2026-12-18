// Quadruped proportions and specialist big-mammal model builders.
import { P, SPH, SPH_HI, SPH_XL, cloudCoat, col, ellHi, felineSpots, flat, grad, hash3, horseFrame, jaguarCoat, locks, onProfile, pinna, pinnaAt, pillarLeg, pixelCoat, place, crest, rumpTail, sculpt, shade, smooth, solid, surfacePatch, surfaceStrip, tmp, tube, YOUNG_STRIPES } from './model-core.js';

// White-nosed coati (sprite coati) and Virginia opossum (sprite opossum), on the raccoon's shaped head
// (model-pass-2 s6; they had a snout tube stuck on a ball): one sculpted head running out into a
// muzzle, everything on it painted (model-pass-3 s4, Cole: both snouts far too long, the coati's thin
// and upturned: shorter and fuller). The coati: a full snout, the nose gently tipped up (faceDrop), dark brown with white marks above and below the eye, a white band round the muzzle
// behind the dark nose and a pale chin and throat; small round pale-rimmed ears; a long, faintly ringed
// tail held up. The opossum: a pointed white face (s4: shorter), a grey crown and a soft dark ring round each
// black eye, a pink nose; thin, bare black ears with pale tips; grizzled grey with dark legs and pale
// toes; a bare tail, dark at the root and pinkish-white beyond.
function longSnoutedMammal(s) {
  const L = s.len, coati = !!s.coati, H = L * (coati ? 0.37 : 0.4), leg = L * (coati ? 0.23 : 0.18), by = leg + H * 0.5;
  const hp = [L * (coati ? 0.47 : 0.48), by + H * (coati ? 0.12 : 0.15)], hr = [H * 0.3, H * (coati ? 0.26 : 0.25), H * (coati ? 0.27 : 0.26)], snout = H * (coati ? 0.3 : 0.29); // (model-pass-3 s4, Cole: both far too long; were 0.42 and 0.4)
  const eyeFwd = coati ? 0.55 : 0.6, ey = 0.26, er = H * (coati ? 0.044 : 0.046);
  const fur = col(s.color).clone(), dark = col(s.dark).clone(), pale = col(coati ? '#e8e0cc' : '#f0ece6').clone(), belly = col(s.belly).clone(), out = col('#000').clone();
  const blob = (qx, a, x0, a0, kx, ka) => Math.exp(-(((qx - x0) / kx) ** 2 + ((a - a0) / ka) ** 2));
  const face = (u, p) => {
    const qx = (p.x - hp[0]) / hr[0], a = Math.atan2(Math.abs(u.z), u.y), ea = Math.atan2(0.78, ey); // (a: round the head from the top; ea: the eye's)
    const neck = smooth(-0.35, -0.85, qx); // (the coat comes up the neck to behind the ears: no pale collar)
    if (coati) {
      out.copy(fur).lerp(dark, 0.75 * smooth(0.1, 0.9, qx) * (1 - neck)); // (the face darkening forward onto the snout)
      out.lerp(pale, 0.85 * Math.max(blob(qx, a, eyeFwd - 0.05, ea - 0.42, 0.28, 0.2), blob(qx, a, eyeFwd + 0.05, ea + 0.42, 0.32, 0.18), blob(qx, a, eyeFwd - 0.5, ea - 0.05, 0.18, 0.2) * 0.7)); // (white above, below and behind the eye)
      out.lerp(pale, 0.6 * smooth(1.2, 1.45, qx) * smooth(1.85, 1.62, qx) * smooth(0.3, 0.95, a)); // (the white band round the muzzle behind the nose, the bridge left dark)
      return out.lerp(belly.clone().lerp(pale, 0.4), smooth(1.9, 2.3, a) * (1 - 0.3 * neck)); // (the chin and throat pale)
    }
    out.copy(pale).lerp(fur, 0.8 * smooth(0.5, 0.15, a) * smooth(0.6, -0.1, qx)); // (a grey crown running back from between the eyes)
    out.lerp(dark, 0.85 * blob(qx, a, eyeFwd - 0.05, ea, 0.5, 0.36)); // (a soft dark patch round the eye)
    return out.lerp(fur, neck * smooth(2.3, 1.7, a));
  };
  return {
    H, leg, wide: 0.9, hip: 0.08, haunch: 1.07, legR0: H * 0.17, legR1: H * 0.085,
    smoothLegs: true, paws: true, legColor: s.dark, neckR: H * 0.24,
    coat: base => (u, p) => tmp.copy(base(u)).multiplyScalar(0.9 + hash3(Math.round(p.x / H * 24), Math.round(p.y / H * 22), Math.round(p.z / H * 22)) * 0.2), // (grizzled)
    head: hp, headR: hr, snout, muzzleDepth: coati ? 0.5 : 0.47, muzzleWidth: coati ? 0.5 : 0.45, muzzleTaper: coati ? 0.75 : 1.05, muzzleBlend: coati ? 0.55 : 0.5, // (s4: a fuller muzzle, the coati's hardly narrowing to its nose)
     bridge: 0.85,
    cheeks: 0.1, crown: 0.04, skullUnder: 0.8, jawDepth: 0.85, headPaint: face,
    noseColor: coati ? '#1e1612' : '#d39a96', noseSize: coati ? 0.74 : 0.7,
    ...(coati ? { faceDrop: { ang: -0.07, at: 1.3, to: hp[0] + hr[0] * 0.78 + snout * 1.3, ramp: 1 } } : {}), // (the coati's nose only gently tipped up; s4, was -0.16)
    eyeR: er, eyeFwd, eyeUp: ey, eyeOut: 0.78, eyeColor: coati ? '#1c120c' : '#0a0807', headSeg: [18, 15],
    ears: 'round', ear: H * (coati ? 0.17 : 0.24), earWidth: coati ? 1.15 : 0.95, earUp: 0.72, earSide: 0.6, earFwd: -0.3, earTurn: 0.35, earCup: coati ? 0.35 : 0.3,
    earColor: coati ? shade(s.color, -0.15) : '#2a2524', earInner: coati ? '#b39a80' : '#3b3130', ...(coati ? { earRim: '#e2d8c4' } : { earTip: '#e6d9d2', earTipAt: 0.72 }),
    face: (m, hp, hr, hd, sn) => {
      eyeGlints(m, hd, er);
      const nx = sn[0] + snout * 1.1;
      if (!coati && m.close) whiskers(m, hd, H, nx, sn, '#ece6dc', 1.35, 3); // (an opossum's long pale whiskers, close up only; a coati's are short and dark, not drawn)
      mouthLine(m, hd, H, nx, sn, coati ? '#241c17' : '#8a6c68');
    },
    tail: (m, b) => {
      const base = [-L * 0.4, b.by + H * 0.1, 0], o = { sub: 6, seg: 12, capRings: 3 };
      if (coati) rumpTail(m, [base, [-L * 0.59, b.by + H * 0.42, 0], [-L * 0.68, b.by + H * 1.02, 0], [-L * 0.83, b.by + H * 1.26, 0]],
        [H * 0.12, H * 0.11, H * 0.085, H * 0.05], pixelCoat('rings', solid(s.color), [4.5, 0.19, 0, 0.08, 2, 2, -2, 0], s.dark), o); // (coatRings)
      else rumpTail(m, [base, [-L * 0.59, b.by - H * 0.28, 0], [-L * 0.78, b.by - H * 0.42, 0], [-L * 0.98, b.by - H * 0.18, 0]],
        [H * 0.08, H * 0.055, H * 0.034, H * 0.012], u => out.copy(dark).lerp(col('#d6bcb2'), smooth(-0.55, -0.2, u.x)), { ...o, seg: 8 }); // (bare: dark at the root, pinkish-white beyond)
    },
  };
}

function civet(s) {
  const L = s.len, H = L * 0.3, leg = L * 0.15, by = leg + H * 0.5, dk = col(s.dark);
  const hp = [L * 0.5, by + H * 0.22], hr = [H * 0.4, H * 0.34, H * 0.34], snout = H * 0.37, eyeFwd = 0.5, ey = 0.3;
  const fur = col(s.color).clone(), mask = col(s.dark).clone(), pale = col('#e4ded2').clone(), out = col('#000').clone();
  const blob = (qx, a, x0, a0, kx, ka) => Math.exp(-(((qx - x0) / kx) ** 2 + ((a - a0) / ka) ** 2));
  // the face: a dark mask from the forehead down over the eyes and the whole muzzle, a pale patch
  // under each eye and a pale spot over it, a pale smudge on the muzzle's side; soft-edged, fur not paint
  const face = (u, p) => {
    const qx = (p.x - hp[0]) / hr[0], a = Math.atan2(Math.abs(u.z), u.y), ea = Math.atan2(0.76, ey);
    out.copy(fur).multiplyScalar(0.92 + hash3(Math.round(p.x / H * 24), Math.round(p.y / H * 22), Math.round(p.z / H * 22)) * 0.14);
    out.lerp(mask, 0.95 * smooth(-0.4, 0.15, qx) * smooth(2.5, 2.1, a)); // (the mask, the throat left grey)
    const spots = Math.max(blob(qx, a, eyeFwd + 0.05, ea + 0.42, 0.34, 0.19), blob(qx, a, eyeFwd - 0.1, ea - 0.44, 0.24, 0.16) * 0.9, blob(qx, a, eyeFwd + 1.05, ea + 0.15, 0.28, 0.22) * 0.65);
    return out.lerp(pale, Math.min(1, 1.2 * spots));
  };
  return {
    H, leg, wide: 0.92, hip: 0.04, shoulder: 0.0, chest: 0.95, legR0: H * 0.19, legR1: H * 0.09, legColor: s.dark, neckR: H * 0.3, paws: true, fine: true,
    coat: base => u => {
      const c = tmp.copy(base(u)).multiplyScalar(0.9 + hash3(Math.round(u.x * 26), Math.round(u.y * 12), Math.round(u.z * 12)) * 0.16);
      const a = Math.abs(Math.atan2(u.z, u.y));
      if (u.x > -0.85 && u.x < 0.75) {
        if (a < 0.1 || Math.abs(a - 0.42) < 0.07) return c.lerp(dk, 0.55);                                      // dorsal stripes
        for (const r of [0.85, 1.2, 1.55]) { const q = u.x * 13 + r * 1.7, i = Math.floor(q); if (Math.abs(a - r - (hash3(i, r, 1) - 0.5) * 0.12) < 0.1 && Math.abs(q - i - 0.5) < 0.28 && hash3(i, r, 4) > 0.2) return c.lerp(dk, 0.42); } // rows of smudgy spots
      }
      return c;
    },
    // (model-pass-2 s6: the raccoon's shaped head, the mask painted soft where a dark ball sat over the
    // eyes and pale ellipsoids were stuck on above and below them)
    head: hp, headR: hr, snout, muzzleDepth: 0.44, muzzleWidth: 0.42, muzzleTaper: 1.1, muzzleBlend: 0.45, bridge: 0.8,
    cheeks: 0.1, crown: 0.05, skullUnder: 0.8, jawDepth: 0.85, headPaint: face, noseColor: '#2a1d1b', noseSize: 0.66,
    eyeR: H * 0.06, eyeFwd, eyeUp: ey, eyeOut: 0.76, eyeColor: '#1a100b', headSeg: [18, 15],
    ears: 'point', ear: H * 0.26, earOut: 0.3, earW: 0.5, earBack: 0.15, earColor: s.dark,
    face: (m, hp, hr, hd, sn) => {
      eyeGlints(m, hd, H * 0.06);
      const nx = sn[0] + snout * 1.1;
      if (m.close) whiskers(m, hd, H, nx, sn, '#e2ddd2', 1.4, 3); // (long pale whiskers, close up only)
      mouthLine(m, hd, H, nx, sn, '#141210');
    },
    tail: (m, b) => {
      const base = [-L * 0.42, b.by, 0], o = { part: P.TAIL, pivot: base };
      const p1 = [-L * 0.72, b.by - H * 0.42, 0], p2 = [-L * 1.05, b.by - H * 0.62, 0], p3 = [-L * 1.32, b.by - H * 0.45, 0];
      rumpTail(m, [base, p1, p2, p3], [H * 0.17, H * 0.15, H * 0.12, H * 0.07], u => tmp.copy(dk).multiplyScalar(1.1 + u.y * 0.25), { seg: 8, sub: 3 });
    },
  };
}

// Cattle and bison (buffalo kind with `horns`), fitted to Commons photos (weald-fixes s3). The sprite's
// len, h and leg feed the simulation (grazing, stride, carcass), so the drawn build is set here: a trunk
// about 1.1 times as long as the animal is tall, a level back, slim cannons over small cloven hooves and
// ears held out sideways under the horns.
//   horns 'sweep'  English longhorn: thick cream horns out sideways from the poll, then down round the
//                  face, the tips turning in at or below the jaw; `finch`, the white stripe along the
//                  spine and under the belly; `brindle`, dark streaks running down the flanks
//   horns 'lyre'   Tauros (the aurochs' look): long-legged and lean, horns out, forward, then up and in;
//                  `eel`, a pale stripe down the back; `muzzle`, the muzzle's tip and a ring round the mouth pale
//   horns 'short'  European bison: the back rising in one line to a tall hump over the forelegs and
//                  falling steeply in front into a low neck, narrow low hindquarters, the head carried
//                  low; short dark hooks, a shaggy dark front half and beard (`mane`)
//   horns 'zebu'   Brahman (zebu): long-legged, a rounded hump over the shoulders (`lump`), loose skin
//                  hanging in a dewlap from the throat to the brisket (`dewlap`), long ears hanging down
//                  (`earDrop`), short horns out from the poll and curving up; `cape`, a bull's darker grey
//                  over the neck, hump and shoulders and on the thighs
// A cow's head for horseHead (rows as WILDEBEEST_HEAD's: [t, top behind the face's front line, depth,
// half-width across the top, across the bottom], shares of the head's length), from a Commons profile
// of a Tauros cow (File:Aurochs in Milovice 6.jpg) and head-on Brahman and longhorn photos (model-pass-2
// s7): the poll the highest point, a broad flat forehead widest at the eyes a third of the way down,
// a deep jowl and lower jaw under them, a long, nearly straight face narrowing to the middle, then a
// deep, square muzzle widening a little again to a broad nose. roman: the face bowed forward between
// the eyes and the nose (a zebu's convex profile), a share of the length. Model-pass-3 s5 (Cole: "a droid
// from Star Wars ... scary instead of cute"): head on it is a soft triangle, a broad poll and forehead
// between the horns, widest at the eyes, tapering with no waist to a broad, rounded muzzle; the
// cross-section rounder (cattleSquare) and the muzzle's end rounded off (horseTip).
function cattleHead(roman = 0) {
  return [
    [0.00, 0.05, 0.2, 0.2, 0.12], [0.07, 0.0, 0.36, 0.26, 0.15], [0.17, 0.0, 0.49, 0.29, 0.19], [0.3, 0.0, 0.55, 0.3, 0.205],
    [0.42, 0.006, 0.52, 0.268, 0.195], [0.54, 0.01, 0.47, 0.238, 0.18], [0.66, 0.01, 0.4, 0.214, 0.172], [0.78, 0.006, 0.33, 0.2, 0.17],
    [0.88, 0.002, 0.29, 0.198, 0.172], [0.95, 0.006, 0.275, 0.19, 0.166], [1.0, 0.03, 0.25, 0.168, 0.15],
  ].map(([t, top, ...r]) => [t, top - roman * Math.max(0, Math.sin(Math.PI * (t - 0.3) / 0.62)) * (t > 0.3 && t < 0.92 ? 1 : 0), ...r]);
}

// the withers' height on a cow, a share of the trunk's depth over its middle: the neck's top leaves the back there
const NECK_TOP = 0.56;
// A Cape buffalo's head (model-pass-3 s8): the cow's, broader across (most toward the wide, wet muzzle) and a
// little deeper.
function buffaloHead() {
  return cattleHead(0).map(([t, top, d, wt, wb]) => [t, top, d * 1.05, wt * 1.18, wb * (1.12 + 0.22 * smooth(0.55, 0.95, t))]);
}

// how square a cow's head is in cross-section (horseHead's horseSquare): rounder than a horse's, no flat planes
const CATTLE_SQUARE = 2.15;
// how far out from the face's middle a head row's surface is at (t, b), shares of Lh (horseHead's ring, rows linear between)
function headSurfZ(prof, t, b, sq) {
  let k = 0; while (k < prof.length - 2 && t > prof[k + 1][0]) k++;
  const a = prof[k], c = prof[k + 1], f = (t - a[0]) / (c[0] - a[0]), [top, depth, wt, wb] = [1, 2, 3, 4].map(i => a[i] + (c[i] - a[i]) * f);
  const hh = depth / 2, ev = Math.min(1, Math.abs((top + hh - b) / hh)), cs = Math.sign(top + hh - b) * ev ** (sq / 2), sn = Math.sqrt(1 - cs * cs);
  return sn ** (2 / sq) * (wb + (wt - wb) * smooth(-0.9, 0.7, cs));
}

// A cow's head on its frame F (horseFrame with a cattleHead profile; model-pass-2 s7, model-pass-3 s5): the
// loft, a skull for the eyes, ears and carcass, the painted face (coat, the muzzle's mbase, a Tauros' pale
// ring) and the nostrils. Shared by the cattle and the Cape buffalo (model-pass-3 s8), whose builders place
// the frame, the horns and the ears' tips. o.ear: where the ears' roots sit on the frame [t, b, z].
function cowHead(s, H, F, coat, mbase, ring, o = {}) {
  // (big soft eyes on the side of the head, standing out at its widest, set wide, as a cow's are head on;
  // sunk a little into the head's surface there: headSurfZ)
  const at = F.at, Lh = F.Lh, eyeR = o.eyeR ?? Math.max(0.6, H * 0.054), eyeAt = at(0.35, 0.17, headSurfZ(F.profile, 0.35, 0.17, CATTLE_SQUARE) - eyeR * 0.25 / Lh);
  const hR = [H * 0.24, H * 0.22, H * 0.18], hP = [eyeAt[0] - hR[0] * 0.42, eyeAt[1] - hR[1] * 0.28]; // (a skull for the eyes, the neck and the carcass)
  const ear = at(...(o.ear || (s.earDrop ? [0.12, 0.25, 0.24] : [0.18, 0.34, 0.23]))), hcoat = coat(grad(s.color, s.belly || s.color, -0.3, 0.5)), c = col(s.color).clone();
  const pad = col(ring ? '#4a3e38' : '#2a211c').clone(), fu = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } };
  const headPaint = (u, p) => {
    const [t, b, z] = F.local(p);
    fu.set(u.x, Math.max(-0.6, Math.min(u.y, 0.35)), u.z); // (the face the coat's colour: a back stripe stays off it, a longhorn's finching ran down it as a blaze; nor the finching under the belly, on the neck's underside a white throat)
    c.copy(hcoat(fu, p)).lerp(mbase, smooth(0.68, 0.84, t) * 0.8); // (the muzzle a little paler)
    // a Tauros' pale ring round the mouth and white tip, the bridge staying dark
    if (ring) c.lerp(ring, Math.max(smooth(0.8, 0.9, t) * smooth(0.13, 0.2, b), smooth(0.92, 0.97, t)) * 0.9);
    // the broad, bare nose pad over the front of the muzzle, between and above the nostrils
    return c.lerp(pad, smooth(0.93, 0.97, t) * smooth(0.21, 0.16, b) * smooth(0.15, 0.1, Math.abs(z)) * 0.95);
  };
  return {
    head: hP, headR: hR, snout: H * 0.04, nose: false, horse: F, horseTip: 0.13, horseChin: 0.05, horseSquare: CATTLE_SQUARE, headPaint, eyeR, eyeOut: eyeAt[2] / hR[2],
    // (the ears' roots behind and below the horns at the back of the skull, about level with the eyes; where the tips go stays the breed's)
    earFwd: (ear[0] - hP[0]) / hR[0], earUp: (ear[1] - hP[1]) / hR[1], earSide: ear[2] / hR[2],
    // (a cow's ear a broad leaf, narrow at the root, its hollow pale-haired; a zebu's long hanging ones are earDrop's)
    ...(s.earDrop ? {} : { ear: H * 0.25, earW: 0.46, earShape: 'deer', earInner: col(s.color).clone().lerp(col('#e8dccb'), 0.45) }),
    face: (m, hp, hr, hd) => {
      // nostrils at the nose pad's upper corners, sunk so only their face shows
      for (const side of [1, -1]) m.ell(at(0.975, 0.1, side * (o.nostril ?? 0.085)), [Lh * 0.022, Lh * 0.04, Lh * 0.026], '#0c0908', { ...hd, lo: true, rot: [0, side * 0.5, F.ang + 0.3] });
      m.noseAt = at(1.0, 0.12).slice(0, 2); m.browAt = at(0.2, -0.01).slice(0, 2); // (review tools)
    },
  };
}

function cattle(s, L, H0, leg0, by0) {
  const kind = s.horns, bison = kind === 'short', lyre = kind === 'lyre', zebu = kind === 'zebu';
  // (the drawn depth and leg: the old build was as tall as it was long, a box on posts)
  const H = H0 * (bison ? 0.92 : lyre ? 0.78 : zebu ? 0.8 : 0.85), leg = leg0 * (bison ? 0.87 : lyre ? 0.86 : zebu ? 0.95 : 0.87), by = leg + H * 0.5;
  const cape = s.cape && col(s.cape).clone();
  const stripe = s.finch || s.eel, dk = col(s.dark).clone(), br = s.brindle && col(s.brindle).clone();
  const coat = base => (u, p) => {
    const c = tmp.copy(base(u, p)).multiplyScalar(0.94 + hash3(Math.round(p.x * 1.4), Math.round(p.y * 1.4), Math.round(p.z * 1.4)) * 0.12);
    // brindle: soft dark streaks running down the flanks, wavering, fading out over the back and belly
    if (br && Math.abs(u.y) < 0.75) c.lerp(br, 0.32 * smooth(0.35, 0.9, Math.sin(p.x * 2.3 + Math.sin(p.y * 0.7 + p.x * 0.45) * 1.8 + hash3(Math.round(p.x * 1.1), Math.round(p.y * 0.4), 1) * 2.4)) * (0.5 + 0.5 * hash3(Math.round(p.x * 0.5), 5, 2)) * smooth(0.75, 0.4, Math.abs(u.y)));
    // (the pale stripe along the spine, a longhorn's finching wider over the hips and tail head)
    const sw = s.finch ? 0.2 + 0.12 * smooth(-0.2, -0.75, u.x) : 0.12;
    if (stripe && u.y > 0.4 && u.x > -0.9) c.lerp(col(stripe), smooth(sw + 0.08, sw - 0.04, Math.abs(u.z)) * smooth(0.4, 0.62, u.y) * 0.95);
    if (s.finch && u.y < -0.62 && Math.abs(u.x) < 0.6) c.lerp(col(s.finch), smooth(-0.62, -0.82, u.y) * smooth(0.6, 0.35, Math.abs(u.x)) * 0.85); // (and under the belly)
    if (bison) c.lerp(col(s.mane || s.dark), smooth(0.1, 0.45, u.x + 0.1 * u.y) * 0.8); // (the shaggy front half)
    // a zebu bull's cape: darker grey over the hump and shoulders, down the upper arm, and soft over the thighs; the barrel and belly pale
    if (cape) c.lerp(cape, Math.max(smooth(0.05, 0.45, u.x) * smooth(-0.6, 0.05, u.y), 0.55 * smooth(-0.5, -0.8, u.x) * smooth(-0.6, 0, u.y)) * 0.95);
    return c;
  };
  const horn = s.hornColor || (bison ? '#1e1a16' : '#e8dcc0'), tipC = bison ? '#0e0c0a' : '#3a3026';
  const head = bison ? [L * 0.54, by + H * 0.14] : [L * 0.55, by + H * (lyre ? 0.22 : 0.1)];
  const headR = bison ? [H * 0.28, H * 0.31, H * 0.25] : [H * 0.3, H * 0.27, H * 0.21], snout = H * (bison ? 0.12 : zebu ? 0.27 : 0.25); // (a zebu's face a little longer; a cow's muzzle long and tapering toward the nose, as the Brahman's, a little fuller)
  // the muzzle: a Tauros' white tip and a pale ring round the mouth (the bridge of the nose stays dark); the others the coat's colour, a little paler
  const tipX = head[0] + headR[0] * 0.78 + snout * 1.3, ring = s.muzzle && col(s.muzzle).clone(), mbase = col(bison ? '#1e1814' : shade(s.color, 0.08)).clone();
  const muzzle = ring ? (u, p) => tmp.copy(mbase).lerp(ring, Math.max(smooth(tipX - snout * 0.75, tipX - snout * 0.3, p.x) * smooth(0.5, 0.1, u.y), smooth(tipX - snout * 0.55, tipX - snout * 0.25, p.x)) * 0.9) : mbase; // (the tip white all round)
  // Cattle (not the bison) draw the head as one loft along the face's own line (horseHead, CATTLE head
  // rows), never a round skull with a muzzle joined on, which read as a dog's (model-pass-2 s7): the poll
  // where the old skull's top was, the face hanging down about 56 degrees, as photographed; a zebu's a
  // little longer and bowed (roman). Eyes, ears, horns and nose are placed on that frame.
  const F = !bison && horseFrame({ P: [L * 0.58, by + H * (NECK_TOP + (lyre ? 0.12 : zebu ? 0 : 0.08))], ang: -0.98, Lh: H * (zebu ? 0.8 : 0.74), profile: cattleHead(zebu ? 0.025 : 0) }); // (the face's length stays: a shorter one (horseFrame's muzzle 0.88) read gentler but no longer reached the grass without the Tauros' forelegs dropping, muzzle-reach-check)
  const fit = F ? cowHead(s, H, F, coat, mbase, ring) : {};
  return {
    tuck: bison ? 0.1 : 0.2, front: bison ? 0.45 : 0.475, brisket: bison ? 0 : 0.4, /* (model-pass-3 s9, Cole: the chest a little forward so the trunk forms round the neck's root, its front below the neck one straight slope down to the brisket, never a round bulge) */ bodyFine: zebu ? (m => m.close ? 1 : false) : undefined, /* (a herd of up to 48: the usual trunk as light as the old buffalo build's) */ keel: s.dewlap ? 0.12 + 0.12 * s.dewlap : 0.12, sag: 0, flatBack: bison ? 0 : 0.45, coat, fine: true,
    H, leg, wide: bison ? 1.1 : lyre ? 0.95 : 1.02, hip: bison ? 0.14 : lyre ? 0.04 : 0.02, shoulder: bison ? 0.06 : 0.04,
    chest: bison ? 1.15 : 1.02, haunch: bison ? 0.72 : 0.98, hump: bison ? 0.32 : lyre ? (s.withers ?? 0.06) : 0, rumpW: bison ? 0.78 : 1,
    lump: s.lump ?? 0, lumpAt: 0.72, // (a zebu's hump over the shoulders, just behind the neck's root)
    legR0: H * (bison ? 0.18 : zebu ? 0.15 : 0.16), legR1: H * 0.07, thighBack: H * 0.1,
    legColor: bison ? s.dark : s.legs || shade(s.color, -0.12), neckR: H * (bison ? 0.42 : 0.31),
    // (dewlap: a zebu's loose skin hanging under the neck, drawn as the neck itself deeper below and flatter side to
    // side, so it grows out of the throat with no seam, and a deeper brisket between the forelegs: keel)
    ...(F ? cattleNeck(F, L, H, by, s.dewlap || 0, NECK_TOP - (zebu ? 0.1 : 0)) : {}),
    neckColor: cape ? (u => tmp.copy(cape).lerp(col(s.color), 0.25 * smooth(0.2, 1, u.x))) : undefined, // (a zebu bull's neck the cape's grey, paling a little toward the head)
    foot: (m, foot, r, o) => m.ell([foot[0] + r * 0.3, r * 0.78, foot[2]], [r * 1.3, r * 0.82, r * 1.05], '#141110', { part: o.part, pivot: o.pivot, lo: true, gloss: 1 }), // (a small blunt hoof, not a ball)
    // (a cow's face: a long deep skull, a broad blunt muzzle)
    head, headR, snout, muzzle, muzzleDepth: bison ? 0.8 : zebu ? 0.72 : 0.62, muzzleWidth: bison ? 0.8 : zebu ? 0.74 : 0.64, nose: true, noseColor: ring ? '#4a3e38' : '#2a211c', noseSize: ring ? 0.6 : 0.75,
    // ears held out sideways, under and behind the horns' roots
    ears: 'point', ear: H * 0.2, earRise: 0.18, earOut: 1.15, earBack: 0.18, earUp: 0.45, earSide: 0.8, earFwd: -0.35, earW: 0.42, earColor: bison ? s.dark : s.color,
    // (earDrop: a zebu's long, broad ears hanging down beside the face, the hollow turned forward)
    ...(s.earDrop ? { ear: H * 0.38 * s.earDrop, earRise: -0.92, earOut: 0.5, earBack: -0.12, earUp: 0.3, earSide: 0.9, earFwd: -0.35, earW: 0.42, earShape: 'deer', earTurn: 0.8, earCup: 0.25, noseSize: 0.95, earInner: '#d6cbc0' } : {}),
    ...fit,
    extra: bison ? (m, b) => {
      // the beard and long hair under the throat, sunk into the neck
      m.ell([head[0] - headR[0] * 0.55, head[1] - headR[1] * 1.05, 0], [H * 0.14, H * 0.24, H * 0.13], s.mane || s.dark);
    } : null,
    antlers: (m, hp, hr, hd) => {
      for (const side of [1, -1]) {
        const b0 = F ? F.at(0.07, 0.06, side * 0.22) : [hp[0] - hr[0] * 0.25, hp[1] + hr[1] * 0.75, side * hr[2] * 0.75]; // (cattle: at the poll's corners)
        const at = (x, y, z) => [b0[0] + H * x, b0[1] + H * y, side * H * z];
        // longhorn: out sideways from the poll, then down past the face and forward, the tips turning in
        // (hornDrop: how far down, 1 with the tips below the jaw; hornLen: how long; a bull's are short and heavy)
        const hl = s.hornLen ?? 1, hdp = s.hornDrop ?? 1, sw = (x, y, z) => at(x * hl, y * hdp * hl, 0.3 + (z - 0.3) * hl);
        const path = kind === 'sweep' ? [b0, sw(-0.03, 0.03, 0.3), sw(0, -0.06, 0.55), sw(0.08, -0.3, 0.6), sw(0.2, -0.5, 0.5), sw(0.3, -0.56, 0.36)]
          // lyre: out and a little back, forward, then up and in
          : lyre ? [b0, at(-0.01, 0.04, 0.28), at(0.08, 0.07, 0.38), at(0.2, 0.12, 0.46), at(0.32, 0.24, 0.46), at(0.38, 0.38, 0.38)]
          // zebu: short, out from the poll, then curving up and a little back
          : zebu ? [b0, sw(-0.01, 0.02, 0.27), sw(-0.02, 0.08, 0.34), sw(-0.04, 0.18, 0.37), sw(-0.07, 0.28, 0.35)]
          : [b0, at(-0.02, 0.02, 0.32), at(0.02, 0.12, 0.42), at(0.06, 0.24, 0.38)]; // a bison's short hook
        // one smooth horn, thick at the root and staying thick most of its length, pale fading to a dark tip
        const r0 = H * (kind === 'sweep' ? 0.065 : lyre ? 0.065 : 0.07) * (s.hornThick ?? 1), n = path.length - 1, hc = col(horn), tc = col(tipC);
        tube(m, path, path.map((_, k) => r0 * (1 - 0.86 * Math.pow(k / n, 1.6))), u => tmp.copy(hc).lerp(tc, smooth(0.5, 0.98, u.x)), { ...hd, sub: 5, seg: 8, hard: true });
      }
    },
    tail: (m, b) => {
      // from the top of the rump, hanging close to the buttocks, a dark switch at the end
      const top = (bison ? 0.14 : 0.03) + 0.52 * (bison ? 0.72 : 0.98) * 0.62, base = [-L * 0.43, b.by + H * top, 0], end = [-L * 0.47, b.by - H * (bison ? 0.45 : 0.75), 0];
      // (grown out of the tail head, rumpTail: the switch hangs from where the tail leaves the rump)
      const mid = [base[0] - L * 0.035, base[1] - H * 0.18, 0], o = { seg: 7, sub: 2, capRings: 2, root: H * 0.08, fillet: [2, 3.2, 0.5] };
      const pivot = rumpTail(m, [base, mid, end], [H * 0.05, H * 0.04, H * 0.025], s.color, o);
      m.ell([end[0], end[1] - H * 0.08, 0], [H * 0.05, H * 0.13, H * 0.05], s.dark, { part: P.TAIL, pivot, lo: true });
    },
  };
}

// A cow's neck (model-pass-3 s8, reworked in s9). s8 (Cole: "a full head that sits on a neck, not a head that
// is shoved into a neck ... the neck too short", and "the back sits above the head and neck ... like a hump")
// carried the head forward of the chest at the withers' height, with the neck leaving the shoulders as the
// trunk's own section there (so no ridge where it starts). But it narrowed to a stub at the back of the skull,
// so with the poll at L * 0.67 it read as a long stalk with the head set on its tip (s9, Cole: "super long and
// it looks like the head is just placed on the end"). A cow's neck is short and deep: where it meets the head
// it is nearly as deep as the head from the poll to the jaw's angle, the jowl's lower edge lies over it and
// the throat runs on from there, down and back into the brisket, so head and neck read as one mass with the
// head hanging forward and down from it. So: the poll back to L * 0.58 (cattle's builder), the rings laid
// between the top line (withers to poll) and the throat line (brisket to the jowl's lower edge), the last
// one inside the back of the head. dw: a zebu's dewlap, the rings deeper below with their top kept.
// F: horseFrame (t along the face, b behind its front line). Shares of H and Lh, tuned by eye.
function cattleNeck(F, L, H, by, dw, topAt = NECK_TOP, thick = 1) {
  const Lh = F.Lh, top = by + H * topAt; // (topAt: where the neck's top leaves the back, a share of the depth over the trunk's middle: a zebu's lower, in front of its hump; thick: the neck's depth and width, a buffalo's heavier)
  const poll = F.at(0, 0), jowl = F.at(0.3, 0.55), inner = F.at(0.12, 0.28); // (the jowl's lower back corner: the throat line runs on from it)
  // (rings: centre and [half depth, half width], from a top and a bottom line; thick deepens them below, the top kept)
  const ring = (x, t, b, w) => { const d = (t - b) / 2 * thick; return [[x, t - d], [d, w * thick]]; };
  const x0 = L * 0.2, x2 = jowl[0] - H * 0.06, x1 = (x0 + x2) / 2, t2 = poll[1] - H * 0.03, b2 = jowl[1];
  const rings = [
    ring(x0, top - H * 0.02, top - H * 0.94, H * 0.36), // (the trunk's own section there, a little inside it, so the neck leaves the shoulders with no ridge)
    ring(x1, (top + t2) / 2 - H * 0.03, b2 - (x2 - x1) * 1.0, H * 0.25), // (the throat line running down and back at about 45 degrees into the brisket)
    ring(x2, t2, b2, Lh * 0.25), // (just behind the head: as deep as the head from the poll to the jowl's lower edge)
    [[inner[0], inner[1]], [Lh * 0.22 * thick, Lh * 0.24 * thick]], // (inside the back of the head, the jaw's back edge lying over the neck)
  ];
  const up = [0.3, 0.55, 0.4, 0]; // (a zebu's dewlap: the rings deeper below by this share of the neck's radius, the top kept)
  const r = H * 0.31;
  return {
    neckPath: rings.map(([c], k) => [c[0], c[1] - up[k] * dw * r * 0.92, 0]),
    neckRadii: rings.map(([, d], k) => [d[0] + up[k] * dw * r, d[1]]),
    neckSeg: m => m.close ? 14 : 10, neckSub: m => m.close ? 3 : 2, // (the usual model's as many rings as the s5 neck's)
  };
}

// A rack in velvet (data/antler-year.js): the hard rack's parts drawn at `grow` of their size about
// each side's root (root: [x, y, |z|]), then every surface pushed out along its normal, so beams
// thicken and tips end in soft knobs, and coloured in the brown-grey skin, paler toward the tips,
// that doesn't shine (matte). Only positions and colours change, so the model keeps its parts.
function velvetRack(parts, root, grow, H, coat) {
  const skin = col(shade(coat, -0.25)).lerp(col('#6a5a4c'), 0.6).clone(), pale = skin.clone().lerp(col('#a89484'), 0.55), c = tmp;
  const fat = H * 0.012, reach = H * 1.1;
  for (const g of parts) {
    const pos = g.attributes.position, nor = g.attributes.normal, ext = g.attributes.aExt, color = g.attributes.color;
    for (let i = 0; i < pos.count; i++) {
      const z0 = root[2] * Math.sign(pos.getZ(i) || 1);
      const x = root[0] + (pos.getX(i) - root[0]) * grow, y = root[1] + (pos.getY(i) - root[1]) * grow, z = z0 + (pos.getZ(i) - z0) * grow;
      const nx = nor.getX(i), ny = nor.getY(i), nz = nor.getZ(i), nl = Math.hypot(nx, ny, nz) || 1;
      pos.setXYZ(i, x + nx / nl * fat, y + ny / nl * fat, z + nz / nl * fat);
      if (ext) ext.setXYZ(i, pos.getX(i), pos.getY(i), pos.getZ(i));
      const out = Math.hypot(x - root[0], y - root[1], z - z0) / (reach * grow);
      c.copy(skin).lerp(pale, smooth(0.4, 1, out) * 0.7).multiplyScalar(0.92 + hash3(Math.round(x * 3), Math.round(y * 3), Math.round(z * 3)) * 0.14);
      color.setXYZ(i, c.r, c.g, c.b);
    }
    g.userData = { ...g.userData, matte: true };
  }
}

// A fallow deer's summer coat (`dapple`): small crisp white spots in loose rows over the back and
// upper flanks, stopping above a white line along the lower flank, drawn per pixel over a coat
// function (coatDots, the cheetah's spots with a higher lower edge and the flank line): painted on the
// body's vertices they came out as a few soft blocks.
function dappled(s, make, { L, H, by }) {
  if (!s.dapple) return make;
  const cells = 8; // (cells along half the body: about sixteen spots in a row from shoulder to haunch)
  return b => pixelCoat('dots', make(b), [by, H * 0.53, L * 0.46 / cells, cells * 0.3, 0.19, -0.05, -0.2, 0.035], s.dapple, s.dapple, { legs: false });
}

// Banded wild boar (beard; model-pass s5): built on the Tamworth pig's shape (the peccary builder's
// longBody: the neck leaving the top of the shoulders and sloping into a straight wedge of a head that
// ends in a flat disc, painted and sunk, never a button), kept wild: deep and front-heavy, high in the
// shoulder (hump) with the back sloping down to a narrow rump, narrow side to side, a crest of stiff
// dark bristles from the nape down the spine (crest), a longer, lower head than the pig's, small upright
// ears, short slim legs and a thin hanging tail ending in a tassel. Dark grey-brown, a little grizzled,
// darkest along the spine and on the legs. "Banded" is the pale band (beard) along the side of the snout
// and back over the cheek; adults aren't striped (only piglets are). Males (tusks) show short tusks
// curving up out of the lips.
function beardedPig(s, L, H, leg, by) {
  const dk = col(shade(s.color, -0.4)), body = col(s.color), pale = tmp.copy(body).lerp(col(s.beard), 0.6).clone(), disc = col('#3a2e2a');
  const hp = [L * 0.5, by - H * 0.1], hr = [H * 0.36, H * 0.29, H * 0.23], snout = H * 0.32, sn = [hp[0] + hr[0] * 0.78, hp[1] - hr[1] * 0.28], end = sn[0] + snout * 1.3;
  const grizzle = (c, u) => c.multiplyScalar(0.92 + hash3(Math.round(u.x * 26), Math.round(u.y * 10), Math.round(u.z * 10)) * 0.14); // (light: heavy noise read as square blocks)
  const coat0 = base => u => grizzle(tmp.copy(base(u)).lerp(dk, smooth(0.55, 0.95, u.y) * 0.45), u);
  // (stripes: a piglet's pale stripes along its back and sides, data/animals.js youngLook; drawn per pixel)
  const coat = s.stripes ? base => pixelCoat('lines', coat0(base), YOUNG_STRIPES, s.stripes, s.stripes, { legs: false }) : coat0;
  // the band: from just behind the disc along the side of the snout, under the eye and back over the cheek to the jowl
  const A = [end - H * 0.08, sn[1] + hr[1] * 0.02], B = [hp[0] - hr[0] * 0.3, hp[1] - hr[1] * 0.36], ab = [B[0] - A[0], B[1] - A[1]], ab2 = ab[0] ** 2 + ab[1] ** 2, w = H * 0.042;
  const face = (u, p) => {
    const c = grizzle(tmp.copy(body).lerp(dk, 0.04 + smooth(0.5, 0.95, u.y / Math.hypot(u.y, u.z, 1e-6)) * 0.25), u); // (the face no darker than the coat)
    const t = Math.max(0, Math.min(1, ((p.x - A[0]) * ab[0] + (p.y - A[1]) * ab[1]) / ab2)), d = Math.hypot(p.x - A[0] - ab[0] * t, p.y - A[1] - ab[1] * t);
    const side = Math.abs(u.z) / Math.hypot(u.y, u.z, 1e-6); // (1 on the side of the face, 0 on top and underneath: the band shows side on)
    return c.lerp(pale, smooth(w * 1.5, w * 0.5, d) * smooth(0, 0.18, t) * smooth(1, 0.75, t) * smooth(0.3, 0.7, side));
  };
  return {
    H, leg, tuck: 0.1, hip: -0.09, shoulder: 0.1, chest: 1.12, haunch: 0.82, hump: 0.14, wide: 0.8, keel: 0.2, sag: 0,
    // (the neck leaves the top of the shoulders and slopes down into the head, as the Tamworth's: no step at the nape)
    neckPath: [[L * 0.2, by + H * 0.1, 0], [L * 0.36, by + H * 0.0, 0], [L * 0.47, by - H * 0.12, 0]], neckRadii: [[H * 0.44, H * 0.3], [H * 0.38, H * 0.27], [H * 0.25, H * 0.2]], neckSub: 4, neckSeg: 12,
    legR0: H * 0.14, legR1: H * 0.06, legColor: shade(s.color, -0.35), hoof: '#141110', coat,
    coatFine: false, // (the stripes per pixel on the adult's plain loft: a piglet costs no more than its mother)
    neckColor: coat0(grad(s.color, s.belly, -0.3, 0.5)), // (the body's own coat, so no seam shows where the neck leaves the shoulders)
    head: hp, headR: hr, snout, nose: false, disc: [0.38, 0.46], headPaint: face,
    muzzle: (u, p) => face(u, p).lerp(disc, smooth(end - H * 0.03, end - H * 0.005, p.x)),
    ears: 'point', ear: H * 0.2, earOut: 0.3, earW: 0.42, earBack: 0.3, earColor: shade(s.color, -0.3),
    // the crest of bristles down the spine, longest over the shoulders (the nape's in face(), bending with the neck)
    extra: (m, b) => crest(m, [m.bodyGeo], L * 0.33, -L * 0.12, m.close ? 16 : 7, t => H * (0.15 - 0.09 * t), H * 0.035, dk),
    face: (m, hp, hr, hd) => {
      const dh = hr[1] * 0.38, dw = hr[2] * 0.46;
      for (const side of [1, -1]) {
        m.ell([end - H * 0.004, sn[1] - dh * 0.05, side * dw * 0.4], [H * 0.008, dh * 0.3, dw * 0.17], '#1a1210', { ...hd, lo: true }); // nostrils, sunk in the disc
        // a boar's tusks: the lower ones curving up and back out of the lips, short, a third of the way back from the disc
        if (s.tusks) tube(m, [[end - snout * 0.45, sn[1] - hr[1] * 0.3, side * hr[2] * 0.3], [end - snout * 0.4, sn[1] - hr[1] * 0.16, side * hr[2] * 0.62], [end - snout * 0.5, sn[1] + hr[1] * 0.06, side * hr[2] * 0.74], [end - snout * 0.66, sn[1] + hr[1] * 0.16, side * hr[2] * 0.7]],
          [H * 0.026, H * 0.024, H * 0.018, H * 0.005], '#e8e0cc', { ...hd, hard: true, seg: 6, sub: 3, capRings: 1 });
      }
      crest(m, [m.neckGeo, m.bodyGeo], L * 0.45, L * 0.32, m.close ? 6 : 3, t => H * (0.13 + 0.07 * t), H * 0.035, dk, { ...hd, neck: true, lean: 1.1 }); // (over the nape, longer toward the withers, so the crest runs on in one line)
    },
    // a thin tail hanging from the rump, the end a dark tassel (a flare in the tube, not a ball)
    tail: (m, b) => rumpTail(m, [[-L * 0.42, b.by + H * 0.12, 0], [-L * 0.49, b.by + H * 0.0, 0], [-L * 0.52, b.by - H * 0.2, 0], [-L * 0.53, b.by - H * 0.38, 0], [-L * 0.53, b.by - H * 0.5, 0]],
      [H * 0.06, H * 0.035, H * 0.026, H * 0.034, H * 0.008], u => tmp.copy(body).lerp(dk, 0.3 + smooth(0.2, 0.55, u.x) * 0.6), { sub: 2, seg: 6, capRings: 1, fillet: [1.6, 2.4, 0.35] }),
  };
}

// Sumatran tiger: a long, low, heavy cat. A deep chest and shoulder blades that roll as it prowls,
// thick forelegs on big paws, a broad head framed by a ruff of white cheek fur, white brow spots and
// muzzle, small round ears black behind with a white spot, and a long thick tail carried in a low
// curve, ringed black to a black tip. Narrow, wavy black stripes (many doubled into loops) on deep
// rust-orange, fading to white under the belly and inside the legs.
function tiger(m, s) {
  const k = s.len / 46, X = (x, y, z = 0) => [x * k, y * k, z * k];
  const orange = col(s.color), rust = col(shade(s.color, -0.22)), white = col(s.belly), black = col(s.dark);
  const pale = tmp.copy(orange).lerp(white, 0.42).clone(), cream = tmp.copy(orange).lerp(white, 0.7).clone();
  // body, neck, shoulder blades and thighs share one stripe field laid out in model space, drawn
  // per pixel (coatTiger) over the countershading: rust along the back to white under the belly
  const ground = (u, p) => {
    const a = Math.atan2(Math.abs(p.z / k) * 1.12, p.y / k - 20); // 0 along the spine, pi under the belly
    return tmp.copy(rust).lerp(orange, smooth(0.05, 0.85, a)).lerp(pale, smooth(1.5, 1.95, a)).lerp(white, smooth(1.95, 2.3, a));
  };
  const coat = pixelCoat('tiger', ground, [k, 20, 2.1], black);
  // legs: orange outside with dark bars (coatTigerLegs), white on the inside, paler toward the paws
  const legC = zl => pixelCoat('tigerLegs', (u, p) => {
    const y = p.y / k, inner = smooth(-0.6, -1.8, Math.abs(p.z / k) - zl) * smooth(3, 9, y);
    return tmp.copy(orange).lerp(pale, smooth(7, 2, y) * 0.6).lerp(white, inner * 0.85);
  }, [k, zl], black);
  const pawC = cream;

  // the body: haunch, a tucked-up loin, the deep chest, the shoulders. The haunch ends over the hind
  // legs, just behind the hocks (model-pass-3 s1; Cole: the tiger's rump "too big and overhanging")
  const B = [[-16.4, 21.5, 4.0, 4.6], [-13.6, 21.3, 6.4, 5.7], [-8, 21.3, 5.8, 5.0], [2, 20.4, 7.4, 5.8], [10.5, 19.9, 8.0, 5.9], [16, 19.9, 6.8, 5.2], [19.5, 20.3, 4.8, 4.2]];
  tube(m, B.map(b => X(b[0], b[1])), B.map(b => [b[2] * k, b[3] * k]), coat, { seg: 24, sub: 8, capRings: 4 }); // (the stripes are drawn per pixel, so the body needs only a smooth outline)
  m.bodyGeo = m.parts[m.parts.length - 1]; // (the trunk, for the tail grown out of it: rumpTail)

  for (const side of [1, -1]) {
    // forelegs: the shoulder blade (it rolls with the stride), a thick upper arm back to the elbow,
    // a heavy straight forearm, a big round paw
    const zf = 3.5, fo = { part: side > 0 ? P.LEG_FL : P.LEG_FR, pivot: X(12.6, 19.5, side * zf) };
    m.ell(X(11.6, 24.0, side * 3.3), [2.6 * k, 4.4 * k, 1.9 * k], coat, { ...fo, rot: [0, 0, 0.35] });
    const F = [[12.4, 23, 3.3], [14.3, 17, 3.55], [11.6, 11.3, 2.95], [12.6, 5, 2.2], [13.4, 2.0, 2.0]];
    tube(m, F.map(q => X(q[0], q[1], side * zf)), F.map(q => q[2] * k), legC(zf), { ...fo, seg: 12, sub: 6, capRings: 3 });
    m.ell(X(14.8, 1.3, side * zf), [2.75 * k, 1.3 * k, 2.2 * k], pawC, { ...fo, lo: true });
    for (const t of [-1.15, 0, 1.15]) m.ell(X(16.65 - Math.abs(t) * 0.4, 1.0, side * zf + t), [0.85 * k, 0.78 * k, 0.72 * k], pawC, { ...fo, lo: true });
    // hind legs: the big muscled thigh, the stifle forward, a long shin back to the hock, then the paw
    const zh = 3.7, ho = { part: side > 0 ? P.LEG_BL : P.LEG_BR, pivot: X(-15.2, 21, side * zh) };
    // (thigh and its top kept inside the shorter haunch, model-pass-3 s1)
    ellHi(m, X(-12.9, 19.6, side * 3.3), [4.0 * k, 5.2 * k, 2.2 * k], coat, { ...ho, rot: [0, 0, -0.3] });
    const Hh = [[-14.2, 23.0, 3.6], [-11.8, 14.2, 3.2], [-16.4, 6.8, 1.9], [-17.1, 4.4, 1.75], [-15.9, 2.0, 1.8]];
    tube(m, Hh.map(q => X(q[0], q[1], side * zh)), Hh.map(q => q[2] * k), legC(zh), { ...ho, seg: 12, sub: 6, capRings: 3 });
    m.ell(X(-14.6, 1.25, side * zh), [2.4 * k, 1.2 * k, 1.95 * k], pawC, { ...ho, lo: true });
    for (const t of [-1.0, 0, 1.0]) m.ell(X(-13.0 - Math.abs(t) * 0.35, 0.95, side * zh + t), [0.75 * k, 0.72 * k, 0.65 * k], pawC, { ...ho, lo: true });
  }

  // head and neck, carried low and forward (they dip together to drink). The head is big and
  // broad: G scales it about the back of the skull.
  const neck = X(15, 22), hd = { part: P.HEAD, pivot: neck }, G = 1.16;
  const HX = (x, y, z = 0) => X(22 + (x - 22) * G, 21.4 + (y - 21.4) * G, z * G), R = (a, b, c) => [a * k * G, b * k * G, c * k * G];
  tube(m, [X(14, 21.6), X(19, 21.7), X(23, 21.3)], [[6.3 * k, 5.0 * k], [5.7 * k, 4.9 * k], [4.9 * k, 4.7 * k]], coat, { ...hd, seg: 24, sub: 6, capRings: 2 });
  const hx = 25.2, hy = 21.4;
  // the face's ground colours; its stripes are drawn per pixel (coatTigerHead)
  const face = (u, p) => {
    const qx = (p.x / k - 22) / G + 22 - hx, qy = (p.y / k - 21.4) / G, az = Math.abs(p.z / k) / G;
    if (qy < -2.3 && qx > -2.2) return white;                                         // chin and throat
    if (az > 2.4 && qy < 0.3 && qx > -2.6) return qy > -0.2 && qx > 1 ? orange : white; // cheeks, boldly striped
    return tmp.copy(orange).lerp(rust, smooth(1, 4, qy) * 0.4);
  };
  const stripedFace = paint => pixelCoat('tigerHead', paint, [k, G, hx], black), headC = stripedFace(face);
  ellHi(m, HX(hx, hy + 0.2), R(4.6, 3.9, 4.3), headC, { ...hd, rot: [Math.PI / 2, 0, 0] });        // the broad skull
  // the muzzle: broad and deep, orange over the bridge and white below and in front
  const muz = stripedFace((u, p) => { const qy = (p.y / k - 21.4) / G, qx = (p.x / k - 22) / G + 22; return (qy < -1.0 && qx > 28.4) || (qy < -0.5 && qx > 30.2) ? white : face(u, p); });
  ellHi(m, HX(29.0, 19.9), R(2.8, 2.1, 2.3), muz, { ...hd, rot: [0, 0, -0.1] });
  m.ell(HX(28.6, 21.0), R(2.9, 1.45, 2.0), headC, { ...hd, rot: [0, 0, -0.22] });       // bridge of the nose
  const ruff = (u, p) => (hash3(Math.round(p.x / k * 1.6), Math.round(p.y / k * 1.6), 3) > 0.72 ? black : white);
  const ruffSheet = SPH_HI.clone(), rp = ruffSheet.attributes.position;
  for (let i = 0; i < rp.count; i++) {
    const x = rp.getX(i), y = rp.getY(i), z = rp.getZ(i), rear = smooth(0.2, -0.95, x);
    const tuft = 1 + rear * 0.28 * Math.abs(Math.sin(Math.atan2(y, -x) * 3.5)); // (five soft points round the back edge)
    rp.setXYZ(i, x * (x < 0 ? tuft * 1.25 : 1), y * (1 - rear * 0.15), z * (1 - rear * 0.55));
  }
  ruffSheet.computeVertexNormals();
  for (const side of [1, -1]) {
    // the ruff: white cheek fur standing out wide and back past the jaw, framing the face
    ellHi(m, HX(26.0, 19.8, side * 2.7), R(3.1, 2.2, 1.95), headC, { ...hd, rot: [0, side * 0.35, 0] });
    m.ell(HX(23.7, 19.3, side * 3.8), R(2.3, 2.5, 0.95), headC, { ...hd, rot: [0, side * 0.9, -0.3] });
    // its fringe: one flattened sheet of fur lying back along the cheek, its rear edge combed into
    // soft points, kept above the line of the jaw (a row of tapered cones here read as fangs)
    m.add(ruffSheet, place(HX(23.3, 19.5, side * 3.95), [0, side * 0.75, 0.3], R(1.8, 1.45, 0.45)), ruff, hd);
    m.ell(HX(30.55, 19.0, side * 1.15), R(1.25, 1.1, 1.3), (u, p) => (u.z * side > 0.25 && u.y > -0.3 && hash3(Math.round(p.x / k * 3), Math.round(p.y / k * 3), 1) > 0.7 ? black : white), hd); // whisker pads
    m.ell(HX(27.9, 22.85, side * 2.15), R(0.95, 0.42, 0.8), white, { ...hd, lo: true });     // white spot over the eye
    m.ell(HX(28.35, 21.95, side * 2.25), R(0.72, 0.46, 0.42), black, { ...hd, lo: true, rot: [0, side * -0.5, 0.15] }); // dark rim of the eye
    m.ell(HX(28.55, 21.95, side * 2.35), R(0.5, 0.33, 0.3), '#e0a632', { ...hd, lo: true, gloss: 2, rot: [0, side * -0.5, 0.15] }); // amber eye
    m.ell(HX(28.8, 21.95, side * 2.36), R(0.18, 0.22, 0.16), '#120c08', { ...hd, lo: true, gloss: 2 });   // pupil
    // small round ears set wide: black behind with a white spot, pale fur inside
    pinnaAt(m, HX(23.2, 24.5, side * 3.4), R(0.45, 1.2, 1.2), [side * -0.25, side * 0.25, 0], black, { ...hd, shape: 'round', cup: 0.4, inner: cream, spot: white });
  }
  m.ell(HX(31.6, 20.0), R(0.6, 0.65, 0.98), '#c27a6a', { ...hd, lo: true });              // pink nose
  for (const side of [1, -1]) m.ell(HX(31.95, 19.8, side * 0.45), R(0.22, 0.2, 0.28), '#2a1612', { ...hd, lo: true });
  m.ell(HX(29.3, 17.75), R(1.45, 0.8, 1.2), white, hd);                                   // chin
  for (const side of [1, -1]) m.limb(HX(31.2, 18.0), HX(29.4, 17.9, side * 1.5), 0.16 * k, 0.12 * k, black, { ...hd, caps: false, seg: 4 }); // the line of the mouth
  m.eyeAt = HX(28.7, 21.95, 2.4); m.eyePivot = neck; ruffSheet.dispose();

  // the long, thick tail: down from the rump in a low curve, the end lifting; ringed, black-tipped
  const T = [[-16.6, 23.4], [-21.8, 19.4], [-28.2, 13.4], [-31.2, 8.4], [-35.2, 5.8], [-39.4, 6.6], [-42.2, 9.4]];
  const tailC = pixelCoat('rings', u => tmp.copy(orange).lerp(white, smooth(-0.3, -0.8, u.y) * 0.6), [10.5, 0.15, 0.1, 0.18, 2, 0.9, -0.35, 0.48], black); // (coatRings)
  rumpTail(m, T.map(q => X(q[0], q[1])), [1.85, 1.7, 1.6, 1.5, 1.45, 1.4, 1.3].map(r => r * k), tailC, { seg: 10, sub: 6, capRings: 3, root: 2 * k }); // (grown out of the rump, swaying where it leaves it)
  return { leg: 0.42, bob: 0.35 * k, tail: 0.16, head: 0.5, sink: 24 * k };
}

// Sumatran elephant (an Asian elephant): the head is the highest point, two domes with a dent
// between; the back is arched highest in the middle and slopes away to the rump; small rounded ears
// lie flat against the head with the top edge folded over; the trunk hangs and curls forward at the
// tip, which has one finger. Pillar legs with toenails, wrinkled grey hide freckled pink on the ears,
// the base of the trunk and the forehead, and a tail with a tuft of black hair.
// Cows have only tiny tushes; bulls (tusker) have long ivory tusks, a bigger head, a heavier build.
function sumatranElephant(m, s) {
  const tk = !!s.tusker, k = s.len / 40, X = (x, y, z = 0) => [x * k, y * k, z * k];
  const hs = tk ? 1.16 : 1.06, W = tk ? 1.05 : 1;
  const HX = (x, y, z = 0) => X(20 + (x - 20) * hs, 36 + (y - 36) * hs, z * hs), R = (a, b, c) => [a * k * hs, b * k * hs, c * k * hs];
  const grey = col(s.color), dk = col(s.dark), belly = col(s.belly), pink = col('#c4a296'), nail = col('#d6cdbd'), dust = col('#8c7e6c');
  const n3 = (p, f) => hash3(Math.round(p.x / k * f), Math.round(p.y / k * f), Math.round(p.z / k * f));
  const freckle = (c, p, amt) => (amt > 0 && n3(p, 2.6) > 1 - amt ? c.lerp(pink, 0.4 + n3(p, 3.7) * 0.3) : c);
  // wrinkled hide: mottled, with fine creases running down the flanks
  const hide = (u, p) => {
    const c = tmp.copy(grey).lerp(belly, smooth(0.1, -0.7, u.y) * 0.8).multiplyScalar(0.88 + n3(p, 0.8) * 0.16);
    const f = p.x / k * 0.55 + Math.sin(p.y / k * 0.7 + p.z / k * 0.3) * 0.3;
    if (Math.abs(u.z) > 0.35 && f - Math.floor(f) < 0.12) c.multiplyScalar(0.84);
    return c;
  };
  const face = (u, p) => freckle(hide(u, p), p, smooth(31, 37, p.y / k) * smooth(22.5, 26, p.x / k) * 0.16); // freckled on the brow
  const legC = (u, p) => {
    const y = p.y / k, c = tmp.copy(grey).multiplyScalar(0.9 + n3(p, 0.9) * 0.12);
    const f = y * 0.62 + Math.sin(p.x / k * 1.3 + p.z / k * 1.1) * 0.35;
    if (y < 24 && f - Math.floor(f) < 0.17) c.multiplyScalar(0.8);
    return c.lerp(dust, smooth(8, 1, y) * 0.4);
  };

  // the barrel: deep, the back arched highest in the middle and sloping away to the rump, the rump
  // broad and round over the thighs (model-pass-3 s3: it had been narrower than the legs under it)
  const B = [[-17.0, 30.3, 9.9, 9.2], [-14.5, 30.8, 10.2, 9.4], [-6.5, 31.4, 11.6, 10.0], [2, 31.2, 11.2, 10.2], [10, 31.4, 10.2, 9.6], [15.5, 32.6, 8.0, 7.6]];
  tube(m, B.map(b => X(b[0], b[1])), B.map(b => [b[2] * k * W, b[3] * k * W]), hide, { seg: 32, sub: 10, capRings: 5, capLen: 0.66 }); // (capLen: the rump's dome ends just behind the thighs, model-pass-3 s3; it had stood a sixth of the length behind them)
  m.bodyGeo = m.parts[m.parts.length - 1]; // (the barrel, for the tail grown out of it: rumpTail)

  // pillar legs growing out of heavy shoulders and thighs (pillarLeg: the thigh reaching back into the
  // rump, a plain wrist or ankle, a broad round foot flat on the ground), toenails set in its front rim
  for (const [x, side, part, zz] of [[12.4, 1, P.LEG_FL, 4.3], [12.4, -1, P.LEG_FR, 4.3], [-14.8, 1, P.LEG_BL, 4.4], [-14.8, -1, P.LEG_BR, 4.4]]) {
    const z = side * zz * W, hind = part >= P.LEG_BL, o = { part, pivot: X(x, 29, z) };
    const f = pillarLeg(m, x * k, z * k, 29.5 * k, 20.5 * k, 4.7 * k * W, 3.75 * k * W, hind, legC, o, { thigh: 1.25, seg: 16 });
    for (const t of hind ? [-0.5, 0, 0.5] : [-0.78, -0.26, 0.26, 0.78]) m.ell([f.foot[0] + Math.cos(t) * f.r * 0.9, f.r * 0.22, f.foot[2] + Math.sin(t) * f.r * 0.9], [f.r * 0.1, f.r * 0.15, f.r * 0.17], nail, { ...o, lo: true, rot: [0, -t, 0] });
  }

  // head and neck (they dip a little together): a big head, the highest point of the animal
  const neck = X(14, 33), hd = { part: P.HEAD, pivot: neck };
  tube(m, [X(12, 33), HX(19.5, 36.5)], [[9.0 * k * W, 7.6 * k * W], [7.6 * k * hs, 6.6 * k * hs]], hide, { ...hd, seg: 24, sub: 4, capRings: 2 });
  // the head in one piece: twin domes on top with a dent between, a broad flat brow in front
  // running down to the trunk, heavy cheeks below
  m.skull = true; // (from here the head, its ears and trunk ride the skull: model-core Model.add)
  sculpt(m, d => {
    let x = d.x * (d.x > 0 ? 5.7 : 6.6), y = d.y * 8.0, z = d.z * 6.0;
    const top = smooth(0.15, 0.85, d.y);
    y += top * (1.4 * Math.exp(-((Math.abs(d.z) - 0.4) ** 2) / 0.09) - 0.9 * Math.exp(-d.z * d.z / 0.012) - 0.3); // the domes and the dent
    z *= 1 + top * 0.22;
    x -= smooth(0.3, 0.9, d.y) * smooth(-0.2, 0.6, d.x) * 1.2;   // the brow slopes back up to them
    z *= 1 + smooth(0.1, -0.6, d.y) * 0.12;                         // the cheeks fill out below
    x += smooth(0, -0.7, d.y) * smooth(0, 0.7, d.x) * 1.0;         // and the face runs down and forward to the trunk
    return HX(21.4 + x, 36.6 + y, z);
  }, face, hd);
  m.ell(HX(25.8, 26.6), R(1.9, 1.5, 1.7), u => tmp.copy(col('#8a7874')).multiplyScalar(0.9 + u.y * 0.1), hd); // the pointed lower lip
  // small eyes in wrinkled lids
  for (const side of [1, -1]) {
    m.ell(HX(24.2, 34.5, side * 4.95), R(1.3, 1.05, 0.55), shade(s.color, -0.3), { ...hd, lo: true });
    m.ell(HX(24.45, 34.5, side * 5.2), R(0.7, 0.58, 0.4), '#1a120c', { ...hd, lo: true, gloss: 2 });
  }
  m.eyeAt = HX(24.4, 34.5, 5.2); m.eyePivot = neck;
  // ears: rounded, smaller than an African's, laid flat back against the side of the head and neck,
  // the top edge folded over, freckled pink round the edge
  for (const side of [1, -1]) {
    const ear = (u, p) => { const c = tmp.copy(grey).multiplyScalar(0.9 + n3(p, 1.1) * 0.1); return freckle(c, p, Math.hypot(u.x, u.y) > 0.7 ? 0.28 : 0); };
    const ry = side * 0.3, ez = 7.3;
    ellHi(m, HX(16.9, 35.4, side * ez), R(5.1, 5.3, 0.7), ear, { ...hd, rot: [side * 0.06, ry, 0.1], ear: true });
    ellHi(m, HX(17.9, 30.0, side * (ez - 0.3)), R(3.0, 3.8, 0.62), ear, { ...hd, rot: [side * 0.04, ry, -0.3], ear: true });
    tube(m, [HX(13.4, 36.6, side * (ez + 0.9)), HX(15.6, 40.2, side * (ez + 0.6)), HX(19.3, 40.6, side * (ez - 0.4)), HX(21.3, 38.4, side * (ez - 1.1))], [0.8, 0.85, 0.8, 0.6].map(r => r * k * hs),
      (u, p) => freckle(tmp.copy(grey).multiplyScalar(0.95), p, 0.3), { ...hd, seg: 8, sub: 3, capRings: 2 }); // the folded top edge
  }
  // the trunk: hanging from the face and curling forward at the tip, ringed with creases, pink-
  // freckled at the base; one "finger" on the upper lip of the tip
  const dx = (hs - 1) * 8;
  const TR = [[25.4, 33.6], [28.2, 26.6], [29.0, 18.5], [28.4, 11.0], [28.6, 5.6], [30.1, 3.0], [31.7, 3.7]];
  const trunk = (u, p) => {
    const t = (u.x + 1) / 2, c = tmp.copy(grey).multiplyScalar(0.9 + n3(p, 1.2) * 0.12);
    if ((t * 30) % 1 < 0.22 && t > 0.1) c.multiplyScalar(0.8);
    return freckle(c, p, (1 - smooth(0.05, 0.3, t)) * 0.3);
  };
  tube(m, TR.map(q => X(q[0] + dx * (1 + smooth(30, 10, q[1]) * 0.4), q[1])), [3.5, 3.0, 2.4, 1.95, 1.6, 1.35, 1.15].map(r => r * k * (0.94 + hs * 0.06)), trunk, { ...hd, seg: 14, sub: 8, capRings: 3, capLen: 0.6 });
  const tx = 31.7 + dx * 1.4;
  m.limb(X(tx + 0.1, 4.6), X(tx + 1.2, 5.4), 0.48 * k, 0.2 * k, grey, { ...hd, seg: 6 });                       // the finger
  m.ell(X(tx + 0.7, 4.0), [0.25 * k, 0.55 * k, 0.6 * k], '#2a2422', { ...hd, lo: true, rot: [0, 0, -0.4] });     // nostrils at the tip
  // tusks: a bull's long ivory curving forward and a little up; a cow's tushes barely show
  const ivory = u => tmp.copy(col('#e8dcc0')).lerp(col('#f6f0e2'), smooth(-0.5, 0.9, u.x));
  for (const side of [1, -1]) {
    if (tk) {
      tube(m, [HX(23.4, 31.6, side * 2.7), X(28.0 + dx, 25.0, side * 3.9), X(31.6 + dx, 22.0, side * 4.4), X(36.0 + dx, 22.6, side * 4.0)], [1.15, 1.05, 0.8, 0.36].map(r => r * k), ivory, { ...hd, seg: 10, sub: 5, capRings: 2, hard: true });
    } else m.ell(HX(26.7, 27.6, side * 2.6), R(0.6, 0.42, 0.42), ivory, { ...hd, lo: true, hard: true });
  }
  // a few bristles on the crown
  for (let j = 0; j < 6; j++) { const z = (j - 2.5) * 1.3, x = 20.6 - (j % 3) * 1.4; m.limb(HX(x, 44.9 - Math.abs(z) * 0.3, z), HX(x - 0.3, 45.6 - Math.abs(z) * 0.3, z * 1.1), 0.1 * k, 0.04 * k, dk, { ...hd, caps: false, seg: 3 }); }

  m.skull = false;
  // tail: hanging down the back of the rump to the hocks, a flat tuft of black hair at the end
  const tb = rumpTail(m, [X(-20.5, 35), X(-23.2, 30.5), X(-24.1, 23), X(-24.3, 17.5)], [0.95, 0.75, 0.55, 0.45].map(r => r * k), hide, { seg: 8, sub: 3, capRings: 2, root: 4 * k }), to = { part: P.TAIL, pivot: tb }; // (grown out of the rump; the tuft sways with it)
  for (let j = 0; j < 7; j++) { const zz = (j - 3) * 0.22; m.limb(X(-24.3, 18.6, zz), X(-24.3 + (hash3(j, 2, 1) - 0.5) * 0.6, 13.6 - hash3(j, 1, 2) * 1.2, zz * 2.2), 0.24 * k, 0.07 * k, dk, { ...to, caps: false, seg: 4 }); }
  return { leg: 0.28, bob: 0.6 * k, tail: 0.3, head: 0.35, sink: 36 * k };
}

// Lesser mouse-deer (kanchil): a tiny hoofed animal the size of a rabbit, hunched with its rump
// higher than its shoulders, on legs as thin as pencils; a small pointed head with big dark eyes and
// rounded ears, orange-brown above and white below, and the white-and-brown stripes running down
// its throat from the chin.
// Fitted to side-on photos of Tragulus kanchil (tools/animal-photo-overlay.html): short pencil legs, the
// belly a fifth of the body's length off the ground, a gentle arch with the rump highest and rounded,
// the head carried forward on a short thick neck about level with the back, big eyes, rounded ears.
function mouseDeer(s) {
  const L = s.len, H = L * 0.42, leg = L * 0.21, by = leg + H * 0.5, white = col(s.belly), brown = col(shade(s.color, -0.2));
  // (grizzled olive-brown along the back, warmer orange-brown down the flanks, white below: the photos)
  const olive = col(s.back || shade(s.color, -0.12)), warm = col(s.color), bo = col('#000').clone();
  const side = u => bo.copy(warm).lerp(olive, smooth(-0.1, 0.55, u.y)), back = u => u.y < -0.35 ? bo.copy(warm).lerp(white, smooth(-0.35, -0.55, u.y)) : side(u);
  // (the throat stripes, laid out in world space so they run on from the chin down the neck)
  const nx = L * 0.3, ny = by, hx = L * 0.54, hy = by + H * 0.3;
  // (round the neck from its underside: a white line down the middle, brown, then a white stripe up
  // each side running from the chin back to the chest, then the coat: the kanchil's throat)
  const tc = col('#000').clone(), throat = base => (u, p) => {
    if (p.x < nx - H * 0.1) return base(u);
    const t = Math.min(1, Math.max(0, (p.x - nx) / (hx - nx))), cy = ny + (hy - ny) * t, below = cy - p.y;
    if (below < H * 0.02) return base(u);
    const a = Math.atan2(Math.abs(p.z), below), k = smooth(L * 0.37, L * 0.43, p.x); // (k: the stripes fade in up the neck, never a hard patch at its root)
    if (a >= 1.1 || k <= 0) return base(u);
    return tc.copy(base(u)).lerp(a < 0.35 ? white : a < 0.7 ? brown : white, k);
  };
  return {
    H, leg, hindX: 0.33, wide: 0.86, hip: 0.1, shoulder: -0.06, haunch: 1.02, chest: 0.8, sag: -0.04, legR0: H * 0.065, legR1: H * 0.028, legColor: shade(s.color, 0.02), hoof: '#1e1612',
    // (a short thick neck leaving the whole front of the chest, tapering forward to the head, not a pipe off the shoulders)
    neckPath: [[L * 0.32, by + H * 0.06, 0], [L * 0.41, by + H * 0.18, 0], [L * 0.47, by + H * 0.29, 0]], // (short: the head close in front of the shoulders, Cole)
    neckRadii: [[H * 0.27, H * 0.26], [H * 0.24, H * 0.22], [H * 0.2, H * 0.18]], neckSub: 4, neckSeg: 14, // (enough round the neck for its stripes)
    coat: () => back, headPaint: throat(side), // (stripes on the neck and head only: on the body's coarse rings they broke into jagged patches) // (the head and neck brown down to the throat's stripes)
    head: [L * 0.56, by + H * 0.35], headR: [H * 0.3, H * 0.22, H * 0.2], snout: H * 0.3, muzzle: shade(s.color, -0.25), eyeR: H * 0.08, eyeFwd: 0.55, eyeOut: 0.52, eyeColor: deerEye(), eyeFar: '#1a110c', noseColor: '#3a2a26', noseSize: 0.6, // (big dark eyes set into the head, painted on the close-up; a small dark nose)
    ears: 'point', earShape: 'round', ear: H * 0.21, earW: 0.55, earOut: 0.45, earBack: 0.08, earFwd: 0.1, earColor: shade(s.color, -0.25), earInner: '#b89584',
    tail: (m, b) => m.ell([-L * 0.47, b.by + H * 0.12, 0], [H * 0.09, H * 0.16, H * 0.07], u => (u.x > 0.1 ? white : col(s.color)), { part: P.TAIL, pivot: [-L * 0.45, b.by + H * 0.2, 0], rot: [0, 0, -0.5] }),
  };
}

// Compact facial and foot shapes for the river mammals. Every detail shares the
// existing head or leg pivot, so it remains attached during movement and swimming.
function riverMammalFace(m, s, hp, hr, H, hd) {
  const tip = [hp[0] + hr[0] * 0.78 + H * 0.245, hp[1] - hr[1] * 0.26, 0];
  m.ell(tip, [H * 0.043, H * 0.028, H * 0.062], '#241b17', hd);
  m.ell([tip[0] - H * 0.07, tip[1] - H * 0.065, 0], [H * 0.13, H * 0.026, H * 0.11], s.belly, hd);
  for (const side of [-1, 1]) {
    m.ell([tip[0] - H * 0.065, tip[1] - H * 0.018, side * H * 0.068], [H * 0.075, H * 0.035, H * 0.055], s.belly, hd);
    for (let i = 0; i < 3; i++) {
      const root = [tip[0] - H * (0.08 + i * 0.025), tip[1] - H * 0.015, side * H * 0.11];
      tube(m, [root, [root[0] - H * 0.06, root[1] + H * (0.025 - i * 0.02), side * H * 0.23], [root[0] - H * 0.15, root[1] + H * (0.05 - i * 0.045), side * H * 0.36]], [H * 0.0035, H * 0.0025, H * 0.0008], '#c7bca7', { ...hd, sub: 2, seg: 4 });
    }
    const ear = [hp[0] - hr[0] * 0.38, hp[1] + hr[1] * 0.88, side * hr[2] * 0.7];
    pinnaAt(m, ear, [H * 0.045, H * 0.065, H * 0.07], [0, 0, 0.15], s.color, { ...hd, shape: 'round', cup: 0.4, inner: shade(s.color, -0.22), rim: null });
  }
}

// A small highlight on each eye, up and forward of the pupil, so the eye reads from a distance
// (the raccoon's; its kin on the same face share it).
function eyeGlints(m, hd, er) {
  const e = m.eyeAt, first = m.parts.length;
  for (const side of [1, -1]) m.ell([e[0] + er * 0.5, e[1] + er * 0.62, side * (e[2] + er * 0.62)], [er * 0.13, er * 0.13, er * 0.13], '#fff8ec', { ...hd, lo: true, gloss: 2 });
  for (let i = first; i < m.parts.length; i++) m.parts[i].userData = { ...m.parts[i].userData, eye: true };
}

// Whiskers off the muzzle's sides (nx: where the nose ends), three a side; len stretches them (an opossum's long ones).
function whiskers(m, hd, H, nx, sn, color, len = 1, seg = 4) {
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
    const root = [nx - H * (0.1 + i * 0.03), sn[1] - H * 0.035, side * H * (0.06 + i * 0.012)];
    tube(m, [root, [root[0] - H * 0.06 * len, root[1] + H * (0.02 - i * 0.02) * len, side * H * (0.06 + i * 0.012 + (0.14 - i * 0.012) * len)], [root[0] - H * 0.15 * len, root[1] + H * (0.04 - i * 0.045) * len, side * H * (0.06 + i * 0.012 + (0.26 - i * 0.012) * len)]], [H * 0.0035, H * 0.0025, H * 0.0008], color, { ...hd, sub: 2, seg });
  }
}

// The mouth laid on the shaped head: a short soft line down from the nose, then back along each side under the muzzle.
function mouthLine(m, hd, H, nx, sn, color = '#3a3430') {
  const mf = [sn[0] + H * 0.05, sn[1], 0], ny = sn[1] - H * 0.035, cy = sn[1] - H * 0.07;
  surfaceStrip(m, [m.headGeo], mf, [[nx + H * 0.005, ny, 0], [nx - H * 0.005, cy, 0]], { ...hd, width: H * 0.008, strength: 0.4, color });
  for (const side of [1, -1]) surfaceStrip(m, [m.headGeo], mf, [[nx - H * 0.005, cy, 0], [nx - H * 0.05, cy - H * 0.01, side * H * 0.035], [nx - H * 0.11, cy - H * 0.01, side * H * 0.06]], { ...hd, width: H * 0.008, strength: [0.4, 0.35, 0], color });
}

// A raccoon's eye: big and dark (a deep brown iris round a round black pupil, the iris filling what
// shows), painted on the eyeball turned to look ahead and a little out (eyes() gaze).
function raccoonEye() {
  const iris = col('#2e1d12'), pupil = col('#080605'), o = col('#000').clone();
  const paint = u => (u.y > 0.9 ? pupil : u.y > 0 ? o.copy(pupil).lerp(iris, smooth(0.92, 0.75, u.y)) : pupil);
  paint.gaze = [0.62, 0.04, 0.78];
  return paint;
}

// European badger (Meles meles; sprite badger), on the raccoon's shaped head (model-pass-2 s6), from
// what real badgers look like: a low, heavy, broad body on short black legs, the back grizzled grey
// and the underside and legs black; a short, broad wedge of a head carried low, white, with a black stripe
// each side from just behind the nose back through the eye and over the ear, fading onto the grey
// neck, the throat and chin black; small round ears set low in the stripe, tipped white; a short
// pale grey tail. Nothing stuck on: the stripes are painted round the head (angle from the top, a).
function badgerBuild(s) {
  const L = s.len, H = L * 0.37, leg = L * 0.18, by = leg + H * 0.5;
  const hp = [L * 0.5, by + H * 0.04], hr = [H * 0.34, H * 0.28, H * 0.32], snout = H * 0.24, er = H * 0.04;
  const white = col('#ebe7de').clone(), black = col(s.dark).clone(), grey = col(s.color).clone(), throat = col(s.belly).clone(), out = col('#000').clone();
  const face = (u, p) => {
    const qx = (p.x - hp[0]) / hr[0], a = Math.atan2(Math.abs(u.z), u.y);
    // (the stripe's middle and half width along the head: high over the ear, through the eye, narrowing toward the nose)
    const c = qx > 0.55 ? 1.18 - 0.16 * smooth(0.55, 2, qx) : 0.84 + 0.34 * smooth(-0.45, 0.55, qx);
    const w = qx > 0.55 ? 0.34 - 0.15 * smooth(0.55, 2, qx) : 0.34 + 0.05 * smooth(0.55, -0.45, qx);
    const neck = smooth(-0.6, -1.05, qx);
    out.copy(white).lerp(grey, neck); // (the neck grey)
    out.lerp(black, smooth(w + 0.1, w - 0.07, Math.abs(a - c)) * smooth(-1.2, -0.8, qx)); // (the stripes run a little way onto the neck; soft-edged over a few vertices)
    return out.lerp(throat, smooth(1.95 - 0.4 * neck, 2.35 - 0.4 * neck, a)); // (under the jaw and the throat black)
  };
  return {
    H, leg, detail: true, fine: true, smoothLegs: true, legSeg: 12, wide: 1.22, legR0: H * 0.185, legR1: H * 0.105, legColor: s.dark,
    // (low and heavy: a broad, flat back over a full belly, the rump a little higher than the shoulders)
    hip: 0.1, shoulder: 0, haunch: 1.1, chest: 1.04, arch: 0.05, tuck: 0.05, sag: 0, neckR: H * 0.3,
    coat: base => (u, p) => tmp.copy(base(u)).multiplyScalar(0.88 + hash3(Math.round(p.x / H * 26), Math.round(p.y / H * 24), Math.round(p.z / H * 24)) * 0.24), // (grizzled: black-tipped grey hairs)
    legMotion: 0.42, bobMotion: 0.025,
    foot: (m, foot, r, o) => riverMammalFoot(m, foot, r, o, s.dark),
    // (a short, broad wedge, the forehead running straight down to a blunt snout with a broad black nose pad)
    head: hp, headR: hr, snout, muzzleDepth: 0.54, muzzleWidth: 0.56, muzzleTaper: 0.6, muzzleBlend: 0.6, bridge: 1.35, // (s4, Cole: too narrow and long; now a short, broad, blunt wedge, the bridge run smoothly into it (snout was 0.3, width 0.46, bridge 0.95))
   
    cheeks: 0.12, crown: 0.06, skullUnder: 0.8, jawDepth: 0.85, headPaint: face, noseColor: '#141110', noseSize: 0.85,
    eyeR: er, eyeFwd: 0.56, eyeUp: 0.24, eyeOut: 0.74, eyeColor: raccoonEye(), eyeFar: '#0c0908', headSeg: m => (m.close ? [28, 20] : [18, 16]),
    ears: 'round', ear: H * 0.115, earWidth: 1.3, earUp: 0.54, earSide: 0.8, earFwd: -0.42, earTurn: 0.45, earCup: 0.35,
    earColor: s.dark, earInner: '#2e2724', earRim: '#efebe3',
    face: (m, hp, hr, hd, sn) => { eyeGlints(m, hd, er); mouthLine(m, hd, H, sn[0] + snout * 1.1, sn, '#1a1614'); },
    // a short tail, grey going paler to its tip, growing out of the rump
    tail: (m, b) => rumpTail(m, [[-L * 0.38, b.by + H * 0.14, 0], [-L * 0.47, b.by + H * 0.12, 0], [-L * 0.55, b.by + H * 0.03, 0], [-L * 0.6, b.by - H * 0.06, 0]],
      [H * 0.12, H * 0.11, H * 0.085, H * 0.04], u => out.copy(grey).lerp(white, 0.45 * smooth(-0.2, 1, u.x)), { sub: 4, seg: 10, capRings: 3 }),
  };
}

// Raccoons (Procyon lotor; crab-eating raccoon with sprite lean), from Commons photos: a hunched,
// thick-furred body, the rump higher than the shoulders, on short legs with dark hands; a broad
// round head with fluffy cheek ruffs, a short pointed muzzle and a black nose; big dark eyes inside
// a black mask that runs back and down onto the cheeks, joined over the nose by a dark stripe up the
// forehead, with white brows over it and a white muzzle; rounded, pale-rimmed ears; a bushy tail
// with five or six dark rings and a dark tip. The crab-eating raccoon is leaner and longer-legged,
// with short fur (no ruffs), a mask that ends behind the eye, and a thinner tail.
function raccoonBuild(s) {
  const lean = !!s.lean, L = s.len, H = L * (lean ? 0.36 : 0.4), leg = L * (lean ? 0.235 : 0.2), by = leg + H * 0.5;
  const hp = [L * 0.5, by + H * (lean ? 0.14 : 0.1)], hr = [H * 0.34, H * 0.3, H * (lean ? 0.31 : 0.35)]; // (a big head for the body, as a raccoon's is)
  const eyeFwd = 0.52, eyeOut = 0.76, ey = 0.28, er = H * 0.054;
  const grey = col(s.color).clone(), pale = col('#e6e1d8').clone(), black = col(shade(s.dark, -0.4)).clone(), bridge = col(shade(s.dark, 0.12)).clone(), chin = col(s.belly).clone().lerp(pale, 0.5), out = col('#000').clone();
  const tilt = 0.42, ct = Math.cos(tilt), st = Math.sin(tilt), back = lean ? -0.42 : -0.78;
  // the face, laid out round the eye in the head's own radii (q), soft-edged
  const face = (u, p) => {
    const qx = (p.x - hp[0]) / hr[0], qy = (p.y - hp[1]) / hr[1], qz = Math.abs(p.z) / hr[2];
    const a = qx - eyeFwd, b = qy - ey, ax = a * ct + b * st, bx = -a * st + b * ct; // (along the mask, sloping down toward the back, and across it)
    const onHead = smooth(-0.95, -0.6, qx); // (the neck behind the skull keeps the coat: no pale collar)
    out.copy(grey).lerp(chin, smooth(-0.15, -0.55, qy) * onHead); // (the throat and under the jaw paler)
    if (!lean) out.lerp(pale, 0.55 * smooth(eyeFwd - 0.25, eyeFwd - 0.75, qx) * smooth(-0.05, -0.4, qy) * smooth(0.45, 0.8, qz) * onHead); // (the cheek ruffs grizzled pale)
    out.lerp(pale, 0.92 * smooth(eyeFwd + 0.32, eyeFwd + 0.55, qx)); // (the white muzzle)
    const side = smooth(0.22, 0.4, qz);
    const brow = smooth(0.32, 0.4, bx) * smooth(0.64, 0.52, bx) * smooth(-0.45, -0.2, ax) * smooth(0.5, 0.3, ax) * side; // (a white brow over the mask)
    out.lerp(pale, 0.85 * brow);
    const mask = smooth(1.12, 0.88, (ax / (ax < 0 ? -back : 0.6)) ** 2 + (bx / (bx > 0 ? 0.36 : 0.3)) ** 2) * side;
    const stripe = smooth(0.3, 0.16, qz) * smooth(-0.05, 0.2, qx) * smooth(eyeFwd + 0.75, eyeFwd + 0.45, qx) * smooth(-0.15, 0.05, qy); // (the dark stripe from the forehead down between the eyes onto the bridge)
    out.lerp(bridge, 0.8 * stripe);
    return out.lerp(black, 0.95 * mask);
  };
  return {
    H, leg, detail: true, fine: true, smoothLegs: true, legSeg: 12, wide: lean ? 0.95 : 1.1, legR0: H * (lean ? 0.16 : 0.18), legR1: H * 0.095, legColor: s.dark,
    // (hunched: the rump higher than the shoulders, the back arching over the loins, a full belly)
    hip: lean ? 0.12 : 0.16, shoulder: -0.04, haunch: lean ? 1.04 : 1.1, chest: lean ? 0.94 : 1.02, arch: lean ? 0.06 : 0.1, tuck: lean ? 0.25 : 0.12, sag: 0, neckR: H * (lean ? 0.26 : 0.3),
    coat: base => (u, p) => tmp.copy(base(u)).multiplyScalar(0.94 + hash3(Math.round(p.x / H * 24), Math.round(p.y / H * 22), Math.round(p.z / H * 22)) * 0.12),
    legMotion: 0.42, bobMotion: 0.025,
    foot: (m, foot, r, o) => riverMammalFoot(m, foot, r, o, s.dark),
    // (a broad round head, the cheeks full (ruffs) and the skull wide on top, a short pointed muzzle)
    head: hp, headR: hr, snout: H * 0.19, muzzleDepth: 0.42, muzzleWidth: 0.4, muzzleTaper: 1, muzzleBlend: 0.5, bridge: 0.75,
    cheeks: lean ? 0.12 : 0.3, crown: 0.12, skullUnder: 0.8, jawDepth: 0.82, headPaint: face, noseColor: '#121010', noseSize: 0.62,
    eyeR: er, eyeFwd, eyeOut, eyeColor: raccoonEye(), eyeFar: '#0c0908', headSeg: [24, 20],
    ears: 'round', ear: H * (lean ? 0.19 : 0.21), earWidth: 1.15, earUp: 0.74, earSide: 0.6, earFwd: -0.32, earTurn: 0.3, earCup: 0.35,
    earColor: shade(s.color, -0.06), earInner: '#cfc7bb', earRim: '#eeeae2',
    face: (m, hp, hr, hd, sn) => {
      eyeGlints(m, hd, er);
      const nx = sn[0] + H * 0.19 * 1.1;
      whiskers(m, hd, H, nx, sn, '#d6cfc2');
      mouthLine(m, hd, H, nx, sn);
    },
    tail: (m, b) => {
      // bushy (thinner on the crab-eating raccoon), carried low and out behind, the dark rings
      // starting where it leaves the rump and a dark tip (coatRings)
      const base = [-L * 0.36, b.by + H * 0.08, 0], f = lean ? 0.72 : 1;
      rumpTail(m, [base, [-L * 0.5, b.by - H * 0.02, 0], [-L * 0.66, b.by - H * 0.2, 0], [-L * 0.82, b.by - H * 0.34, 0], [-L * 0.95, b.by - H * 0.4, 0]],
        [[H * 0.2 * f, H * 0.2 * f], [H * 0.17 * f, H * 0.18 * f], [H * 0.18 * f, H * 0.19 * f], [H * 0.15 * f, H * 0.15 * f], [H * 0.07 * f, H * 0.07 * f]],
        pixelCoat('rings', solid(shade(s.belly, 0.04)), [6.2, 0.2, 0, 0.16, 1.01, 0.9, -2, 0], s.dark), { sub: 5, seg: 12, capRings: 4, capLen: 1.4 });
    },
  };
}

function riverMammalFoot(m, foot, r, o, color, webbed = false) {
  m.ell([foot[0] + r * 0.55, r * 0.62, foot[2]], [r * 1.4, r * 0.62, r * 1.25], color, o);
  for (let toe = -2; toe <= 2; toe++) {
    const reach = 1.4 - Math.abs(toe) * 0.15;
    m.ell([foot[0] + r * reach, r * 0.37, foot[2] + toe * r * 0.43], [r * (webbed ? 0.72 : 0.67), r * 0.37, r * 0.24], color, { ...o, lo: true });
    if (!webbed) m.ell([foot[0] + r * (reach + 0.51), r * 0.31, foot[2] + toe * r * 0.43], [r * 0.2, r * 0.12, r * 0.1], '#b3a18a', { ...o, lo: true });
  }
}

// A cougar's eye, painted on the eyeball (seen from the photos): a large pale yellow-amber iris
// filling most of what shows, a small round pupil, a thick black rim all round, and the upper lid
// drawn straighter and heavier than the lower, so the eye reads almond-shaped under the brow.
// The iris and pupil face where the cat looks: forward, a little out (n).
// (iris, irisIn: another cat's colours, an ocelot's warmer amber-brown; out: the gaze's turn out to the side)
function cougarEye(H, hs, irisC = '#b58f3e', irisInC = '#6b4b1c', out0 = 0.5) {
  const iris = col(irisC).clone(), irisIn = col(irisInC).clone(), rim = col('#17100b'), pupil = col('#0b0807'), out = col('#000000').clone();
  // (u.y: 1 at the middle of the pupil, the sphere turned to look along gaze; see eyes())
  const paint = u => {
    const d = u.y;
    if (d > 0.93) return pupil; // (round, as a cougar's is, and clearly formed; small in daylight)
    // (the iris covers all of the eye that shows, darker round the pupil and toward the edge, so from
    // the side there's no black band to read as a second pupil; only the hidden back is dark)
    if (d > 0) return out.copy(irisIn).lerp(iris, smooth(0.9, 0.7, d) * smooth(0, 0.35, d));
    return rim;
  };
  paint.gaze = [1, 0.04, out0]; // (ahead, both eyes the same way; out to match the eye's set, or head on they look crossed: 0.3 still read as crossed in the film, Cole 2026-11-27)
  return paint;
}

// A cougar's face fur, in the head's vertex colours (from the photos): a darker bridge down the middle
// of the face, a pale spot over each eye and a paler cheek under it, a white upper lip, and the dark
// patch where the whiskers start on each side of the muzzle. Soft-edged, fur not paint. Positions follow
// the plain cat's head in feline (hp, hr, the muzzle and the eyes as quadruped places them).
function plainFace(s, H, L, by) {
  const hp = [L * 0.55, by + H * 0.14], hr = [H * 0.33, H * 0.3, H * 0.24], sn = [hp[0] + hr[0] * 0.78, hp[1] - hr[1] * 0.28], snout = H * 0.15;
  const eye = [hp[0] + hr[0] * 0.86, hp[1] + hr[1] * 0.28, hr[2] * 0.42], r = Math.max(0.55, H * 0.045);
  const tawny = col(s.color), bridge = shade(s.color, -0.16), pale = col('#eadcc2'), white = col('#f1eadf'), patch = col('#3e2c21');
  const blob = (p, c, k) => Math.exp(-(((p.x - c[0]) / k[0]) ** 2 + ((p.y - c[1]) / k[1]) ** 2 + ((Math.abs(p.z) - c[2]) / k[2]) ** 2));
  const fur = (o, p) => {
    const az = Math.abs(p.z);
    // the bridge: the middle of the face from between the eyes to the nose, a shade darker
    o.lerp(bridge, 0.65 * smooth(hr[2] * 0.22, hr[2] * 0.06, az) * smooth(eye[0] - r * 2, eye[0], p.x) * smooth(sn[1], sn[1] + hr[1] * 0.25, p.y));
    o.lerp(pale, 0.7 * blob(p, [eye[0] - r * 0.4, eye[1] + r * 1.3, eye[2] * 0.9], [r * 1.1, r * 0.8, r * 1.5]));
    o.lerp(pale, 0.4 * blob(p, [eye[0] - r * 0.8, eye[1] - r * 1.8, eye[2] * 1.15], [r * 1.8, r * 1.0, r * 1.4]));
    o.lerp(patch, 0.75 * blob(p, [sn[0] + snout * 0.55, sn[1] - hr[1] * 0.12, hr[2] * 0.5], [snout * 0.45, hr[1] * 0.13, hr[2] * 0.3]));
    return o;
  };
  const headOut = col('#000').clone(), mzOut = col('#000').clone(), base = grad(s.color, s.belly, -0.3, 0.5);
  return {
    head: (u, p) => fur(headOut.copy(base(u)), p),
    // the muzzle: tawny on top, the upper lip white below the line of the nose, then the same fur
    muzzle: (u, p) => fur(mzOut.copy(tawny).lerp(white, smooth(sn[1] + hr[1] * 0.12, sn[1] - hr[1] * 0.05, p.y)), p),
  };
}

// An ocelot's face and neck (feline with chains), painted on the vertices so the marks stay soft, from
// photos of real ocelots: a pale ring round each eye, a pale muzzle and chin, and (neck) dark stripes
// running along the neck. The cheek stripes, the forehead lines and the crown's spots are drawn per pixel
// over it (coatSpots' ocelot head): painted on the head's own vertices they came out jagged, and laid on
// as strips (surfaceStrip) they read as creases once wide enough to see. (The head and
// neck place and sizes are feline's own for a spotted, non-stocky cat; the head's are OCELOT_HEAD.)
// An ocelot's head (model-pass-2 s4, against Commons photos): narrower than the shared cat head (hr, shares of
// H), the eyes further forward and in (eye: feline's eyeFwd, eyeUp, eyeOut), so head on they face forward
// over the muzzle instead of out from the sides; z: how much narrower than the shared head (the per-pixel
// face marks, placed for the old head, are stretched by it)
const OCELOT_HEAD = { hr: [0.36, 0.31, 0.27], eye: [0.6, 0.3, 0.64], er: 0.056, z: 0.34 / 0.27, neck: 0.25 }; // (neck: neckR's share of H, slimmer under the narrower head)
function ocelotFace(s, H, L, by, neck = false) {
  const hp = [L * 0.5, by + H * 0.38], hr = OCELOT_HEAD.hr.map(v => v * H), er = H * OCELOT_HEAD.er, [ef, eu, eo] = OCELOT_HEAD.eye;
  const eye = [hp[0] + hr[0] * ef, hp[1] + hr[1] * eu, hr[2] * eo], sn = [hp[0] + hr[0] * 0.78, hp[1] - hr[1] * 0.28];
  const r = H * OCELOT_HEAD.neck, end = [hp[0] - hr[0] * 0.3, hp[1] - hr[1] * 0.2], root = [L * 0.3 - r * 0.5, Math.min(by + H * 0.12, end[1]) - r * 0.35];
  const base = grad(s.color, s.belly, -0.3, 0.5), dark = col(s.dark).clone(), pale = col('#efe5d2').clone(), out = col('#000').clone();
  return (u, p) => {
    const az = Math.abs(p.z);
    out.copy(base(u));
    // pale round the eye (above and below it) and over the muzzle, the lips and the chin
    out.lerp(pale, 0.7 * Math.exp(-(((p.x - eye[0] + er * 0.3) / (er * 2)) ** 2 + ((p.y - eye[1]) / (er * 1.7)) ** 2 + ((az - eye[2]) / (hr[2] * 0.35)) ** 2)));
    out.lerp(pale, 0.75 * smooth(hp[0] + hr[0] * 0.25, hp[0] + hr[0] * 0.55, p.x) * smooth(sn[1] + hr[1] * 0.15, sn[1] - hr[1] * 0.05, p.y));
    let m = 0;
    if (neck) {
      // the neck: dark stripes running along it, down from the crown's lines, round its top and sides
      const t = Math.max(0, Math.min(1, (p.x - root[0]) / (end[0] - root[0]))), cy = root[1] + (end[1] - root[1]) * t;
      const a = Math.atan2(az, p.y - cy), fade = smooth(hp[0], hp[0] - hr[0] * 0.4, p.x) * smooth(root[0] - r * 0.2, root[0] + r * 0.6, p.x);
      for (const ak of [0.2, 0.62, 1.05, 1.5]) m = Math.max(m, fade * smooth(0.13, 0.07, Math.abs(a - ak)) * (ak > 1.2 ? 0.8 : 1));
    }
    return m > 0.001 ? out.lerp(dark, m * 0.92) : out;
  };
}

// A deer's eye, painted on the eyeball (from the photos): almost all dark brown iris, a darker
// wide pupil, a black rim, looking out to the side and a little forward (a prey animal's).
// A blue wildebeest's head for horseHead (model-core), from Commons photos: rows [t, top (behind the
// face's front line), depth, half-width across the top, across the bottom], shares of the head's
// length. Broad and flat on top at the horn boss, the eyes high at a quarter of the way down, then
// a long, even, boxy face with no deep jowl, widening again into a very broad, square muzzle.
const WILDEBEEST_HEAD = [
  [0.00, 0.05, 0.16, 0.11, 0.08], [0.07, 0.0, 0.31, 0.175, 0.12], [0.17, 0.0, 0.4, 0.19, 0.14], [0.27, 0.0, 0.43, 0.18, 0.135],
  [0.38, 0.0, 0.41, 0.15, 0.12], [0.5, 0.0, 0.37, 0.128, 0.108], [0.62, 0.0, 0.34, 0.122, 0.104], [0.74, 0.0, 0.32, 0.138, 0.118],
  [0.84, 0.0, 0.31, 0.172, 0.145], [0.92, 0.0, 0.31, 0.2, 0.165], [0.97, 0.008, 0.3, 0.2, 0.165], [1.0, 0.025, 0.27, 0.185, 0.15],
];
// A rhino's head for horseHead (rows as WILDEBEEST_HEAD's): deep and broad at the poll and cheeks,
// a saddle on top behind the horns, the eyes low about halfway down, then the nose under the horns
// narrowing to the muzzle, whose tip curves down into the pointed upper lip.
const RHINO_HEAD = [ // (model-pass-2 s2, from a Commons side-on photo: half again as deep, deepest under the eye. Model-pass-3 s3, Cole: the jaw "juts out well below the neck line": the back rows shallower again, so the underside runs on from the throat to the chin)
  [0.00, 0.0, 0.4, 0.17, 0.15], [0.1, 0.02, 0.53, 0.22, 0.21], [0.24, 0.05, 0.66, 0.235, 0.24], [0.4, 0.06, 0.72, 0.2, 0.215],
  [0.55, 0.035, 0.67, 0.175, 0.18], [0.7, 0.005, 0.61, 0.155, 0.16], [0.82, -0.005, 0.56, 0.15, 0.155], [0.91, 0.015, 0.5, 0.145, 0.15],
  [0.97, 0.055, 0.43, 0.12, 0.125], [1.0, 0.11, 0.32, 0.085, 0.09],
];
// Topi and Coke's hartebeest heads for horseHead (rows as WILDEBEEST_HEAD's), from Commons photos:
// broad at the eyes, high under the horn base, then a long, slim, even face, the muzzle a little
// fuller at its end. 'narrow' (hartebeest): longer, narrower and shallower all the way down.
const ALCELAPHINE_HEAD = { // (a real jaw: the head stays deep from the cheek down the lower jaw to a deep, blunt muzzle: Cole, 2026-12-06, "too narrow depthwise")
  long: [
    [0.00, 0.05, 0.16, 0.1, 0.08], [0.07, 0.0, 0.36, 0.16, 0.12], [0.17, 0.0, 0.5, 0.18, 0.15], [0.27, 0.0, 0.52, 0.165, 0.145],
    [0.38, 0.0, 0.46, 0.135, 0.128], [0.5, 0.0, 0.4, 0.115, 0.11], [0.62, 0.0, 0.37, 0.108, 0.104], [0.74, 0.0, 0.36, 0.112, 0.106],
    [0.84, 0.0, 0.355, 0.12, 0.112], [0.92, 0.0, 0.35, 0.125, 0.116], [0.97, 0.01, 0.33, 0.12, 0.11], [1.0, 0.03, 0.28, 0.1, 0.092],
  ],
  narrow: [
    [0.00, 0.04, 0.15, 0.09, 0.07], [0.07, 0.0, 0.33, 0.145, 0.11], [0.17, 0.0, 0.45, 0.165, 0.135], [0.27, 0.0, 0.47, 0.148, 0.13],
    [0.38, 0.0, 0.41, 0.115, 0.11], [0.5, 0.0, 0.35, 0.097, 0.094], [0.62, 0.0, 0.32, 0.091, 0.089], [0.74, 0.0, 0.31, 0.093, 0.09],
    [0.84, 0.0, 0.305, 0.1, 0.095], [0.92, 0.0, 0.3, 0.106, 0.099], [0.97, 0.01, 0.285, 0.102, 0.095], [1.0, 0.03, 0.24, 0.088, 0.08],
  ],
};
// What sits on a horse's head (horseHead, model-core) beyond the eyes, for an Exmoor pony, from
// Commons photos: a thick dark mane along the crest to the poll and a forelock over the forehead;
// small, thick ears on the poll, pale inside; the "toad eye", a heavy brow laid over each eye; large
// nostrils at the end of the muzzle, each under a soft fold; the lip line. F: the head's frame.
function horseFace(m, F, s, hd, er, zebraMane, crestAt) {
  const H = s.h, dark = col(s.dark), at = F.at, zebra = !!zebraMane;
  const hair = u => tmp.copy(dark).multiplyScalar(0.85 + 0.3 * Math.abs(Math.sin(u.z * 9 + u.x * 4)));
  const poll = at(0.02, 0.1);
  const crest = [...crestAt, [poll[0] - H * 0.06, poll[1] + H * 0.02, 0], poll]; // (crestAt: the withers and mid-neck, from the builder)
  if (zebra) tube(m, crest, [[H * 0.06, H * 0.023], [H * 0.095, H * 0.03], [H * 0.08, H * 0.027], [H * 0.04, H * 0.02]], zebraMane, { ...hd, neck: true, sub: 8, seg: 8 }); // (a zebra's short mane standing upright, striped; neck: it bends with the neck, neck-dip.js)
  else {
    // An Exmoor's mane (Commons photos): thick and coarse, falling to both sides of the crest in
    // uneven tufts that lie on the neck, longest mid-neck, so its lower edge is ragged rather than a
    // smooth fin; dark brown with a few rusty ends. The crest tube is its root; each tuft is a flat
    // lock from the crest down the side of the neck, overlapping its neighbours into one curtain.
    tube(m, crest, [[H * 0.055, H * 0.06], [H * 0.085, H * 0.08], [H * 0.075, H * 0.075], [H * 0.06, H * 0.06]], hair, { ...hd, neck: true, sub: 8, seg: 10 });
    const rust = col(shade(s.dark, 0.25)), lockHair = u => tmp.copy(dark).lerp(rust, smooth(0.2, 1, u.x) * 0.35).multiplyScalar(0.8 + 0.35 * Math.abs(Math.sin(u.z * 7 + u.x * 3)));
    // (f runs by distance along the crest: by segment, the short withers stretch took as many locks as
    // the long upper neck, and the coat showed between the few there, Cole 2026-12-12 "bald spots")
    const segL = [0, 1, 2].map(i => Math.hypot(crest[i + 1][0] - crest[i][0], crest[i + 1][1] - crest[i][1])), total = segL[0] + segL[1] + segL[2];
    const along = f => { // (a point on the crest's polyline, f 0 at the withers to 1 at the poll, and its direction)
      let seg = 0, s0 = f * total; while (seg < 2 && s0 > segL[seg]) s0 -= segL[seg++];
      const k = Math.min(1, s0 / segL[seg]), a = crest[seg], b = crest[seg + 1];
      return [[a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, 0], [b[0] - a[0], b[1] - a[1], 0]];
    };
    const N = 11;
    for (const side of [1, -1]) for (let i = 0; i < N; i++) {
      const j = hash3(i, side + 3, 5.3), j2 = hash3(side + 7, i, 2.9), f = 0.97 * (i + 0.35 + j2 * 0.3) / N; // (none right at the poll: there they ran into the jowl, and the grazing tuck crumpled them)
      const [c, d] = along(f), dl = Math.hypot(d[0], d[1]);
      // (more of it falls to the off side, as a horse's mane usually does; shortest at the withers and
      // poll; lengths uneven from lock to lock, so the lower edge stays ragged, not a fin)
      const len = H * (0.13 + 0.15 * Math.sin(Math.PI * Math.min(1, f * 1.1)) + 0.1 * j) * (side > 0 ? 1 : 0.8);
      // (the neck's half-width under the crest; the hair falls straight down the side of the neck, never
      // back past its root, or the grazing bend (neck-dip) leaves the tips behind and they stand out as wings)
      const nz = H * (0.205 - 0.07 * f), drop = [0.12 * (j2 - 0.5), -1];
      const p0 = [c[0], c[1] - H * 0.015, side * H * 0.065]; // (rooted on the crest's side, so no neck shows between them)
      const p1 = [p0[0] + drop[0] * len * 0.45, p0[1] + drop[1] * len * 0.45, side * (nz + H * 0.012)]; // (just outside the neck's side, or the neck shows through in blotches)
      const p2 = [p0[0] + drop[0] * len, p0[1] + drop[1] * len, side * (nz * 0.97 + H * 0.012 + H * 0.01 * j)];
      // (each lock broad, overlapping its neighbours into one curtain, its end blunt and a little split
      // rather than a spike: thin spikes left the coat showing between them)
      tube(m, [p0, p1, p2], [[H * 0.1, H * 0.03], [H * 0.085, H * 0.02], [H * 0.035, H * 0.009]], lockHair,
        { ...hd, neck: true, up: [d[0] / dl, d[1] / dl, 0], sub: 2, seg: 6, capRings: 1 });
    }
  }
  // (the forelock: thick and heavy over the brow, from between the ears down past the top of the
  // eyes, its end split into a few uneven tufts, one swept a little to the side)
  if (!zebra) {
    tube(m, [at(0.03, 0.0), at(0.12, -0.03), at(0.22, -0.03), at(0.3, -0.015)], [[H * 0.045, H * 0.085], [H * 0.04, H * 0.095], [H * 0.03, H * 0.08], [H * 0.015, H * 0.05]], hair, { ...hd, up: [F.n[0], F.n[1], 0], sub: 5, seg: 8 });
    for (const [z, end, lift] of [[-0.05, 0.39, 0.0], [0.02, 0.42, 0.0], [0.1, 0.36, 0.015]])
      tube(m, [at(0.16, -0.03, z * 0.5), at(0.28, -0.012 + lift * 0.5, z * 0.85), at(end, 0.005 + lift, z)], [[H * 0.016, H * 0.034], [H * 0.012, H * 0.03], [H * 0.003, H * 0.007]], hair,
        { ...hd, up: [F.n[0], F.n[1], 0], sub: 2, seg: 6, capRings: 1 });
  }
  for (const side of [-1, 1]) { // (an Exmoor's ears small, thick and neat, pale hair inside, on the poll; a zebra's big and round-tipped)
    // (the hollow turned forward and a little out, as head-on photos show it)
    const r = zebra ? [H * 0.06, H * 0.15, H * 0.065] : [H * 0.05, H * 0.115, H * 0.055], root = at(0.07, 0.045, side * 0.085), rot = [side * 0.26, -side * 0.45, -0.08];
    const [cx, sx, cy, sy, cz, sz] = [Math.cos(rot[0]), Math.sin(rot[0]), Math.cos(rot[1]), Math.sin(rot[1]), Math.cos(rot[2]), Math.sin(rot[2])];
    const Y = { x: -sz * cy, y: cz * cx - sz * sy * sx, z: cz * sx + sz * sy * cx }, mid = [root[0] + Y.x * r[1] * 0.85, root[1] + Y.y * r[1] * 0.85, root[2] + Y.z * r[1] * 0.85]; // (pinnaAt's up, turned by rot)
    if (side > 0) m.earMarks = { base: [root[0] + r[0] * 0.9, root[1]], tip: [mid[0] + Y.x * r[1], mid[1] + Y.y * r[1]] }; // (review tools: the ear's front root and tip)
    pinnaAt(m, mid, r, rot, s.color, { ...hd, shape: 'leaf', inner: zebra ? shade(s.color, -0.15) : s.mealy, tip: s.dark, tipAt: 0.85 });
  }
  const from = at(0.36, 0.22), mid = at(0.9, 0.14);
  for (const side of [1, -1]) {
    // the "toad eye": a heavy brow laid on the head over the eye, hooding it
    const z = side * 0.19;
    if (!zebra) surfaceStrip(m, [m.headGeo], from, [at(0.28, 0.09, z), at(0.33, 0.075, z), at(0.39, 0.08, z), at(0.44, 0.105, z * 0.95)],
      { ...hd, width: [er * 1.0, er * 1.4, er * 1.4, er * 1.0], lift: [er * 0.25, er * 0.45, er * 0.45, er * 0.25], strength: [0.15, 0.25, 0.25, 0.15], color: s.mealy || s.belly });
    // a nostril: a large dark opening slanting down the side of the muzzle's end, sunk so only its
    // face shows, under a soft fold of the nostril's wing
    const nz = side * 0.1, c = at(0.935, 0.085, nz * 0.92), slant = F.ang + 0.15;
    m.ell([c[0], c[1], c[2]], [F.Lh * 0.042, F.Lh * 0.022, F.Lh * 0.03], zebra ? '#0e0b0a' : '#2a1c14', { ...hd, lo: true, rot: [0, side * 0.5, slant] });
    surfaceStrip(m, [m.headGeo], mid, [at(0.89, 0.06, nz * 0.9), at(0.915, 0.045, nz), at(0.95, 0.05, nz * 1.05), at(0.975, 0.08, nz * 0.9)],
      { ...hd, width: [er * 0.4, er * 0.6, er * 0.6, er * 0.4], lift: [er * 0.08, er * 0.18, er * 0.16, er * 0.06], strength: 0 });
    // the lip line, from under the nose back to the corner of the mouth
    surfaceStrip(m, [m.headGeo], mid, [at(1.0, 0.19, side * 0.02), at(0.97, 0.195, side * 0.08), at(0.92, 0.2, side * 0.11), at(0.86, 0.19, side * 0.11)],
      { ...hd, width: er * 0.22, strength: [0.25, 0.4, 0.4, 0.15], color: zebra ? '#0e0b0a' : '#3a2a20' });
  }
  m.noseAt = at(1.0, 0.14).slice(0, 2); m.browAt = at(0.33, -0.02).slice(0, 2); // (review tools)
}

function deerEye() {
  const iris = col('#3a2418'), pupil = col('#0d0907'), rim = col('#0b0806'), o = col('#000').clone();
  const n = [0.45, 0.05, 0.89], nl = Math.hypot(...n);
  return (u, p) => {
    const side = p.z < 0 ? -1 : 1, d = (u.x * n[0] + u.y * n[1] + u.z * side * n[2]) / nl;
    if (d > 0.93 && Math.abs(u.y - d * n[1] / nl) < 0.16) return pupil; // (a wide, flat pupil)
    if (d > 0.5) return o.copy(iris).lerp(pupil, smooth(0.6, 0.95, d) * 0.5);
    return rim;
  };
}

// A small deer's face, in the head's (and neck's) vertex colours, from photos of black-tailed deer:
// a grey-brown face, the forehead a shade darker between the eyes and ears, a pale ring round the eye
// with a short dark mark in front of it (the tear gland), the top of the muzzle darker down to the
// black nose, a white band round the muzzle behind it (the upper lip), a white chin with a dark spot
// at each side of it, and a white patch on the upper throat. Soft-edged, fur not paint. Positions
// follow the slender deer's head (hp, hr, the muzzle and eye as quadruped places them).
function deerFace(s, H, hp, hr, snout, eyeFwd) {
  // (s.face: per-species strengths, each defaulting to the black-tailed deer's: brow, the darker
  // forehead; bridge, the darker nose bridge; ring, the pale eye ring; tear, the dark tear-gland mark;
  // band, the white band behind the nose; chin, the white chin; spot, the dark spots beside the chin;
  // throat, the white throat patch; grey, how far the face greys from the coat)
  const f = { brow: 0.35, bridge: 0.35, ring: 0.4, tear: 0.55, tearSize: 1, band: 0.6, chin: 0.6, spot: 0.8, throat: 0.6, grey: 0.35, ...s.face }, tk = f.tearSize;
  const sn = [hp[0] + hr[0] * 0.78, hp[1] - hr[1] * 0.28], nose = [sn[0] + snout * 1.22, sn[1] + hr[1] * 0.1];
  const eye = [hp[0] + hr[0] * eyeFwd, hp[1] + hr[1] * 0.28, hr[2] * 0.78], r = Math.max(0.55, H * 0.05);
  const face = col(s.neck || s.color).clone().lerp(col('#8a847b'), f.grey), dark = col(s.dark), black = col('#16120f'), white = col('#f1ece3');
  const blob = (p, c, k) => Math.exp(-(((p.x - c[0]) / k[0]) ** 2 + ((p.y - c[1]) / k[1]) ** 2 + ((Math.abs(p.z) - c[2]) / k[2]) ** 2));
  const out = col('#000').clone(), base = grad(s.neck || s.color, s.neck ? s.neck : s.belly, -0.4, 0.5), coat = col('#000').clone(); // (s.neck: a dark head and neck, an elk's)
  return (u, p) => {
    const az = Math.abs(p.z), onHead = smooth(hp[0] - hr[0] * 0.9, hp[0] - hr[0] * 0.3, p.x), top = u.y / (Math.hypot(u.y, u.z) || 1); // (top: 1 on the top of the head, 0 at the side)
    out.copy(coat.copy(base(u))).lerp(face, 0.6 * onHead);
    // the forehead and crown, darker between the eyes and up to the ears
    out.lerp(dark, f.brow * onHead * smooth(0.55, 0.85, top) * smooth(eye[0] + r * 2, eye[0] - r, p.x));
    // the bridge of the nose, darker toward the nose
    out.lerp(dark, f.bridge * smooth(eye[0], nose[0] - snout * 0.4, p.x) * smooth(0.6, 0.9, top));
    // the pale eye ring, and the dark tear-gland mark in front of the eye
    const d = Math.hypot((p.x - eye[0]) / 1.15, p.y - eye[1]);
    out.lerp(white, f.ring * smooth(r * 0.85, r * 1.2, d) * smooth(r * 2.0, r * 1.45, d) * smooth(0.75, 0.45, top));
    out.lerp(black, f.tear * blob(p, [eye[0] + r * (1.9 + 0.6 * (tk - 1)), eye[1] - r * (0.9 + 0.2 * (tk - 1)), eye[2] * (1.02 - 0.45 * (tk - 1))], [r * 0.9 * tk, r * 0.45 * tk, r * 0.8 * tk])); // (tearSize: a sambar's big gland)
    // the white muzzle band behind the nose, round the upper lip and down to the chin
    const lip = smooth(nose[0] - snout * 0.75, nose[0] - snout * 0.45, p.x) * smooth(sn[1] + hr[1] * 0.25, sn[1] - hr[1] * 0.05, p.y);
    out.lerp(white, f.band * lip);
    // the chin and lower lip white, with a dark spot at each side of the chin
    out.lerp(white, f.chin * smooth(nose[0] - snout * 1.4, nose[0] - snout * 0.9, p.x) * smooth(sn[1] - hr[1] * 0.35, sn[1] - hr[1] * 0.6, p.y));
    out.lerp(black, f.spot * blob(p, [nose[0] - snout * 0.55, sn[1] - hr[1] * 0.5, hr[2] * 0.42], [snout * 0.2, hr[1] * 0.16, hr[2] * 0.3]));
    // the black wet nose: the muzzle's tip
    out.lerp(black, smooth(nose[0] - snout * 0.32, nose[0] - snout * 0.16, p.x) * smooth(sn[1] - hr[1] * 0.2, sn[1], p.y));
    // the white throat patch, high on the throat behind the jaw
    out.lerp(white, f.throat * blob(p, [hp[0] - hr[0] * 0.55, hp[1] - hr[1] * 1.15, 0], [hr[0] * 0.55, hr[1] * 0.45, hr[2] * 1.4]) * smooth(-0.2, 0.3, -u.y));
    return out;
  };
}

const MAMMALS = {
  deer: s => {
    const L = s.len, H = s.h, leg = s.leg, by = leg + H * 0.5;
    // slender: the small deer's build fitted to photos of black-tailed deer (aesthetics s7): a shallower
    // body with a level back, a thick neck leaving the front of the chest at a slant, the head carried
    // lower and further forward. Off, the older shared deer shape (elk, sambar, white-tailed deer).
    const fit = !!s.slender, nw = s.neckWidth ?? 0.17;
    // (per species, on the fitted build: earSize scales the ears, tailLen and tailW the tail; 1 = the black-tailed deer's)
    const es = s.earSize ?? 1, tl = s.tailLen ?? 1, tw = s.tailW ?? 1, fr = s.tailFringe ?? 0; // (tailFringe: white edges round the tail's dark top, a white-tail's)
    // (depth: the body that much shallower, the belly kept where it was, for a longer-bodied deer; snoutLen: a longer face)
    const dp = s.depth ?? 1, sl = s.snoutLen ?? 1, hs = s.headSize ?? 1, snout = H * (fit ? 0.24 * sl * hs : 0.28);
    const hrF = [H * 0.26 * hs, H * 0.21 * hs, H * 0.19 * hs]; // (headSize: the fitted head that much bigger, an elk's)
    const head = fit ? [L * 0.545, by + H * 0.62] : [L * 0.5, by + H * 0.95];
    return {
      H, leg, legR0: H * 0.12, legR1: H * 0.055, hoof: '#2a211a', neckR: H * nw, neckColor: s.neck,
      ...(fit ? {
        shoulder: -0.02 - 0.54 * (1 - dp), hip: 0.05 - 0.54 * (1 - dp), chest: 0.84 * dp, haunch: 0.84 * dp, keel: 0.16, tuck: 0.5, sag: 0.005, flatBack: 0.5,
        // slim legs over small split hooves; the hind thigh reaching back into the rump, the knee (stifle) high
        legR0: H * 0.12, legR1: H * 0.045, thighBack: H * 0.22, thighZ: 0.7, thighUp: 0.2 - (1 - dp), thighTaper: 0.75, stifle: 0.74,
        foot: (m, foot, r, o) => m.ell([foot[0] + r * 0.35, r * 0.72, foot[2]], [r * 1.35, r * 0.78, r * 0.85], '#1d1814', { part: o.part, pivot: o.pivot, lo: true, gloss: 1 }), // (a small pointed hoof, not a ball)
        legColor: s.legs || shade(s.color, -0.05), // (legs: a darker leg colour, an elk's)
        // (rump: a pale rump patch painted on the body's back end, soft-edged, not a ball stuck on)
        // (and a dark neck's cape running on over the front of the shoulders and chest with a soft edge, so there's no line where the neck meets the body)
        coatFine: false, // (the dappled coat's spots are per pixel, so the body keeps its usual rings: a finer body doubled a herd animal's triangles)
        coat: s.rump ? dappled(s, b => { const pale = col(s.rump), cape = col(s.neck || s.dark), o = col('#000').clone(); return (u, p) => o.copy(b(u, p)).lerp(pale, smooth(-0.62, -0.8, u.x) * smooth(-0.55, -0.15, u.y) * smooth(0.95, 0.75, Math.abs(u.z) * (1 + u.x) * 4))
          .lerp(cape, s.neck ? smooth(0.6, 0.82, u.x + 0.08 * u.y) : 0); }, { L, H, by }) : undefined,
        neckPath: [[L * 0.32, by + H * 0.04, 0], [L * 0.44, by + H * 0.36, 0], [L * 0.53, by + H * 0.58, 0]],
        neckRadii: [[H * 0.3, H * 0.23], [H * 0.2 * nw / 0.17, H * 0.17 * nw / 0.17], [H * 0.16 * nw / 0.17, H * 0.15 * nw / 0.17]], neckSub: 4, neckSeg: 10,
      } : {}),
      head, headR: fit ? hrF : [H * 0.3, H * 0.24, H * 0.21], snout,
      ears: 'point', ear: H * 0.34, earOut: 0.8, earBack: 0.1, earW: 0.3, headColor: s.neck ? s.neck : null,
      // (a short skull behind big ears set at its back, the eye halfway along, a slim jaw: the photos)
      ...(fit ? { eyeFwd: 0.68, jawDepth: 0.8, ...(s.muzzleDepth ? { muzzleDepth: s.muzzleDepth } : {}), ...(s.muzzleWidth ? { muzzleWidth: s.muzzleWidth } : {}), // (muzzleDepth: a deeper, blunter muzzle, an elk's)
         earFwd: -0.55, ear: H * 0.29 * es, earShape: s.earShape || 'deer', // (earShape: a sambar's round ears)
        earTurn: 0.55, earBack: 0.2, earOut: 0.95, earW: 0.45 * (s.earWide ?? 1),
        eyeR: Math.max(0.55, H * 0.05), eyeOut: 0.52, eyeColor: deerEye(), eyeFar: '#20150e', headSeg: [20, 16], headPaint: deerFace(s, H, head, hrF, snout, 0.68), noseColor: '#16120f', noseSize: 0.6,
        earColor: shade(s.color, -0.12), earInner: '#ece5d8', earCup: 0.3, earRim: shade(s.dark, -0.2) } : {}),
      extra: s.rump && !fit ? (m, b) => m.ell([-L * 0.33, b.by + H * 0.08, 0], [L * 0.12, H * 0.34, H * 0.36], s.rump) : null,
      // (tailTop: a black-tailed deer's tail is dark on the outer side, pale only underneath)
      tail: fit ? (m, b) => {
        // a flat tail hanging from just under the rump's top down over the white rump: dark on the
        // outer side (all black on a black-tailed deer), white underneath against the rump
        const ty = 0.3 - (1 - dp), base = [-L * 0.44, b.by + H * ty, 0], pale = col('#f2ede4'), dark = col(s.tailTop || s.color); // (ty: under the rump's top, lower on a shallower body)
        rumpTail(m, [base, [-L * 0.47, b.by + H * (ty - 0.18 * tl), 0], [-L * (0.47 + 0.008 * tl), b.by + H * (ty - 0.38 * tl), 0]], [[H * 0.06 * tw, H * 0.085 * tw], [H * 0.055 * tw, H * 0.075 * tw], [H * 0.035 * tw, H * 0.04 * tw]],
          u => tmp.copy(pale).lerp(dark, smooth(-0.45, 0.05, u.y) * (1 - fr * smooth(0.5, 0.85, Math.abs(u.z)))), { sub: 2, seg: 8, capRings: 2, root: H * 0.06, fillet: [1.8, 2.6, 0.4] });
      } : (m, b) => {
        const pale = col(s.rump || shade(s.belly, 0.4)), dark = s.tailTop && col(s.tailTop);
        const top = dark ? u => tmp.copy(dark).lerp(pale, smooth(0, 0.3, u.x)) : pale;
        m.ell([-L * 0.45, b.by + H * 0.28, 0], [H * 0.12, H * 0.2, H * 0.1], top, { part: P.TAIL, pivot: [-L * 0.42, b.by + H * 0.35, 0], rot: [0, 0, -0.5] });
      },
      antlers: s.antlers ? (m, hp, hr, hd) => {
        const first = m.parts.length; // (a rack in velvet is reshaped once both sides are built: velvetRack)
        for (const side of [1, -1]) {
          const z = side * hr[2] * 0.5, base = [hp[0] + hr[0] * (fit ? 0.05 : -0.3), // (the slender deer's short skull: the roots over its cranium, between the eye and the ears)
            hp[1] + hr[1] * 0.7, z];
          const r = H * 0.05, bone = '#cdb994', tip = '#efe6d0';
          // The antler year (data/antler-year.js): just cast, two short furred pedicles with a dark
          // scab on top; in velvet, the rack drawn smaller about its root (antlerGrow), soft and
          // rounded (every surface pushed out a little, so tips end in blunt knobs) under a brown-grey
          // skin that doesn't shine; antlerGrow undefined is the hard rack.
          if (s.antlerGrow === 0) {
            const fur = col(shade(s.color, -0.15)), scab = col('#3a2a22');
            const f0 = m.parts.length;
            m.limb(base, [base[0] - H * 0.01, base[1] + H * 0.06, z + side * H * 0.02], r * 0.95, r * 0.85, u => tmp.copy(fur).lerp(scab, smooth(0.6, 0.95, u.y)), { ...hd, seg: 7 });
            for (const g of m.parts.slice(f0)) g.userData = { ...g.userData, matte: true }; // (fur and scab don't shine)
            continue;
          }
          const point = (x, y, spread) => [base[0] + H * x, base[1] + H * y, z + side * H * spread];
          const branch = (a, b, thick = 0.7) => m.limb(a, b, r * thick, r * 0.16, tip, { ...hd, caps: false });
          if (s.antlers === 'mule') {
            // Black-tailed bucks: the rack forks, rather than having tines along one beam.
            const stem = point(-0.12, 0.35, 0.2);
            m.limb(base, stem, r, r * 0.8, bone, hd);
            for (const x of [-0.38, 0.18]) {
              const fork = point(x, 0.7, 0.4);
              m.limb(stem, fork, r * 0.8, r * 0.5, bone, hd);
              branch(fork, point(x - 0.17, 1.03, 0.48));
              branch(fork, point(x + 0.15, 1.0, 0.58));
            }
            continue;
          }
          if (s.antlers === 'whitetail' || s.antlers === 'sambar') {
            // White-tailed racks curl forward; sambar stags have a simple three-point rack.
            const white = s.antlers === 'whitetail';
            const beam = white ? [point(-0.18, 0.24, 0.28), point(-0.1, 0.44, 0.5), point(0.24, 0.52, 0.54), point(0.52, 0.44, 0.32)] // (out and back, then curving forward and in over the face: a white-tail's main beam, the tines standing up off it)
              : [point(-0.14, 0.35, 0.18), point(-0.33, 0.72, 0.3), point(-0.48, 1.02, 0.34)];
            let prev = base;
            beam.forEach((pt, n) => { m.limb(prev, pt, r * (1 - n * 0.18), r * (0.8 - n * 0.18), bone, hd); prev = pt; });
            branch(beam[0], point(0.23, 0.55, 0.18));
            if (white) for (const n of [1, 2]) branch(beam[n], [beam[n][0] + H * 0.06, beam[n][1] + H * 0.3, beam[n][2] + side * H * 0.03]); // (tines a third of the beam's length, leaning a little forward)
            else branch(beam[1], point(-0.08, 1.0, 0.42));
            continue;
          }
          if (s.antlers === 'roe') {
            // Roe bucks: short, rough, upright antlers with three points, a fork near the top and one tine forward
            const top = point(-0.06, 0.62, 0.12), mid = point(-0.03, 0.36, 0.1);
            m.limb(base, mid, r * 0.9, r * 0.7, bone, hd); m.limb(mid, top, r * 0.7, r * 0.3, tip, { ...hd, caps: false });
            branch(mid, point(0.16, 0.48, 0.12), 0.55); branch(point(-0.05, 0.5, 0.11), point(-0.2, 0.62, 0.1), 0.5);
            continue;
          }
          if (s.antlers === 'palmate') {
            // Palmate (fallow bucks, from Commons photos): an ordinary round antler below, a thick beam
            // rising up, out and a little back with a brow tine low and a trez tine a third of the way up,
            // both curving forward and up; only above the trez does the beam flatten, into a palm that
            // fans out up and back like a spread hand: a front point (the guard) and longer flat fingers
            // round its top, short spellers down its back edge. The palm's face turns forward and out,
            // so it reads broad both side on and head on. The rack stands about a head and a half tall.
            const fb = '#b49a72', ft = '#e6dac0', rb = H * 0.042; // (fallow antler: browner than the bone default, pale tips)
            const paint = u => tmp.copy(col(fb)).lerp(col(ft), smooth(0.1, 1, u.x) * 0.5);
            const b1 = point(-0.05, 0.2, 0.13), b2 = point(-0.12, 0.38, 0.26), p0 = point(-0.2, 0.53, 0.35);
            tube(m, [base, b1, b2, p0], [rb * 1.12, rb, rb * 0.92, rb * 0.85], fb, { ...hd, sub: 3, seg: 9 });
            const tine = (pts, r0) => tube(m, pts, [r0, r0 * 0.7, r0 * 0.18], paint, { ...hd, sub: 3, seg: 7, capRings: 2 });
            tine([point(-0.01, 0.07, 0.08), point(0.11, 0.13, 0.1), point(0.2, 0.24, 0.1)], rb * 0.72);   // brow tine
            tine([point(-0.1, 0.31, 0.21), point(0.01, 0.39, 0.25), point(0.08, 0.5, 0.26)], rb * 0.62); // trez tine
            // the palm's plane: through its hub, facing forward and out; every point of it is laid on the plane
            const hub = point(-0.31, 0.71, 0.43), nl = Math.hypot(0.55, 0.12, 0.83), n = [0.55 / nl, 0.12 / nl, side * 0.83 / nl];
            const flat = q => { const d = (q[0] - hub[0]) * n[0] + (q[1] - hub[1]) * n[1] + (q[2] - hub[2]) * n[2]; return [q[0] - n[0] * d, q[1] - n[1] * d, q[2] - n[2] * d]; };
            const across = (a, b) => { const t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]], l = Math.hypot(...w); return w.map(v => v / l); };
            const thin = H * 0.015;
            // Above the trez the beam carries on up and back, flattening only a little (Cole: not a solid
            // paddle, branching like antlers), and branches: flattened tines spring off it one after
            // another and fan up and back (the guard forward first, the last turning down the back),
            // the gaps between them open; short spellers off its back edge lower down.
            const crown = flat(point(-0.56, 0.96, 0.56)), mid = flat([(hub[0] + crown[0]) / 2, (hub[1] + crown[1]) / 2 + H * 0.02, (hub[2] + crown[2]) / 2]);
            tube(m, [p0, hub, mid, crown], [[rb * 0.85, rb * 0.85], [H * 0.06, thin * 1.7], [H * 0.085, thin * 1.5], [H * 0.075, thin * 1.3]], paint, { ...hd, up: across(p0, crown), sub: 3, seg: 9, capRings: 2 });
            const on = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
            // [root on the beam, tip, root half-width]: each tine bends a little toward the beam's run as it leaves it
            for (const [root, x, y, sp, w] of [[on(hub, mid, 0.15), -0.2, 1.1, 0.52, 0.04], [on(mid, crown, 0.05), -0.37, 1.22, 0.58, 0.042],
              [on(mid, crown, 0.75), -0.53, 1.24, 0.61, 0.042], [crown, -0.71, 1.14, 0.63, 0.04], [crown, -0.86, 0.98, 0.61, 0.036]]) {
              const tip = flat(point(x, y, sp)), bend = flat(on(on(root, tip, 0.5), crown, -0.08));
              tube(m, [root, bend, tip], [[H * w * 1.3, thin * 1.1], [H * w * 0.7, thin * 0.8], [H * 0.006, thin * 0.4]], paint, { ...hd, up: across(root, tip), sub: 3, seg: 7, capRings: 1 });
            }
            // spellers: short points off the beam's back edge below the branches, leaning back and up
            for (const [f, dx, dy] of [[0.55, -0.08, 0.02], [0.95, -0.09, 0.04]]) {
              const a = on(p0, hub, f), b = flat([a[0] + H * dx, a[1] + H * dy, a[2] + side * H * 0.02]);
              tube(m, [flat(a), b], [[H * 0.022, thin], [H * 0.005, thin * 0.5]], paint, { ...hd, up: across(a, b), sub: 2, seg: 6, capRings: 1 });
            }
            continue;
          }
          const beam = [[base[0] - H * 0.12, base[1] + H * 0.35, z + side * H * 0.22], [base[0] - H * 0.38, base[1] + H * 0.7, z + side * H * 0.42],
            [base[0] - H * 0.66, base[1] + H * 0.95, z + side * H * 0.5], [base[0] - H * 0.9, base[1] + H * 1.05, z + side * H * 0.42]];
          let prev = base;
          beam.forEach((pt, n) => { m.limb(prev, pt, r * (1 - n * 0.12), r * (0.9 - n * 0.14), n === 3 ? tip : bone, hd); prev = pt; });
          // brow tine forward, then upswept tines along the beam
          m.limb(beam[0], [beam[0][0] + H * 0.32, beam[0][1] + H * 0.1, beam[0][2] + side * H * 0.05], r * 0.7, r * 0.2, tip, { ...hd, caps: false });
          const lean = s.antlers === 'elk' ? 0.2 : 0.08; // (an elk's tines reach forward off the swept-back beam)
          for (const n of [1, 2, ...(s.antlers === 'elk' ? [3] : [])]) m.limb(beam[n], [beam[n][0] + H * lean, beam[n][1] + H * 0.34, beam[n][2] + side * H * 0.04], r * 0.65, r * 0.18, tip, { ...hd, caps: false });
        }
        if (s.velvet) velvetRack(m.parts.slice(first), [hp[0] + hr[0] * (fit ? 0.05 : -0.3), hp[1] + hr[1] * 0.7, hr[2] * 0.5], s.antlerGrow, H, s.color);
      } : null,
    };
  },
  canine: s => {
    // Lean runners, from side-on photos of coyotes and foxes (model-pass-2 s5; chest and hips restored
    // model-pass-3 s2): a deep chest running out in front of the forelegs over a mild waist, slim legs whose thighs run back into the rump (thighBack, stifle),
    // slim ankles over small oval paws. depth: the body that much shallower than the sprite's h, so the
    // legs read long (a coyote's) while feet, gait and head size stay; legs: a fox's dark stockings;
    // brush: a fox's thick tail carried long and low, nearly to the ground
    const L = s.len, Hs = s.h, dp = s.depth ?? 1, H = Hs * dp, leg = s.leg, by = leg + H * 0.5;
    // a gray fox: grizzled grey above, rust along the neck and flanks, a white throat, big ears,
    // and a bushy tail with a black stripe down the top and a black tip
    const fox = !!s.fox, brush = fox || !!s.brush, rust = col(s.dark), black = col('#1e1a18'), white = col(s.belly);
    const grizzle = c => u => tmp.copy(c(u)).multiplyScalar(0.9 + hash3(Math.round(u.x * 20), Math.round(u.y * 10), Math.round(u.z * 10)) * 0.16);
    const neckFur = grad(s.color, s.belly, -0.1, 0.45);
    const flankRust = b => u => tmp.copy(b(u)).lerp(rust, smooth(-0.18, -0.36, u.y) * smooth(-0.72, -0.5, u.y)); // (soft edged, not a painted band)
    return {
      H, leg, legR0: Hs * 0.15, legR1: Hs * 0.062, neckR: Hs * 0.26, legColor: s.legs || (fox ? shade(s.dark, -0.1) : shade(s.color, -0.12)), paws: true,
      wide: 0.92, tuck: 0.34, rumpTuck: 0.3, keel: 0.2, chest: 0.97 / dp, haunch: 0.95 / dp, sag: 0.02, // (a deep chest and brisket in front of the forelegs, full whatever depth is, over a mild waist into full hips: batch 2's lean build lost the chest and tucked the hips, Cole)
      thighBack: H * 0.18, thighZ: 0.75, thighUp: 0.06, thighTaper: 0.6, stifle: 0.72, shoulderTaper: 1, // (the thigh tapering up into the rump, the shoulder into the chest: no rim on the flank)
      legSub: m => m.close ? 5 : undefined, front: 0.47, /* (the chest's front, the brisket, out ahead of the forelegs) */ paw: 1.3, pawH: 0.85, pawW: 0.78, // (small oval paws under slim ankles)
      coat: fox ? b => grizzle(flankRust(b)) : null,
      head: [L * 0.52, by + Hs * 0.5], headR: [Hs * 0.34, Hs * 0.3, Hs * 0.27], snout: Hs * (fox ? 0.32 : 0.36),
      neckPath: [[L * 0.3, by + Hs * 0.02, 0], [L * 0.4, by + Hs * 0.27, 0], [L * 0.52 - Hs * 0.1, by + Hs * 0.44, 0]], neckRadii: [[Hs * 0.34, Hs * 0.2], [Hs * 0.3, Hs * 0.22], [Hs * 0.25, Hs * 0.21]], neckSub: 3, neckCaps: 2, neckSeg: m => m.close ? 14 : 10, /* (the neck rooted inside the chest and rising out of its top, so the throat runs down into the brisket: a pipe off the shoulders read as all neck, Cole) */
      // (the gray fox's neck: grizzled grey above, the white throat below, rust soft along its sides; the flank's band painted round the neck read as a collar)
      neckColor: fox ? grizzle(u => tmp.copy(neckFur(u)).lerp(rust, 0.75 * smooth(0.35, 0.85, Math.abs(u.z)) * smooth(0.55, 0.05, u.y))) : undefined,
      ears: 'point', ear: Hs * (fox ? 0.46 : 0.38), earW: fox ? 0.38 : 0.32, earOut: 0.15, earBack: 0.05, muzzle: grad(s.color, s.belly, -0.1, 0.4),
      face: fox ? (m, hp, hr, hd) => {
        m.ell([hp[0] + hr[0] * 0.35, hp[1] - hr[1] * 0.55, 0], [hr[0] * 0.55, hr[1] * 0.45, hr[2] * 0.75], s.belly, hd); // white throat
        for (const side of [1, -1]) m.ell([hp[0] + hr[0] * 0.95, hp[1] - hr[1] * 0.2, side * hr[2] * 0.42], [hr[0] * 0.3, hr[1] * 0.1, hr[2] * 0.12], black, { ...hd, lo: true }); // dark muzzle line
      } : null,
      // A low forehead running into a tapered muzzle. The blunt end sits inside the nose.
      ...(s.wedgeFace && {
        headR: [Hs * 0.36, Hs * 0.255, Hs * 0.27], disc: [0.11, 0.09], bridge: 1.05,
        muzzleDepth: 0.49, muzzleWidth: 0.46, muzzleBlend: 0.72, cheeks: 0.035,
        eyeFwd: 0.81, eyeUp: 0.2, eyeOut: 0.555, eyeR: Hs * 0.044,
        earUp: 0.68, earSide: 0.59, earOut: 0.29, earTurn: 0.23, earInner: '#ba9681',
        headPaint: grad(s.color, s.belly, -0.17, 0.32), muzzle: grad(s.color, s.belly, 0.14, 0.24),
        nose: false,
        face: (m, hp, hr, hd, sn) => {
          m.ell([sn[0] + Hs * 0.426, sn[1] + Hs * 0.024, 0], [Hs * 0.055, Hs * 0.042, Hs * 0.068], black, { ...hd, lo: true, gloss: 1 });
          if (!m.close) return;
          const from = [sn[0] + Hs * 0.22, sn[1], 0];
          for (const side of [1, -1]) {
            const lip = (x, y, z) => [sn[0] + Hs * x, sn[1] - Hs * y, side * Hs * z];
            surfaceStrip(m, [m.headGeo], from, [lip(0.02, 0.014, 0.13), lip(0.21, 0.044, 0.12), lip(0.39, 0.034, 0.06), lip(0.47, 0.015, 0)],
              { ...hd, width: Hs * 0.012, color: '#35271f', strength: 0.8, sub: 2 });
          }
        },
      }),
      tail: (m, b) => {
        // grown out of the rump below the topline (rumpTail), narrow at the root, bushing out along
        // its length and carried low: a coyote's hangs to the hocks, a fox's brush runs long and low,
        // its tip near the ground; the tip painted on (black, or the red fox's white tailTip), never a ball
        const tipC = col(s.tailTip || (fox ? '#1e1a18' : s.dark)), y = b.by, o = { sub: 2, seg: 9, capRings: 2 };
        const fur = grad(s.color, s.belly), tail = (u, p) => tmp.copy(fur(u)).lerp(tipC, smooth(0.5, 0.82, u.x));
        if (brush) {
          const paint = fox ? grizzle(u => u.x > 0.8 ? black : u.y > 0.55 ? black : u.y < -0.4 ? rust : fur(u)) : (u, p) => tmp.copy(fur(u)).lerp(tipC, smooth(0.78, 0.9, u.x));
          rumpTail(m, [[-L * 0.4, y + Hs * 0.1, 0], [-L * 0.47, y + Hs * 0.06, 0], [-L * 0.56, y - Hs * 0.12, 0], [-L * 0.67, y - Hs * 0.38, 0], [-L * 0.77, y - Hs * 0.62, 0], [-L * 0.83, y - Hs * 0.74, 0]],
            [Hs * 0.17, Hs * 0.15, Hs * 0.22, Hs * 0.26, Hs * 0.23, Hs * 0.1], paint, o);
          return;
        }
        rumpTail(m, [[-L * 0.4, y + Hs * 0.12, 0], [-L * 0.47, y + Hs * 0.1, 0], [-L * 0.54, y - Hs * 0.1, 0], [-L * 0.6, y - Hs * 0.38, 0], [-L * 0.65, y - Hs * 0.66, 0], [-L * 0.67, y - Hs * 0.88, 0]],
          [Hs * 0.17, Hs * 0.14, Hs * 0.17, Hs * 0.19, Hs * 0.15, Hs * 0.05], tail, o);
      },
    };
  },
  feline: s => {
    // Jaguars carry their bulk in the chest and thighs, with tapered wrists and compact paws,
    // but stay compact: a tucked belly, a body no deeper than the legs are long, a broad (not huge) head.
    // Lionesses keep lion proportions and a tail tuft without inheriting a jaguar's stocky build.
    const lion = !!(s.lion || s.mane), k = s.stocky && !lion ? 1 : 0;
    // A plain coat (no spots, rosettes, clouds, stripes or bobbed tail: the cougar), shaped against
    // side-on photos of real cougars (tools/animal-photo-overlay.html): long legs under a shallow body.
    const plain = !(lion || k || s.clouds || s.spotted || s.cheetah || s.rosettes || s.bobtail || s.stripes);
    // chains: an ocelot's markings, from photos of real ocelots: chains of open dark-rimmed links along
    // the flanks (rosettes with chains), solid spots on the legs and belly, a painted face (ocelotFace),
    // a ringed tail with a dark tip, black ear backs with a pale spot
    const oc = !!s.chains;
    // fit: the cougar's photo-fitted face (2026-11-26/27: brow ridges, deep-set forward eyes, narrow cat skull,
    // whisker pads and mouth line). Cole set it aside on 2026-11-27 for the week-old round head (the shared
    // cat head: smooth forehead into the muzzle, friendly), keeping the pink nose, painted round-pupil eyes,
    // soft tear marks and the newer ears. true brings the fitted face back.
    const fit = false;
    const L = s.len, H = s.h * (1 + k * 0.02), leg = s.leg * (lion ? 0.95 : k ? 0.92 : plain ? 1 : 0.85), by = leg + H * 0.5;
    const hs = lion ? (s.mane ? 1.1 : 1) : 1 + k * 0.08;
    // (The Sumatran tiger, stripes, has a builder of its own: see tiger.)
    // Sunda clouded leopard (clouds): long and low, dark-rimmed cloud blotches, a huge thick ringed tail.
    // Leopard cat (spotted): small, tawny with solid black spots and dark lines over the head.
    const dk = col(s.dark), base = grad(s.color, s.belly || s.color, -0.3, 0.5);
    const coat = s.clouds ? b => cloudCoat(b, s.dark, H * 0.42) : k ? () => jaguarCoat(s, H, by) : null;
    // (markings drawn per pixel: coatSpots, coatRings)
    const legColor = s.clouds ? felineSpots(s, H, solid(shade(s.color, -0.05)), H * 0.16)
      : s.spotted ? felineSpots(s, H, solid(shade(s.color, 0.05)), H * 0.1)
      : k ? felineSpots(s, H) : oc ? felineSpots(s, H, solid(shade(s.color, 0.04)), H * 0.066)
      : s.rosettes || s.cheetah ? felineSpots(s, H, solid(shade(s.color, 0.03)), H * 0.08) : null; // (a leopard's and a cheetah's legs spotted down to the paws, with the body's coat back)
    // rings round the tail, n of them, a fraction f of the way to the dark colour
    const ring = (n, f) => pixelCoat('rings', solid(s.color), [n, 0.19, 0, 0, 2, 2, -2, 0], tmp.copy(col(s.color)).lerp(dk, f));
    return {
      H, leg, wide: lion && !s.mane ? 0.94 : k ? 0.9 : 1, chest: plain ? 0.84 : 1 - k * 0.03,
      felineWalk: plain, // The bend heights match this build’s longer legs.
      haunchBulk: plain ? 0.3 : undefined, arch: plain ? 0.13 : undefined, tuck: plain ? 0.5 : undefined, shoulderBulk: plain ? 0.06 : undefined, shoulderTaper: plain ? 1 : undefined, thighTaper: plain ? 0.35 : undefined, thighZ: plain ? 0.75 : undefined, pawH: plain ? 1.15 : undefined, pawW: plain ? 0.78 : undefined, // (an athletic cat: a defined haunch, a back rising gently over the loin, legs growing out of the body, compact paws)
      shoulder: lion ? 0.09 : k ? 0.07 : 0.04, haunch: lion ? 0.94 : k ? 0.9 : plain ? 0.82 : 1, sag: lion ? 0.01 : k ? -0.02 : 0.04,
      legR0: H * (lion ? (s.mane ? 0.19 : 0.18) : k ? 0.205 : s.cheetah ? 0.16 : plain ? 0.2 : oc ? 0.15 : 0.22),
      legR1: H * (lion ? 0.085 : k ? 0.09 : s.cheetah ? 0.09 : plain ? 0.085 : oc ? 0.075 : 0.14), // (an ocelot's too: slim wrists over broad paws, not tubes) // (a plain cat's slim ankle under a full forearm and thigh)
      // (a plain cat: the hind thigh runs back into the rump, the legs taper to slim ankles over big paws)
      thighBack: plain || oc ? H * 0.18 : 0, paw: plain ? 1.4 : oc ? 1.5 : 1, legSub: plain ? 8 : undefined, stifle: plain || oc ? 0.72 : undefined, legSeg: plain ? 16 : undefined,
      ...(oc ? { pawH: 1.1, pawW: 0.85, shoulderTaper: 1, thighTaper: 0.35, thighZ: 0.75, noseSize: 0.8, muzzleWidth: 0.5, eyeFar: '#4a3016' } : {}), // (eyeFar: plain amber-brown eyes on the usual model, where a painted eye is a pixel or two) // (an ocelot's legs taper as the cougar's do, to big round forepaws: the photos' paws are broad)
      neckR: H * (lion ? 0.25 : fit ? 0.23 : oc ? OCELOT_HEAD.neck : 0.3 - k * 0.02), jawDepth: fit ? 0.72 : undefined, skullUnder: fit ? 0.75 : undefined, // (a plain cat: a lean throat under a clean jaw)
      // (body spots and rosettes per pixel, back from a stray comment that hid them 2026-11-27 to 2026-12-09; coatFine false: the per-pixel coat needs only the plain outline, so no cat costs more triangles than it did plain)
      dots: s.cheetah ? [s.dark, 9, 0.2] : s.spotted ? [s.dark, 11, 0.21] : s.bobtail ? [shade(s.color, -0.4), 13, 0.16] : null, rosettes: s.rosettes, coatFine: !k && (s.cheetah || s.spotted || s.bobtail || s.rosettes) ? false : undefined, // (not the jaguar: its coat is painted on the vertices, jaguarCoat, and needs the fine loft)
      coat, legColor, fine: s.clouds ? 2 : lion, detail: !!(lion || k || plain), legRings: legColor ? 8 : undefined,
      neckSeg: oc ? m => m.close ? 14 : null : undefined, // (an ocelot's neck stripes on a finer neck, on the close-up only; its chains drawn per pixel over the plain body outline)
      noseColor: oc ? '#a0645a' : undefined, earColor: oc ? s.dark : plain ? shade(s.dark, -0.15) : null, earSpot: oc ? '#eee5d5' : undefined, // (an ocelot's brick-pink nose)
      paws: true, toes: plain ? 4 : true, // soft, articulated paws
      // (a plain cat carries a slightly smaller head lower and a little further forward, the skull's top
      // about level with the back, as the photos show)
      head: plain ? [L * 0.55, by + H * 0.14] :  [L * 0.5, by + H * (lion ? 0.3 : 0.38 - k * 0.1)], headR: oc ? OCELOT_HEAD.hr.map(v => v * H) : [H * (lion ? 0.34 : fit ? 0.33 : 0.36) * hs, H * (lion ? 0.31 : fit ? 0.3 : 0.33) * hs, H * (lion ? 0.32 : fit ? 0.24 : 0.34) * hs], snout: H * 0.15 * hs,
      nose: lion || k || plain ? false : undefined, eyeR: lion ? H * 0.038 : plain ? H * 0.0525 : oc ? H * OCELOT_HEAD.er : undefined, // (a plain cat's eyes a little bigger than the shared size, Cole 2026-11-27)
      // (crown: a cougar's skull is broad across the top with the ears at its corners; head on, the shared head was a pear)
      ears: lion ? 'none' : s.bobtail ? 'point' : 'round', ear: H * (s.bobtail ? 0.2 : k ? 0.18 : oc ? 0.28 : s.rosettes || s.cheetah ? 0.27 : s.clouds ? 0.22 : plain ? 0.185 : 0.24), earTurn: fit ? 0.6 : oc ? 0.15 : undefined, earUp: fit ? 0.55 : undefined, earSide: fit ? 0.82 : undefined, crown: fit ? 0.3 : undefined, cheeks: fit ? 0.32 : undefined, pads: fit ? 0.15 : undefined, cleft: fit ? 0.4 : undefined, muzzleTaper: fit ? 0.85 : undefined, muzzleBlend: fit ? 0.6 : undefined, bridge: fit ? 0.75 : undefined, earWidth: plain ? 1.08 : oc ? 0.72 : undefined, earInner: plain ? '#b58a6c' : oc ? '#dccbb0' : undefined, // (an ocelot's ears tall and rounded, pale inside) earOut: 0.2, earBack: 0.1, earW: s.bobtail ? 0.55 : 0.45, tufts: s.bobtail, muzzle: fit ? plainFace(s, H, L, by).muzzle : oc ? ocelotFace(s, H, L, by) : grad(s.color, s.belly, 0.1, 0.4),
      // (a plain cat, the cougar: ear backs dark, amber eyes, a pinkish-brown nose)
      eyeColor: fit ? cougarEye(H, hs) : oc ? cougarEye(H, hs, '#b07a2c', '#5a3814', 0.3) : undefined, ...(oc ? { eyeFwd: OCELOT_HEAD.eye[0], eyeUp: OCELOT_HEAD.eye[1], eyeOut: OCELOT_HEAD.eye[2] } : {}), // (an ocelot's amber eyes, forward on its narrower head) // (the round head: plain black eyes, Cole 2026-11-27) eyeFwd: fit ? 0.84 : undefined, eyeOut: fit ? 0.4 : plain ? 0.72 : undefined, muzzleDepth: fit ? 0.4 : undefined, brow: fit ? 0.14 : undefined, noseColor: plain ? '#7d5246' : undefined,
      neckColor: oc ? ocelotFace(s, H, L, by, true) : undefined, // (the neck painted apart, so the face's stripes stay on the face)
      headPaint: fit ? plainFace(s, H, L, by).head : oc ? pixelCoat('spots', ocelotFace(s, H, L, by), [H * 0.05, L * 0.5, by + H * 0.38, H, 1, OCELOT_HEAD.hr[0] * OCELOT_HEAD.eye[0], OCELOT_HEAD.hr[1] * OCELOT_HEAD.eye[1], OCELOT_HEAD.z], s.dark) : s.clouds ? felineSpots(s, H, base, H * 0.1) : k ? felineSpots(s, H, undefined, H * 0.09)
        : s.rosettes || s.cheetah || s.spotted || s.bobtail ? felineSpots(s, H, base, H * 0.07) : null, // (small solid spots on the head)
      face: (m, hp, hr, hd, sn) => {
        if (plain) {
          const e = m.eyeAt, r = Math.max(0.55, H * 0.045), noseX = sn[0] + H * 0.15 * hs * 1.22;
          // the nose: pink and softly triangular (broad on top, narrowing down to the cleft; bigger and pink, Cole 2026-11-27), lying
          // on the slope of the muzzle's tip rather than a ball on it
          // (the round head's fuller muzzle reaches further: the nose sits on its tip, and broader there: nb)
          const nc = fit ? [noseX - r * 0.12, sn[1] + hr[1] * 0.16] : [noseX + r * 0.18, sn[1] + hr[1] * 0.12], tilt = -0.55, ct = Math.cos(tilt), st = Math.sin(tilt);
          sculpt(m, d => { const nb = fit ? 1 : 1.3, x = d.x * r * 0.42 * nb, y = d.y * r * 0.75 * nb, z = d.z * r * 1.5 * nb * (0.22 + 0.78 * (d.y + 1) / 2); return [nc[0] + x * ct - y * st, nc[1] + x * st + y * ct, z]; }, '#b8746c', { ...hd, gloss: 1 }, SPH);
          // Brows and tear marks laid on the head itself, so they follow the face and grow out of the fur:
          // each brow a low ridge over the eye, slanting down to its inner end (the alert, serious look),
          // where a short dark tear mark starts and runs down past the eye's inner corner
          const er = H * 0.0525; // (the eye's radius: brows, tear marks and the highlight follow it)
          const from = [e[0] - er * 1.6, e[1], 0];
          for (const side of [1, -1]) {
            const z = side * e[2];
            if (fit) surfaceStrip(m, [m.headGeo], from, [[e[0] - er * 1.5, e[1] + er * 0.9, z * 1.2], [e[0] - er * 0.5, e[1] + er * 1.0, z * 1.1], [e[0] + er * 0.4, e[1] + er * 0.85, z * 0.95], [e[0] + er * 1.1, e[1] + er * 0.5, z * 0.8]],
              { ...hd, width: [er * 0.9, er * 1.2, er * 1.1, er * 0.8], lift: [er * 0.3, er * 0.5, er * 0.5, er * 0.3], strength: [0, 0, 0.15, 0.35], color: '#6a4c38' });
            if (fit) surfaceStrip(m, [m.headGeo], from, [[e[0] + er * 0.8, e[1] + er * 0.7, z * 0.8], [e[0] + er * 1.0, e[1] - er * 0.1, z * 0.72], [e[0] + er * 1.35, e[1] - er * 0.9, z * 0.6]],
              { ...hd, width: [er * 0.3, er * 0.34, er * 0.2], strength: [0.45, 0.7, 0.05], color: '#4a3427' });
          }
          // a small highlight on each eye, up and forward of the pupil, so the eye reads from a distance
          const first = m.parts.length;
          if (fit) for (const side of [1, -1]) {
            const g0 = [0.894, 0.036, side * 0.447], g1 = [g0[0] - 0.1, g0[1] + 0.55, g0[2]], gl = Math.hypot(...g1), g = g1.map(v => v / gl * er * 0.96); // (the gaze, turned up)
            m.ell([e[0] + g[0], e[1] + g[1], side * e[2] + g[2]], [er * 0.11, er * 0.11, er * 0.11], '#fff8ec', { ...hd, lo: true, gloss: 2 });
          }
          for (let i = first; i < m.parts.length; i++) m.parts[i].userData = { ...m.parts[i].userData, eye: true };
          // two whisker pads under the nose, either side of a small cleft: soft swellings of the muzzle itself
          const mzIn = [sn[0] + H * 0.15 * hs * 0.3, sn[1], 0];
          const padsFrom = m.parts.length;
          if (fit) for (const side of [1, -1]) surfacePatch(m, [m.headGeo], mzIn, [noseX - r * 0.8, nc[1] - r * 1.35, side * r * 1.0], { ...hd, r: [r * 1.4, r * 1.15], lift: r * 0.38, rings: 6, segs: 16, color: s.belly, strength: 0.3 }); // (big enough that the two together make the front of the muzzle, as a real cougar's do)
          // the mouth: a short soft line on the muzzle, down from the nose between the pads (the cleft),
          // then back under each pad to the corner of the mouth
          const mf = [sn[0] + H * 0.15 * hs * 0.3, sn[1], 0], ny = nc[1] - r * 0.45, cy = nc[1] - r * 1.15;
          const muzzleTop = [m.headGeo, ...m.parts.slice(padsFrom, padsFrom + 2)]; // (the mouth line lies over the pads)
          if (fit) surfaceStrip(m, muzzleTop, mf, [[noseX - r * 0.15, ny, 0], [noseX - r * 0.2, (ny + cy) / 2, 0], [noseX - r * 0.25, cy, 0]], { ...hd, width: r * 0.1, strength: [0.35, 0.4, 0.45], color: '#3a2a20' });
          if (fit) for (const side of [1, -1]) surfaceStrip(m, muzzleTop, mf, [[noseX - r * 0.25, cy, 0], [noseX - r * 0.7, cy - r * 0.3, side * r * 0.8], [noseX - r * 1.45, cy - r * 0.5, side * r * 1.35], [noseX - r * 2.1, cy - r * 0.45, side * r * 1.65]],
            { ...hd, width: [r * 0.1, r * 0.09, r * 0.08, r * 0.06], strength: [0.4, 0.35, 0.22, 0], color: '#3a2a20' });
        }
        if (k) m.ell([hp[0] + hr[0] * 0.78 + H * 0.15 * hs * 1.18, hp[1] - hr[1] * 0.17, 0], [H * 0.045, H * 0.035, H * 0.075], '#34251d', hd);
        if (lion || k) for (const side of [-1, 1]) {
          // Set the eye into a narrow lid, with a little light on the lower rim.
          m.ell([hp[0] + hr[0] * 0.4, hp[1] + hr[1] * 0.17, side * hr[2] * 0.8], [H * 0.095, H * 0.023, H * 0.035], s.belly, hd);
          for (let row = 0; row < 3; row++) {
            const x = hp[0] + hr[0] * (0.83 + row * 0.12), y = hp[1] - hr[1] * (0.34 + row % 2 * 0.12), z = side * hr[2] * 0.5;
            m.ell([x, y, z], [H * 0.017, H * 0.013, H * 0.015], '#443428', { ...hd, fine: false, lo: true });
            tube(m, [[x, y, z], [x - H * 0.035, y + H * 0.01, z + side * H * 0.08], [x - H * (0.12 + row * 0.025), y + H * (0.025 - row * 0.025), z + side * H * (0.19 + row * 0.025)]], [H * 0.004, H * 0.003, H * 0.001], '#d5c7aa', { ...hd, sub: 2, seg: 4 });
          }
        }
        if (lion) {
          // A low brow and a broad, flat nose on a short, deep muzzle.
          for (const side of [-1, 1]) {
            m.ell([hp[0] + hr[0] * 0.37, hp[1] + hr[1] * 0.5, side * hr[2] * 0.74], [H * 0.12, H * 0.022, H * 0.07], s.color, { ...hd, rot: [0, 0, -0.16] });
            m.ell([hp[0] - hr[0] * 0.3, hp[1] + hr[1] * 0.86, side * hr[2] * 0.83], [H * 0.065, H * 0.09, H * 0.075], shade(s.mane || s.color, -0.25), hd);
            m.ell([hp[0] - hr[0] * 0.2, hp[1] + hr[1] * 0.87, side * hr[2] * 0.84], [H * 0.04, H * 0.065, H * 0.055], s.color, hd);
          }
          const noseX = hp[0] + hr[0] * 0.78 + H * 0.15 * hs * 1.18;
          m.ell([noseX, hp[1] - hr[1] * 0.17, 0], [H * 0.045, H * 0.04, H * 0.078], '#34251d', hd);
          m.limb([noseX, hp[1] - hr[1] * 0.28, 0], [noseX - H * 0.025, hp[1] - hr[1] * 0.49, 0], H * 0.013, H * 0.01, '#34251d', { ...hd, caps: false });
        }
        if (lion || k) for (const side of [-1, 1]) tube(m, [[hp[0] + hr[0] * 0.72, hp[1] - hr[1] * 0.58, side * hr[2] * 0.37], [hp[0] + hr[0] * 1.1, hp[1] - hr[1] * 0.57, side * hr[2] * 0.34]], [H * 0.01, H * 0.007], '#443428', { ...hd, sub: 3, seg: 5 });
        // (pale whisker pads; a plain cat's a little smaller and lower, off the cheek under the eye)
        if (!fit && !oc) for (const side of [-1, 1]) m.ell([hp[0] + hr[0] * 0.9, hp[1] - hr[1] * 0.3, side * hr[2] * 0.24], [hr[0] * 0.33, hr[1] * 0.24, hr[2] * 0.34], s.belly || s.color, hd);
        if (fit) m.ell([hp[0] + hr[0] * 0.74, hp[1] - hr[1] * 0.54, 0], [hr[0] * 0.56, hr[1] * 0.17, hr[2] * 0.46], '#efe7dc', hd); // (a lower jaw that shows under the mouth, long enough to taper back into the jaw's line) // (a cougar's strong, rounded white chin)
        else m.ell([hp[0] + hr[0] * 0.7, hp[1] - hr[1] * 0.65, 0], [hr[0] * 0.4, hr[1] * 0.14, hr[2] * 0.39], s.belly || s.color, hd);
        const markings = s.spotted ? (m, hp, hr, hd) => {
          // two dark lines running back over the crown from between the eyes, white streaks beside them
          for (const z of [-0.18, 0.18]) m.limb([hp[0] + hr[0] * 0.55, hp[1] + hr[1] * 0.62, z * hr[2]], [hp[0] - hr[0] * 0.75, hp[1] + hr[1] * 0.72, z * hr[2] * 1.6], hr[1] * 0.07, hr[1] * 0.07, s.dark, hd);
          for (const side of [1, -1]) m.limb([hp[0] + hr[0] * 0.75, hp[1] + hr[1] * 0.45, side * hr[2] * 0.42], [hp[0] + hr[0] * 0.2, hp[1] + hr[1] * 0.85, side * hr[2] * 0.42], hr[1] * 0.06, hr[1] * 0.05, s.belly, hd);
        } : s.mane ? (m, hp, hr, hd) => {
          // One swept ruff, with a scalloped fringe and a longer dark throat/chest.
          // Deform the surface rather than stacking spherical tufts around the face.
          const ruff = SPH_XL.clone(), positions = ruff.attributes.position;
          for (let i = 0; i < positions.count; i++) {
            const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
            const angle = Math.atan2(z, y), fringe = 1 + 0.075 * Math.sin(angle * 11 + x * 5) + 0.035 * Math.cos(angle * 17 - x * 3);
            const rear = 1 - smooth(-0.9, 0.35, x), beard = Math.max(0, -y);
            positions.setXYZ(i, x - rear * 0.28 - beard * 0.12, y * fringe - rear * 0.25 - beard * 0.22, z * fringe * (1 - rear * 0.18));
          }
          ruff.computeVertexNormals();
          const mane = u => {
            const edge = smooth(-0.3, 0.8, u.x) * smooth(-0.8, 0.4, u.y);
            return tmp.copy(col(s.mane)).lerp(col(s.color), edge * 0.48).multiplyScalar(0.88 + 0.1 * Math.sin(Math.atan2(u.z, u.y) * 11 + u.x * 5));
          };
          m.add(ruff, place([hp[0] - H * 0.5, hp[1] - H * 0.04, 0], [0, 0, 0], [H * 0.65, H * 0.49, H * 0.5]), mane, hd);
          ruff.dispose();
          for (const side of [-1, 1]) {
            locks(m, [hp[0] - H * 0.88, hp[1] - H * 0.1, side * H * 0.34], [hp[0] - H * 0.3, hp[1] - H * 0.28, side * H * 0.4], 10, H * 0.25, H * 0.065, shade(s.mane, 0.03), hd, 7, [-0.35, -1, side * 0.12]);
            locks(m, [hp[0] - H * 0.68, hp[1] - H * 0.49, side * H * 0.14], [hp[0] - H * 0.31, hp[1] - H * 0.42, side * H * 0.18], 6, H * 0.24, H * 0.07, shade(s.mane, -0.15), hd, 11, [-0.25, -1, 0]);
          }
        } : s.cheetah ? (m, hp, hr, hd) => {
          // cheetah: black "tear" lines from the eyes to the mouth
          for (const side of [1, -1]) m.limb([hp[0] + hr[0] * 0.5, hp[1] + hr[1] * 0.1, side * hr[2] * 0.62], [hp[0] + hr[0] * 0.95, hp[1] - hr[1] * 0.45, side * hr[2] * 0.42], hr[1] * 0.06, hr[1] * 0.05, s.dark, { ...hd, caps: false });
        } : null;
        if (markings) markings(m, hp, hr, hd);
      },
      tail: (m, b) => {
        const base = [-L * 0.42, b.by + H * 0.15, 0], o = { part: P.TAIL, pivot: base };
        if (s.bobtail) {
          // a bobcat's short tail: out of the rump below the topline, curving down, black on top at the tip, white under it
          const bob = u => u.y < -0.2 ? col(s.belly) : u.x > 0.35 && u.y > 0.1 ? col(s.dark) : col(s.color);
          rumpTail(m, [[-L * 0.39, b.by + H * 0.16, 0], [-L * 0.46, b.by + H * 0.17, 0], [-L * 0.52, b.by + H * 0.1, 0], [-L * 0.55, b.by - H * 0.02, 0]], [H * 0.13, H * 0.11, H * 0.1, H * 0.07], bob, { sub: 2, seg: 9, capRings: 2 });
          return;
        }
        if (plain) {
          // a cougar's: long and of even width, sloping back and down from the rump in one easy line,
          // its dark tip low behind the hind feet
          // (it starts inside the rump, a little wider, and leaves the back of it below the top line,
          // so it grows out of the body without a mound over the root)
          const r = H * 0.09, tip = (u, p) => tmp.copy(col(s.color)).lerp(dk, smooth(-L * 0.78, -L * 0.84, p.x));
          rumpTail(m, [[-L * 0.38, b.by + H * 0.02, 0], [-L * 0.46, b.by - H * 0.05, 0], [-L * 0.52, b.by - H * 0.24, 0], [-L * 0.6, b.by - H * 0.52, 0], [-L * 0.7, b.by - H * 0.83, 0], [-L * 0.8, b.by - H * 1.03, 0], [-L * 0.87, b.by - H * 1.08, 0]],
            [r * 1.5, r * 1.3, r * 1.08, r, r, r, r * 0.92], tip, { sub: 5, seg: 14 });
          return;
        }
        const tl = s.clouds ? 1.45 : s.spotted ? 0.85 : s.stocky ? 0.72 : oc ? 0.62 : 1; // (an ocelot's tail shorter than its body, about half its length)
        const r = H * (s.clouds ? 0.18 : lion ? 0.065 : 0.105);
        const end = [-L * (0.42 + 0.53 * tl), b.by - H * (s.clouds ? 0.32 : 0.2), 0];
        // (spots that join into rings toward a dark tip (coatRings with A.x below 0), as on real tails: an
        // ocelot's soon, open underneath toward the root; a jaguar's about halfway; a leopard's only near the end)
        const spotRings = (n, w, join, tip, under = -2) => pixelCoat('rings', solid(s.color), [-n, w, 0.06, join, 2, tip, under, under > -2 ? 0.6 : 0], s.dark);
        const paint = oc ? spotRings(7, 0.2, 0.6, 0.88, -0.35) : k ? spotRings(6, 0.18, 0.6, 0.9) : s.rosettes ? spotRings(8, 0.16, 0.74, 0.93) : s.clouds ? ring(4.5, 0.85) : s.spotted ? ring(3, 0.65) : s.cheetah ? ring(4, 0.65) : s.color;
        const pivot = rumpTail(m, [base, [-L * (0.42 + 0.15 * tl), b.by - H * 0.08, 0],
          [-L * (0.42 + 0.32 * tl), b.by - H * 0.35, 0],
          [-L * (0.42 + 0.45 * tl), b.by - H * 0.36, 0], end],
          [r, r * 0.98, r * 0.9, r * 0.8, r * 0.65], paint, { sub: 4, seg: 12, root: H * 0.1 });
        if (lion) m.ell(end, [r * 1.9, r * 1.05, r * 1.15], s.dark, { ...o, pivot, rot: [0, 0, 0.35] });

      },
    };
  },
  bear: s => {
    const L = s.len, H = s.h, leg = s.leg, by = leg + H * 0.5;
    return {
      H, leg, wide: 1.25, shoulder: 0.14, chest: 1.08, legR0: H * 0.21, legR1: H * 0.17, neckR: H * 0.3,
      head: [L * 0.52, by + H * 0.08], headR: [H * 0.32, H * 0.3, H * 0.31], snout: H * 0.26, muzzle: s.muzzle,
      ears: 'round', ear: H * 0.18, earColor: s.color,
      tail: (m, b) => m.ell([-L * 0.45, b.by + H * 0.15, 0], [H * 0.1, H * 0.1, H * 0.1], s.color, { part: P.TAIL, pivot: [-L * 0.42, b.by, 0], lo: true }),
    };
  },
  raccoon: s => {
    if (s.civet) return civet(s);
    if (s.opossum || s.coati) return longSnoutedMammal(s);
    return s.badger ? badgerBuild(s) : raccoonBuild(s);
  },
  otter: s => {
    const L = s.len, H = L * 0.24, leg = L * 0.105, by = leg + H * 0.5;
    return {
      H, leg, detail: true, fine: true, smoothLegs: true, legSeg: 12, wide: 1.12, legR0: H * 0.18, legR1: H * 0.12, neckR: H * 0.27, sag: 0.015,
      legMotion: 0.4, bobMotion: 0.018, rumpEnd: false, // (rumpEnd: an otter's long trunk runs on past its short hind legs into the thick tail, no buttock to draw in)
      foot: (m, foot, r, o) => riverMammalFoot(m, foot, r, o, shade(s.color, -0.18), true),
      head: [L * 0.48, by + H * 0.12], headR: [H * 0.34, H * 0.27, H * 0.31], snout: H * 0.18, muzzle: shade(s.belly, 0.1), nose: false,
      ears: 'none', eyeR: H * 0.036, eyeOut: 0.87,
      // Giant otters retain their individual creamy throat patch.
      face: (m, hp, hr, hd) => {
        riverMammalFace(m, s, hp, hr, H, hd);
        if (s.throat) m.ell([hp[0] + hr[0] * 0.1, hp[1] - hr[1] * 0.75, 0], [hr[0] * 0.75, hr[1] * 0.32, hr[2] * 0.8], s.throat, hd);
      },
      tail: (m, b) => {
        const base = [-L * 0.4, b.by - H * 0.06, 0];
        rumpTail(m, [base, [-L * 0.57, b.by - H * 0.12, 0], [-L * 0.77, b.by - H * 0.24, 0], [-L * 0.97, b.by - H * 0.23, 0]], [[H * 0.22, H * 0.28], [H * 0.13, H * 0.2], [H * 0.07, H * 0.12], [H * 0.018, H * 0.025]], s.color, { sub: 8, seg: 14, capRings: 6, capLen: 1.9 });
      },
    };
  },
  // Pine marten (Sussex): a slim, long-backed mustelid about the size of a cat, on longer legs than an
  // otter's, rich chestnut brown with darker legs, a creamy-yellow bib from the chin down the throat to
  // between the forelegs, a short pointed face, rounded pale-edged ears standing up off the head, and a
  // long bushy tail carried low behind it (fitted to Wikimedia photos: docs/ideas/2026-12-07-cud-and-squirrels/s7.md).
  marten: s => {
    // (photos: the back rises in a low arch over the loins, the legs are about as long as the body is
    // deep, the head is small and wedge-shaped with big upright round ears, the tail full and drooping)
    const L = s.len, H = L * 0.3, leg = L * 0.2, by = leg + H * 0.5, bib = col(s.bib).clone(), out = col('#000000').clone(), tailC = col('#000000').clone();
    // the bib: soft-edged, under the chest and throat only (the belly behind it stays brown)
    const bibAt = (u, p) => smooth(L * 0.16, L * 0.34, p.x) * smooth(-0.1, -0.45, u.y);
    const fur = base => (u, p) => out.copy(base(u)).multiplyScalar(0.95 + hash3(Math.round(p.x / H * 20), Math.round(p.y / H * 18), Math.round(p.z / H * 18)) * 0.1).lerp(bib, bibAt(u, p) * 0.92);
    return {
      H, leg, detail: true, fine: true, smoothLegs: true, legSeg: 12, wide: 0.9, legR0: H * 0.14, legR1: H * 0.07, legColor: s.dark,
      // (the neck leaves the top of the chest and narrows evenly into the head, the chest pulled back under it: no bulge at the throat)
      front: 0.38, neckPath: [[L * 0.24, by - H * 0.02, 0], [L * 0.37, by + H * 0.18, 0], [L * 0.47, by + H * 0.37, 0]], neckRadii: [[H * 0.4, H * 0.32], [H * 0.32, H * 0.27], [H * 0.25, H * 0.22]], neckSub: 6, neckSeg: 14,
      hip: 0.06, shoulder: 0.0, haunch: 0.92, chest: 0.86, rumpW: 0.92, tuck: 0.3, sag: 0, arch: 0.08, paws: true, paw: 1.25, thighBack: H * 0.12, thighTaper: 0.7, thighZ: 0.8, thighUp: 0.08, // (the hind thigh tapers up into a rounded rump, no shelf)
      legMotion: 0.45, bobMotion: 0.03,
      coat: fur,
      head: [L * 0.53, by + H * 0.45], headR: [H * 0.3, H * 0.25, H * 0.25], snout: H * 0.24, noseSize: 0.8,
      muzzleTaper: 0.85, muzzleBlend: 0.75, bridge: 0.95, muzzleDepth: 0.46, muzzleWidth: 0.5, // (a short, pointed face: the muzzle runs on from the head to the nose, no bulb)
      // the throat and chin pale like the bib, the rest of the head the coat's brown
      headPaint: u => out.copy(col(s.color)).lerp(bib, smooth(-0.25, -0.6, u.y) * 0.9),
      ears: 'round', ear: H * 0.24, earWidth: 1.45, earUp: 0.78, earSide: 0.6, earFwd: -0.25, earColor: s.color, earInner: shade(s.color, 0.05), earRim: '#efdcb4', earCup: 0.35, earTurn: 0.15,
      eyeR: H * 0.045, eyeOut: 0.8, eyeFwd: 0.52,
      tail: (m, b) => {
        // (the body running on: rooted well inside the rump as wide as the rump's end, then bushy past
        // the middle, a little darker than the body, carried low and drooping)
        const base = [-L * 0.3, b.by - H * 0.04, 0];
        rumpTail(m, [base, [-L * 0.47, b.by - H * 0.03, 0], [-L * 0.6, b.by - H * 0.12, 0], [-L * 0.74, b.by - H * 0.3, 0], [-L * 0.87, b.by - H * 0.5, 0], [-L * 0.96, b.by - H * 0.6, 0]],
          [[H * 0.26, H * 0.24], [H * 0.21, H * 0.19], [H * 0.22, H * 0.21], [H * 0.29, H * 0.28], [H * 0.27, H * 0.26], [H * 0.21, H * 0.21]], // (ending in a long rounded cap, below: no nub)
          (u, p) => tailC.copy(col(s.color)).lerp(col(shade(s.color, -0.12)), smooth(-L * 0.45, -L * 0.65, p.x)), // (the coat's colour at the root, so no seam, darkening along it)
          { sub: 8, seg: 14 });
      },
    };
  },
  beaver: s => {
    const L = s.len, H = L * 0.46, leg = L * 0.12, by = leg + H * 0.5;
    return {
      tuck: 0.08, // (a heavy body: little waist)
      H, leg, wide: 1.15, hip: 0.08, haunch: 1.1, legR0: H * 0.16, legR1: H * 0.12, legColor: shade(s.color, -0.35), neckR: H * 0.34,
      head: [L * 0.43, by + H * 0.05], headR: [H * 0.34, H * 0.32, H * 0.33], snout: H * 0.2, muzzle: shade(s.belly, 0.1),
      ears: 'round', ear: H * 0.1,
      tail: (m, b) => {
        const base = [-L * 0.4, b.by - H * 0.15, 0];
        // the furred root of the tail, running down from the rump to the paddle (without it the
        // paddle floated free below and behind the body)
        tube(m, [base, [-L * 0.46, b.by - H * 0.42, 0], [-L * 0.5, H * 0.28, 0]], [H * 0.17, H * 0.13, H * 0.09], shade(s.color, -0.15), { part: P.TAIL, pivot: base, seg: 8, sub: 2, capRings: 2 });
        m.ell([-L * 0.62, H * 0.2, 0], [L * 0.22, H * 0.07, H * 0.3], u => tmp.copy(col('#2e2a26')).lerp(col('#48403a'), hash3(Math.round(u.x * 5), 0, Math.round(u.z * 4))), { part: P.TAIL, pivot: base, rot: [0, 0, 0.12] });
      },
    };
  },
  rodent: s => {
    const L = s.len, H = L * 0.52, leg = L * 0.12, by = leg + H * 0.5;
    return {
      H, leg, wide: 1.05, legR0: H * 0.12, legR1: H * 0.08, legColor: shade(s.color, 0.1),
      head: [L * 0.4, by + H * 0.08], headR: [H * 0.42, H * 0.38, H * 0.38], snout: H * 0.24,
      ears: 'round', ear: H * 0.18, earColor: shade(s.color, 0.12),
      tail: (m, b) => { const base = [-L * 0.36, b.by - H * 0.1, 0]; m.limb(base, [-L * 0.75, H * 0.12, 0], H * 0.06, H * 0.03, shade(s.color, 0.1), { part: P.TAIL, pivot: base }); },
    };
  },
  rabbit: s => {
    const L = s.len, H = L * 0.5, leg = L * 0.16, by = leg + H * 0.5;
    return {
      H, leg, hip: 0.14, haunch: 1.15, legR0: H * 0.14, legR1: H * 0.09,
      head: [L * 0.4, by + H * 0.55], headR: [H * 0.36, H * 0.32, H * 0.3], snout: H * 0.18, neckR: H * 0.28,
      ears: 'point', ear: H * 0.95, earOut: 0.18, earBack: 0.45, earW: 0.2, earColor: shade(s.color, 0.05),
      tail: (m, b) => m.ell([-L * 0.44, b.by + H * 0.15, 0], [H * 0.2, H * 0.2, H * 0.2], '#f2eee6', { part: P.TAIL, pivot: [-L * 0.4, b.by, 0], lo: true }),
    };
  },
  squirrel: s => {
    const L = s.len, H = L * 0.42, leg = L * 0.2, by = leg + H * 0.5;
    return {
      H, leg, hip: 0.1, legR0: H * 0.14, legR1: H * 0.09, neckR: H * 0.3,
      head: [L * 0.44, by + H * 0.45], headR: [H * 0.4, H * 0.36, H * 0.36], snout: H * 0.2,
      ears: 'point', ear: H * 0.32, earOut: 0.1, earW: 0.4,
      tail: (m, b) => {
        const base = [-L * 0.36, b.by, 0], o = { part: P.TAIL, pivot: base }, c = grad(s.color, s.belly, 0.2, 0.6);
        m.ell([-L * 0.52, b.by + H * 0.3, 0], [H * 0.4, H * 0.55, H * 0.35], c, { ...o, rot: [0, 0, -0.6] });
        m.ell([-L * 0.58, b.by + H * 1.0, 0], [H * 0.42, H * 0.5, H * 0.36], c, { ...o, rot: [0, 0, 0.3] });
        m.ell([-L * 0.42, b.by + H * 1.45, 0], [H * 0.35, H * 0.3, H * 0.3], c, o);
      },
    };
  },
  // Collared peccary: a bristly wedge with a pig's disc snout and a pale collar over the shoulders.
  peccary: s => {
    const L = s.len, H = s.h, leg = s.leg, by = leg + H * 0.5;
    if (s.beard) return beardedPig(s, L, H, leg, by);
    return {
      tuck: 0.12, // (a heavy body: little waist)
      H, leg, hip: -0.02, shoulder: 0.12, chest: 1.08, haunch: 0.92,
      // (longBody: a Tamworth's long, narrow, deep-sided body with a level back from shoulder to rump;
      // the peccary's wedge read as a short egg with its rump rounded high, Cole 2026-12-05)
      ...(s.longBody ? { hip: 0.05, shoulder: 0.04, chest: 1.0, haunch: 1.0, flatBack: 0.55, sag: 0, wide: 0.86, keel: 0.18,
        // (the neck leaves the top of the shoulders and slopes down into the head, so the back runs on into the face with no step)
        neckPath: [[L * 0.2, by + H * 0.06, 0], [L * 0.36, by + H * 0.02, 0], [L * 0.46, by - H * 0.06, 0]], neckRadii: [[H * 0.4, H * 0.3], [H * 0.36, H * 0.28], [H * 0.24, H * 0.2]], neckSub: 4, neckSeg: 12 } : {}),
      legR0: H * 0.14, legR1: H * 0.07, legColor: shade(s.color, -0.3), hoof: '#1a1614', neckR: H * 0.36,
      coat: base => u => {
        const cx = u.x - 0.46 - u.y * 0.12; // a thin band slanting back from the throat over the shoulders
        if (s.collar && Math.abs(cx) < 0.045 && u.y > -0.55) return col(s.collar);
        const c = base(u), k = s.bristle ?? 0.3; return tmp.copy(c).multiplyScalar(1 - k / 2 + hash3(Math.round(u.x * 24), Math.round(u.y * 10), Math.round(u.z * 10)) * k); // (bristle: how patchy the coat, a peccary's; a smooth-coated pig's light, or the bands read as lumps on the back)
      },
      // (snout: a longer snout, a Tamworth's; longEars: big upright ears)
      head: [L * 0.5, by - H * 0.02], headR: [H * 0.34, H * 0.26, H * 0.23], snout: H * (s.snout ?? 0.26), nose: false,
      // the snout runs straight from the forehead to a flat disc as wide as its end (a button
      // stuck on the closed tip of an oval muzzle read as "weird", weald-fixes s5); the disc is
      // painted on the snout's own end, the nostrils two small dark ovals sunk into it
      disc: [0.4, 0.5],
      muzzle: (() => {
        const sides = col(shade(s.color, -0.1)), disc = col(s.snout ? '#c8968a' : '#4a3a36'), end = L * 0.5 + H * 0.34 * 0.78 + H * (s.snout ?? 0.26) * 1.3;
        return (u, p) => tmp.copy(sides).lerp(disc, smooth(end - H * 0.03, end - H * 0.005, p.x));
      })(),
      face: (m, hp, hr, hd, sn) => {
        const end = sn[0] + H * (s.snout ?? 0.26) * 1.3, dh = hr[1] * 0.4, dw = hr[2] * 0.5;
        for (const side of [1, -1]) m.ell([end - H * 0.004, sn[1] - dh * 0.05, side * dw * 0.4], [H * 0.008, dh * 0.3, dw * 0.17], '#2a1a18', { ...hd, lo: true });
      },
      ears: 'point', ear: H * (s.longEars ? 0.3 : 0.22), earOut: s.longEars ? 0.2 : 0.35, earW: s.longEars ? 0.5 : 0.45, earBack: s.longEars ? -0.12 : 0.25, // (a Tamworth's big ears prick up and forward)
      // (bristleCrest: a collared peccary's mane of long dark bristles from the nape down the spine, longest over
      // the shoulders, that it raises when alarmed; the shared crest(), as the boar's and warthog's)
      ...(s.bristleCrest ? { extra: (m, b) => crest(m, [m.bodyGeo], L * 0.36, -L * 0.3, m.close ? 16 : 6, t => H * s.bristleCrest * (1 - 0.6 * t), H * 0.03, shade(s.color, -0.35), { lean: 1.6 }) } : {}),
      // (curlTail: a pig's thin tail, hanging from high on the rump and curling round at the end, a Tamworth's)
      ...(s.curlTail ? { tail: (m, b) => rumpTail(m, [[-L * 0.42, b.by + H * 0.22, 0], [-L * 0.5, b.by + H * 0.18, 0], [-L * 0.535, b.by + H * 0.06, 0], [-L * 0.55, b.by - H * 0.1, 0], [-L * 0.54, b.by - H * 0.22, 0], [-L * 0.515, b.by - H * 0.24, 0], [-L * 0.505, b.by - H * 0.15, 0], [-L * 0.52, b.by - H * 0.08, 0]],
        [H * 0.06, H * 0.035, H * 0.03, H * 0.027, H * 0.024, H * 0.021, H * 0.018, H * 0.01], shade(s.color, -0.05), { sub: m.close ? 3 : 1, seg: m.close ? 6 : 4, capRings: 1, fillet: [1.6, 2.4, 0.35] }) } : {}), // (the usual model's tail lighter: a far pig costs about what it did)
    };
  },
  // Agouti: a big-eyed rodent up on thin legs, rump high and rounded, no visible tail.
  agouti: s => {
    if (s.mousedeer) return mouseDeer(s);
    const L = s.len, H = L * 0.4, leg = L * 0.28, by = leg + H * 0.5;
    return {
      H, leg, wide: 0.85, hip: 0.24, haunch: 1.2, chest: 0.8, legR0: H * 0.13, legR1: H * 0.05, legColor: shade(s.color, -0.3), hoof: '#2a1f18', neckR: H * 0.28,
      coat: base => u => (u.x < -0.3 && u.y > -0.2 ? col(shade(s.color, 0.12)) : base(u)), // golden rump
      head: [L * 0.46, by + H * 0.3], headR: [H * 0.4, H * 0.33, H * 0.3], snout: H * 0.3,
      ears: 'round', ear: H * 0.2, earColor: shade(s.color, -0.25),
    };
  },
  // Giant anteater: a long tube of a face, a huge flag of a tail, and the black-and-white shoulder sash.
  anteater: s => {
    const L = s.len, H = L * 0.4, leg = L * 0.2, by = leg + H * 0.5;
    const white = col('#e8e0cc'), black = col(s.stripe);
    return {
      H, leg, hip: 0.02, shoulder: 0.1, chest: 1.05, legR0: H * 0.19, legR1: H * 0.11, legColor: s.belly, frontLeg: '#ddd4c0', neckR: H * 0.36,
      coat: base => u => {
        const d = u.x - 0.34 + u.y * 0.32; // diagonal from the chest up and back over the shoulder
        if (u.y > -0.7 && Math.abs(d) < 0.08) return black;
        if (u.y > -0.7 && Math.abs(d) < 0.14) return white;
        return base(u);
      },
      head: [L * 0.5, by - H * 0.02], headR: [H * 0.32, H * 0.22, H * 0.2], snout: H * 0.12, nose: false,
      face: (m, hp, hr, hd) => {
        const tip = [hp[0] + H * 1.0, hp[1] - H * 0.36, 0];
        m.limb([hp[0] + hr[0] * 0.3, hp[1] - hr[1] * 0.05, 0], tip, hr[1] * 0.85, hr[1] * 0.2, shade(s.color, -0.05), hd);
        m.ell(tip, [hr[1] * 0.22, hr[1] * 0.2, hr[1] * 0.2], '#1a1410', { ...hd, lo: true });
      },
      ears: 'round', ear: H * 0.1,
      // The tail is a flag as long as the body, carried low and straight back: a thin core along its
      // top edge with long coarse hair hanging below, so it is deep from the side but thin from above.
      tail: (m, b) => {
        const base = [-L * 0.44, b.by + H * 0.08, 0], o = { part: P.TAIL, pivot: base };
        const fur = u => tmp.copy(col(s.color)).lerp(col(shade(s.color, -0.4)), smooth(0.3, -0.9, u.y));
        // [x, top edge (the core), depth of hair below it, half thickness]
        const st = [[-0.44, 0.08, 0.36, 0.16], [-0.6, 0.02, 0.62, 0.1], [-0.8, -0.06, 0.72, 0.075], [-1.0, -0.14, 0.7, 0.06], [-1.17, -0.22, 0.56, 0.045], [-1.26, -0.27, 0.28, 0.03]];
        const edge = st.map(([x, y, d]) => [L * x, b.by + H * (y - d), 0]);
        tube(m, st.map(([x, y, d]) => [L * x, b.by + H * (y - d / 2), 0]), st.map(([, , d, w]) => [H * d / 2, H * w]), fur, { ...o, sub: 5, seg: 12, capRings: 2 });
        // a ragged fringe of coarse hair along the lower edge, sweeping back
        for (let i = 1; i < edge.length - 1; i++) {
          const a = [edge[i][0], edge[i][1] + H * 0.12, 0], z = [edge[i + 1][0], edge[i + 1][1] + H * 0.12, 0];
          locks(m, a, z, 7, H * 0.2, H * 0.05, shade(s.color, -0.38), o, 21 + i, [-0.8, -1, 0]);
        }
      },
    };
  },
  // ---------------------------------------------------------------- Serengeti hoofed animals
  // Plains zebra: a horse with bold black stripes (chevrons over the rump), striped legs and an
  // upright mane.
  zebra: s => {
    // (an Exmoor's drawn trunk a little longer than its sprite len, which the simulation reads: Cole, 2026-12-06, "slightly stubby";
    // a zebra's too: Cole, 2026-12-09, "too short and compact head to tail")
    const L = s.len * (s.plain ? 1.1 : 1.12), H = s.h, leg = s.leg, by = leg + H * 0.5;
    // (an Exmoor's drawn trunk shallower than its sprite h (Cole, 2026-12-06: "too chunky", "too tall
    // ... eats up too much of the neck"): the body Hb deep about its own middle byb, on the same legs,
    // while the head keeps its height, so the neck rises further from a lower withers)
    const Hb = H * (s.plain ? 0.84 : 1), byb = leg + Hb * 0.5;
    const dark = col(s.dark), light = col(s.color), belly = col(s.belly);
    // (bands round the body, bending into chevrons over the rump; pale belly below: coatZebra)
    // (plain: a horse with no stripes, an Exmoor pony: bay above, paler below, dark legs, mane and
    // tail, and a pale "mealy" muzzle and eye ring)
    const plain = !!s.plain, mealy = col(s.mealy || s.belly);
    const stripes = plain ? () => (u, p) => tmp.copy(light).lerp(belly, smooth(-0.35, -0.8, u.y)).multiplyScalar(0.95 + hash3(Math.round(p.x * 2), Math.round(p.y * 2), Math.round(p.z * 2)) * 0.1).lerp(dark, underMane(p))
      : () => pixelCoat('zebra', () => light, [-0.7], dark, belly);
    // (an Exmoor's legs: the coat's bay down to the knee, dark brown below it, no white)
    const legDark = col('#3a281b').clone(), legC = plain ? u => tmp.copy(light).lerp(legDark, smooth(0.55, 0.05, u.y)) : light; // (the body's stripes carry on down the legs, round each one)
    // (a horse's long head along its face line, horseHead in model-core, fitted to Commons photos of
    // Exmoors: poll, face carried about 50 degrees down, the eye a third of the way down; a plains
    // zebra's a little longer)
    const F = horseFrame({ P: [L * (plain ? 0.62 : 0.54), by + H * (plain ? 0.9 : 0.87)], /* (an Exmoor's head carried forward and a little higher on a longer neck, as a horse's is: further back, the neck stood upright and stretched 40% to graze, Cole 2026-12-06 "unnatural and blobby") */ ang: -0.9, Lh: H * (plain ? 0.78 : 0.82), muzzle: plain ? 0.84 : 1 }) /* (an Exmoor's muzzle short: Cole, 2026-12-05, "a little stubbier") */, eyeR = H * 0.045;
    const eyeAt = F.at(0.36, 0.14, 0.172 - eyeR * 0.5 / F.Lh);
    const hR = [H * 0.24, H * 0.2, H * 0.17], hP = [eyeAt[0] - hR[0] * 0.42, eyeAt[1] - hR[1] * 0.28];
    // (an Exmoor's head: bay, with a pale mealy ring round each eye and a mealy muzzle, the bridge of
    // the nose bay nearly to the nostrils, the mealy reaching back under the chin, soft-edged, from photos)
    const ring = (u, p) => {
      tmp.copy(light).lerp(mealy, smooth(H * 0.09, H * 0.05, Math.hypot(p.x - eyeAt[0], p.y - eyeAt[1], Math.abs(p.z) - eyeAt[2])) * 0.7);
      const [t, back] = F.local(p), edge = 0.8 + 0.07 * smooth(0.1, 0.0, back) - 0.07 * smooth(0.14, 0.24, back);
      return tmp.lerp(mealy, smooth(edge - 0.05, edge + 0.04, t) * 0.92);
    };
    const bands = plain ? () => solid(s.dark) : (n, w, end = 2, base = () => light) => pixelCoat('rings', base, [n, w, 0, 0, end, 2, -2, 0], dark); // (coatRings)
    // (a zebra's face: thin stripes across it from the poll down the bridge, fading into a soft dark muzzle)
    // (the neck from the top of the chest, rising steeply to the back of the head; its crest from the withers)
    const nb = [L * 0.28, byb + Hb * 0.15, 0], nh = F.at(0.12, 0.2), nm = [L * 0.34, plain ? nb[1] + (nh[1] - nb[1]) * 0.42 : by + H * 0.44, 0], neck = [nb, plain ? [nm[0], nm[1] - H * 0.02, 0] : nm, nh]; // (an Exmoor's thicker mid-neck set a little low, so it fills out the throat more than the crest) // (a zebra's as before)
    const crestAt = plain ? [[L * 0.2, byb + Hb * 0.42, 0], [L * 0.33, nm[1] + H * 0.21, 0]] // (an Exmoor's crest lying on the neck: higher, it stood as a hump over the withers, Cole 2026-12-06)
      : [[L * 0.2, byb + Hb * 0.5, 0], [L * 0.33, nm[1] + H * 0.27, 0]];
    // (an Exmoor's coat darkens to the mane's brown under it, along the top of the neck and over the
    // withers: hair at the roots, so wherever the locks part, in any pose, dark hair shows, not bay.
    // Cole, 2026-12-12: "bald spots on the ponies mane". Painted on the coat, so it costs nothing and
    // bends with the neck; its lower edge soft and uneven, inside the locks' reach)
    const poll = F.at(0.02, 0.1), crestX = [crestAt[0][0], crestAt[1][0], poll[0] - H * 0.06, poll[0]], crestY = [crestAt[0][1], crestAt[1][1], poll[1] + H * 0.02, poll[1]];
    const underMane = p => {
      if (!plain || p.x < crestX[0] - H * 0.12 || p.x > crestX[3] + H * 0.02) return 0;
      let k = 0; while (k < 2 && p.x > crestX[k + 1]) k++;
      const t = Math.max(0, Math.min(1, (p.x - crestX[k]) / (crestX[k + 1] - crestX[k]))), f = (p.x - crestX[0]) / (crestX[3] - crestX[0]);
      const depth = crestY[k] + (crestY[k + 1] - crestY[k]) * t - p.y, reach = H * (0.1 + 0.07 * Math.sin(Math.PI * Math.max(0, Math.min(1, f * 1.15)))) * (1 + 0.25 * Math.sin(p.x * 1.7));
      return 0.9 * smooth(reach, reach * 0.55, depth) * smooth(crestX[0] - H * 0.12, crestX[0] + H * 0.05, p.x);
    };
    const noseDark = col('#3a2e2a').clone(), zebraFace = () => bands(14, 0.17, 0.8, (u, p) => tmp.copy(light).lerp(noseDark, smooth(0.76, 0.9, F.local(p)[0])));
    return {
      H: Hb, leg, bodyLen: L, wide: plain ? 0.92 : 1, front: plain ? 0.41 : 0.45, /* (Cole: the chest "a little bulbous under its neck") */ detail: true, fine: 2, smoothLegs: true, legSeg: 14, legR0: H * (plain ? 0.155 : 0.14), legR1: H * (plain ? 0.074 : 0.065), shoulder: 0.08, chest: plain ? 0.93 : 0.97, // (plain: an Exmoor, deep-chested on short, stout legs)
      legMotion: 0.36, bobMotion: 0.022, rumpDrop: 0.3, rumpTop: 1, // (rumpDrop: a horse's croup runs on nearly level to the tail; the shared drop slanted it: Cole, 2026-12-09, "the pony's rump is slanted"; rumpTop: the whole rump drawn in, as model-pass-3 s1 left it: bodyLen already gives the length, and the long croup stood out behind the thighs)
      // (the neck rises steeply to the back of the head, between the poll and the throat latch, so the jowl stands out in front of it)
      neckPath: neck, neckRadii: plain ? [[H * 0.28, H * 0.21], [H * 0.215, H * 0.175], [H * 0.165, H * 0.135]] /* (an Exmoor's neck thick and crested, deepest mid-neck: Cole, 2026-12-08, "slightly thicker") */ : [[H * 0.28, H * 0.21], [H * 0.19, H * 0.16], [H * 0.15, H * 0.125]], neckSub: 8,
      foot: (m, foot, r, o) => m.ell([foot[0] + r * 0.25, r * 0.68, foot[2]], [r * 1.15, r * 0.68, r * 1.0], '#141414', o),
      coat: stripes, legColor: legC, headColor: null,
      head: hP, headR: hR, snout: H * 0.04, muzzle: light, nose: false,
      ears: 'none', eyeR, horse: F, headPaint: plain ? ring : zebraFace(), neckColor: plain ? (u, p) => ring(u, p).lerp(dark, underMane(p)) : undefined, eyeOut: eyeAt[2] / hR[2],
      eyeColor: deerEye(), eyeFar: plain ? '#1c130d' : '#15110e', // (a horse's dark eye with a wide, flat pupil, as a deer's)
      face: (m, hp, hr, hd) => horseFace(m, F, s, hd, eyeR, plain ? null : bands(7, 0.25), crestAt),
      tail: plain ? (m, b) => {
        // an Exmoor's full dark tail, hanging to the hocks, with a fan of short thick hair at its root
        // (the "ice tail", shedding snow and rain), growing out of the rump below the topline
        const base = [-L * 0.45, b.by + Hb * 0.24, 0], o = { part: P.TAIL, pivot: base };
        const hair = u => tmp.copy(dark).multiplyScalar(0.85 + 0.3 * Math.abs(Math.sin(u.y * 7 + u.x * 3)));
        // (the fan is the tail's own top, broad side to side and bay fading into the dark hair: a ball there read as stuck on)
        const fan = u => u.x < -0.5 ? tmp.copy(light).lerp(dark, smooth(-0.85, -0.55, u.x)) : hair(u);
        rumpTail(m, [[base[0] + H * 0.06, base[1] + H * 0.02, 0], [-L * 0.5, b.by + H * 0.05, 0], [-L * 0.53, b.by - H * 0.45, 0], [-L * 0.53, b.by - H * 0.95, 0]], [[H * 0.07, H * 0.12], [H * 0.1, H * 0.12], [H * 0.12, H * 0.085], [H * 0.05, H * 0.035]], fan, { up: [1, 0, 0], sub: 5, seg: 10 });
      } : (m, b) => { const pivot = rumpTail(m, [[-L * 0.46, b.by + H * 0.25, 0], [-L * 0.52, b.by - H * 0.05, 0], [-L * 0.55, b.by - H * 0.35, 0]], [H * 0.045, H * 0.035, H * 0.03], s.color, { sub: 2, seg: 7, capRings: 2, root: H * 0.08 }); m.ell([-L * 0.56, b.by - H * 0.45, 0], [H * 0.06, H * 0.13, H * 0.06], s.dark, { part: P.TAIL, pivot, lo: true }); },
    };
  },
  // Wildebeest: a front-heavy antelope with high shoulders and a sloping back, a long, broad,
  // blunt face carried low, cow-like horns that sweep out and hook up, a black mane and beard, and
  // silvery grey coat with dark bands over the shoulders.
  wildebeest: s => {
    const L = s.len, H = s.h, leg = s.leg, by = leg + H * 0.5;
    const dark = col(s.dark), grey = col(s.color);
    // (the head: the horse's one-piece loft along the face line (horseHead in model-core) with a
    // wildebeest's profile, WILDEBEEST_HEAD, from Commons photos: a long, heavy, boxy face carried
    // low and steep, broad across the horn boss, the eyes high and to the side, a very broad, square,
    // flat-ended muzzle (horseTip, horseChin); no deep round jowl, a straight jaw line)
    const F = horseFrame({ P: [L * 0.55, by + H * 0.46], ang: -1.12, Lh: H * 1.0, muzzle: 0.88, profile: WILDEBEEST_HEAD }) /* (the face from the middle on a little shorter: Cole, 2026-12-06, "stubbier slightly") */, eyeR = H * 0.036;
    const eyeAt = F.at(0.25, 0.11, 0.168 - eyeR * 0.5 / F.Lh);
    const hR = [H * 0.24, H * 0.2, H * 0.17], hP = [eyeAt[0] - hR[0] * 0.42, eyeAt[1] - hR[1] * 0.28];
    // (the face black down its front from the boss to the nose and over the whole muzzle, the cheeks
    // the coat's grey, a little browner under the eyes; soft-edged)
    const faceDark = grey.clone().lerp(dark, 0.85), cheek = col(shade(s.color, -0.06)).clone();
    const headPaint = (u, p) => {
      const t = F.local(p)[0], front = smooth(0.3, 0.75, u.y / (Math.hypot(u.y, u.z) || 1)) * smooth(0.0, 0.12, t); // (by the surface's facing: the front of the face)
      return tmp.copy(cheek).lerp(faceDark, Math.max(front, smooth(0.7, 0.86, t)));
    };
    // (the neck from the top of the high shoulders, thick and deep, to the back of the head; its
    // underside a clean line to the throat, no hanging skin: the beard below is hair)
    const nb = [L * 0.3, by + H * 0.26, 0], nh = F.at(0.18, 0.25), nm = [(nb[0] + nh[0]) / 2 + H * 0.02, (nb[1] + nh[1]) / 2 + H * 0.06, 0];
    return {
      H, leg, detail: true, fine: true, smoothLegs: true, legSeg: 14, splitHoof: true, hip: -0.16, shoulder: 0.24, chest: 1.14, haunch: 0.8, legR0: H * 0.145, legR1: H * 0.055, hoof: '#141414',
      neckPath: [nb, nm, nh], neckRadii: [[H * 0.3, H * 0.22], [H * 0.22, H * 0.165], [H * 0.15, H * 0.12]], neckSub: 8,
      legMotion: 0.36, bobMotion: 0.022,
      legColor: u => tmp.copy(col(s.color)).lerp(dark, smooth(0.6, 0.1, u.y) * 0.6),
      coat: base => u => (u.x > -0.05 && u.y > -0.55 && Math.sin(u.x * 26 + u.y * 2) > 0.45 ? col(shade(s.color, -0.28)) : base(u)), // the brindled bands
      head: hP, headR: hR, snout: H * 0.04, nose: false, horse: F, horseTip: 0.06, horseChin: 0.12, headPaint,
      ears: 'none', eyeR, eyeOut: eyeAt[2] / hR[2], eyeColor: deerEye(), eyeFar: '#141110',
      antlers: (m, hp, hr, hd) => {
        // cow-like horns from a broad boss on top of the head: out to the side and a little down, then
        // up, the tips hooking in and back (from head-on photos)
        for (const side of [1, -1]) {
          const b0 = F.at(0.06, 0.03, side * 0.1), b1 = [b0[0] - H * 0.02, b0[1] - H * 0.02, side * H * 0.4];
          const b2 = [b1[0] + H * 0.02, b1[1] + H * 0.19, side * H * 0.44], b3 = [b2[0] - H * 0.04, b2[1] + H * 0.1, side * H * 0.33];
          tube(m, [b0, b1, b2, b3], [H * 0.07, H * 0.046, H * 0.028, H * 0.002], u => tmp.copy(col('#4a4640')).lerp(col('#2a2826'), (u.x + 1) * 0.5), { ...hd, sub: 8, seg: 12 });
        }
      },
      face: (m, hp, hr, hd) => {
        const at = F.at;
        // ears: leaf-shaped, set below the horns and sticking out to the side, a little down
        for (const side of [-1, 1]) {
          const r = [H * 0.05, H * 0.14, H * 0.065], root = at(0.17, 0.2, side * 0.15), rot = [side * 1.75, 0, -0.25];
          const [cx, sx, cz, sz] = [Math.cos(rot[0]), Math.sin(rot[0]), Math.cos(rot[2]), Math.sin(rot[2])];
          const Y = { x: -sz, y: cz * cx, z: cz * sx }, mid = [root[0] + Y.x * r[1] * 0.85, root[1] + Y.y * r[1] * 0.85, root[2] + Y.z * r[1] * 0.85]; // (pinnaAt's up, turned by rot)
          if (side > 0) m.earMarks = { base: [root[0] + r[0] * 0.9, root[1]], tip: [mid[0] + Y.x * r[1], mid[1] + Y.y * r[1]] }; // (review tools)
          pinnaAt(m, mid, r, rot, s.color, { ...hd, shape: 'leaf', inner: s.dark });
        }
        const mid = at(0.9, 0.14);
        for (const side of [1, -1]) {
          // wide nostrils at the front corners of the broad muzzle, sunk so only their face shows,
          // each under a soft fold of its wing
          const nz = side * 0.11, c = at(0.975, 0.07, nz);
          m.ell(c, [F.Lh * 0.03, F.Lh * 0.05, F.Lh * 0.032], '#050505', { ...hd, lo: true, rot: [0, side * 0.6, F.ang + 0.3] });
          surfaceStrip(m, [m.headGeo], mid, [at(0.93, 0.03, nz * 0.85), at(0.96, 0.03, nz * 1.05), at(0.99, 0.06, nz * 1.15), at(1.0, 0.11, nz * 1.05)],
            { ...hd, width: [eyeR * 0.5, eyeR * 0.7, eyeR * 0.7, eyeR * 0.5], lift: [eyeR * 0.08, eyeR * 0.18, eyeR * 0.16, eyeR * 0.06], strength: 0 });
          // the lip line, from under the nose back to the corner of the mouth
          surfaceStrip(m, [m.headGeo], mid, [at(1.0, 0.2, side * 0.03), at(0.98, 0.21, side * 0.1), at(0.93, 0.22, side * 0.14), at(0.86, 0.21, side * 0.14)],
            { ...hd, width: eyeR * 0.25, strength: [0.25, 0.4, 0.4, 0.15], color: '#050505' });
        }
        // the beard: long dark hair hanging from under the jaw and throat, thin flat locks side by side
        // with ragged ends (a real wildebeest has no fleshy dewlap: the old one thick tube read as skin)
        const hair = u => tmp.copy(dark).multiplyScalar(0.8 + 0.4 * Math.abs(Math.sin(u.z * 9 + u.x * 4)));
        const j0 = at(0.5, 0.36), j1 = nh, N = 6;
        for (let i = 0; i < N; i++) {
          const f = (i + 0.5) / N, jit = hash3(i, 7, 3.1), z = (i % 2 ? 1 : -1) * H * 0.02;
          const p0 = [j0[0] + (j1[0] - j0[0]) * f, j0[1] + (j1[1] - j0[1]) * f - H * (0.05 + 0.1 * Math.sin(Math.PI * f)), z];
          const len = H * (0.16 + 0.18 * Math.sin(Math.PI * Math.min(1, f * 1.2)) + 0.08 * jit), dx = -H * 0.04;
          const d = [j1[0] - j0[0], j1[1] - j0[1]], dl = Math.hypot(d[0], d[1]);
          tube(m, [p0, [p0[0] + dx * 0.4, p0[1] - len * 0.5, z * 1.2], [p0[0] + dx, p0[1] - len, z * 1.3]], [[H * 0.075, H * 0.022], [H * 0.06, H * 0.016], [H * 0.014, H * 0.006]], hair,
            { ...hd, neck: true, up: [d[0] / dl, d[1] / dl, 0], sub: 2, seg: 6, capRings: 1 }); // (neck: the throat bends with the neck, neck-dip.js)
        }
        // the upright black mane along the neck, from the withers to the poll
        tube(m, [[L * 0.2, by + H * 0.64, 0], [L * 0.37, by + H * 0.66, 0], at(0.02, 0.06)], [[H * 0.065, H * 0.026], [H * 0.075, H * 0.034], [H * 0.04, H * 0.022]], hair, { ...hd, neck: true, sub: 9, seg: 8 });
        m.noseAt = at(1.0, 0.12).slice(0, 2); m.browAt = at(0.2, -0.02).slice(0, 2); // (review tools)
      },
      tail: (m, b) => {
        const pivot = rumpTail(m, [[-L * 0.46, b.by + H * 0.08, 0], [-L * 0.5, b.by - H * 0.1, 0], [-L * 0.52, b.by - H * 0.3, 0]], [H * 0.045, H * 0.04, H * 0.035], s.color, { sub: 2, seg: 7, capRings: 2, root: H * 0.08 });
        m.limb([-L * 0.52, b.by - H * 0.3, 0], [-L * 0.53, b.by - H * 0.75, 0], H * 0.06, H * 0.03, s.dark, { part: P.TAIL, pivot }); // long black switch
      },
    };
  },
  // Alcelaphine antelopes (topi, Coke's hartebeest), from Commons photos: the horse's one-piece head
  // loft along the face line (horseHead in model-core), each with its own profile (ALCELAPHINE_HEAD,
  // picked by the sprite's `face`): a long face carried steeply down, the eyes set high near the horn
  // base, a slim muzzle. Sprite fields, not species names: `face` (the profile), `pedicel` (how tall
  // the bony base the horns rise from, shares of the head's length), `horns` ('bent': out, up, then
  // sharply back; 'lyre': ridged, up and back, the tips turning up), `blaze` (a dark face front),
  // `patches` (dark shoulder and thigh patches over tan stockings), `slope` (withers over rump).
  antelope: s => {
    const L = s.len, H = s.h, leg = s.leg, by = leg + H * 0.5, narrow = s.face === 'narrow';
    const prof = ALCELAPHINE_HEAD[s.face] || ALCELAPHINE_HEAD.long, ped = s.pedicel ?? 0.06, sl = s.slope ?? 0.14;
    const F = horseFrame({ P: [L * 0.68, by + H * (narrow ? 0.92 : 0.86)], ang: narrow ? -1.18 : -1.08, Lh: H * (narrow ? 1.04 : 0.88), muzzle: s.faceLen ?? 1, profile: prof }) /* (faceLen: the face from the middle on shorter; Cole, 2026-12-06, both "shorten the muzzle") */, eyeR = H * (narrow ? 0.037 : 0.034);
    const ew = narrow ? 0.155 : 0.17, eyeAt = F.at(narrow ? 0.2 : 0.23, 0.1, ew - eyeR * 0.45 / F.Lh);
    const hR = [H * 0.22, H * 0.18, H * 0.15], hP = [eyeAt[0] - hR[0] * 0.42, eyeAt[1] - hR[1] * 0.28];
    const dark = col(s.dark), body = col(s.color);
    // (the face: the coat's colour, its front a shade darker and redder; a topi's front a dark blaze
    // from the forehead down to the nose, the muzzle's top with it; by the surface's facing)
    const faceFront = s.blaze ? body.clone().lerp(dark, 0.92) : col(shade(s.color, -0.14)).clone(), cheek = col(shade(s.color, -0.04)).clone();
    const headPaint = (u, p) => {
      const t = F.local(p)[0], front = smooth(s.blaze ? 0.1 : 0.25, s.blaze ? 0.6 : 0.75, u.y / (Math.hypot(u.y, u.z) || 1)) * smooth(0.02, 0.14, t);
      return tmp.copy(cheek).lerp(faceFront, front * (s.blaze ? 1 : 0.7) * (1 - 0.35 * smooth(0.9, 1, t)));
    };
    // (a topi's purple-black patches, soft-edged, on the sides only: over the shoulder and down the
    // front of the forearm, and a big one over the thigh from below the rump to the hock)
    const blob = (p, x, y, rx, ry) => Math.exp(-(((p.x - x) / rx) ** 2 + ((p.y - y) / ry) ** 2) * 2.2);
    const coatOut = col('#000').clone();
    const coat = s.patches ? base => (u, p) => {
      const side = smooth(H * 0.12, H * 0.3, Math.abs(p.z));
      const k = Math.max(blob(p, L * 0.3, by - H * 0.2, L * 0.11, H * 0.5), blob(p, -L * 0.3, by - H * 0.15, L * 0.14, H * 0.55)) * side;
      return coatOut.copy(base(u, p)).lerp(dark, smooth(0.3, 0.65, k) * 0.88);
    } : undefined;
    const tan = col(s.legs || s.belly).clone();
    const legColor = s.patches ? (u, p) => tmp.copy(tan).lerp(dark, 0.88 * smooth(leg * 0.5, leg * 0.62, p.y)) : col(s.belly); // (tan stockings below the knees and hocks)
    // (the neck: slim and upright from the top of the high shoulders to the back of the head)
    const nb = [L * 0.27, by + H * 0.22, 0], nh = F.at(0.16, 0.24), nm = [(nb[0] + nh[0]) / 2 + H * 0.01, (nb[1] + nh[1]) / 2 + H * 0.05, 0];
    const top = ped ? F.at(-ped, 0.07) : F.at(0.07, 0.04); // (the top of the pedicel, where the horns leave it; with none, the horns root on the crown between the ears)
    return {
      H, leg, detail: true, fine: true, splitHoof: true, wide: 0.8, hip: -0.08 - sl * 0.3, shoulder: sl,
      chest: 1.05, legR0: H * 0.13, legR1: H * 0.05, smoothLegs: true, legSeg: 12,
      thighBack: H * 0.2, thighZ: 0.75, thighUp: 0.18, thighTaper: 0.75, stifle: 0.74, shoulderTaper: 1, // (legs growing out of the body, as the fitted deer's: no rim on the flank)
      legColor, hoof: '#211c18', coat,
      neckPath: [nb, nm, nh], neckRadii: [[H * 0.31, H * 0.21], [H * 0.18, H * 0.13], [H * 0.135, H * 0.1]], neckSub: 8, // (rooted deep in the shoulders, so no rim shows where it leaves them)
      head: hP, headR: hR, snout: H * 0.04, nose: false, horse: F, horseTip: 0.09, horseChin: 0.2, headPaint,
      ears: 'none', eyeR, eyeOut: eyeAt[2] / hR[2], eyeColor: deerEye(), eyeFar: '#141110',
      antlers: (m, hp, hr, hd) => {
        // the pedicel: the forehead itself running on up into a bony base, as wide as the forehead
        // where it leaves it and tapering evenly, so it reads as part of the skull, not a post on it
        // (Cole, 2026-12-06: "improve the bump"); a topi has none (pedicel 0), only a low crown
        if (ped) tube(m, [F.at(0.26, 0.17), F.at(0.12, 0.1), F.at(-ped * 0.45, 0.075), top],
          [[F.Lh * 0.13, F.Lh * 0.08], [F.Lh * 0.12, F.Lh * 0.13], [F.Lh * 0.09, F.Lh * 0.13], [F.Lh * 0.07, F.Lh * 0.115]], headPaint, { ...hd, up: [F.n[0], F.n[1], 0], sub: 5, seg: 14 });
        const ridged = (u, p) => tmp.copy(col('#3a3129')).lerp(col('#1f1a16'), 0.5 + 0.5 * u.x).multiplyScalar(u.x < 0.4 && Math.sin(u.x * 40) > 0.1 ? 0.7 : 1);
        for (const side of [1, -1]) {
          const k = s.hornLen ?? 1, at = (x, y, z) => [top[0] + H * x * k, top[1] + H * y * k, side * H * z * k];
          const pts = s.horns === 'bent'
            ? [at(0.01, -0.02, 0.03), at(0.04, 0.05, 0.15), at(0.06, 0.17, 0.2), at(0.0, 0.27, 0.18), at(-0.15, 0.3, 0.15)]
            : [at(0.01, -0.02, 0.04), at(-0.05, 0.15, 0.1), at(-0.15, 0.31, 0.15), at(-0.19, 0.45, 0.14), at(-0.15, 0.55, 0.1)];
          tube(m, pts, [H * 0.05, H * 0.046, H * 0.036, H * 0.022, H * 0.003], ridged, { ...hd, sub: 6, seg: 10 });
        }
      },
      face: (m, hp, hr, hd) => {
        const at = F.at;
        // ears: long and pointed, set below the horns, held out to the side
        for (const side of [-1, 1]) {
          const r = [H * 0.055, H * (narrow ? 0.15 : 0.13), H * 0.06], root = at(0.13, 0.2, side * 0.13), rot = [side * (narrow ? 1.35 : 1.1), 0, 0.55];
          const [cx, sx, cz, sz] = [Math.cos(rot[0]), Math.sin(rot[0]), Math.cos(rot[2]), Math.sin(rot[2])];
          const Y = { x: -sz, y: cz * cx, z: cz * sx }, mid = [root[0] + Y.x * r[1] * 0.85, root[1] + Y.y * r[1] * 0.85, root[2] + Y.z * r[1] * 0.85];
          if (side > 0) m.earMarks = { base: [root[0] + r[0] * 0.9, root[1]], tip: [mid[0] + Y.x * r[1], mid[1] + Y.y * r[1]] }; // (review tools)
          pinnaAt(m, mid, r, rot, s.color, { ...hd, shape: 'point', inner: s.belly, tip: s.dark, tipAt: 0.85 });
        }
        const mid = at(0.9, 0.12), w = narrow ? 0.085 : 0.095;
        for (const side of [1, -1]) {
          // slit nostrils at the front corners of the slim muzzle, sunk, each under a soft fold
          const nz = side * w, c = at(0.97, 0.07, nz * 0.92);
          m.ell(c, [F.Lh * 0.017, F.Lh * 0.036, F.Lh * 0.018], '#0a0908', { ...hd, lo: true, rot: [0, side * 0.6, F.ang + 0.3] });
          surfaceStrip(m, [m.headGeo], mid, [at(0.93, 0.025, nz * 0.85), at(0.96, 0.025, nz * 1.05), at(0.99, 0.05, nz * 1.1), at(1.0, 0.09, nz)],
            { ...hd, width: [eyeR * 0.45, eyeR * 0.6, eyeR * 0.6, eyeR * 0.45], lift: [eyeR * 0.06, eyeR * 0.14, eyeR * 0.12, eyeR * 0.05], strength: 0 });
          // the lip line, from under the nose back to the corner of the mouth
          surfaceStrip(m, [m.headGeo], mid, [at(1.0, 0.17, side * 0.025), at(0.98, 0.18, side * 0.08), at(0.93, 0.19, side * 0.1), at(0.86, 0.18, side * 0.1)],
            { ...hd, width: eyeR * 0.22, strength: [0.2, 0.35, 0.35, 0.12], color: '#0a0908' });
        }
        m.noseAt = at(1.0, 0.1).slice(0, 2); m.browAt = at(0.18, -0.02).slice(0, 2); // (review tools)
      },
      tail: (m, b) => {
        // a thin tail to the hocks ending in a black switch
        const pivot = rumpTail(m, [[-L * 0.45, b.by + H * 0.1, 0], [-L * 0.48, b.by - H * 0.1, 0], [-L * 0.5, b.by - H * 0.3, 0]], [H * 0.04, H * 0.03, H * 0.025], s.color, { sub: 2, seg: 7, capRings: 2, root: H * 0.08 });
        m.limb([-L * 0.5, b.by - H * 0.3, 0], [-L * 0.51, b.by - H * 0.62, 0], H * 0.045, H * 0.018, s.dark, { part: P.TAIL, pivot });
      },
    };
  },
  // Thomson's gazelle: slim and small, tan with a black flank band, white belly and ringed horns.
  gazelle: s => {
    const L = s.len, H = s.h, leg = s.leg, by = leg + H * 0.5;
    return {
      H, leg, legR0: H * 0.12, legR1: H * 0.05, legColor: shade(s.color, 0.1), hoof: '#1a1612', neckR: H * 0.19, chest: 0.95,
      coat: base => pixelCoat('flank', base, [by, H * 0.53, L * 0.46, -0.8, -0.45, -0.2, -0.6, 0.55], s.dark, s.belly, { legs: false }), // (the black flank band, coatFlank)
      coatFine: false,
      head: [L * 0.53, by + H * 0.85], headR: [H * 0.27, H * 0.2, H * 0.17], snout: H * 0.24,
      ears: 'point', ear: H * 0.3, earOut: 0.45, earBack: 0.1, earW: 0.3,
      antlers: (m, hp, hr, hd) => {
        const ring = u => (Math.sin(u.y * 14) > 0 ? col('#2a241e') : col('#4a4034'));
        for (const side of [1, -1]) { const b0 = [hp[0] - hr[0] * 0.2, hp[1] + hr[1] * 0.8, side * hr[2] * 0.3], b1 = [b0[0] - H * 0.14, b0[1] + H * 0.36, side * hr[2] * 0.4], b2 = [b1[0] + H * 0.02, b1[1] + H * 0.14, side * hr[2] * 0.3]; m.limb(b0, b1, H * 0.035, H * 0.026, ring, hd); m.limb(b1, b2, H * 0.026, H * 0.01, '#2a241e', { ...hd, caps: false }); }
      },
      tail: (m, b) => rumpTail(m, [[-L * 0.45, b.by + H * 0.2, 0], [-L * 0.475, b.by + H * 0.05, 0], [-L * 0.48, b.by - H * 0.06, 0]], [H * 0.05, H * 0.05, H * 0.03], s.dark, { sub: 2, seg: 7, capRings: 2, root: H * 0.08 }),
    };
  },
  // Impala: reddish and two-toned, the ram with long lyre-shaped horns, black tufts on the rump.
  impala: s => {
    const L = s.len, H = s.h, leg = s.leg, by = leg + H * 0.5;
    return {
      H, leg, detail: true, fine: true, splitHoof: true, legR0: H * 0.12, legR1: H * 0.055, legColor: shade(s.color, -0.05), hoof: '#1a1612', neckR: H * (s.neckWidth ?? 0.19),
      coat: base => pixelCoat('flank', base, [by, H * 0.53, L * 0.46, -0.8, -0.55, -0.2, -9, 9], shade(s.color, 0.2), s.belly, { legs: false }), // (the paler flanks, coatFlank)
      head: [L * 0.53, by + H * 0.85], headR: [H * 0.27, H * 0.2, H * 0.17], snout: H * 0.26,
      ears: 'none', nose: false, eyeR: H * 0.037,
      face: (m, hp, hr, hd) => {
        for (const side of [-1, 1]) {
          const ear = [hp[0] - H * 0.08, hp[1] + H * 0.27, side * H * 0.21], rot = [side * 0.64, 0, 0.12];
          pinnaAt(m, ear, [H * 0.075, H * 0.23, H * 0.065], rot, s.color, { ...hd, shape: 'leaf', inner: s.belly, tip: s.dark, tipAt: 0.86 });
          m.ell([hp[0] + hr[0] * 0.42, hp[1] + hr[1] * 0.19, side * hr[2] * 0.73], [H * 0.064, H * 0.042, H * 0.025], shade(s.color, 0.3), hd);
          tube(m, [[hp[0] + H * 0.16, hp[1] - H * 0.08, side * H * 0.115], [hp[0] + H * 0.35, hp[1] - H * 0.13, side * H * 0.08], [hp[0] + H * 0.49, hp[1] - H * 0.12, side * H * 0.065]], [H * 0.008, H * 0.009, H * 0.004], s.dark, { ...hd, sub: 3, seg: 5 });
        }
        m.ell([hp[0] + H * 0.29, hp[1] - H * 0.14, 0], [H * 0.19, H * 0.038, H * 0.09], s.belly, hd);
        m.ell([hp[0] + hr[0] * 0.78 + H * 0.26 * 1.18, hp[1] - hr[1] * 0.2, 0], [H * 0.038, H * 0.027, H * 0.055], s.dark, hd);
      },
      antlers: s.lyre ? (m, hp, hr, hd) => {
        for (const side of [1, -1]) {
          const pts = [[hp[0] - hr[0] * 0.2, hp[1] + hr[1] * 0.8, side * hr[2] * 0.55], [hp[0] - H * 0.25, hp[1] + H * 0.38, side * H * 0.28], [hp[0] - H * 0.3, hp[1] + H * 0.7, side * H * 0.32], [hp[0] - H * 0.18, hp[1] + H * 0.94, side * H * 0.22], [hp[0] - H * 0.03, hp[1] + H * 1.08, side * H * 0.16]];
          tube(m, pts, [H * 0.052, H * 0.047, H * 0.034, H * 0.018, H * 0.003], (u, p) => Math.sin((p.y - hp[1]) / H * 85) > 0.3 ? col('#40362c') : col('#25211c'), { ...hd, sub: 8, seg: 10 });
        }
      } : null,
      tail: (m, b) => rumpTail(m, [[-L * 0.45, b.by + H * 0.2, 0], [-L * 0.48, b.by + H * 0.06, 0], [-L * 0.49, b.by - H * 0.06, 0]], [[H * 0.05, H * 0.07], [H * 0.06, H * 0.075], [H * 0.04, H * 0.05]], s.belly, { sub: 2, seg: 7, capRings: 2, root: H * 0.08 }),
    };
  },
  // Cape buffalo: heavy and black, with a massive boss of horn that sweeps down and hooks up. The head is
  // the cattle head (cowHead, model-pass-3 s8: Cole asked for it) made a buffalo's: broader and heavier, the
  // muzzle wide (buffaloHead), the face a little shorter and less steep, carried low on a short, thick neck
  // that slopes down from the withers (cattleNeck); the boss across the brow, the horns sweeping out and
  // down past the eyes, then out and up to the tips; broad, fringed ears drooping out below the horns.
  buffalo: s => {
    const L = s.len, H = s.h, leg = s.leg, by = leg + H * 0.5;
    if (s.horns) return cattle(s, L, H, leg, by);
    const F = horseFrame({ P: [L * 0.62, by + H * 0.46], ang: -0.86, Lh: H * 0.72, profile: buffaloHead() });
    const fit = cowHead(s, H, F, b => b, col(shade(s.color, 0.06)).clone(), null, { ear: [0.2, 0.4, 0.33], nostril: 0.1, eyeR: H * 0.042 }); // (small eyes, deep under the boss)
    const boss = col('#6a6152'), hornTip = col('#1c1916');
    return {
      tuck: 0.15, // (a heavy body: little waist)
      H, leg, wide: 1.18, shoulder: 0.12, chest: 1.1, legR0: H * 0.2, legR1: H * 0.12, hoof: '#0e0c0a',
      ...fit,
      ...cattleNeck(F, L, H, by, 0, 0.62, 1.18), neckCaps: 2,
      headSeg: m => m.close ? [19, 14] : [18, 14], // (no heavier than the old buffalo's head: a herd of up to 30; the face is plain dark, so a coarser loft shows no facets)
      // (broad ears with a fringe of hair, drooping out sideways below the horns, the hollow turned forward and down)
      ears: 'point', ear: H * 0.28, earW: 0.62, earShape: 'deer', earRise: -0.5, earOut: 0.8, earBack: 0.08, earTurn: 0.55, earCup: 0.3, earColor: s.color, earInner: '#6e645a',
      antlers: (m, hp, hr, hd) => {
        for (const side of [1, -1]) {
          // the boss: both horns' roots meeting over the poll, thick and flattened onto the skull, then out, down past the eyes and up
          const b0 = F.at(0.05, 0.02, side * 0.03), at = (x, y, z) => [b0[0] + H * x, b0[1] + H * y, side * H * z];
          const path = [b0, at(-0.01, 0.015, 0.13), at(-0.03, -0.01, 0.27), at(-0.03, -0.12, 0.39), at(0.02, -0.21, 0.47), at(0.1, -0.2, 0.54), at(0.16, -0.09, 0.56), at(0.18, 0.04, 0.51)];
          const r = [0.075, 0.085, 0.078, 0.064, 0.05, 0.037, 0.022, 0.006].map(k => H * k), n = path.length - 1;
          tube(m, path, r.map((v, k) => k < 3 ? [v * 0.62, v * 1.1] : v), u => tmp.copy(boss).lerp(hornTip, smooth(0.45, 0.95, u.x)), { ...hd, sub: m.close ? 3 : 2, seg: m.close ? 7 : 5, hard: true }); // (the usual model's horns lighter: a herd of up to 30)
        }
      },
      tail: (m, b) => { const pivot = rumpTail(m, [[-L * 0.46, b.by + H * 0.15, 0], [-L * 0.5, b.by - H * 0.15, 0], [-L * 0.52, b.by - H * 0.5, 0]], [H * 0.045, H * 0.035, H * 0.03], s.color, { sub: 2, seg: 7, capRings: 2, root: H * 0.08 }); m.ell([-L * 0.52, b.by - H * 0.56, 0], [H * 0.05, H * 0.1, H * 0.05], s.dark, { part: P.TAIL, pivot, lo: true }); },
    };
  },
  // Warthog (model-pass s5, from what real warthogs look like): a big, broad, flat head carried low,
  // as long as a third of the body, on a short neck; the eyes high and far back on it, under the small
  // ears set out at the back corners; two pairs of warts grown out of the face (the bigger pair below
  // the eyes, a smaller pair on the snout above the tusks); big upper tusks curving out, up and back
  // round the snout from its sides, small lower ones; a pale bristly whisker patch on the lower jaw; the
  // snout broad and flat to a wide disc. The body a barrel on fairly long, slim legs, a little higher
  // at the shoulder, the grey skin almost bare (a faint mottle), and a long wiry mane from the crown down
  // the neck and along the back (crest). The thin tail ends in a dark tuft, carried up as a flag.
  warthog: s => {
    const L = s.len, H = s.h, leg = s.leg, by = leg + H * 0.5;
    const hp = [L * 0.54, by - H * 0.06], hr = [H * 0.42, H * 0.27, H * 0.35], snout = H * 0.34, sn = [hp[0] + hr[0] * 0.78, hp[1] - hr[1] * 0.28], end = sn[0] + snout * 1.3;
    const skin = col(s.color), mane = col(s.mane ?? s.dark), whisk = col('#d6cfc2'), disc = col('#3a302c');
    const hide = base => (u, p) => tmp.copy(base(u, p)).multiplyScalar(0.95 + hash3(Math.round(p.x * 0.8), Math.round(p.y * 0.8), Math.round(p.z * 0.8)) * 0.08); // (bare skin: only a faint mottle)
    const face = (u, p) => {
      const top = u.y / Math.hypot(u.y, u.z, 1e-6), side = Math.abs(u.z) / Math.hypot(u.y, u.z, 1e-6);
      // the whiskers: a pale patch of bristles along the lower jaw, behind the mouth's corner
      const k = smooth(hp[1] - hr[1] * 0.1, hp[1] - hr[1] * 0.45, p.y) * smooth(hp[0] - hr[0] * 0.55, hp[0] - hr[0] * 0.2, p.x) * smooth(sn[0] + snout * 0.3, sn[0] - snout * 0.1, p.x) * smooth(0.2, 0.6, side);
      return tmp.copy(skin).lerp(mane, smooth(0.6, 0.95, top) * 0.12 * smooth(hp[0], hp[0] - hr[0] * 0.6, p.x)).lerp(whisk, k * 0.7);
    };
    return {
      tuck: 0.18, // (a barrel: some waist, little)
      H, leg, hip: -0.03, shoulder: 0.07, chest: 1.0, haunch: 0.84, hump: 0.06, wide: 0.84, keel: 0.12, front: 0.35, // (front: the chest ends behind the head, so the short neck and its mane show)
      legR0: H * 0.12, legR1: H * 0.055, legColor: shade(s.color, -0.15), hoof: '#1a1614',
      // (a short, thick neck leaving the top of the shoulders and sloping down into the head, the boar's way: the old round neck's root showed as a lump on the chest)
      neckPath: [[L * 0.14, by + H * 0.15, 0], [L * 0.32, by - H * 0.02, 0], [L * 0.44, by - H * 0.2, 0]], neckRadii: [[H * 0.36, H * 0.3], [H * 0.27, H * 0.27], [H * 0.2, H * 0.22]], // (rooted well back: a thick root's ring, tilted with the neck, stood up as a hood behind the head)
      neckSub: 3, neckSeg: 10,
      coat: base => hide(base), neckColor: hide(grad(s.color, s.belly, -0.3, 0.5)), // (the neck in the body's skin: no paler collar)
      head: hp, headR: hr, snout, nose: false, disc: [0.3, 0.56], muzzleWidth: 0.7, headPaint: face,
      // (the head carried nose down, the long face sloping to a disc angled toward the ground, dished
      // along its top: built level, it stuck straight out like a pig's, Cole 2026-12-08; model-core bendFace)
      faceDrop: { at: -0.3, ang: 0.5, dish: 0.25, to: end }, // (the whole head tipped from the poll, the face a little dished)
      tailFlag: 2.95, // (the tail swung up nearly straight at a run, rad)
      muzzle: (u, p) => face(u, p).lerp(disc, smooth(end - H * 0.03, end - H * 0.005, p.x)),
      eyeUp: 0.62, eyeFwd: 0.08, eyeOut: 0.66, // (high and far back on the head)
      ears: 'point', ear: H * 0.2, earFwd: -0.5, earUp: 0.85, earSide: 0.6, earOut: 0.55, earW: 0.4, earColor: shade(s.color, -0.12),
      // the mane along the back, longest at the withers, thinning behind (the neck's and crown's in face())
      extra: (m, b) => crest(m, [m.bodyGeo], L * 0.28, -L * 0.05, m.close ? 10 : 4, t => H * (0.22 - 0.14 * t), H * 0.03, mane, { lean: 1.3 }),
      face: (m, hp, hr, hd) => {
        const dh = hr[1] * 0.3, dw = hr[2] * 0.56;
        for (const side of [1, -1]) {
          m.ell([end - H * 0.004, sn[1] - dh * 0.05, side * dw * 0.42], [H * 0.008, dh * 0.3, dw * 0.17], '#1a1210', { ...hd, lo: true }); // nostrils, sunk in the disc
          // warts: soft lumps grown out of the face, never balls stuck on (the bigger pair below the eyes, standing out sideways)
          // (on the head part: without it they stayed in the air when the head went down to graze)
          surfacePatch(m, [m.headGeo], hp, [hp[0] + hr[0] * 0.22, hp[1] + hr[1] * 0.05, side * hr[2]], { ...hd, r: [H * 0.1, H * 0.065], lift: H * 0.075, rings: m.close ? 4 : 2, segs: m.close ? 10 : 6 });
          surfacePatch(m, [m.headGeo], [sn[0] + snout * 0.5, sn[1], 0], [sn[0] + snout * 0.62, sn[1] + hr[1] * 0.05, side * hr[2]], { ...hd, r: [H * 0.05, H * 0.04], lift: H * 0.04, rings: m.close ? 3 : 2, segs: m.close ? 8 : 6 });
          // the tusks: the upper pair out of the snout's sides, curving out, up and back over the snout; the lower pair short, in front of them (close up only: a pixel on the usual model)
          tube(m, [[sn[0] + snout * 0.8, sn[1] - hr[1] * 0.2, side * hr[2] * 0.3], [sn[0] + snout * 0.88, sn[1] - hr[1] * 0.1, side * hr[2] * 0.66], [sn[0] + snout * 0.86, sn[1] + hr[1] * 0.38, side * hr[2] * 0.9], [sn[0] + snout * 0.68, sn[1] + hr[1] * 0.78, side * hr[2] * 0.84], [sn[0] + snout * 0.46, sn[1] + hr[1] * 0.92, side * hr[2] * 0.7]],
            [H * 0.04, H * 0.038, H * 0.03, H * 0.018, H * 0.006], '#ece4d0', { ...hd, hard: true, seg: m.close ? 7 : 4, sub: m.close ? 3 : 2, capRings: 1 });
          if (m.close) tube(m, [[sn[0] + snout * 0.98, sn[1] - hr[1] * 0.3, side * hr[2] * 0.26], [sn[0] + snout * 1.02, sn[1] - hr[1] * 0.12, side * hr[2] * 0.5], [sn[0] + snout * 0.96, sn[1] + hr[1] * 0.04, side * hr[2] * 0.56]],
            [H * 0.022, H * 0.018, H * 0.005], '#e8e0cc', { ...hd, hard: true, seg: 5, sub: 2, capRings: 1 });
        }
        crest(m, [m.headGeo], hp[0] - hr[0] * 0.1, hp[0] - hr[0] * 0.4, 2, t => H * (0.12 + 0.08 * t), H * 0.025, mane, { ...hd, lean: 1.4 }); // (the mane starts on the crown, riding the skull)
        crest(m, [m.neckGeo, m.bodyGeo], hp[0] - hr[0] * 0.55, L * 0.3, m.close ? 6 : 2, t => H * (0.2 + 0.06 * t), H * 0.03, mane, { ...hd, neck: true, lean: 1.4 });
      },
      // the thin tail hanging from the rump, ending in a dark tuft (a flare in the tube, not a ball);
      // it goes up as a flag only at a run (motion tailFlag, the shader's uTailFlag)
      tail: (m, b) => rumpTail(m, [[-L * 0.42, b.by + H * 0.1, 0], [-L * 0.49, b.by + H * 0.02, 0], [-L * 0.515, b.by - H * 0.22, 0], [-L * 0.52, b.by - H * 0.48, 0], [-L * 0.515, b.by - H * 0.66, 0]],
        [H * 0.055, H * 0.03, H * 0.024, H * 0.034, H * 0.008], u => tmp.copy(skin).lerp(mane, smooth(0.25, 0.55, u.x)), { sub: 2, seg: 6, capRings: 1, fillet: [1.6, 2.4, 0.35] }),
    };
  },
  // Spotted hyena: high shoulders, low haunches, a heavy head with round ears, spotted coat.
  hyena: s => {
    const L = s.len, H = s.h, leg = s.leg, by = leg + H * 0.5;
    return {
      H, leg, hip: -0.16, shoulder: 0.16, chest: 1.1, haunch: 0.8, legR0: H * 0.13, legR1: H * 0.065, legColor: shade(s.color, -0.1), neckR: H * 0.32, dots: [s.dark, 6, 0.26], // (heavy shoulders, but slender legs)
      head: [L * 0.54, by + H * 0.35], headR: [H * 0.36, H * 0.3, H * 0.28], snout: H * 0.28, muzzle: '#2a2420',
      ears: 'round', ear: H * 0.26, earColor: shade(s.color, -0.1),
      tail: (m, b) => rumpTail(m, [[-L * 0.44, b.by + H * 0.05, 0], [-L * 0.5, b.by - H * 0.15, 0], [-L * 0.55, b.by - H * 0.4, 0]], [H * 0.075, H * 0.08, H * 0.09], s.dark, { sub: 2, seg: 7, capRings: 2, root: H * 0.1 }),
    };
  },
  // Rhinos (black and Sumatran), one builder: a barrel on short, thick legs, a low shoulder hump,
  // a short, deep neck and the long head lofted along a sloping face line (horseHead with
  // RHINO_HEAD): the poll high, a saddle behind the horns, two horns in line on the nose and
  // forehead, small eyes low and far back, tubular ears with a fringe, the pointed, grasping upper
  // lip. Sprite fields, not species names: `hairy` (coarse dark hair along the back and the ears'
  // long fringe: the Sumatran's), `folds` (0 to 1: how plain the skin folds behind the shoulder, in
  // front of the thigh and round the neck; a ridge from 0.6), `horns` ([front, rear] lengths, shares
  // of the head's), `headAng` (the face line's slope: lower is carried lower), `mud` (legs and belly
  // dark from the wallow), `horn` (the horns' colour).
  rhino: s => {
    // (drawn a quarter longer than the sprite's len, so the barrel is long and low as in side-on photos;
    // the old model stood as tall as it was long)
    const L = s.len * 1.25, H = s.h * 0.85, leg = s.leg * 0.88, by = leg + H * 0.5;
    const folds = s.folds ?? 0.25, [hornF, hornR] = s.horns ?? [0.62, 0.3], hairy = !!s.hairy;
    const F = horseFrame({ P: [L * 0.5, by + H * 0.25], ang: s.headAng ?? -0.58, Lh: H * 0.94, profile: RHINO_HEAD }), at = F.at, Lh = F.Lh;
    const skin = col(s.color), dk = col(s.dark), mud = col('#3a2e24'), hairC = col(s.hair ?? s.dark).clone().lerp(skin, 0.3), hornC = col(s.horn ?? '#5a544a');
    const n3 = (p, f) => hash3(Math.round(p.x * f), Math.round(p.y * f), Math.round(p.z * f));
    // the folds, painted as soft dark creases (x along the body, at a slant down the flank)
    const crease = (p) => {
      if (!folds) return 0;
      const y = (p.y - by) / H, sh = Math.exp(-(((p.x - L * (0.2 - 0.05 * y)) / (H * 0.035)) ** 2)) * smooth(0.55, 0.1, y) * smooth(-0.55, -0.2, y);
      const fl = Math.exp(-(((p.x + L * (0.2 + 0.04 * y)) / (H * 0.035)) ** 2)) * smooth(0.45, 0.0, y) * smooth(-0.5, -0.15, y);
      return Math.max(sh, fl * 0.8) * folds;
    };
    // bare skin: a faint mottle, the folds' creases, (hairy) coarse dark hair stippled over it, mud below
    const hide = base => (u, p) => {
      const c = tmp.copy(base(u, p)).multiplyScalar(0.95 + n3(p, 0.5) * 0.06 + Math.sin(p.x * 1.7 + Math.sin(p.y * 2.1)) * 0.012).lerp(dk, crease(p) * 0.55);
      if (hairy) c.lerp(hairC, (0.08 + n3(p, 3.1) * 0.22) * smooth(-0.6, 0.4, u.y)); // (a fine, dark grizzle: the hair over the skin)
      return s.mud ? c.lerp(mud, smooth(leg + H * 0.15 + n3(p, 0.7) * H * 0.12, leg - H * 0.05, p.y) * 0.75) : c;
    };
    const legC = (u, p) => { const c = tmp.copy(skin).multiplyScalar(0.86 + n3(p, 0.6) * 0.06); return s.mud ? c.lerp(mud, smooth(leg * 0.75 + n3(p, 0.8) * leg * 0.2, leg * 0.3, p.y) * 0.9) : c; };
    const head = (u, p) => { const c = tmp.copy(skin).multiplyScalar(0.94 + n3(p, 0.9) * 0.06); if (hairy) c.lerp(hairC, 0.05 + n3(p, 3.1) * 0.15); return c; };
    // the eyes: small, low on the side of the head about halfway down it, behind the rear horn
    const eyeR = Lh * 0.038, eyeAt = at(0.44, 0.36, 0.2 - eyeR * 0.4 / Lh);
    const hR = [H * 0.24, H * 0.2, H * 0.17], hP = [eyeAt[0] - hR[0] * 0.42, eyeAt[1] - hR[1] * 0.28];
    const nb = [L * 0.32, by + H * 0.08, 0], nh = at(0.24, 0.47), nm = [(nb[0] + nh[0]) / 2, (nb[1] + nh[1]) / 2 - H * 0.02, 0]; // (model-pass-3 s7: the throat's end lower and deeper, so the underside runs on from the chest along the throat into the jaw with no step down to it; the top line stays)
    return {
      H, leg, bodyLen: L, detail: true, fine: true, wide: 1.2, rumpWide: 0.26, tuck: 0.06, keel: 0.14, sag: 0.05, hip: 0.05, shoulder: 0.07, chest: 1.08, haunch: 1.04, shoulderBulk: 0.1, front: 0.48, // (the chest reaching over the forelegs, so their tops stay inside it)
      legR0: H * 0.2, legR1: H * 0.105, straight: true, legSeg: 14, pillar: { thigh: 1.5, side: 1.2, taper: 0.95, ankle: 1.1, foot: 1.34 }, // (pillarLeg: a heavy thigh or elbow tapering evenly to a slimmer wrist or ankle, a broad three-toed foot; legR1 is narrow, so the ankle and foot are a larger share of it)
      legColor: legC, coat: hide, neckColor: hide(solid(s.color)), // (model-pass-3 s3: these three sat inside the comment above from batch 1 on, so the hide, folds, hair and mud never drew)
      legMotion: 0.25, bobMotion: 0.018,
      neckPath: [nb, nm, nh], neckRadii: [[H * 0.36, H * 0.3], [H * 0.39, H * 0.28], [Lh * 0.33, Lh * 0.2]], neckSub: 6, // (ending inside the head, never round it: a thick end ring stood up as a hood; its underside meets the jaw's, so the throat runs on into it)
      head: hP, headR: hR, snout: H * 0.04, nose: false, horse: F, horseTip: 0.1, horseChin: 0.3, horseSquare: 2.3, headPaint: head,
      ears: 'none', eyeR, eyeOut: eyeAt[2] / hR[2], eyeColor: deerEye(), eyeFar: '#141110',
      // three blunt toes, hoof-nailed, round the front rim of the broad round foot (pillarLeg's)
      foot: (m, foot, r, o) => {
        for (const t of [-0.85, 0, 0.85]) m.ell([foot[0] + Math.cos(t) * r * 0.9, r * 0.26, foot[2] + Math.sin(t) * r * 0.9], [r * 0.34, r * 0.28, r * 0.33], '#3d3933', { ...o, lo: true, rot: [0, -t, 0] });
      },
      antlers: (m, hp, hr, hd) => {
        // two horns in line, rooted inside the skin: the front one on the nose, curving back; the rear on the forehead
        const h = u => tmp.copy(hornC).lerp(dk, smooth(-0.2, 0.9, u.x) * 0.35);
        const horn = (t, len, r, sweep) => tube(m, [at(t, 0.16), at(t - sweep * 0.05, -len * 0.3), at(t - sweep * 0.2, -len * 0.68), at(t - sweep * 0.42, -len)],
          [[Lh * r, Lh * r * 0.85], Lh * r * 0.72, Lh * r * 0.38, Lh * 0.004], h, { ...hd, sub: m.close ? 6 : 3, seg: m.close ? 14 : 8, capRings: 1 });
        horn(0.83, hornF, 0.11, hornF);
        if (hornR > 0.15) horn(0.6, hornR, 0.095, hornR * 0.4); // (a shorter one is a nub grown out of the forehead: face())
      },
      face: (m, hp, hr, hd) => {
        const mid = at(0.75, 0.28);
        for (const side of [1, -1]) {
          // ears: tubular, upright and rounded, at the top corners of the poll; a fringe of hair at the tip
          const b = at(0.05, 0.03, side * 0.14), tip = [b[0] - Lh * 0.07, b[1] + Lh * 0.26, b[2] + side * Lh * 0.07];
          if (side > 0) m.earMarks = { base: [b[0] + Lh * 0.07, b[1]], tip: [tip[0], tip[1]] };
          pinna(m, b, tip, Lh * 0.15, s.color, { ...hd, shape: 'round', cup: 0.75, out: 0.3, inner: shade(s.color, -0.3) });
          if (hairy) for (let j = 0; j < 6; j++) { // (the Sumatran's long fringe: hair off the rim, falling out and down; a black rhino's is too short to show)
            const a = (j / 5 - 0.5) * 2.2, q = [tip[0] + Math.sin(a) * Lh * 0.07, tip[1] - (1 - Math.cos(a)) * Lh * 0.09, tip[2]], fl = Lh * 0.1;
            m.limb(q, [q[0] + Math.sin(a) * fl * 0.5, q[1] - fl * 0.35, q[2] + side * fl * 0.85], Lh * 0.006, Lh * 0.001, hairC, { ...hd, caps: false, seg: 3 });
          }
          // a soft wrinkle arching over the small eye, and a fold under it
          surfaceStrip(m, [m.headGeo], mid, [at(0.38, 0.34, side * 0.23), at(0.44, 0.31, side * 0.23), at(0.5, 0.34, side * 0.23)], { ...hd, width: eyeR * 1.4, lift: eyeR * 0.35, strength: 0.15, color: s.dark });
          // nostrils: dark ovals sunk in the front of the muzzle's sides, under the front horn
          const nz = side * 0.13;
          m.ell(at(0.94, 0.17, nz), [Lh * 0.035, Lh * 0.022, Lh * 0.02], '#141110', { ...hd, lo: true, rot: [0, side * 0.5, F.ang + 0.5] });
          // the mouth: a line back from under the lip to its corner below the front horn
          surfaceStrip(m, [m.headGeo], mid, [at(1.0, 0.42, side * 0.03), at(0.96, 0.45, side * 0.1), at(0.88, 0.48, side * 0.14), at(0.8, 0.5, side * 0.15)], { ...hd, width: eyeR * 0.45, strength: [0.3, 0.5, 0.45, 0.15], color: '#1a1612' });
        }
        if (hornR <= 0.15) surfacePatch(m, [m.headGeo], mid, at(0.6, 0), { ...hd, r: [Lh * 0.075, Lh * 0.065], lift: Lh * hornR, hard: true, color: s.horn ?? '#5a544a', strength: 0.9, rings: m.close ? 4 : 2, segs: m.close ? 10 : 6 });
        // the pointed, grasping upper lip: a soft point grown down over the lower lip at the muzzle's tip
        surfacePatch(m, [m.headGeo], mid, at(1.0, 0.3), { ...hd, r: [Lh * 0.06, Lh * 0.05], lift: Lh * 0.06, rings: m.close ? 4 : 2, segs: m.close ? 10 : 6 });
        if (folds >= 0.6) {
          // a fold of skin round the throat, where the neck meets the head
          for (const side of [1, -1]) surfaceStrip(m, [m.neckGeo], nm, [at(0.02, -0.02, side * 0.1), at(0.06, 0.2, side * 0.2), at(0.12, 0.45, side * 0.18), at(0.2, 0.62, side * 0.08)], { ...hd, width: H * 0.07, lift: H * 0.02, strength: 0.25, color: s.dark });
        }
        if (hairy) {
          crest(m, [m.neckGeo], nb[0], nh[0], m.close ? 8 : 3, () => H * 0.1, H * 0.008, hairC, { ...hd, neck: true, lean: 2.4 }); // (neck: the hair bends with the neck, not the skull)
        }
        m.noseAt = at(1.0, 0.15).slice(0, 2); m.browAt = at(0.4, 0.05).slice(0, 2); // (review tools)
      },
      extra: (m, b) => {
        // folds as a ridge where they're plain: behind the shoulder, down the flank, and in front of the thigh
        if (folds >= 0.6) for (const side of [1, -1]) {
          const c = [0, by, 0];
          surfaceStrip(m, [m.bodyGeo], c, [[L * 0.22, by + H * 0.5, side * H * 0.12], [L * 0.2, by + H * 0.25, side * H * 0.5], [L * 0.19, by, side * H * 0.6], [L * 0.2, by - H * 0.25, side * H * 0.5]], { width: H * 0.08, lift: H * 0.03, strength: 0.3, color: s.dark, sub: m.close ? 4 : 2 });
          surfaceStrip(m, [m.bodyGeo], c, [[-L * 0.17, by + H * 0.35, side * H * 0.4], [-L * 0.2, by + H * 0.1, side * H * 0.55], [-L * 0.22, by - H * 0.15, side * H * 0.5]], { width: H * 0.06, lift: H * 0.015, strength: 0.15, color: s.dark, sub: m.close ? 4 : 2 });
        }
        // coarse hair: short and stiff, along the back and down the upper flanks
        if (hairy) for (const z of [0, 0.35, -0.35, 0.7, -0.7]) crest(m, [m.bodyGeo], L * 0.3, -L * 0.42, m.close ? (z ? 10 : 14) : (z ? 2 : 5), () => H * (z ? 0.08 : 0.1), H * 0.007, hairC, { lean: 3.2, z: z * H * 0.5 * b.W }); // (lying back along the hide, not standing up)
      },
      // the thin tail hanging to the hocks, a flat tuft of dark bristles at its end
      tail: (m, b) => {
        const end = [-L * 0.515, b.by - H * 0.45, 0];
        const pivot = rumpTail(m, [[-L * 0.44, b.by + H * 0.18, 0], [-L * 0.5, b.by + H * 0.0, 0], [-L * 0.515, b.by - H * 0.25, 0], end], [H * 0.05, H * 0.03, H * 0.022, H * 0.014], u => tmp.copy(skin).lerp(dk, smooth(0.3, 0.8, u.x) * 0.4), { sub: 2, seg: 6, capRings: 1, fillet: [1.6, 2.4, 0.35] });
        for (let j = 0; j < 6; j++) { const z = (j - 2.5) * H * 0.012; m.limb([end[0], end[1] + H * (0.06 + (j % 3) * 0.03), z], [end[0] + (hash3(j, 3, 3) - 0.5) * H * 0.03, end[1] - H * (0.08 + hash3(j, 4, 3) * 0.04), z * 2.2], H * 0.009, H * 0.002, dk, { part: P.TAIL, pivot, caps: false, seg: 3 }); }
      },
    };
  },
  giraffe: s => {
    const L = s.len, H = s.h, leg = s.leg, by = leg + H * 0.5;
    // (patches warm to dark, between pale lanes, above the lower legs: coatGiraffe)
    const patch = () => pixelCoat('giraffe', () => col(s.belly), [leg, H], s.dark, s.color);
    const neck = [[L * 0.27, by + H * 0.17, 0], [L * 0.46, by + H * 0.88, 0], [L * 0.64, by + H * 1.9, 0], [L * 0.76, by + H * 2.66, 0]];
    return {
      H, leg, detail: true, fine: 2, smoothLegs: true, legSeg: 14, splitHoof: true, hip: -0.14, shoulder: 0.2, chest: 1.1, haunch: 0.88, legR0: H * 0.15, legR1: H * 0.066, hoof: '#2a211a',
      legMotion: 0.28, bobMotion: 0.018,
      legColor: patch(), coat: patch, // (the lower legs are pale)
      neckPath: neck, neckRadii: [[H * 0.35, H * 0.29], [H * 0.28, H * 0.22], [H * 0.205, H * 0.16], [H * 0.16, H * 0.13]], neckSeg: 20, neckSub: 9,
      head: [L * 0.8, by + H * 2.7], headR: [H * 0.29, H * 0.18, H * 0.17], snout: H * 0.24, muzzle: shade(s.belly, -0.08), nose: false, eyeR: H * 0.031, ears: 'none',
      antlers: (m, hp, hr, hd) => {
        for (const side of [-1, 1]) {
          const base = [hp[0] - hr[0] * 0.3, hp[1] + hr[1] * 0.8, side * hr[2] * 0.45];
          tube(m, [base, [base[0] - H * 0.025, base[1] + H * 0.12, base[2]], [base[0] - H * 0.04, base[1] + H * 0.23, base[2]]], [H * 0.045, H * 0.035, H * 0.03], s.color, { ...hd, sub: 4, seg: 10 });
          m.ell([base[0] - H * 0.04, base[1] + H * 0.24, base[2]], [H * 0.045, H * 0.043, H * 0.043], '#2a2018', { ...hd, fine: false });
        }
      },
      face: (m, hp, hr, hd, sn) => {
        // A thin mane follows the curved rear edge of the neck instead of a rod.
        tube(m, neck.map((p, i) => [p[0] - H * [0.26, 0.23, 0.18, 0.14][i], p[1] + H * 0.06, 0]), [[H * 0.06, H * 0.024], [H * 0.07, H * 0.025], [H * 0.055, H * 0.023], [H * 0.025, H * 0.018]], s.dark, { ...hd, sub: 9, seg: 8 });
        for (const side of [-1, 1]) {
          const ear = [hp[0] - H * 0.12, hp[1] + H * 0.15, side * H * 0.27];
          pinnaAt(m, ear, [H * 0.1, H * 0.19, H * 0.07], [side * 0.95, 0, -0.28], s.belly, { ...hd, shape: 'leaf', inner: shade(s.color, -0.1) });
          m.ell([sn[0] + H * 0.235, sn[1] + H * 0.027, side * H * 0.07], [H * 0.034, H * 0.013, H * 0.021], '#443428', { ...hd, fine: false });
          tube(m, [[sn[0] + H * 0.04, sn[1] - H * 0.06, side * H * 0.09], [sn[0] + H * 0.25, sn[1] - H * 0.035, side * H * 0.055]], [H * 0.008, H * 0.004], '#443428', { ...hd, sub: 3, seg: 5 });
        }
      },
      tail: (m, b) => {
        const pivot = rumpTail(m, [[-L * 0.46, b.by, 0], [-L * 0.51, b.by - H * 0.42, 0], [-L * 0.53, b.by - H * 0.9, 0]], [H * 0.035, H * 0.025, H * 0.018], s.color, { sub: 4, root: H * 0.08 });
        m.ell([-L * 0.53, b.by - H * 1.0, 0], [H * 0.05, H * 0.14, H * 0.045], '#1e1612', { part: P.TAIL, pivot });
      },
    };
  },
  // African elephant. The Asian elephant keeps its sculpted, separate builder.
  elephant: s => {
    // (model-pass-2 s2: drawn a fifth longer than the sprite's len, so the trunk is about as long as the
    // elephant is tall, as in side-on photos; the old one stood taller than it was long)
    const L = s.len * 1.2, H = s.h, leg = s.leg, by = leg + H * 0.5;
    const hide = base => (u, p) => tmp.copy(base(u)).multiplyScalar(0.96 + 0.035 * Math.sin(p.x / H * 35 + Math.sin(p.y / H * 18)));
    return {
      tuck: 0.1, // (a heavy body: little waist)
      H, leg, bodyLen: L, detail: true, fine: true, wide: 1.16, hip: 0.06, shoulder: 0.14, chest: 1.07, sag: 0.095,
      legR0: H * 0.22, legR1: H * 0.16, straight: true, legSeg: 16, pillar: { thigh: 1.25 }, // (pillarLeg: a thick upper leg tapering evenly to a slimmer wrist and ankle over a broad round foot)
      coat: hide, legMotion: 0.22, bobMotion: 0.015,
      neckPath: [[L * 0.29, by + H * 0.16, 0], [L * 0.4, by + H * 0.24, 0], [L * 0.5, by + H * 0.26, 0]], neckRadii: [H * 0.36, H * 0.33, H * 0.3],
      head: [L * 0.51, by + H * 0.25], headR: [H * 0.36, H * 0.4, H * 0.32], snout: H * 0.1, noMuzzle: true, nose: false, eyeR: H * 0.04, eyeOut: 0.86, ears: 'none',
      // pale rounded toenails set into the front rim of the flared foot: four in front, three behind
      foot: (m, foot, r, o, hind) => {
        for (const t of hind ? [-0.5, 0, 0.5] : [-0.75, -0.25, 0.25, 0.75]) m.ell([foot[0] + Math.cos(t) * r * 0.9, r * 0.22, foot[2] + Math.sin(t) * r * 0.9], [r * 0.1, r * 0.15, r * 0.17], '#cfc6b4', { ...o, rot: [0, -t, 0] }); // (broad, short and flat, set into the rim)
      },
      face: (m, hp, hr, hd) => {
        // The broad trunk root grows out of the forehead; the tip has two fingers.
        const t0 = [hp[0] + hr[0] * 0.69, hp[1] - hr[1] * 0.12, 0], t1 = [t0[0] + H * 0.16, t0[1] - H * 0.42, 0], t2 = [t1[0] + H * 0.015, t1[1] - H * 0.46, 0], t3 = [t2[0] + H * 0.08, t2[1] - H * 0.28, 0], tip = [t3[0] + H * 0.06, t3[1] + H * 0.065, 0];
        tube(m, [t0, t1, t2, t3, tip], [H * 0.19, H * 0.13, H * 0.085, H * 0.048, H * 0.035], hide(solid(s.color)), { ...hd, sub: 9, seg: 20 });
        for (const dy of [-1, 1]) m.ell([tip[0] + H * 0.025, tip[1] + dy * H * 0.026, 0], [H * 0.035, H * 0.015, H * 0.025], s.color, { ...hd, fine: false });
        for (const side of [-1, 1]) {
          tube(m, [[hp[0] + hr[0] * 0.48, hp[1] - hr[1] * 0.43, side * hr[2] * 0.48], [hp[0] + hr[0] * 0.99, hp[1] - hr[1] * 0.78, side * hr[2] * 0.65], [hp[0] + hr[0] * 1.4, hp[1] - hr[1] * 0.67, side * hr[2] * 0.73]], [H * 0.055, H * 0.036, H * 0.003], '#ece4d0', { ...hd, sub: 9, seg: 12, hard: true });
          // A cupped fan with a thin rim, rather than a perfectly flat plate.
          const ear = flat(sh => {
            sh.moveTo(0.4, 0.75); sh.quadraticCurveTo(-0.15, 1.15, -0.68, 0.85);
            sh.quadraticCurveTo(-1.0, 0.4, -0.8, -0.3); sh.quadraticCurveTo(-0.55, -1.07, -0.1, -1.0);
            sh.quadraticCurveTo(0.4, -0.75, 0.47, -0.2); sh.quadraticCurveTo(0.53, 0.32, 0.4, 0.75);
          }, 'xy', 16), ep = ear.attributes.position;
          for (let i = 0; i < ep.count; i++) {
            const x = ep.getX(i), y = ep.getY(i), z = ep.getZ(i);
            ep.setZ(i, z * 0.035 + 0.12 * (1 - y * y) * (0.5 - x));
          }
          ear.computeVertexNormals();
          m.add(ear, place([hp[0] - hr[0] * 0.5, hp[1] - H * 0.025, side * H * 0.36], [side * 0.15, side * -0.35, 0], [H * 0.48, H * 0.48, H * 0.48]), hide(solid(shade(s.color, 0.055))), { ...hd, ear: true }); ear.dispose();
          tube(m, [[hp[0] - hr[0] * 0.5, hp[1] + H * 0.29, side * H * 0.3], [hp[0] - H * 0.27, hp[1] + H * 0.1, side * H * 0.43], [hp[0] - H * 0.31, hp[1] - H * 0.18, side * H * 0.44]], [H * 0.014, H * 0.01, H * 0.005], shade(s.color, -0.17), { ...hd, sub: 4, seg: 5 });
          m.ell([hp[0] + hr[0] * 0.35, hp[1] + hr[1] * 0.21, side * hr[2] * 0.83], [H * 0.068, H * 0.019, H * 0.023], shade(s.color, -0.1), { ...hd, fine: false });
        }
      },
      tail: (m, b) => {
        const pivot = rumpTail(m, [[-L * 0.46, b.by + H * 0.2, 0], [-L * 0.5, b.by - H * 0.12, 0], [-L * 0.51, b.by - H * 0.5, 0]], [H * 0.035, H * 0.026, H * 0.016], s.color, { sub: 4, root: H * 0.08 });
        m.ell([-L * 0.51, b.by - H * 0.55, 0], [H * 0.035, H * 0.085, H * 0.03], s.dark, { part: P.TAIL, pivot });
      },
    };
  },
};

export { MAMMALS, sumatranElephant, tiger };
