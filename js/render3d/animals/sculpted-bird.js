// Birds sculpted in Blender (tools/robin-studio): one continuous skin for body, head and bill, with separate
// feathers that carry a folded and a spread pose. A species adds its levels, rig and coat to SCULPTED.
import * as THREE from 'three';
import { robin } from './robin.js';
import { thrush } from './thrush.js';
import { wren } from './wren.js';
import { meadowlark } from './meadowlark.js';
import { dipper } from './dipper.js';
import { jay } from './jay.js';
import { crow } from './crow.js';
import { kingfisher } from './kingfisher.js';
import { woodpecker } from './woodpecker.js';
import { hawk } from './hawk.js';
import { eagle } from './eagle.js';
import { owl } from './owl.js';
import { mallard, mallardDrake } from './mallard.js';
import { woodduck, woodduckDrake } from './woodduck.js';
import { heron } from './heron.js';
import { hummingbird, hummingbirdMale } from './hummingbird.js';
import { canada_goose } from './canada_goose.js';
import { barn_swallow } from './barn_swallow.js';

const SCULPTED = { robin, thrush, wren, meadowlark, dipper, jay, crow, kingfisher, woodpecker, hawk, eagle, owl, mallard, mallardDrake, woodduck, woodduckDrake, heron, hummingbird, hummingbirdMale, canada_goose, barn_swallow };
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
  // (rig.omit: a kind of feather this look goes without, a hen's drake curls, for two looks on one body)
  geo.setIndex(rig.omit ? tris.filter((_, i) => { const v = tris[i - i % 3]; return !feather(v) || Math.abs(vane[(v - first) * 3 + 2]) !== rig.omit * 100; }) : tris);
  // (rig.trim: this look's own outline where two looks share a body, a hen's shorter crest: moves points of the skin)
  const skin = i => rig.trim && i < first ? rig.trim(three(xyz, i, 1 / 1000)) : three(xyz, i, 1 / 1000);
  attr('position', 3, skin);
  attr('normal', 3, i => unit(nor, i));
  attr('color', 3, i => c.setRGB(...three(rgb, i, 1 / 255), THREE.SRGBColorSpace).toArray());
  attr('aPart', 1, i => [parts[i]]);
  attr('aPivot', 3, i => three(pivots, i, 1 / 100));
  attr('aExt', 3, i => feather(i) ? three(spread, i - first, 1 / 1000) : skin(i));
  attr('aExtN', 3, i => feather(i) ? unit(spreadNor, i - first) : unit(nor, i));
  attr('aBird', 4, i => feather(i) ? [...three(vane, i - first, 1 / 100), parts[i] === 8 ? weights[i] / 100 : 1] : [0, 0, 0, (rig.thighUp || rig.thighFlat || rig.cling) && i < first && parts[i] < 3 ? Math.min(0.98, weights[i] / 100) : weights[i] / 100]); // along, across, kind (minus: its underside), joint weight
  geo.userData.gloss = [];
  m.mouthAt = rig.mouth;
  m.eyeSpot = rig.eye;
  return rig;
}

// '#rrggbb' as the shader's linear colour.
export const ink = hex => { const c = new THREE.Color(hex); return `vec3(${f(c.r)}, ${f(c.g)}, ${f(c.b)})`; };
const f = v => v.toFixed(4), at = (x, y) => `vec3(${f(x)}, ${f(y)}, 0.0)`;
// Every sculpted bird's feather shading, at the top of its birdCoat: shafts and pale edges on the flight feathers, soft
// rows on the coverts. flight and covert are the upper colours, shown on both faces of a folded wing.
export const birdFeathers = (flight, covert) => `float kind = abs(birdF.z), folded = 1.0 - birdF.w;
  if (kind > 1.5) {
    float u = birdF.x, v = birdF.y;
    if (kind < 2.5) { // a flight feather: a dark shaft, a pale outer edge
      if (birdF.z < 0.0) base = mix(base, ${ink(flight)}, folded);
      if (birdF.z > 0.0) {
        float w = max(fwidth(v), 0.001);
        base *= 1.0 - 0.28 * (1.0 - smoothstep(0.05, 0.05 + max(0.09, w * 1.5), abs(v))) * min(1.0, 0.25 / w);
        base = mix(base, base * 1.55, 0.55 * smoothstep(0.60, 0.92, v));
      }
      return base;
    }
    if (kind < 3.5) { // the coverts: three soft rows of round-tipped feathers
      if (birdF.z < 0.0) return mix(base, ${ink(covert)}, folded);
      float rows = v * 3.4 + 0.25, row = floor(rows), wide = 5.0 + row * 1.5;
      float s = fract(u * wide + row * 0.5) - 0.5, r = fract(rows) - 0.72 + s * s * 1.2;
      float px = max(fwidth(rows), 0.001), on = smoothstep(0.16, 0.42, v) * smoothstep(0.02, 0.10, u) * min(1.0, 0.16 / px);
      base *= 1.0 - 0.20 * on * smoothstep(-0.04, 0.06 + px, r) * (1.0 - smoothstep(0.06 + px, 0.45, r));
      base = mix(base, base * 1.35, 0.4 * on * smoothstep(-0.24, -0.02, r) * (1.0 - smoothstep(-0.02, 0.05, r)));
      return base;
    }
    return base * (1.0 - 0.25 * smoothstep(0.45, 1.0, abs(v)));
  }`;
