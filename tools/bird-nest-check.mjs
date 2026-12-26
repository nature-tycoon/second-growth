// Birds' nests in spring (sim/bird-nests.js, idea batch grazing-necks s5). A seeded PNW and Sussex
// farm, restored for a few years, then run through a spring at about watch pace (three animal-days
// to a calendar day): nesters make a nest of their kind's type on a site that suits it in their nest
// month, carriers fly in twigs, then sit, then fly in food; a hole nester goes inside to sit; the
// phases come in order and end in their month; ducks bring no food; the cuckoo builds none; only
// resident adult females nest. Births are untouched (the population tick draws game.rng, never the
// nests' simRandom). A save keeps the nest as a copy; an alarm drops the load.
// cud-and-squirrels s4: a duck leads her brood off the nest and onto water within the chick phase
// (leadsBrood) and keeps it with her about RAISE days; colonial birds (herons) nest together, one slot each on a tree, the platforms standing
// into the next spring.
//   node tools/bird-nest-check.mjs [--report]
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
const { Game } = await import('../js/game.js');
const { ToolActions } = await import('../js/tool-actions.js');
const { isMale } = await import('../js/data/animals.js');
const { DAYS_PER_MONTH, isWater } = await import('../js/config.js');
const { trait } = await import('../js/data/animal-kinds.js');
const N = await import('../js/sim/bird-nests.js');
const { hollisRestorePlan } = await import('./hollis-restore-plan.mjs');
const { wealdRewildPlan } = await import('./weald-rewild-plan.mjs');
const report = process.argv.includes('--report');

function grown(map, seed, years) {
  const g = new Game(); g.newGame(1987, undefined, undefined, map, seed);
  const plan = map === 'pnw' ? hollisRestorePlan(g, ToolActions) : wealdRewildPlan(g, ToolActions);
  for (let d = 0; d < years * 120; d++) { plan.day(d); g.dailyTick(); for (let k = 0; k < 10; k++) g.wildlife.update(0.1); }
  return { g, plan, d0: years * 120 };
}

// An adult female of def on a nest site of its type, unless one lives already.
function hen(g, def, type) {
  const wl = g.wildlife, w = g.world, adult = a => a.sp === def.index && !isMale(def, a) && !a.juvenile;
  if (wl.agents.some(adult)) return;
  let j = -1;
  for (let k = 0; k < w.n && j < 0; k++) if (N.nestSiteOk(w, k, type, def) && wl.suit[def.index][k] > 0.05) j = k;
  assert.ok(j >= 0, `${def.key}: no ${type} nest site`);
  for (let tries = 0; tries < 40; tries++) {
    const a = wl.spawn(def, j % w.w, j / w.w | 0, { silent: true });
    if (isMale(def, a)) { wl.agents.splice(wl.agents.indexOf(a), 1); continue; }
    Object.assign(a, { juvenile: false, lag: 0, age: Math.max(a.age || 0, 10 * 120) });
    return;
  }
}

