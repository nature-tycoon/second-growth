// node tools/animal-idle-build-check.mjs
// Distant animal models are built in idle time (Fauna.distant, buildLater in animal-pools.js). Until
// then the usual model stands in, so an animal is never missing. On a busy page whose wait times
// out, a kind no longer drawn small is dropped from the queue and asked for again when it is.
// Field-guide portraits share a look's game model (portraits.js gameModel): that is only right if
// the game's model is the one buildSpecies gives, attribute for attribute.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const THREE = await import('three');
const { buildSpecies, Fauna } = await import('../js/render3d/fauna.js');
const { ANIMALS, loadAnimals } = await import('../js/data/animals.js');

let checks = 0;
const check = async (name, fn) => { await fn(); checks++; console.log(`PASS ${name}`); };

// A page with idle callbacks run by hand: run(timedOut) runs the waiting ones.
const waiting = [];
globalThis.window = { requestIdleCallback: f => waiting.push(f) };
const run = (didTimeout = false) => { const fs = waiting.splice(0); for (const f of fs) f({ didTimeout, timeRemaining: () => 50 }); };

loadAnimals((await import('../js/data/animals-sumatra.js')).default);
const defs = [...ANIMALS.values()].filter(d => d.sprite && !d.fish).slice(0, 6);
assert.ok(defs.length >= 3, 'some Sumatra animals');
// (drawn small: Fauna.distant is what begin draws a kind under FAR_PIXELS with)
const small = (fauna, def) => { fauna.begin(1); const near = fauna.pool(def); return fauna.distant(near); };

await check('A kind first drawn small is drawn with its usual model until its distant model is built in idle time', async () => {
  const fauna = new Fauna(new THREE.Scene());
  for (const def of defs) {
    const near = fauna.pool(def);
    const p = small(fauna, def);
    assert.equal(p, near, `${def.key}: the usual model stands in`);
    assert.equal(near.far ?? null, null, `${def.key}: not built inside the frame`);
  }
  assert.ok(waiting.length > 0, 'an idle build is queued');
  for (let i = 0; i < defs.length + 2 && waiting.length; i++) run();
  for (const def of defs) {
    const near = fauna.pool(def);
    assert.ok(near.far, `${def.key}: distant model built in idle time`);
    fauna.begin(1); assert.equal(fauna.distant(near), near.far, `${def.key}: then drawn with it`);
  }
});

await check('On a busy page a kind no longer drawn small is dropped from the queue, and asked for again later', async () => {
  waiting.splice(0);
  const fauna = new Fauna(new THREE.Scene());
  const [stale, kept] = defs;
  small(fauna, stale); small(fauna, kept);
  for (let i = 0; i < 5; i++) { fauna.begin(1); fauna.distant(fauna.pool(kept)); } // (stale left the screen)
  run(true);
  assert.equal(fauna.pool(stale).far ?? null, null, 'the stale kind was not built');
  assert.ok(fauna.pool(kept).far, 'the kind still drawn small was built');
  assert.equal(fauna.farWanted.has(fauna.pool(stale)), false, 'and the stale kind left the queue');
  small(fauna, stale);
  assert.ok(fauna.farWanted.has(fauna.pool(stale)), 'drawn small again: queued again');
  for (let i = 0; i < 4 && waiting.length; i++) run();
  assert.ok(fauna.pool(stale).far, 'and built');
});

await check('A new distant or close model waits, with the usual one standing in, until its coat and shader are ready', async () => {
  waiting.splice(0);
  const fauna = new Fauna(new THREE.Scene()), [def] = defs, asked = [];
  fauna.prepare = mesh => new Promise(done => asked.push({ mesh, done }));
  const near = fauna.pool(def);
  small(fauna, def); run();
  assert.ok(near.far, 'the distant model is built');
  assert.equal(asked[0]?.mesh, near.far.mesh, 'and the renderer asked to prepare it');
  assert.equal(small(fauna, def), near, 'not drawn yet: the usual model stands in');
  asked[0].done(); await near.far.settled;
  assert.equal(small(fauna, def), near.far, 'ready: drawn');
  fauna.closeUp(near); run();
  assert.ok(near.close, 'the close model is built');
  assert.equal(fauna.closeUp(near), null, 'not drawn yet');
  asked[1].done(); await near.close.settled;
  assert.equal(fauna.closeUp(near), near.close, 'ready: drawn');
  assert.equal(asked.length, 2, 'each model is prepared once');
});

await check('A model whose preparation fails or hangs is drawn anyway', async () => {
  const later = globalThis.setTimeout;
  for (const [name, prepare] of [['fails', async () => { throw new Error('no'); }], ['hangs', () => new Promise(() => {})]]) {
    waiting.splice(0);
    const fauna = new Fauna(new THREE.Scene()), near = fauna.pool(defs[0]);
    fauna.prepare = prepare;
    globalThis.setTimeout = f => later(f, 0); // (the 5 second limit, at once)
    try { small(fauna, defs[0]); run(); await near.far.settled; } finally { globalThis.setTimeout = later; }
    assert.equal(small(fauna, defs[0]), near.far, name);
  }
});

