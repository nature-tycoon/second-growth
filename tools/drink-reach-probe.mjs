// How far drinkers' muzzles are from the water as it is drawn (decision 0034, 0043): each map runs
// through game.update and Actors.update with its real drawn water (Terrain.depthAt: the ground's
// waterline, a creek's ribbon and the river's edge), and every walker drinking with its head fully
// down is measured once a drink, at its settled pose:
//   gap     from the muzzle to the nearest drawn water (0: over the water), in tiles
//   short   the share of drinks with the muzzle more than SHORT off the water
//   feet    the share of drinks with a forehoof in water deeper than PADDLE (tiles)
//   back    from the body's middle to the drawn water straight ahead; reach: from there to the muzzle
// By default each species is stood on banks spread over the map (measureBanks); --live runs the game
// and measures the drinks that happen.
//   node tools/drink-reach-probe.mjs [maps…] [--live] [--days=N] [--seed=N] [--detail]
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
register('./three-loader.mjs', import.meta.url);
globalThis.localStorage ||= { getItem() { return null; }, setItem() {}, removeItem() {} };
globalThis.document ||= { createElement: () => ({ getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) }) };
const THREE = await import('three');
const { restoredGame } = await import('./map-audit-fixtures.mjs');
const { populate } = await import('./animal-steering-check.mjs');
const { mulberry32 } = await import('../js/rng.js');
const { T, SPEEDS } = await import('../js/config.js');
const { Actors } = await import('../js/render3d/actors.js');
const { Terrain } = await import('../js/render3d/terrain.js');
const { aimDrink } = await import('../js/sim/steering.js');
const { dipPoint } = await import('../js/render3d/animals/neck-dip.js');
const { underWater } = await import('../js/sim/waterline.js');
const { drawnWet } = await import('../js/sim/drawn-water.js');
const { lipReach } = await import('../js/render3d/animals/cougar.js');

export const SHORT = 0.03, PADDLE = 0.02;
const FPS = 30, HEAD = 8;
const atlas = { tex: null, uv: {}, slot: {} };
for (let s = 0; s < 4; s++) { atlas.uv[T.PASTURE + '|' + s + '|0'] = [0, 0, 1, 1]; atlas.slot[T.PASTURE + '|' + s + '|0'] = 0; }

// The model's muzzle (its lowest head point) and front hooves, along the body from its middle, in model units.
const shapes = new Map();
function shape(near, st, graze) {
  let s = shapes.get(near);
  if (!s) {
    const { position: pos, aPart: part, aPivot: piv } = near.geo.attributes, pts = [], c = {};
    let hoof = -Infinity, px = null, py = null;
    for (let i = 0; i < pos.count; i++) {
      const p = part.getX(i);
      if (p === HEAD) { pts.push(pos.getX(i), pos.getY(i), piv.getZ(i) > 0.5 ? 1 : 0); px ??= piv.getX(i); py ??= piv.getY(i); }
      if ((p === 1 || p === 2) && pos.getY(i) < near.motion.len * 0.05) hoof = Math.max(hoof, pos.getX(i));
    }
    shapes.set(near, s = { pts, hoof, px, py, c });
  }
  const mo = near.motion, r = st.dip && st.dipMode === 'reach' ? st.dipR : null, key = Math.round((r ?? -graze) * 50);
  if (s.c[key] == null) {
    let lx = 0, ly = Infinity; const o = [0, 0];
    for (let k = 0; k < s.pts.length; k += 3) {
      const x = s.pts[k], y = s.pts[k + 1];
      if (r != null) dipPoint(st.dip, x, y, r, o, false, s.pts[k + 2] > 0);
      else { const a = -graze * (mo.head ?? 0.9), c = Math.cos(a), n = Math.sin(a); o[0] = s.px + (x - s.px) * c - (y - s.py) * n; o[1] = s.py + (x - s.px) * n + (y - s.py) * c; }
      if (o[1] < ly) { ly = o[1]; lx = o[0]; }
    }
    s.c[key] = lx;
  }
  return { muzzle: mo.cougarSkin ? lipReach : s.c[key], hoof: s.hoof };
}