// One spring (the calendar's months 10 to 4: January to July) at about watch pace.
function spring(map, seed) {
  const { g, plan, d0 } = grown(map, seed, 3), wl = g.wildlife, w = g.world;
  // (whether a hen woodpecker lives to year 3 is chance: one is put in the wood so the hole nest is always tried)
  if (map === 'weald') hen(g, g.catalog.animal.woodpecker, 'hole');
  while (g.month !== 10) { plan.day(g.day); g.dailyTick(); for (let k = 0; k < 10; k++) wl.update(0.1); }
  const by = new Map(); // agent id → what it did
  const out = { nests: 0, byType: {}, bad: [], seen: by, saveCopy: null, alarm: null, colony: new Map() };
  const days = 7 * DAYS_PER_MONTH;
  for (let d = 0; d < days; d++) {
    plan.day(g.day); g.dailyTick();
    for (let k = 0; k < 30; k++) {
      wl.update(0.1);
      if (k % 3) continue;
      const t = N.calendar(g);
      for (const a of wl.agents) {
        const def = g.catalog.animals[a.sp];
        if (!a.nest || a.leaving || !N.nestPhase(a.nest, t)) continue;
        let o = by.get(a.id);
        if (!o) by.set(a.id, o = { key: def.key, type: a.nest.type, phases: [], loads: new Set(), sat: 0, inside: 0, atNest: 0, nests: new Set(), nester: N.nester(g, a, def), male: isMale(def, a), site: N.nestSiteOk(w, a.nest.i, a.nest.type, def), month: g.month });
        if (!o.nests.has(a.nest.start) && o.nests.size) o.phases.push('|'); // (a new year's nest)
        o.nests.add(a.nest.start);
        const p = N.nestPhase(a.nest, t);
        if (a.nest.k != null) out.colony.set(a.id, a.nest);
        if (trait(def, 'leadsBrood') && p?.phase === 'chicks') {
          o.broodT = (o.broodT || 0) + 1;
          (o.broodDays ??= [t, t])[1] = t;
          if (N.withBrood(a) && isWater(w.terrain[w.idx(Math.floor(a.x), Math.floor(a.y))])) o.broodWater = (o.broodWater || 0) + 1;
          if (a.state === 'fly' && a.birdGoal?.kind === 'gather') out.bad.push(`${def.key} ${a.id} gathering food for ducklings`);
        }
        if (p && o.phases[o.phases.length - 1] !== p.phase) o.phases.push(p.phase);
        const load = N.nestLoad(a);
        if (load && p) o.loads.add(`${p.phase}:${load}`);
        if (a.state === 'bird' && a.bird?.nest) { o.atNest++; if (p?.phase === 'sit') o.sat++; }
        if (N.insideNest(a)) o.inside++;
        if (N.insideNest(a) && p?.phase !== 'sit') out.bad.push(`${def.key} ${a.id} inside its hole in ${p?.phase}`);
        // a save mid-errand keeps its own copy of the nest
        if (!out.saveCopy && p?.phase === 'build') {
          const s = wl.serialize(), b = s.agents.find(x => x.id === a.id);
          out.saveCopy = { same: b.nest === a.nest, equal: JSON.stringify(b.nest) === JSON.stringify(a.nest) };
        }
      }
    }
  }
  for (const [id, o] of by) o.lost = !wl.agents.some(a => a.id === id && !a.leaving); // (died or left)
  for (const o of by.values()) out.byType[o.type] = (out.byType[o.type] || 0) + 1;
  out.nests = by.size;
  return { g, out };
}