// How the fly slot reads (animatePart's own decoding): level, the body laid out flat in the air (a bird
// raising its wings on its feet stays upright); tip, the whole bird tipping from its hips to feed standing.
// A hunter settling over prey keeps its wings at mantle width while the body
// finishes standing up. The slot carries the remaining body tilt, in both directions.
export const SETTLE = 7, MANTLE_OPEN = 0.45;
export const birdPose = rig => `
  float birdLevel(float slot) { ${rig.laden ? `if (slot >= ${f(SETTLE)}) return slot - ${f(SETTLE)};` : ''} return max(clamp(slot, 0.0, 1.0), step(2.5, slot)) * (1.0 - step(4.5, slot)); }
  float birdOpen(float slot) { ${rig.laden ? `if (slot >= ${f(SETTLE)}) return ${f(MANTLE_OPEN)};` : ''} return clamp(slot - 5.0 * step(4.5, slot) - 3.0 * (step(2.5, slot) - step(4.5, slot)), 0.0, 1.0); }
  ${rig.cling ? `float birdHold() { return aAnim.y < 0.0 ? min(1.0, mod(-aAnim.y, 2.0)) : 0.0; } // (clinging to a trunk: the gait slot below 0, clingSlot)
  float birdBark() { return max(1.0, floor(-aAnim.y * 0.5) * 0.25); }` : ''}
  float birdTip() { return -${f(rig.tip)} * clamp(aAnim.w, 0.0, 1.0) * (1.0 - birdLevel(aAnim.z))${rig.cling ? ' * (1.0 - birdHold())' : ''}; }`;
