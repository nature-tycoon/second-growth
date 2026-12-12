// Pins the body shapes Cole approved in the model passes (docs/decisions/0069-animal-model-reviews.md), so a
// later pass can't quietly bring back what he flagged three times: rumps hanging past the hind legs, thighs
// shaved thin, stubby bodies, chests gone into necks, legs that bulge or widen on the way down.
// For every walking quadruped (close-up and usual model) it measures, as fractions of the body length L:
// - len: the body's length from chest to rump (stubby bodies shrink it);
// - overhang: how far the body's rearmost point stands behind the hind leg's back at the hock;
// - thigh: the hind leg's width side on, just above the belly line (shaved thighs shrink it);
// - brisket: how far the chest stands ahead of the foreleg just above the belly line (lost chests shrink it).
// Each must stay within TOL of tools/animal-body-baseline.json. After a change Cole has approved, run with
// --update and commit the baseline with it (as with perf-guard). Pillar-legged animals and bears also get an
// absolute rule: side on, the leg never widens on the way down from the thigh or elbow to the ankle.
// node tools/animal-body-check.mjs [--print] [--update]
import { register } from 'node:module';
import fs from 'node:fs';
register('./three-loader.mjs', import.meta.url);
const { buildSpecies } = await import('../js/render3d/animals/animal-model.js');
const { createAnimals } = await import('../js/data/animals.js');

const args = process.argv.slice(2), print = args.includes('--print'), update = args.includes('--update');
const BASE = new URL('./animal-body-baseline.json', import.meta.url);
const TOL = 0.015, GROW = 1.06; // (TOL: of L, about a pixel at play zoom; GROW: a leg slice may be 6% wider than the one above it, for mesh rings)
const PILLAR = new Set(['elephant', 'gajah', 'hippo', 'rhino', 'sumrhino', 'bear', 'sunbear']); // (tool list, not game code: the animals whose legs Cole flagged as tubes or chunky)
const BODY = 0, FL = 1, BL = 3;
const MAPS = ['amazon', 'atlanta', 'chinandega', 'pnw', 'serengeti', 'sumatra', 'weald'];

let fails = 0;
const fail = msg => { fails++; console.log('FAIL', msg); };
const span = a => a.length ? Math.max(...a) - Math.min(...a) : 0;

function measure(def, close) {
  const { geo } = buildSpecies(def, { close }), L = def.sprite.len, pos = geo.attributes.position, part = geo.attributes.aPart;
  const body = [], fl = [], bl = [], edges = { [FL]: [], [BL]: [] }, idx = geo.index, P3 = i => [pos.getX(i), pos.getY(i), pos.getZ(i)];
  const nTri = (idx ? idx.count : pos.count) / 3, at = k => idx ? idx.getX(k) : k;
  for (let t = 0; t < nTri; t++) { // (leg triangles' edges, for slicing a leg at any height)
    const a = at(3 * t), b = at(3 * t + 1), c = at(3 * t + 2), p = part.getX(a);
    if ((p === FL || p === BL) && part.getX(b) === p && part.getX(c) === p) edges[p].push([P3(a), P3(b)], [P3(b), P3(c)], [P3(c), P3(a)]);
  }
  for (let i = 0; i < pos.count; i++) {
    const p = part.getX(i), v = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    if (p === BODY) body.push(v); else if (p === FL) fl.push(v); else if (p === BL) bl.push(v);
  }
  if (body.length < 50 || fl.length < 20 || bl.length < 20) return null; // (no legs drawn as parts: not a walker)
  const xs = body.map(v => v[0]), front = Math.max(...xs), rear = Math.min(...xs);
  const mid = body.filter(v => Math.abs(v[0] - (front + rear) / 2) < L * 0.1);
  const belly = Math.min(...mid.map(v => v[1])), band = v => v[1] > belly && v[1] < belly + L * 0.04;
  const legTop = Math.max(...bl.map(v => v[1])), legLow = Math.min(...bl.map(v => v[1]));
  const hock = bl.filter(v => v[1] < legLow + (legTop - legLow) * 0.35).map(v => v[0]);
  const flBand = fl.filter(band).map(v => v[0]), bodyBand = body.filter(band).map(v => v[0]);
  return {
    m: {
      len: (front - rear) / L,
      overhang: (Math.min(...hock) - rear) / L,
      thigh: span(bl.filter(band).map(v => v[0])) / L,
      brisket: flBand.length && bodyBand.length ? (Math.max(...bodyBand) - Math.max(...flBand)) / L : 0,
    },
    legs: [edges[FL], edges[BL]], L,
  };
}

// side on, slice a leg through its triangles from 0.8 of its height (below the rounded hip or shoulder top) down to 0.2 (above the foot): no slice wider than GROW x the one above
function taper(edges, L) {
  const ys = edges.flat().map(v => v[1]), top = Math.max(...ys), low = Math.min(...ys), h = top - low, out = [];
  const cut = y => span(edges.filter(([a, b]) => (a[1] - y) * (b[1] - y) < 0).map(([a, b]) => a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])));
  for (let f = 0.8; f >= 0.2 - 1e-9; f -= 0.1) out.push(cut(low + h * f));
  for (let i = 1; i < out.length; i++) if (out[i] > out[i - 1] * GROW && out[i] - out[i - 1] > L * 0.004) return `${(out[i] / out[i - 1]).toFixed(2)}x wider at ${(0.8 - i * 0.1).toFixed(1)} of its height`;
  return null;
}

const base = fs.existsSync(BASE) ? JSON.parse(fs.readFileSync(BASE, 'utf8')) : {}, now = {};
for (const map of MAPS) {
  const list = createAnimals((await import(`../js/data/animals-${map}.js`)).default, map);
  for (const def of list.animals || list) {
    if (def.move !== 'ground' || !def.sprite?.len) continue;
    for (const close of [true, false]) {
      const id = `${map}:${def.key} ${close ? 'close' : 'usual'}`;
      let r; try { r = measure(def, close); } catch (e) { fail(`${id}: ${e.message}`); continue; }
      if (!r) continue;
      now[id] = Object.fromEntries(Object.entries(r.m).map(([k, v]) => [k, +v.toFixed(4)]));
      if (print) console.log(id, Object.entries(now[id]).map(([k, v]) => `${k} ${v}`).join(', '));
      if (PILLAR.has(def.key)) r.legs.forEach((leg, i) => { const t = taper(leg, r.L); if (t) fail(`${id}: ${i ? 'hind' : 'fore'} leg ${t}`); });
      const b = base[id];
      if (!update && b) for (const k of Object.keys(b)) if (Math.abs(now[id][k] - b[k]) > TOL) fail(`${id}: ${k} ${now[id][k]} (baseline ${b[k]}, allowed ±${TOL})`);
      if (!update && !b) fail(`${id}: not in the baseline (new animal? run with --update once Cole has seen it)`);
    }
  }
}
if (update) { fs.writeFileSync(BASE, JSON.stringify(now, null, 1) + '\n'); console.log(`animal-body-check: baseline written, ${Object.keys(now).length} models`); process.exit(fails ? 1 : 0); }
if (fails) { console.log(`animal-body-check: ${fails} failed`); process.exit(1); }
console.log(`animal-body-check: ok (${Object.keys(now).length} models)`);
