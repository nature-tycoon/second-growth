// node tools/bird-bathe-check.mjs
// A sculpted bird bathing or preening opens its wings with both feet planted (actors-fly.js splashPose). Before
// 2026-12-25 the opening went out as a plain fly of 0.16 to 0.36, which the skin reads as partly airborne: it laid the
// body level and swung the legs up off the ground. Every sculpted bird, through the real Actors: landing into a bath,
// bathing, preening, and taking off out of one.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
import { restoredGame } from './map-audit-fixtures.mjs';
import { isWater } from '../js/config.js';
const THREE = await import('three');
const { Actors } = await import('../js/render3d/actors.js');
const { wingsOpen, STAND } = await import('../js/render3d/actors-fly.js');
globalThis.localStorage ||= { getItem() { return null; }, setItem() {}, removeItem() {} };
globalThis.document ||= { createElement: () => ({ getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) }) };
const DT = 1 / 60;
// How far the skin lays the body out and lifts the legs (sculpted-bird.js birdLevel, animal-material.js fl): 0 on its feet.
const lifted = slot => slot >= STAND - 0.5 ? 0 : slot >= 2.5 ? 1 : Math.min(1, Math.max(0, slot));

const g = restoredGame('pnw', 11), wl = g.wildlife, w = g.world;
wl.agents = []; wl.flyovers = [];
const birds = g.catalog.animals.filter(d => d.sprite?.birdSculpt);
assert.ok(birds.length >= 13, 'the sculpted birds are found');
let spot = -1;
for (let i = 0; i < w.n && spot < 0; i++) if (i % w.w > 3 && !w.tree[i] && !w.feature[i] && !isWater(w.terrain[i]) && w.distWater[i] > 3) spot = i;
const actors = new Actors(new THREE.Scene()), eye = new THREE.Vector3(1, 0, 0);
let t = 0, jump = 0;

for (const def of birds) {
  wl.agents = [];
  const a = wl.spawn(def, spot % w.w, spot / w.w | 0, { silent: true, age: 3000 });
  assert.ok(a, def.key);
  const hold = (state, bird, flying, seconds, each) => {
    for (let i = 0; i < seconds / DT; i++) {
      Object.assign(a, { state, bird, flying, alt: 0, birdGround: true, wait: 9 }); a.phase += 0.07;
      actors.update(g, eye, t += DT);
      each?.(actors.pose.get(a.id), i * DT);
    }
  };
  hold('fly', null, true, 1);
  assert.ok(actors.pose.get(a.id).fly > 0.99, `${def.key}: flying`);
  // Down into a bath: once its feet are down they stay down, with its wings open.
  let last = null, down = false, least = 1, most = 0;
  hold('bird', { kind: 'bathe', t: 9 }, false, 3, (st, s) => {
    const l = lifted(st.drawFly);
    if (last != null) assert.ok(l <= last + 1e-6, `${def.key}: its feet lift again after landing to bathe (${last.toFixed(2)} to ${l.toFixed(2)})`);
    last = l; down ||= l < 0.02;
    if (s > 2) { assert.equal(l, 0, `${def.key}: feet planted while it bathes (${st.drawFly})`); least = Math.min(least, wingsOpen(st.drawFly)); most = Math.max(most, wingsOpen(st.drawFly)); }
  });
  assert.ok(down && least > 0.12 && most < 0.4 && most - least > 0.02, `${def.key}: wings open and splashing (${least.toFixed(2)} to ${most.toFixed(2)})`);
  // Out of it into the air: wings and body carry on up without a jerk.
  let before = actors.pose.get(a.id).drawFly;
  hold('fly', null, true, 1, st => { const l = lifted(st.drawFly); jump = Math.max(jump, l - lifted(before)); before = st.drawFly; });
  assert.ok(lifted(before) > 0.99, `${def.key}: takes off out of a bath`);
  hold('idle', null, false, 2);
  assert.ok(lifted(actors.pose.get(a.id).drawFly) < 0.01, `${def.key}: stands`);
  hold('bird', { kind: 'preen', t: 9 }, false, 2, (st, s) => { if (s > 1) assert.ok(lifted(st.drawFly) === 0 && Math.abs(wingsOpen(st.drawFly) - 0.08) < 0.02, `${def.key}: feet planted while it preens (${st.drawFly})`); });
}
assert.ok(jump < 0.3, `the body levels out smoothly on take-off (most in a frame ${jump.toFixed(2)})`);
console.log(`PASS ${birds.length} sculpted birds bathe and preen on planted feet; taking off out of a bath, the body levels by at most ${jump.toFixed(2)} a frame`);
