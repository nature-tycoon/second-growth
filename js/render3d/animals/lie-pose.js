// Lying down and resting on three legs (decision 0066), drawing only: how a resting grazer's legs
// fold and how far its body comes down, the same here as in the shader (animal-material.js lieLeg,
// cockLeg: change both together).
//
// The fly slot carries the pose in two bands below the crouch's (-(2 + drop)):
//   LIE   -(LIE + 64 q(fore) + q(hind)): lying down, each end folded by its own amount 0..1 (q: x 63,
//         rounded), so a cow can kneel on its forelegs first and rise on its hind legs first;
//   COCK  -(COCK + 64 side + q(amount)): a horse dozing on three legs, one hind hoof resting on its
//         toe (side 0 the near, -z, leg; 1 the far).
// A lying leg folds in two stages: over the first half of L its shin folds back under it by FOLD_BACK
// (a cow down on its knees, the upper leg still upright), over the second its upper part swings
// forward toward level by FOLD_UP (its forelegs tucked under the chest, knees forward, its hind legs
// under the belly). `folds` gives both angles.
export const LIE = 1000, COCK = 6000;
export const FOLD_UP = 1.35, FOLD_BACK = 1.5; // (rad at a full fold)
const THICK = 0.07; // (a folded leg's half thickness, of the hip's height: the body rests on it)
export const folds = L => [FOLD_UP * Math.min(1, Math.max(0, 2 * L - 1)), FOLD_BACK * Math.min(1, Math.max(0, 2 * L))];
const q = x => Math.round(Math.min(1, Math.max(0, x)) * 63);
export const lieSlot = (fore, hind) => -(LIE + 64 * q(fore) + q(hind));
export const cockSlot = (side, amount) => -(COCK + 64 * (side ? 1 : 0) + q(amount));
// How far a leg hip H high (model units, feet at 0) comes down folded by L: the fold's lowest point
// (the knee, or the hoof tucked back) less the leg's thickness rests on the ground.
export function lieDrop(H, L) {
  if (!(L > 0)) return 0;
  const [t, s] = folds(L), knee = H - 0.5 * H * Math.cos(t), foot = knee - 0.5 * H * Math.cos(t - (t + s));
  return Math.max(0, Math.min(knee, foot) - THICK * H * L);
}
// Where a leg point (x, y) of a leg with its hip at hip ([x, y], feet at y 0) is drawn folded by L:
// the shader's lieLeg, for checks.
export function lieLegPoint(hip, x, y, L, out = [0, 0]) {
  const H = Math.max(hip[1], 1e-3), [t, s] = folds(L);
  const ss = (a, b, v) => { const u = Math.min(1, Math.max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); };
  const top = 1 - ss(H * 0.8, H * 1.1, y), w = 1 - ss(H * 0.44, H * 0.56, y);
  const rot = (p, o, a) => { const c = Math.cos(a), sn = Math.sin(a), dx = p[0] - o[0], dy = p[1] - o[1]; return [o[0] + dx * c - dy * sn, o[1] + dx * sn + dy * c]; };
  const knee = rot([hip[0], H * 0.5], hip, t), p = rot(rot([x, y], hip, t * top), knee, -(t + s) * w);
  out[0] = p[0]; out[1] = p[1];
  return out;
}
