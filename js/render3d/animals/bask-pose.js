// A turtle basking (decision 0088), in the vertex shader: neck stretched out and up, hind legs trailing back, forelegs
// eased out. Laid over
// the finished pose from the rest position, by each vertex's share of its joint (aExt.x), so the skin where a limb
// fades into the shell bends without a seam. The shape at rest is untouched. In the sculpt's units (pond-turtle.js).
//
// The fly slot carries how far it has settled, 0 to 1, in a band of its own: -(BASK + 1 + settled).
export const BASK = 8400;
export const FORE_SPREAD = 0.42; // (radians: the forelegs ease out to the sides, their feet up level with its belly on the round of the log)
export const baskSlot = lay => lay > 0 ? -(BASK + 1 + Math.min(1, lay)) : 0;

export const TURTLE_BASK = `
  void turtleBask(inout vec3 p, inout vec3 n) {
    if (aAnim.z > -${BASK}.0 || aPart < 0.5) return;
    float lay = -aAnim.z - ${BASK + 1}.0, w = clamp(aExt.x, 0.0, 1.0) * lay;
    if (aPart > 2.5 && aPart < 4.5) { // (a hind leg swings back about its hip, and out a little)
      float side = aPivot.z < 0.0 ? -1.0 : 1.0;
      p = rotZ(p, aPivot, -1.4 * w); n = rotZ(n, vec3(0.0), -1.4 * w);
      p = rotY(p, aPivot, side * 0.35 * w); n = rotY(n, vec3(0.0), side * 0.35 * w);
    } else if (aPart < 2.5) {
      float side = aPivot.z < 0.0 ? -1.0 : 1.0, a = -side * ${FORE_SPREAD} * w;
      p = rotX(p, aPivot, a); n = rotX(n, vec3(0.0), a);
    } else if (aPart > 7.5) {
      float out1 = smoothstep(0.0, 2.6, position.x - aPivot.x);
      p.x += 0.95 * out1 * lay;
      p = rotZ(p, aPivot, 0.42 * w); n = rotZ(n, vec3(0.0), 0.42 * w);
    }
  }
`;
