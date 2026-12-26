// Pine marten drawn coming down from the crown to hunt on the ground, eating its catch, and its
// paws on the ground (decision 0068; idea batch backlog s5). A marten up in an oak block is made
// hungry with a vole (or grey) out on the ground beside it; game.update and Actors.update (with the
// trees built, as in the game) run at normal speed. Prints per-run numbers:
//   drop: the biggest drawn move in one frame while it is down, coming down or climbing back up (tiles)
//   down: the biggest drawn rise or fall in one frame then (a climb, not a drop)
//   held: frames it is on the ground (sim) but drawn holding a branch up in the tree
//   feedUp: frames it eats a catch made on the ground drawn more than 0.3 above the ground
//   catchLag: the farthest it is drawn from its real place as it makes a catch (tiles)
//   sunk / float: frames its paws are over 0.03 in the ground / its body over 0.05 above it while walking on the ground
//   raids / raidedEmpty: nests it raided, and of the jay hens' nests (nests=N) those now empty
//   node tools/marten-motion-probe.mjs [seconds=120] [prey=vole|greysquirrel] [nests=0]
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
globalThis.localStorage ||= { getItem() { return null; }, setItem() {}, removeItem() {} };
const THREE = await import('three');
const { mulberry32 } = await import('../js/rng.js');
const { Game } = await import('../js/game.js');
const { Flora } = await import('../js/render3d/flora.js');
const { Actors } = await import('../js/render3d/actors.js');
const { LEVEL, isWater } = await import('../js/config.js');
const { calendar, nestPhase } = await import('../js/sim/bird-nests.js');
const { treeTrunk } = await import('../js/sim/ground-obstacles.js');