// rig.cling, a bird that clings upright to a trunk with its tail braced: the pitch it hangs at, how far the bark's plane lies
// ahead of its origin (bark), where the feet hold it (up the trunk from there, and out to the side), where the knee goes, how far
// the tail bends in, and the neck's bend looking about and at the strike. hold: how far into the pose it is, 0 to 1; radius:
// the trunk's, in model units, so the toes wrap round a thin one. Both travel in the gait slot, below 0.
export const clingSlot = (hold, radius) => hold < 0.001 ? 0 : -(2 * Math.max(4, Math.min(120, Math.round(radius * 4))) + Math.min(hold, 0.999));
const birdCling = ({ cling: c, ankle, tilt }) => `
    float hold = birdHold();
    if (hold > 0.0 && aPart > 0.5 && aPart < 2.5) {
      vec2 up = vec2(${f(Math.sin(c.pitch))}, ${f(Math.cos(c.pitch))}), into = vec2(${f(Math.cos(c.pitch))}, ${f(-Math.sin(c.pitch))});
      float side = aPivot.z < 0.0 ? -1.0 : 1.0, R = birdBark();
      vec3 knee0 = vec3(${f(c.shank[0])}, ${f(c.shank[1])}, side * ${f(c.shank[2])}), ankle0 = vec3(${f(ankle[0])}, ${f(ankle[1])}, side * ${f(c.ankleZ)}), knee = knee0 + vec3(${f(c.knee[0])}, ${f(c.knee[1])}, side * ${f(c.knee[2])});
      #define BARK(s, y, z) vec3(into * (${f(c.bark)} + R - (R + (y)) * cos((z) / R)) + up * (s), (R + (y)) * sin((z) / R))
      float s0 = ${f(c.foot[0])} + side * ${f(c.stagger)}, z0 = side * ${f(c.foot[1])};
      vec3 held, heldN = m;
      if (aBird.w < 0.99) { held = q + (knee - knee0) * aBird.w; } // (the thigh goes with its knee)
      else {
        vec3 ankle = BARK(s0, ankle0.y, z0);
        float t = clamp((knee0.y - position.y) / (knee0.y - ankle0.y), 0.0, 1.0), foot = 1.0 - smoothstep(ankle0.y, ankle0.y * 2.0, position.y);
        vec2 a = normalize(ankle0.xy - knee0.xy), b = normalize(ankle.xy - knee.xy);
        float turn = atan(a.x * b.y - a.y * b.x, dot(a, b));
        held = mix(knee, ankle, t) + rotZ(position - mix(knee0, ankle0, t), zero, turn);
        heldN = rotZ(m, zero, turn);
        float z = z0 + position.z - ankle0.z, y = position.y, phi = z / R;
        held = mix(held, BARK(s0 + position.x - ankle0.x, y, z), foot);
        vec3 out1 = vec3(-into * cos(phi), sin(phi)), out2 = vec3(into * sin(phi), cos(phi));
        heldN = normalize(mix(heldN, vec3(up * m.x, 0.0) + out1 * m.y + out2 * m.z, foot));
      }
      q = mix(q, held, hold); m = normalize(mix(m, heldN, hold));
    }
    if (hold > 0.0 && aPart > 4.5 && aPart < 5.5) { // (the stiff tail bends in till its tip rests on the bark)
      vec3 root = rotZ(aPivot, body, ${f(tilt)}); float bend = ${f(c.tail)} * hold * min(1.0, length(q.xy - root.xy) / ${f(c.tailLength)});
      q = rotZ(q, root, bend); m = rotZ(m, zero, bend);
    }`;
// rig.hover, a bird that hangs in the air at a flower (hummingbird.js has the numbers): how far into it, 0 to 1, travels in the gait slot below 0.
// The wings sweep forward and back about the world's upright, turning over at each end, in place of the up and down beat.
export const hoverSlot = hold => hold < 0.001 ? 0 : -Math.min(hold, 1);
export const birdHover = ({ hover: h }) => `
          float hang = clamp(-aAnim.y, 0.0, 1.0);
          birdBlur = hang * ${f(h.blur)}; birdTick = fract(ph * 5.37);
          if (hang > 0.0) {
            float t = ph * uFlap, w = aBird.w, stroke = clamp(1.5 * cos(t), -1.0, 1.0);
            vec3 up = vec3(${f(Math.sin(h.pitch))}, ${f(Math.cos(h.pitch))}, 0.0), r = aExt - aPivot, hn = aExtN;
            float twist = (1.5708 - ${f(Math.PI / 2 - h.attack)} * stroke - ${f(h.pitch)}) * w, sweep = side * ${f(h.sweep)} * sin(t) * w;
            r.x += ${f(h.straight)} * abs(r.z) * w;
            r = rotZ(r, zero, twist); hn = rotZ(hn, zero, twist);
            r += up * abs(r.z) * (${f(h.eight)} * sin(2.0 * t) + 0.10) * w;
            r = r * cos(sweep) + cross(up, r) * sin(sweep) + up * dot(up, r) * (1.0 - cos(sweep));
            hn = hn * cos(sweep) + cross(up, hn) * sin(sweep) + up * dot(up, hn) * (1.0 - cos(sweep));
            p = mix(p, aPivot + r, hang); n = normalize(mix(n, hn, hang) + vec3(0.0, 0.0001, 0.0));
          }`;
// Feathers move in the flat, flying frame (their pivots and spread pose are stored in it); birdBlend stands them up.
// A tail held cocked at rest (rig.cocked) comes down with the body levelling out, not with the wings opening.
export const birdFold = rig => `
  ${rig.cocked ? 'float open = tail ? birdLevel(aAnim.z) : fly;' : ''}
  p = mix(rotZ(position, ${at(...rig.pivot)}, -${f(rig.tilt)}), aExt, ${rig.cocked ? 'open' : 'fly'}); n = normalize(mix(rotZ(faunaNormal, vec3(0.0), -${f(rig.tilt)}), aExtN, ${rig.cocked ? 'open' : 'fly'}));`;
