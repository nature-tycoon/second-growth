// A grazer's neck dip (task: muzzles reach the ground; decision 0043). A hoofed grazer lowers its
// whole neck from its base, low in the chest in front of the withers, and turns its head back at
// the poll so the face hangs about upright with the muzzle on the grass, as horses, cattle and
// deer do; its legs stay straight. The head used to turn 0.9 rad about a pivot high in the
// shoulders, the face swung back past upright, and the muzzle stopped well above the grass (a
// pony's about 15 units up on a 30-unit pony).
//
// Each model's dip comes from its own shape, measured once when it is built (`neckDip`): the neck
// base, the poll, how far the neck swings (`turn`) and the head turns back (`tuck`) to bring the
// lowest point of the head to the ground, and a short stretch of the neck (`stretch`) only where a
// model's neck and head are too short to reach it otherwise. Short-necked animals (pigs, bison)
// need less swing. The shader (animal-material.js, uDipA/uDipB) and `dipPoint` here bend the head
// part the same way; `reachFor` picks, per frame, how far to bend so the muzzle meets the ground
// or the water surface ahead of the animal.
//
// The instance's head slot carries the dip as 3 + r (r: 0 head up, 1 the muzzle on the ground at
// its hooves' level, more to reach lower, below 0 the old nod up). Under 1.5 it is the old nod
// about the head's own pivot (fights, every animal without a dip), so sparring stances
// (SPAR_FIT, headReach) are unchanged.
import { trait } from '../../data/animal-kinds.js';

