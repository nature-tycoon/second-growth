// node tools/animal-backtrack-check.mjs
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { T } from '../js/config.js';
import { forceSimRandom, forcedSimRandom } from '../js/sim/sim-random.js';
import { play, playUpdate, fleeUpdate, bolt } from '../js/sim/animal-life.js';

const g = new Game();
g.newGame(1987, 'free', 'standard', 'pnw', 7);
const wl = g.wildlife, w = g.world, { deer, vole } = g.catalog.animal;
wl.agents = []; wl.recount();
for (let y = 15; y < 50; y++) for (let x = 20; x < 70; x++) {
  const i = w.idx(x, y);
  w.terrain[i] = T.SOIL; w.struct[i] = -1; w.feature[i] = w.tree[i] = w.fire[i] = 0;
}
const spawn = (def, x) => Object.assign(wl.spawn(def, x, 30, { silent: true }), { x: x + 0.5, y: 30.5, state: 'idle' });
const original = forcedSimRandom();
try {
  const v = spawn(vole, 40), map = wl.suit[v.sp];
  const back = w.idx(40, 27), side = w.idx(43, 30);
  // The better patch lies one tile short of a recent stop, on the way back.
  function walk(other, potter = false) {
    map.fill(0); map[back] = 1; map[side] = other;
    Object.assign(v, { recent: [w.idx(40, 26)], state: 'idle', home: null, forageAfter: Infinity, path: null });
    // A good current tile triggers the short random wander instead.
    if (potter) map[w.idx(40, 30)] = 1;
    forceSimRandom(() => potter ? 0.42 : 0.8);
    wl.chooseTarget(v, vole);
    return v.path?.[0];
  }
  assert.equal(walk(0.86), side);
  assert.equal(walk(0), back);
  assert.equal(walk(0, true), back);
  assert.equal(walk(0.86, true), side);
  const a = spawn(deer, 50), b = spawn(deer, 52);
  a.heading = b.heading = 0;
  a.juvenile = b.juvenile = true;
  forceSimRandom(() => 0.2);
  assert.ok(play(wl, a, deer));
  let swaps = 0, drift = 0;
  for (let frame = 0; frame < 200; frame++) {
    const p = a.state === 'play' ? a : b, q = p === a ? b : a;
    if (p.state !== 'play') break;
    fleeUpdate(wl, q, deer, 0.025);
    playUpdate(wl, p, deer, 0.025 * deer.speed);
    if (q.state === 'play') swaps++;
    drift = Math.max(drift, Math.abs(q.y - 30.5));
  }

  assert.equal(swaps, 3);
  assert.ok(drift > 0.3);
  bolt(wl, b, a, 3, 1);
  assert.ok(!b.play && Math.abs(b.fx * (b.y - a.y) - b.fy * (b.x - a.x)) < 1e-6);
  console.log(`PASS ordinary walks, play (${swaps} swaps, ${drift.toFixed(2)} tiles lateral travel) and real flight`);
} finally { forceSimRandom(original); }