// rig.crest: a raised crest lies back along the crown as the body levels out to fly, bending from its root, so it never tears.
// rig.stretch: a long neck reaches out ahead in the air: it swings down from its root and the head turns back level.
export const birdNod = rig => rig.sneck ? neckBend(rig) : `${rig.stretch ? `{ float lay = birdLevel(aAnim.z), along = 0.45 * (position.x - ${f(rig.neck[0])}) + 0.89 * (position.y - ${f(rig.neck[1])});${rig.stretch.hang ? `
    along += ${f(rig.stretch.hang.by)} * smoothstep(0.0, ${f(rig.stretch.hang.soft)}, ${f(rig.stretch.hang.root[0])} - position.x) * smoothstep(0.0, ${f(rig.stretch.hang.soft)}, position.y - max(${f(rig.stretch.hang.root[1])} - ${f(rig.stretch.hang.slope)} * (${f(rig.stretch.hang.root[0])} - position.x), ${f(rig.stretch.hang.above)})); // (stretch.hang: a crest hanging down behind the neck goes with the head)` : ''}
    float up = ${f(rig.stretch.turn)} * lay * smoothstep(${f(rig.stretch.head[0])}, ${f(rig.stretch.head[1])}, along), down = -${f(rig.stretch.turn)} * lay * smoothstep(${f(rig.stretch.neck[0])}, ${f(rig.stretch.neck[1])}, along);
    p = rotZ(rotZ(p, ${at(...rig.stretch.nape)}, up), ${at(...rig.stretch.root)}, down); n = rotZ(n, zero, up + down);
    p += vec3(${f(rig.stretch.reach * 0.93)}, ${f(rig.stretch.reach * 0.37)}, 0.0) * lay * smoothstep(${f(rig.stretch.neck[0])}, ${f(rig.stretch.head[1])}, along); }
  ` : ''}${rig.crest ? `float lie = ${f(rig.crest.back)} * birdLevel(aAnim.z) * smoothstep(${f(rig.crest.from)}, ${f(rig.crest.to)}, position.y); p = rotZ(p, ${at(...rig.crest.root)}, lie); n = rotZ(n, zero, lie); ` : ''}float nod = (-min(g, 1.0) * uHead * (1.0 - birdLevel(aAnim.z)) ${rig.hover ? `- ${f(rig.hover.pitch)} * clamp(-aAnim.y, 0.0, 1.0) ` : ''}+ ${f(rig.tilt)} * birdLevel(aAnim.z)) * aBird.w;${rig.cling ? ` nod = mix(nod, -mix(${f(rig.cling.look)}, ${f(rig.cling.strike)}, clamp(g, 0.0, 1.0)) * aBird.w, birdHold());` : ''}`;
// Hopping, the feet leave and land together: they trail as it springs and reach ahead as it comes down.
// In the air the toes close up. rig.step gives a walking bird a true step.
export const birdLeg = (rig, hops) => `
  ${hops ? 'swing = -sin(2.0 * ph) * uLeg * gait * walkShare() * (1.0 - fl) - fl * 1.35 * (1.0 - reach) + reach * 0.6 - tuck * 1.1;' : ''}
  ${!hops && rig.step ? `{ // (a bird that walks in long strides, rig.step: how high it lifts a foot, its leg's length and swing: the foot stays flat, the planted one on the ground)
    float amount = gait * (1.0 - fl) * (1.0 - tuck), turn = asin(0.97 * sin(ph + off)) * ${f(2 / Math.PI)} * uLeg * amount * walkShare(), reachDown = aPivot.y - ${f(rig.ankle[1])};
    swing += turn - sin(ph + off) * uLeg * amount * walkShare(); // (an even sweep back, so a planted foot keeps pace with the ground)
    vec3 ankle = vec3(${f(rig.ankle[0])}, ${f(rig.ankle[1])}, aPivot.z);
    ${rig.step.hock ? hockFold(rig) : ''}float foot = 1.0 - smoothstep(${f(rig.ankle[1])}, ${f(rig.ankle[1] * 2.2)}, position.y), down = clamp((aPivot.y - position.y) / reachDown, 0.0, 1.0);
    p = rotZ(p, ankle, -turn * foot); n = rotZ(n, zero, -turn * foot);
    p += rotZ(vec3(0.0, down * (${f(rig.step.lift)} * max(0.0, cos(ph + off)) * amount - reachDown * (1.0 - cos(turn)) - (ankle.x - aPivot.x) * sin(turn)), 0.0), zero, -swing);
  }` : ''}
  ${rig.footFold ? `{ float trail = -${f(rig.footFold)} * fl * (1.0 - reach) * (1.0 - smoothstep(${f(rig.ankle[1])}, ${f(rig.ankle[1] * 2.2)}, position.y)); p = rotZ(p, vec3(${f(rig.ankle[0])}, ${f(rig.ankle[1])}, aPivot.z), trail); n = rotZ(n, zero, trail); } // (rig.footFold: big feet trail back in line with the leg in the air, not hanging from it)
  ` : ''}${rig.footBack ? `{ float back = -${f(rig.footBack)} * fl * (1.0 - reach) * (1.0 - smoothstep(${f(rig.ankle[1])}, ${f(rig.ankle[1] * 2)}, position.y)); vec3 ankle = vec3(${f(rig.ankle[0])}, ${f(rig.ankle[1])}, aPivot.z); p = rotZ(p, ankle, back); n = rotZ(n, zero, back); } // (rig.footBack: big webbed feet trail behind in the air, soles up)
  ` : ''}p = mix(p, vec3(${f(rig.ankle[0])}, ${f(rig.ankle[1])}, aPivot.z), ${rig.toesOut ?? 0.55} * fl * (1.0 - reach) * (1.0 - smoothstep(${f(rig.ankle[1])}, ${f(rig.ankle[1] * 2)}, position.y)));`;