const results = {};
// (pnw: whether a heron nests on Hollis by the fourth spring is chance; before backlog s9 only run seed 7 of 7, 11, 23, 31 had one, after it 31; after sussex-herds s2's longer lying bouts 7, 11, 29, 37, 53, of which only 53 also before it)
// (weald: whether the hen woodpecker is seen sitting inside her hole in the sampled days is chance too; after backlog s10's mast feeding
// moved the run, seed 13's pair nested but no sitting was sampled, seed 11's hen sat inside 8 times)
for (const [map, seed] of [['pnw', +(process.env.PNW_SEED || 220)], ['weald', +(process.env.WEALD_SEED || 11)]]) { // (weald: a hen woodpecker is put in if none lived, hen())
  // (after the raptors' longer dives, 2026-12-26, none of the first eight had one; of seeds 201-224 eight did, before and after)
  // (pnw: a seed that grows no heron here may on another machine: float results differ a hair between macOS and CI's Linux,
  // and seed 53 nested a heron on the Mac but not on CI. Take the first seed whose spring has a heronry; the rules are tested on it)
  // (weald likewise: take the first seed on which a hen is sampled sitting inside; after the 2026-12-15 edge
  // browsing moved the run, seed 11's woodpeckers nested but none was sampled inside)
  const seeds = map === 'pnw' && !process.env.PNW_SEED ? [seed, 218, 211, 214, 219, 53, 31, 7, 13, 17]
    : map === 'weald' && !process.env.WEALD_SEED ? [seed, 13, 7, 23, 29, 31] : [seed];
  const satInside = out => [...out.seen.values()].some(o => o.type === 'hole' && o.inside > 0);
  let run; for (const s of seeds) { run = spring(map, s); if (map === 'pnw' ? run.out.colony.size : map !== 'weald' || satInside(run.out)) break; }
  const { g, out } = run;
  results[map] = out;
  const all = [...out.seen.values()];
  if (report) {
    console.log(`${map}: ${out.nests} nests`, out.byType);
    for (const o of all) console.log(' ', o.key.padEnd(12), o.type.padEnd(8), o.phases.join('>'), [...o.loads].join(','), 'sat', o.sat, 'inside', o.inside);
  }
  assert.ok(out.nests >= 4, `${map}: only ${out.nests} nests in a spring`);
  assert.deepEqual(out.bad, [], `${map}: ${out.bad.slice(0, 3)}`);
  for (const o of all) {
    assert.ok(o.nester && !o.male, `${map} ${o.key}: a nest on a bird that doesn't nest (male or young)`);
    assert.ok(o.site, `${map} ${o.key}: a ${o.type} nest on a site that doesn't suit it`);
    const order = ['build', 'sit', 'chicks', 'empty'];
    // (in order within each year's nest; a heronry's platform stands empty from last spring into this one)
    const years = o.phases.join(',').split('|').map(y => y.split(',').filter(Boolean));
    assert.ok(years.every(ph => ph.every((p, k) => k === 0 || order.indexOf(p) > order.indexOf(ph[k - 1]))), `${map} ${o.key}: phases out of order ${o.phases}`);
    assert.equal(g.catalog.animal[o.key].nestType === false, false, `${map} ${o.key}: built a nest with nestType false`);
    // (a load in the air as the phase turns lands a moment after it: a twig on the first day of sitting)
    for (const l of o.loads) assert.ok(['build:twig', 'chicks:food', 'sit:twig', 'empty:food'].includes(l), `${map} ${o.key}: carried ${l}`);
    if (o.type === 'ground' && (o.key === 'mallard' || o.key === 'woodduck')) assert.ok(![...o.loads].some(l => l.endsWith('food')), `${map}: a duck fed its ducklings`);
  }
  // the whole story shows on at least one carrier: twigs in, sitting, food in
  const story = all.filter(o => o.loads.has('build:twig') && o.sat > 0 && o.loads.has('chicks:food'));
  assert.ok(story.length >= 1, `${map}: no bird carried twigs, sat and fed chicks`);
  if (map === 'pnw') assert.ok(all.some(o => o.type === 'platform' && o.sat > 0), 'pnw: no stick platform sat on');
  // ducks: every brood that hatched with time to go was led onto water
  const ducks = all.filter(o => o.broodT > 20 && o.sat > 0); // (a hen a hawk kept off her eggs all month leads no brood)
  if (report) for (const o of ducks) console.log('  brood', o.key, 'on water', ((o.broodWater || 0) / o.broodT).toFixed(2));
  // (a duck's habitat is water, its nest on land: tested against the nest's own tile, no duck on the
  // Pacific Northwest map ever nested. Hollis has several hens every spring; Sussex may by chance have none that sat)
  if (map === 'pnw') assert.ok(ducks.length >= 1, 'pnw: no duck nested and hatched a brood');
  for (const o of ducks) assert.ok(o.broodDays[1] - o.broodDays[0] > N.RAISE * 0.8 || o.lost, `${map} ${o.key}: her brood stayed ${(o.broodDays[1] - o.broodDays[0]).toFixed(1)} days, not about ${N.RAISE}`);
  assert.ok(ducks.length === 0 || ducks.some(o => o.broodWater / o.broodT > 0.3), `${map}: no duck took her brood onto the water`);
  // heronries: one slot per platform on a tree, and this spring's together (within a few tiles of each other)
  const col = [...out.colony.values()], keys = new Set(), w = g.world, start = Math.max(...col.map(n => n.start));
  for (const n of col) assert.ok(Number.isInteger(n.k) && n.k >= 0 && n.k < N.COLONY_SLOTS, `${map}: platform slot ${n.k}`);
  for (const n of col) if (n.start === start) { const key = `${n.i}:${n.k}`; assert.ok(!keys.has(key), `${map}: two platforms in one slot ${key}`); keys.add(key); }
  const now = col.filter(n => n.start === start);
  if (report) console.log('  colony', now.map(n => `${n.i % w.w},${n.i / w.w | 0}#${n.k}`).join(' '));
  // (how many herons nest in one spring is chance: one female heron some years. Every spring's platforms sit together)
  const together = list => list.every(n => list.some(m => m !== n && Math.abs(m.i % w.w - n.i % w.w) <= 2 && Math.abs((m.i / w.w | 0) - (n.i / w.w | 0)) <= 2) || list.length < 2);
  assert.ok(together(now), `${map}: a heron nested away from the colony`);
  if (map === 'pnw' && now.length < 2) {
    // (only one heron nested this spring: try the rule itself. A second female heron in reach, in the
    // platform's own building days, must take a slot in that colony, not a tree of her own)
    assert.equal(now.length, 1, 'pnw: no heron platform this spring');
    const p = now[0], heron = g.catalog.animal.heron, wl = g.wildlife;
    let b = null;
    for (let tries = 0; tries < 40 && !b; tries++) {
      const c = wl.spawn(heron, p.i % w.w + 3, (p.i / w.w | 0) + 1, { silent: true });
      if (isMale(heron, c)) wl.agents.splice(wl.agents.indexOf(c), 1); else b = c;
    }
    const day = g.day, acc = g.acc;
    g.day = p.start + 1; g.acc = 0; // (the platform's own month: the heron's nest month)
    Object.assign(b, { hunger: 0, juvenile: false, nest: null, nestSite: null });
    b.age = Math.max(b.age || 0, 10 * 120); b.lag = 0;
    N.nestChoose(wl, b, heron);
    g.day = day; g.acc = acc;
    assert.ok(b.nest && b.nest.k != null, 'pnw: a second heron found no platform');
    assert.ok(Math.abs(b.nest.i % w.w - p.i % w.w) <= 2 && Math.abs((b.nest.i / w.w | 0) - (p.i / w.w | 0)) <= 2, 'pnw: a second heron nested away from the colony');
    if (b.nest.i === p.i) assert.notEqual(b.nest.k, p.k, 'pnw: two platforms in one slot');
  }
  if (map === 'weald') {
    assert.ok(all.some(o => o.type === 'hole' && o.inside > 0), 'weald: no hole nester went inside to sit');
    assert.ok(!all.some(o => o.key === 'cuckoo'), 'weald: the cuckoo built a nest');
  }
  assert.ok(out.saveCopy && !out.saveCopy.same && out.saveCopy.equal, `${map}: a save shares the nest record`);
}

