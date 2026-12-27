// One walk for the sculpted meat-eaters: a planted amble worked out for the black bear (approved by Cole,
// 2026-12-26) and fitted to each animal by its landmarks. Shoulders and hips roll over the feet that bear the
// weight and the head rides low and nods. How a leg steps is the rig's own (leg, pose): the bear's in bear-gait.js,
// the coyote's and cats' on bones of a fixed length in prowl.js.
// It works from the rest position alone, so coincident seam vertices always move together.
// A rig is in its own profile units: x forward, y up from the sole, the hip 173 high (rig.length: how many
// of them make up the species' len), so every reach below scales with the leg. See 0077.
const f = v => Number.isInteger(v) ? v.toFixed(1) : String(v);

export const rollingWalk = rig => `
  float rollBump(float h, float at, float half_) { float t = clamp((h - at) / half_, -1.0, 1.0); t = 1.0 - t * t; return t * t; }
${rig.leg}  // q is the vertex as already posed, rest where it was sculpted.
  vec3 rollMap(vec3 q, vec3 rest, float gait, float run, float cut) {
    const float TAU = 6.2831853;
    float S = uLength / ${f(rig.length)}, g = min(gait, 1.0) * cut, beat = animPhase() / TAU${rig.beat ? ` + ${f(rig.beat)}` : ''};
    vec3 u = vec3(rest.x / S + ${f(rig.origin)}, rest.y / S, rest.z / S), v = q / S; v.x += ${f(rig.origin)};
    ${rig.width}
    // Weight passes over whichever fore and hind paw is bearing it (positive: the z+ side).
    float overF = -cos(TAU * (beat - 0.52)), overH = -cos(TAU * (beat - 0.32));
    float calm = 1.0 - 0.75 * run, s = smoothstep(${f(rig.hip)}, ${f(rig.shoulder)}, u.x);
    vec3 b = v;
    float neck = smoothstep(${f(rig.neck[0])}, ${f(rig.neck[1])}, u.x) * ${rig.throat};
    float nod = -g * neck * (${f(rig.nod[0])} - 0.08 * run + ${f(rig.nod[1])} * cos(2.0 * TAU * (beat - 0.08)) * calm);
    b = rotZ(b, vec3(${f(rig.poll[0])}, ${f(rig.poll[1])}, 0.0), nod);
    b = rotY(b, vec3(${f(rig.poll[0])}, ${f(rig.poll[1])}, 0.0), -g * neck * calm * ${f(rig.look)} * -cos(TAU * (beat - 0.62)));
    float roll = g * calm * mix(${f(rig.roll[1])} * overH, ${f(rig.roll[0])} * overF, s) * (1.0 - 0.6 * neck);
    b = rotX(b, vec3(0.0, 140.0, 0.0), -roll);
    b.z += g * calm * mix(${f(rig.sway[1])} * overH, ${f(rig.sway[0])} * overF, s);
    b.y += g * calm * (mix(cos(2.0 * TAU * (beat - 0.32)), cos(2.0 * TAU * (beat - 0.52)), s) * ${f(rig.rise[0])} - ${f(rig.rise[1])});
    // The loaded shoulder blade and hip ride up under the skin.
    float flank = clamp(u.z / 24.0, -1.0, 1.0), high = smoothstep(${f(rig.belly)}, ${f(rig.belly + 70)}, u.y);
    b.y += g * calm * flank * high * (${f(rig.blade[0])} * overF * rollBump(u.x, ${f(rig.blade[2])}, 60.0) + ${f(rig.blade[1])} * overH * rollBump(u.x, ${f(rig.blade[3])}, 65.0));
    b.x -= g * calm * flank * high * ${f(rig.blade[4])} * sin(TAU * (beat - 0.52)) * -rollBump(u.x, ${f(rig.blade[2])}, 60.0);
    ${rig.legs}
    ${rig.pose}
    at.x -= ${f(rig.origin)};
    return at * S;
  }
  void rollingWalk(inout vec3 p, inout vec3 n) {
${rig.entry}
    // The bent surface's own normal, from two steps along it.
    vec3 t = normalize(abs(n.y) < 0.8 ? cross(n, vec3(0.0, 1.0, 0.0)) : cross(n, vec3(1.0, 0.0, 0.0))), k = cross(n, t);
    vec3 a = rollMap(p, position, gait, run, cut);
    vec3 bent = cross(rollMap(p + t * e, position + t * e, gait, run, cut) - a, rollMap(p + k * e, position + k * e, gait, run, cut) - a) / (e * e);
    // (in the crease behind the elbow the skin folds over itself and has no true normal: keep the old one, or it glints)
    n = normalize(mix(n, bent / max(length(bent), 1e-4), smoothstep(0.02, 0.15, dot(bent, n))));
    p = a;
  }
`;