await check('An animal is not drawn until its model is built and ready; asking starts it (0081)', async () => {
  waiting.splice(0);
  const fauna = new Fauna(new THREE.Scene()), [def, other] = defs, asked = [];
  assert.equal(fauna.shown(def), true, 'not the game\'s own page: built on the spot'); fauna.waits = true;
  fauna.prepare = mesh => new Promise(done => asked.push({ mesh, done }));
  assert.equal(fauna.shown(def), false); assert.equal(fauna.species.size, 0, 'nothing built inside the frame');
  run(); assert.ok(fauna.species.has(fauna.modelKey(def)), 'built in idle time');
  assert.equal(fauna.shown(def), false, 'its shader is not ready');
  asked[0].done(); await fauna.pool(def).settled;
  assert.equal(fauna.shown(def), true, 'ready');
  fauna.pool(other); // (built by something else that asked for its measurements)
  assert.equal(fauna.shown(other), false, 'still made ready before it is drawn'); assert.equal(asked.length, 2);
  fauna.opening = true; assert.equal(fauna.shown(defs[2]), true, 'behind the loading screen: on the spot');
});

await check('During play a phone builds only the kinds living on the farm; a computer also builds the rest (0081)', async () => {
  const { Actors } = await import('../js/render3d/actors.js'), later = globalThis.setTimeout, [home, away] = defs;
  for (const ahead of [false, true]) {
    waiting.splice(0);
    const fauna = new Fauna(new THREE.Scene()), game = { day: 10, catalog: { animals: [away, home] }, wildlife: { state: [{ pop: 0 }, { pop: 3 }], agents: [] } }, order = [];
    fauna.prepare = async () => {};
    const pool = fauna.pool.bind(fauna); fauna.pool = def => { if (!fauna.species.has(fauna.modelKey(def))) order.push(def.key.split(':')[0]); return pool(def); };
    globalThis.setTimeout = f => later(f, 0); // (no waits)
    try { Actors.prototype.warmAnimals.call({ fauna }, game, { ahead }); for (let i = 0; i < 400; i++) { run(); await new Promise(r => later(r, 0)); } } finally { globalThis.setTimeout = later; game.catalog = null; }
    assert.ok(fauna.species.has(fauna.modelKey(home)) && fauna.pool(home).far, 'the kind living here, with its distant model');
    assert.equal(fauna.species.has(fauna.modelKey(away)), ahead, ahead ? 'the other kind too' : 'not the other kind');
    assert.equal(fauna.modelKey(home), [...fauna.species.keys()][0], 'the kind living here first');
  }
});

await check('Every painted coat loads through coat.js, off the frame (0079)', async () => {
  const { readdirSync, readFileSync } = await import('node:fs');
  const dir = new URL('../js/render3d/animals/', import.meta.url);
  const own = readdirSync(dir).filter(f => f.endsWith('.js') && f !== 'coat.js' && /TextureLoader|SRGBColorSpace;?\s*t\.anisotropy/.test(readFileSync(new URL(f, dir), 'utf8')));
  assert.deepEqual(own, [], 'animal files that load a picture themselves');
});

await check('A look\'s game model is the model buildSpecies gives, so portraits can share it', async () => {
  delete globalThis.window; // (built the way the game builds them, on the spot)
  let looks = 0;
  for (const map of ['sumatra', 'pnw']) {
    loadAnimals((await import(`../js/data/animals-${map}.js`)).default);
    const fauna = new Fauna(new THREE.Scene());
    for (const def of ANIMALS.values()) {
      if (!def.sprite) continue;
      const game = fauna.pool(def).geo, own = buildSpecies(def).geo;
      for (const [name, a] of Object.entries(own.attributes)) {
        const b = game.attributes[name];
        assert.ok(b && !b.isInstancedBufferAttribute, `${def.key}: ${name}`);
        assert.equal(b.itemSize, a.itemSize, `${def.key}: ${name} item size`);
        assert.equal(b.normalized, a.normalized, `${def.key}: ${name} normalized`);
        assert.equal(b.array.constructor, a.array.constructor, `${def.key}: ${name} type`);
        assert.ok(Buffer.from(b.array.buffer, b.array.byteOffset, b.array.byteLength).equals(Buffer.from(a.array.buffer, a.array.byteOffset, a.array.byteLength)), `${def.key}: ${name} values`);
      }
      const shared = Object.keys(game.attributes).filter(n => !game.attributes[n].isInstancedBufferAttribute);
      assert.deepEqual(shared.sort(), Object.keys(own.attributes).sort(), `${def.key}: same attributes`);
      assert.deepEqual([...(game.index?.array || [])], [...(own.index?.array || [])], `${def.key}: index`);
      assert.deepEqual(game.groups, own.groups, `${def.key}: groups`);
      looks++;
    }
  }
  console.log(`  ${looks} looks`);
  assert.ok(looks > 40);
});

console.log(`${checks} animal idle-build checks passed`);
