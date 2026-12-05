// The scripted Sussex Weald rewilding that balance-sim runs in `rewild` mode (--map=weald): what the Sussex rewilding did,
// in roughly its order. Year 1: the internal fences out, the balsam pulled, longhorns and ponies in,
// a little meadow seed on the worst arable clay and a few patches of thorn. Year 2: Tamworths and
// fallow deer. Year 3: red deer. Year 5: beavers on the stream. Then hands off: the animals do it.
//   const plan = wealdRewildPlan(game, ToolActions);  ...each day: plan.day(d) before dailyTick
import { F } from '../js/config.js';

export function wealdRewildPlan(g, ToolActions) {
  const w = g.world;
  const actions = new ToolActions(g, { refreshEnvironment: false });
  const use = (key, x, y, radius = 0) => { const s = actions.begin(key); actions.paint(s, x, y, radius); return actions.end(s).count; };
  const rect = (key, x0, y0, x1, y1, step = 1, r = 0) => { let n = 0; for (let y = y0; y <= y1; y += step) for (let x = x0; x <= x1; x += step) n += use(key, x, y, r); return n; };
  const release = (key, x, y) => { if (g.catalog.animal[key]) use('intro_' + key, x, y); };
  function year1() {
    // internal fences only: the boundary stays to hold the herds in
    for (let y = 1; y < w.h - 1; y++) for (let x = 1; x < w.w - 1; x++) if (w.feature[w.idx(x, y)] === F.FENCE) use('demolish', x, y);
    rect('pull', 0, 20, w.w - 1, w.h - 1);
    rect('mix_meadow', 6, 6, 36, 26, 1, 0);
    for (const [x, y] of [[20, 20], [30, 10], [90, 26], [100, 50], [86, 58], [14, 12]]) rect('mix_thorn', x - 2, y - 2, x + 2, y + 2);
    release('longhorn', 30, 55); release('pony', 90, 30);
  }
  function year2() { rect('pull', 0, 20, w.w - 1, w.h - 1); release('tamworth', 100, 20); release('fallow', 60, 15); }
  function year3() { release('reddeer', 95, 55); }
  function year5() { release('beaver', 69, 50); }
  return { day(d) { if (d === 5) year1(); if (d === 125) year2(); if (d === 245) year3(); if (d === 485) year5(); } };
}
