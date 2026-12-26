// Snake anatomy, surface integrity and animation regressions.
// Run: node tools/snake-model-check.mjs
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const { loadAnimals, ANIMALS } = await import('../js/data/animals.js');
const { buildSpecies, faunaMaterial, Fauna } = await import('../js/render3d/fauna.js');
const { adultAnimalScale } = await import('../js/render3d/animal-scale.js');
const { Box3, Color, Group, Quaternion, Vector3 } = await import('three');
const actorsCommon = await import('../js/render3d/actors-common.js');
let checks = 0;
const models = new Map();
function check(name, test) { test(); checks++; console.log(`PASS ${name}`); }
function bodyComponent(geo) {
  const n = geo.attributes.position.count, parent = Int32Array.from({ length: n }, (_, i) => i), idx = geo.index.array;
  const root = i => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  for (let k = 0; k < idx.length; k += 3) { parent[root(idx[k + 1])] = root(idx[k]); parent[root(idx[k + 2])] = root(idx[k]); }
  const groups = new Map();
  for (let k = 0; k < n; k++) { const r = root(k); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(k); }
  return [...groups.values()].sort((a, b) => b.length - a.length)[0];
}
for (const map of ['pnw', 'atlanta', 'amazon', 'chinandega', 'sumatra']) {
  loadAnimals((await import(`../js/data/animals-${map}.js`)).default);
  for (const def of ANIMALS) if (def.sprite.kind === 'snake') {
    const model = buildSpecies(def); model.geo.computeBoundingBox();
    models.set(def.key, { ...model, def, body: bodyComponent(model.geo), eye: model.motion.eyeSpot });
  }
}
check('All five regional snakes have finite geometry within the mesh budget', () => {
  assert.equal(models.size, 5);
  for (const [key, { geo, def, motion }] of models) {
    for (const attr of Object.values(geo.attributes)) assert.ok([...attr.array].every(Number.isFinite), `${key}: finite attributes`);
    assert.ok(geo.index.count / 3 < 12000 && geo.attributes.position.count < 7000, `${key}: mesh budget`);
    const size = geo.boundingBox.getSize(new Vector3()), S = def.sprite.size, L = motion.slither.nose / S / .49; // (the body's length, in sizes)
    assert.ok(size.x > S * (L - .1) && size.x < S * (L + .5), `${key}: long body and tapered tail`);
    assert.ok(geo.boundingBox.min.y >= 0 && geo.boundingBox.min.y < S * .015, `${key}: rests on the ground`);
    assert.ok(size.y < S * .25, `${key}: low profile`);
  }
});
check('The head, neck, torso and tail form one closed, connected skin', () => {
  for (const [key, { geo, body, def }] of models) {
    const p = geo.attributes.position, idx = geo.index.array, members = new Set(body), verts = new Map(), welded = new Map(), edges = new Map();
    let triangles = 0;
    for (const i of body) {
      const key = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v / (def.sprite.size * 1e-5))).join(',');
      if (!verts.has(key)) verts.set(key, verts.size);
      welded.set(i, verts.get(key));
    }
    for (let k = 0; k < idx.length; k += 3) if (members.has(idx[k])) {
      triangles++;
      const tri = [welded.get(idx[k]), welded.get(idx[k + 1]), welded.get(idx[k + 2])];
      if (new Set(tri).size < 3) continue;
      for (let j = 0; j < 3; j++) { const a = tri[j], b = tri[(j + 1) % 3], edge = `${Math.min(a, b)},${Math.max(a, b)}`; edges.set(edge, (edges.get(edge) || 0) + 1); }
    }
    assert.ok(triangles / (idx.length / 3) > .9, `${key}: a continuous skin carries most of the model`);
    assert.ok([...edges.values()].every(n => n === 2), `${key}: no open seams at the head, belly or tail`);
  }
});
check('The skin faces outward on both the back and flattened belly', () => {
  for (const [key, { geo, body, def }] of models) {
    const p = geo.attributes.position, n = geo.attributes.normal, S = def.sprite.size;
    const middle = body.filter(i => Math.abs(p.getX(i)) < S * .10), ys = middle.map(i => p.getY(i));
    const low = Math.min(...ys), high = Math.max(...ys);
    for (const i of middle) {
      if (p.getY(i) > high - S * .003) assert.ok(n.getY(i) > .6, `${key}: outward back normal`);
      if (p.getY(i) < low + S * .001) assert.ok(n.getY(i) < -.6, `${key}: outward belly normal`);
    }
  }
});
check('Anacondas are stockier than land snakes and pythons have a longer silhouette', () => {
  const normalizedHeight = key => { const m = models.get(key); return m.geo.boundingBox.max.y / m.def.sprite.size; };
  assert.ok(normalizedHeight('anaconda') > normalizedHeight('gartersnake') * 2);
  assert.ok(normalizedHeight('boa') > normalizedHeight('ratsnake') * 1.3);
  const py = models.get('python'), boa = models.get('boa');
  assert.ok(py.geo.boundingBox.getSize(new Vector3()).x > boa.geo.boundingBox.getSize(new Vector3()).x * 1.06);
});
check('Every snake is as long for its girth as the real one, the giants 1.3-1.9 tiles long', () => {
  // A green anaconda is commonly 4-6 m and about 30 cm thick, a reticulated python 4-6 m and slimmer:
  // drawn about 2.5 times life size (decision 0024), 1.3-1.9 tiles from nose to tail.
  // (as long as thick: anaconda about 15, boa and python over 20, the slim colubrids about 30)
  const slender = { anaconda: [14, 17], python: [20, 26], boa: [19, 25], ratsnake: [27, 34], gartersnake: [26, 33] };
  for (const key of Object.keys(slender)) {
    const { geo, body, def, motion } = models.get(key), p = geo.attributes.position, S = def.sprite.size, L = motion.slither.nose / S / .49;
    const piv = geo.attributes.aPivot, rings = new Map(); // (thickness: the widest ring of the skin, across the spine)
    for (const i of body) { const k = piv.getX(i).toFixed(3); if (!rings.has(k)) rings.set(k, []); rings.get(k).push(i); }
    const thick = Math.max(...[...rings.values()].map(r => Math.max(...r.flatMap(a => r.map(b => Math.hypot(p.getX(a) - p.getX(b), p.getZ(a) - p.getZ(b)))))));
    const tiles = geo.boundingBox.getSize(new Vector3()).x * adultAnimalScale(def.sprite);
    const ratio = L * S / thick;
    assert.ok(ratio > slender[key][0] && ratio < slender[key][1], `${key}: ${ratio.toFixed(1)} times as long as thick`);
    if (key === 'anaconda' || key === 'python') assert.ok(tiles > 1.3 && tiles < 1.9, `${key}: ${tiles.toFixed(2)} tiles long`);
  }
});
check('Heads are wider than the neck: broad over a slim neck on the boids, a little on the colubrids', () => {
  for (const [key, { geo, body, def, motion }] of models) {
    const p = geo.attributes.position, S = def.sprite.size, { nose, head } = motion.slither;
    const piv = geo.attributes.aPivot, rings = new Map(); // (each ring's width, across the spine: the ring nearest x)
    for (const i of body) { const k = piv.getX(i); if (!rings.has(k)) rings.set(k, []); rings.get(k).push(i); }
    const widthAt = x => { let best = null; for (const k of rings.keys()) if (best === null || Math.abs(k - x) < Math.abs(best - x)) best = k;
      const r = rings.get(best); return Math.max(...r.flatMap(a => r.map(b => Math.hypot(p.getX(a) - p.getX(b), p.getZ(a) - p.getZ(b))))); };
    let skull = 0; for (let f = .5; f <= 1; f += .05) skull = Math.max(skull, widthAt(nose - head * f));
    const neck = widthAt(nose - head * 1.32), boid = def.sprite.heavy || def.sprite.saddles || def.sprite.reticulated;
    assert.ok(skull / neck > (boid ? 1.35 : 1.1) && skull / neck < (boid ? 1.8 : 1.45), `${key}: head ${(skull / neck).toFixed(2)} times the neck`);
    assert.ok(head / S > .12 && head / S < .3, `${key}: head length ${(head / S).toFixed(2)} sizes`);
  }
});
check('Garter snakes retain three continuous yellow stripes through the curved body', () => {
  const { geo, body, def } = models.get('gartersnake'), p = geo.attributes.position, c = geo.attributes.color, S = def.sprite.size;
  const yellow = i => c.getX(i) > .35 && c.getY(i) > .25 && c.getZ(i) < .15;
  for (let x = -.6; x < .55; x += .12) {
    const ids = body.filter(i => Math.abs(p.getX(i) / S - x) < .035), zs = ids.map(i => p.getZ(i)), ys = ids.map(i => p.getY(i));
    const center = (Math.min(...zs) + Math.max(...zs)) / 2, top = Math.max(...ys);
    assert.ok(ids.some(i => yellow(i) && p.getY(i) > top - S * .005), 'unbroken dorsal stripe');
    for (const side of [-1, 1]) assert.ok(ids.some(i => yellow(i) && side * (p.getZ(i) - center) > S * .025), 'unbroken flank stripe');
  }
});
check('Every snake has distinct high-contrast markings, attached eyes and a forked tongue', () => {
  const signatures = new Set();
  for (const [key, { geo, body, def }] of models) {
    const p = geo.attributes.position, c = geo.attributes.color, parts = geo.attributes.aPart, S = def.sprite.size, motion = models.get(key).motion;
    const colors = new Set(body.map(i => [c.getX(i), c.getY(i), c.getZ(i)].map(v => v.toFixed(2)).join(',')));
    assert.ok(colors.size > 12, `${key}: readable patterned skin`);
    signatures.add([...colors].sort().join('|'));
    const tongue = new Box3();
    for (let i = 0; i < p.count; i++) if (parts.getX(i) === 9) tongue.expandByPoint(new Vector3().fromBufferAttribute(p, i));
    assert.ok(!tongue.isEmpty() && tongue.min.z < -S * .01 && tongue.max.z > S * .01, `${key}: both tongue tips`);
    const nose = motion.slither.nose, face = body.filter(i => p.getX(i) > nose - S * .2 && p.getX(i) < nose - S * .04);
    assert.ok(face.length > 30, `${key}: skull is part of the skin`);
    const iris = new Color(def.sprite.heavy || def.sprite.saddles || def.sprite.reticulated ? '#b5a054' : '#94885e');
    const skin = new Set(body);
    if (def.sprite.garterSculpt) { // (its eyes are part of the skin: they round out of it where the coat draws them)
      const e = models.get(key).eye, near = body.filter(i => Math.hypot(p.getX(i) - e[0], p.getY(i) - e[1]) < S * .012), out = i => Math.abs(Math.abs(p.getZ(i)) - e[2]);
      for (const side of [-1, 1]) assert.ok(near.some(i => side * p.getZ(i) > 0 && out(i) < S * .006), `${key}: eye on each side of the head`);
      continue;
    }
    for (const side of [-1, 1]) {
      const eye = new Box3();
      for (let i = 0; i < p.count; i++) if (!skin.has(i) && side * p.getZ(i) > 0 &&
        Math.abs(c.getX(i) - iris.r) + Math.abs(c.getY(i) - iris.g) + Math.abs(c.getZ(i) - iris.b) < 1e-5)
        eye.expandByPoint(new Vector3().fromBufferAttribute(p, i));
      assert.ok(!eye.isEmpty(), `${key}: eye on each side of the head`);
      const center = eye.getCenter(new Vector3()), v = new Vector3();
      assert.ok(body.some(i => v.fromBufferAttribute(p, i).distanceTo(center) < S * .022), `${key}: eye touches the curved skull`);
    }
  }
  assert.equal(signatures.size, 5);
});
check('Crawling bends stay put on the ground, keep the body\'s girth, and tongue flicks reach the shader', () => {
  // A replica of the shader's slither(): each ring of the spine turns with the travelling curve.
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (const [key, { geo, motion }] of models) {
    const { amp, len, nose } = motion.slither;
    const rest = x => { const t = (nose - x) / len; return amp * smooth(.09, .22, t) * Math.sin(t * Math.PI * 2); };
    const crawl = (x, ph) => { const t = (nose - x) / len; return amp * smooth(-.02, .32, t) * Math.sin(t * Math.PI * 2 - ph); };
    const slope = (f, x) => (f(x + len * .01) - f(x - len * .01)) / (len * .02);
    const p = geo.attributes.position, piv = geo.attributes.aPivot, parts = geo.attributes.aPart, rings = new Map();
    for (let i = 0; i < p.count; i++) if (parts.getX(i) === 11) {
      const k = piv.getX(i).toFixed(4); if (!rings.has(k)) rings.set(k, []); rings.get(k).push(i);
    }
    assert.ok(rings.size > 70 && len / rings.size < amp * .1, `${key}: the body is one spine part, with rings enough for smooth bends`);
    for (const ring of rings.values()) {
      const c = new Vector3().fromBufferAttribute(piv, ring[0]);
      assert.ok(Math.abs(c.z - rest(c.x)) < amp * 1e-3, `${key}: each ring's pivot is its point on the resting spine`);
    }
    // girth through the bends: every ring keeps its width as the curve passes through it
    for (const ph of [1, 2.5, 4]) for (const ring of rings.values()) {
      const c = new Vector3().fromBufferAttribute(piv, ring[0]), turn = Math.atan(slope(x => crawl(x, ph), c.x)) - Math.atan(slope(rest, c.x));
      const moved = ring.map(i => { const ox = p.getX(i) - c.x, oz = p.getZ(i) - c.z; return [c.x + ox * Math.cos(turn) - oz * Math.sin(turn), crawl(c.x, ph) + ox * Math.sin(turn) + oz * Math.cos(turn)]; });
      const span = pts => Math.max(...pts.flatMap(a => pts.map(b => Math.hypot(a[0] - b[0], a[1] - b[1]))));
      const before = span(ring.map(i => [p.getX(i), p.getZ(i)]));
      assert.ok(Math.abs(span(moved) - before) < before * .02 + 1e-3, `${key}: girth holds at phase ${ph}`);
    }
    // ground-fixed: moved forward by d with the phase advanced 2πd/len, a mid-body bend is where it was
    for (const d of [len * .1, len * .3]) for (const x of [nose - len * .5, nose - len * .7])
      assert.ok(Math.abs(crawl(x - d, Math.PI * 2 * d / len) - crawl(x, 0)) < amp * 1e-6, `${key}: bends stay put as it crawls`);
    // the head barely swings
    assert.ok(Math.abs(crawl(nose, 1.5)) < amp * .02, `${key}: the head leads steadily`);
    assert.equal(motion.bob, 0); assert.equal(motion.tongue, 1); assert.equal(motion.wave, 0);
    const material = faunaMaterial(motion), shader = { uniforms: {}, vertexShader: '', fragmentShader: '' }; material.onBeforeCompile(shader);
    assert.equal(shader.uniforms.uSlither.value, amp); assert.equal(shader.uniforms.uSlitherLen.value, len);
    assert.equal(shader.uniforms.uTongue.value, 1); assert.ok(shader.vertexShader.includes('void slither('));
    material.dispose();
  }
  const material = faunaMaterial({ wave: 0 }), shader = { uniforms: {}, vertexShader: '', fragmentShader: '' }; material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.uSlither.value, 0); assert.equal(shader.uniforms.uTongue.value, 0); material.dispose();
});
check('A swallowed meal swells behind the head, then moves down the body and goes down as it digests', () => {
  const { gulpBulge } = actorsCommon;
  const ana = models.get('anaconda').def, capy = { sprite: { len: 30 } }, game = { catalog: { animals: [capy] } };
  const unpack = v => [Math.floor(v) / 1000, v % 1 * 2];
  const a = { state: 'feed', feedT: 4, gulp: { sp: 0, T: 4 }, hunger: 0 };
  assert.equal(gulpBulge(game, a, ana), 0, 'nothing in it while it holds the catch in its coils');
  a.feedT = 1; const [at0, amp0] = unpack(gulpBulge(game, a, ana));
  a.feedT = 0; const [at1, amp1] = unpack(gulpBulge(game, a, ana));
  assert.ok(at0 > .1 && at0 < .25 && amp1 > amp0 && amp1 > 1, `swells behind the head as it goes in (${at0}, ${amp0} -> ${amp1})`);
  a.state = 'idle'; a.hunger = 2.5; const [at2, amp2] = unpack(gulpBulge(game, a, ana));
  assert.ok(at2 > at1 && amp2 < amp1, `moves down and shrinks (${at2}, ${amp2})`);
  a.hunger = 5; assert.equal(gulpBulge(game, a, ana), 0, 'gone once digested');
  a.gulp = null; assert.equal(gulpBulge(game, a, ana), 0);
  const material = faunaMaterial(models.get('anaconda').motion), shader = { uniforms: {}, vertexShader: '', fragmentShader: '' }; material.onBeforeCompile(shader);
  assert.ok(shader.uniforms.uSlitherBody.value > shader.uniforms.uSlitherLen.value, 'the bulge measures along the whole body');
  assert.ok(shader.vertexShader.includes('aAnim.w > 0.5')); material.dispose();
});
const catches = []; // (every snake with every prey it swallows on its own map)
for (const map of ['pnw', 'weald', 'atlanta', 'amazon', 'chinandega', 'sumatra']) {
  loadAnimals((await import(`../js/data/animals-${map}.js`)).default);
  for (const def of ANIMALS) if (def.sprite.kind === 'snake') for (const key of def.prey) { const prey = ANIMALS.find(d => d.key === key); if (prey) catches.push([map, def, prey]); }
}
check('Every snake holds its catch by the snout in its jaws, clear of the ground', () => {
  const len = d => d.sprite.len || d.sprite.size || 10, x = new Vector3(1, 0, 0), y = new Vector3(0, 1, 0), z = new Vector3(0, 0, 1);
  const pools = new Fauna(new Group());
  assert.ok(catches.length >= 10);
  for (const [map, def, prey] of catches) {
    const name = `${map} ${def.key} with ${prey.key}`, sc = adultAnimalScale(def.sprite), { nose, head, lip } = pools.motion(def).slither;
    const size = Math.min(adultAnimalScale(prey.sprite), len(def) * sc * .85 / len(prey)), snout = pools.snout(prey), box = pools.motion(prey).revealBounds;
    for (const u of [0, .5, .9]) {
      const p = actorsCommon.preyInJaws(snout, box, size * (1 - .75 * u), pools.motion(def).slither, sc, u);
      // (as Fauna.add places it, for a snake heading along x)
      const q = new Quaternion().setFromAxisAngle(y, Math.PI).multiply(new Quaternion().setFromAxisAngle(z, p.pitch)).multiply(new Quaternion().setFromAxisAngle(x, Math.PI / 2));
      const at = v => new Vector3(...v).multiplyScalar(p.scale).applyQuaternion(q).add(new Vector3(p.ahead, p.up, p.aside));
      const s = at(snout);
      assert.ok(Math.abs(s.z) < 1e-6 && Math.abs(s.y - lip * sc) < 1e-6, `${name}: its snout is at the mouth, not beside it`);
      assert.ok(s.x < nose * sc && s.x > (nose - head) * sc, `${name}: inside the jaws`);
      const tail = at([box.min.x, snout[1], snout[2]]); assert.ok(tail.x > nose * sc, `${name}: its body lies ahead of the snake`);
    }
  }
});
for (const { geo } of models.values()) geo.dispose();
console.log(`${checks} snake model checks passed.`);
