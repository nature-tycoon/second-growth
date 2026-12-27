// Probe: too many animals on screen, or too clumped? Grows farms, then samples what a player would see:
// the busiest screen at two zooms, the busiest small spot, and the screens watch mode picks. Each busy
// screen is also counted with the same groups dealt out over their habitat (`spread`): a busiest screen
// well above that is clumping, one near it is just how many animals there are.
//   node tools/crowding-probe.mjs [maps=pnw] [seeds=4] [years=3,8] [--watch] [--json]
// pnw and weald run their scripted restorations, the other maps the restored landscape. --watch samples
// at watch pace. Seeds run four at a time in child processes. --root=<dir> probes another copy.
globalThis.window = { addEventListener() {} }; // (watch.js pulls in the analytics, which only listens)
globalThis.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
import { register } from 'node:module';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
const flag = n => process.argv.find(a => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const args = process.argv.slice(2).filter(a => !a.startsWith('--')), root = flag('root'), one = flag('seed');
const maps = (args[0] || 'pnw').split(','), seeds = +(args[1] || 4), years = (args[2] || '3,8').split(',').map(Number), watch = process.argv.includes('--watch');
const mean = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0;
const pct = (l, p) => { const s = [...l].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))] ?? 0; };

if (!one) {
  const jobs = maps.flatMap(m => Array.from({ length: seeds }, (_, s) => [m, s + 1])), out = [];
  const work = async () => {
    for (let j; (j = jobs.shift());) out.push(await new Promise((done, fail) => {
      const c = spawn('nice', ['-n', '12', process.execPath, fileURLToPath(import.meta.url), j[0], '1', years.join(','), `--seed=${j[1]}`, ...(watch ? ['--watch'] : []), ...(root ? [`--root=${root}`] : [])], { stdio: ['ignore', 'pipe', 'inherit'] });
      let o = ''; c.stdout.on('data', d => o += d); c.on('close', k => k ? fail(new Error(`${j} exited ${k}`)) : done(JSON.parse(o)));
    }));
  };
  await Promise.all([work(), work(), work(), work()]);
  if (process.argv.includes('--json')) { console.log(JSON.stringify(out)); process.exit(0); }
  for (const m of maps) {
    const runs = out.filter(r => r.map === m), all = runs.flatMap(r => r.samples);
    const col = (k, f = mean) => f(all.map(s => s[k])).toFixed(1);
    console.log(`\n## ${m} (${runs.length} seeds, years ${years.join(' and ')}, ${all.length} samples${watch ? ', watch pace' : ''})`);
    console.log(`on the map ${col('total')}; big enough to notice at zoom 1: ${col('noticed')}`);
    for (const [k, name] of [['z1', 'busiest screen, zoom 1  '], ['z23', 'busiest screen, zoom 2.3'], ['spot', 'busiest 3-tile spot     ']])
      console.log(`${name}: mean ${col(k)}, worst tenth ${col(k, l => pct(l, 0.9))}, most ${col(k, l => Math.max(...l))}; spread over habitat ${col(k + 'Null')}; kinds ${col(k + 'Kinds')}`);
    console.log(`any screen, zoom 1: ${col('any')}`);
    const shots = runs.flatMap(r => r.shots);
    if (shots.length) console.log(`watch shots (${shots.length}): in frame mean ${mean(shots.map(s => s.n)).toFixed(1)}, worst tenth ${pct(shots.map(s => s.n), 0.9)}; same for any animal ${mean(shots.map(s => s.fair)).toFixed(1)}; eye level mean ${mean(shots.map(s => s.eye)).toFixed(1)}, worst tenth ${pct(shots.map(s => s.eye), 0.9)}`);
    const add = (k) => { const t = {}; for (const s of all) for (const [a, n] of Object.entries(s[k])) t[a] = (t[a] || 0) + n / all.length; return Object.entries(t).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([a, n]) => `${a} ${n.toFixed(1)}`).join(', '); };
    console.log(`who, busiest zoom 1 screen: ${add('who')}`);
    console.log(`who, busiest spot: ${add('spotWho')}\nwhy, busiest spot: ${add('spotWhy')}`);
    const sum = (k, key) => mean(all.map(s => s[k][key] || 0));
    const close = [...new Set(all.flatMap(s => Object.keys(s.near)))].map(k => [k, sum('near', k), sum('nearNull', k)]).filter(e => e[1] >= 0.3).sort((a, b) => (b[1] - b[2]) - (a[1] - a[2])).slice(0, 10);
    console.log(`unrelated pairs within 3 tiles (spread over habitat): ${close.map(([k, a, b]) => `${k} ${a.toFixed(1)} (${b.toFixed(1)})`).join(', ')}`);
    console.log(`population: ${add('pops')}`);
  }
  process.exit(0);
}

