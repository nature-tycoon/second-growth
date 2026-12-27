import { trait } from '../../data/animal-kinds.js';
// The head and neck lead a turn and the spine curves into it (0025, "Turning with the feet"). The bend is read from
// the resting pose, so it lies over any gait, graze or baked motion alike. It holds still at the hips and the
// shoulders, so it never moves a planted foot: between them the trunk bows a little to the outside, and ahead
// of the shoulders the neck comes round, more and more up to the skull, which turns as one piece, antlers and all.
//
// The rig: hip and shoulder x and shoulder height (the legs' pivots), how far the trunk bows, the neck's base, and
// the way from it to the eye, scaled so that a point's distance along it is 1 where the skull begins.
const SKULL = 0.62; // (the share of the way to the eye at which the skull starts)
const BOW = 0.16;   // (of the trunk's length, for each radian the head leads)

export function turnRig(def, geo, mo) {
  const neck = trait(def, 'turnNeck') ?? 1, eye = mo.eye || mo.eyeSpot, part = geo.attributes.aPart, at = geo.attributes.aPivot;
  if (!mo.steps || mo.bird || !neck || !part || !at) return null;
  const pivot = {};
  let nose = -Infinity;
  for (let i = 0; i < part.count; i++) { pivot[Math.round(part.getX(i))] ??= [at.getX(i), at.getY(i)]; nose = Math.max(nose, geo.attributes.position.getX(i)); }
  const fore = pivot[1], hind = pivot[3], base = pivot[8] || fore;
  if (!fore || !hind || fore[0] - hind[0] < 1e-3) return null;
  const to = eye ? [eye[0] - base[0], eye[1] - base[1]] : [0.7 * (nose - base[0]), 0], long = Math.hypot(...to);
  if (!(long > 1e-3)) return null;
  const s = 1 / (long * long * SKULL);
  return { neckTurn: neck, trunk: [hind[0], fore[0], fore[1], BOW * (fore[0] - hind[0]) * (trait(def, 'turnSpine') ?? 1)], neck: [base[0], base[1], to[0] * s, to[1] * s] };
}

// st.lead (radians, signed as the drawn yaw) rides with st.turnQ in the instance's aEar.w: a whole number of
// steps of LEAD_STEP, times 4, plus the turnQ.
const LEAD_STEP = 1 / 200;
export const packTurn = (turnQ, lead) => 4 * Math.round(lead / LEAD_STEP) + turnQ;

// elk: the baked elk and deer, whose own bones say what is skull: a bull's rack sweeps back over his shoulders.
export const bendGLSL = elk => `
  ${elk ? 'float elkSkull(); // (elk.js)' : ''}
  uniform vec4 uTurnTrunk, uTurnNeck; // (turn-bend.js turnRig; all 0 for an animal that doesn't bend)
  void turnBend(inout vec3 p, inout vec3 n) {
    float lead = floor(aEar.w * 0.25 + 0.5) * ${LEAD_STEP};
    if (lead == 0.0 || uTurnTrunk.z == 0.0) return;
    // (a leg bends with the trunk only where it joins it)
    bool leg = aPart > 0.5 && aPart < 4.5;
    float held = smoothstep(0.55, 0.95, position.y / uTurnTrunk.z);
    float t = clamp((position.x - uTurnTrunk.x) / (uTurnTrunk.y - uTurnTrunk.x), 0.0, 1.0), u = t * (1.0 - t);
    float bow = lead * uTurnTrunk.w * held;
    p.z += bow * 16.0 * u * u;
    n = rotY(n, vec3(0.0), -bow * 32.0 * u * (1.0 - 2.0 * t) / (uTurnTrunk.y - uTurnTrunk.x));
    float w = smoothstep(0.0, 1.0, dot(position.xy - uTurnNeck.xy, uTurnNeck.zw)) * (leg ? held : 1.0);
    ${elk ? 'w = max(w, elkSkull());' : ''}
    p = rotY(p, vec3(uTurnNeck.x, 0.0, 0.0), lead * w); n = rotY(n, vec3(0.0), lead * w);
  }`;
