// A sculpted frog: one continuous skin from Blender (tools/treefrog-studio), resting in its sitting pose.
// Each point knows its share of the hip, knee and ankle (or the shoulder), so the folded hind leg opens
// joint by joint for a leap or a kick. A frog's own data and coat come from its builder (treefrog.js).
import * as THREE from 'three';

export function sculptedFrog(m, sprite, levels, rig) {
  const [xyz, nor, rgb, parts, shares, tris] = levels[sprite.far ? 0 : m.close ? 2 : 1];
  const n = parts.length, geo = m.sculpt = new THREE.BufferGeometry(), c = new THREE.Color();
  const attr = (name, size, get) => {
    const a = new THREE.Float32BufferAttribute(new Float32Array(n * size), size);
    for (let i = 0; i < n; i++) a.set(get(i), i * size);
    geo.setAttribute(name, a);
  };
  const three = (list, i, k) => [list[i * 3] * k, list[i * 3 + 1] * k, list[i * 3 + 2] * k];
  const normal = i => new THREE.Vector3(...three(nor, i, 1)).normalize().toArray();
  geo.setIndex(tris);
  attr('position', 3, i => three(xyz, i, 1 / 1000));
  attr('normal', 3, normal); // (the full sculpt's, so it stays round on few triangles)
  attr('aExtN', 3, normal);
  attr('color', 3, i => c.setRGB(...three(rgb, i, 1 / 255), THREE.SRGBColorSpace).toArray());
  attr('aPart', 1, i => [parts[i]]);
  const root = { fore: frogAt(rig, rig.shoulder), hind: frogAt(rig, rig.hip) };
  attr('aPivot', 3, i => { if (!parts[i]) return [0, 0, 0]; const p = parts[i] < 3 ? root.fore : root.hind; return [p[0], p[1], parts[i] % 2 ? p[2] : -p[2]]; });
  attr('aExt', 3, i => three(shares, i, 1 / 200)); // (hip, knee, ankle; a foreleg's shoulder below 0)
  geo.userData.gloss = [];
}
export const frogAt = (rig, [x, h, z]) => [(x - rig.x) * rig.k, h * rig.k, z * rig.k];

// The motion, in place of animatePart. On land it sits still, springs, and lands on its hands: the body holds
// its place on the ground while it sits and covers the whole stride in the leap. Afloat (the fly slot, 0 to 1:
// kickSwim in actors-ground.js) it lies level with its eyes out of the water, arms back, and both hind legs kick, glide and draw up together.
export function frogMotion(rig) {
  const v = j => `vec3(${frogAt(rig, j).map(n => n.toFixed(4)).join(', ')})`, a = l => `vec3(${l.map(n => n.toFixed(4)).join(', ')})`;
  return `
  void frogMove(inout vec3 p, inout vec3 n) {
    vec3 zero = vec3(0.0), hip = ${v(rig.hip)}, knee = ${v(rig.knee)}, ankle = ${v(rig.ankle)}, arm = ${v(rig.shoulder)};
    float ph = animPhase(), gait = aAnim.y, go = min(gait, 1.0), swim = clamp(aAnim.z, 0.0, 1.0), land = 1.0 - swim;
    float down = clamp(aAnim.w > 1.5 ? aAnim.w - 3.0 : aAnim.w, 0.0, 1.0) * land, side = position.z < 0.0 ? -1.0 : 1.0;
    float u = fract(ph * 0.159154943), hop = go * land;
    // the leap: legs open as it leaves the ground, fold again before it lands
    float open = smoothstep(0.32, 0.47, u) * (1.0 - smoothstep(0.58, 0.80, u));
    float kick = smoothstep(0.0, 0.2, u) * (1.0 - smoothstep(0.55, 0.95, u));
    float e = hop * open + swim * mix(0.40, mix(0.12, 1.0, kick), go);
    float hind = max(aExt.x, 0.0), fore = max(-aExt.x, 0.0);
    if (hind > 0.0) {
      // back to the open pose it was sculpted in, then out to how far each joint is open now
      vec3 share = vec3(hind, aExt.yz), rest = ${a(rig.sit)} * share, now = mix(rest, ${a(rig.stretch)} * share, e);
      vec3 q = vec3(p.xy, p.z * side), m = vec3(n.xy, n.z * side);
      q = rotY(q, hip, rest.x); q = rotY(q, knee, rest.y); q = rotY(q, ankle, rest.z - now.z); q = rotY(q, knee, -now.y); q = rotY(q, hip, -now.x);
      m = rotY(m, zero, dot(rest - now, vec3(1.0)));
      p = vec3(q.xy, q.z * side); n = vec3(m.xy, m.z * side);
      float lie = (-hop * open * 0.10) * hind;
      p = rotZ(p, hip, lie); n = rotZ(n, zero, lie);
    }
    // arms: swept back as it springs, reaching to land; drawn back along its sides to swim
    float reach = hop * (-1.25 * smoothstep(0.34, 0.48, u) * (1.0 - smoothstep(0.54, 0.70, u)) + 0.45 * smoothstep(0.58, 0.68, u) * (1.0 - smoothstep(0.73, 0.82, u)));
    reach += swim * mix(-0.35, mix(-0.85, -1.5, kick), go);
    if (fore > 0.0) { p = rotZ(p, arm, reach * fore); n = rotZ(n, zero, reach * fore); }
    float planted = max(hind, fore) * land * (1.0 - go);
    // breathing: the throat flutters while it rests
    vec3 throat = (position - ${v([930, 340, 0])}) / (${rig.k} * vec3(110.0, 62.0, 120.0));
    p += n * ${(rig.k * 7).toFixed(4)} * sin(ph * 2.6) * exp(-dot(throat, throat)) * (1.0 - go) * land;
    float pitch = hop * (0.34 * smoothstep(0.30, 0.42, u) * (1.0 - smoothstep(0.46, 0.66, u)) - 0.20 * smoothstep(0.52, 0.68, u) * (1.0 - smoothstep(0.72, 0.84, u)));
    pitch += -0.16 * swim * (1.0 - 0.55 * hind) - 0.24 * down * (1.0 - planted);
    p = rotZ(p, hip, pitch); n = rotZ(n, zero, pitch);
    float s = clamp((u - 0.36) / 0.44, 0.0, 1.0);
    p.y += hop * uBob * 4.0 * s * (1.0 - s) + swim * 0.35;
    float stepD = smoothstep(0.30, 0.84, u) - u + 0.07; // (a frog turns in hops, whole)
    p.x += stepD * uStride * gait * land * walkShare(); stepRound(p, n, stepD * land);
  }`;
}
// A kill's remains and anything else keep the shared motion, which the skin takes by its share of the leg.
export const FROG_VERTEX = `
  frogP = position; frogW = aExt;
  if (aAnim.x >= -99999.0) { faunaPosition = position; objectNormal = faunaNormal; frogMove(faunaPosition, objectNormal); }`;