register('./three-loader.mjs', import.meta.url); // (watch.js reaches three)
const at = f => root ? pathToFileURL(`${root}/js/${f}`).href : `../js/${f}`;
const { Game } = await import(at('game.js'));
const { ToolActions } = await import(at('tool-actions.js'));
const { WATCH_PACE, DAYS_PER_YEAR } = await import(at('config.js'));
const { animalRadius } = await import(at('sim/animal-positioning.js'));
const { insideNest } = await import(at('sim/bird-nests.js'));
const { dormancyStatus } = await import(at('data/animal-dormancy.js'));
const { Watch } = await import(at('ui/watch.js'));
const { mulberry32 } = await import(at('rng.js'));
const map = maps[0], seed = +one;
Math.random = mulberry32(seed * 7919);
let g, plan = null;
if (map === 'pnw' || map === 'weald') {
  g = new Game(); g.newGame(1987, undefined, undefined, map, seed);
  plan = map === 'pnw' ? (await import('./hollis-restore-plan.mjs')).hollisRestorePlan(g, ToolActions) : (await import('./weald-rewild-plan.mjs')).wealdRewildPlan(g, ToolActions);
} else g = (await import('./map-audit-fixtures.mjs')).restoredGame(map, 1987, seed);
const wl = g.wildlife, w = g.world, dice = mulberry32(seed + 5); // (the probe's own dice: it never draws from the game's)
const VW = 1440, VH = 900, PPU = 46, SIN = Math.sin(34 * Math.PI / 180), NOTICE = 14; // (a laptop screen; the renderer's pixels per tile at zoom 1 and camera tilt; pixels long)
const CLOUD = new Set(['bee', 'butterfly', 'beetle']);
const length = a => animalRadius(a, g.catalog) / 0.65;
const drawn = a => !(insideNest(a) || dormancyStatus(a) || g.catalog.animals[a.sp].behavior.nocturnal || a.x < 0 || a.y < 0 || a.x >= w.w || a.y >= w.h);
// Is (x, y) on the screen centred at (cx, cy)? The view looks down at 45° across the grid.
const onScreen = zoom => { const hw = VW / 2 / PPU / zoom, hh = VH / 2 / PPU / zoom / SIN; return (cx, cy, x, y) => { const dx = x - cx, dy = y - cy; return Math.abs(dx - dy) * Math.SQRT1_2 < hw && Math.abs(dx + dy) * Math.SQRT1_2 < hh; }; };
const inSpot = (cx, cy, x, y) => (x - cx) ** 2 + (y - cy) ** 2 < 9;
const Z1 = onScreen(1), Z23 = onScreen(2.3);
function busiest(pts, inside) {
  let best = [];
  for (const c of pts) { const l = pts.filter(p => inside(c.x, c.y, p.x, p.y)); if (l.length > best.length) best = l; }
  return best;
}
// The animal whose lead it follows, so a herd, a family or a brood is dealt out as one.
function head(a) {
  for (let k = 0; k < 6; k++) { const o = wl.ids.get(a.mom ?? a.haremOf ?? a.herdOf); if (!o || o === a || o.sp !== a.sp) break; a = o; }
  return a;
}
const cum = new Map(); let cumDay = -1;
function deal(a) { // a tile of its habitat, the better ones likelier
  if (cumDay !== g.day) { cum.clear(); cumDay = g.day; }
  let c = cum.get(a.sp);
  if (!c) { c = new Float64Array(w.n); let t = 0; const s = wl.suit[a.sp]; for (let i = 0; i < w.n; i++) c[i] = t += s[i]; cum.set(a.sp, c); }
  const t = dice() * c[w.n - 1]; let lo = 0, hi = w.n - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (c[m] < t) lo = m + 1; else hi = m; }
  return c[w.n - 1] > 0 ? { x: lo % w.w + 0.5, y: (lo / w.w | 0) + 0.5 } : { x: a.x, y: a.y };
}
function spreadOut(pts) {
  const to = new Map();
  return pts.map(p => { const h = head(p.a); let t = to.get(h.id); if (!t) to.set(h.id, t = deal(h)); return { a: p.a, x: t.x + p.a.x - h.x, y: t.y + p.a.y - h.y }; });
}
const why = a => a.state === 'hunt' ? 'hunt' : a.state === 'flee' ? 'flee' : a.state === 'feed' ? (a.carcass != null ? 'carcass' : 'meal') : a.drinkT > 0 || a.waterTrip ? 'drink' : a.nest ? 'nest' : a.fruitGoal || a.forageGoal || a.state === 'forage' ? 'food'
  : a.leaving ? 'leaving' : a.follow || head(a) !== a ? 'with its group' : a.state === 'fly' ? 'flying' : a.trip != null ? 'trip' : w.distWater[w.idx(Math.floor(a.x), Math.floor(a.y))] <= 2 ? 'by water' : a.state;
