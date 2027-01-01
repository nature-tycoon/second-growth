// Ears ride the head (decision 0043, Cole 2026-12-06: "when the rabbits bend down their ears get stuck
// like the deer antlers were"). Every ear (model-core pinna on the head part) is a skull piece
// (SKULL_Z), so it turns with the head as one: in a grazer's neck dip (neck-dip.js dipPoint) and in
// the old nod about the head's pivot, which turns skull pieces fully and fades only the neck behind
// the pivot (animal-material.js). Checked on every species with ears, usual and close-up model: ears
// on the skull; the shader's nod turns the skull fully; ears keep their distance to the eye through
// the dip (rigid); no ear goes
// below the ground with the head fully down. Ears by mood (ear-mood.js): every pinna on the head is marked
// (root in aExt, axis in aExtN) and its model has mo.ears; in every mood's pose (earPoint, the shader's
// earTurn) the ear keeps its root, its tip never goes below level behind the root (into the neck), and
// with the head down it stays out of the ground; the shader turns the ear before the nod or dip.
// node tools/ear-ride-check.mjs
import { register } from 'node:module';
import { readFileSync } from 'node:fs';
register('./three-loader.mjs', import.meta.url);
const { buildSpecies } = await import('../js/render3d/animals/animal-model.js');
const { dipPoint, DIP_MAX } = await import('../js/render3d/animals/neck-dip.js');
const { SKULL_Z } = await import('../js/render3d/animals/model-core.js');
const { createAnimals } = await import('../js/data/animals.js');
const { EAR_POSES, earPoint } = await import('../js/render3d/animals/ear-mood.js');
const { trait } = await import('../js/data/animal-kinds.js');
const MOODY = ['pnw:rabbit', 'weald:hare', 'pnw:deer', 'weald:reddeer', 'weald:pony', 'serengeti:zebra', 'pnw:cougar', 'serengeti:leopard', 'pnw:coyote', 'weald:fox', 'pnw:bear'];

const MAPS = ['pnw', 'serengeti', 'amazon', 'sumatra', 'chinandega', 'atlanta', 'weald'];
const MUST = ['sumatra:gajah', 'pnw:rabbit', 'atlanta:cottontail', 'weald:rabbit', 'weald:hare', 'pnw:deer', 'pnw:elk', 'weald:fallow', 'serengeti:zebra', 'serengeti:elephant', 'amazon:capybara', 'amazon:tapir'];
const HEAD = 8;
let fails = 0, n = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('FAIL', msg); } };

