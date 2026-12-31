// Drawing a turtle on its log (sim/turtle-bask.js, decision 0088). Its height and tilt come from what is under it where
// it is now, the log's own top (data/bask.js) or the water beside it, and not from a clock: so the climb, the rest and
// the slip are one unbroken surface at any speed of play, and it lies on the log that is drawn.
import { logTop, onLog, LOG_WIDE, LOG_LONG } from '../data/bask.js';
import { baskSlot } from './animals/bask-pose.js';

// In the sculpt's units (pond-turtle.js): where its fore and hind feet stand, how high its belly clears them, how much
// of that it settles by, lying down, and the points along its belly that mustn't go into the wood.
const FORE = 4.6, HIND = -3, BELLY = 1.2, SETTLE = 1.15, UNDERSIDE = [-3.5, -2, -0.5, 1, 2.5, 4], TOES = [3.6, 4.6, 5.8], APART = [-4, -1.6, 1.6, 4];
const LAY = 0.8, LIFT = 0.2, DROP = 0.22, LOW = 3.2; // days: to settle; to gather itself to go; to fall in if the log goes. Units: how low it swims off
const smooth = t => { const x = Math.max(0, Math.min(1, t)); return x * x * (3 - 2 * x); };
const p = [0, 0];

// Right after drawnHeight, which has it afloat, or standing on the ground: c.y becomes where it really is.
export function baskHeight(c) {
  const { a, st, mo, sc } = c, b = a.state === 'bask' ? a.bask : null;
  c.perched = null;
  if (!b && !st.perch) return;
  const s = st.perch ||= { up: 0, pitch: 0, lay: 0, age: a.age, on: false }, dA = Math.max(0, Math.min(1, a.age - s.age)), base = c.y;
  s.age = a.age;
  s.on = !!b && (b.phase === 'climb' || b.phase === 'rest' || b.phase === 'slip');
  s.lay = b?.phase === 'rest' && b.slipAt == null && b.T - b.t > LIFT ? c.returning ? 1 : Math.min(1, s.lay + dA / LAY) : Math.max(0, s.lay - dA / LIFT);
  if (s.on) {
    const at = b.at, yaw = c.returning ? -a.heading : st.yaw, cy = Math.cos(yaw), sy = -Math.sin(yaw), sink = SETTLE * sc * smooth(s.lay);
    const spot = x => onLog(at, a.x + cy * x * sc, a.y + sy * x * sc, p);
    // what a foot finds: the log's top, easing down to the water (or the bank) over its side and ends
    const foot = x => {
      const [u, v] = spot(x), on = smooth((0.2 - Math.abs(v)) / 0.115) * smooth((LOG_LONG + 0.1 - Math.abs(u)) / 0.1);
      return on ? base + Math.max(0, at.y + logTop(u, v) * at.tall - base) * on : base;
    };
    const f = foot(FORE), h = foot(HIND), run = (FORE - HIND) * sc, tan = (f - h) / run;
    let y = h - tan * HIND * sc - sink;
    // Over the log's shoulder its belly slides on the wood, and its forefeet keep out of it till they ease out to the
    // sides. (Less and less toward the log's edge, or it dropped off the side in one frame.)
    let lift = 0;
    const clear = (x, z, low) => {
      onLog(at, a.x + (cy * x - sy * z) * sc, a.y + (sy * x + cy * z) * sc, p);
      const [u, v] = p, in1 = Math.min(LOG_WIDE - Math.abs(v), LOG_LONG - Math.abs(u));
      if (in1 > 0) lift = Math.max(lift, (at.y + logTop(u, v) * at.tall - low - tan * x * sc - y) * smooth(in1 / 0.04));
    };
    for (const x of UNDERSIDE) clear(x, 0, BELLY * sc);
    for (const x of TOES) for (const z of APART) clear(x, z, sink);
    y += lift;
    s.up = y - base; s.pitch = Math.atan(tan);
  } else {
    // off it: down to the water it floats in, or lower, frightened; and up again after
    const room = Math.max(0, base - c.ground), want = b?.phase === 'under' ? -Math.min(room, LOW * sc) : 0, k = Math.min(1, dA / DROP);
    s.up += (want - s.up) * (c.returning ? 1 : k); s.pitch *= c.returning ? 0 : 1 - k;
    if (!b && !s.lay && Math.abs(s.up) < 1e-4 && Math.abs(s.pitch) < 1e-3) { c.perched = null; s.up = s.pitch = 0; if (!s.wet) st.perch = null; return; }
  }
  c.y = base + s.up; c.perched = s;
  if (s.on || s.up > 0.02) c.afloat = false; // (its legs walk it up, rather than row)
}

// After the ground's slope has had its say, which is the pond's bed here.
export function baskPose(c) {
  const s = c.perched;
  if (!s) return;
  if (s.on || s.up > 0.02) { c.posePitch -= c.st.slope || 0; c.st.slope = 0; }
  c.posePitch += s.pitch;
  if (s.lay > 0) c.poseFly = baskSlot(smooth(s.lay));
}

// Into the water: a plop, bigger in a hurry. (impact: scene.js updateTrails)
export function baskSplash(a, st, impact, zoom) {
  const s = st.perch;
  if (!s) return;
  const b = a.state === 'bask' ? a.bask : null, dry = !!b && b.phase !== 'line' && b.phase !== 'under';
  if (s.wet && !dry) {
    const hard = b?.phase === 'under', wide = Math.max(1, Math.min(1.7, 1.5 / zoom));
    impact(a.x, a.y, (hard ? 0.75 : 0.45) * wide, 1.3, hard ? 0.55 * wide : 0.2);
    impact(a.x, a.y, 0.4 * wide, 0.9, 0);
  }
  s.wet = dry;
}
