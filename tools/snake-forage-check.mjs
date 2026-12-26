// node tools/snake-forage-check.mjs
// Snakes that forage actively (activeForager: the PNW garter snake, the Sussex grass snake) cruise their patch, with pauses to
// bask, and are drawn crawling: bends run back along the body as fast as it goes forward. Cole,
// 2026-12-25: "The garter snake doesn't move". It lay in wait like a boa, still 90% of the time and,
// with no frogs within 30 tiles, for good. The grass snake did the same (2026-12-26).
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
import { restoredGame } from './map-audit-fixtures.mjs';
import { mulberry32 } from '../js/rng.js';
import { passable, canLand } from '../js/sim/animal-terrain.js';
import { prowl } from '../js/sim/animal-life.js';
import { huntHunger } from '../js/data/animal-activity.js';
const THREE = await import('three');
const { Actors } = await import('../js/render3d/actors.js');
globalThis.localStorage ||= { getItem() { return null; }, setItem() {}, removeItem() {} };
let checks = 0;
function check(name, fn) { fn(); checks++; console.log(`PASS ${name}`); }
const median = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
const wrap = d => d - Math.round(d / (Math.PI * 2)) * Math.PI * 2, TAU = Math.PI * 2;

const SNAKES = [['pnw', 'gartersnake', 'treefrog'], ['weald', 'grasssnake', 'toad']];
function scene([map, key], seed) {
  Math.random = mulberry32(seed); // (the check's own placements)
  const g = restoredGame(map, seed), wl = g.wildlife, w = g.world, d = g.catalog.animal[key];
  wl.agents = []; wl.flyovers = []; wl.recount(); wl.passageWait = 1e6; wl.computeSuitability();
  const good = []; for (let j = 0; j < w.n; j++) if (wl.suit[d.index][j] > 0.3 && passable(w, j, d) && canLand(w, j, d)) good.push(j);
  const put = (def, x, y) => { const a = wl.spawn(def, Math.floor(x), Math.floor(y), { silent: true, age: 200 }); a.x = x; a.y = y; a.state = 'idle'; a.wait = 0; a.thirst = 0; return a; };
  return { g, wl, w, d, good, put };
}

