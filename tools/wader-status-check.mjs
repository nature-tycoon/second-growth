// The inspector and Watch share this activity line. A bird keeps move='fly' on foot.
import { register } from 'node:module';
import assert from 'node:assert/strict';
register('./three-loader.mjs', import.meta.url);
globalThis.Image = class {};
globalThis.matchMedia = () => ({ matches: false });
globalThis.window = { addEventListener() {} };
globalThis.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
const { Game } = await import('../js/game.js');
const { UI } = await import('../js/ui/ui.js');
const game = new Game();
game.newGame(1987);
const def = game.catalog.animal.heron;
const a = { id: -1, move: def.move, state: 'walk', wade: true, flying: false };
const status = () => UI.prototype.agentStatus.call({ game }, a, def);
assert.equal(status(), 'Wading');
Object.assign(a, { state: 'fly', flying: true }); // interrupted walk, old wade flag
assert.equal(status(), 'Flying');
Object.assign(a, { state: 'idle', flying: false });
assert.equal(status(), 'Resting / foraging');
Object.assign(a, { state: 'fish', fishing: { phase: 'watch' } });
assert.equal(status(), 'Watching the water for fish');
Object.assign(a, { state: 'feed', prey: true });
assert.equal(status(), 'Eating its catch');
Object.assign(a, { state: 'walk', wade: false, birdGround: true });
assert.equal(status(), 'Hopping between feeding spots');
console.log('PASS wader activity captions through takeoff, landing and fishing');
