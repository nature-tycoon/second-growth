// The black bear up on its hind legs, rubbing its back on a trunk (docs/ideas/2026-12-28-bear-rub/design.md).
// Drawing only: laid over the finished pose in the vertex shader, from the rest position, so coincident seam
// vertices always move together. In the walk's units (bear-gait.js): x forward, y up from the sole, hip 173 high.
//
// The fly slot carries how far up it is, 0 on all fours to 1 leaning back, in a band below lying and dozing
// (lie-pose.js): -(REAR + up). The wriggle runs on the leg clock, idle while it stands. At 0 nothing moves.
export const REAR = 8000;
export const rearSlot = up => up > 0 ? -(REAR + Math.min(1, up)) : 0;
// Where the bark meets its back, behind the middle of the body: a share of the species' len.
export const RUB_BACK = 0.71;

const HIP = [102, 173], TOP = 250; // (the back bends from the hip to here, then the chest is one piece)

export const BEAR_RUB = `
  float rearUp() { return aAnim.z < -${REAR}.0 && aAnim.z > -${REAR + 2}.0 ? min(1.0, -aAnim.z - ${REAR}.0) : 0.0; }
  vec3 rubMap(vec3 q, vec3 rest, float up, float limbs) { // (limbs 0: the trunk alone, its forelegs left as they stood)
    float S = uLength / 300.0, ph = animPhase();
    vec3 u = rest / S, v = q / S; u.x += 255.0; v.x += 255.0;
    float side = u.z < 0.0 ? -1.0 : 1.0, w = abs(u.z) / 0.74, down = 289.0 - u.y;
    // The forelegs come off the ground and hang at its sides, elbows a little bent, paws limp by the belly, as in photos
    // of bears rubbing (wrist, elbow, then shoulder).
    // The skin round each shoulder gathers a little at a time. The breast between the forelegs stays where it is, and
    // the hold fades out slowly down the leg and out across it: a quick fade stretched the skin into folds.
    vec2 off = u.xy - vec2(292.0, 173.0);
    float swing = atan(off.y, off.x) + 1.5708;
    swing = swing > 3.1415927 ? swing - 6.2831853 : swing;
    float arm = smoothstep(0.0, 1.0, (w - 15.0) / 24.0 + (down - 180.0) / 40.0)
      * (swing < 0.0 ? 1.0 - smoothstep(0.45, 2.0, -swing) : 1.0 - smoothstep(0.3, 1.9, swing))
      * (1.0 - smoothstep(272.0, 367.0, u.x) * smoothstep(0.0, 1.0, (191.0 - down) / 72.0))
      * (1.0 - smoothstep(85.0, 160.0, length(off)) * smoothstep(75.0, 100.0, u.y)) * smoothstep(150.0, 205.0, u.x);
    arm *= 1.0 - smoothstep(35.0, 130.0, u.y) * (1.0 - smoothstep(10.0, 85.0, w));
    arm *= limbs;
    float fore = arm * (1.0 - smoothstep(61.0, 122.0, u.y)), paw = arm * (1.0 - smoothstep(25.0, 53.0, u.y));
    v = rotZ(v, vec3(274.0, 14.0, 0.0), -0.55 * up * paw);
    v = rotZ(v, vec3(264.0, 87.0, 0.0), 0.30 * up * fore);
    v = rotX(v, vec3(0.0, 87.0, side * 30.0), side * 0.30 * up * fore);
    v = rotX(v, vec3(0.0, 173.0, side * 24.0), -side * 0.25 * up * arm);
    v = rotZ(v, vec3(292.0, 173.0, 0.0), (-1.35 + 0.05 * sin(2.0 * ph + 0.8)) * up * arm);
    v.z += side * 14.0 * up * arm * (1.0 - 0.5 * smoothstep(110.0, 190.0, u.y)); // (clear of the ribs)
    // The breastbone is left in a groove between the shoulders: skin lying behind a smooth rounded breast is drawn out
    // toward it, less the deeper it lies.
    float rise = max(0.0, v.x - 262.0), deep = max(0.0, v.y - 92.0 - 0.007 * rise * rise - v.z * v.z / 110.0);
    v.y -= limbs * up * 60.0 * deep / (deep + 60.0) * (1.0 - smoothstep(25.0, 130.0, deep))
      * smoothstep(215.0, 285.0, v.x) * (1.0 - smoothstep(325.0, 385.0, v.x)) * (1.0 - smoothstep(20.0, 60.0, abs(v.z)));
    // The head tips back against the neck, not as far as the chest does.
    float neck = smoothstep(272.0, 367.0, u.x) * smoothstep(98.0, 170.0, u.y), skull = smoothstep(329.0, 369.0, u.x);
    v = rotZ(v, vec3(388.0, 206.0, 0.0), (-0.45 + 0.08 * sin(ph + 1.9)) * up * neck * skull);
    v = rotZ(v, vec3(292.0, 170.0, 0.0), (-0.80 + 0.06 * sin(ph + 0.9)) * up * neck);
    // Shoulders roll against the bark.
    float along = clamp((u.x - ${HIP[0]}.0) / ${TOP - HIP[0]}.0, 0.0, 1.0);
    v = rotX(v, vec3(0.0, 173.0, 0.0), 0.13 * up * along * sin(ph + 0.6));
    // The hind legs stay planted. The skin between them and the trunk fans out about the hip, each point turned by
    // its own share, so the groin opens and the rump folds without pinching.
    vec2 out_ = u.xy - vec2(${HIP[0]}.0, ${HIP[1]}.0);
    float round_ = atan(out_.y, out_.x) + 1.66;
    round_ = round_ > 3.1415927 ? round_ - 6.2831853 : round_;
    float leg = (round_ > 0.0 ? 1.0 - smoothstep(0.2, 1.75, round_) : 1.0 - smoothstep(0.2, 2.2, -round_));
    leg = max(leg, 1.0 - smoothstep(45.0, 105.0, u.y)) * (1.0 - smoothstep(125.0, 195.0, u.x));
    float turn = up * (1.0 - leg), a0 = 1.15 * turn, bend = 0.73 * turn;
    float run = v.x - ${HIP[0]}.0, arc = clamp(run, 0.0, ${TOP - HIP[0]}.0), k = bend / ${TOP - HIP[0]}.0, a = a0 + k * arc;
    vec2 at = k > 1e-5 ? vec2(sin(a) - sin(a0), cos(a0) - cos(a)) / k : vec2(cos(a0), sin(a0)) * arc;
    at += (run - arc) * vec2(cos(a), sin(a)) + (v.y - ${HIP[1]}.0) * vec2(-sin(a), cos(a));
    vec3 p = vec3(at + vec2(${HIP[0]}.0, ${HIP[1]}.0), v.z);
    // It scratches by bending its knees, up and down twice for each sway across.
    float over = smoothstep(20.0, 150.0, u.y);
    p.y += up * over * 14.0 * sin(2.0 * ph);
    p.z += up * (over * 4.0 + turn * along * 12.0) * sin(ph);
    p.x -= 255.0;
    return p * S;
  }
  void bearRub(inout vec3 p, inout vec3 n) {
    float up = rearUp();
    if (up <= 0.0) return;
    float e = uLength * 0.002;
    vec3 t = normalize(abs(n.y) < 0.8 ? cross(n, vec3(0.0, 1.0, 0.0)) : cross(n, vec3(1.0, 0.0, 0.0))), k = cross(n, t);
    vec3 a = rubMap(p, position, up, 1.0);
    vec3 bent = cross(rubMap(p + t * e, position + t * e, up, 1.0) - a, rubMap(p + k * e, position + k * e, up, 1.0) - a) / (e * e);
    bent /= max(length(bent), 1e-4);
    // (where the skin folds over on itself by the armpit it faces inward: it takes the trunk's own facing there, or it
    // shows as dark patches on the belly)
    vec3 out_ = normalize(rubMap(p + n * e, position + n * e, up, 1.0) - a);
    vec3 trunk = normalize(rubMap(p + n * e, position + n * e, up, 0.0) - rubMap(p, position, up, 0.0));
    n = normalize(mix(trunk, bent, smoothstep(-0.35, -0.12, dot(bent, out_))));
    p = a;
  }
`;
