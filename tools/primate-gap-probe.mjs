// Primates among sparse trees (idea batch flight-acorns s2): do they leave a lone tree for the next
// one, or sit in it for good? Headless, simulation only (game.wildlife.update), seeded.
// Two forests per species:
//   sparse: lone trees three tiles apart (no two crowns touch), the troop starting in a tree at the
//           map's west edge, as Cole saw it;
//   edge:   the same lone trees along the west edge, with a forest block from x 9 on (do they reach it?);
//   dense:  continuous canopy (the control: ground time should stay near zero).
// Reports per species, the troop's median: trees used, the share of time in the tree it started in,
// how far it got from the start, ground time share, and ground crossings.
//   node tools/primate-gap-probe.mjs [species,...] [days=60] [seed=1]
import { pathToFileURL } from 'node:url';
import { mulberry32 } from '../js/rng.js';
import { canopyFixture } from './canopy-support-fixture.mjs';
import { ANIMAL } from '../js/data/animals.js';
import { PLANT } from '../js/data/plants.js';

const [list = 'howler,spider,capuchin,congo,langur,siamang,orangutan', daysArg = '60', seedArg = '1'] = process.argv.slice(2);
const mapOf = s => ['orangutan', 'siamang', 'langur'].includes(s) ? 'sumatra' : ['congo', 'capuchin'].includes(s) ? 'chinandega' : 'amazon';
const TREE = { amazon: 'fig', sumatra: 'meranti', chinandega: 'guanacaste' };
const median = xs => [...xs].sort((a, b) => a - b)[xs.length >> 1];

export function run(sp, forest, days = 60, seed = 1) {
  Math.random = mulberry32(seed * 7919 + 13);
  const map = mapOf(sp), { game } = canopyFixture(map, sp), w = game.world;
  game.wildRng?.setState?.(mulberry32(seed)() * 4294967296);
  game.wildlife.agents = [];
  for (const prop of ['tree']) w[prop].fill(0);
  const tree = PLANT[TREE[map]];
  if (forest === 'sparse') { for (let x = 0; x < 24; x += 3) for (let z = 20; z < 45; z += 3) w.setPlant(w.idx(x, z), tree, .9); }
  else if (forest === 'edge') { // (lone trees along the west edge, the forest block from x 9 on)
    for (let x = 0; x < 9; x += 3) for (let z = 20; z < 45; z += 3) w.setPlant(w.idx(x, z), tree, .9);
    for (let x = 9; x < 24; x++) for (let z = 20; z < 45; z++) w.setPlant(w.idx(x, z), tree, .9);
  }
  else for (let x = 0; x < 24; x++) for (let z = 20; z < 45; z++) w.setPlant(w.idx(x, z), tree, .9);
  game.refreshEnvironment(); game.wildlife.computeSuitability();
  const def = ANIMAL[sp], start = w.idx(0, 32), troop = [];
  for (let n = 0; n < 4; n++) { const a = game.wildlife.spawn(def, 0, 32, { silent: true, age: 1200 }); a.x = .3 + n * .12; a.y = 32.4; troop.push(a); }
  const st = troop.map(() => ({ trees: new Set([start]), home: 0, far: 0, ground: 0, downs: 0, wasDown: false, t: 0, forest: 0 }));
  const dt = 0.72 / 30;
  for (let f = 0; f < days / dt; f++) {
    game.day += dt; game.wildlife.update(dt);
    troop.forEach((a, k) => {
      const s = st[k];
      if (!game.wildlife.agents.includes(a)) return;
      const x = Math.floor(a.x), y = Math.floor(a.y), i = w.inb(x, y) ? w.idx(x, y) : -1;
      s.t += dt;
      const down = a.move === 'ground';
      if (down) s.ground += dt;
      if (down && !s.wasDown) s.downs++;
      s.wasDown = down;
      if (!down && i >= 0 && w.tree[i]) s.trees.add(i);
      if (i === start && !down) s.home += dt;
      if (!down && x >= 9) s.forest += dt;
      s.far = Math.max(s.far, Math.hypot(a.x - .5, a.y - 32.5));
    });
  }
  const live = st.filter(s => s.t > 0);
  return {
    sp, forest, alive: live.length,
    trees: median(live.map(s => s.trees.size)),
    homeShare: median(live.map(s => s.home / s.t)),
    far: median(live.map(s => s.far)),
    groundShare: median(live.map(s => s.ground / s.t)),
    downs: median(live.map(s => s.downs)),
    forestShare: median(live.map(s => s.forest / s.t)),
  };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const sp of list.split(',')) for (const forest of ['sparse', 'edge', 'dense']) {
    const r = run(sp, forest, +daysArg, +seedArg);
    console.log(`${sp.padEnd(10)} ${forest.padEnd(6)} alive ${r.alive}  trees ${String(r.trees).padStart(3)}  in start tree ${(r.homeShare * 100).toFixed(0).padStart(3)}%  furthest ${r.far.toFixed(1).padStart(5)} tiles  on ground ${(r.groundShare * 100).toFixed(1).padStart(5)}%  crossings ${r.downs}${r.forest === 'edge' ? `  in forest block ${(r.forestShare * 100).toFixed(0)}%` : ''}`);
  }
}
