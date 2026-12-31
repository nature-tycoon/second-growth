// An otter on its belly, sliding down a bank (sim/otter-slide.js, decision 0087): the skin's part of it, laid over the
// finished pose in the vertex shader of the otter's sculpt (ripple.js). The trunk comes down onto its belly, the tail
// straightens out behind, the neck stretches forward and the legs fold back along the flanks. A point's share depends
// only on where it rests, smoothly, so seams can't open. Where it lies and how it is pitched: actors-slide.js.
//
// The fly slot carries it in a band of its own, clear of lying and dozing (lie-pose.js) and the shake (water-shake.js):
//   -(SLIDE + bend + 0.98 amount)   bend 0..255: how the body curves to the ground, -BEND to BEND; amount 0..1
export const SLIDE = 6200;
const BEND = 0.5; // (body lengths of rise per body length squared, at most)
export const slideSlot = (amount, bend) => amount > 0 ? -(SLIDE + Math.round((Math.max(-BEND, Math.min(BEND, bend)) / BEND + 1) * 127.5) + 0.98 * Math.min(1, amount)) : 0;

// In body lengths (sprite.len), in the model's own frame: x forward, y up from the sole.
export const OTTER_SLIDE = `
  // Turned by 'all' about a joint, all of it below the bend and none above (t: 0 to 1 up through it, 'tall' its height).
  // Skin in the bend is sheared as well as turned, so its normal is worked out from both.
  void foldBack(inout vec3 p, inout vec3 n, vec3 joint, float all, float t, float tall) {
    float a = all * (1.0 - t * t * (3.0 - 2.0 * t)), da = -all * 6.0 * t * (1.0 - t) / tall;
    vec2 shear = vec2(joint.y - p.y, p.x - joint.x) * da;
    n.y -= dot(shear, n.xy) / max(0.35, 1.0 + shear.y);
    p = rotZ(p, joint, a); n = normalize(rotZ(n, vec3(0.0), a));
  }
  void bankSlide(inout vec3 p, inout vec3 n) {
    float q = -aAnim.z - ${SLIDE}.0;
    if (q < 0.0 || q >= 256.0) return;
    float s = min(1.0, fract(q) / 0.98), bend = (floor(q) / 127.5 - 1.0) * ${BEND};
    vec3 u = position / uLength, zero = vec3(0.0);
    // the legs: soles turned up behind the ankle, then the whole leg back from the hip
    bool fore = u.x > 0.0;
    float hipX = fore ? 0.146 : -0.325;
    // (which points are leg: by height under the belly, and by length clear of the tail's root, whose sides hang as low)
    float side = smoothstep(0.024, 0.05, abs(u.z)); if (fore) side = max(side, 1.0 - smoothstep(0.12, 0.165, u.y));
    float span = fore ? smoothstep(0.0, 0.05, u.x) : smoothstep(-0.465, -0.435, u.x) * (1.0 - smoothstep(-0.2, -0.13, u.x));
    float leg = side * span * (1.0 - smoothstep(0.085, 0.2, u.y));
    if (leg > 0.0) {
      float d = clamp((u.y - 0.03) / 0.065, 0.0, 1.0), e = clamp((u.y - 0.085) / 0.115, 0.0, 1.0);
      foldBack(p, n, vec3(fore ? 0.155 : -0.355, 0.07, 0.0) * uLength, -1.15 * s * side * span, d, 0.065 * uLength);
      foldBack(p, n, vec3(hipX, 0.2, 0.0) * uLength, -(fore ? 1.62 : 1.72) * s * side * span, e, 0.115 * uLength);
      p.y += 0.035 * uLength * s * leg; p.z += sign(u.z) * 0.02 * uLength * s * leg;
    }
    // the neck and head forward and low
    float neck = -0.36 * s * smoothstep(0.16, 0.42, u.x);
    p = rotZ(p, vec3(0.177, 0.343, 0.0) * uLength, neck); n = rotZ(n, zero, neck);
    // down onto its belly, the tail's underside on the ground all the way to its tip
    float t = clamp((u.x + 0.74) / 0.44, 0.0, 1.0), drop = 0.0115 + 0.172 * t * t * (3.0 - 2.0 * t);
    p.y -= drop * s * uLength;
    float tilt = -0.172 * 6.0 * t * (1.0 - t) / 0.44 * s; // (the tail's slope taken out of its normals too)
    n = normalize(vec3(n.x - tilt * n.y, n.y, n.z));
    // (what would still be under it, an elbow or a haunch, presses flat)
    float lie = p.y / uLength - 0.004;
    p.y = mix(p.y, 0.5 * (lie + sqrt(lie * lie + 0.0002)) * uLength, s);
    // and curved to the ground under it
    float k = bend * s / uLength;
    n = normalize(vec3(n.x - 2.0 * k * p.x * n.y, n.y, n.z));
    p.y += k * p.x * p.x;
  }
`;