// rig.step.hock: a long leg lifts its foot by folding at the hock, knee forward and shank back, the toes hanging, not by drawing up shorter.
const hockFold = ({ step: { hock, fold } }) => `{ float lift = ${f(fold)} * max(0.0, cos(ph + off)) * amount; vec3 hock = vec3(${f(hock[0])}, ${f(hock[1])}, aPivot.z);
      float shank = 1.0 - smoothstep(${f(hock[1] * 0.94)}, ${f(hock[1] * 1.06)}, position.y);
      p = rotZ(rotZ(p, hock, -2.0 * lift * shank), aPivot, lift); n = rotZ(n, zero, lift - 2.0 * lift * shank); ankle = rotZ(rotZ(ankle, hock, -2.0 * lift), aPivot, lift); }
    `;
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
      ${rig.legIn ? `l.z -= aPivot.z * ${f(rig.legIn)} * lay * (1.0 - reach); // (rig.legIn: wide-set legs draw in under the narrow rump in the air)
      ` : ''}      ${rig.thighUp ? `if (aBird.w < 0.99) { l = mix(l, q + vec3(0.0, ${f(rig.thighUp)}, 0.0), lay * (1.0 - reach)); tuck = 0.0; } // (a deep thigh draws up into the belly in flight, not back with the shank, which crumpled it)
      ` : ''}q = mix(q, l, aBird.w); m = normalize(mix(m, rotZ(objectNormal, zero, tuck), aBird.w));
    }
    ${rig.thighFlat ? `if (aPart < 2.5 && aBird.w < 0.99 && position.x > ${f(rig.thighFlat.from)} && position.x < ${f(rig.thighFlat.to)}) { // (rig.thighFlat, the belly's own surface: in the air a long thigh presses flat against it)
      float air = lay * ${rig.laden ? '(1.0 - smoothstep(0.0, 0.15, reach))' : '(1.0 - reach)'}, dx = position.x - ${f(rig.thighFlat.x)}, belly = ${f(rig.thighFlat.y)} + ${rig.thighFlat.along.toFixed(5)} * dx * dx + ${rig.thighFlat.across.toFixed(5)} * position.z * position.z;
      q = mix(q, rotZ(vec3(position.x, max(position.y, belly), position.z), body, turn), air);
      m = normalize(mix(m, rotZ(position.y < belly ? normalize(vec3(2.0 * ${rig.thighFlat.along.toFixed(5)} * dx, -1.0, 2.0 * ${rig.thighFlat.across.toFixed(5)} * position.z)) : normal, zero, turn), air));
    }
    ` : ''}${rig.cling ? birdCling(rig) : ''}
    faunaPosition = q; objectNormal = m;${rig.skyward ? '\n    birdUp = normalize(mat3(instanceMatrix) * m).y; // (rig.skyward: how far this face looks up, 1 at the sky, for the coat)' : ''}${rig.facing ? '\n    birdFace = normalize((viewMatrix * vec4(mat3(instanceMatrix) * m, 0.0)).xyz).z; // (rig.facing: how squarely this face meets the eye, for a throat that shines)' : ''}
  }`;

// rig.sneck, a long neck (herons): a chain of short straight lengths along its middle line, each turned to where the pose points it, so
// it folds back in the air, uncoils to strike and stretches up without ever growing or pinching. aBird.w is how far along the line a
// point lies (NECK_LINE in form.py), 1 the skull and all that goes with it. neckTurns: how far each length turns, body frame.
function neckTurns(rig) {
  const { line, fold, foldSkull, strike, strikeSkull, alert, alertSkull } = rig.sneck, n = line.length - 1;
  const rest = Array.from({ length: n }, (_, i) => Math.atan2(line[i + 1][1] - line[i][1], line[i + 1][0] - line[i][0])), long = rest.map((_, i) => Math.hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]));
  const all = long.reduce((a, b) => a + b), ends = [0]; for (const l of long) ends.push(ends.at(-1) + l / all);
  // (body tipped level by tilt in the air, and nose down by tip as it strikes: taken off, or the pose would count them twice)
  const turns = (pose, skull, lean) => [...pose.map((a, i) => a + lean - rest[i]), skull + lean];
  return { n, rest, long, ends, fold: turns(fold, foldSkull, rig.tilt), strike: turns(strike, strikeSkull, rig.tip), alert: turns(alert, alertSkull, 0) };
}
function neckBend(rig) {
  const t = neckTurns(rig), n = t.n, list = a => a.map(f).join(', ');
  return `{ // (rig.sneck)
    float lay = birdLevel(aAnim.z), air = lay * (1.0 - 0.5 * clamp(aAnim.z - 1.0, 0.0, 1.0) * (1.0 - step(2.5, aAnim.z))), down = clamp(g, 0.0, 1.0) * (1.0 - lay), high = clamp(-g, 0.0, 1.0) * (1.0 - lay);
    const float REST[${n}] = float[${n}](${list(t.rest)}); const float LONG[${n}] = float[${n}](${list(t.long)}); const float END[${n + 1}] = float[${n + 1}](${list(t.ends)});
    const float FOLD[${n + 1}] = float[${n + 1}](${list(t.fold)}); const float STRIKE[${n + 1}] = float[${n + 1}](${list(t.strike)}); const float ALERT[${n + 1}] = float[${n + 1}](${list(t.alert)});
    float s = aBird.w, was = 0.0, mid = 0.0, bend = 0.0; vec2 from = ${`vec2(${f(rig.sneck.line[0][0])}, ${f(rig.sneck.line[0][1])})`}, to = from;
    for (int i = 0; i < ${n}; i++) {
      float turn = FOLD[i] * air + STRIKE[i] * down + ALERT[i] * high, part = clamp((s - END[i]) / (END[i + 1] - END[i]), 0.0, 1.0) * LONG[i], a = REST[i], here = 0.5 * (END[i] + END[i + 1]);
      from += part * vec2(cos(a), sin(a)); to += part * vec2(cos(a + turn), sin(a + turn));
      bend += (turn - was) * clamp((s - mid) / (here - mid), 0.0, 1.0); was = turn; mid = here; // (the skin's own turn eases from one length to the next)
    }
    bend += (FOLD[${n}] * air + STRIKE[${n}] * down + ALERT[${n}] * high + ${f(rig.sneck.toss)} * clamp(-g - 1.0, 0.0, 1.0) * high - was) * clamp((s - mid) / (1.0 - mid), 0.0, 1.0);
    p = rotZ(p, vec3(from, 0.0), bend) + vec3(to - from, 0.0); n = rotZ(n, zero, bend);
  }
  float nod = 0.0;`;
}
// The same bend for a point of the head (the bill's tip), by the fly and head slots.
function skullAt(rig, x, y, fly, dip) {
  const t = rig.sneck.turns ||= neckTurns(rig), lay = birdLay(fly), reach = fly > 2.5 ? 0 : Math.max(0, Math.min(1, fly - 1));
  const air = lay * (1 - 0.5 * reach), down = Math.max(0, Math.min(1, dip)) * (1 - lay), high = Math.max(0, Math.min(1, -dip)) * (1 - lay), turn = i => t.fold[i] * air + t.strike[i] * down + t.alert[i] * high;
  let [tx, ty] = rig.sneck.line[0]; const [fx, fy] = rig.sneck.line[t.n], a = turn(t.n) + rig.sneck.toss * Math.max(0, Math.min(1, -dip - 1)) * high;
  for (let i = 0; i < t.n; i++) { tx += t.long[i] * Math.cos(t.rest[i] + turn(i)); ty += t.long[i] * Math.sin(t.rest[i] + turn(i)); }
  return [tx + (x - fx) * Math.cos(a) - (y - fy) * Math.sin(a), ty + (x - fx) * Math.sin(a) + (y - fy) * Math.cos(a)];
}
export const birdLay = fly => fly >= SETTLE ? fly - SETTLE : fly > 4.5 ? 0 : fly > 2.5 ? 1 : Math.max(0, Math.min(1, fly));
// How far a long-necked bird must reach (the head slot, 0 to 1) for its bill's tip to come down to a height above its soles, in model units.
const tipAt = new THREE.Vector3();
export function reachTo(rig, height) {
  let lo = 0, hi = 1;
  for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2; if (billAt(rig, 0, tipAt, mid).y > height) lo = mid; else hi = mid; }
  return hi;
}

// Where the bill is, in model units, for a twig or a berry carried in it: standing, or laid out in flight.
// dip, nod: how far its head is down as it stands (the head slot) and how far that turns the neck, for a catch beaten on a perch.
// hold: how far it is into its cling on a trunk.
// hang: how far a hummingbird is into its hover, bill level (rig.hover).
export function billAt(rig, fly, out, dip = 0, nod = 0, hold = 0, hang = 0) {
  const lay = birdLay(fly) * rig.tilt, turn = (x, y, [px, py], a) => [px + (x - px) * Math.cos(a) - (y - py) * Math.sin(a), py + (x - px) * Math.sin(a) + (y - py) * Math.cos(a)];
  const down = 1 - lay / rig.tilt, far = rig.stretch;
  const bill = far ? turn(...turn(rig.mouth[0], rig.mouth[1], far.nape, far.turn * (1 - down)), far.root, -far.turn * (1 - down)).map((v, i) => v + far.reach * (1 - down) * [0.93, 0.37][i]) : rig.mouth; // (at the end of a neck stretched out in flight)
  if (rig.sneck) { const [x, y] = turn(...turn(...skullAt(rig, rig.mouth[0], rig.mouth[1], fly, dip), rig.pivot, -lay), rig.hip, -rig.tip * Math.max(0, Math.min(1, dip)) * down); return out.set(x, y, 0); }
  const [x, y] = turn(...turn(...turn(bill[0], bill[1], rig.neck, (lay - (hang && rig.hover.pitch * hang) - Math.min(dip, 1) * nod * down) * (1 - hold) - (hold && rig.cling.look + (rig.cling.strike - rig.cling.look) * dip) * hold), rig.pivot, -lay), rig.hip, -rig.tip * Math.max(0, Math.min(1, dip)) * down * (1 - hold));
  return out.set(x, y, 0);
}

// Where a hunting bird's closed feet are, in model units, for the catch it flies off with, by the fly slot (rig.laden: how far its legs
// reach down with it, of a landing reach; rig.leg: a leg's own hinge; rig.toes: the middle of the foot). The same turns as birdLeg and birdBlend.
export function gripAt(rig, fly, out) {
  const lay = birdLay(fly), reach = fly > 2.5 ? 0 : Math.max(0, Math.min(1, fly - 1));
  const spin = ([x, y], [px, py], a) => [px + (x - px) * Math.cos(a) - (y - py) * Math.sin(a), py + (x - px) * Math.sin(a) + (y - py) * Math.cos(a)];
  const tucked = lay * (1 - reach), foot = spin(rig.toes, rig.ankle, -(rig.footFold || 0) * tucked), hinge = spin(rig.leg, rig.pivot, -rig.tilt * lay);
  for (const i of [0, 1]) foot[i] += (rig.ankle[i] - foot[i]) * 0.55 * tucked;
  const [x, y] = spin(foot, rig.leg, -1.35 * tucked + 0.6 * reach - rig.legTuck * tucked);
  return out.set(x + hinge[0] - rig.leg[0], y + hinge[1] - rig.leg[1] + rig.legLift * tucked, 0);
}
