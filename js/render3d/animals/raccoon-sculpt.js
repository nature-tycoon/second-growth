// The Pacific Northwest raccoon, sculpted in Blender (tools/raccoon-studio). Coordinates in the
// asset are side-plate pixels: x forward, y to the side, h up from the soles.
// Every point rides one joint (aPart), held by a weight that fades out into the trunk, so the one
// continuous skin bends instead of tearing. The weight travels in aPivot.z (in units of HIP).
// aExt and aExtN carry the crouched drinking pose, as on the otter; an ear's points keep EAR_FLAG there.
import * as T from 'three';
import { P, EAR_FLAG } from './model-core.js';
import Usual from '../../../assets/raccoon/Usual.js';

// Only the usual skin needs to block spawning or a cold start.
const levels = { Usual }, requests = new Map(), coats = new Map();
export function loadRaccoonLevel(level) {
  if (levels[level]) return Promise.resolve();
  if (!requests.has(level)) requests.set(level, import('../../../assets/raccoon/' + level + '.js').then(({ default: data }) => { levels[level] = data; }));
  return requests.get(level);
}
export function raccoonReady(level) {
  if (levels[level]) return true;
  if (!requests.has(level)) loadRaccoonLevel(level).catch(console.warn);
  return false;
}
if (typeof window === 'undefined') await Promise.all(['Far', 'Close'].map(loadRaccoonLevel));

const SPAN = 880; // (plate pixels to one sprite length: head and body as long as the old build's)
const HIP = 62, EAR_ROOT = [1191, 599, 95], EAR_AXIS = [-0.216, 0.972, 0.088];
const raw = (data, Type) => new Type(Uint8Array.from(atob(data), c => c.charCodeAt(0)).buffer);

export function raccoonSkin(m, s) {
  const wanted = s.far ? 'Far' : m.close ? 'Close' : 'Usual', level = raccoonReady(wanted) ? wanted : 'Usual', record = levels[level];
  const unit = s.len / SPAN, point = (x, y, h) => [(x - 800) * unit, h * unit, -y * unit];
  const place = raw(record.place, Int16Array), uv = raw(record.uv, Uint16Array), turn = raw(record.turn, Int8Array), tag = raw(record.tag, Uint8Array);
  const g = m.sculpt = new T.BufferGeometry(), count = tag.length / 5, c = new T.Color(), n = new T.Vector3();
  const attr = (k, size = 3) => { const a = new T.BufferAttribute(new Float32Array(size * count), size); g.setAttribute(k, a); return a; };
  const pos = attr('position'), normal = attr('normal'), color = attr('color'), map = attr('uv', 2), parts = attr('aPart', 1), pivot = attr('aPivot'), ext = attr('aExt'), en = attr('aExtN');
  const neck = point(1040, 0, 480), dock = point(505, 0, 378), hind = point(600, 0, 480), fore = point(945, 0, 480);
  for (let i = 0; i < count; i++) {
    const j = 6 * i, k = 5 * i, id = tag[k], hold = tag[k + 1] / 255, ear = id === 9, y = place[j + 1] / 16;
    pos.setXYZ(i, ...point(place[j] / 16, y, place[j + 2] / 16));
    ext.setXYZ(i, ...point(place[j + 3] / 16, place[j + 4] / 16, place[j + 5] / 16));
    n.set(turn[j], turn[j + 2], -turn[j + 1]).normalize(); normal.setXYZ(i, n.x, n.y, n.z);
    n.set(turn[j + 3], turn[j + 5], -turn[j + 4]).normalize(); en.setXYZ(i, n.x, n.y, n.z);
    if (ear) en.setXYZ(i, EAR_AXIS[0] * EAR_FLAG, EAR_AXIS[1] * EAR_FLAG, -Math.sign(y) * EAR_AXIS[2] * EAR_FLAG);
    map.setXY(i, uv[2 * i] / 65535, uv[2 * i + 1] / 65535);
    c.setRGB(tag[k + 2] / 255, tag[k + 3] / 255, tag[k + 4] / 255, T.SRGBColorSpace); color.setXYZ(i, c.r, c.g, c.b);
    const leg = id >= P.LEG_FL && id <= P.LEG_BR, at = leg ? (id < 2.5 ? fore : hind) : id === P.TAIL ? dock : ear || id === P.HEAD ? neck : [0, 0, 0];
    parts.setX(i, ear ? P.HEAD : id);
    pivot.setXYZ(i, at[0], at[1], (leg && y > 0 ? -1 : 1) * hold * HIP * unit);
  }
  g.setIndex(new T.BufferAttribute(raw(record.index, Uint16Array), 1));
  g.userData.raccoonLevel = level;
  m.eyeAt = point(1325, -72, 576); m.eyePivot = neck; m.noseAt = point(1430, 0, 516);
  m.earMarks = { base: point(EAR_ROOT[0], -EAR_ROOT[2], EAR_ROOT[1]), tip: point(1166, -112, 728) };
  return { sink: 334 * unit, leg: 0.42, stride: 641 * unit, bob: 6 * unit, tail: 0.16, head: 0.7, raccoonSkin: true, bakedEyes: true };
}

