// node tools/rack-shape-check.mjs
// Each bull's own rack (decision 0092, render3d/animals/rack-shape.js), at the ends of its range:
//   the slot keeps the four steps and the ear; bases stay seated; beams stay off his own neck and back, at rest and
//   bugling; sparring bulls of any two shapes and sizes meet rack to rack with both faces clear.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const { createAnimals, maleLook, isMale } = await import('../js/data/animals.js');
const { buildSpecies, Fauna } = await import('../js/render3d/fauna.js');
const { Actors } = await import('../js/render3d/actors.js');
const { rackPoint, rackNumber, rackOf, rackStandoff, RACK_PART } = await import('../js/render3d/animals/rack-shape.js');
const { packEar, individualScale } = await import('../js/render3d/animals/individual.js');
const def = createAnimals((await import('../js/data/animals-pnw.js')).default).animal.elk, bull = maleLook(def);
const { geo, motion } = buildSpecies(bull), unit = motion.elk.unit, { position: p, aPart: part, aSkin: skin } = geo.attributes;

const ids = []; for (let id = 1; ids.length < 400; id++) if (isMale(def, { id })) ids.push(id);
const numbers = ids.map(id => rackNumber(bull, id));
assert.ok(new Set(numbers).size > 350, 'hardly two bulls carry the same rack');
assert.ok(ids.every(id => rackNumber(def, id) === 0), 'a cow has none');
for (const n of numbers) for (const turn of [-0.5, 0, 0.55]) {
  const x = Math.fround(packEar(turn, n)), v = Math.floor(x * 0.25 + 0.5);
  assert.equal(v, n); assert.ok(Math.abs(x - 4 * v - turn) < 3e-4, 'the ear keeps its turn');
  assert.ok(rackOf(v).every(r => Math.abs(r) <= 1 && Math.abs(r * 3 - Math.round(r * 3)) < 1e-9));
}

const P = i => [p.getX(i), p.getY(i), p.getZ(i)], all = Array.from({ length: p.count }, (_, i) => i), hard = all.filter(i => part.getX(i) === RACK_PART);
const tagged = geo.userData.hard.reduce((n, [a, b]) => n + b - a, 0); assert.equal(hard.length, tagged, 'the rack, and only the rack, is tagged');
const face = all.filter(i => part.getX(i) === 8), trunk = all.filter((i, k) => part.getX(i) < 7.5 && p.getY(i) > 20 && k % 3 === 0);
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const gap = (A, B) => { let m = Infinity; for (const a of A) for (const b of B) { const d = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2; if (d < m) m = d; } return Math.sqrt(m); };
const ends = []; for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) for (const d of [-1, 1]) ends.push([a, b, c, d]);

let most = 0, seat = 0;
for (const s of ends) for (const i of hard) { const q = P(i), r = rackPoint(unit, ...q, s), d = far(q, r); most = Math.max(most, d); if (Math.hypot(q[0] - 27.6, q[1] - 57.9, Math.abs(q[2]) - 2.2) < 2.5) seat = Math.max(seat, d); }
assert.ok(seat < 1e-6, `bases stay seated on the skull: ${seat}`); assert.ok(most > 3 && most < 8, `tips move ${most}`);

const T = motion.elk.texture.image, pose = (i, row, q) => {
  const m = [0, 0, 0, 0];
  for (const v of [skin.getX(i), skin.getY(i), skin.getZ(i), skin.getW(i)]) { const w = v % 256 / 255, j = Math.floor(v / 256); if (w) for (let k = 0; k < 4; k++) m[k] += w * T.data[(row * 16 + j) * 4 + k]; }
  return [m[0] * q[0] - m[1] * q[1] + m[2], m[1] * q[0] + m[0] * q[1] + m[3], q[2]];
};
const beam = hard.filter((i, k) => k % 4 === 0 && Math.hypot(p.getX(i) - 27.6, p.getY(i) - 57.9, Math.abs(p.getZ(i)) - 2.2) > 8);
let own = Infinity;
for (const row of [null, 162, 180, 198, 216, 234]) { // (rest, then through the bugle, his head thrown back)
  const at = (i, q) => row == null ? q : pose(i, row, q), body = trunk.map(i => at(i, P(i)));
  for (const s of ends) own = Math.min(own, gap(beam.map(i => at(i, rackPoint(unit, ...P(i), s))), body));
}
assert.ok(own > 5, `beams stay off his own neck and back: ${own.toFixed(1)}`);

