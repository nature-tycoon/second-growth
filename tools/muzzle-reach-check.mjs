// Grazing and drinking muzzles reach the ground (render3d/animals/neck-dip.js, decision 0043).
// Every grazer with a neck dip, on every map: dipped as reachPose draws it on level ground, its
// lowest head point is on the ground (usual and close-up model); the face hangs about upright and
// the muzzle stays in front of the forehooves; nothing behind the neck base moves (the withers and
// the mane); on a slope (the body pitched) and at a shore (water below the bank) the muzzle meets
// its target, and a high bank is never passed. Elephants (neckDip false) and non-grazers keep the old nod.
// node tools/muzzle-reach-check.mjs [--print]
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const { buildSpecies } = await import('../js/render3d/animals/animal-model.js');
const { dipPoint, reachFor, dipRamp, DIP_MAX } = await import('../js/render3d/animals/neck-dip.js');
const { createAnimals } = await import('../js/data/animals.js');
const { trait } = await import('../js/data/animal-kinds.js');

const print = process.argv.includes('--print');
const MAPS = ['pnw', 'serengeti', 'amazon', 'sumatra', 'chinandega', 'atlanta', 'weald'];
const MUST = ['weald:pony', 'weald:longhorn', 'weald:tauros', 'weald:bison', 'weald:fallow', 'weald:reddeer', 'weald:roedeer', 'weald:tamworth',
  'pnw:deer', 'pnw:elk', 'serengeti:zebra', 'serengeti:wildebeest', 'serengeti:buffalo', 'serengeti:topi', 'serengeti:hartebeest', 'chinandega:cattle', 'sumatra:sambar'];
const NEAR = 0.012; // (of the body length: how close to its target the muzzle must come)
let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('FAIL', msg); } };

const HEAD = 8;
function headPoints(geo) {
  const pos = geo.attributes.position, part = geo.attributes.aPart, pts = [];
  for (let i = 0; i < pos.count; i++) if (part.getX(i) === HEAD) pts.push(pos.getX(i), pos.getY(i));
  return pts;
}
// the lowest head point at r, drawn with the body pitched (nose up positive), over the model's ground
function low(d, pts, r, pitch = 0) {
  let m = Infinity; const o = [0, 0], sp = Math.sin(pitch), cp = Math.cos(pitch);
  for (let k = 0; k < pts.length; k += 2) { dipPoint(d, pts[k], pts[k + 1], r, o); m = Math.min(m, o[0] * sp + (o[1] - d.ground) * cp); }
  return m;
}

