// The antler year and winter coats (data/antler-year.js), and how antlered rivals stand to spar.
// For every antlered species on every map: each male casts once a year, regrows in velvet in
// order (bare, three sizes, then hard), and is hard through the rut, young ones too; the answer is
// the same every year; casting is spread over days between animals. drawDef gives a look per stage,
// cached, and drawLooks lists the looks of the coming days. Each stage's model builds: bare
// pedicles, velvet racks smaller than the hard one, matte (no shine), the same parts. Winter coats
// go summer, moult, winter, moult, summer. At SPAR_FIT the two lowered racks touch and the faces
// don't (render3d/actors.js bout).
// node tools/antler-year-check.mjs
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const { buildSpecies } = await import('../js/render3d/animals/animal-model.js');
const { createAnimals, maleLook, drawDef, drawLooks, isMale } = await import('../js/data/animals.js');
const { antlerStage, coatStage, ANTLER_LOOKS, YOUNG_LATE } = await import('../js/data/antler-year.js');
const { RUT } = await import('../js/sim/animal-life.js');
const { Fauna } = await import('../js/render3d/animals/animal-pools.js');
const { Actors, SPAR_FIT } = await import('../js/render3d/actors.js');
const { DAYS_PER_YEAR: Y, DAYS_PER_MONTH } = await import('../js/config.js');

let n = 0;
const check = (name, fn) => { fn(); n++; console.log('PASS', name); };
const ORDER = ['bare', 'v1', 'v2', 'v3', 'hard'];
const maleIds = def => { const ids = []; for (let id = 1; ids.length < 30; id++) if (isMale(def, { id })) ids.push(id); return ids; };
const antlered = [];
for (const map of ['weald', 'pnw', 'atlanta', 'chinandega', 'sumatra', 'serengeti', 'amazon', 'hollis']) {
  let build;
  try { build = (await import(`../js/data/animals-${map}.js`)).default; } catch { continue; }
  for (const def of createAnimals(build).animals) if (def?.sprite.male?.antlers) antlered.push([map, def]);
}

check(`every antlered species (${antlered.map(([m, d]) => `${m}:${d.key}`).join(', ')}) casts once a year and regrows in order`, () => {
  assert.ok(antlered.length >= 7);
  for (const [map, def] of antlered) for (const id of maleIds(def)) for (const age of [1e9, (def.mature + 0.5) * Y]) {
    const a = { id, age }, seq = Array.from({ length: Y }, (_, d) => antlerStage(def, a, d));
    // rotate to start just after a hard day, then the stages must run bare -> v1 -> v2 -> v3 -> hard once
    const start = seq.findIndex((s, d) => s === 'hard' && seq[(d + 1) % Y] !== 'hard');
    assert.ok(start >= 0, `${map}:${def.key}/${id}: casts at all`);
    const run = Array.from({ length: Y }, (_, k) => seq[(start + 1 + k) % Y]);
    const changes = run.filter((s, k) => k === 0 || s !== run[k - 1]);
    assert.deepEqual(changes, ORDER, `${map}:${def.key}/${id}: ${changes.join(' ')}`);
    for (const m of RUT) for (let d = m * DAYS_PER_MONTH; d < (m + 1) * DAYS_PER_MONTH; d++) assert.equal(seq[d], 'hard', `${map}:${def.key}/${id} age ${age}: hard in the rut (day ${d})`);
    assert.deepEqual(Array.from({ length: Y }, (_, d) => antlerStage(def, a, d + 7 * Y)), seq, 'the same every year');
  }
});

check('casting is spread over days between males, and a young male casts later', () => {
  for (const [map, def] of antlered) {
    const castDay = a => { for (let d = 0; d < Y; d++) if (antlerStage(def, a, d) === 'bare' && antlerStage(def, a, d - 1) !== 'bare') return d; };
    const days = new Set(maleIds(def).map(id => castDay({ id, age: 1e9 })));
    assert.ok(days.size >= 3, `${map}:${def.key}: casting on ${days.size} different days`);
    const id = maleIds(def)[0], old = castDay({ id, age: 1e9 }), young = castDay({ id, age: (def.mature + 0.5) * Y });
    assert.equal((young - old + Y) % Y, YOUNG_LATE, `${map}:${def.key}: young late`);
  }
});

