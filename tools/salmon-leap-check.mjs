// Sample two minutes of continuous swimming across all seven salmon clocks.
// Riffle crossings are separate, handled by riverFishStep in the simulation.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const { salmonLeap } = await import('../js/render3d/actors-common.js');

let starts = 0, active = 0;
const intervals = [];
for (let id = 1; id <= 7; id++) {
  const fish = { id };
  let last = null, inArc = salmonLeap(fish, 0) >= 0;
  for (let frame = 1; frame <= 120 * 60; frame++) {
    const jumping = salmonLeap(fish, frame / 60) >= 0;
    if (jumping) active++;
    if (jumping && !inArc) {
      starts++;
      if (last != null) intervals.push((frame - last) / 60);
      last = frame;
    }
    if (!jumping && inArc && last != null) {
      assert.ok(Math.abs(frame - last - 0.95 * 60) <= 1, 'keep the full leap arc');
    }
    inArc = jumping;
  }
  assert.ok(last != null, 'each moving fish still leaps');
}
console.log(`${starts} leaps, ${(100 * active / (7 * 120 * 60)).toFixed(1)}% of swim time in a leap`);
assert.ok(intervals.every(seconds => seconds >= 3 && seconds <= 6), 'space routine leaps by 3–6 seconds');
assert.ok(starts >= 180 && starts <= 205, 'roughly a quarter fewer than the original 255 leaps');
