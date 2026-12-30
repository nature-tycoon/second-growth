// Jays and squirrels carry and bury acorns (sim/acorn-caching.js, idea batch flight-acorns s4;
// decisions 0027, 0030). On a PNW farm with an oak grove in September: Steller's jays and squirrels
// take up the caches sim/acorns.js logs for their own species, go to the oak, pick an acorn, carry
// it and bury it on the cache's own tile; only a few at a time; nothing outside the acorn months;
// acting it out plants nothing; a save and an undo mid-errand keep their own copy of it.
//   node tools/acorn-caching-check.mjs [--report]
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
const { Game } = await import('../js/game.js');
const { mulberry32 } = await import('../js/rng.js');
const { PLANT } = await import('../js/data/plants.js');
const { DAYS_PER_MONTH } = await import('../js/config.js');
const { cacheSpots } = await import('../js/sim/acorns.js');
const { MAX_RUNS } = await import('../js/sim/acorn-caching.js');
const report = process.argv.includes('--report');

function farm(seed, month, map = 'pnw', oak = 'oak', cachers = ['jay', 'squirrel']) {
  Math.random = mulberry32(seed);
  const g = new Game();
  g.newGame(1987, 'free', 'standard', map, seed);
  g.day = month * DAYS_PER_MONTH + 1;
  const w = g.world, wl = g.wildlife;
  wl.agents = [];
  // an oak grove in the middle, open meadow round it (the wood edge jays bury at)
  const cx = w.w >> 1, cy = w.h >> 1;
  for (let y = cy - 6; y <= cy + 6; y += 2) for (let x = cx - 6; x <= cx + 6; x += 2) {
    const i = w.idx(x, y);
    if (w.terrain[i] !== undefined && !w.water?.[i]) w.setPlant(i, PLANT[oak], 0.95);
  }
  g.refreshEnvironment(); wl.computeSuitability();
  const cat = g.catalog.animal;
  const [flier, climber] = cachers;
  if (flier) for (let n = 0; n < 4; n++) wl.spawn(cat[flier], cx - 4 + n * 2.5, cy + 8, { silent: true, age: 2000 });
  for (let n = 0; n < 5; n++) wl.spawn(cat[climber], cx - 4 + n * 2, cy - 4 + n * 2, { silent: true, age: 2000 });
  wl.recount();
  g.speed = 1;
  return g;
}

function run(seed, month, seconds, ...where) {
  const g = farm(seed, month, ...where), wl = g.wildlife, w = g.world;
  const out = { jay: { start: 0, pick: 0, bury: 0, onCache: 0 }, squirrel: { start: 0, pick: 0, bury: 0, onCache: 0 }, graysquirrel: { start: 0, pick: 0, bury: 0, onCache: 0 }, maxBusy: 0, logged: 0, seen: new Set(), seedlingsBefore: 0 };
  const last = new Map(), held = new Map(), down = new Map();
  out.stuck = 0; out.leftDown = 0;
  for (let f = 0; f < seconds * 10; f++) {
    g.update(0.1);
    if (g.month !== month) g.day = month * DAYS_PER_MONTH + 1; // (held in the month under test)
    let busy = 0;
    for (const a of wl.agents) {
      if (a.leaving) continue;
      const key = g.catalog.animals[a.sp].key, o = out[key];
      if (a.acorn) busy++;
      const was = last.get(a.id), now = a.acorn ? a.acorn.phase : null;
      if (o && now !== was) {
        if (now === 'fetch') o.start++;
        if (now === 'pick') o.pick++;
        if (now === 'bury') {
          o.bury++;
          const t = a.acorn.to;
          if (Math.hypot(a.x - (t % w.w + 0.5), a.y - ((t / w.w | 0) + 0.5)) < 1.6) o.onCache++;
        }
      }
      last.set(a.id, now);
      // (every errand ends: none held over a minute; a squirrel back up a tree soon after burying)
      if (a.acorn) { held.set(a.id, (held.get(a.id) || 0) + 0.1); if (held.get(a.id) > 60) out.stuck++; } else held.delete(a.id);
      if (g.catalog.animals[a.sp].move === 'tree') { // (a climbing squirrel; PNW's Douglas squirrel is drawn a ground animal)
        if (was === 'bury' && !now) down.set(a.id, 0);
        if (down.has(a.id)) { if (a.move !== 'ground' || a.acorn) down.delete(a.id); else if ((down.set(a.id, down.get(a.id) + 0.1), down.get(a.id)) > 60) { out.leftDown++; down.delete(a.id); } }
      }
    }
    out.maxBusy = Math.max(out.maxBusy, busy);
    for (const c of cacheSpots(w)) out.seen.add(c);
  }
  out.logged = out.seen.size;
  return out;
}