// the shader's old nod must turn the skull fully (the fade only for the neck)
const src = readFileSync(new URL('../js/render3d/animals/animal-material.js', import.meta.url), 'utf8');
ok(/uHead \* \(aPivot\.z > 0\.5 \? 1\.0 : smoothstep\(/.test(src), 'animal-material.js: the old nod no longer turns skull pieces (aPivot.z > 0.5) fully');
// (and turns an ear by mood first, about its own root, as earPoint does: the same clamp)
ok(/\} else if \(aPart > 7\.5\) \{\s*\$\{motion\.canopyFeet \? '' : 'earTurn\(p, n\);'\}/.test(src), 'animal-material.js: earTurn no longer runs first in the head branch (before the nod or dip)');
for (const bit of ['float sw = aEar.z * side > 0.0 ? abs(aEar.z) : 0.0, t = (aEar.y - sw) * side;', 'vec3 A = vec3(0.0, -Y.z, Y.y) / pl; float phi = atan(-Y.x, pl), want = aEar.x - 4.0 * floor(aEar.x * 0.25 + 0.5) + sw * 0.3;',
  'float b = want > 0.0 ? min(want, max(0.0, ${EAR_BACK.toFixed(2)} - phi)) : max(want, min(0.0, -${EAR_FWD.toFixed(2)} - phi));'])
  ok(src.includes(bit), `animal-material.js earTurn no longer matches earPoint (ear-mood.js): missing \`${bit}\``);
const moody = new Set();

const rot = (x, y, px, py, a) => { const c = Math.cos(a), s = Math.sin(a), dx = x - px, dy = y - py; return [px + dx * c - dy * s, py + dx * s + dy * c]; };
const seen = new Set();
for (const map of MAPS) {
  const list = createAnimals((await import(`../js/data/animals-${map}.js`)).default, map), defs = list.animals || list;
  for (const def of defs) for (const close of [false, true]) {
    const id = `${map}:${def.key}${close ? ' (close)' : ''}`, { geo, motion: mo } = buildSpecies(def, { close });
    const ears = geo.userData.ears || [];
    if (!ears.length) continue;
    const pos = geo.attributes.position, part = geo.attributes.aPart, piv = geo.attributes.aPivot;
    if (part.getX(ears[0][0]) !== HEAD) continue; // (ears on another part, a bird's or a person's: not nodded)
    seen.add(`${map}:${def.key}`); n++;
    // the head's anchor: the eye, or a skull point that isn't an ear
    let eye = mo.eye || mo.eyeSpot;
    if (!eye) for (let i = 0; i < pos.count && !eye; i++) if (part.getX(i) === HEAD && piv.getZ(i) === SKULL_Z && !ears.some(([a, b]) => i >= a && i < b)) eye = [pos.getX(i), pos.getY(i)];
    let ground = Infinity;
    for (let i = 0; i < pos.count; i++) if (part.getX(i) !== HEAD && part.getX(i) !== 5) ground = Math.min(ground, pos.getY(i));
    let off = 0, stretch = 0, below = Infinity;
    for (const [a, b] of ears) for (let i = a; i < b; i++) {
      if (piv.getZ(i) !== SKULL_Z || part.getX(i) !== HEAD) off++;
      if (!eye) continue;
      const x = pos.getX(i), y = pos.getY(i), px = piv.getX(i), py = piv.getY(i), d0 = Math.hypot(x - eye[0], y - eye[1]);
      // the old nod, as the shader draws a skull point: fully about the head's pivot (rigid by the
      // shader test above; here only whether the head fully down puts an ear in the ground)
      if (!mo.dip) below = Math.min(below, rot(x, y, px, py, -(mo.head ?? 0.9))[1] - ground);
      // the neck dip, as dipPoint (and the shader's dipBend) draws it
      if (mo.dip) for (const r of [0.5, 1, DIP_MAX]) {
        const e = dipPoint(mo.dip, eye[0], eye[1], r, [0, 0], false, true), q = dipPoint(mo.dip, x, y, r, [0, 0], false, true);
        stretch = Math.max(stretch, Math.abs(Math.hypot(q[0] - e[0], q[1] - e[1]) - d0) / mo.len);
        if (r === 1) below = Math.min(below, q[1] - mo.dip.ground);
      }
    }
    // ears by mood: marked, and every pose keeps them on the head and out of the neck and the ground
    const ext = geo.attributes.aExt, en = geo.attributes.aExtN;
    let unmarked = 0, marked = 0, sunk = 0, low = Infinity;
    const amp = trait(def, 'earMood') ?? 1;
    for (const [a, b] of ears) {
      const L = Math.hypot(en.getX(a), en.getY(a), en.getZ(a));
      if (L < 3) { unmarked += b - a; continue; } // (an ear of its own build, an elephant's: still)
      marked += b - a;
      const R = [ext.getX(a), ext.getY(a), ext.getZ(a)], Y = [en.getX(a) / L, en.getY(a) / L, en.getZ(a) / L];
      let tip = a, far = 0; for (let i = a; i < b; i++) { const d = Math.hypot(pos.getX(i) - R[0], pos.getY(i) - R[1], pos.getZ(i) - R[2]); if (d > far) { far = d; tip = i; } }
      for (const [bk, tn] of Object.values(EAR_POSES)) for (const sw of [0, 0.9, -0.9]) {
        const pose = [bk * amp, tn * amp, sw * amp], q = earPoint(R, Y, [pos.getX(tip), pos.getY(tip), pos.getZ(tip)], pose);
        if (q[1] < Math.min(pos.getY(tip), R[1] - 0.12 * far) - 1e-6 && q[0] < R[0] - 0.3 * far) sunk++; // (the tip lower than it hangs at rest and below level behind the root: into the neck)
        if (mo.dip && eye) { const g = dipPoint(mo.dip, q[0], q[1], 1, [0, 0], false, true); low = Math.min(low, g[1] - mo.dip.ground); }
      }
    }
    if (mo.ears) moody.add(`${map}:${def.key}`);
    ok(!(marked && unmarked), `${id}: ${unmarked} ear points without their root and axis beside ${marked} with them (model-core pinna)`);
    ok(!!mo.ears === marked > 0 || mo.canopyFeet, `${id}: mo.ears ${!!mo.ears} but ${marked} marked ear points`);
    ok(!sunk, `${id}: ${sunk} ear poses put the tip below level behind its root`);
    ok(!(low < -0.01 * mo.len), `${id}: a posed ear ${(-low / mo.len * 100).toFixed(1)}% of the body below the ground with the head down`);
    ok(!off, `${id}: ${off} ear points not on the skull (they'd stay behind when the head dips)`);
    ok(stretch < 1e-4, `${id}: ears move ${(stretch * 100).toFixed(2)}% of the body off the head in a nod or dip`);
    ok(!(below < -0.01 * mo.len), `${id}: an ear ${(-below / mo.len * 100).toFixed(1)}% of the body below the ground with the head down`);
  }
}
for (const id of MUST) ok(seen.has(id), `${id}: no ears found`);
for (const id of MOODY) ok(moody.has(id), `${id}: its ears don't move by mood (mo.ears)`);
if (fails) { console.log(`${fails} ear checks failed.`); process.exit(1); }
console.log(`Ears ride the head on ${n} models; ${moody.size} species move them by mood.`);
