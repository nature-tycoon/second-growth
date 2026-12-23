// Birds sculpted in Blender (tools/robin-studio): one continuous skin for body, head and bill, with separate
// feathers that carry a folded and a spread pose. A species adds its levels, rig and coat to SCULPTED.
import * as THREE from 'three';
import { robin } from './robin.js';

const SCULPTED = { robin };
export const sculptedBird = s => SCULPTED[s.birdSculpt] || null;

// Fills m.sculpt from the species' stored level (far, usual, close) and returns its rig.
export function birdSkin(m, s) {
  const { levels, rig } = sculptedBird(s);
  const [xyz, nor, rgb, parts, pivots, weights, first, spread, spreadNor, vane, tris] = levels[s.far ? 0 : m.close ? 2 : 1];
  const n = parts.length, geo = m.sculpt = new THREE.BufferGeometry(), c = new THREE.Color();
  const attr = (name, size, get) => {
    const a = new THREE.Float32BufferAttribute(new Float32Array(n * size), size);
    for (let i = 0; i < n; i++) a.set(get(i), i * size);
    geo.setAttribute(name, a);
  };
  const three = (list, i, k) => [list[i * 3] * k, list[i * 3 + 1] * k, list[i * 3 + 2] * k];
  const unit = (list, i) => new THREE.Vector3(...three(list, i, 1)).normalize().toArray();
  const feather = i => i >= first && (i - first) * 3 < spread.length;
  geo.setIndex(tris);
  attr('position', 3, i => three(xyz, i, 1 / 1000));
  attr('normal', 3, i => unit(nor, i));
  attr('color', 3, i => c.setRGB(...three(rgb, i, 1 / 255), THREE.SRGBColorSpace).toArray());
  attr('aPart', 1, i => [parts[i]]);
  attr('aPivot', 3, i => three(pivots, i, 1 / 100));
  attr('aExt', 3, i => feather(i) ? three(spread, i - first, 1 / 1000) : three(xyz, i, 1 / 1000));
  attr('aExtN', 3, i => feather(i) ? unit(spreadNor, i - first) : unit(nor, i));
  attr('aBird', 4, i => feather(i) ? [...three(vane, i - first, 1 / 100), 1] : [0, 0, 0, weights[i] / 100]); // along, across, kind (minus: its underside), joint weight
  geo.userData.gloss = [];
  m.mouthAt = rig.mouth;
  m.eyeSpot = rig.eye;
  return rig;
}

// '#rrggbb' as the shader's linear colour.
export const ink = hex => { const c = new THREE.Color(hex); return `vec3(${f(c.r)}, ${f(c.g)}, ${f(c.b)})`; };
const f = v => v.toFixed(4), at = (x, y) => `vec3(${f(x)}, ${f(y)}, 0.0)`;
// How the fly slot reads (animatePart's own decoding): level, the body laid out flat in the air (a bird
// raising its wings on its feet stays upright); tip, the whole bird tipping from its hips to feed standing.
export const birdPose = rig => `
  float birdLevel(float slot) { return max(clamp(slot, 0.0, 1.0), step(2.5, slot)) * (1.0 - step(4.5, slot)); }
  float birdOpen(float slot) { return clamp(slot - 5.0 * step(4.5, slot) - 3.0 * (step(2.5, slot) - step(4.5, slot)), 0.0, 1.0); }
  float birdTip() { return -${f(rig.tip)} * clamp(aAnim.w, 0.0, 1.0) * (1.0 - birdLevel(aAnim.z)); }`;
// Feathers move in the flat, flying frame (their pivots and spread pose are stored in it); birdBlend stands them up.
export const birdFold = rig => `
  p = mix(rotZ(position, ${at(...rig.pivot)}, -${f(rig.tilt)}), aExt, fly); n = normalize(mix(rotZ(faunaNormal, vec3(0.0), -${f(rig.tilt)}), aExtN, fly));`;
export const birdNod = rig => `float nod = (-min(g, 1.0) * uHead * (1.0 - birdLevel(aAnim.z)) + ${f(rig.tilt)} * birdLevel(aAnim.z)) * aBird.w;`;
// Hopping, the feet leave and land together: they trail as it springs and reach ahead as it comes down.
// In the air the toes close up.
export const birdLeg = (rig, hops) => `
  ${hops ? 'swing = -sin(2.0 * ph) * uLeg * gait * (1.0 - fl) - fl * 1.35 * (1.0 - reach) + reach * 0.6 - tuck * 1.1;' : ''}
  p = mix(p, vec3(${f(rig.ankle[0])}, ${f(rig.ankle[1])}, aPivot.z), 0.55 * fl * (1.0 - reach) * (1.0 - smoothstep(${f(rig.ankle[1])}, ${f(rig.ankle[1] * 2)}, position.y)));`;
// After the shared part motion: legs folded up under the vent in flight, then the body's own tilt.
export const birdBlend = rig => `
  birdP = position; birdF = vec4(aBird.xyz, birdOpen(aAnim.z));
  {
    float lay = birdLevel(aAnim.z), tip = birdTip(), reach = clamp(aAnim.z - 1.0, 0.0, 1.0) * (1.0 - step(2.5, aAnim.z));
    vec3 body = ${at(...rig.pivot)}, hip = ${at(...rig.hip)}, zero = vec3(0.0);
    bool feather = aPart > 4.5 && aPart < 7.5, leg = aPart > 0.5 && aPart < 2.5;
    float turn = ${f(rig.tilt)} * ((feather ? 1.0 : 0.0) - lay);
    vec3 q = leg ? position : faunaPosition, m = leg ? faunaNormal : objectNormal;
    q = rotZ(rotZ(q, body, turn), hip, tip); m = rotZ(m, zero, turn + tip);
    if (leg) {
      float tuck = -${f(rig.legTuck)} * lay * (1.0 - reach);
      vec3 joint = rotZ(aPivot, body, -${f(rig.tilt)} * lay);
      vec3 l = rotZ(faunaPosition, aPivot, tuck) + joint - aPivot + vec3(0.0, ${f(rig.legLift)} * lay * (1.0 - reach), 0.0);
      q = mix(q, l, aBird.w); m = normalize(mix(m, rotZ(objectNormal, zero, tuck), aBird.w));
    }
    faunaPosition = q; objectNormal = m;
  }`;

// Where the bill is, in model units, for a twig or a berry carried in it: standing, or laid out in flight.
export function billAt(rig, fly, out) {
  const lay = (fly > 4.5 ? 0 : fly > 2.5 ? 1 : Math.max(0, Math.min(1, fly))) * rig.tilt, turn = (x, y, [px, py], a) => [px + (x - px) * Math.cos(a) - (y - py) * Math.sin(a), py + (x - px) * Math.sin(a) + (y - py) * Math.cos(a)];
  const [x, y] = turn(...turn(rig.mouth[0], rig.mouth[1], rig.neck, lay), rig.pivot, -lay);
  return out.set(x, y, 0);
}
