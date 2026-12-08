// Ears ride the head (decision 0043, Cole 2026-12-06: "when the rabbits bend down their ears get stuck
// like the deer antlers were"). Every ear (model-core pinna on the head part) is a skull piece
// (SKULL_Z), so it turns with the head as one: in a grazer's neck dip (neck-dip.js dipPoint) and in
// the old nod about the head's pivot, which turns skull pieces fully and fades only the neck behind
// the pivot (animal-material.js). Checked on every species with ears, usual and close-up model: ears
// on the skull; the shader's nod turns the skull fully; ears keep their distance to the eye through
// the dip (rigid); no ear goes
// below the ground with the head fully down.
// node tools/ear-ride-check.mjs
import { register } from 'node:module';
import { readFileSync } from 'node:fs';
register('./three-loader.mjs', import.meta.url);
const { buildSpecies } = await import('../js/render3d/animals/animal-model.js');
const { dipPoint, DIP_MAX } = await import('../js/render3d/animals/neck-dip.js');
const { SKULL_Z } = await import('../js/render3d/animals/model-core.js');
const { createAnimals } = await import('../js/data/animals.js');

const MAPS = ['pnw', 'serengeti', 'amazon', 'sumatra', 'chinandega', 'atlanta', 'weald'];
const MUST = ['sumatra:gajah', 'pnw:rabbit', 'atlanta:cottontail', 'weald:rabbit', 'weald:hare', 'pnw:deer', 'pnw:elk', 'weald:fallow', 'serengeti:zebra', 'serengeti:elephant', 'amazon:capybara', 'amazon:tapir'];
const HEAD = 8;
let fails = 0, n = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('FAIL', msg); } };

// the shader's old nod must turn the skull fully (the fade only for the neck)
const src = readFileSync(new URL('../js/render3d/animals/animal-material.js', import.meta.url), 'utf8');
ok(/uHead \* \(aPivot\.z > 0\.5 \? 1\.0 : smoothstep\(/.test(src), 'animal-material.js: the old nod no longer turns skull pieces (aPivot.z > 0.5) fully');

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
    ok(!off, `${id}: ${off} ear points not on the skull (they'd stay behind when the head dips)`);
    ok(stretch < 1e-4, `${id}: ears move ${(stretch * 100).toFixed(2)}% of the body off the head in a nod or dip`);
    ok(!(below < -0.01 * mo.len), `${id}: an ear ${(-below / mo.len * 100).toFixed(1)}% of the body below the ground with the head down`);
  }
}
for (const id of MUST) ok(seen.has(id), `${id}: no ears found`);
if (fails) { console.log(`${fails} ear checks failed.`); process.exit(1); }
console.log(`Ears ride the head on ${n} models.`);
