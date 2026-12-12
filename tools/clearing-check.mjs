// Clearings and pioneer ground (backlog s9): grazing held over a herd's absence keeps young woody plants
// in a pasture bitten down, a young bush in thick grass grows slower, a big storm gap goes to the map's
// pioneers from the seed bank while a small one stays with the sapling waiting below, and where an
// elephant pushes a tree over the seed bank comes up. Fixtures only (seconds).
//   node tools/clearing-check.mjs
const root = new URL('../js/', import.meta.url).href;
globalThis.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
const { Game } = await import(root + 'game.js');
const { decayGrazing, seedlingPressure, grazedGrowth } = await import(root + 'sim/grazing.js');
const { swardGrowth, bigGapRegrowth, gapOpen, gapSeed, BIG_GAP, updatePlants } = await import(root + 'sim/plants.js');
const { EXTRA_ARRAYS } = await import(root + 'data/world-schema.js');
const { T } = await import(root + 'config.js');

let failed = 0;
const check = (ok, what, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail ? ` (${detail})` : ''}`); if (!ok) failed++; };
const seq = vals => { let k = 0; return () => vals[k++ % vals.length]; };

// ---- grazing held over a herd's absence
{
  const g = new Game(); g.newGame(3, 'free', 'standard', 'pnw');
  const w = g.world, P = g.catalog.plant;
  let i = -1;
  for (let j = 0; j < w.n && i < 0; j++) if (w.ground[j] && w.groundG[j] > 0.5 && !w.tree[j] && !w.shrub[j] && !w.feature[j] && w.distWater[j] > 2 && !(w.nbCanopy?.[j] > 0)) i = j;
  check(i >= 0, 'pnw: an open sward tile to test on');
  w.grazed = new Float32Array(w.n); w.grazed[i] = 0.4;
  decayGrazing(w);
  check(w.grazedHeld && Math.abs(w.grazedHeld[i] - w.grazed[i]) < 1e-6, 'the held pressure starts at the day\'s pressure');
  for (let d = 0; d < 120; d++) decayGrazing(w); // (a year with the herd away)
  const day = w.grazed[i], held = w.grazedHeld[i];
  check(day < 0.1 && held > 0.2, 'a year after the herd left, the sward has recovered but the seedlings still feel it', `day ${day.toFixed(3)}, held ${held.toFixed(3)}`);
  check(Math.abs(seedlingPressure(w, i) - held) < 1e-6, 'young woody plants read the held pressure');
  for (let d = 0; d < 1200; d++) decayGrazing(w);
  check(w.grazedHeld[i] === 0 && w.grazed[i] === 0, 'ten years on, it is gone');
  check(EXTRA_ARRAYS.grazedHeld === Float32Array, 'the held pressure is saved with the farm');
  // a thorny bush is bitten round; an unarmed one held down
  w.grazed[i] = 0.3; w.grazedHeld[i] = 0.3;
  const snow = grazedGrowth(w, i, P.snowberry, 0.2), rose = grazedGrowth(w, i, P.rose, 0.2);
  check(rose > snow && snow < 0.5, 'in a grazed sward an unarmed bush keeps less of its growth than a thorny one', `snowberry ${snow.toFixed(2)}, rose ${rose.toFixed(2)}`);
  // grass competition reaches bushes as it does saplings
  w.ground[i] = P.fescue.id; w.groundG[i] = 0.9;
  check(swardGrowth(w, i, P.snowberry, 0.1) < 0.7, 'a young bush in thick grass grows slower', swardGrowth(w, i, P.snowberry, 0.1).toFixed(2));
  check(swardGrowth(w, i, P.snowberry, 0.5) === 1, 'a bush above the grass does not feel it');
}

// ---- big gaps go to pioneers, small gaps to the sapling waiting below
{
  const g = new Game(); g.newGame(5, 'free', 'standard', 'sumatra');
  const w = g.world, P = g.catalog.plant;
  check(w.catalog.definition.gapSeeds?.length > 0, 'sumatra has a gap seed bank');
  // a patch of land to work on
  const cx = 60, cy = 50, R = 5, tiles = [];
  for (let y = cy - R; y <= cy + R; y++) for (let x = cx - R; x <= cx + R; x++) {
    const j = w.idx(x, y);
    w.terrain[j] = T.MEADOW ?? T.GRASS ?? w.terrain[j]; w.struct[j] = -1; w.feature[j] = 0;
    w.ground[j] = 0; w.groundG[j] = 0; w.shrub[j] = 0; w.shrubG[j] = 0; w.understory[j] = 0; w.understoryG[j] = 0;
    w.moist[j] = 0.6; w.soil[j] = 0.6;
    w.tree[j] = P.terap.id; w.treeG[j] = 0.9; w.treeAge[j] = 4000;
    tiles.push(j);
  }
  g.refreshEnvironment?.();
  const mid = w.idx(cx, cy);
  // one tree falls: a small gap, the waiting sapling keeps it
  w.tree[mid] = P.mangosteen.id; w.treeG[mid] = 0.12; // (as removeTree leaves a released sapling)
  check(gapOpen(w, mid) < BIG_GAP, 'one fallen tree is a small gap');
  bigGapRegrowth(w, [mid], seq([0]));
  check(w.tree[mid] === P.mangosteen.id, 'in a small gap the released sapling stays');
  // a blowdown: clear the middle 5x5
  const felled = [];
  for (let y = cy - 2; y <= cy + 2; y++) for (let x = cx - 2; x <= cx + 2; x++) { const j = w.idx(x, y); w.tree[j] = 0; w.treeG[j] = 0; felled.push(j); }
  w.tree[mid] = P.mangosteen.id; w.treeG[mid] = 0.12;
  check(gapOpen(w, mid) >= BIG_GAP, 'a blowdown is a big gap', gapOpen(w, mid).toFixed(2));
  bigGapRegrowth(w, [mid], seq([0.1, 0.01, 0, 0.01, 0.01]));
  check(w.tree[mid] !== P.mangosteen.id, 'in a big gap the released sapling is mostly lost');
  // the seed bank comes up on empty big-gap tiles (over many rolls, some take and they are pioneers)
  let took = 0; const kinds = {};
  let r = 0; const rng = () => { r = (r * 9301 + 49297) % 233280; return r / 233280; };
  for (const j of felled) { w.tree[j] = 0; w.treeG[j] = 0; w.shrub[j] = 0; w.shrubG[j] = 0; }
  for (let k = 0; k < 6; k++) for (const j of felled) if (!w.tree[j] && !w.shrub[j] && gapSeed(w, j, rng)) {
    took++; const id = w.tree[j] || w.shrub[j]; kinds[g.catalog.plants[id].key] = 1;
  }
  const seeds = new Set(w.catalog.definition.gapSeeds);
  check(took > 5 && Object.keys(kinds).every(k => seeds.has(k)), 'the seed bank puts pioneers up in the gap', `${took} took: ${Object.keys(kinds).join(', ')}`);
  check(w.seedFrom === 'parent', 'gapSeed leaves seedFrom as it found it');
}

// ---- a tree that dies in the daily step hands its tile to the sapling waiting below at the sapling's
// own size (the big-gap hook in updatePlants once swallowed the else that keeps a dead tree from growing on)
{
  const g = new Game(); g.newGame(5, 'free', 'standard', 'pnw');
  const w = g.world, P = g.catalog.plant;
  let i = -1;
  for (let j = 0; j < w.n && i < 0; j++) if (w.tree[j] && w.treeG[j] > 0.8 && !w.understory[j]) i = j;
  w.understory[i] = P.hemlock.id; w.understoryG[i] = 0.1; w.treeAge[i] = 1e6; // (very old: with every roll 0 it dies today)
  g.rng = () => 0;
  updatePlants(g);
  check(w.tree[i] === P.hemlock.id && w.treeG[i] < 0.2, 'a released sapling keeps its own size the day its tree dies', `tree ${g.catalog.plants[w.tree[i]]?.key} at ${w.treeG[i].toFixed(2)}`);
}

// ---- maps without a gap seed bank are unchanged
{
  const g = new Game(); g.newGame(5, 'free', 'standard', 'pnw');
  const w = g.world;
  check(!w.catalog.definition.gapSeeds, 'pnw has no gap seed bank (advance regeneration keeps its blowdowns)');
  check(bigGapRegrowth(w, [0, 1, 2], () => 0) === 0, 'and the big-gap pass does nothing there');
}

console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