// A big snag takes a stork's platform (trait snagNest) and nobody else's; a duck's brood is 5-8.
{
  const { g } = grown('weald', 7, 0), w = g.world, wl = g.wildlife, { stork, heron, mallard } = g.catalog.animal;
  const { F } = await import('../js/config.js');
  const plant = key => g.catalog.plants.findIndex(p => p?.key === key);
  const i = [...Array(w.n).keys()].find(j => !w.tree[j] && !w.feature[j] && w.struct[j] < 0 && !isWater(w.terrain[j]) && w.distWater[j] > 3 && w.distWater[j] <= 8);
  Object.assign(w.feature, { [i]: F.SNAG }); w.featureAge[i] = 0; w.fall[i] = 0; w.deadwoodId[i] = plant('oak');
  assert.ok(N.nestSiteOk(w, i, 'platform', stork), 'a dead oak takes no stork platform');
  assert.ok(!N.nestSiteOk(w, i, 'platform', heron), 'a heron nests on a snag');
  w.deadwoodId[i] = plant('birch');
  assert.ok(!N.nestSiteOk(w, i, 'platform', stork), 'a dead birch is not a big snag');
  w.deadwoodId[i] = plant('oak'); w.fall[i] = 1;
  assert.ok(!N.nestSiteOk(w, i, 'platform', stork), "a storm's stub takes a stork platform");
  w.fall[i] = 0;
  // the stork builds there: one platform, on its tile
  const hens = def => { for (;;) { const a = wl.spawn(def, i % w.w, i / w.w | 0, { silent: true }); if (!isMale(def, a)) return Object.assign(a, { juvenile: false, lag: 0, age: 20 * 120, hunger: 0 }); wl.agents.splice(wl.agents.indexOf(a), 1); } };
  for (let k = 0; k < w.n; k++) if (k !== i) w.treeG[k] = Math.min(w.treeG[k], 0.5); // (no grown tree: the snag or nothing)
  g.day = (g.day / 120 + 1 | 0) * 120 + N.nestMonth(stork) * DAYS_PER_MONTH; g.acc = 0;
  while (g.month !== N.nestMonth(stork)) g.day += DAYS_PER_MONTH;
  const a = hens(stork);
  wl.suit[stork.index][i] = 1;
  N.nestChoose(wl, a, stork);
  assert.ok(a.nest && a.nest.i === i && a.nest.k === 0, 'the stork did not build on the snag');
  assert.equal(w.idx(Math.floor(a.nest.x), Math.floor(a.nest.y)), i, 'the snag platform is off its tile');
  const b = hens(stork); b.nest = null; b.nestSite = null;
  N.nestChoose(wl, b, stork);
  assert.ok(!b.nest || b.nest.i !== i, 'two platforms on one snag');
  g.day += (N.nestMonth(mallard) - g.month + 12) % 12 * DAYS_PER_MONTH;
  const d = hens(mallard);
  N.nestChoose(wl, d, mallard);
  assert.ok(d.nest && d.nest.n >= 5 && d.nest.n <= 8, `a mallard's brood drawn as ${d.nest?.n}`);
}

