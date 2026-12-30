// The beaver's tail slap and dive, drawing only (sim/tail-slap.js, decision 0083). The tail bends in the vertex shader,
// laid over the finished pose along the resting skin, so coincident seam vertices move together. The dive is the whole
// body tipping and sinking. In the sculpt's units (beaver-sculpt.js): x forward, y up from the sole, len 367.
//
// The fly slot carries the bend, -0.3 (pressed down) to 1 (right up), in a band of its own below the bear's
// (bear-rub.js): -(SLAP + 1 + bend). At 0 the slot is the usual one and nothing moves.
import { RAISE, STRIKE, DIVE, UP } from '../../data/tail-slap.js';

export const SLAP = 8200;
export const slapSlot = bend => -(SLAP + 1 + Math.max(-0.3, Math.min(1, bend)));

const ROOT = -140, AXIS = 42, BEND = 80; // (where the bend starts, how high the tail lies, how long it takes to bend)
export const BEAVER_SLAP = `
  void beaverSlap(inout vec3 p, inout vec3 n) {
    if (aAnim.z > -${SLAP}.0) return;
    float S = uLength / 367.0, run = ${ROOT}.0 - p.x / S;
    if (run <= 0.0) return;
    float whole = 1.45 * (-aAnim.z - ${SLAP + 1}.0), t = min(run / ${BEND}.0, 1.0);
    // (eased in, so the rump runs into the tail without a crease: the angle grows as t squared (3 - 2t))
    float a = whole * t * t * (3.0 - 2.0 * t), back = 0.0, up = 0.0, arc = min(run, ${BEND}.0) / 6.0;
    for (int i = 0; i < 6; i++) { float q = (float(i) + 0.5) / 6.0 * t, b = whole * q * q * (3.0 - 2.0 * q); back += cos(b) * arc; up += sin(b) * arc; }
    back += max(0.0, run - ${BEND}.0) * cos(a); up += max(0.0, run - ${BEND}.0) * sin(a);
    float h = p.y / S - ${AXIS}.0;
    p.x = (${ROOT}.0 - (back - sin(a) * h)) * S; p.y = (${AXIS}.0 + up + cos(a) * h) * S;
    n = vec3(n.x * cos(a) + n.y * sin(a), n.y * cos(a) - n.x * sin(a), n.z);
  }
`;

const smooth = x => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
// How it is held at this moment of the errand: [tail bend, nose down in radians, how far under 0..1, or a little out of the water below 0].
export function slapHeld(s) {
  if (!s || s.phase === 'go' || s.phase === 'heed') return [0, 0, 0];
  if (s.phase === 'raise') {
    const lift = RAISE - STRIKE, down = Math.max(0, Math.min(1, (s.t - lift) / STRIKE)), bend = smooth(s.t / (lift * 0.8)) * (1 - down * down * 1.25);
    return [bend, 0.3 * Math.max(0, bend), -0.16 * Math.max(0, bend)]; // (hips up, so the whole paddle clears the water)
  }
  if (s.phase === 'dive') { // (nose first, the tail following it up and over)
    const q = Math.min(1, s.t / DIVE);
    return [(s.quiet ? 0 : -0.25) * (1 - smooth(q * 4)) + 0.55 * Math.sin(Math.PI * smooth(q)), 0.8 * Math.sin(Math.PI * Math.min(1, q * 0.85)), smooth((q - 0.12) / 0.88)];
  }
  if (s.phase === 'under') return [0, 0.36 * (1 - smooth(s.t / 0.5)), 1];
  const q = Math.min(1, s.t / UP);
  return [0, -0.3 * Math.sin(Math.PI * q), 1 - smooth(q)];
}

// A step of Actors.update, after the slope: from the errand's own clock, so it keeps pace at every speed. Cut short, it
// eases back over a third of a day.
export function slapPose(c) {
  const { a, st, mo, sc } = c, body = c.def.sprite;
  if (!mo.beaverSkin || !a.slap && !st.dive) return;
  const dA = Math.max(0, a.age - (st.slapAge ?? a.age)); st.slapAge = a.age;
  const busy = a.state === 'slap' && a.slap, d = st.dive ||= [0, 0, 0], to = slapHeld(busy ? a.slap : null);
  const most = busy && !c.returning ? dA * 12 : c.returning ? 9 : dA * 3;
  for (let k = 0; k < 3; k++) d[k] += Math.max(-most, Math.min(most, to[k] - d[k]));
  if (!busy && d.every(v => Math.abs(v) < 1e-4)) { st.dive = null; return; }
  c.poseFly = slapSlot(d[0]);
  c.posePitch -= d[1];
  c.y -= d[2] * 0.75 * body.len * sc;
}

// The water it throws up: once as the tail lands, a swirl as it goes under, another where it comes up. zoom: the
// farm view's (0.62 as the game opens); further out it is thrown wider, or it would be a few pixels.
export function slapSplash(a, st, impact, zoom) {
  const s = a.slap;
  if (!s) { st.slapWater = null; return; }
  if (s.hit && st.slapHit !== s) {
    st.slapHit = s;
    const r = st.foot * 0.62, wide = Math.max(1, Math.min(1.9, 1.7 / zoom)), x = a.x - Math.cos(st.yaw) * r, z = a.y + Math.sin(st.yaw) * r;
    impact(x, z, 2.6 * wide, 1.9, 1.5 * wide); impact(x, z, 1.6 * wide, 1.5, 0); impact(x, z, 0.8 * wide, 1, 0);
    // (a crown of fine drops along the length of the paddle, not a few big ones)
    for (const k of [-1, 0, 1]) impact(x - Math.cos(st.yaw) * r * 0.3 * k, z + Math.sin(st.yaw) * r * 0.3 * k, 0.4, 0.8, 1.15 * wide);
  }
  if (s.phase !== st.slapWater) {
    if (s.phase === 'under') impact(a.x, a.y, 0.8, 1.3, 0.5);
    else if (s.phase === 'up') impact(a.x, a.y, 0.7, 1.3, 0);
    st.slapWater = s.phase;
  }
}