// One drinker as drawn: how its muzzle and forehooves lie against the drawn water.
function measureOne(terrain, w, fauna, a, def, st) {
  const wet = (x, z) => terrain.depthAt(x, z) > 0; // (NaN off the water's sheet: dry)
  const { muzzle, hoof } = shape(fauna.pool(def), st, st.graze);
  const c = Math.cos(st.yaw), s = -Math.sin(st.yaw), mx = st.x + c * muzzle * st.sc, mz = st.z + s * muzzle * st.sc;
  let gap = Infinity, back = Infinity, sim = Infinity;
  if (wet(mx, mz)) gap = 0;
  else for (let d = 0.02; d < 1.5 && gap === Infinity; d += 0.02) for (let k = 0; k < 24; k++) if (wet(mx + Math.cos(k * Math.PI / 12) * d, mz + Math.sin(k * Math.PI / 12) * d)) { gap = d; break; }
  for (let d = -0.6; d < 2; d += 0.02) if (wet(st.x + c * d, st.z + s * d)) { back = d; break; }
  for (let d = 0; d < 2; d += 0.02) if (underWater(w, st.x + c * d, st.z + s * d)) { sim = d; break; }
  const near = test => { for (let d = 0; d < 2; d += 0.02) for (let k = 0; k < 24; k++) if (test(st.x + Math.cos(k * Math.PI / 12) * d, st.z + Math.sin(k * Math.PI / 12) * d)) return d; return 2; };
  const foot = terrain.depthAt(st.x + c * hoof * st.sc, st.z + s * hoof * st.sc), i = a.drinkAt ? w.terrain[w.idx(Math.floor(a.drinkAt[0]), Math.floor(a.drinkAt[1]))] : -1;
  return { key: def.key, id: a.id, x: st.x, y: st.z, heading: a.heading, gap, back, sim, simDrawn: near(drawnWet(w)), meshNear: near(wet), reach: muzzle * st.sc, hoof: hoof * st.sc, len: st.sc * (def.sprite.len || def.sprite.size || 10), foot: foot > 0 ? foot : 0, water: i, young: !!a.juvenile };
}
const walks = def => def.move === 'ground' || def.move === 'semi';
export function stage(map, seed, make = () => restoredGame(map, seed, seed)) {
  Math.random = mulberry32(seed);
  const g = make(), terrain = new Terrain(new THREE.Scene(), atlas);
  terrain.setWorld(g.world, g.border); terrain.updateSurface(g);
  const actors = new Actors(new THREE.Scene()); actors.terrain = terrain;
  return { g, w: g.world, terrain, actors, right: new THREE.Vector3(1, 0, 0) };
}

// Every walking drinker stood on `each` banks spread over the map, by the game's own bankSpot and
// aimDrink, and drawn until its head is down. No simulation runs, so it is quick and has no luck in it.
export function measureBanks(map, { seed = 7, each = 16, on = stage(map, seed) } = {}) {
  const { g, w, terrain, actors, right } = on, wl = g.wildlife, rng = mulberry32(seed + 1), out = [];
  const banks = []; for (let j = 0; j < w.n; j++) if (w.distWater[j] === 1) banks.push(j);
  const placed = []; let none = 0, tried = 0;
  for (const def of g.catalog.animals) {
    if (!walks(def) || !wl.drinks(def)) continue;
    wl.agents = [];
    const mine = [];
    for (let k = 0; k < each * 4 && mine.length < each && banks.length; k++) {
      const j = banks[Math.floor(rng() * banks.length)], a = wl.spawn(def, j % w.w, j / w.w | 0, { silent: true, age: (def.mature || 1) * 1000 });
      wl.agents = []; wl.spacingDirty = true; tried++;
      const spot = wl.bankSpot(a, j);
      if (!spot || !(spot.crowd < 0.08) || spot.short > 0.05) { none++; continue; } // (as waterhole asks)
      a.x = spot.x; a.y = spot.y; aimDrink(w, a, spot.water); a.drinkT = 1e6; a.wait = 1e6; a.state = 'idle';
      mine.push(a);
    }
    placed.push(...mine);
  }
  wl.agents = placed;
  for (let f = 0; f < 90; f++) actors.update(g, right, f / FPS);
  for (const a of placed) {
    const st = actors.pose.get(a.id), def = g.catalog.animals[a.sp];
    if (st && st.graze > 0.9) out.push(measureOne(terrain, w, actors.fauna, a, def, st));
  }
  out.none = none / Math.max(1, tried); out.placed = placed.length;
  return out;
}

