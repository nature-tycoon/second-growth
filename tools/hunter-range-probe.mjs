// Probe: how one walking hunter uses the farm, and how it hunts (decisions 0013, 0026; the PNW cougar by
// default). Each seed grows the restored Hollis farm, makes sure a grown hunter is there, then follows it
// step by step and prints, over the seeds:
//   range    share of the suitable ground it came within 8 tiles of (how far off it notices prey), per calendar month (10 days),
//            season (30) and year, and how far apart its rests were
//   day      how it spends its time; `straight`: how direct its walks of 10 tiles or more are (1 = a ruler line)
//   stalks   hunts that crept (per season), how long, how close, and how they ended
//   passes   times it walked on toward its big prey within 6 tiles (half a day or more of it) without hunting it
//   kills    per hunter-year, by prey, and the prey left at the end
//   node tools/hunter-range-probe.mjs [seeds=6] [grow years=8] [years=2] [--key=cougar] [--watch] [--root=<dir>] [--grown=<dir>] [--json]
// --grown keeps the grown farms in a folder and starts from them the next time, so tuning runs, and a before
// and after, are quick and start from the same farms. --watch follows it at watch pace through Game.update. --root probes another copy, for before and after.
globalThis.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { serialize, deserialize } from 'node:v8';
import { fileURLToPath, pathToFileURL } from 'node:url';
const flag = n => process.argv.find(a => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const args = process.argv.slice(2).filter(a => !a.startsWith('--')), root = flag('root'), one = flag('seed'), key = flag('key') || 'cougar';
const seeds = +(args[0] || 6), grow = +(args[1] || 8), years = +(args[2] || 2), watching = process.argv.includes('--watch');
const mean = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : NaN;
const med = l => l.length ? [...l].sort((a, b) => a - b)[l.length >> 1] : NaN;

if (!one) {
  const jobs = Array.from({ length: seeds }, (_, s) => s + 1), out = [];
  const work = async () => { for (let s; (s = jobs.shift());) out.push(await new Promise((done, fail) => {
    const c = spawn('nice', ['-n', '12', process.execPath, fileURLToPath(import.meta.url), ...args, `--seed=${s}`, `--key=${key}`, ...(watching ? ['--watch'] : []), ...(root ? [`--root=${root}`] : []), ...(flag('grown') ? [`--grown=${flag('grown')}`] : [])], { stdio: ['ignore', 'pipe', 'inherit'] });
    let o = ''; c.stdout.on('data', d => o += d); c.on('close', k => k ? fail(new Error(`seed ${s} exited ${k}`)) : done(JSON.parse(o)));
  })); };
  await Promise.all([work(), work(), work(), work()]);
  if (process.argv.includes('--json')) { console.log(JSON.stringify(out)); process.exit(0); }
  const f = (x, n = 2) => Number.isFinite(x) ? x.toFixed(n) : '-', pc = x => Number.isFinite(x) ? (100 * x).toFixed(0) + '%' : '-';
  const all = k => out.flatMap(r => r[k]), sum = k => out.reduce((t, r) => t + r[k], 0), seasons = sum('days') / 30;
  console.log(`${key}, ${out.length} seeds, ${f(sum('days') / 120, 1)} hunter-years${watching ? ' at watch pace' : ''}`);
  console.log(`range   a month ${pc(mean(all('month')))} (per seed ${out.map(r => pc(mean(r.month))).sort().join(' ')}), a season ${pc(mean(all('season')))}, a year ${pc(mean(all('year')))}; rests ${f(med(all('restGap')), 1)} tiles apart, ${f(all('restGap').length / seasons, 1)} a season; walks ${f(sum('dist') / sum('animalDays'))} tiles an animal day`);
  const t = {}; for (const r of out) for (const [k, v] of Object.entries(r.time)) t[k] = (t[k] || 0) + v;
  const T = Object.values(t).reduce((a, b) => a + b, 0);
  console.log(`day     ${Object.entries(t).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${pc(v / T)}`).join(', ')}; straight ${f(med(all('straight')))}; longest without a rest ${f(Math.max(...out.map(r => r.noRest)), 1)} animal days`);
  const st = all('hunts'), crept = st.filter(h => h.stalk > 0), end = h => st.filter(x => x.end === h).length;
  console.log(`stalks  ${f(crept.length / seasons)} a season of ${f(st.length / seasons)} hunts; median ${f(med(crept.map(h => h.stalk)), 1)} animal days, froze in ${pc(crept.filter(h => h.froze).length / crept.length)}; seen from ${f(med(crept.map(h => h.from)), 1)} tiles, rushed from ${f(med(st.filter(h => h.rush).map(h => h.rush)), 1)}; ended: kill ${end('kill')}, rush failed ${end('failed')}, given up before rushing ${end('left')}`);
  const pa = all('passes');
  console.log(`passes  ${f(pa.length / seasons)} a season walking up to ${out[0].big.join('/')} within 6 tiles without hunting; closest: median ${f(med(pa), 1)}; under 4 tiles ${f(pa.filter(d => d < 4).length / seasons)} a season; ${Object.entries(out.reduce((t, r) => { for (const [k, v] of Object.entries(r.why)) t[k] = (t[k] || 0) + v; return t; }, {})).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  const ks = {}; for (const r of out) for (const [k, v] of Object.entries(r.kills)) ks[k] = (ks[k] || 0) + v;
  const total = Object.values(ks).reduce((a, b) => a + b, 0);
  console.log(`kills   ${f(total / seasons * 4)} a hunter-year (per seed ${out.map(r => f(Object.values(r.kills).reduce((a, b) => a + b, 0) / r.days * 120, 1)).join(' ')}): ${Object.entries(ks).map(([k, v]) => `${k} ${v}`).join(', ')}; other hunters' kills ${f(sum('others') / seasons * 4, 1)} a year`);
  const pk = Object.keys(out[0].prey); console.log(`prey    ${pk.map(k => `${k} ${f(mean(out.map(r => r.prey[k])), 1)}`).join(', ')} at the end`);
  process.exit(0);
}

const at = p => root ? pathToFileURL(`${root}/js/${p}`).href : `../js/${p}`;
const { Game } = await import(at('game.js'));
const { ToolActions } = await import(at('tool-actions.js'));
const { WATCH_PACE, DAYS_PER_YEAR } = await import(at('config.js'));
const { preyFor } = await import(at('data/animals.js'));
const { hollisRestorePlan } = await import('./hollis-restore-plan.mjs');
const { mulberry32 } = await import(at('rng.js'));
const seed = +one; Math.random = mulberry32(seed * 7919);
const g = new Game(); g.newGame(1987, undefined, undefined, 'pnw', seed);
const file = flag('grown') && `${flag('grown')}/pnw-${seed}-${grow}`, kept = file && existsSync(file);
if (kept && !g.restoreSave(deserialize(readFileSync(file)))) throw Error(`cannot read ${file}`);
const plan = kept ? null : hollisRestorePlan(g, ToolActions), wl = g.wildlife, w = g.world, def = g.catalog.animal[key];
const dice = mulberry32(seed + 5), DT = 0.05, R = 8;
if (!kept) for (let d = 0; d < grow * DAYS_PER_YEAR; d++) { plan.day(d); g.dailyTick(); for (let k = 0; k < 10; k++) wl.update(0.1); }
if (file && !kept) { mkdirSync(flag('grown'), { recursive: true }); writeFileSync(file, serialize(g.saveData())); }
const diet = new Set(preyFor(def, g)), big = [...diet].filter(k => (g.catalog.animal[k]?.sprite.len || 0) >= 24);
const bigSp = new Set(big.map(k => g.catalog.animal[k].index)), preySp = [...diet].map(k => g.catalog.animal[k]).filter(Boolean);
const kills = {}; let others = 0, on = false, killer = null;
const was = g.onPredation.bind(g);
g.onPredation = (p, b) => { if (on) { if (p.sp === def.index) { const k = g.catalog.animals[b.sp].key; kills[k] = (kills[k] || 0) + 1; killer = p.id; } else if (diet.has(g.catalog.animals[b.sp].key)) others++; } return was(p, b); };
function hunter() { // the grown one it follows; one is put on good ground when none lives here
  let a = wl.agents.find(o => o.sp === def.index && !o.leaving && !o.juvenile);
  if (a) return a;
  const s = wl.suit[def.index];
  for (let k = 0; k < 5000; k++) { const j = Math.floor(dice() * w.n); if (s[j] > 0.5 && !w.tree[j]) { a = wl.spawn(def, j % w.w + 0.5, (j / w.w | 0) + 0.5, { silent: true }); if (a) { a.age = 3 * DAYS_PER_YEAR; a.juvenile = false; } return a; } }
}
const out = { month: [], season: [], year: [], why: {}, restGap: [], time: {}, straight: [], hunts: [], passes: [], kills, prey: {}, big, days: 0, animalDays: 0, dist: 0, noRest: 0, others: 0 };
let a = hunter(), h = null, pass = null, rest = null, leg = null, awake = 0, last = {};
const seen = { month: new Uint8Array(w.n), season: new Uint8Array(w.n), year: new Uint8Array(w.n) };
const cover = (k, len, day) => { const s = wl.suit[def.index]; let n = 0, y = 0; for (let j = 0; j < w.n; j++) if (s[j] > 0.3) { n++; y += seen[k][j]; } if (n) out[k].push(y / n); seen[k].fill(0); };
function step(dt) {
  if (!a || wl.ids.get(a.id) !== a || a.leaving) { if (h) h = null; pass = rest = leg = null; a = hunter(); if (!a) return; }
  if (a.juvenile) return;
  out.animalDays += dt;
  const x = Math.floor(a.x), y = Math.floor(a.y);
  for (let yy = Math.max(0, y - R); yy <= Math.min(w.h - 1, y + R); yy++) for (let xx = Math.max(0, x - R); xx <= Math.min(w.w - 1, x + R); xx++) if ((xx - x) ** 2 + (yy - y) ** 2 <= R * R) { seen.month[yy * w.w + xx] = 1; seen.season[yy * w.w + xx] = 1; seen.year[yy * w.w + xx] = 1; }
  if (a.px0 != null) { const d = Math.hypot(a.x - a.px0, a.y - a.py0); if (d < 2) out.dist += d; }
  a.px0 = a.x; a.py0 = a.y;
  const what = a.state === 'hunt' ? a.hunt?.phase || 'hunt' : a.state === 'idle' && a.drinkT > 0 ? 'drink' : a.state;
  out.time[what] = (out.time[what] || 0) + dt;
  // rests: a day or more on one spot
  if (a.state === 'idle') { rest ||= { x: a.x, y: a.y, t: 0 }; rest.t += dt; if (rest.t >= 1 && !rest.done) { rest.done = true; if (out.last) out.restGap.push(Math.hypot(a.x - out.last[0], a.y - out.last[1])); out.last = [a.x, a.y]; awake = 0; } }
  else { rest = null; if (a.state !== 'feed') out.noRest = Math.max(out.noRest, awake += dt); else awake = 0; }
  // how direct its longer walks are
  if (a.state === 'walk') { leg ||= { x: a.x, y: a.y, l: 0, px: a.x, py: a.y }; leg.l += Math.hypot(a.x - leg.px, a.y - leg.py); leg.px = a.x; leg.py = a.y; }
  else if (leg) { if (leg.l >= 10) out.straight.push(Math.hypot(leg.px - leg.x, leg.py - leg.y) / leg.l); leg = null; }
  // hunts
  if (a.state === 'hunt') {
    const b = wl.ids.get(a.target), d = b ? Math.hypot(b.x - a.x, b.y - a.y) : NaN;
    h ||= { stalk: 0, from: d, froze: false, rush: 0, id: a.id };
    if (a.hunt?.phase === 'creep') { h.stalk += dt; if (b?.alertT > 0) h.froze = true; }
    if (a.hunt?.phase === 'rush' && !h.rush) h.rush = d || 0.01;
  } else if (h) { h.end = killer === a.id ? 'kill' : h.rush ? 'failed' : 'left'; out.hunts.push(h); h = null; }
  killer = null;
  // walking on up to its big prey as if it weren't there: one pass for each time it does so for half a day or more
  let near = Infinity, who = null;
  if (a.state === 'walk') for (const o of wl.agents) if (bigSp.has(o.sp) && !o.leaving) { const d = Math.hypot(o.x - a.x, o.y - a.y); if (d < near) { near = d; who = o.id; } }
  if (near < 6 && who === last.who && near < last.near) { pass ||= { d: near, t: 0, why: a.waterTrip ? 'to water' : a.goal ? 'to its kill' : a.age < (a.stalkAfter || 0) ? 'just tried' : a.hunger < 8 ? 'fed' : 'hungry' }; pass.t += dt; pass.d = Math.min(pass.d, near); }
  else if (pass && near >= 6 || a.state !== 'walk') { if (pass?.t >= 0.5 && a.state !== 'hunt') { out.passes.push(pass.d); out.why[pass.why] = (out.why[pass.why] || 0) + 1; } pass = null; }
  last = { who, near };
}
const total = Math.round(years * DAYS_PER_YEAR); on = true;
for (let d = 1; d <= total; d++) {
  if (watching) { const from = g.day; while (g.day === from) { g.speed = WATCH_PACE; const age = a?.age; g.update(0.1); step(a && age != null && a.age > age ? a.age - age : 0.045); } }
  else { plan?.day(grow * DAYS_PER_YEAR + d - 1); g.dailyTick(); for (let k = 0; k < 1 / DT; k++) { wl.update(DT); step(DT); } }
  if (d % 10 === 0) cover('month');
  if (d % 30 === 0) cover('season');
  if (d % 120 === 0) cover('year');
}
out.days = total; out.others = others;
for (const p of preySp) out.prey[p.key] = wl.state[p.index].pop;
delete out.last;
console.log(JSON.stringify(out));
