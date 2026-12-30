// A bull elk or black-tailed buck raking his antlers on a young tree (docs/ideas/2026-12-29-antler-thrash/design.md).
// Drawing only, and only the head and neck: his legs and body never move, so his hooves stay where they are.
//
// Three turns, one after the other: the skull twists about its own face (and the neck with it, less and less toward
// its base), the neck goes down, and the head goes side to side about the neck's base (st.lead, turn-bend.js). Down is a
// swing of the neck about its base and a tuck of the head at the poll (rakeTurns). The elk's is his sparring swing (elk.js
// elkMove's nod), his mane over the bend at the shoulder. The slim-necked buck showed a hump there, and arched like a
// grazer in his sculpted fold: he swings less and tucks, so his neck runs straight on from his back (Cole, 2026-12-29).
// rakePoint is the same turns for a point on the skull, for placing the plant.
//
// The head slot carries the first two in a band below the bugle's (-2 to -3): -(RAKE + down + 2 * twist step).
export const RAKE = 4, TWIST_MOST = 0.6;
const STEPS = 256;
export const rakeSlot = (down, twist) => -(RAKE + Math.min(1.2, Math.max(0, down)) + 2 * Math.round((Math.min(1, Math.max(-1, twist / TWIST_MOST)) + 1) * STEPS / 2));

// How he moves his head at a moment of the raking clock (radians): down the stem and up again with a twist each way,
// harder for a few strokes and then easier. `on`: 0 head up, 1 at it.
export function rakeAt(clock, on, out = {}) {
  const hard = 0.7 + 0.3 * Math.sin(clock * 0.31 + 0.6), s = Math.sin(clock);
  out.down = on * (0.9 + 0.09 * hard * Math.sin(clock * 2 + 0.5));
  out.twist = on * hard * (0.34 * s + 0.08 * Math.sin(clock * 2.7));
  out.lead = on * hard * (0.13 * Math.sin(clock - 0.55) + 0.03 * Math.sin(clock * 1.7 + 1));
  return out;
}

// How far ahead of his middle the stem stands, as a share of his length, by the rack he carries: it meets the front of
// the rack and the forehead there. Fitted to rakeAt (antler-thrash-check). The height on the stem where they meet, too.
export const THRASH_REACH = { elk: 0.955, mule: 1.005 }, THRASH_UP = { elk: 0.54, mule: 0.97 };

// How far the neck swings down and the head tucks, radians, at `down` 1.
export const rakeTurns = mo => mo.dip?.blacktail ? [0.62, 0.43] : [mo.head, 0];
// Where `down` carries the skull: a turn by [0] about the poll [1], [2], which goes to [3], [4].
function lowered(mo, down) {
  const [swing, tuck] = rakeTurns(mo), [bx, by] = mo.dip.base, [px, py] = mo.dip.poll, r = Math.min(1, down), c = Math.cos(-r * swing), s = Math.sin(-r * swing);
  return [-r * (swing + tuck), px, py, bx + (px - bx) * c - (py - by) * s, by + (px - bx) * s + (py - by) * c];
}
// The point on the resting skull that `down` carries to (x, y).
export function rakeRest(mo, x, y, down) {
  const [a, fx, fy, tx, ty] = lowered(mo, down), c = Math.cos(a), s = Math.sin(a), dx = x - tx, dy = y - ty;
  return [fx + dx * c + dy * s, fy + dy * c - dx * s];
}

// Where a point on the skull or rack (model units) is drawn. mo: the model's motion (its dip, its turnRig, its head).
export function rakePoint(mo, x, y, z, pose, out = [0, 0, 0]) {
  const [px, py] = mo.dip.poll, [nx, ny] = mo.faceMarks.nose, l = Math.hypot(nx - px, ny - py), ux = (nx - px) / l, uy = (ny - py) / l;
  { // about the line from poll to nose
    const c = Math.cos(pose.twist), s = Math.sin(pose.twist), dx = x - px, dy = y - py, along = (dx * ux + dy * uy) * (1 - c);
    const tx = dx * c + uy * z * s + ux * along, ty = dy * c - ux * z * s + uy * along, tz = z * c + (ux * dy - uy * dx) * s;
    x = px + tx; y = py + ty; z = tz;
  }
  {
    const [a, fx, fy, tx, ty] = lowered(mo, pose.down), c = Math.cos(a), s = Math.sin(a), dx = x - fx, dy = y - fy;
    x = tx + dx * c - dy * s; y = ty + dx * s + dy * c;
  }
  const c = Math.cos(pose.lead), s = Math.sin(pose.lead), dx = x - mo.turnRig.neck[0];
  out[0] = mo.turnRig.neck[0] + dx * c + z * s; out[1] = y; out[2] = z * c - dx * s;
  return out;
}

// In elk.js, after elkSkull: the first two turns. neck, skull: how much of the vertex hangs on each.
export const ELK_RAKE = `
  uniform vec4 uRake; // (xy: the tip of his nose at rest; zw: rakeTurns)
  bool raking() { return aAnim.w < -${RAKE - 0.5}; }
  void turnAbout(inout vec3 p, inout vec3 n, vec3 at, vec3 axis, float a) {
    float c = cos(a), s = sin(a);
    vec3 d = p - at;
    p = at + d * c + cross(axis, d) * s + axis * dot(axis, d) * (1.0 - c);
    n = n * c + cross(axis, n) * s + axis * dot(axis, n) * (1.0 - c);
  }
  void rakeHead(inout vec3 p, inout vec3 n, float neck, float skull) {
    float v = -aAnim.w - ${RAKE}.0, k = floor(v * 0.5), down = min(1.0, v - 2.0 * k), twist = (k * ${2 / STEPS} - 1.0) * ${TWIST_MOST};
    float w = max(skull, (neck + skull) * smoothstep(0.0, 1.0, dot(p.xy - uTurnNeck.xy, uTurnNeck.zw)));
    vec3 poll = vec3(uDipA.zw, 0.0), face = normalize(vec3(uRake.xy, 0.0) - poll);
    turnAbout(p, n, poll, face, twist * w);
    float tuck = -down * uRake.w * w, nod = -down * uRake.z * (neck + skull);
    p = rotZ(p, poll, tuck); n = rotZ(n, vec3(0.0), tuck);
    p = rotZ(p, vec3(uDipA.xy, 0.0), nod); n = rotZ(n, vec3(0.0), nod);
  }
`;
