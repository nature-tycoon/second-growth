// A bird that walks in true steps (rig.step in js/render3d/animals/sculpted-bird.js, the crow): on the ground its
// legs turn with the distance it covers, so at a slow walk a planted foot stays put; in the air its wings keep
// their own beat. Above about 0.6 tiles a second the cadence cap (STEP_CADENCE, actors-ground.js) wins and the
// feet do slide: at the pace crows cross open ground (about 2) they cover about a third of it. Printed below.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const { Scene } = await import('three');
const { Fauna } = await import('../js/render3d/animals/animal-pools.js');
const { createAnimals } = await import('../js/data/animals.js');
const { gait } = await import('../js/render3d/actors-ground.js');
const { bodyPhase } = await import('../js/render3d/actors-common.js');
const { animal } = createAnimals((await import('../js/data/animals-pnw.js')).default, 'pnw');
const fauna = new Fauna(new Scene()), sc = 0.0124, dt = 1 / 60;
const model = key => ({ def: animal[key], mo: fauna.pool(animal[key]).motion });

// One bird crossing the ground (tiles a second), or flying, for a while; returns how the drawn step clock moved.
function run(bird, { speed = 0, flying = false, seconds = 2, st }) {
  const a = st.a ??= { id: 1, phase: 0.3, state: 'walk', x: 0, y: 0, run: 1 };
  a.state = flying ? 'fly' : speed ? 'walk' : 'idle';
  let turned = 0, moved = 0, last = null;
  for (let i = 0; i < seconds / dt; i++) {
    const clock = 13.6 * dt;                                  // (the simulation's own step clock, always running)
    a.phase += clock / Math.PI; a.x += speed * dt;
    st.wing = (st.wing ?? a.phase * Math.PI) + clock;
    const c = { game: { speed: 1 }, a, st, k: 0.2, time: i * dt, frameDt: dt, sc, dx: speed * dt, dz: 0, moving: speed > 0, flying, swimming: false, returning: false, ...bird };
    gait(c); bodyPhase(c);
    if (last != null && st.gait > 0.98) { turned += c.phase - last; moved += speed * dt; }
    last = c.phase;
  }
  return { turned, moved, phase: last };
}
const fresh = () => ({ gait: 0, fly: 0, px: 0, py: 0 });

const crow = model('crow');
assert.ok(crow.mo.stepReach > 0, 'the crow walks in true steps');
for (const speed of [0.1, 0.3, 0.6]) {
  const r = run(crow, { speed, st: fresh() }), covered = r.turned * crow.mo.stepReach * sc;
  assert.ok(r.moved > 0 && Math.abs(covered / r.moved - 1) < 0.03, `walking at ${speed} tiles a second its feet cover ${(covered / r.moved).toFixed(2)} of the ground`);
}
const dash = run(crow, { speed: 2, st: fresh() });
assert.ok(dash.turned / (dash.moved / 2) < 24.1, 'a dash keeps to a cadence the eye can follow');
const st = fresh(); run(crow, { speed: 0.3, st });
const still = run(crow, { speed: 0, seconds: 1, st }), after = run(crow, { speed: 0, seconds: 1, st });
assert.ok(Math.abs(after.phase - still.phase) < 1e-6, 'standing, its legs do not run on');
run(crow, { flying: true, seconds: 3, st });
const beat = Math.PI * 2 / crow.mo.flap, off = st.stepOff / beat;
assert.ok(Math.abs(off - Math.round(off)) < 1e-3, 'in the air its wings return to their own beat');
for (const key of ['robin', 'jay', 'dipper']) {
  const other = fresh(); run(model(key), { speed: 0.3, st: other });
  assert.ok(!model(key).mo.stepReach && !other.stepOff, key + ' keeps the clock it had');
}
const share = run(crow, { speed: 2, st: fresh() });
console.log(`PASS a stepping bird's feet keep pace up to 0.6 tiles a second (at 2 they cover ${Math.round(100 * share.turned * crow.mo.stepReach * sc / share.moved)}% of the ground), and other birds are unchanged`);