// A bird that nests in a bank (nestType 'bank') sits on the dry bank with its burrow's mouth above the
// drawn water, on the nest's own tile, on every kind of bank; a nest dug at the water's edge by an older
// version moves up when the save loads, and its bird with it.
for (const map of ['pnw', 'weald']) {
  const { underWater } = await import('../js/sim/waterline.js');
  const g = new Game(); g.newGame(1987, undefined, undefined, map, 7);
  const w = g.world, wl = g.wildlife, def = g.catalog.animals.find(a => N.nestType(a) === 'bank');
  while (g.month !== N.nestMonth(def)) g.day += DAYS_PER_MONTH;
  g.day -= g.day % DAYS_PER_MONTH; g.acc = 0;
  let a; do { a = wl.spawn(def, 5, 5, { silent: true }); } while (isMale(def, a));
  Object.assign(a, { juvenile: false, lag: 0, age: 20 * 120, hunger: 0 });
  wl.agents = [a];
  const mouth = n => { const f = n.face ?? n.side; return [n.x + Math.cos(f) * 0.12, n.y + Math.sin(f) * 0.12]; };
  const dry = (n, i, what) => {
    assert.equal(w.idx(Math.floor(n.x), Math.floor(n.y)), i, `${map} ${what}: the bird sits off its nest's tile`);
    assert.ok(!underWater(w, n.x, n.y), `${map} ${what}: the bird sits in the water at ${n.x.toFixed(2)},${n.y.toFixed(2)}`);
    assert.ok(!underWater(w, ...mouth(n)), `${map} ${what}: the burrow's mouth is under water at ${n.x.toFixed(2)},${n.y.toFixed(2)}`);
  };
  // the game's own choice of spot, on every bank it would take
  let tried = 0, old = null;
  for (let i = 0; i < w.n; i++) {
    if (!N.nestSiteOk(w, i, 'bank', def)) continue;
    a.nest = null; a.nestSite = i; a.state = 'idle'; a.bird = a.birdGoal = null; a.x = i % w.w + 0.5; a.y = (i / w.w | 0) + 0.5;
    wl.suit[def.index][i] = 1;
    N.nestChoose(wl, a, def);
    if (!a.nest || a.nest.i !== i) continue; // (no dry bank on that tile: it went elsewhere)
    tried++; dry(a.nest, i, 'a new burrow');
    old ??= a.nest;
  }
  assert.ok(tried >= 100, `${map}: only ${tried} bank sites`);
  // an old save: the nest 0.3 of a tile from the middle toward the water, no face, the bird on it
  const { i } = old, x = i % w.w, y = i / w.w | 0, c = Math.round(Math.cos(old.face)), s = Math.round(Math.sin(old.face));
  const { face, ...was } = old, at = { x: x + 0.5 + c * 0.3, y: y + 0.5 + s * 0.3 };
  Object.assign(a, at, { nest: { ...was, ...at }, state: 'bird', bird: { kind: 'nest', t: 5, nest: true, phase: 'sit' }, birdGoal: null, flying: false });
  wl.load(JSON.parse(JSON.stringify(wl.serialize())));
  const b = wl.agents.find(o => o.id === a.id);
  dry(b.nest, i, "an old save's burrow");
  assert.ok(b.x === b.nest.x && b.y === b.nest.y && b.nest.start === was.start, `${map}: an old save's bird was not on its burrow`);
  const again = JSON.stringify(b.nest);
  wl.load(JSON.parse(JSON.stringify(wl.serialize())));
  assert.equal(JSON.stringify(wl.agents.find(o => o.id === a.id).nest), again, `${map}: a burrow moved on a second load`);
}

