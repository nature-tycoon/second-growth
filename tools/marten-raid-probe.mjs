// Pine marten nest raids over years (decision 0068, sim/nest-raids.js): the Sussex rewild plan to
// year 14, then two martens put in (on their own they come after year 28), then on for more years
// with raids on and with raids off (raidsNests 0), same run seed. Prints raids a year and, at the
// end, the nesting birds' numbers both ways.
//   node tools/marten-raid-probe.mjs [seed=7] [years=6]
globalThis.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
const { Game } = await import('../js/game.js');
const { ToolActions } = await import('../js/tool-actions.js');
const { wealdRewildPlan } = await import('./weald-rewild-plan.mjs');
const { nestType } = await import('../js/sim/bird-nests.js');
const [seed = 7, years = 6] = process.argv.slice(2).map(Number);

function run(raids) {
  const g = new Game(); g.newGame(1987, undefined, undefined, 'weald', seed >>> 0);
  const plan = wealdRewildPlan(g, ToolActions), wl = g.wildlife, def = g.catalog.animal.pinemarten;
  if (!raids) def.raidsNests = 0; // (a species field overrides its kind's trait)
  def.req = () => 1; // (room for them from year 14: on their own the wood holds them only after year 28)
  const day = d => { plan.day(d); g.dailyTick(); for (let k = 0; k < 10; k++) wl.update(0.1); };
  let d = 0;
  for (; d < 14 * 120; d++) day(d);
  const w = g.world;
  let placed = 0;
  for (let i = 0; i < w.n && placed < 2; i += 97) if (w.tree[i] && w.treeG[i] > 0.8 && def.suit(w, i) > 0.3) { const a = wl.spawn(def, i % w.w, i / w.w | 0, { silent: true, age: 800 }); a.move = 'tree'; placed++; }
  const perYear = [];
  for (let y = 0; y < years; y++) {
    const before = wl.raids || 0;
    for (let k = 0; k < 120; k++, d++) day(d);
    perYear.push((wl.raids || 0) - before);
  }
  const birds = {};
  g.catalog.animals.forEach((a, k) => { if (a.group === 'Birds' && nestType(a)) birds[a.key] = wl.state[k].pop; });
  const martens = wl.agents.filter(a => a.sp === def.index && !a.leaving).length;
  return { perYear, birds, martens };
}
const on = run(true), off = run(false);
console.log(`seed ${seed}: raids a year ${on.perYear.join(' ')} (martens at the end ${on.martens}; without raids ${off.martens})`);
const keys = Object.keys(on.birds).filter(k => on.birds[k] || off.birds[k]);
console.log('birds with raids / without:', keys.map(k => `${k} ${on.birds[k]}/${off.birds[k]}`).join('  '));
const sum = o => keys.reduce((s, k) => s + o.birds[k], 0);
console.log(`total ${sum(on)} / ${sum(off)}`);
process.exit(0);
