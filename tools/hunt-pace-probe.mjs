// One Hollis run seed at one speed, for paired comparisons (0021, 0026).
// nice -n 15 node tools/hunt-pace-probe.mjs 1 watch   # or normal
// Pool counts across seeds before dividing by adult-days, including farms
// without a resident hunter. Count the initiator once, not each flanker.
import { Game } from '../js/game.js';
import { ToolActions } from '../js/tool-actions.js';
import { WATCH_PACE, DAYS_PER_YEAR } from '../js/config.js';
import { mulberry32 } from '../js/rng.js';
import { hollisRestorePlan } from './hollis-restore-plan.mjs';

globalThis.localStorage ||= { getItem() { return null; }, setItem() {}, removeItem() {} };
const seed = Number(process.argv[2]), pace = process.argv[3];
if (!Number.isInteger(seed) || !['normal', 'watch'].includes(pace)) throw Error('Expected a run seed and normal or watch');
Math.random = mulberry32(seed * 7919);
const g = new Game();
g.newGame(1987, undefined, undefined, 'pnw', seed);
const plan = hollisRestorePlan(g, ToolActions), wl = g.wildlife;
for (let d = 0; d < 4 * DAYS_PER_YEAR; d++) {
  plan.day(d);
  g.dailyTick();
  for (let k = 0; k < 10; k++) wl.update(0.1);
}
const stats = {}, row = a => stats[a.key] ??= { days: 0, hunts: 0, kills: 0, voles: 0 };
const hunt = wl.startHunt.bind(wl), kill = g.onPredation.bind(g);
wl.startHunt = (a, ...args) => {
  const started = hunt(a, ...args);
  if (started) row(a).hunts++;
  return started;
};
g.onPredation = (a, b) => {
  row(a).kills++;
  if (b.key === 'vole') row(a).voles++;
  return kill(a, b);
};
const start = wl.count('vole'), from = g.day, days = 2 * DAYS_PER_YEAR;
let least = start, sum = 0;
while (g.day < from + days) {
  const day = g.day;
  g.speed = pace === 'watch' ? WATCH_PACE : 1;
  g.update(0.1);
  if (g.day === day) continue;
  for (const a of wl.agents) if (!a.juvenile && !a.leaving) row(a).days++;
  const count = wl.count('vole');
  sum += count;
  least = Math.min(least, count);
}
const pred = Object.values(stats).reduce((n, r) => n + r.voles, 0);
const pop = Object.fromEntries(g.catalog.animals.map(a => [a.key, wl.count(a.key)]));
console.log(JSON.stringify({ seed, pace, start, end: pop.vole, mean: sum / days, least, pred, stats, pop }));