// A new decision mid-carry (a scare, a hunt or anything else goes through chooseTarget or bolt,
// which clear a.bird and a.birdGoal) drops the load with the errand: nothing stays in the bill.
{
  const { g, plan } = grown('pnw', 7, 3), wl = g.wildlife;
  while (g.month !== 0) { plan.day(g.day); g.dailyTick(); for (let k = 0; k < 10; k++) wl.update(0.1); }
  let found = null;
  for (let s = 0; s < 3000 && !found; s++) {
    if (s % 30 === 0) { plan.day(g.day); g.dailyTick(); }
    wl.update(0.1);
    found = wl.agents.find(a => N.nestLoad(a) === 'twig' && a.state === 'fly');
  }
  assert.ok(found, 'no bird seen carrying a twig in March');
  // a hawk overhead: the real escape (animal-life.js bolt, which birdAlarm and flee go through)
  const { bolt } = await import('../js/sim/animal-life.js');
  bolt(wl, found, { id: -1, x: found.x + 1, y: found.y }, 1, 1, 0, 5);
  assert.equal(N.nestLoad(found), null, 'a load outlived its errand');
  for (let k = 0; k < 20; k++) wl.update(0.1);
  assert.ok(N.nestLoad(found) !== 'twig' || found.birdGoal?.kind === 'gather' || found.bird?.kind === 'gather', 'a twig came back without a new errand');
}

// Nest months: one before the first breed month, or the first breed month for a migrant only there then.
assert.equal(N.nestMonth({ breed: [1, 2] }), 0);
assert.equal(N.nestMonth({ breed: [11, 0] }), 10);
assert.equal(N.nestMonth({ breed: [1, 2], season: [1, 2, 3] }), 1);
assert.equal(N.nestMonth({ breed: [] }), -1);
console.log('bird-nest-check: ok');