// 30 days (about 40 seconds of play) of the active season with no prey about, drawn 30 times a day
function live(kind, seed) {
  const { g, wl, w, d, good, put } = scene(kind, seed), actors = new Actors(new THREE.Scene()), DAYS = 30, N = 30;
  const snakes = Array.from({ length: 8 }, (_, k) => { const j = good[Math.floor(Math.random() * good.length)], a = put(d, j % w.w + 0.5, (j / w.w | 0) + 0.5); a.hunger = k * 2; return a; });
  const last = new Map(), len = actors.fauna.motion(d).slither.len, r = { way: 0, moving: 0, n: 0, still: 0, bendOff: 0, bends: 0, side: 0 }, still = new Map();
  for (let k = 0; k < DAYS * N; k++) {
    if (k % N === 0) { g.day++; wl.daily(); }
    wl.update(1 / N); actors.update(g, new THREE.Vector3(1, 0, 0), k * 1.4 / N);
    for (const a of snakes) {
      const s = actors.pose.get(a.id), p = last.get(a.id);
      if (!wl.agents.includes(a) || !s) { last.delete(a.id); continue; }
      last.set(a.id, { x: a.x, y: a.y, bend: s.slither });
      if (!p) continue;
      const dx = a.x - p.x, dy = a.y - p.y, way = Math.hypot(dx, dy);
      r.n++; r.way += way;
      const lie = way > 0.002 ? 0 : (still.get(a.id) || 0) + 1; still.set(a.id, lie); r.still = Math.max(r.still, lie / N);
      if (way > 0.002) r.moving++;
      // the bend: a full turn for each `len` of ground covered, none while it lies still
      r.bends++; r.bendOff = Math.max(r.bendOff, Math.abs(wrap(s.slither - p.bend - Math.min(0.5, way) / (len * s.sc) * TAU)));
      if (way > 0.002) r.side += Math.abs(dx * Math.sin(-s.yaw) - dy * Math.cos(-s.yaw)); // (ground covered across the drawn body)
    }
  }
  return { perDay: r.way / r.n * N, moving: r.moving / r.n, still: r.still, bendOff: r.bendOff, side: r.side / r.way };
}
// (woken for a spell on a clear winter day, a cruising snake wandered off from its den and stayed out:
// under the ground 40-78% of midwinter rather than 95%, and hardly any lasted: 2026-12-26)
function winter(kind, seed) {
  const { g, wl, w, d, good, put } = scene(kind, seed);
  while (g.month !== 8) g.day++;
  Object.defineProperty(g, 'weather', { get: () => 'clear', set() {} }); // (clear days wake them)
  const snakes = Array.from({ length: 10 }, () => { const j = good[Math.floor(Math.random() * good.length)], a = put(d, j % w.w + 0.5, (j / w.w | 0) + 0.5); a.hunger = 8; return a; });
  let n = 0, under = 0;
  for (let k = 0; k < 39 * 10; k++) {
    if (k % 10 === 0) { g.day++; wl.daily(); }
    wl.update(0.1);
    if (g.month >= 9) for (const a of snakes) if (wl.agents.includes(a) && !a.leaving) { n++; if (a.state === 'dormant') under++; }
  }
  return under / n;
}
for (const kind of SNAKES) {
  const name = kind[1];
  const runs = [7, 11, 23].map(s => live(kind, s)), mid = k => median(runs.map(r => r[k]));
  if (process.argv.includes('--report')) console.log(kind[1], runs);

  check(`${name}: cruises about in the active season, with pauses to bask`, () => {
    assert.ok(mid('perDay') > 0.25, `covers ${mid('perDay').toFixed(2)} tiles a day`);
    assert.ok(mid('moving') > 0.45, `on the move ${(100 * mid('moving')).toFixed(0)}% of the time`);
    assert.ok(mid('moving') < 0.9, `still basks (on the move ${(100 * mid('moving')).toFixed(0)}% of the time)`);
    assert.ok(mid('still') < 15, `longest spell lying still ${mid('still').toFixed(0)} days`);
  });
  check(`${name}: its bends run back along the body in step with the ground it covers, and it travels along its length`, () => {
    for (const r of runs) assert.ok(r.bendOff < 1e-6, `bends off by ${r.bendOff}`);
    assert.ok(mid('side') < 0.2, `${(100 * mid('side')).toFixed(0)}% of its travel is sideways to the body`);
  });
  check(`${name}: stays by its den through the winter`, () => {
    const share = [7, 11, 23].map(s => winter(kind, s));
    if (process.argv.includes('--report')) console.log(kind[1], 'underground', share);
    assert.ok(median(share) > 0.8, `underground ${(100 * median(share)).toFixed(0)}% of the winter`);
  });
  check(`${name}: strikes at prey in reach when hungry, and lies up after a meal`, () => {
    const { g, wl, d, w, good, put } = scene(kind, 7), frog = g.catalog.animal[kind[2]];
    let struck = 0, lay = 0;
    const j = good.find(j => canLand(w, j + 2, d) && passable(w, j + 1, d) && passable(w, j + 2, d));
    const a = put(d, j % w.w + 0.5, (j / w.w | 0) + 0.5), b = put(frog, a.x + 2, a.y);
    const x = a.x, y = a.y;
    for (let k = 0; k < 200; k++) {
      Object.assign(a, { x, y, state: 'idle', wait: 0, hunger: huntHunger(d) + 1, path: null, hunt: null, target: null });
      if (prowl(wl, a, d) && a.state === 'hunt' && a.target === b.id) struck++;
      Object.assign(a, { x, y, state: 'idle', wait: 0, hunger: 1, path: null, hunt: null, target: null });
      if (prowl(wl, a, d) && a.state === 'idle' && a.wait >= 1) lay++;
    }
    assert.ok(struck > 60, `struck at ${struck} of 200 decisions`);
    assert.equal(lay, 200, 'digesting, it lies up');
  });
}
console.log(`${checks} snake foraging checks passed.`);
