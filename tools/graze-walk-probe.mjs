// node tools/graze-walk-probe.mjs [map=weald] [species=longhorn,pony,tauros]
// How a grazing herd moves and holds its head, through the real frame loop (game.update and
// Actors.update, as motion-sweep-check): per species, the share of time in each state, how far
// one walks per game day, how often its state changes per real minute and how many states last
// under a second, and how often the drawn neck swings (st.graze reversing by over SWING within a
// second: a head bob) with the states it swung in. SEEDS=1987,91 DAYS=4 SPEED=1 FPS=60.
// START=fixture (default: a restored landscape peopled with every species) or START=new: a new
// Sussex farm as a player gets it, the herds released by the scripted rewild's year 1
// (tools/weald-rewild-plan.mjs), YEARS=0 of daily ticks first (FENCES=keep: release only, the
// internal fences left up).
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
import { restoredGame } from './map-audit-fixtures.mjs';
import { populate } from './animal-steering-check.mjs';
import { mulberry32 } from '../js/rng.js';
import { SPEEDS, ANIMAL_SPEEDS } from '../js/config.js';
import { Game } from '../js/game.js';
import { ToolActions } from '../js/tool-actions.js';
import { wealdRewildPlan } from './weald-rewild-plan.mjs';
const THREE = await import('three');
const { Actors } = await import('../js/render3d/actors.js');
globalThis.localStorage ||= { getItem() { return null; }, setItem() {}, removeItem() {} };