export function applyRaccoonCoat(mat, g) {
  if (typeof document === 'undefined') return;
  const level = g.userData.raccoonLevel;
  if (!coats.has(level)) coats.set(level, new T.TextureLoader().loadAsync(new URL('../../../assets/raccoon/' + level + '.png', import.meta.url).href).then(t => {
    t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
  }));
  // (the baked point colours stand in until the coat arrives)
  mat.userData.coatReady = coats.get(level).then(t => { mat.map = t; mat.vertexColors = false; mat.needsUpdate = true; }).catch(console.warn);
}

// ---- the joints, spliced into the shared animation shader (animal-material.js)
const f = v => v.toFixed(4), hold = `(abs(aPivot.z) * ${f(SPAN / HIP)} / uLength)`;
export const RACCOON = {
  earRoot: `vec3(${f((EAR_ROOT[0] - 800) / SPAN)}, ${f(EAR_ROOT[1] / SPAN)}, sign(position.z) * ${f(EAR_ROOT[2] / SPAN)}) * uLength`,
  // An ear turns from its tip down to a still root, then rides the skull whole.
  ear: `bool pinna = dot(aExtN, aExtN) > ${f(EAR_FLAG * EAR_FLAG / 2)}; if (pinna) { p = mix(position, p, ${hold}); n = normalize(mix(faunaNormal, n, ${hold})); }`,
  // Standing, the whole body goes down (lower). On the move only the head dips, so the paws stay planted.
  head: `g = min(g, 0.0) + max(g, 0.0) * 0.5 * smoothstep(0.05, 0.3, gait);`,
  nod: `float nod = -min(g, 1.0) * uHead * (pinna ? 1.0 : ${hold});`,
  // The returning leg folds: elbow back, knee forward, the paw trailing a little.
  step: `
    float level = clamp(position.y / aPivot.y, 0.0, 1.0), tucked = 4.0 * back * (1.0 - back) * min(gait, 1.0);
    stepX += (aPart < 2.5 ? -0.13 : 0.10) * aPivot.y * tucked * 4.0 * level * (1.0 - level) - 0.05 * aPivot.y * tucked * (1.0 - smoothstep(0.08, 0.25, level));`,
  leg: `if (aPart > 0.5 && aPart < 4.5) { p = mix(position, p, ${hold}); n = normalize(mix(faunaNormal, n, ${hold})); }`,
  tail: `float brush = ${hold}; vec3 dock = vec3(aPivot.xy, 0.0);
    sway *= brush; p = rotY(p, dock, sway); n = rotY(n, zero, sway);
    float carry = -(0.10 * smoothstep(0.3, 1.0, gait) + 0.16 * smoothstep(1.0, 1.3, gait) + 0.025 * sin(ph - 0.9) * gait + crouch / uLength * 2.6) * brush; // (up a little at speed, and clear of the ground in a crouch)
    p = rotZ(p, dock, carry); n = rotZ(n, zero, carry);`,
  lower: `
    float reach = clamp(aAnim.w, 0.0, 1.0) * (1.0 - smoothstep(0.05, 0.3, aAnim.y));
    if (reach > 0.0) {
      faunaPosition = mix(faunaPosition, aExt, reach);
      if (dot(aExtN, aExtN) < 2.0) objectNormal = normalize(mix(objectNormal, aExtN, reach));
      else objectNormal = rotZ(objectNormal, vec3(0.0), -1.0123 * reach); // (an ear's normal tips with the skull, 58 degrees: pose.py PITCH)
    }`,
};
