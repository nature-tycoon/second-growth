// Arrival years of the Sussex Weald's scrub birds and emperors over seeds (decision 0061).
//   node tools/weald-arrival-probe.mjs [years=15] [seeds=7,11,23,31,47]
// Goal day / 120 = year (the calendar has 120 days a year). Also prints thicket, rooted and grass/scrub shares by year.
const root = new URL('../js/', import.meta.url).href;
globalThis.localStorage = { getItem(){return null}, setItem(){}, removeItem(){} };
const { Game } = await import(root + 'game.js');
const { ToolActions } = await import(root + 'tool-actions.js');
const { wealdRewildPlan } = await import('./weald-rewild-plan.mjs');
const years = +(process.argv[2] || 15);
const seeds = (process.argv[3] || '7,11,23,31,47').split(',').map(Number);
const KEYS = ['turtledove', 'nightingale', 'emperor', 'scrub'];
const rows = [];
for (const seed of seeds) {
  const g = new Game(); g.newGame(1987, undefined, undefined, 'weald', seed >>> 0);
  const plan = wealdRewildPlan(g, ToolActions);
  const idx = Object.fromEntries(['turtledove', 'nightingale', 'emperor'].map(k => [k, g.catalog.animals.findIndex(a => a.key === k)]));
  const first = {}, peak = {}, per = [];
  for (let d = 0; d < years * 120; d++) {
    plan.day(d); g.dailyTick(); for (let k = 0; k < 10; k++) g.wildlife.update(0.1);
    for (const k of Object.keys(idx)) { const p = g.wildlife.state[idx[k]].pop; if (p > 0 && first[k] == null) first[k] = d / 120; peak[k] = Math.max(peak[k] || 0, p); }
    if ((d + 1) % 120 === 0) per.push(`Y${(d + 1) / 120}:th=${g.world.stats.thicket ?? '?'} rooted=${g.world.stats.rooted ?? '?'} K=${Object.keys(idx).map(k => g.wildlife.state[idx[k]].K.toFixed(1)).join('/')}`);
  }
  const goals = Object.fromEntries(KEYS.map(k => [k, g.goalsDone[k] != null ? +(g.goalsDone[k] / 120).toFixed(1) : null]));
  rows.push({ seed, goals, first, peak });
  console.log(seed, JSON.stringify({ goals, first, peak }));
  if (process.argv.includes('--detail')) console.log(per.join('\n'));
}
const med = a => { a = a.filter(x => x != null).sort((x, y) => x - y); return a.length ? a[a.length >> 1] : null; };
console.log('median goal years', Object.fromEntries(KEYS.map(k => [k, med(rows.map(r => r.goals[k]))])), 'median first present', Object.fromEntries(['turtledove', 'nightingale', 'emperor'].map(k => [k, med(rows.map(r => r.first[k]))])));
