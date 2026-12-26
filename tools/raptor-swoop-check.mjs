// node tools/raptor-swoop-check.mjs [--report]
// A raptor's whole hunt as drawn, frame by frame at 60 a second (sim/raptor-swoop.js, decisions 0012 and
// 0026): the PNW great horned owl and red-tailed hawk, from the air and from a perch, through catches,
// misses and hunts broken off early or half way down a dive, at every speed of play. From the hunt's start
// until it is down again (with its catch, or on a perch), nothing may jump:
//   dv      its speed over the ground, as a vector, changing in one frame (in its usual paces)
//   dvy     its climb or fall changing in one frame (in its usual paces)
//   fall    its climb or fall itself (in its usual paces)
//   turn    its heading turning in one frame (radians); slip: facing away from the way it travels
//   pitch   its body tipping in one frame (radians)
//   above   its height over its prey, as drawn, when it takes it (tiles)
// Limits on dv, dvy and turn grow with how much of a day a frame covers (0.002 to 0.13): the same flight
// path, flown faster (dvy's by how hard a dive from over tall trees levels out). Before 2026-12-25 an owl changed speed by 3.9 paces and faced 2.5 radians off its
// way in one frame, its nose nodded 0.43, and it took a vole from three tiles up, then sank onto the spot.
// SEEDS=24 more or fewer hunts for each bird and speed; TRACE=owl,1,5 one hunt (bird, speed, seed) frame by frame.
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
import { restoredGame } from './map-audit-fixtures.mjs';
import { mulberry32 } from '../js/rng.js';
import { ANIMAL_SPEEDS, isWater } from '../js/config.js';
import { canLand } from '../js/sim/animal-terrain.js';
import { travelSpeed } from '../js/sim/climb-pace.js';
import { forceSimRandom, forcedSimRandom } from '../js/sim/sim-random.js';
import { preyFor } from '../js/data/animals.js';
const THREE = await import('three');
const { birdLay } = await import('../js/render3d/animals/sculpted-bird.js');
const { wingsOpen } = await import('../js/render3d/actors-fly.js');
const { Actors } = await import('../js/render3d/actors.js');
globalThis.localStorage ||= { getItem() { return null; }, setItem() {}, removeItem() {} };
const FPS = 60, START = 30, SEEDS = +(process.env.SEEDS || 24), report = process.argv.includes('--report');
const right = new THREE.Vector3(1, 0, 0), wrap = d => d - Math.round(d / (Math.PI * 2)) * Math.PI * 2;
const limits = day => ({ dv: 0.35 + 15 * day, dvy: 1 + 30 * day, fall: 7, turn: 0.03 + 9.5 * day, slip: 0.45, pitch: 0.15, wingJump: 0.17, bodyJump: 0.17, above: 0.5 + 4 * day });
const g = restoredGame('pnw', 11), wl = g.wildlife, w = g.world, cat = g.catalog;
wl.computeSuitability();
let clock = 0;