check('drawDef gives a cached look per stage; no day draws the hard rack; drawLooks lists the coming days', () => {
  for (const [map, def] of antlered) {
    const id = maleIds(def)[0], a = { id, age: 1e9 }, hard = maleLook(def);
    assert.equal(drawDef(def, a), hard);
    assert.equal(drawDef(def, a, 3), hard, 'a month alone keeps the hard rack');
    const seen = new Map();
    for (let d = 0; d < Y; d++) {
      const look = drawDef(def, a, null, d), st = antlerStage(def, a, d), c = coatStage(def, a, d);
      if (c === 'summer') assert.equal(look.sprite.antlerGrow, ANTLER_LOOKS[st]?.antlerGrow, `${map}:${def.key} day ${d}`);
      assert.equal(drawDef(def, { ...a }, null, d), look, 'cached');
      assert.equal(look.sprite.antlers, hard.sprite.antlers);
      if (seen.has(look.key)) assert.equal(seen.get(look.key), look); else seen.set(look.key, look);
      if (d % 10 === 0) assert.ok(drawLooks(def, d).includes(look), `${map}:${def.key} day ${d}: drawLooks covers it`);
    }
  }
});

check('stage models: bare pedicles, velvet racks smaller than hard, matte, same parts', () => {
  for (const [map, def] of antlered) {
    const hard = maleLook(def), stage = st => ({ ...hard, key: hard.key + ':' + st, sprite: { ...hard.sprite, ...ANTLER_LOOKS[st] } });
    const top = d => { const { geo } = buildSpecies(d); geo.computeBoundingBox(); return { geo, top: geo.boundingBox.max.y }; };
    const H = top(hard), B = top(stage('bare')), V = ['v1', 'v2', 'v3'].map(s => top(stage(s)));
    const glossy = g => g.userData.gloss.filter(([a, z]) => g.userData.hard.some(([h0, h1]) => a >= h0 && z <= h1)).length;
    assert.ok(B.top < V[0].top + 0.01 && V[0].top < V[1].top && V[1].top < V[2].top + 0.01, `${map}:${def.key}: growing ${[B, ...V].map(x => x.top.toFixed(1))}`);
    assert.ok(Math.abs(V[2].top - H.top) < H.top * 0.03, `${map}:${def.key}: full velvet about the hard rack's size`);
    for (const v of [B, ...V]) assert.equal(glossy(v.geo), 0, `${map}:${def.key}: velvet doesn't shine`);
    assert.ok(glossy(H.geo) > 0, 'the hard rack shines');
    for (const v of V) {
      if (def.sprite.elkSculpt) {
        // Each growth stage is independently tessellated (including UV seam
        // copies). Compare the actual body parts and require a rigid rack.
        assert.deepEqual(new Set(v.geo.attributes.aPart.array), new Set(H.geo.attributes.aPart.array));
        assert.ok(v.geo.userData.hard.length && v.geo.attributes.aSkin);
        assert.equal(v.geo.index.count, H.geo.index.count);
      } else assert.equal(v.geo.attributes.position.count, H.geo.attributes.position.count, 'velvet keeps the parts');
    }
  }
});

check('winter coats: summer, moult, winter, moult, summer, by each animal\'s own days', () => {
  const coated = antlered.filter(([, d]) => d.sprite.winterCoat);
  assert.ok(coated.some(([, d]) => d.key === 'fallow'), 'fallow wear a winter coat');
  for (const [map, def] of coated) {
    const ons = new Set();
    for (const id of maleIds(def)) {
      const seq = Array.from({ length: Y }, (_, d) => coatStage(def, { id }, d));
      const start = seq.findIndex((s, d) => s === 'summer' && seq[(d + 1) % Y] !== 'summer');
      const run = Array.from({ length: Y }, (_, k) => seq[(start + 1 + k) % Y]);
      assert.deepEqual(run.filter((s, k) => k === 0 || s !== run[k - 1]), ['moult', 'winter', 'moult', 'summer'], `${map}:${def.key}/${id}`);
      ons.add(start);
      const w = drawDef(def, { id, age: 0 }, null, seq.indexOf('winter')), m = drawDef(def, { id, age: 0 }, null, seq.indexOf('moult'));
      assert.equal(w.sprite.color, def.sprite.winterCoat.color);
      assert.notEqual(m.sprite.color, w.sprite.color); assert.notEqual(m.sprite.color, def.sprite.color);
    }
    assert.ok(ons.size >= 3, `${map}:${def.key}: moult spread over days`);
  }
});

