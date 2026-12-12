// What happens to open ground (clearings and meadow) over the years, and why (backlog s9). Runs a map
// the way calibrate.mjs does (Hollis restored, Sussex rewilded, the rest idle), notes every tile that
// starts open (land, no tree or shrub over 0.1), follows what keeps it open (grazing pressure on the
// sward, browsers, fire, hay, wet ground), and at the end reports how much went to shrub or tree, split
// by those drivers. It also counts which road shrubs took into open ground (sucker, seed, birds, rain)
// and, on forest maps, the pioneers (light-demanding trees and shrubs) year by year with the storm
// gaps refilled from the understory against those left open.
//   node tools/clearing-probe.mjs <map> [years=15] [--run-seed=N] [--idle] [--json]
// Probe only: changes nothing.

const root = new URL('../js/', import.meta.url).href;
globalThis.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
const { Game } = await import(root + 'game.js');
const { ToolActions } = await import(root + 'tool-actions.js');
const { T, isWater } = await import(root + 'config.js');
const { seedlingPressure } = await import(root + 'sim/grazing.js');
const { herbivoreIndex } = await import(root + 'sim/herbivory.js');
const { hollisRestorePlan } = await import('./hollis-restore-plan.mjs');
const { wealdRewildPlan } = await import('./weald-rewild-plan.mjs');

const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
const flag = name => process.argv.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const map = args[0] || 'pnw', years = +(args[1] || 15);
const runSeed = flag('run-seed');
const idle = process.argv.includes('--idle'), json = process.argv.includes('--json');
const g = new Game(); g.newGame(1987, undefined, undefined, map, runSeed == null ? undefined : +runSeed >>> 0);
const mode = idle ? 'idle' : map === 'pnw' ? 'restore' : map === 'weald' ? 'rewild' : 'idle';
const plan = mode === 'restore' ? hollisRestorePlan(g, ToolActions) : mode === 'rewild' ? wealdRewildPlan(g, ToolActions) : null;
const w = g.world, P = g.catalog.plants;

const land = i => w.struct[i] < 0 && !isWater(w.terrain[i]) && w.terrain[i] !== T.ROAD && w.terrain[i] !== T.TRAIL && w.terrain[i] !== T.GRAVEL;
const openNow = i => land(i) && !(w.tree[i] && w.treeG[i] > 0.1) && !(w.shrub[i] && w.shrubG[i] > 0.1);
const start = new Uint8Array(w.n); let nStart = 0;
for (let i = 0; i < w.n; i++) if (openNow(i)) { start[i] = 1; nStart++; }
// drivers, summed over monthly samples
const sward = new Float32Array(w.n), brw = new Float32Array(w.n), wet = new Float32Array(w.n), burnt = new Uint8Array(w.n), hay = new Uint8Array(w.n);
let samples = 0;
// how shrubs and trees got into open ground
const roads = { shrub: {}, tree: {} };
w.seedLog = (p, i, why) => {
  if (why || !start[i] || p.layer === 0) return;
  const r = roads[p.layer === 1 ? 'shrub' : 'tree'], k = w.seedFrom || 'other';
  r[k] = (r[k] || 0) + 1;
};
// pioneers: light-demanding woody plants (light[0] >= 0.5, short-lived)
const pioneer = P.filter(p => p && p.layer > 0 && !p.invasive && !p.exotic && p.light[0] >= 0.4 && p.life <= 40);
const pioneerCount = () => {
  const c = {};
  for (const p of pioneer) c[p.key] = 0;
  for (let i = 0; i < w.n; i++) {
    const s = w.shrub[i] && P[w.shrub[i]], t = w.tree[i] && P[w.tree[i]];
    if (s && c[s.key] != null && w.shrubG[i] > 0.3) c[s.key]++;
    if (t && c[t.key] != null && w.treeG[i] > 0.3) c[t.key]++;
  }
  return c;
};
const pioneerYears = { 0: pioneerCount() };
const relBefore = { ...w.understoryReleased };

