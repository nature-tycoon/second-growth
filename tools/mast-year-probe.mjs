// Mast years and the acorn-eaters (idea batch backlog s10): node tools/mast-year-probe.mjs [map=weald] [years=15] [--off]
// Runs the map as calibrate does (Hollis restored, Sussex rewilded, others idle) over run seeds 7, 11 and 23,
// and each July (after the spring births) notes the acorn crop that fed the animals (last autumn's:
// mast, lean or ordinary) and the numbers of every species with `eatsMast`. Prints, per species, the
// mean July count in the years after a mast, after an ordinary crop and after a lean year. --off sets
// eatsMast to 0 on every species: the same runs without mast feeding, for a before/after.
globalThis.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
const root = new URL('../js/', import.meta.url).href;
const { Game } = await import(root + 'game.js');
const { mastKind } = await import(root + 'sim/acorns.js');
const { trait } = await import(root + 'data/animal-kinds.js');
const { ToolActions } = await import(root + 'tool-actions.js');
const { hollisRestorePlan } = await import(new URL('./hollis-restore-plan.mjs', import.meta.url).href);
const { wealdRewildPlan } = await import(new URL('./weald-rewild-plan.mjs', import.meta.url).href);

const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
const map = args[0] || 'weald', years = +(args[1] || 15), off = process.argv.includes('--off');
const by = {}; // key -> { mast: [], lean: [], ordinary: [] }
const crops = [];
for (const seed of [7, 11, 23]) {
  const g = new Game(); g.newGame(1987, undefined, undefined, map, seed);
  const eaters = g.catalog.animals.filter(a => !a.domestic && trait(a, 'eatsMast') > 0);
  if (off) for (const a of g.catalog.animals) a.eatsMast = 0;
  const plan = map === 'pnw' ? hollisRestorePlan(g, ToolActions) : map === 'weald' ? wealdRewildPlan(g, ToolActions) : null;
  const row = [];
  for (let d = 0; d < years * 120; d++) {
    plan?.day(d);
    g.dailyTick();
    for (let k = 0; k < 10; k++) g.wildlife.update(0.1);
    if (g.month === 4 && d % 10 === 9 && g.year > 2) { // (end of July, from year 3 so the start has settled)
      const kind = mastKind(g) || 'ordinary';
      row.push(kind[0]);
      for (const a of eaters) {
        const b = by[a.key] ||= { mast: [], lean: [], ordinary: [] };
        b[kind].push(g.wildlife.state[a.index].pop);
      }
    }
  }
  crops.push(`seed ${seed}: ${row.join('')}`);
}
const mean = v => v.length ? (v.reduce((s, x) => s + x, 0) / v.length).toFixed(1) : '-';
console.log(`${map}, ${years} years${off ? ', mast feeding off' : ''}. July crops (m mast, l lean, o ordinary), from year 3:`);
for (const c of crops) console.log('  ' + c);
console.log('July numbers after a  mast | ordinary | lean crop:');
for (const k in by) console.log(`  ${k.padEnd(14)} ${mean(by[k].mast).padStart(6)} ${mean(by[k].ordinary).padStart(9)} ${mean(by[k].lean).padStart(7)}`);
