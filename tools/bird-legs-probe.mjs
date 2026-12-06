// node tools/bird-legs-probe.mjs [map=weald] [frames=4000]
// How a flying bird's legs are drawn, by what it is doing (actors-fly.js flightPose): the leg swing
// the shader gives (animal-material.js: -fly*1.35 back when tucked, +0.6 forward reaching to land)
// tallied per species and state. Legs out (swing above -0.9) away from a strike or a landing is the bug.
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
import { restoredGame } from './map-audit-fixtures.mjs';
import { mulberry32 } from '../js/rng.js';
import { passable, canLand } from '../js/sim/animal-terrain.js';
const THREE = await import('three');
const { Actors } = await import('../js/render3d/actors.js');
globalThis.localStorage ||= { getItem() { return null; }, setItem() {}, removeItem() {} };
globalThis.document ||= { createElement: () => ({ getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) }) };
const map = process.argv[2] || 'weald', N = +(process.argv[3] || 4000);
Math.random = mulberry32(5);
const g = restoredGame(map, 5), wl = g.wildlife, w = g.world;
wl.agents = []; wl.flyovers = []; wl.recount(); wl.passageWait = 1e6; wl.computeSuitability();
for (const d of g.catalog.animals) {
  if (d.move !== 'fly' || d.reef || ['bee', 'butterfly', 'bat'].includes(d.sprite.kind)) continue;
  const suit = wl.suit[d.index], good = [];
  for (let j = 0; j < w.n; j++) if (suit[j] > 0.3 && passable(w, j, d) && canLand(w, j, d) && !w.fire[j]) good.push(j);
  for (let k = 0; k < 6 && good.length; k++) { const j = good[Math.floor(Math.random() * good.length)]; const a = wl.spawn(d, j % w.w, j / w.w | 0, { silent: true }); a.wait = Math.random(); if (d.prey) a.hunger = 0.9; }
}
const actors = new Actors(new THREE.Scene());
const tally = {};
let t = 0;
for (let f = 0; f < N; f++) {
  if (f % 20 === 0) { g.day++; wl.daily(); }
  wl.update(0.036);
  actors.update(g, new THREE.Vector3(1, 0, 0), (t += 0.05));
  if (f < 40) continue;
  for (const a of wl.agents) {
    const def = g.catalog.animals[a.sp], st = actors.pose.get(a.id);
    if (!st || st.wing == null || !(a.flying || a.stoop > 0 || a.state === "carry") || st.drawFly == null || st.drawFly < -0.5) continue;
    const fly = st.drawFly, air = fly >= 2.5, reach = air ? 0 : Math.min(1, Math.max(0, fly - 1)), fl = air ? 1 : Math.min(1, Math.max(0, fly));
    const swing = -fl * 1.35 * (1 - reach) + reach * 0.6;
    const what = (a.flying ? '' : 'GROUNDED ') + a.state + (a.stoop > 0 ? ':stoop' : '') + (st.roll != null ? ':tumble' : '') + (a.bird?.kind ? ':' + a.bird.kind : '') + (a.carry ? ':' + a.carry.phase : '');
    const T = tally[def.key + ' ' + what] ||= { n: 0, out: 0, min: 9, pitch: 0 };
    T.n++; if (swing > -0.9 && reach < 0.01) T.out++; if (reach > 0.01) T.reach = (T.reach || 0) + 1; T.min = Math.min(T.min, -swing); T.pitch += st.drawPitch ?? 0;
  }
}
for (const [k, T] of Object.entries(tally).sort()) if (T.n > 20) console.log(k.padEnd(40), 'frames', String(T.n).padStart(5), 'legs out', (100 * T.out / T.n).toFixed(0).padStart(3) + '%', 'reaching', T.reach || 0);