const seen = new Set();
for (const map of MAPS) {
  const list = createAnimals((await import(`../js/data/animals-${map}.js`)).default, map), defs = list.animals || list;
  for (const def of defs) {
    const id = `${map}:${def.key}`, { geo, motion: mo } = buildSpecies(def), d = mo.dip;
    if (trait(def, 'idleEat') !== 'graze' || trait(def, 'neckDip') === false) { ok(!d, `${id} has a neck dip but isn't a grazer that lowers its neck`); continue; }
    if (!d) { if (MUST.includes(id)) ok(false, `${id} has no neck dip`); continue; }
    seen.add(id);
    const L = mo.len, pts = headPoints(geo);
    // level ground: the muzzle on the grass
    const r = reachFor(d, 0, 0), flat = low(d, pts, r);
    ok(Math.abs(flat) < NEAR * L, `${id} muzzle ${flat.toFixed(2)} off level ground (r ${r.toFixed(2)})`);
    ok(Math.abs(reachFor(d, 0, 0) * dipRamp(1) - r) < 1e-9 && dipRamp(0.25) < 0.25, `${id} dipRamp: full aim is the full dip, a browse stays raised`);
    // the close-up model, drawn with the usual model's dip
    const close = low(d, headPoints(buildSpecies(def, { close: true }).geo), r);
    ok(Math.abs(close) < 2.5 * NEAR * L, `${id} close-up muzzle ${close.toFixed(2)} off the ground`);
    // the face about upright, the muzzle ahead of the forehooves
    const pos = geo.attributes.position, part = geo.attributes.aPart;
    let nose = null, fx = -Infinity, moved = 0, over = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), p = part.getX(i);
      if (p === HEAD && Math.abs(pos.getZ(i)) < L * 0.03 && y < mo.eye[1] && (!nose || x > nose[0])) nose = [x, y];
      if ((p === 1 || p === 2) && y < L * 0.05) fx = Math.max(fx, x);
      if (p === HEAD && x < d.base[0] - d.band) { const o = dipPoint(d, x, y, r); moved = Math.max(moved, Math.hypot(o[0] - x, o[1] - y)); }
      // (the topline ahead of the withers, dipped: the shoulders' top and the neck with its mane)
      if ((p === HEAD || p === 0) && x > d.base[0] + d.band * 0.5) { const o = dipPoint(d, x, y, r, [0, 0], p === 0); if (o[0] > d.base[0] + d.band) over = Math.max(over, o[1] - d.top); }
    }
    const e = dipPoint(d, mo.eye[0], mo.eye[1], r), n = dipPoint(d, nose[0], nose[1], r), face = Math.atan2(n[1] - e[1], n[0] - e[0]) * 180 / Math.PI;
    ok(face > -115 && face < -45, `${id} face dipped at ${face.toFixed(0)}° (about upright: -115 to -45)`);
    let lowX = 0, lowY = Infinity; for (let k = 0; k < pts.length; k += 2) { const o = dipPoint(d, pts[k], pts[k + 1], r); if (o[1] < lowY) { lowY = o[1]; lowX = o[0]; } }
    ok(lowX > fx + 0.05 * L, `${id} muzzle ${((lowX - fx) / L).toFixed(2)} body lengths ahead of the forehooves (between the legs)`);
    if (print) console.log(`${id} over ${(over / L).toFixed(3)}`);
    ok(moved < 1e-6, `${id} head part behind the neck base moves ${moved.toFixed(3)} (withers or mane lifting)`);
    // on a slope, nose down or up: the muzzle meets the ground there, never under it
    for (const pitch of [-0.3, 0.3]) {
      const target = 0, rr = reachFor(d, target, pitch), h = low(d, pts, rr, pitch);
      // (r 0: the head held up is already at or under the ground, steep downhill on a short neck; the dip adds nothing)
      ok(rr === 0 ? h <= target + NEAR * L : h > target - NEAR * L && (rr >= DIP_MAX - 1e-9 || h < target + NEAR * L), `${id} pitched ${pitch}: muzzle ${h.toFixed(2)} for target ${target}`);
    }
    // at a shore: water a little below the bank (reached), and a high bank (the head stops at it)
    const shore = -0.06 * L, rs = reachFor(d, shore, 0), hs = low(d, pts, rs);
    ok(Math.abs(hs - shore) < NEAR * L || rs >= DIP_MAX - 1e-9 && hs > shore, `${id} drinking: muzzle ${hs.toFixed(2)} for water at ${shore.toFixed(2)}`);
    const bank = 0.15 * L, rb = reachFor(d, bank, 0), hb = low(d, pts, rb);
    ok(hb > bank - NEAR * L && rb < r, `${id} high bank: muzzle ${hb.toFixed(2)} for a bank at ${bank.toFixed(2)}`);
    if (print) console.log(`${id.padEnd(22)} turn ${d.turn.toFixed(2)} tuck ${d.tuck.toFixed(2)} stretch ${d.stretch.toFixed(2)}  flat ${flat.toFixed(2)} close ${close.toFixed(2)} face ${face.toFixed(0)}° ahead ${((lowX - fx) / L).toFixed(2)}`);
  }
}
for (const id of MUST) ok(seen.has(id), `${id} not measured`);
// (the shader's bend must be dipPoint's: the same blend edges, weights and order. animal-material.js)
{
  const glsl = (await import('node:fs')).readFileSync(new URL('../js/render3d/animals/animal-material.js', import.meta.url), 'utf8');
  for (const bit of ["import { BEND as NECK_BEND, HEAD_IN } from './neck-dip.js'",
    'smoothstep(${HEAD_IN[0].toFixed(3)}, ${HEAD_IN[1].toFixed(3)}, dot(p.xy - uDipA.zw, uDipC.xy) / len)',
    'smoothstep(B.x - uDipB.w * 0.3, B.x + uDipB.w * 0.5, p.x) * smoothstep(B.y, B.y + (uDipC.z - B.y) * 0.6, p.y)', ': smoothstep(B.x - uDipB.w, B.x + uDipB.w * 0.2, p.x)',
    'if (s > 0.0) s += uDipB.z * len * g * max(h, min(1.0, s / len))', 'float lb = ${NECK_BEND.toFixed(3)} * len, k = uDipB.x * g / lb, sb = clamp(s, 0.0, lb), a = k * sb',
    'q = B + u * along - nn * down + t * (s - sb) + m * v', 'vec2 o = uDipA.zw; neckBend(o, g, 1.0)', 'float tuck = uDipB.y * g * h', 'p.xy = mix(p.xy, q, w)',
    'if (aAnim.w > 1.5 && g > 0.0 && uDipB.w > 0.0) {\n            dipBend(p, n, g, false);\n          } else {'])
    ok(glsl.includes(bit), `shader dip no longer matches dipPoint (neck-dip.js): missing \`${bit}\``);
  const js = (await import('node:fs')).readFileSync(new URL('../js/render3d/animals/neck-dip.js', import.meta.url), 'utf8');
  for (const bit of ['ss(bx - d.band * 0.3, bx + d.band * 0.5, x) * ss(by, by + (d.top - by) * 0.6, y)', ': ss(bx - d.band, bx + d.band * 0.2, x)',
    'if (s > 0) s += d.stretch * d.len * r * Math.max(h, Math.min(1, s / d.len))', 'out[0] = bx + ux * along - nx * down + tx * rest + mx * v'])
    ok(js.includes(bit), `dipPoint changed (\`${bit}\`): change the shader (dipBend) with it`);
}
// (the kind traits a stray comment once swallowed: rabbits freeze and jink, rodents and pigs graze)
ok(trait({ sprite: { kind: 'rabbit' } }, 'freezes') && trait({ sprite: { kind: 'peccary' } }, 'idleEat') === 'graze', 'rabbit/peccary kind traits missing (animal-kinds.js)');
console.log(fails ? `muzzle-reach-check: ${fails} failed` : `muzzle-reach-check: ok (${seen.size} grazers)`);
process.exit(fails ? 1 : 0);