// tiles the player's plan sows a shrub or tree on are left out (only what nature does counts)
const planted = new Uint8Array(w.n);
for (let d = 0; d < years * 120; d++) {
  if (plan) {
    const sh = w.shrub.slice(), tr = w.tree.slice();
    plan.day(d);
    for (let i = 0; i < w.n; i++) if (start[i] && (w.shrub[i] !== sh[i] && w.shrub[i] || w.tree[i] !== tr[i] && w.tree[i])) planted[i] = 1;
  }
  g.dailyTick();
  for (let k = 0; k < 10; k++) g.wildlife.update(0.1);
  for (let i = 0; i < w.n; i++) if (start[i] && w.fire[i]) burnt[i] = 1;
  if (d % 10 === 0) {
    samples++;
    const held = w.grazedHeld; w.grazedHeld = null; // (drivers are read from the day's use alone, the same before and after backlog s9's held pressure)
    for (let i = 0; i < w.n; i++) {
      if (!start[i]) continue;
      sward[i] += seedlingPressure(w, i); brw[i] += herbivoreIndex(w, i, 'browse'); wet[i] += w.moist[i];
      if (w.hayDay?.[i]) hay[i] = 1;
    }
    w.grazedHeld = held;
  }
  if ((d + 1) % 600 === 0) pioneerYears[(d + 1) / 120] = pioneerCount();
}

const groups = {};
const add = (k, end) => { const r = groups[k] ||= { n: 0, meadow: 0, shrub: 0, tree: 0, bare: 0, shrubKeys: {} }; r.n++; r[end]++; };
for (let i = 0; i < w.n; i++) {
  if (!start[i] || planted[i]) continue;
  const end = w.tree[i] && w.treeG[i] > 0.3 ? 'tree' : w.shrub[i] && w.shrubG[i] > 0.3 ? 'shrub' : w.ground[i] ? 'meadow' : 'bare';
  const sp = sward[i] / samples, bp = brw[i] / samples, m = wet[i] / samples;
  const driver = burnt[i] ? 'burnt' : hay[i] ? 'hay' : sp > 0.35 ? 'grazed hard' : sp > 0.15 ? 'grazed' : bp > 0.15 ? 'browsed' : m > 0.75 ? 'wet' : sp > 0.03 || bp > 0.05 ? 'light use' : 'nothing';
  add(driver, end); add('all', end);
  if (end === 'shrub') { const k = P[w.shrub[i]].key; groups[driver].shrubKeys[k] = (groups[driver].shrubKeys[k] || 0) + 1; }
}
const released = {};
for (const [k, v] of Object.entries(w.understoryReleased)) if (v > (relBefore[k] || 0)) released[k] = v - (relBefore[k] || 0);
const out = { map, mode, years, runSeed: runSeed ?? null, nStart, groups, roads, pioneers: pioneerYears, released, deaths: w.treeDeathsEst };
if (json) { console.log(JSON.stringify(out)); process.exit(0); }
const pc = (a, b) => b ? Math.round(100 * a / b) + '%' : '-';
console.log(`${map} (${mode}) ${years} y, run seed ${runSeed ?? 'default'}: ${nStart} tiles open at the start`);
for (const [k, r] of Object.entries(groups).sort((a, b) => b[1].n - a[1].n)) {
  const top = Object.entries(r.shrubKeys).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([s, n]) => `${s} ${n}`).join(', ');
  console.log(`  ${k.padEnd(10)} ${String(r.n).padStart(6)} tiles: meadow ${pc(r.meadow, r.n)}, shrub ${pc(r.shrub, r.n)}, tree ${pc(r.tree, r.n)}, bare ${pc(r.bare, r.n)}${top ? `  (${top})` : ''}`);
}
console.log('  shrubs into open ground by', JSON.stringify(roads.shrub), ' trees by', JSON.stringify(roads.tree));
if (pioneer.length) console.log('  pioneers (tiles > 0.3) by year:', Object.entries(pioneerYears).map(([y, c]) => `y${y} ` + Object.entries(c).map(([k, n]) => `${k} ${n}`).join(' ')).join(' | '));
console.log('  released from understory:', JSON.stringify(released), ' established deaths:', JSON.stringify(w.treeDeathsEst));