function hunt(key, speed, seed) {
  const rng = mulberry32(seed * 977 + speed), def = cat.animal[key], prey = cat.animal[seed % 3 ? 'vole' : 'rabbit'];
  // how it ends: a catch or a miss as the dice fall, every grab missed, or its prey gone (early, or in the dive)
  const end = ['dice', 'miss', 'dice', 'dive', 'dice', 'early'][seed % 6];
  g.speed = speed; wl.agents = []; wl.flyovers = []; wl.carcasses = []; wl.nextId = 1; wl.recount(); wl.passageWait = 1e6; g.wildRng.setState(seed * 31 + 7);
  const good = [];
  for (let j = 0; j < w.n; j++) if (wl.suit[prey.index][j] > 0.3 && canLand(w, j, prey) && !isWater(w.terrain[j])) good.push(j);
  const j = good[Math.floor(rng() * good.length)], px = j % w.w, py = j / w.w | 0, b = wl.spawn(prey, px, py, { silent: true });
  const round = rng() * 6.28, r = 3 + rng() * 3, keep = (v, n) => Math.min(n - 2, Math.max(1, v));
  const x = keep(px + Math.cos(round) * r, w.w), y = keep(py + Math.sin(round) * r, w.h), a = wl.spawn(def, Math.floor(x), Math.floor(y), { silent: true });
  const perched = rng() < 0.4;
  Object.assign(a, { x, y, heading: rng() * 6.28, hunger: 50, age: 2000, flying: !perched, alt: perched ? 0 : 1 });
  if (perched) { a.state = 'idle'; a.wait = 99; }
  else { a.state = 'fly'; a.tx = keep(x + Math.cos(a.heading) * 8, w.w); a.ty = keep(y + Math.sin(a.heading) * 8, w.h); }
  const actors = new Actors(new THREE.Scene()), add = actors.fauna.add, rows = [];
  let pitch = 0, p = null, gone = false, missed = false, dived = false, down = 0, above = null, preyY = null;
  actors.fauna.add = function (...v) { if (v[0] === def) pitch = v[10]; return add.apply(this, v); };
  const pace = travelSpeed(def) * ANIMAL_SPEEDS[speed];
  const was = forcedSimRandom();
  for (let f = 0; f < FPS * 45; f++) {
    if (f === START) {
      if (!wl.startHunt(a, def, preyFor(def, g), 9)) return null;
      if (end === 'miss') forceSimRandom(() => 0.6 + rng() * 0.4); // (over every catch chance)
    }
    if (f > START && !gone && (end === 'dive' && a.stoop > 0.4 || end === 'early' && a.hunt?.phase === 'circle')) { gone = true; wl.remove(b, 'predation'); }
    for (let d = ANIMAL_SPEEDS[speed] / FPS; d > 1e-9; d -= 0.05) wl.update(Math.min(d, 0.05));
    actors.update(g, right, (clock += 1 / FPS));
    const st = actors.pose.get(a.id);
    if (!st) break;
    const n = { f, lay: birdLay(st.drawFly), open: wingsOpen(st.drawFly),
      mantling: !!a.prey && (a.state === 'feed' || a.carry?.phase === 'mantle'),
      x: st.x, y: st.y, z: st.z, yaw: st.yaw, pitch, state: a.state + ':' + (a.hunt?.phase || a.carry?.phase || ''), stoop: a.stoop || 0 };
    if (p) {
      if (n.mantling && p.mantling) {
        n.wingJump = Math.abs(n.open - p.open);
        n.bodyJump = Math.abs(n.lay - p.lay);
      }
      n.vx = (n.x - p.x) * FPS / pace; n.vz = (n.z - p.z) * FPS / pace; n.vy = (n.y - p.y) * FPS / pace;
      n.speed = Math.hypot(n.vx, n.vz);
      if (p.vx != null) Object.assign(n, { dv: Math.hypot(n.vx - p.vx, n.vz - p.vz), dvy: Math.abs(n.vy - p.vy), fall: Math.abs(n.vy), turn: Math.abs(wrap(n.yaw - p.yaw)),
        slip: n.speed > 0.5 ? Math.abs(wrap(-n.yaw - Math.atan2(n.vz, n.vx))) : 0, pitch2: Math.abs(n.pitch - p.pitch) });
    }
    dived ||= a.stoop > 0; missed ||= a.hunt?.miss > 0;
    if (a.prey && above == null && !gone) above = n.y - (preyY ?? n.y);
    preyY = actors.pose.get(b.id)?.y ?? preyY;
    p = n;
    if (f <= START) continue;
    if (a.state === 'hunt' || a.state === 'carry') { if (down) break; } // (another hunt already)
    else if (a.state !== 'feed' && a.state !== 'idle' || ++down > FPS) break; // (a second after it is down)
    rows.push(n);
  }
  forceSimRandom(was);
  return { kind: above != null ? 'catch' : missed ? 'miss' : dived ? 'broken dive' : 'broken early', rows, above, perched, end };
}

if (process.env.TRACE) {
  const [key, speed, seed] = process.env.TRACE.split(','), h = hunt(key, +speed, +seed);
  if (h) { console.log(h.kind, h.perched ? 'from a perch' : 'from the air', 'above', h.above?.toFixed(2)); for (const n of h.rows) if (n.dv != null) console.log(n.f, n.state.padEnd(14), ['stoop', 'x', 'z', 'y', 'speed', 'dv', 'vy', 'dvy', 'turn', 'slip', 'pitch'].map(k => `${k} ${n[k].toFixed(2)}`).join('  ')); }
  process.exit();
}
let failed = false;
const seen = {};
for (const speed of [1, 2, 3, 4]) for (const key of ['owl', 'hawk']) {
  const day = ANIMAL_SPEEDS[speed] / FPS, L = limits(day), worst = {}, kinds = {};
  for (let seed = 1; seed <= SEEDS; seed++) {
    const h = hunt(key, speed, seed);
    if (!h) continue;
    kinds[h.kind] = (kinds[h.kind] || 0) + 1;
    (seen[key] ||= new Set()).add(h.kind);
    const note = (m, v, n) => { if (!(worst[m]?.v >= v)) worst[m] = { v, at: `${n.state} seed ${seed} frame ${n.f}` }; if (!Number.isFinite(v)) worst[m] = { v: Infinity, at: 'not a number' }; };
    for (const n of h.rows) if (n.dv != null) {
      for (const m of ['dv', 'dvy', 'fall', 'turn', 'slip']) note(m, n[m], n);
      note('pitch', n.pitch2, n);
      if (n.wingJump != null) { note('wingJump', n.wingJump, n); note('bodyJump', n.bodyJump, n); }
    }
    if (h.above != null) note('above', Math.abs(h.above), h.rows.at(-1));
  }
  console.log(`${key} speed ${speed} (${Object.entries(kinds).map(([k, n]) => `${n} ${k}`).join(', ')}): ` + Object.entries(worst).map(([m, o]) => `${m} ${o.v.toFixed(2)}/${L[m].toFixed(2)}`).join('  '));
  for (const [m, o] of Object.entries(worst)) {
    if (report) console.log(`    ${m} ${o.v.toFixed(3)} at ${o.at}`);
    if (o.v > L[m]) { failed = true; console.log(`  FAIL ${key} speed ${speed}: ${m} ${o.v.toFixed(2)} over ${L[m].toFixed(2)} (${o.at})`); }
  }
}
for (const key of ['owl', 'hawk']) for (const kind of ['catch', 'miss', 'broken dive', 'broken early']) if (!seen[key]?.has(kind)) { failed = true; console.log(`  FAIL ${key}: no hunt ended in a ${kind}`); }
if (failed && !report) process.exit(1);
console.log(failed ? 'raptor-swoop-check: over the limits (report only)' : 'raptor-swoop-check: PASS');