export function martenRun({ seconds = 120, prey = 'vole', seed = 7, speed = 1, nests = 0 } = {}) {
  Math.random = mulberry32(seed);
  const game = new Game(); game.newGame(1987, 'free', 'standard', 'weald'); game.speed = 0;
  const w = game.world, cat = game.catalog;
  game.wildlife.agents = []; game.visitors.agents = []; game.residents = [];
  // a dry, land block: find one with no water within 10 tiles
  let cx = 40, cy = 40;
  for (let tries = 0; tries < 400; tries++) {
    const x = 12 + Math.floor(Math.random() * (w.w - 24)), y = 12 + Math.floor(Math.random() * (w.h - 24));
    let wet = false;
    for (let dy = -10; dy <= 10 && !wet; dy++) for (let dx = -10; dx <= 10; dx++) if (isWater(w.terrain[w.idx(x + dx, y + dy)])) { wet = true; break; }
    if (!wet) { cx = x; cy = y; break; }
  }
  for (let dy = -10; dy <= 10; dy++) for (let dx = -10; dx <= 10; dx++) { const j = w.idx(cx + dx, cy + dy); w.tree[j] = 0; w.shrub[j] = 0; w.struct[j] = -1; }
  cat.animal.pinemarten.req = () => 1; // (kept on the farm: an oak block this small holds no woodland core)
  const oak = cat.plant.oak;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -6; dx <= -2; dx++) w.setPlant(w.idx(cx + dx, cy + dy), oak, 1);
  game.refreshEnvironment(); game.wildlife.computeSuitability();
  const m = game.wildlife.spawn(cat.animal.pinemarten, cx - 4, cy, { silent: true, age: 800 });
  m.x = cx - 3.5; m.y = cy + 0.5; m.move = 'tree'; m.state = 'idle'; m.wait = 0.05; m.hunger = 20; m.thirst = 0;
  const leave = game.wildlife.leave.bind(game.wildlife);
  game.wildlife.leave = a => a === m ? undefined : leave(a); // (kept on the farm: the monthly tick would send it off)
  // (nests: jay hens sitting on cups in the oaks, eggs four days into their nest month)
  const hens = [];
  for (let n = 0; n < nests; n++) {
    const x = cx - 6 + (n * 2) % 5, y = cy - 2 + ((n * 3) % 5), i = w.idx(x, y), t = treeTrunk(w, x, y);
    const h = game.wildlife.spawn(cat.animal.jay, x, y, { silent: true, age: 800 });
    h.nest = { i, type: 'cup', start: calendar(game) - 4, x: t ? t[0] + t[2] + 0.1 : x + 0.5, y: t ? t[1] : y + 0.5, side: 0, n: 3 };
    hens.push(h);
  }
  const preys = [0, 1, 2].map(n => { const b = game.wildlife.spawn(cat.animal[prey], cx + 2 + n, cy + n - 1, { silent: true, age: 400 }); b.move = 'ground'; b.state = 'idle'; b.wait = 3; return b; });
  const scene = new THREE.Scene(), flora = new Flora(scene); flora.rebuild(game, true);
  const camera = new THREE.PerspectiveCamera(50, 1.6, .1, 500); camera.position.set(cx, 14, cy + 18); camera.lookAt(cx, 0, cy); camera.updateMatrixWorld();
  const actors = new Actors(scene, flora), right = new THREE.Vector3(1, 0, 0);
  let time = 1; actors.update(game, right, time, camera, 600); game.speed = speed;
  const out = { frames: 0, ground: 0, hunts: 0, caught: 0, catchLag: 0, drop: 0, down: 0, held: 0, feedUp: 0, feedFrames: 0, sunk: 0, float: 0, walkFrames: 0, maxSunk: 0, maxFloat: 0, drank: 0, raids: 0, raidedEmpty: 0, nests };
  let prev = null, wasHunt = false, groundCatch = false;
  const emptied = new Set(); // (hens whose nest was raided and is drawn empty: no eggs or chicks)
  const gAt = (x, y) => w.heightAt(x, y) * LEVEL;
  for (let f = 0; f < seconds * 30; f++) {
    game.update(1 / 30); time += 1 / 30;
    camera.position.set(m.x, 10, m.y + 12); camera.lookAt(m.x, 0, m.y); camera.updateMatrixWorld(); // (following it, as Watch does: off screen a pose isn't drawn)
    actors.update(game, right, time, camera, 600);
    if (!game.wildlife.ids.get(m.id)) break;
    const st = actors.pose.get(m.id);
    if (!st) continue;
    out.frames++;
    const hunting = m.state === 'hunt';
    if (hunting && !wasHunt) out.hunts++;
    if (wasHunt && m.state === 'feed') { out.catchLag = Math.max(out.catchLag, Math.hypot(st.x - m.x, st.z - m.y)); out.caught++; groundCatch = m.move === 'ground'; }
    wasHunt = hunting;
    if (m.drinkT > 0) out.drank++;
    for (const h of hens) if (h.nest?.raided != null && nestPhase(h.nest, calendar(game))?.phase === 'empty') emptied.add(h.id);
    const p = { x: st.x, y: st.y, z: st.z, ground: m.move === 'ground', sx: m.x, sy: m.y };
    if (prev && (p.ground || prev.ground || st.crossing)) { // (coming down, on the ground, and climbing back up)
      const d = Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z);
      if (process.env.DEBUG && d > 0.1) console.log(f, m.state, m.move, prev.ground, 'dy', (p.y - prev.y).toFixed(3), 'dxz', Math.hypot(p.x - prev.x, p.z - prev.z).toFixed(3), 'branch', !!st.branch, 'shift', !!st.shiftOffset, 'crossing', !!st.crossing, 'sim', m.x.toFixed(2), m.y.toFixed(2), 'simStep', Math.hypot(m.x - prev.sx, m.y - prev.sy).toFixed(3), 'leap', !!m.hunt?.leap, m.hunt?.phase, 'border?', !w.inb(Math.floor(m.x), Math.floor(m.y)));
      out.drop = Math.max(out.drop, d);
      if (p.ground || st.shiftOffset) out.down = Math.max(out.down, Math.abs(p.y - prev.y));
    }
    if (process.env.TRACE && f >= +process.env.TRACE - 40 && f <= +process.env.TRACE) console.log('T', f, m.state, m.move, 'lag', Math.hypot(st.x - m.x, st.z - m.y).toFixed(3), 'y', st.y.toFixed(3), 'g', gAt(m.x, m.y).toFixed(3), 'branch', !!st.branch, 'shift', !!st.shiftOffset, m.drinkT > 0 ? 'drink' : '', m.waterTrip ? 'trip' : '');
    prev = p;
    if (m.move === 'ground') {
      out.ground++;
      if (st.branch) out.held++;
      if (m.state === 'feed' && groundCatch) { out.feedFrames++; if (st.y - gAt(st.x, st.z) > 0.3) out.feedUp++; }
      if (!st.branch && !st.shiftOffset && !m.hunt?.leap && (m.state === 'walk' || m.state === 'hunt' || m.state === 'approach')) {
        out.walkFrames++;
        const L = (st.foot || .5) * .32, c = Math.cos(st.yaw), s = Math.sin(st.yaw), pt = st.slope || 0;
        // (coming down a trunk it is drawn behind its real place: measure the ground under the drawn body)
        const [px, pz] = st.trunkRun ? [st.x, st.z] : [m.x, m.y];
        const at = f2 => gAt(px + c * f2 * Math.cos(pt), pz - s * f2 * Math.cos(pt)) - (st.y + (st.fold || 0) + Math.sin(pt) * f2);
        const deep = Math.max(at(L), at(-L));
        if (deep > .03) out.sunk++;
        out.maxSunk = Math.max(out.maxSunk, deep);
        const above = -Math.max(at(L), at(-L));
        if (above > .05) out.float++;
        out.maxFloat = Math.max(out.maxFloat, above);
      }
    }
  }
  out.raids = game.wildlife.raids || 0;
  out.raidedEmpty = emptied.size;
  return out;
}

if (import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href) {
  const [secs = 120, prey = 'vole', nests = 0] = process.argv.slice(2);
  for (const seed of [7, 11, 23]) {
    const r = martenRun({ seconds: +secs, prey, seed, nests: +nests });
    console.log(`seed ${seed} ${prey}: ${JSON.stringify(Object.fromEntries(Object.entries(r).map(([k, v]) => [k, +(+v).toFixed(3)])))}`);
  }
  process.exit(0);
}
