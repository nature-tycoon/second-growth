// Each bull's own rack (decision 0092), for a species with `varies.rack`: the one sculpted rack made larger or
// smaller, wider or narrower, swept further up or back, and a little uneven side to side. Drawing only, from the
// animal's id, so it is the same rack every year, in velvet and hard. Each side turns about its own root, more and
// more away from it (FIRM), so the base stays seated on the skull and the beam bends instead of hinging.
// rackPoint is the shader's rackShape in JavaScript: change both together (rack-shape-check).
import { hash2 } from '../../rng.js';

// (size and uneven: shares of its length; the turns in radians)
export const RACK = { size: 0.1, spread: 0.13, sweep: 0.1, uneven: 0.05 };
// Root of the right antler, and where the shaping starts and is whole, in the elk's own units (times motion.elk.unit).
const ROOT = [0.6482, 1.3598, 0.0517], FIRM = [0.06, 0.24];
// The vertex's part (aPart) for an antler of the sculpted deer: still the head (8) to everything else.
export const RACK_PART = 8.25;

// Four steps of -3..3 in one whole number, which rides in fours on aEar.y as the coat does on aEar.x (individual.js).
const STEPS = 3, SPAN = STEPS * 2 + 1, SALTS = [71, 83, 97, 109];
const step = (id, salt) => Math.min(SPAN - 1, Math.floor(hash2(id, salt, 92) * SPAN)) - STEPS;
export const rackNumber = (def, id) => def.varies?.rack && def.sprite.antlers && id != null ? SALTS.reduceRight((n, salt) => n * SPAN + step(id, salt), 0) : 0;
// The number back as [size, spread, sweep, uneven], each -1..1.
export function rackOf(n) {
  const out = [];
  for (let k = 0; k < 4; k++) { const up = Math.floor((n + STEPS) / SPAN); out.push((n - SPAN * up) / STEPS); n = up; }
  return out;
}

// Where a point of the sculpted rack (model units) goes.
export function rackPoint(unit, x, y, z, [size, spread, sweep, uneven]) {
  const side = z < 0 ? -1 : 1, [rx, ry, rz] = ROOT.map(v => v * unit);
  let dx = x - rx, dy = y - ry, dz = z * side - rz;
  const t = Math.min(1, Math.max(0, (Math.hypot(dx, dy, dz) / unit - FIRM[0]) / (FIRM[1] - FIRM[0]))), w = t * t * (3 - 2 * t);
  const k = 1 + w * (RACK.size * size + RACK.uneven * uneven * side), out = w * (RACK.spread * spread + RACK.uneven * uneven * side), up = -w * RACK.sweep * sweep;
  const c = Math.cos(out), s = Math.sin(out), e = Math.cos(up), f = Math.sin(up);
  [dy, dz] = [dy * c - dz * s, dz * c + dy * s];
  [dx, dy] = [dx * e - dy * f, dy * e + dx * f];
  return [rx + dx * k, ry + dy * k, side * (rz + dz * k)];
}

// How much further ahead the lowered rack reaches than the sculpted one, in model units at scale 1, fitted to
// rackPoint. Sparring bulls stand off by GIVE of it, each for his own, so racks meet and faces stay clear.
const GIVE = 0.75;
export function rackStandoff(def, id) {
  const n = rackNumber(def, id);
  if (!n) return 0;
  const [size, spread, sweep] = rackOf(n);
  return GIVE * (1.38 * size - 0.82 * spread + 0.55 * sweep);
}

export const rackRoot = unit => [...ROOT.map(v => v * unit), unit];
const f = v => v.toFixed(4);
export const RACK_GLSL = `
  uniform vec4 uRack; // (the right antler's root, and the model's unit)
  void rackShape(inout vec3 p, inout vec3 n) {
    if (abs(aPart - ${RACK_PART}) > 0.1) return;
    float v = floor(aEar.y * 0.25 + 0.5);
    if (v == 0.0) return;
    vec4 r; // (size, spread, sweep, uneven; the half below as in individual.js)
    for (int k = 0; k < 4; k++) { float up = floor((v + ${STEPS}.5) / ${SPAN}.0); r[k] = (v - ${SPAN}.0 * up) / ${STEPS}.0; v = up; }
    // (a carcass's skull carries the sculpted rack, so his eases into it before the bones show: carcass-decay.js)
    if (aAnim.x < -99999.0) r *= 1.0 - smoothstep(0.0, 0.25, carcassDecay().x);
    float side = p.z < 0.0 ? -1.0 : 1.0;
    vec3 d = vec3(p.xy, p.z * side) - uRack.xyz;
    float w = smoothstep(${f(FIRM[0])}, ${f(FIRM[1])}, length(d) / uRack.w);
    float turn = w * (${f(RACK.spread)} * r.y + ${f(RACK.uneven)} * r.w * side), up = -w * ${f(RACK.sweep)} * r.z;
    d = rotZ(rotX(d, vec3(0.0), turn), vec3(0.0), up) * (1.0 + w * (${f(RACK.size)} * r.x + ${f(RACK.uneven)} * r.w * side));
    p = uRack.xyz + d; p.z *= side;
    n.z *= side; n = rotZ(rotX(n, vec3(0.0), turn), vec3(0.0), up); n.z *= side;
  }
`;
