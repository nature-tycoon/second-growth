// Clumpy shrubs and acorn dispersal (idea batch flight-acorns s3): runs an untended farm headless
// and measures
//   - how clumped the suckering shrubs are: for each species, the same-species share of a
//     plant's 8 neighbours divided by that species' share of the land (1 = scattered at random,
//     higher = clonal clumps), and the mean size of its connected patches;
//   - every oak seedling that comes up: how far (tiles, about 8 m each) from the nearest grown oak
//     of its kind, and in which year, beside that year's mast crop.
//   node tools/acorn-clump-probe.mjs [maps] [years] [seeds] [--no-cachers]
//   node tools/acorn-clump-probe.mjs pnw,atlanta 40 1,2,3
// --no-cachers keeps every seed-caching animal (jays, squirrels) at zero all run.
// Animals don't move (the populations still run): seed caching only needs them to live here.
const root = new URL('../js/', import.meta.url).href;
globalThis.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
const { Game } = await import(root + 'game.js');
const { isWater } = await import(root + 'config.js');
const acorns = await import(root + 'sim/acorns.js').catch(() => null); // (absent before s3)

const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
const noCachers = process.argv.includes('--no-cachers');
const maps = (args[0] || 'pnw,atlanta').split(',');
const years = +(args[1] || 40);
const seeds = (args[2] || '1,2,3').split(',').map(Number);
// (named here as well as by trait so the same probe measures the code from before the traits)
const CLONAL = ['salmonberry', 'rose', 'snowberry', 'salal', 'oregongrape', 'dogwood', 'hydrangea', 'sweetspire', 'azalea', 'elderberry'];
const OAKS = ['oak', 'whiteoak', 'willowoak'];
const CACHERS = ['jay', 'squirrel', 'graysquirrel', 'flyingsquirrel'];

function clumping(w, cat) {
  const out = {};
  let land = 0;
  for (let i = 0; i < w.n; i++) if (w.struct[i] < 0 && !isWater(w.terrain[i])) land++;
  const seen = new Uint8Array(w.n);
  for (const p of cat.plants) {
    if (!p || p.layer !== 1 || !(p.clonal || CLONAL.includes(p.key))) continue;
    let n = 0, same = 0, patches = 0;
    for (let i = 0; i < w.n; i++) {
      if (w.shrub[i] !== p.id) continue;
      n++;
      const x = i % w.w, y = (i / w.w) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if ((dx || dy) && w.inb(x + dx, y + dy) && w.shrub[w.idx(x + dx, y + dy)] === p.id) same++;
      }
      if (seen[i]) continue;
      patches++; seen[i] = 1;
      const stack = [i];
      while (stack.length) {
        const j = stack.pop(), jx = j % w.w, jy = (j / w.w) | 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!w.inb(jx + dx, jy + dy)) continue;
          const k = w.idx(jx + dx, jy + dy);
          if (!seen[k] && w.shrub[k] === p.id) { seen[k] = 1; stack.push(k); }
        }
      }
    }
    if (n < 5) continue;
    out[p.key] = { n, share: same / n / 8, index: (same / n / 8) / (n / land), patch: n / patches };
  }
  return out;
}

function nearestOak(w, i, id) {
  const x = i % w.w, y = (i / w.w) | 0;
  for (let r = 1; r < 140; r++) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !w.inb(x + dx, y + dy)) continue;
      const j = w.idx(x + dx, y + dy);
      if (w.tree[j] === id && w.treeG[j] > 0.75) return Math.hypot(dx, dy);
    }
  }
  return null;
}

