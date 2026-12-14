// Exercise the local question against real passage and the same restored
// habitat fixture as salmon-bear-check. Fish start in the river and swim.
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { F, T } from '../js/config.js';
import { ToolActions } from '../js/tool-actions.js';
import { creekQuestion, creekNote, observeCoho } from '../js/ui/creek-question.js';

const g = new Game();
g.newGame(1987, 'free', 'standard', 'pnw', 5);
const w = g.world, wl = g.wildlife, url = new URL('http://localhost/?creek=1');
for (const link of ['http://localhost/', 'http://localhost/?creek=0', 'https://secondgrowth.earth/?creek=1']) {
  assert.equal(creekQuestion(g, new URL(link)), null);
}
for (const other of [{ map: 'weald' }, { mode: 'campaign' }, { visiting: true }]) {
  assert.equal(creekQuestion({ ...g, ...other }, url), null);
}
const q = creekQuestion(g, url), road = w.feature.indexOf(F.CULVERT);
assert.equal(q.site, road - w.w);
assert.match(creekNote(g, q), /cut off/);
new ToolActions(g).apply('demolish', [road]);
assert.ok(q.stretch.length > 70 && q.stretch.every(i => w.connected[i]));
assert.match(creekNote(g, q), /have a way in/);
g.day = 70;
const salmon = g.catalog.animals.find(d => d.special === 'salmon');
const map = wl.suit[salmon.index];
for (let i = 0; i < w.n; i++) map[i] = w.terrain[i] === T.CREEK ? 1 : w.terrain[i] === T.RIVER ? 0.3 : 0;
wl.salmonMonth(salmon, wl.state[salmon.index]);
assert.ok(wl.salmon.spawners > 0);
observeCoho(g, q);
assert.equal(q.seen, undefined, 'arrivals at the river are not upstream sightings');
for (let day = 0; day < 19 && !q.seen; day++) {
  for (let k = 0; k < 10; k++) wl.update(0.1);
  g.day++;
  observeCoho(g, q);
}
assert.ok(wl.agents.some(a => a.spawner && a.y < Math.floor(road / w.w) && w.terrain[w.idx(Math.floor(a.x), Math.floor(a.y))] === T.CREEK));
assert.match(creekNote(g, q), /adult coho was spotted above the road/);
w.feature[road] = F.CULVERT;
w.hydroDirty = true;
g.refreshEnvironment();
assert.match(creekNote(g, q), /cut off/);
console.log('PASS creek question,', q.stretch.length, 'upstream tiles, first sighting', q.seen);