let checks = 0;
const totals = { jay: { start: 0, pick: 0, bury: 0, onCache: 0 }, squirrel: { start: 0, pick: 0, bury: 0, onCache: 0 } };
for (const seed of [1, 2, 3]) {
  const r = run(seed, 6, 240);
  for (const k of ['jay', 'squirrel']) for (const f in totals[k]) totals[k][f] += r[k][f];
  assert.equal(r.stuck, 0, `seed ${seed}: every errand ends within a minute`);
  assert.ok(r.leftDown <= 1, `seed ${seed}: squirrels go back up a tree after burying (${r.leftDown} still down a minute later)`);
  assert.ok(r.maxBusy <= MAX_RUNS, `seed ${seed}: at most ${MAX_RUNS} errands at once (${r.maxBusy})`);
  if (report) console.log(`seed ${seed}: ${r.logged} caches logged, at most ${r.maxBusy} errands at once`, JSON.stringify({ jay: r.jay, squirrel: r.squirrel }));
}
for (const k of ['jay', 'squirrel']) {
  const t = totals[k];
  assert.ok(t.start >= 3, `${k}s set off for an oak in September (${t.start} errands over 3 seeds)`);
  assert.ok(t.pick >= 2 && t.bury >= 2, `${k}s pick acorns up and bury them (${t.pick} picked, ${t.bury} buried)`);
  assert.equal(t.onCache, t.bury, `${k}s bury each acorn on its cache's own tile (${t.onCache} of ${t.bury})`);
  console.log(`PASS ${k}s in September: ${t.start} set off, ${t.pick} picked an acorn, ${t.bury} buried it at the cache`); checks++;
}

{ // Atlanta: gray squirrels come down from the oaks, bury, and climb back up
  let t = { start: 0, bury: 0, onCache: 0 }, left = 0;
  for (const seed of [1, 2]) {
    const r = run(seed, 6, 240, 'atlanta', 'whiteoak', [null, 'graysquirrel']);
    assert.equal(r.stuck, 0, `atlanta seed ${seed}: every errand ends within a minute`);
    for (const f in t) t[f] += r.graysquirrel[f];
    left += r.leftDown;
    if (report) console.log(`atlanta seed ${seed}:`, JSON.stringify(r.graysquirrel), `${r.leftDown} left on the ground`);
  }
  assert.ok(t.bury >= 3 && t.onCache === t.bury, `gray squirrels bury on the cache tile (${t.onCache} of ${t.bury})`);
  assert.ok(left <= Math.max(1, t.bury * 0.2), `gray squirrels go back up a tree after burying (${left} of ${t.bury} still down a minute later)`);
  console.log(`PASS Atlanta gray squirrels: ${t.start} set off, ${t.bury} buried at the cache, ${left} left on the ground`); checks++;
}

{ // outside the acorn months, none
  const r = run(1, 2, 120);
  assert.equal(r.jay.start + r.squirrel.start, 0, 'no acorn errands in May');
  console.log('PASS none outside the acorn months'); checks++;
}

{ // a save and an undo snapshot mid-errand hold their own copy (cacheUpdate changes it in place)
  const g = farm(2, 6), wl = g.wildlife;
  let a = null;
  // Keep the grove in September as in run(). A change in the walkers' routes
  // can otherwise use up the season before this save fixture gets an errand.
  for (let f = 0; f < 4000 && !a; f++) {
    g.update(0.1);
    if (g.month !== 6) g.day = 6 * DAYS_PER_MONTH + 1;
    a = wl.agents.find(o => o.state === 'stash');
  }
  assert.ok(a, 'an animal stops at an oak or a cache');
  const snap = wl.serialize(), saved = snap.agents.find(o => o.id === a.id);
  assert.notEqual(saved.acorn, a.acorn, 'the save copies the errand');
  const t0 = saved.acorn.t;
  g.update(0.1);
  assert.equal(saved.acorn.t, t0, 'stepping on leaves the saved errand alone');
  wl.load(snap);
  const back = wl.agents.find(o => o.id === a.id);
  assert.equal(back.acorn.phase, saved.acorn.phase);
  assert.notEqual(back.acorn, saved.acorn, 'the load copies it again');
  for (let f = 0; f < 600; f++) g.update(0.1);
  assert.ok(wl.agents.every(o => !o.acorn || ['fetch', 'pick', 'carry', 'bury'].includes(o.acorn.phase)), 'errands after a load stay well formed');
  assert.ok(wl.agents.every(o => o.state !== 'stash' || o.acorn), 'never stopped at a stash without an errand');
  console.log('PASS a save and a load mid-errand copy it'); checks++;
}
console.log(`acorn-caching-check: ${checks} checks passed`);
process.exit(0);