const [map = 'weald', list = 'longhorn,pony,tauros'] = process.argv.slice(2);
const want = new Set(list.split(','));
const SEEDS = (process.env.SEEDS || '1987,91').split(',').map(Number), DAYS = +(process.env.DAYS || 4), SPEED = +(process.env.SPEED || 1), FPS = +(process.env.FPS || 60);
const SWING = +(process.env.SWING || 0.3), SLOT = process.env.SLOT === 'dip'; // (SLOT=dip: watch the neck's drawn dip, st.dipR, instead of the head's aim)
const out = {};
for (const seed of SEEDS) {
  Math.random = mulberry32(seed);
  let g;
  if (process.env.START === 'new') {
    g = new Game(); g.newGame(seed, undefined, undefined, map, seed >>> 0);
    if (process.env.FENCES === 'keep') { const act = new ToolActions(g, { refreshEnvironment: false }); for (const [k, x, y] of [['longhorn', 30, 55], ['pony', 90, 30]]) { const s = act.begin('intro_' + k); act.paint(s, x, y, 0); act.end(s); } }
    else wealdRewildPlan(g, ToolActions).day(5);
    for (let d = 0; d < +(process.env.YEARS || 0) * 120; d++) { g.dailyTick(); for (let k = 0; k < 10; k++) g.wildlife.update(0.1); }
  } else { g = restoredGame(map, seed); populate(g, mulberry32(seed + 1)); }
  g.speed = SPEED;
  const actors = new Actors(new THREE.Scene()), right = new THREE.Vector3(1, 0, 0), drawRandom = mulberry32(seed + 2);
  const frames = Math.round(DAYS / (SPEEDS[SPEED] / FPS)), mem = new Map();
  for (let f = 0; f < frames; f++) {
    g.update(1 / FPS);
    const sim = Math.random; Math.random = drawRandom; actors.update(g, right, f / FPS); Math.random = sim;
    for (const a of g.wildlife.agents) {
      if (!want.has(a.key)) continue;
      const st = actors.pose.get(a.id); if (!st) continue;
      const r = out[a.key] ||= { frames: 0, states: {}, dist: 0, changes: 0, short: {}, swings: 0, swingIn: {}, ids: new Set(), walk: 0, still: 0, walkHeadDown: 0 };
      r.ids.add(a.id); r.frames++;
      r.states[a.state] = (r.states[a.state] || 0) + 1;
      let m = mem.get(a.id);
      if (!m) { mem.set(a.id, m = { x: a.x, y: a.y, state: a.state, since: f, g: st.graze, dir: 0, ext: st.graze, extF: f, recent: [] }); continue; }
      if (process.env.TRACE && +process.env.TRACE === a.id && f >= +(process.env.FROM || 0) && f < +(process.env.FROM || 0) + +(process.env.FOR || 120))
        console.log(`trace f${f} ${a.state} moved=${Math.hypot(a.x - m.x, a.y - m.y).toFixed(4)} wait=${(a.wait || 0).toFixed(2)} graze=${st.graze.toFixed(2)} dip=${(st.dipR || 0).toFixed(2)} gait=${(st.gait || 0).toFixed(2)} waitFam=${!!a.waitFam} press=${(a.pressT || 0).toFixed(2)} path=${a.path?.length ?? "-"} hd=${(a.heading ?? 0).toFixed(2)} tgt=${a.path?.length ? (a.path[0] % g.world.w) + "," + (a.path[0] / g.world.w | 0) : "-"} rest=${a.restSpot ? a.restSpot.slice(1).map(v => v.toFixed(2)).join(",") : "-"} pos=${a.x.toFixed(2)},${a.y.toFixed(2)} prog=${a.moveProgress?.stalled?.toFixed?.(2) ?? "-"} thirst=${(a.thirst ?? 0).toFixed(2)} lg=${a.localGoal ? a.localGoal.map(v => v.toFixed(2)).join(",") : "-"} bank=${a.bankGoal ? a.bankGoal.x.toFixed(2) + "," + a.bankGoal.y.toFixed(2) + " c" + a.bankGoal.crowd.toFixed(3) : "-"} drinkT=${(a.drinkT || 0).toFixed(2)}`);
      const moved = Math.hypot(a.x - m.x, a.y - m.y);
      // (walking on the spot: in state walk yet under a sixth of its pace this frame; and walking with its head drawn down)
      if (a.state === 'walk') { r.walk++; if (moved < g.catalog.animals[a.sp].speed * ANIMAL_SPEEDS[SPEED] / FPS / 6) r.still++; if (st.graze > 0.5) r.walkHeadDown++; }
      r.dist += moved; m.x = a.x; m.y = a.y;
      m.recent.push(a.state); if (m.recent.length > FPS) m.recent.shift();
      if (a.state !== m.state) {
        r.changes++;
        if (f - m.since < FPS) { const n = `${m.state}`; r.short[n] = (r.short[n] || 0) + 1; (r.who ||= {})[a.id] = (r.who[a.id] || 0) + 1; }
        m.state = a.state; m.since = f;
      }
      // (a swing: the head turning back after moving over SWING one way, within a second)
      const v = SLOT ? st.dipR || 0 : st.graze, d = v - m.g; m.g = v;
      if (Math.abs(d) > 1e-4) {
        const dir = Math.sign(d);
        if (m.dir && dir !== m.dir) {
          if (Math.abs(v - m.ext) > SWING && f - m.extF < FPS) {
            r.swings++;
            // (RAPID=1: name each animal swinging three times within three seconds, and what it was doing)
            m.sw = [...(m.sw || []).filter(t => f - t < 3 * FPS), f];
            if (process.env.RAPID && m.sw.length >= 3) console.log(`rapid ${a.key}#${a.id} f${f} ${[...new Set(m.recent)].join('/')} drinkT=${(a.drinkT || 0).toFixed(2)} headUp=${a.headUp} alert=${(a.alertT || 0).toFixed(2)} graze=${st.graze.toFixed(2)} dip=${(st.dipR || 0).toFixed(2)} mode=${st.dipMode} at ${a.x.toFixed(1)},${a.y.toFixed(1)}`);
            const n = [...new Set(m.recent)].join('/'); r.swingIn[n] = (r.swingIn[n] || 0) + 1;
          }
          m.ext = v; m.extF = f;
        }
        m.dir = dir;
      }
    }
  }
}
const dayFrames = FPS / SPEEDS[SPEED];
for (const [k, r] of Object.entries(out)) {
  const animalDays = r.frames / dayFrames, minutes = r.frames / FPS / 60;
  console.log(`${k} (${r.ids.size} animals, ${animalDays.toFixed(1)} animal-days)`);
  console.log('  time in state', Object.entries(r.states).sort((a, b) => b[1] - a[1]).map(([s, n]) => `${s} ${(100 * n / r.frames).toFixed(0)}%`).join(', '));
  console.log(`  tiles walked per day ${(r.dist / animalDays).toFixed(1)}; state changes per animal-minute ${(r.changes / minutes).toFixed(1)}; under 1 s:`, JSON.stringify(r.short));
  if (process.env.WHO) console.log('  short bouts by animal', JSON.stringify(r.who));
  console.log(`  of walking frames: on the spot ${(100 * r.still / r.walk).toFixed(0)}%, head down ${(100 * r.walkHeadDown / r.walk).toFixed(0)}%`);
  console.log(`  head swings per animal-minute ${(r.swings / minutes).toFixed(2)}`, JSON.stringify(r.swingIn));
}