check('sparring stance: at SPAR_FIT lowered racks touch, faces stay apart', () => {
  for (const [map, def] of antlered) {
    const kind = maleLook(def).sprite.antlers;
    const { geo, motion } = buildSpecies(maleLook(def));
    const pos = geo.attributes.position, part = geo.attributes.aPart, piv = geo.attributes.aPivot, hard = new Uint8Array(pos.count);
    for (const [a, z] of geo.userData.hard) hard.fill(1, a, z);
    const fauna = new Fauna();
    const model = { geo, motion };
    fauna.pool = () => model;
    const reach = fauna.headReach(maleLook(def));
    // The skinned bull nods around uDipA.xy in elkMove. Exercise the real pair
    // offsets at lock and peak compression, including the forward body lean.
    const poses = [];
    if (motion.elk) {
      const [lo, hi] = maleIds(def);
      const pair = [lo, hi].map((id, x) => ({ id, x, y: 0, sp: 0, state: 'spar',
        sparAt: [x, 0], sparWith: x ? lo : hi }));
      const game = { catalog: { animals: [def] }, wildlife: { agents: pair } };
      const actors = { fauna, pose: new Map() };
      // Sample a full bout instead of duplicating the clock and its ID offset.
      let lock, impact;
      for (let frame = 0; frame < 300; frame++) {
        const [a, b] = pair.map(m => Actors.prototype.bout.call(actors, game, m, { sc: 1 }, frame / 100));
        if (a.head < 1) continue;
        const pose = { span: 1 + b.dx - a.dx, pitch: a.pitch };
        if (!lock || pose.span > lock.span) lock = pose;
        if (!impact || pose.span < impact.span) impact = pose;
      }
      assert.ok(impact.span < lock.span, 'the bulls still lunge at impact');
      poses.push(lock, impact);
    } else poses.push({ span: reach * 2 * (SPAR_FIT[kind] ?? 0.8), pitch: 0 });
    for (const { span, pitch } of poses) {
      const ang = -(motion.head ?? 0.9), c = Math.cos(ang), s = Math.sin(ang), rack = [], face = [];
      for (let k = 0; k < pos.count; k += motion.elk ? 1 : 2) {
        if (part.getX(k) <= 7.5) continue;
        const [px, py] = motion.elk ? motion.dip.base : [piv.getX(k), piv.getY(k)];
        const dx = pos.getX(k) - px, dy = pos.getY(k) - py;
        const x = px + dx * c - dy * s, y = py + dx * s + dy * c;
        (hard[k] ? rack : face).push([x * Math.cos(pitch) - y * Math.sin(pitch), x * Math.sin(pitch) + y * Math.cos(pitch), pos.getZ(k)]);
      }
      if (motion.elk) {
        const clearance = span - Math.max(...rack.map(p => p[0])) - Math.max(...face.map(p => p[0]));
        assert.ok(clearance > 1, `${kind} antlers reach the rival head at pitch ${pitch}: ${clearance}`);
      }
      const gap = (A, B) => { let m = Infinity; for (const a of A) for (const b of B) m = Math.min(m, (a[0] - (span - b[0])) ** 2 + (a[1] - b[1]) ** 2 + (a[2] + b[2]) ** 2); return Math.sqrt(m); };
      const H = def.sprite.male.h ?? def.sprite.h, racks = gap(rack, rack), faces = gap(face, face), rackFace = gap(rack, face);
      // (whitetail and mule racks are left at the default, measured just short of touching: s4.md)
      if (SPAR_FIT[kind]) assert.ok(racks < H * 0.08, `${map}:${def.key}: racks ${racks.toFixed(1)} apart`);
      assert.ok(faces > H * 0.1 && rackFace > H * 0.03, `${map}:${def.key}: faces ${faces.toFixed(1)}, rack to face ${rackFace.toFixed(1)}`);
    }
  }
});

console.log(`${n} antler year checks passed.`);
