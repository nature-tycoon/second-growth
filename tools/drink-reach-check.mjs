// node tools/drink-reach-check.mjs [maps…]
// A drinker's muzzle is over the water where the water is drawn, and its forefeet stay on the bank (decision 0034).
//   1. Every walking drinker on every map, stood on banks across it by the game's own bankSpot and aimDrink and drawn with
//      its head down (drink-reach-probe.mjs measureBanks): the muzzle meets the drawn water, the forehooves are dry, it
//      faces the water, and few banks have no place to drink.
//   2. The simulation's drawn waterline (sim/drawn-water.js) is the mesh's own, at each bank and round a beaver dam, and
//      the kept lines follow when the dam goes up.
//   3. Standing at the water to drink never makes an animal shake itself dry (trait shakesWater).
// An animal that drinks with its trunk (trait neckDip false) is let off the reach: its head pose curls the trunk back
// between its forefeet, so no dry place puts the tip over the water.
import { measureBanks, stage, PADDLE } from './drink-reach-probe.mjs';
const { trait } = await import('../js/data/animal-kinds.js');
const { isWater, T } = await import('../js/config.js');
const { Game } = await import('../js/game.js');
const { drawnDepth, refreshDrawnWater } = await import('../js/sim/drawn-water.js');
const { waterShake } = await import('../js/sim/water-shake.js');

const MAPS = ['pnw', 'weald', 'serengeti', 'chinandega', 'atlanta', 'amazon', 'sumatra'];
const named = process.argv.slice(2).filter(a => !a.startsWith('--')), maps = named.length ? named : MAPS;
const MISS = 0.06, TRUNK = 0.12;              // tiles: a muzzle further than this from the water misses it
const MISSES = 0.2, MAP_MISSES = 0.03;        // the share of stands that may, for one species and a whole map
const DEEP_FOOT = 0.06, WET = 0.05;           // scene units no hoof is ever under; the share of a map's stands with one under PADDLE
const NO_PLACE = { chinandega: 0.37 }, NONE = 0.16; // the share of bank tiles nobody can drink from (Chinandega's mangrove and fences)
const fails = [], ok = (v, m) => { if (!v) fails.push(m); };

// Does the simulation's line agree with the mesh's, over the banks' tiles? The share of points that don't.
function apart(w, terrain, near = () => true) {
  let n = 0, bad = 0;
  for (let j = 0; j < w.n; j++) if (w.distWater[j] <= 1 && near(j)) for (const u of [0.15, 0.5, 0.85]) for (const v of [0.15, 0.5, 0.85]) {
    const x = j % w.w + u, y = (j / w.w | 0) + v, mesh = terrain.depthAt(x, y), sim = drawnDepth(w, x, y);
    if (Math.abs(mesh) < 0.006) continue; // (on the line itself)
    n++; if (mesh > 0 !== sim > 0) bad++;
  }
  return bad / Math.max(1, n);
}

for (const map of maps) {
  const s = stage(map, 7), stands = measureBanks(map, { each: 10, on: s }), by = {};
  for (const d of stands) (by[d.key] ||= []).push(d);
  const reach = d => trait(s.g.catalog.animal[d.key], 'neckDip') === false ? TRUNK : MISS;
  for (const [key, r] of Object.entries(by)) {
    const miss = r.filter(d => d.gap > reach(d)).length / r.length;
    ok(miss <= MISSES, `${map}:${key}: muzzle short of the water on ${(miss * 100).toFixed(0)}% of banks (worst ${Math.max(...r.map(d => d.gap)).toFixed(2)} tiles)`);
  }
  const miss = stands.filter(d => d.gap > reach(d)).length / stands.length, inside = stands.filter(d => Math.min(d.x, d.y, s.w.w - d.x, s.w.h - d.y) > 1), wet = inside.filter(d => d.foot > PADDLE).length / inside.length, deepest = Math.max(...inside.map(d => d.foot));
  // (not along the map's edge, where the sheet also takes the water drawn beyond the fence, which the simulation has none of)
  const away = stands.filter(d => !(d.back < 2)).length, off = apart(s.w, s.terrain);
  console.log(`${map}: ${stands.length} stands, ${Object.keys(by).length} species; muzzle short ${(miss * 100).toFixed(1)}%, a forehoof wet ${(wet * 100).toFixed(1)}% (deepest ${deepest.toFixed(3)}), no place on ${(stands.none * 100).toFixed(0)}% of banks, waterline apart ${(off * 100).toFixed(2)}%`);
  ok(stands.length >= 50, `${map}: only ${stands.length} stands`);
  ok(miss <= MAP_MISSES, `${map}: ${(miss * 100).toFixed(1)}% of muzzles short of the water`);
  ok(wet <= WET && deepest <= DEEP_FOOT, `${map}: forehooves in the water (${(wet * 100).toFixed(1)}%, ${deepest.toFixed(3)} deep)`);
  ok(!away, `${map}: ${away} drinkers with no water ahead`);
  ok(stands.none <= (NO_PLACE[map] ?? NONE), `${map}: nobody can drink on ${(stands.none * 100).toFixed(0)}% of bank tiles`);
  ok(off < 0.01, `${map}: the simulation's drawn waterline is off the mesh's at ${(off * 100).toFixed(2)}% of points`);

  // (at the water to drink, for longer than a soaking takes)
  const wl = s.g.wildlife;
  for (const a of wl.agents) {
    const def = s.g.catalog.animals[a.sp];
    if (!trait(def, 'shakesWater') || isWater(s.w.terrain[s.w.idx(Math.floor(a.x), Math.floor(a.y))])) continue;
    a.drinkT = 0; a.soak = 0;
    for (let k = 0; k < 40; k++) waterShake(wl, a, def, 0.05);
    ok(!a.soak && a.state !== 'shake', `${map}:${def.key}: shakes itself dry after standing at the water to drink`);
  }
}

// A beaver dam goes up: the pond above it, the creek's own water below.
if (!named.length || named.includes('pnw')) {
  const { g, w, terrain } = stage('pnw', 7, () => { const g = new Game(); g.newGame(1987, 'free', 'standard', 'pnw', 3); return g; });
  refreshDrawnWater(w);
  const sites = [...Array(w.n).keys()].filter(i => w.terrain[i] === T.CREEK && g.water.damPotential(i).wet >= 30), site = sites[sites.length >> 1];
  g.wildlife.buildDam(site, 1);
  for (const b of g.water.basins) if (b.kind === 'dam') b.volume = b.capacity ?? b.volume;
  g.water.sync(); for (let k = 0; k < 40; k++) g.water.step?.(1);
  refreshDrawnWater(w); terrain.wc = null; terrain.setWorld(w, g.border);
  const near = j => Math.hypot(j % w.w - site % w.w, (j / w.w | 0) - (site / w.w | 0)) < 9, off = apart(w, terrain, near), below = w.damBelow?.length ?? 0;
  console.log(`a beaver dam: ${below} tiles below its line, waterline apart ${(off * 100).toFixed(2)}%`);
  ok(below > 0, 'no dam went up'); ok(off < 0.03, `round a beaver dam the waterline is off the mesh's at ${(off * 100).toFixed(1)}% of points`);
}

for (const f of fails.slice(0, 20)) console.log('FAIL ' + f);
console.log(fails.length ? `drink-reach-check: ${fails.length} failed` : 'drink-reach-check: ok');
process.exit(fails.length ? 1 : 0);