// Sparring, through the real bout: the ids whose racks lie nearest each end of the range, smallest and largest bodies
const fauna = new Fauna(); fauna.pool = () => ({ geo, motion });
const nearest = s => ids.map(id => [far(rackOf(rackNumber(bull, id)), s) + Math.abs(rackOf(rackNumber(bull, id))[3] - s[3]), id]).sort((a, b) => a[0] - b[0])[0][1];
const cast = [...new Set(ends.filter((_, k) => k % 2 === 0).map(nearest))], [bx, by] = motion.dip.base, c = Math.cos(-motion.head), s = Math.sin(-motion.head);
const nod = ([x, y, z], pitch, sc) => { const dx = x - bx, dy = y - by, X = bx + dx * c - dy * s, Y = by + dx * s + dy * c; return [(X * Math.cos(pitch) - Y * Math.sin(pitch)) * sc, (X * Math.sin(pitch) + Y * Math.cos(pitch)) * sc, z * sc]; };
let apart = 0, near = Infinity, bouts = 0;
for (const a of cast) for (const b of cast) if (a < b) for (const [sa, sb] of [[individualScale(bull, a), individualScale(bull, b)], [1.05, 0.95]]) {
  const pair = [a, b].map((id, k) => ({ id, x: k * 60, y: 0, sp: 0, state: 'spar', sparAt: [k * 60, 0], sparWith: k ? a : b })), st = [{ sc: sa }, { sc: sb }];
  const actors = { fauna, pose: new Map([[a, st[0]], [b, st[1]]]) }, game = { catalog: { animals: [def] }, wildlife: { agents: pair } };
  let lock, impact;
  for (let f = 0; f < 120; f++) {
    const [q, r] = pair.map((m, k) => Actors.prototype.bout.call(actors, game, m, st[k], f / 40));
    if (q.head < 1) continue;
    const now = { span: 60 + r.dx - q.dx, pitch: q.pitch };
    if (!lock || now.span > lock.span) lock = now;
    if (!impact || now.span < impact.span) impact = now;
  }
  for (const { span, pitch } of [lock, impact]) {
    const over = q => [span - q[0], q[1], -q[2]], racks = [a, b].map((id, k) => { const r = rackOf(rackNumber(bull, id)); return hard.map(i => nod(rackPoint(unit, ...P(i), r), pitch, [sa, sb][k])); });
    const faces = [sa, sb].map(sc => face.filter((_, j) => j % 3 === 0).map(i => nod(P(i), pitch, sc)));
    const between = gap(racks[0], racks[1].map(over)); if (process.argv[2] === 'list') console.log(between.toFixed(2), a, b, rackOf(rackNumber(bull, a)).map(v => v.toFixed(1)).join(), '|', rackOf(rackNumber(bull, b)).map(v => v.toFixed(1)).join(), sa.toFixed(2), sb.toFixed(2), pitch.toFixed(2));
    apart = Math.max(apart, between); near = Math.min(near, gap(racks[0], faces[1].map(over)), gap(faces[0], racks[1].map(over))); bouts++;
  }
}
const H = bull.sprite.h;
// (only the widest big rack against the narrowest small one leaves daylight, under 0.03 tiles)
assert.ok(apart < H * 0.125, `racks meet: ${apart.toFixed(2)} apart`);
assert.ok(near > H * 0.03, `a rack stays off the rival's face: ${near.toFixed(2)}`);
assert.equal(rackStandoff(def, ids[0]), 0);
console.log(`PASS racks move up to ${most.toFixed(1)} units, ${own.toFixed(1)} off his own back; ${bouts} sparring poses of ${cast.length} bulls: racks at most ${apart.toFixed(2)} apart, faces ${near.toFixed(2)} clear (limits ${(H * 0.125).toFixed(2)}, ${(H * 0.03).toFixed(2)})`);