const HEAD = 8, BODY = 0, TAIL = 5;
export const DIP_SLOT = 3;           // the head slot's offset for a dip (values over 1.5)
const BASE_UP = 0.4;                 // the neck base: this far up from the chest's underside to the withers
const POLL_BACK = 0.3;               // the poll: this far back from the eye along the face, eye to nose
const FACE = -1.35;                  // the face dipped: about upright, the muzzle a little ahead of the poll (rad)
const MAX_TURN = 1.8, MAX_STRETCH = 0.45; // (stretch: of the neck's length, base to poll)
const FAR_STRETCH = 0.7, AHEAD = 0.08;  // (a short neck may stretch this far to graze this far, of the body, ahead of its forehooves)
const NECK_DOWN = -1.0;              // the neck dipped no steeper than this below level (rad): a short neck swung further curls the head back between the forelegs
export const DIP_MAX = 1.25;         // the furthest r the table reaches (water below the bank): no further, or the neck sweeps into the forelegs
export const TABLE = 25;             // table steps
export const DIP_ONE = Math.round(TABLE / DIP_MAX); // (the step where r is 1: the muzzle on level ground)
const PITCHES = [-0.5, -0.25, 0, 0.25, 0.5]; // (the body's pitch on a slope: slopePose holds it within 0.5)
export const BEND = 0.3;             // the neck curves over this much of its length from the base, then runs straight to the poll
export const HEAD_IN = [-0.45, -0.05]; // the head's turn-back blends in over this stretch of the neck behind the poll (of the neck's length)

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Where a model point (x, y) is drawn at dip r (the shader's dipBend, in model units). `body`: a
// point of the body part, whose front-top over the base goes down with the neck (the shoulders' top
// ahead of the withers is the neck's root; left standing it was a hump the mane lay over).
//   the neck   bends along an arc over its lower BEND of its length, from the base, like a real neck
//              (not a hinge): each point keeps its distance from the neck's line, so the crest and
//              mane run round the outside of the curve and the throat round the inside, and nothing
//              shears (a hinge about the low base, or pivots blended by height, swung the mane out in
//              an arc or folded it into a tent over the withers);
//   the head   turns back at the carried poll, blended in over the neck's upper part (HEAD_IN), so the
//              whole jaw turns with it (blended through the jaw, a horse's jowl bulged).
export function dipPoint(d, x, y, r, out = [0, 0], body = false) {
  const [bx, by] = d.base, ux = d.axis[0], uy = d.axis[1];
  const h = body ? 0 : ss(HEAD_IN[0], HEAD_IN[1], ((x - d.poll[0]) * d.split[0] + (y - d.poll[1]) * d.split[1]) / d.len);
  // (how much of the bend: from the withers forward; a body point by its height too, the chest below the base staying)
  const w = body ? ss(bx - d.band * 0.3, bx + d.band * 0.5, x) * ss(by, by + (d.top - by) * 0.6, y) : ss(bx - d.band, bx + d.band * 0.2, x);
  if (w <= 0) { out[0] = x; out[1] = y; return out; }
  bendAt(d, x, y, r, h, out);
  if (h > 0) {
    const o = bendAt(d, d.poll[0], d.poll[1], r, 1, [0, 0]), b = d.tuck * r * h, cb = Math.cos(b), sb = Math.sin(b);
    const dx = out[0] - o[0], dy = out[1] - o[1];
    out[0] = o[0] + dx * cb - dy * sb; out[1] = o[1] + dx * sb + dy * cb;
  }
  out[0] = x + (out[0] - x) * w; out[1] = y + (out[1] - y) * w;
  return out;
}
// The neck's bend alone: s along the neck from the base (stretched), v off its line; the line curves
// down by turn * r over BEND of the neck, then runs straight.
function bendAt(d, x, y, r, h, out) {
  const [bx, by] = d.base, ux = d.axis[0], uy = d.axis[1], nx = -uy, ny = ux;
  let s = (x - bx) * ux + (y - by) * uy; const v = (x - bx) * nx + (y - by) * ny;
  if (s > 0) s += d.stretch * d.len * r * Math.max(h, Math.min(1, s / d.len));
  const lb = BEND * d.len, A = d.turn * r, k = A / lb, sb = Math.min(Math.max(s, 0), lb), q = k * sb;
  const along = Math.abs(k) > 1e-6 ? Math.sin(q) / k : sb, down = Math.abs(k) > 1e-6 ? (1 - Math.cos(q)) / k : 0;
  const tx = ux * Math.cos(q) - nx * Math.sin(q), ty = uy * Math.cos(q) - ny * Math.sin(q); // (the line's direction there)
  const mx = nx * Math.cos(q) + ux * Math.sin(q), my = ny * Math.cos(q) + uy * Math.sin(q); // (and off it, crest side)
  const rest = s - sb; // (beyond the bend straight on; behind the base, as it was)
  out[0] = bx + ux * along - nx * down + tx * rest + mx * v;
  out[1] = by + uy * along - ny * down + ty * rest + my * v;
  return out;
}

// The lowest point of the head at dip r: [x, y].
function lowest(d, pts, r) {
  let lx = 0, ly = Infinity; const o = [0, 0];
  for (let k = 0; k < pts.length; k += 2) { dipPoint(d, pts[k], pts[k + 1], r, o); if (o[1] < ly) { ly = o[1]; lx = o[0]; } }
  return [lx, ly];
}

// Measures a built model's dip, or null when it has none (not a grazer, a trunk to graze with, or
// no head part). `geo` is the usual model's geometry, `eye` its eye (m.eyeAt).
export function neckDip(def, geo, eye, len) {
  if (trait(def, 'idleEat') !== 'graze' || trait(def, 'neckDip') === false || !eye) return null;
  const pos = geo.attributes.position, part = geo.attributes.aPart, piv = geo.attributes.aPivot;
  let ground = Infinity, px = null, nose = null, hoof = -Infinity;
  const head = [];
  for (let i = 0; i < pos.count; i++) {
    const p = part.getX(i), x = pos.getX(i), y = pos.getY(i);
    if (p === HEAD) {
      px ??= piv.getX(i); head.push(x, y);
      if (Math.abs(pos.getZ(i)) < len * 0.03 && y < eye[1] && (!nose || x > nose[0])) nose = [x, y]; // (the nose: the furthest forward on the midline below the eye, not a horn tip)
    } else if (p !== TAIL) ground = Math.min(ground, y);
  }
  for (let i = 0; i < pos.count; i++) { const p = part.getX(i); if ((p === 1 || p === 2) && pos.getY(i) < ground + len * 0.05) hoof = Math.max(hoof, pos.getX(i)); }
  if (px == null || !nose) return null;
  let top = -Infinity, bot = Infinity;
  for (let i = 0; i < pos.count; i++) if (part.getX(i) === BODY && Math.abs(pos.getX(i) - px) < len * 0.04) { top = Math.max(top, pos.getY(i)); bot = Math.min(bot, pos.getY(i)); }
  if (!Number.isFinite(top)) return null;
  const base = [px, bot + BASE_UP * (top - bot)];
  const poll = [eye[0] - POLL_BACK * (nose[0] - eye[0]), eye[1] - POLL_BACK * (nose[1] - eye[1])];
  const L = Math.hypot(poll[0] - base[0], poll[1] - base[1]);
  if (!(L > 1e-6)) return null;
  const face0 = Math.atan2(nose[1] - eye[1], nose[0] - eye[0]);
  const axis = [(poll[0] - base[0]) / L, (poll[1] - base[1]) / L], fl = Math.hypot(nose[0] - eye[0], nose[1] - eye[1]);
  const sx = axis[0] + (nose[0] - eye[0]) / fl, sy = axis[1] + (nose[1] - eye[1]) / fl, sl = Math.hypot(sx, sy) || 1;
  const d = { base, poll, top, len: L, axis, split: [sx / sl, sy / sl], band: len * 0.12, turn: 0, tuck: 0, stretch: 0, ground };
  const reach = (turn, stretch) => { d.turn = turn; d.tuck = Math.max(0, FACE - face0 + turn); d.stretch = stretch; return lowest(d, head, 1)[1] - ground; };
  // the least swing that brings the head to the ground, a stretch of the neck only if the swing can't;
  // if the muzzle then lands back by the forehooves (a short neck, a big head: the bison), less swing
  // and more stretch, so it grazes in front of its feet
  const solve = (maxTurn, maxStretch) => {
    let stretch = 0;
    while (reach(maxTurn, stretch) > 0 && stretch < maxStretch) stretch = Math.min(maxStretch, stretch + 0.02);
    let lo = 0, hi = maxTurn;
    if (reach(0, stretch) <= 0) hi = 0;
    else if (reach(hi, stretch) > 0) lo = hi;
    else for (let k = 0; k < 28; k++) { const m = (lo + hi) / 2; if (reach(m, stretch) > 0) lo = m; else hi = m; }
    const [lx, ly] = lowest(d, head, 1);
    return ly - ground < len * 0.005 && lx > hoof + AHEAD * len;
  };
  const top0 = Math.min(MAX_TURN, Math.atan2(axis[1], axis[0]) - NECK_DOWN);
  if (!solve(top0, MAX_STRETCH)) {
    let cap = top0;
    while (cap > 0.5 && !solve(cap, FAR_STRETCH)) cap -= 0.05;
    if (cap <= 0.5) solve(top0, MAX_STRETCH); // (no better: as it was)
  }
  // by r (0 to DIP_MAX), for reachFor: the lowest point, and the lowest drawn height over the ground with
  // the body pitched each of PITCHES (nose down on a slope, the snout tip can go lower than the chin)
  d.table = []; d.lows = [];
  const o = [0, 0], sp = PITCHES.map(Math.sin), cp = PITCHES.map(Math.cos);
  for (let k = 0; k <= TABLE; k++) {
    const r = DIP_MAX * k / TABLE, hs = PITCHES.map(() => Infinity);
    let lx = 0, ly = Infinity;
    for (let j = 0; j < head.length; j += 2) {
      dipPoint(d, head[j], head[j + 1], r, o);
      if (o[1] < ly) { ly = o[1]; lx = o[0]; }
      for (let q = 0; q < hs.length; q++) hs[q] = Math.min(hs[q], o[0] * sp[q] + (o[1] - ground) * cp[q]);
    }
    d.table.push([lx, ly]); d.lows.push(hs);
  }
  d.face0 = face0;
  return d;
}

// The head's aim (st.graze: 0 up, 1 down, eating-pose.js) to a share of the full dip, eased so a shrub
// browse (about 0.25) stays near its old raised pose and a grazer's chew (0.88 to 1) lifts the muzzle
// only a little off the grass.
export const dipRamp = g => Math.min(1, Math.max(0, g) / 0.94) ** 1.3;

// How far to dip (r) so the muzzle meets `target`: the height, in model units above the model's
// ground, that the muzzle should reach, with the body pitched `pitch` (nose up positive).
export function reachFor(d, target, pitch) {
  const n = d.lows.length - 1, f = (Math.min(PITCHES.at(-1), Math.max(PITCHES[0], pitch)) - PITCHES[0]) / (PITCHES[1] - PITCHES[0]);
  const q = Math.min(PITCHES.length - 2, Math.floor(f)), u = f - q;
  // drawn height of the lowest point at table step k, over the model's ground, at this pitch
  const at = k => d.lows[k][q] * (1 - u) + d.lows[k][q + 1] * u;
  // (the first step down to the target; the lowest step when it can't get there)
  let best = 0, bestH = at(0);
  if (bestH <= target) return 0;
  for (let k = 1; k <= n; k++) {
    const h = at(k);
    if (h <= target) { const h0 = at(k - 1), g = (h0 - target) / Math.max(1e-6, h0 - h); return DIP_MAX * (k - 1 + g) / n; }
    if (h < bestH) { bestH = h; best = k; }
  }
  return DIP_MAX * best / n;
}
