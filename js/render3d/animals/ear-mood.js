// Ears by mood, drawing only (decision 0043, ears): a mammal's ears show what it's doing. Up and
// turned to the front when it's alert, staring at what alarmed it (it faces that already, facePoint);
// laid back when it runs or fights; relaxed a little back and out, flicking now and then, while it
// grazes or rests; pressed flat along the back when a freezer (trait `freezes`) sits still under a
// hunter's eye. A stalking or hunting hunter pricks its ears at its prey. Every kind with a pinna ear
// (model-core pinna) moves them; trait `earMood` scales how far (small round ears move little).
//
// The pose is three angles (rad) the shader's earTurn reads from the instance's aEar: back (+ laid
// back, - pricked up and forward), turn (+ the hollow to the front, - out and back) and swivel (one ear
// turned back on its own: + the right one, - the left). Eased here (st.ear), never read by the
// simulation. The shader turns each ear about its own root before the head nods or dips, so ears always
// ride the skull (ear-ride-check), and holds the tip between EAR_FWD ahead of upright and EAR_BACK
// behind it (just above level), so a laid-back ear never goes down into the neck.
import { trait } from '../../data/animal-kinds.js';
// (resting as sim/lying-rest.js has it; model code may not import sim, render-boundaries-check)
const resting = a => a.state === 'idle' && !!a.restPose && a.restUntil > a.age;

export const EAR_BACK = 1.45, EAR_FWD = 0.3;
export const EAR_POSES = {
  flat: [1.6, -0.5],     // pressed along the back: a freezing rabbit or hare
  run: [0.85, -0.45],    // laid back, the hollows turned back toward what it runs from
  fight: [0.9, -0.3],    // pinned back sparring, or an angry hunter at the kill
  alert: [-0.45, 0.55],  // pricked up and forward at what alarmed it
  hunt: [-0.2, 0.45],    // a hunter's ears on its prey
  graze: [0.35, -0.2],   // relaxed, a little back and out
  rest: [0.25, -0.15],
  calm: [0, 0],
};
const EASE = 1.5; // (of the frame's k: ears move quickly, about a tenth of a second)

// The mood its ears show now (a key of EAR_POSES), from the animal and how it's drawn.
export function earMood(a, def, st, moving, fight = null) {
  if (a.state === 'idle' && a.alertT > 0 && trait(def, 'freezes')) return 'flat';
  if (a.state === 'flee' || moving && (a.run || 1) > 1.3 && a.state !== 'hunt') return 'run';
  if (a.state === 'spar' || a.state === 'thrash' || fight) return 'fight';
  if (a.state === 'hunt') return 'hunt';
  if (a.alertT > 0) return 'alert';
  if (st.graze > 0.5 || a.state === 'forage' || a.state === 'feed') return 'graze';
  if (resting(a)) return 'rest';
  return 'calm';
}

// Each frame, for an animal whose model has movable ears (mo.ears): c.ear, the three angles to draw.
export function earPose(c, time) {
  const { a, def, st, mo, k, moving } = c;
  if (!mo.ears) { c.ear = null; return; }
  const amp = trait(def, 'earMood') ?? 1;
  const mood = earMood(a, def, st, moving, c.fight), [b, t] = EAR_POSES[mood];
  // (relaxed or grazing, one ear flicks back now and then, at a fly or a sound: a few times a minute,
  // each ear on its own clock)
  const calm = mood === 'graze' || mood === 'rest' || mood === 'calm';
  const f = calm ? Math.max(0, Math.sin(time * 0.9 + a.id * 2.7)) ** 12 : 0, side = Math.sin(time * 0.45 + a.id) > 0 ? 1 : -1;
  const e = st.ear ??= [0, 0, 0], q = Math.min(1, k * EASE);
  e[0] += (b * amp - e[0]) * q; e[1] += (t * amp - e[1]) * q; e[2] += (f * 0.9 * side * amp - e[2]) * Math.min(1, k * EASE * 2);
  c.ear = e;
}

// Where an ear point p goes in pose [back, turn, swivel] (the shader's earTurn, for checks: change both
// together): root R and axis Y (unit, root to tip) as model-core pinna stores them in aExt and aExtN.
const spin = (v, k, a) => { const c = Math.cos(a), s = Math.sin(a), d = (k[0] * v[0] + k[1] * v[1] + k[2] * v[2]) * (1 - c);
  return [v[0] * c + (k[1] * v[2] - k[2] * v[1]) * s + k[0] * d, v[1] * c + (k[2] * v[0] - k[0] * v[2]) * s + k[1] * d, v[2] * c + (k[0] * v[1] - k[1] * v[0]) * s + k[2] * d]; };
export function earPoint(R, Y, p, [back, turn, swivel]) {
  const side = R[2] < 0 ? -1 : 1, sw = swivel * side > 0 ? Math.abs(swivel) : 0, t = (turn - sw) * side;
  let v = spin([p[0] - R[0], p[1] - R[1], p[2] - R[2]], Y, t);
  const pl = Math.hypot(Y[1], Y[2]);
  if (pl >= 1e-3) {
    const A = [0, -Y[2] / pl, Y[1] / pl], phi = Math.atan2(-Y[0], pl), want = back + sw * 0.3;
    const b = want > 0 ? Math.min(want, Math.max(0, EAR_BACK - phi)) : Math.max(want, Math.min(0, -EAR_FWD - phi));
    v = spin(v, A, b);
  }
  return [R[0] + v[0], R[1] + v[1], R[2] + v[2]];
}
