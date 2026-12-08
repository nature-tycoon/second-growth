// Probe: ducks leading broods and heronries (idea batch cud-and-squirrels s4). A seeded farm grown a
// few years, then a spring at about watch pace: per duck with chicks, how long after hatching she
// left the nest, whether she reached water, time on water vs walking; per colonial bird, its nest
// tile and slot, and how many colonies there are.
//   node tools/brood-heronry-probe.mjs [pnw|weald] [seed]
globalThis.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
const { Game } = await import('../js/game.js');
const { ToolActions } = await import('../js/tool-actions.js');
const { DAYS_PER_MONTH, isWater } = await import('../js/config.js');
const { trait } = await import('../js/data/animal-kinds.js');
const N = await import('../js/sim/bird-nests.js');
const { hollisRestorePlan } = await import('./hollis-restore-plan.mjs');
const { wealdRewildPlan } = await import('./weald-rewild-plan.mjs');
const map = process.argv[2] || 'weald', seed = +(process.argv[3] || 7), years = +(process.argv[4] || 4);
const g = new Game(); g.newGame(1987, undefined, undefined, map, seed);
const plan = map === 'pnw' ? hollisRestorePlan(g, ToolActions) : wealdRewildPlan(g, ToolActions);
const wl = g.wildlife, w = g.world;
for (let d = 0; d < years * 120; d++) { plan.day(d); g.dailyTick(); for (let k = 0; k < 10; k++) wl.update(0.1); }
while (g.month !== 10) { plan.day(g.day); g.dailyTick(); for (let k = 0; k < 10; k++) wl.update(0.1); }
const ducks = new Map(), herons = new Map();
for (let d = 0; d < 7 * DAYS_PER_MONTH; d++) {
  plan.day(g.day); g.dailyTick();
  for (let k = 0; k < 30; k++) {
    wl.update(0.1);
    const t = N.calendar(g);
    for (const a of wl.agents) {
      const def = g.catalog.animals[a.sp];
      if (!a.nest || a.leaving) continue;
      const p = N.nestPhase(a.nest, t);
      if (trait(def, 'colonial')) herons.set(a.id, `${def.key} tile ${a.nest.i % w.w},${a.nest.i / w.w | 0} slot ${a.nest.k} phase ${p?.phase} start ${a.nest.start}`);
      if (!trait(def, 'leadsBrood') || p?.phase !== 'chicks') continue;
      let o = ducks.get(a.id);
      if (!o) ducks.set(a.id, o = { key: def.key, type: a.nest.type, left: null, water: 0, walk: 0, nest: 0, other: 0, n: 0, far: 0, states: new Set() });
      const since = t - a.nest.start - N.SIT, wet = isWater(w.terrain[w.idx(Math.floor(a.x), Math.floor(a.y))]);
      o.n++;
      if (o.left == null && !N.atNest(a, w)) o.left = since.toFixed(2);
      if (N.withBrood(a)) { if (wet) o.water++; else o.walk++; } else if (a.bird?.nest) o.nest++; else { o.other++; o.states.add(`${a.state}:${a.bird?.kind || a.birdGoal?.kind || ''}`); }
      o.far = Math.max(o.far, Math.hypot(a.x - a.nest.x, a.y - a.nest.y));
    }
  }
}
for (const [id, o] of ducks) console.log('duck', id, o.key, o.type, 'left', o.left, 'share water', (o.water / o.n).toFixed(2), 'walk', (o.walk / o.n).toFixed(2), 'nest', (o.nest / o.n).toFixed(2), 'other', (o.other / o.n).toFixed(2), [...o.states].join(' '), 'far', o.far.toFixed(1));
for (const [id, s] of herons) console.log('colonial', id, s);