export function measureDrinks(map, { seed = 7, days = 12 } = {}) {
  const { g, w, terrain, actors, right } = stage(map, seed), rng = mulberry32(seed + 1);
  populate(g, rng); g.speed = 1;
  for (const a of g.wildlife.agents) a.thirst = rng() * 8; // (drinks spread over the run, not all at its end)
  const frames = Math.round(days / (SPEEDS[1] / FPS)), done = new Map(), drinks = [];
  let day = g.day;
  for (let f = 0; f < frames; f++) {
    g.update(1 / FPS);
    if (g.day !== day) { day = g.day; terrain.wc = null; terrain.buildWater(); } // (whole: the land under it may have moved too)
    actors.update(g, right, f / FPS);
    if (f % 5) continue;
    for (const a of g.wildlife.agents) {
      const def = g.catalog.animals[a.sp];
      if (!(a.drinkT > 0)) { done.delete(a.id); continue; }
      if (!walks(def) || a.state !== 'idle') continue;
      const st = actors.pose.get(a.id);
      if (!st?.visible || !(st.graze > 0.95) || Math.cos(st.yaw + a.heading) < 0.98) continue;
      let row = done.get(a.id);
      if (!row) { done.set(a.id, row = {}); drinks.push(row); }
      Object.assign(row, measureOne(terrain, w, actors.fauna, a, def, st), { day: g.day });
    }
  }
  return drinks;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), opt = (k, d) => +(args.find(a => a.startsWith(`--${k}=`))?.split('=')[1] ?? d);
  const named = args.filter(a => !a.startsWith('--')), maps = named.length ? named : ['pnw', 'weald', 'serengeti', 'chinandega', 'atlanta', 'amazon', 'sumatra'];
  const med = v => v.length ? v.sort((a, b) => a - b)[v.length >> 1] : NaN, q = (v, f) => v.sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(v.length * f))];
  const name = Object.fromEntries(Object.entries(T).map(([k, v]) => [v, k.toLowerCase()]));
  for (const map of maps) {
    const live = args.includes('--live'), drinks = live ? measureDrinks(map, { seed: opt('seed', 7), days: opt('days', 12) }) : measureBanks(map, { seed: opt('seed', 7) }), by = {};
    if (!live) console.log(`${map}: ${drinks.length} of ${drinks.placed} stood drinking; no spot on ${(100 * drinks.none).toFixed(0)}% of bank tiles`);
    for (const d of drinks) (by[d.key] ||= []).push(d);
    for (const [key, r] of Object.entries(by)) {
      const gaps = r.map(d => d.gap), short = r.filter(d => d.gap > SHORT);
      console.log(`${(map + ':' + key).padEnd(24)} drinks ${String(r.length).padStart(3)}  gap med ${med(gaps).toFixed(2)} 90% ${q(gaps, 0.9).toFixed(2)}  short ${(100 * short.length / r.length).toFixed(0).padStart(3)}%  feet ${(100 * r.filter(d => d.foot > PADDLE).length / r.length).toFixed(0).padStart(3)}%  back ${med(r.map(d => d.back)).toFixed(2)} sim ${med(r.map(d => d.sim)).toFixed(2)} reach ${med(r.map(d => d.reach)).toFixed(2)} hoof ${med(r.map(d => d.hoof)).toFixed(2)} len ${med(r.map(d => d.len)).toFixed(2)}`);
      if (args.includes('--detail')) for (const d of short.slice(0, 4)) console.log(`    day ${d.day ?? '-'} #${d.id} at ${d.x.toFixed(2)},${d.y.toFixed(2)} facing ${d.heading.toFixed(2)} gap ${d.gap.toFixed(2)} back ${d.back.toFixed(2)} sim ${d.sim.toFixed(2)} ${name[d.water]}`);
    }
  }
}
