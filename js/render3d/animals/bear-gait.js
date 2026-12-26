// The sculpted black bear's walk: a flat-footed amble, each fore paw landing soon after the hind paw on
// its own side, shoulders and hips rolling over the planted feet, the head low and swinging. It works from
// the rest position alone, in the studio's 300-long profile (x forward, y down from 0 to a sole at 289),
// so coincident seam vertices always move together.

// How much of the sculpt's modelled width is drawn. The four-view reference was far too stout: 70% as wide
// as it stood tall, where a summer bear is about half. The face narrows less, to keep its look.
const BODY = 0.74, HEAD = 0.88, FROM = 300, TO = 370;
export function bearGirth(x) {
  const t = Math.min(1, Math.max(0, (x - FROM) / (TO - FROM))), d = HEAD - BODY;
  return { f: BODY + d * t * t * (3 - 2 * t), slope: 6 * d * t * (1 - t) / (TO - FROM) };
}

export const BEAR_STRIDE = 0.94; // body lengths covered per walking cycle

export const BEAR_WALK = `
  float bearBump(float h, float at, float half_) { float t = clamp((h - at) / half_, -1.0, 1.0); t = 1.0 - t * t; return t * t; }
  // One leg's paw path and joints. h: 0 sole, 1 hip. beat: turns of the cycle.
  vec3 bearStep(vec3 u, float h, float top, bool fore, float side, float beat, float gait, float run, float cut) {
    float g = min(gait, 1.0) * cut, S = uLength / 300.0;
    float land = fore ? (side < 0.0 ? mix(0.20, 0.50, run) : mix(0.70, 0.62, run)) : (side < 0.0 ? 0.0 : mix(0.50, 0.12, run));
    float c = fract(beat - land), support = mix(0.64, 0.42, run);
    float b = smoothstep(support, 1.0, c), f = 4.0 * b * (1.0 - b), peel = f * (1.0 - b) * 0.75 * g;
    vec2 d = vec2((0.5 * support - c + b) * uStride * gait * cut / S, f * g * mix(17.0, 30.0, run));
    d.x += fore ? -3.0 * g : 17.0 * g; // (the sculpt stands with its hind paws set back; walking they reach under the belly)
    d *= top;
    // The elbow folds back and the stifle forward with the hock behind, then the paw peels off its toes.
    d.x += f * g * mix(1.0, 1.6, run) * (fore ? 4.0 * bearBump(h, 0.22, 0.16) - 14.0 * bearBump(h, 0.52, 0.30)
      : 13.0 * bearBump(h, 0.58, 0.34) - 11.0 * bearBump(h, 0.25, 0.17));
    float paw = 1.0 - smoothstep(0.10, 0.24, h);
    vec2 arm = u.xy - vec2(fore ? 268.0 : 76.0, 27.0); // (y up from the sole here)
    float ca = cos(peel), sa = sin(peel);
    d += paw * (vec2(arm.x * ca + arm.y * sa, arm.y * ca - arm.x * sa) - arm);
    d.y += 47.0 * sa * (1.0 - smoothstep(0.10, 0.75, h));
    // A narrow track, the returning paw swung a little round.
    return vec3(d, side * top * g * (5.0 * f - 6.0));
  }
  // q is the vertex as already posed, rest where it was sculpted.
  vec3 bearMap(vec3 q, vec3 rest, float gait, float run, float cut) {
    const float TAU = 6.2831853;
    float S = uLength / 300.0, g = min(gait, 1.0) * cut, beat = animPhase() / TAU;
    vec3 u = vec3(rest.x / S + 255.0, rest.y / S, rest.z / S), v = q / S; v.x += 255.0;
    float down = 289.0 - u.y, wide = u.z / mix(${BODY.toFixed(2)}, ${HEAD.toFixed(2)}, smoothstep(${FROM}.0, ${TO}.0, u.x)); // (the sculpt's own width)
    // Weight passes over whichever fore and hind paw is bearing it (positive: the z+ side).
    float overF = -cos(TAU * (beat - 0.52)), overH = -cos(TAU * (beat - 0.32));
    float calm = 1.0 - 0.75 * run, s = smoothstep(110.0, 280.0, u.x);
    vec3 b = v;
    float neck = smoothstep(278.0, 350.0, u.x) * smoothstep(0.0, 1.0, (205.0 - down) / 70.0);
    float nod = -g * neck * (0.20 - 0.08 * run + 0.035 * cos(2.0 * TAU * (beat - 0.08)) * calm);
    b = rotZ(b, vec3(292.0, 170.0, 0.0), nod);
    b = rotY(b, vec3(292.0, 170.0, 0.0), -g * neck * calm * 0.13 * -cos(TAU * (beat - 0.62)));
    float roll = g * calm * mix(0.065 * overH, 0.075 * overF, s) * (1.0 - 0.6 * neck);
    b = rotX(b, vec3(0.0, 140.0, 0.0), -roll);
    b.z += g * calm * mix(8.0 * overH, 9.0 * overF, s);
    b.y += g * calm * (mix(cos(2.0 * TAU * (beat - 0.32)), cos(2.0 * TAU * (beat - 0.52)), s) * 2.0 - 2.5);
    // The loaded shoulder blade and hip ride up under the skin.
    float flank = clamp(u.z / 24.0, -1.0, 1.0), high = smoothstep(120.0, 190.0, u.y);
    b.y += g * calm * flank * high * (7.5 * overF * bearBump(u.x, 272.0, 60.0) + 4.5 * overH * bearBump(u.x, 105.0, 65.0));
    b.x -= g * calm * flank * high * 6.0 * sin(TAU * (beat - 0.52)) * -bearBump(u.x, 272.0, 60.0);
    // Running, it rocks from haunches to forepaws and gathers its back.
    b.y += run * cut * ((190.0 - u.x) * 0.085 * cos(TAU * (beat - 0.77)) + 9.0 * cos(TAU * beat) * bearBump(u.x, 190.0, 130.0));
    // Fade into the legs as the studio's skin weights do (tools/bear-studio/build.py rig).
    float side = wide < 0.0 ? -1.0 : 1.0, w = abs(wide);
    float common_ = smoothstep(4.0, 16.0, w) * smoothstep(100.0, 188.0, down) * smoothstep(0.0, 1.0, (w - 15.0) / 24.0 + (down - 180.0) / 40.0)
      * (1.0 - smoothstep(272.0, 367.0, u.x) * smoothstep(0.0, 1.0, (191.0 - down) / 72.0));
    float front = common_ * smoothstep(180.0, 225.0, u.x), hind = common_ * (1.0 - smoothstep(156.0, 201.0, u.x));
    float h = u.y / 173.0, top = clamp((1.0 - h) / 0.80, 0.0, 1.0);
    vec3 at = mix(b, v, top * max(front, hind));
    if (front > 0.0) at += front * bearStep(u, h, top, true, side, beat, gait, run, cut);
    if (hind > 0.0) at += hind * bearStep(u, h, top, false, side, beat, gait, run, cut);
    at.x -= 255.0;
    return at * S;
  }
  void bearWalk(inout vec3 p, inout vec3 n) {
    float gait = aAnim.y, cut = (1.0 - uDipD.w * min(1.0, dipR())) * (aAnim.z > -1.5 ? 1.0 - min(1.0, abs(aAnim.z)) : 1.0);
    if (gait <= 0.0 || cut <= 0.0) return;
    float run = smoothstep(1.03, 1.27, gait), e = uLength * 0.002;
    // The bent surface's own normal, from two steps along it.
    vec3 t = normalize(abs(n.y) < 0.8 ? cross(n, vec3(0.0, 1.0, 0.0)) : cross(n, vec3(1.0, 0.0, 0.0))), k = cross(n, t);
    vec3 a = bearMap(p, position, gait, run, cut);
    vec3 bent = cross(bearMap(p + t * e, position + t * e, gait, run, cut) - a, bearMap(p + k * e, position + k * e, gait, run, cut) - a) / (e * e);
    // (in the crease behind the elbow the skin folds over itself and has no true normal: keep the old one, or it glints)
    n = normalize(mix(n, bent / max(length(bent), 1e-4), smoothstep(0.02, 0.15, dot(bent, n))));
    p = a;
  }
`;
