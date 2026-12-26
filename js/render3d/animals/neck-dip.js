// A grazer's neck dip (decision 0043): one neck for every hoofed grazer, measured from each model's
// own shape. A real grazer swings its whole neck down from its base in front of the withers, keeps
// its head rigid with the face about upright, lowers its forehand a little (the chest hangs in a
// sling of muscle between the shoulder blades: the forelegs flex and splay a touch), and puts its
// muzzle on the grass a little ahead of its forefeet. Three pieces do that here, the same in the
// shader (animal-material.js dipBend, dipLeg) and in `dipPoint`:
//
//   the neck      bends along an arc over its lower BEND of its length from the base (a bend, not a
//                 hinge: the crest and mane stay on the outside of the curve), then runs straight to
//                 the poll; only its last stretch behind the poll (HEAD_IN) turns with the head, as the
//                 throat does at the jaw;
//   the skull     every piece built on it (the head itself, ears, eyes, forelock, antlers and horns:
//                 model-core SKULL_Z) is carried by the poll and turned with the head as one rigid
//                 piece, so a rack or horns never stretch or skew whatever the dip;
//   the forehand  the body, neck, head and tail turn nose down about the hind hips by `pitch` (most a
//                 few degrees), and the forelegs flex at the knee so their hooves stay put.
//
// `neckDip` measures each model once when it is built: the neck base, the poll, how far the neck
// swings (`turn`, never steeper than NECK_DOWN), how far the head turns at the poll to hang upright
// (`tuck`), and how much the forehand drops (`pitch`) so the muzzle reaches the ground ahead of the
// forefeet; a short neck stretch (`stretch`, at most MAX_STRETCH) only for a model whose neck still
// can't reach. `reachFor` picks, per frame, how far to dip (r) so the muzzle meets the ground or the
// water surface under it.
//
// The instance's head slot carries the dip as 3 + r (r: 0 head up, 1 the muzzle on the ground at
// its hooves' level, more to reach lower, below 0 the old nod up). Under 1.5 it is the old nod
// about the head's own pivot (fights, every animal without a dip), so sparring stances
// (SPAR_FIT, headReach) are unchanged.
import { trait } from '../../data/animal-kinds.js';
import { SKULL_Z } from './model-core.js';