const tally = (l, f) => { const t = {}; for (const p of l) { const k = f(p.a); t[k] = (t[k] || 0) + 1; } return t; };
const kinds = l => new Set(l.map(p => p.a.sp)).size;
function pairs(pts) {
  const t = {}, heads = pts.map(p => head(p.a).id);
  for (let i = 0; i < pts.length; i++) for (let j = 0; j < i; j++) {
    const p = pts[i], q = pts[j];
    if (heads[i] === heads[j] || !inSpot(p.x, p.y, q.x, q.y)) continue;
    const k = p.a.sp === q.a.sp ? p.a.key : 'different kinds'; t[k] = (t[k] || 0) + 1;
  }
  return t;
}
const samples = [], shots = [];
const notice = zoom => wl.agents.filter(a => drawn(a) && !CLOUD.has(g.catalog.animals[a.sp].sprite.kind) && length(a) * PPU * zoom >= NOTICE).map(a => ({ a, x: a.x, y: a.y }));
function sample() {
  const p1 = notice(1), p23 = notice(2.3), s = { day: g.day, total: wl.agents.length, noticed: p1.length };
  const z1 = busiest(p1, Z1), z23 = busiest(p23, Z23), spot = busiest(p23, inSpot);
  Object.assign(s, { z1: z1.length, z23: z23.length, spot: spot.length, z1Kinds: kinds(z1), z23Kinds: kinds(z23), spotKinds: kinds(spot) });
  const n1 = [], n23 = [], ns = [];
  for (let k = 0; k < 3; k++) { n1.push(busiest(spreadOut(p1), Z1).length); const q = spreadOut(p23); n23.push(busiest(q, Z23).length); ns.push(busiest(q, inSpot).length); }
  s.z1Null = mean(n1); s.z23Null = mean(n23); s.spotNull = mean(ns);
  const any = []; for (let k = 0; k < 20; k++) { const x = w.w * (0.15 + 0.7 * dice()), y = w.h * (0.15 + 0.7 * dice()); any.push(p1.filter(p => Z1(x, y, p.x, p.y)).length); }
  s.any = mean(any);
  s.who = tally(z1, a => a.key); s.spotWho = tally(spot, a => a.key); s.spotWhy = tally(spot, why);
  // (pairs of the same kind but different groups within 3 tiles, and how many the spread-out version has)
  s.near = pairs(p23); s.nearNull = {};
  for (let k = 0; k < 3; k++) for (const [key, n] of Object.entries(pairs(spreadOut(p23)))) s.nearNull[key] = (s.nearNull[key] || 0) + n / 3;
  s.pops = tally(wl.agents.filter(a => !a.leaving).map(a => ({ a })), a => a.key);
  samples.push(s);
}
// Watch mode's own choice of animal (Watch.pick), and how many are in frame with it, against the
// same framing of any animal it could have picked.
const director = { game: g, renderer: { nightOut: 0 }, recent: [], shot: null, species: null };
function shot() {
  const a = Watch.prototype.pick.call(director);
  if (!a) return;
  director.shot = { agent: a }; director.recent.unshift(a.key); director.recent.length = Math.min(3, director.recent.length);
  const frame = b => { const zoom = Math.min(8, Math.max(2.3, 3.3 / length(b))), see = onScreen(zoom); return notice(zoom).filter(p => see(b.x, b.y, p.x, p.y)).length; };
  const pool = wl.agents.filter(b => drawn(b) && !b.leaving), other = pool[Math.floor(dice() * pool.length)];
  const hd = a.heading || 0, eye = notice(2.3).filter(p => { const dx = p.x - a.x + Math.cos(hd) * 2, dy = p.y - a.y + Math.sin(hd) * 2, d = Math.hypot(dx, dy); return d < 20 && Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - hd), Math.cos(Math.atan2(dy, dx) - hd))) < 0.64; }).length;
  shots.push({ key: a.key, n: frame(a), fair: other ? frame(other) : 0, eye });
}
const day = () => { plan?.day(g.day); g.dailyTick(); for (let k = 0; k < 10; k++) wl.update(0.1); };
let d = 0;
for (const y of years) {
  for (; d < (y - 1) * DAYS_PER_YEAR; d++) day();
  if (!watch) for (let k = 0; k < DAYS_PER_YEAR; k++, d++) { day(); if (k % 4 === 3) sample(); if (k % 4 === 1) shot(); }
  else { // (20 minutes of watching, a shot every 16 seconds)
    for (let s = 0; s < 1200; s++) { for (let k = 0; k < 10; k++) { g.speed = WATCH_PACE; g.update(0.1); } if (s % 16 === 15) shot(); if (s % 40 === 39) sample(); }
    director.shot = null;
  }
}
console.log(JSON.stringify({ map, seed, samples, shots }));
