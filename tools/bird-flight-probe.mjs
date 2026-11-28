// node tools/bird-flight-probe.mjs [maps...]
// How long each resident bird stays on the wing per flight, and how far it goes, through the real
// game.update on a restored landscape peopled with every species (motion-sweep's setup). A flight
// is one unbroken spell with a.flying set, from lift-off to landing; spells under 0.01 days (a
// flutter while settling) are left out. Times are in animal-days and in real seconds at watch pace
// (ANIMAL_SPEEDS[4]). Grouped by flight style (js/sim/bird-flight.js flightStyle).
// DAYS=20 SEEDS=1987,91 by default. Not a pass/fail check: before/after numbers for 2026-11-27 s1.
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
import { BIOME_LIST } from '../js/biome.js';
import { restoredGame } from './map-audit-fixtures.mjs';
import { populate } from './animal-steering-check.mjs';
import { mulberry32 } from '../js/rng.js';
import { isBird } from '../js/sim/bird-behavior.js';
import { ANIMAL_SPEEDS } from '../js/config.js';
const styleMod = await import('../js/sim/bird-flight.js').catch(() => null);

const DAYS = +(process.env.DAYS || 20), SEEDS = (process.env.SEEDS || '1987,91').split(',').map(Number);
const maps = process.argv.slice(2).length ? process.argv.slice(2) : BIOME_LIST.map(b => b.id);
const WATCH = ANIMAL_SPEEDS[4], STEP = 0.05;
const med = v => { if (!v.length) return 0; const s = [...v].sort((a, b) => a - b); return s[s.length >> 1]; };
const mean = v => v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
const style = def => styleMod?.flightStyle(def) ?? '-';

const all = {};
for (const map of maps) for (const seed of SEEDS) {
  const g = restoredGame(map, seed), wl = g.wildlife, rng = mulberry32(seed);
  populate(g, rng);
  g.speed = 1;
  const track = new Map();
  const close = (a, s) => {
    if (s.t >= 0.01) {
      const def = g.catalog.animals[a.sp], k = `${map} ${def.key}`;
      const r = all[k] ??= { style: style(def), t: [], d: [], span: [], air: 0, ground: 0 };
      r.t.push(s.t); r.d.push(s.d); r.span.push(Math.hypot(a.x - s.x0, a.y - s.y0));
    }
  };
  const days = DAYS * 0.72 / 0.72; let t = 0;
  while (t < days) {
    g.update(STEP); t += STEP * 0.72;
    for (const a of wl.agents) {
      const def = g.catalog.animals[a.sp];
      if (!isBird(def) || a.leaving) continue;
      const r = all[`${map} ${def.key}`] ??= { style: style(def), t: [], d: [], span: [], air: 0, ground: 0 };
      let s = track.get(a);
      if (a.flying) {
        r.air += STEP * 0.72;
        if (!s) track.set(a, s = { t: 0, d: 0, x: a.x, y: a.y, x0: a.x, y0: a.y });
        s.t += STEP * 0.72; s.d += Math.hypot(a.x - s.x, a.y - s.y); s.x = a.x; s.y = a.y;
      } else {
        r.ground += STEP * 0.72;
        if (s) { close(a, s); track.delete(a); }
      }
    }
    for (const [a, s] of track) if (!wl.agents.includes(a) || a.leaving) { track.delete(a); }
  }
}
const rows = Object.entries(all).sort((x, y) => x[1].style.localeCompare(y[1].style) || x[0].localeCompare(y[0]));
console.log('map species               style     flights  med s  mean s  max s  med tiles  med span  share aloft');
const byStyle = {};
for (const [k, r] of rows) {
  const sec = r.t.map(x => x / WATCH);
  const share = r.air / Math.max(1e-9, r.air + r.ground);
  console.log(`${k.padEnd(28)} ${r.style.padEnd(9)} ${String(r.t.length).padStart(6)} ${med(sec).toFixed(1).padStart(6)} ${mean(sec).toFixed(1).padStart(7)} ${Math.max(0, ...sec).toFixed(0).padStart(6)} ${med(r.d).toFixed(1).padStart(10)} ${med(r.span).toFixed(1).padStart(9)} ${(share * 100).toFixed(0).padStart(10)}%`);
  const b = byStyle[r.style] ??= { t: [], d: [], air: 0, all: 0 };
  b.t.push(...sec); b.d.push(...r.d); b.air += r.air; b.all += r.air + r.ground;
}
console.log('\nby style         flights  med s  mean s  med tiles  mean tiles  share aloft');
for (const [s, b] of Object.entries(byStyle)) console.log(`${s.padEnd(16)} ${String(b.t.length).padStart(7)} ${med(b.t).toFixed(1).padStart(6)} ${mean(b.t).toFixed(1).padStart(7)} ${med(b.d).toFixed(1).padStart(10)} ${mean(b.d).toFixed(1).padStart(11)} ${(b.air / b.all * 100).toFixed(0).padStart(11)}%`);