const HEAD = 8, BODY = 0, TAIL = 5;
export const DIP_SLOT = 3;           // the head slot's offset for a dip (values over 1.5)
const BASE_UP = 0.4;                 // the neck base: this far up from the chest's underside to the withers
const POLL_BACK = 0.3;               // the poll: this far back from the eye along the face, eye to nose
const FACE = -1.35;                  // the face dipped: about upright, the muzzle a little ahead of the poll (rad)
const MAX_TURN = 2.1;                // the neck's swing at most (rad)
const NECK_DOWN = -1.15;             // the neck dipped no steeper than this below level (rad): steeper, the head curls back between the forelegs
const PITCH_EASY = 0.07;             // the forehand lowered this far before the neck stretches (rad, at r 1: the forelegs flex a little)
export const MAX_STRETCH = 0.25;     // the neck stretched at most this share of its length, only when swing and forehand can't reach
export const PITCH_MAX = 0.12;       // the forehand lowered at most this far, nose down about the hind hips, for a neck that still can't reach (rad, at r 1)
const AHEAD = 0.05;                  // the muzzle at least this far (of the body) ahead of the forehooves
export const DIP_STRIDE = 0.45;     // the drawn stride shortens by this much at r 1 and the steps quicken to match, hooves never skate (shader uDipD.w, actors-ground gait)
export const SPLAY = 0.05;           // the forelegs splayed this far apart at r 1 (rad each)
export const DIP_MAX = 1.25;         // the furthest r the table reaches (water below the bank): no further, or the neck sweeps into the forelegs
export const TABLE = 25;             // table steps
const NODS = 10;                     // nod-up table steps (r 0 to -1)
export const DIP_ONE = Math.round(TABLE / DIP_MAX); // (the step where r is 1: the muzzle on level ground)
const PITCHES = [-0.5, -0.25, 0, 0.25, 0.5]; // (the body's pitch on a slope: slopePose holds it within 0.5)
export const BEND = 0.3;             // the neck curves over this much of its length from the base, then runs straight to the poll
export const HEAD_IN = [-0.25, 0.0]; // the neck's last stretch behind the poll turns with the head (of the neck's length)

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Where a model point (x, y) is drawn at dip r (the shader's dipBend, in model units). `body`: a
// point of the body part, whose front-top over the base goes down with the neck (the shoulders' top
// ahead of the withers is the neck's root; left standing it was a hump the mane lay over). `skull`: a
// point on the skull (SKULL_Z), carried rigidly. Every point then turns with the forehand.
export function dipPoint(d, x, y, r, out = [0, 0], body = false, skull = false) {
  if (d.blacktail) {
    const u=d.blacktail, t=Math.min(1,r), a=-.8901179*t, dx=x-415*u, dy=y-696*u;
    out[0]=(415+90*t+112*Math.sin(Math.PI*t))*u+dx*Math.cos(a)-dy*Math.sin(a);
    out[1]=(696+d.drop*t-240*Math.max(0,r-1))*u+dy*Math.cos(a)+dx*Math.sin(a);
    return out;
  }
  // The short, thick ruff folds inside a circular arc. Slide the poll
  // forward as it descends, carrying the skull rigidly beyond the ruff.
  if (d.coyoteSkin) {
    const L = d.len, u = (x - d.base[0]) / L, v = (y - d.base[1]) / L;
    const w = skull ? 1 : ss(-.417, .176, u) * ss(-.201, .27, v - .059 * u);
    const slide = skull ? .06 : .06 + .128 * (v + .067) * (1 - ss(.283, .46, u));
    const down = skull ? 1 : ss(-.175, .522, u - .606 * (1 - ss(-.157, .517, v)) + .242 * ss(.416, .654, v));
    const a = (d.turn - d.tuck) * r, c = Math.cos(a), s = Math.sin(a);
    const dx = x - d.poll[0], dy = y - d.poll[1];
    out[0] = x + w * (slide * L * r + (c - 1) * dx + s * dy);
    out[1] = y + down * (-.82 * L * d.turn * r - s * dx + (c - 1) * dy);
    const crest = skull ? 0 : ss(.09, .566, v) * ss(-.235, .202, u) * (1 - ss(.202, .393, u));
    const lift = 4 * r * Math.max(0, 1 - r); // (passing over the back of the skull, not through it)
    out[0] += (.244 * r - .061 * lift) * L * crest;
    out[1] += (.188 * r + .084 * lift) * L * crest;
    return forehand(d, r, out);
  }
  if (d.foldUnit) {
    // Rigid face of the authored crouch, shared with springDip in the shader.
    const u = d.foldUnit, t = Math.min(1,r), angle = -0.75049158*t;
    const dx = x-28*u, dy = y-40*u;
    out[0] = 28*u + dx*Math.cos(angle) - dy*Math.sin(angle);
    out[1] = (40-29.1*t-15*Math.max(0,r-1))*u + dy*Math.cos(angle) + dx*Math.sin(angle);
    return out;
  }
  if (skull) { // (rigid: carried by the poll and turned with the head as one)
    const o = bendAt(d, d.poll[0], d.poll[1], r, 1, out), a = (d.tuck - d.turn) * r, c = Math.cos(a), sn = Math.sin(a);
    const dx = x - d.poll[0], dy = y - d.poll[1], ox = o[0], oy = o[1];
    out[0] = ox + dx * c - dy * sn; out[1] = oy + dx * sn + dy * c;
    return forehand(d, r, out);
  }
  const [bx, by] = d.base;
  const h = body ? 0 : ss(HEAD_IN[0], HEAD_IN[1], ((x - d.poll[0]) * d.split[0] + (y - d.poll[1]) * d.split[1]) / d.len);
  // (how much of the bend: from the withers forward; a body point by its height too, the chest below the base staying)
  const w = body ? ss(bx - d.band * 0.3, bx + d.band * 0.5, x) * ss(by, by + (d.top - by) * 0.6, y) : ss(bx - d.band, bx + d.band * 0.2, x);
  if (w <= 0) { out[0] = x; out[1] = y; return forehand(d, r, out); }
  bendAt(d, x, y, r, h, out);
  if (h > 0) {
    const o = bendAt(d, d.poll[0], d.poll[1], r, 1, [0, 0]), b = d.tuck * r * h, cb = Math.cos(b), sb = Math.sin(b);
    const dx = out[0] - o[0], dy = out[1] - o[1];
    out[0] = o[0] + dx * cb - dy * sb; out[1] = o[1] + dx * sb + dy * cb;
  }
  out[0] = x + (out[0] - x) * w; out[1] = y + (out[1] - y) * w;
  return forehand(d, r, out);
}
// The forehand lowered: the point turned nose down about the hind hips by pitch * r.
function forehand(d, r, out) {
  const a = -d.pitch * r;
  if (!a) return out;
  const c = Math.cos(a), s = Math.sin(a), dx = out[0] - d.hip[0], dy = out[1] - d.hip[1];
  out[0] = d.hip[0] + dx * c - dy * s; out[1] = d.hip[1] + dx * s + dy * c;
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

// Where a foreleg's hip goes at dip r ([dx, dy], the shader's hipTo): down with the forehand; the leg
// flexes by -dy (dipFold) so its hoof stays put.
export function foreDrop(d, hip, r, out = [0, 0]) {
  const a = -d.pitch * r, c = Math.cos(a), s = Math.sin(a), dx = hip[0] - d.hip[0], dy = hip[1] - d.hip[1];
  out[0] = d.hip[0] + dx * c - dy * s - hip[0]; out[1] = d.hip[1] + dx * s + dy * c - hip[1];
  return out;
}

// The lowest point of the head at dip r: [x, y]. pts: x, y, on the skull (1 or 0), in threes.
function lowest(d, pts, r) {
  let lx = 0, ly = Infinity; const o = [0, 0];
  for (let k = 0; k < pts.length; k += 3) { dipPoint(d, pts[k], pts[k + 1], r, o, false, pts[k + 2] > 0); if (o[1] < ly) { ly = o[1]; lx = o[0]; } }
  return [lx, ly];
}

// Measures a built model's dip, or null when it has none (not a grazer, a trunk to graze with, or
// no head part). `geo` is the usual model's geometry, `eye` its eye (m.eyeAt).
// A hunter that bends to drink (trait drinkPose: cats, dogs, bears) has one too, used only while it drinks
// (actors-ground.js headPose).
export function neckDip(def, geo, eye, len, headTurn = 0.9) {
  if (trait(def, 'idleEat') !== 'graze' && !trait(def, 'drinkPose') || trait(def, 'neckDip') === false || !eye) return null;
  const pos = geo.attributes.position, part = geo.attributes.aPart, piv = geo.attributes.aPivot;
  let ground = Infinity, px = null, py = null, nose = null, hoof = -Infinity, hind = null, fore = null;
  const head = [];
  for (let i = 0; i < pos.count; i++) {
    const p = part.getX(i), x = pos.getX(i), y = pos.getY(i);
    if (p === HEAD) {
      px ??= piv.getX(i); py ??= piv.getY(i); head.push(x, y, piv.getZ(i) > SKULL_Z / 2 ? 1 : 0); // (x, y, on the skull; as the shader reads it)
      if (Math.abs(pos.getZ(i)) < len * 0.03 && y < eye[1] && (!nose || x > nose[0])) nose = [x, y]; // (the nose: the furthest forward on the midline below the eye, not a horn tip)
    } else if (p !== TAIL) ground = Math.min(ground, y);
    if (p === 3 || p === 4) hind ??= [piv.getX(i), piv.getY(i)];
    if (p === 1 || p === 2) fore ??= [piv.getX(i), piv.getY(i)];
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
  // (the forehand turns about the hind hips; no legs (a model without them), about the body's back end at the base's height)
  const hip = hind ?? [-len * 0.4, base[1]];
  const d = { base, poll, top, len: L, axis, split: [sx / sl, sy / sl], band: len * 0.12, turn: 0, tuck: 0, stretch: 0, pitch: 0, hip, fore: fore ?? [base[0], base[1]], ground };
  if (geo.userData.coyoteLevel) d.coyoteSkin = true;
  const set = (turn, pitch, stretch) => { d.turn = turn; d.pitch = pitch; d.tuck = Math.max(0, FACE - face0 + turn + pitch); d.stretch = stretch; };
  const reach = (turn, pitch, stretch) => { set(turn, pitch, stretch); return lowest(d, head, 1)[1] - ground; };
  // The least that brings the muzzle to the ground ahead of the forefeet, in this order: swing the
  // neck (up to its limit), lower the forehand (to PITCH_EASY), stretch the neck a little (to
  // MAX_STRETCH), and lower the forehand further (to PITCH_MAX). For each, the least swing that reaches.
  const maxTurn = Math.min(MAX_TURN, Math.atan2(axis[1], axis[0]) - NECK_DOWN);
  const tryAt = (pitch, stretch) => {
    if (reach(maxTurn, pitch, stretch) > 0) return false;
    let lo = 0, hi = maxTurn;
    if (reach(0, pitch, stretch) <= 0) hi = 0;
    else for (let k = 0; k < 28; k++) { const m = (lo + hi) / 2; if (reach(m, pitch, stretch) > 0) lo = m; else hi = m; }
    reach(hi, pitch, stretch);
    first ??= [hi, pitch, stretch];
    return lowest(d, head, 1)[0] > hoof + AHEAD * len;
  };
  let done = false, first = null;
  const steps = [];
  for (let p = 0; p <= PITCH_EASY + 1e-9; p += 0.01) steps.push([p, 0]);
  for (let st = 0.02; st <= MAX_STRETCH + 1e-9; st += 0.02) steps.push([PITCH_EASY, st]);
  for (let p = PITCH_EASY + 0.01; p <= PITCH_MAX + 1e-9; p += 0.01) steps.push([p, MAX_STRETCH]);
  if (geo.userData.foldUnit) {
    d.blacktail=geo.userData.foldUnit;
    d.drop=geo.userData.elkStage==='btcow'?-551.31:-545.34;
    done=true;
  } else if (geo.userData.bobcatLevel) { d.foldUnit = len/52; done = true; }
  else for (const [p, st] of d.coyoteSkin ? [[.16,0]] : steps) if ((done = tryAt(p, st))) break;
  // (no muzzle ahead of the forefeet: the first that reached the ground, a short neck grazing at its
  // hooves; none reached: as far as it goes, and reachFor takes the lowest it gets)
  if (!done) set(...(first ?? [maxTurn, PITCH_MAX, MAX_STRETCH]));
  // by r (0 to DIP_MAX), for reachFor: the lowest point, and the lowest drawn height over the ground with
  // the body pitched each of PITCHES (nose down on a slope, the snout tip can go lower than the chin)
  d.table = []; d.lows = [];
  const o = [0, 0], sp = PITCHES.map(Math.sin), cp = PITCHES.map(Math.cos);
  for (let k = 0; k <= TABLE; k++) {
    const r = DIP_MAX * k / TABLE, hs = PITCHES.map(() => Infinity);
    let lx = 0, ly = Infinity;
    for (let j = 0; j < head.length; j += 3) {
      dipPoint(d, head[j], head[j + 1], r, o, false, head[j + 2] > 0);
      if (o[1] < ly) { ly = o[1]; lx = o[0]; }
      for (let q = 0; q < hs.length; q++) hs[q] = Math.min(hs[q], o[0] * sp[q] + (o[1] - ground) * cp[q]);
    }
    d.table.push([lx, ly]); d.lows.push(hs);
  }
  // the head nodded up instead (the old nod about the head's pivot, the shader's: skull points turned
  // whole, the neck faded in from behind the pivot), r from 0 to -1, for a grazer on its knees whose
  // muzzle would go into the ground with the head as it is (reachFor's nod: actors-ground.js liePose)
  d.nods = [];
  for (let k = 0; k <= NODS; k++) {
    const hs = PITCHES.map(() => Infinity);
    for (let j = 0; j < head.length; j += 3) {
      const x = head[j], y = head[j + 1], a = k / NODS * headTurn * (head[j + 2] > 0 ? 1 : ss(px - len * 0.12, px + len * 0.02, x));
      const c = Math.cos(a), sn = Math.sin(a), ox = px + (x - px) * c - (y - py) * sn, oy = py + (x - px) * sn + (y - py) * c;
      for (let q = 0; q < hs.length; q++) hs[q] = Math.min(hs[q], ox * sp[q] + (oy - ground) * cp[q]);
    }
    d.nods.push(hs);
  }
  if (d.blacktail) {
    const inset=k=>44*d.blacktail*Math.min(1,DIP_MAX*k/TABLE)**2;
    d.crop={...d, table:d.table.map(([x,y],k)=>[x-inset(k),y]),
      lows:d.lows.map((row,k)=>row.map((h,q)=>h-inset(k)*sp[q]))};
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
export function reachFor(d, target, pitch, nod = false) {
  const n = d.lows.length - 1, f = (Math.min(PITCHES.at(-1), Math.max(PITCHES[0], pitch)) - PITCHES[0]) / (PITCHES[1] - PITCHES[0]);
  const q = Math.min(PITCHES.length - 2, Math.floor(f)), u = f - q;
  // drawn height of the lowest point at table step k, over the model's ground, at this pitch
  const at = k => d.lows[k][q] * (1 - u) + d.lows[k][q + 1] * u;
  // (the first step down to the target; the lowest step when it can't get there)
  let best = 0, bestH = at(0);
  if (bestH <= target) {
    // (nod: with the head as it is the muzzle is already below its target, a grazer on its knees: lift
    // the head (r below 0, the old nod up) until it's there)
    if (!nod || bestH > target - 1e-6) return 0;
    const up = k => d.nods[k][q] * (1 - u) + d.nods[k][q + 1] * u;
    for (let k = 1; k <= NODS; k++) { const h = up(k); if (h >= target) { const h0 = up(k - 1); return -(k - 1 + (target - h0) / Math.max(1e-6, h - h0)) / NODS; } }
    return -1;
  }
  for (let k = 1; k <= n; k++) {
    const h = at(k);
    if (h <= target) { const h0 = at(k - 1), g = (h0 - target) / Math.max(1e-6, h0 - h); return DIP_MAX * (k - 1 + g) / n; }
    if (h < bestH) { bestH = h; best = k; }
  }
  return DIP_MAX * best / n;
}

// A foreleg point (x, y) flexed by drop, its hip at hip (feet at y 0): the shader's dipFold, for checks.
export function dipFold(hip, x, y, drop, out = [0, 0], elbowBack = false) {
  const H = Math.max(hip[1], 1e-3), a = (elbowBack ? -1 : 1) * Math.sqrt(Math.max(0, drop / H) / 0.607), b = Math.asin(Math.min(1, Math.max(-1, 1.4286 * Math.sin(a))));
  const top = 1 - ss(H * 0.8, H * 1.1, y), w = 1 - ss(H * 0.4, H * 0.6, y), wp = 1 - ss(H * 0.1, H * 0.2, y);
  const rot = (p, o, t) => { const c = Math.cos(t), s = Math.sin(t), dx = p[0] - o[0], dy = p[1] - o[1]; return [o[0] + dx * c - dy * s, o[1] + dx * s + dy * c]; };
  const knee = rot([hip[0], H * 0.5], hip, a), ankle = rot(rot([hip[0], H * 0.15], hip, a), knee, -(a + b));
  const p = rot(rot(rot([x, y], hip, a * top), knee, -(a + b) * w), ankle, b * wp);
  out[0] = p[0]; out[1] = p[1];
  return out;
}
