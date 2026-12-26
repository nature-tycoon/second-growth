// One walk for the sculpted meat-eaters: a planted amble worked out for the black bear (approved by Cole,
// 2026-12-26) and fitted to each animal by its landmarks. Shoulders and hips roll over the feet that bear the
// weight, the joints fold as a paw comes forward, the paw peels off its toes, the head rides low and nods.
// It works from the rest position alone, so coincident seam vertices always move together.
// A rig is in its own profile units: x forward, y up from the sole, the hip 173 high (rig.length: how many
// of them make up the species' len), so every reach below scales with the leg. See 0077.
const f = v => Number.isInteger(v) ? v.toFixed(1) : String(v);

// (skew: how much further forward the sculpt's right fore and hind paws stand than its left, for one posed mid-stance)
const own = ({ skew }, v, leg, way) => skew ? `(side < 0.0 ? ${f(v + way * skew[leg])} : ${f(v)})` : f(v);

export const rollingWalk = rig => `
  float rollBump(float h, float at, float half_) { float t = clamp((h - at) / half_, -1.0, 1.0); t = 1.0 - t * t; return t * t; }
  // One leg's paw path and joints. h: 0 sole, 1 hip. beat: turns of the cycle.
  vec3 rollStep(vec3 u, float h, float top, bool fore, float side, float beat, float gait, float run, float cut) {
    float g = min(gait, 1.0) * cut, S = uLength / ${f(rig.length)};
    float land = ${rig.land};
    float c = fract(beat - land), support = mix(${f(rig.support)}, 0.42, run);
    float b = smoothstep(support, 1.0, c), f = 4.0 * b * (1.0 - b), peel = f * (1.0 - b) * ${f(rig.peel)} * g;
    vec2 d = vec2((0.5 * support - c + b) * ${rig.stride} * gait * cut / S, f * g * mix(${f(rig.lift)}, 30.0, run));
    d.x += fore ? ${own(rig, rig.under[0], 0, -1)} * g : ${own(rig, rig.under[1], 1, -1)} * g; // (the sculpt stands with its hind paws set back; walking they reach under the belly)
    d *= top;
${rig.joints ? `    // Turn the limb about its hip as it reaches, not only slide it: slid, a long thigh thins to a band.
    float axis = mix(fore ? ${own(rig, rig.paws[0], 0, 1)} : ${own(rig, rig.paws[1], 1, 1)}, fore ? ${f(rig.joints[0])} : ${f(rig.joints[1])}, h);
    d.y += (u.x - axis) * d.x / 138.0 * smoothstep(0.10, 0.35, h) * (1.0 - smoothstep(0.60, 1.0, h));
` : ''}    // The elbow folds back and the stifle forward with the hock behind, then the paw peels off its toes.
    d.x += f * g * mix(1.0, 1.6, run) * (fore ? ${f(rig.wrist[0])} * rollBump(h, ${f(rig.wrist[1])}, 0.16) - ${f(rig.elbow[0])} * rollBump(h, ${f(rig.elbow[1])}, 0.30)
      : ${f(rig.stifle[0])} * rollBump(h, ${f(rig.stifle[1])}, 0.34) - ${f(rig.hock[0])} * rollBump(h, ${f(rig.hock[1])}, 0.17));
    float paw = 1.0 - smoothstep(0.10, 0.24, h);
    vec2 arm = u.xy - vec2(fore ? ${own(rig, rig.paws[0], 0, 1)} : ${own(rig, rig.paws[1], 1, 1)}, 27.0); // (y up from the sole here)
    float ca = cos(peel), sa = sin(peel);
    d += paw * (vec2(arm.x * ca + arm.y * sa, arm.y * ca - arm.x * sa) - arm);
    d.y += ${f(rig.toe)} * sa * (1.0 - smoothstep(0.10, 0.75, h));
    // A narrow track, the returning paw swung a little round.
    return vec3(d, side * top * g * (5.0 * f - ${f(rig.narrow)}));
  }
  // q is the vertex as already posed, rest where it was sculpted.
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
    float h = u.y / 173.0, top = clamp((1.0 - h) / 0.80, 0.0, 1.0);
    vec3 at = mix(b, v, top * max(front, hind));
    if (front > 0.0) at += front * rollStep(u, h, top, true, side, beat, gait, run, cut);
    if (hind > 0.0) at += hind * rollStep(u, h, top, false, side, beat, gait, run, cut);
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