const med = a => { const s = [...a].sort((p, q) => p - q); return s.length ? s[s.length >> 1] : null; };
for (const map of maps) {
  const runs = [];
  for (const seed of seeds) {
    const g = new Game();
    g.newGame(1987, 'free', 'standard', map, seed * 7919);
    const w = g.world, cat = g.catalog;
    const oakIds = new Set(cat.plants.filter(p => p && (p.cached || OAKS.includes(p.key))).map(p => p.id));
    const cacherIdx = cat.animals.filter(a => a.caches || CACHERS.includes(a.key)).map(a => a.index);
    const seedlings = []; // { year, d }
    w.seedLog = (p, i, reason) => {
      if (reason || !oakIds.has(p.id)) return;
      // (a cached acorn: how far it was carried, from the cache log entry made just before trySeed)
      const c = w.seedFrom === 'cache' ? w.acornCaches.at(-1) : null;
      const carried = c && c.to === i ? Math.hypot(c.from % w.w - i % w.w, ((c.from / w.w) | 0) - ((i / w.w) | 0)) : null;
      seedlings.push({ year: g.year, d: nearestOak(w, i, p.id), from: w.seedFrom, carried, by: c?.by });
    };
    const crops = {};
    for (let d = 0; d < years * 120; d++) {
      if (noCachers) for (const k of cacherIdx) { const st = g.wildlife.state[k]; if (st.pop) { st.pop = 0; g.wildlife.agents = g.wildlife.agents.filter(a => a.sp !== k); } }
      g.dailyTick();
      if (acorns && !crops[g.year]) crops[g.year] = acorns.mastCrop(g, g.year);
    }
    const cachersHere = cacherIdx.map(k => cat.animals.find(a => a.index === k).key + ':' + g.wildlife.state[k].pop).join(' ');
    runs.push({ seed, clump: clumping(w, cat), seedlings, crops, cachersHere });
  }
  console.log(`== ${map}, ${years} years, seeds ${seeds.join(',')}${noCachers ? ', no cachers' : ''}`);
  // clumping, median over seeds
  const keys = [...new Set(runs.flatMap(r => Object.keys(r.clump)))];
  let wsum = 0, wn = 0;
  for (const k of keys) {
    const rs = runs.map(r => r.clump[k]).filter(Boolean);
    const n = med(rs.map(r => r.n)), share = med(rs.map(r => r.share)), idx = med(rs.map(r => r.index)), patch = med(rs.map(r => r.patch));
    wsum += idx * n; wn += n;
    console.log(`  ${k.padEnd(12)} plants ${String(n).padStart(5)}  same-kind neighbours ${(100 * share).toFixed(0).padStart(3)}%  clump index ${idx.toFixed(1).padStart(5)}  mean patch ${patch.toFixed(1)}`);
  }
  console.log(`  clonal shrubs, weighted clump index ${(wsum / (wn || 1)).toFixed(2)}`);
  const all = runs.flatMap(r => r.seedlings.filter(s => s.d != null));
  const ds = all.map(s => s.d);
  const far = ds.filter(d => d >= 10).length;
  console.log(`  oak seedlings ${all.length} (${(all.length / seeds.length).toFixed(0)} a run), median distance to a grown oak ${med(ds)?.toFixed(1)} tiles, ${Math.round(100 * far / (ds.length || 1))}% 10+ tiles out`);
  for (const by of [...new Set(all.map(s => s.by).filter(Boolean))]) {
    const cs = all.filter(s => s.by === by).map(s => s.carried);
    console.log(`  cached by ${by}: ${cs.length} seedlings, median ${med(cs).toFixed(1)} tiles from the parent oak`);
  }
  const from = {}; for (const s of all) from[s.from] = (from[s.from] || 0) + 1;
  console.log(`  came from: ${Object.entries(from).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  if (acorns) {
    // seedlings in a mast year (they come up the autumn the acorns fall) against other years
    const by = { mast: [0, 0], other: [0, 0] };
    for (const r of runs) for (let y = 1; y <= years; y++) {
      const k = r.crops[y] >= 2 ? 'mast' : 'other';
      by[k][0]++; by[k][1] += r.seedlings.filter(s => s.year === y && s.from !== 'edge' && s.from !== 'forest' && s.from !== 'region').length;
    }
    console.log(`  farm-grown oak seedlings a year: mast years ${(by.mast[1] / (by.mast[0] || 1)).toFixed(1)} (${by.mast[0]} years), other years ${(by.other[1] / (by.other[0] || 1)).toFixed(1)}`);
  }
  console.log(`  cachers at the end: ${runs.map(r => r.cachersHere).join(' | ')}`);
}
