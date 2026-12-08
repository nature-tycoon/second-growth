// Grey squirrels stripping bark (js/sim/bark-stripping.js, ideas cud-and-squirrels s6), headless:
//   - the Sussex grey squirrel has the trait; Atlanta's gray squirrel (same species, at home) doesn't
//   - in May-July a grey strips young oaks round it (about 10-40 years old), never a guarded one,
//     never a seedling or an old oak, and nothing outside the season
//   - the first stripping of a wild tree says so in a note (and opens the guard tool in the campaign);
//     stripping a tree the player planted offers tree guards, once, as beavers' cutting one does
//   - each spring the wounds weather (3 -> 2 -> 1 -> healed); the mark goes with its tree; save/load keeps it
//   node tools/bark-strip-check.mjs
import assert from 'node:assert/strict';

globalThis.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
const root = new URL('../js/', import.meta.url).href;
const { Game } = await import(root + 'game.js');
const { DAYS_PER_YEAR, DAYS_PER_MONTH, T } = await import(root + 'config.js');
const { trait } = await import(root + 'data/animal-kinds.js');
const { removeTree } = await import(root + 'sim/plants.js');
const { GUARDED, PLANTED } = await import(root + 'sim/tree-guard.js');
const { stripBark, barkDay, STRIP_MONTHS } = await import(root + 'sim/bark-stripping.js');

let checks = 0;
const check = (name, fn) => { fn(); checks++; console.log(`PASS ${name}`); };

check('Only the Sussex grey strips bark', () => {
  const weald = new Game(); weald.newGame(1987, 'free', 'standard', 'weald', 7);
  const atl = new Game(); atl.newGame(1987, 'free', 'standard', 'atlanta', 7);
  assert.ok(trait(weald.catalog.animal.greysquirrel, 'stripsBark') > 0);
  assert.ok(!trait(atl.catalog.animal.graysquirrel, 'stripsBark'));
});

// a cleared Sussex farm: a block of oaks of mixed ages round three greys, every other pole oak guarded
const g = new Game(); g.newGame(1987, 'free', 'standard', 'weald', 7); g.speed = 0;
const w = g.world, wl = g.wildlife, def = g.catalog.animal.greysquirrel, oak = g.catalog.plant.oak;
for (const prop of ['ground', 'shrub', 'tree', 'feature', 'guard', 'stripped']) w[prop].fill(0);
w.struct.fill(-1); w.terrain.fill(T.SOIL);
wl.agents = []; wl.recount();
const pole = [], seedling = [], old = [];
for (let y = 20; y < 36; y++) for (let x = 30; x < 46; x++) {
  const i = w.idx(x, y), k = (x + y) % 4;
  w.setPlant(i, oak, 1, (k === 0 ? 2 : k === 1 ? 120 : 20 + (x % 7) * 2) * DAYS_PER_YEAR);
  (k === 0 ? seedling : k === 1 ? old : pole).push(i);
}
const caged = pole.filter((_, k) => k % 2 === 0), bare = pole.filter((_, k) => k % 2 === 1);
for (const i of caged) w.guard[i] = GUARDED;
const greys = [0, 1, 2].map(k => { const a = wl.spawn(def, 36 + k * 2, 28, { silent: true, age: 400 }); a.juvenile = false; return a; });
const offers = [], notes = [];
g.on('guardOffer', j => offers.push(j));
g.on('notify', n => { if (/Grey squirrels/.test(n.text)) notes.push(n); });
const days = (month, n) => {
  for (let d = 0; d < n; d++) {
    g.day = 5 * DAYS_PER_YEAR + month * DAYS_PER_MONTH + (d % DAYS_PER_MONTH);
    for (const a of greys) stripBark(g, a, def, Math.floor(a.x), Math.floor(a.y));
  }
};
const count = list => list.filter(i => w.stripped[i]).length;

check('Outside May-July no bark is stripped', () => {
  for (const m of [0, 1, 5, 6, 7, 8, 9, 10, 11]) days(m, 30);
  assert.equal(count(pole) + count(seedling) + count(old), 0);
});
check('In early summer greys strip unguarded pole-stage oaks, never guarded ones, seedlings or old oaks', () => {
  days(STRIP_MONTHS[0], 30); days(STRIP_MONTHS[1], 30);
  assert.ok(count(bare) >= 3, `some young oaks stripped (${count(bare)} of ${bare.length})`);
  assert.equal(count(caged), 0, 'guarded oaks spared');
  assert.equal(count(seedling) + count(old), 0, 'seedlings and old oaks left');
  assert.ok(g.stats.barkStripped >= count(bare));
});
check('The first stripping of a wild tree is a note, once, and no time-lapse stop', () => {
  assert.equal(notes.length, 1);
  assert.equal(offers.length, 0);
  assert.ok(g.flags.barkStripped && !g.flags.guardOffered);
});
check('Greys stripping a planted tree offer tree guards, once', () => {
  const mine = bare.filter(i => !w.stripped[i]);
  for (const i of mine) w.guard[i] = PLANTED;
  days(STRIP_MONTHS[2], 30); days(STRIP_MONTHS[2], 30);
  assert.ok(mine.some(i => w.stripped[i] || !w.tree[i]), 'a planted tree stripped');
  assert.equal(offers.length, 1);
  assert.equal(g.flags.guardWhy, 'bark');
  assert.ok(g.flags.guardOffered);
  assert.equal(notes.length, 1, 'no second note');
});
check('A stripped tree is set back but lives on (most of them)', () => {
  const hit = bare.filter(i => w.stripped[i]);
  assert.ok(hit.every(i => w.tree[i] && w.treeG[i] < 1 && w.treeG[i] >= 0.2));
});
check('Each spring the wounds weather and heal; the mark goes with its tree', () => {
  const hit = bare.filter(i => w.stripped[i]), i0 = hit[0];
  const spring = d => { g.day = d * DAYS_PER_YEAR + STRIP_MONTHS[0] * DAYS_PER_MONTH - 1; barkDay(g); };
  spring(6); assert.ok(hit.every(i => w.stripped[i] === 2));
  spring(7); spring(8); assert.ok(hit.every(i => w.stripped[i] === 0));
  w.stripped[i0] = 3; removeTree(w, i0, 'wind', g.rng);
  assert.equal(w.stripped[i0], 0);
});
check('Save and load keep the scars', () => {
  const marked = bare.filter(i => w.tree[i]).slice(0, 5); for (const i of marked) w.stripped[i] = 2;
  const g2 = new Game(); g2.newGame(1987, 'free', 'standard', 'weald', 7);
  assert.notEqual(g2.restoreSave(structuredClone(g.saveData())), false, 'the save loads');
  assert.ok(marked.every(i => g2.world.stripped[i] === 2));
  assert.ok(g2.flags.barkStripped, 'the note stays given');
});
console.log(`bark-strip-check: ${checks} checks passed`);
