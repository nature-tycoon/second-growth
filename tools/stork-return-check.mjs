// Released white storks leave for the winter and come back in spring (GitHub 163): node tools/stork-return-check.mjs
import assert from 'node:assert/strict';
globalThis.localStorage ||= { getItem() { return null; }, setItem() {}, removeItem() {} };
const { Game } = await import('../js/game.js');
const g = new Game(); g.newGame(1987, 'free', 'standard', 'weald', 7); g.autosave = false;
const def = g.catalog.animal.stork, st = g.wildlife.state[def.index], w = g.world;
const here = () => g.wildlife.agents.filter(a => a.sp === def.index && !a.leaving).length;
const tick = () => { g.dailyTick(); for (let k = 0; k < 4; k++) g.wildlife.update(0.25); };
while (g.month !== 4) tick();
g.wildlife.introduce(def, 60, 40);
assert.equal(here(), 2);
let away = false, back = false;
for (let d = 0; d < 120; d++) {
  tick();
  if (g.month >= 7 && g.month <= 11 && !here()) away = true;
  if (g.month === 11) assert.match(g.wildlife.canIntroduce(def, 60, 40) || '', /away at this time of year|can't be released/);
  if (away && g.month <= 1 && here()) back = true;
}
assert.ok(away, 'gone for the winter');
assert.ok(back, `back in spring (K ${st.K.toFixed(2)})`);
console.log('PASS released storks winter away and come back in spring');
