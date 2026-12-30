// Trails, views and blinds (GitHub 165): node tools/visitor-trail-check.mjs
// - Laying a trail clears a fallen log or a stump in the way; a standing snag stays.
// - Water, old forest and a waterfall further off count as scenery, unless closed canopy is in the way.
// - A wildfire passes a viewing blind by; it still burns a nest box.
import assert from 'node:assert/strict';
globalThis.localStorage ||= { getItem() { return null; }, setItem() {}, removeItem() {} };
const { Game } = await import('../js/game.js');
const { T, F, H } = await import('../js/config.js');
const { farSights } = await import('../js/sim/visitors.js');
let checks = 0;
const check = (name, fn) => { fn(); checks++; console.log('PASS ' + name); };
const g = new Game(); g.newGame(1987, 'free', 'standard', 'pnw', 1); g.autosave = false;
const w = g.world, tools = g.catalog.tools;

check('A trail clears fallen logs and stumps, and leaves snags', () => {
  const i = w.idx(30, 30);
  for (const [f, laid] of [[F.LOG, true], [F.STUMP, true], [F.SNAG, null]]) {
    w.terrain[i] = T.SOIL; w.feature[i] = f; w.struct[i] = -1; w.tree[i] = 0;
    assert.equal(tools.trail.apply(g, i), laid);
    assert.equal(w.terrain[i], laid ? T.TRAIL : T.SOIL);
    assert.equal(w.feature[i], laid ? 0 : F.SNAG);
  }
});

check('Big sights carry across open ground, not through forest', () => {
  w.habitat.fill(H.MEADOW); w.canopy.fill(0);
  assert.deepEqual(farSights(w, 40, 40), { water: 0, old: 0, fall: 0 });
  for (let y = 0; y < w.h; y++) w.habitat[w.idx(50, y)] = H.POND;
  assert.equal(farSights(w, 40, 40).water, 1, 'water 10 tiles off is seen');
  assert.equal(farSights(w, 30, 40).water, 0, '20 tiles off is too far');
  for (let y = 0; y < w.h; y++) { w.canopy[w.idx(45, y)] = 0.9; w.habitat[w.idx(45, y)] = H.MATURE_FOREST; }
  const s = farSights(w, 40, 40);
  assert.equal(s.water, 0, 'the forest hides the water');
  assert.equal(s.old, 1, 'and is a sight itself');
});

check('A wildfire leaves a viewing blind standing', () => {
  const i = w.idx(32, 30);
  w.feature[i] = F.BLIND; g.events.burnFeaturesAndWildlife(i); assert.equal(w.feature[i], F.BLIND);
  w.feature[i] = F.NESTBOX; g.events.burnFeaturesAndWildlife(i); assert.equal(w.feature[i], 0);
});
console.log(`visitor-trail-check: ${checks} checks passed`);
