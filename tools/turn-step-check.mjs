// node tools/turn-step-check.mjs [--report] [--by] [maps...]   (--report prints the whole table and never fails; --by adds the animals)
// Does an animal on its feet step round as it turns, or does its body swivel on still legs (decision 0025,
// "Turning with the feet")? A peopled landscape through the real frame loop (as motion-sweep-check), at normal
// speed and watch pace. Each frame, for every animal standing or walking on its feet, how far the body turned
// and how much of that turn its drawn steps carried (st.legPhase or its step clock, st.gait, st.turnQ: stride.js).
//   still    share of all turning done with the legs standing still (gait under STILL)
//   uncarried  share of all turning the planted feet were dragged through instead of stepping
//   slide    how far a foot was dragged by turning, in body lengths for each quarter turn
// Turns count by what it is doing: standing (idle, feeding, drinking), grazing (standing, head down), setting off
// (the first SET_OFF seconds of a walk), walking, running. The real shader's soles: turn-step-browser-check.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
import { pathToFileURL } from 'node:url';
const THREE = await import('three');
const { Actors } = await import('../js/render3d/actors.js');
const { isWater } = await import('../js/config.js');
const { trait } = await import('../js/data/animal-kinds.js');
const { mulberry32 } = await import('../js/rng.js');
const { restoredGame } = await import('./map-audit-fixtures.mjs');
const { populate } = await import('./animal-steering-check.mjs');
const { stepShare } = await import('../js/render3d/stride.js').then(m => m.turnShare ? { stepShare: m.turnShare } : { stepShare: () => 0 });

// The most of its turning a kind of walker may do on still legs, and uncarried by its steps. A dash or a chase
// turns quicker than its steps wholly carry. Under LEAST circles turned is too few to judge.
const LIMITS = { still: 0.2, dragged: 0.15, running: 0.45 }, LEAST = 0.4;
const STILL = 0.12, SET_OFF = 1, FPS = 60, MIN_RATE = 0.1; // (radians a second: slower is the easing's tail)
const wrap = d => d - Math.round(d / (Math.PI * 2)) * Math.PI * 2;
// How it is built, for the table: which part of the shader moves its legs.
export const walkerType = (def, mo) => mo.elk ? 'baked deer and elk' : mo.bearReady || mo.prowlWalk ? 'rolling walk' : mo.rabbitSkin ? 'planted hop' : mo.frogSkin ? 'frog, newt'
  : mo.birdSkin || def.move === 'fly' || !mo.stride && ['ostrich', 'hornbill'].includes(def.sprite.kind) ? (trait(def, 'hops') ? 'hopping bird' : 'walking bird')
  : mo.sprawl ? 'sprawler' : mo.stride ? 'planted quadruped' : 'swinging legs';

export function turning(map, { seed = 1987, speed = 1, seconds = 40 } = {}) {
  Math.random = mulberry32(seed);
  const g = restoredGame(map, seed), wl = g.wildlife, cat = g.catalog;
  populate(g, mulberry32(seed + 1));
  g.speed = speed;
  const actors = new Actors(new THREE.Scene()), right = new THREE.Vector3(1, 0, 0), drawRandom = mulberry32(seed + 2);
  const last = new Map(), out = {};
  for (let f = 0; f < seconds * FPS; f++) {
    g.update(1 / FPS);
    const sim = Math.random; Math.random = drawRandom; actors.update(g, right, f / FPS); Math.random = sim;
    for (const a of wl.viewAgents) {
      const st = actors.pose.get(a.id), def = cat.animals[a.sp];
      if (!st || st.visible === false || a.state === 'dormant') { last.delete(a.id); continue; }
      const p = last.get(a.id), mo = actors.fauna.motion(def);
      const since = p && (a.state === 'walk') === p.walk ? p.since + 1 / FPS : 0;
      last.set(a.id, { yaw: st.yaw, walk: a.state === 'walk', since });
      // (not afloat, on a trunk or at a nest: a beaver, a duck or a woodpecker there has no foot on the ground)
      const tx = Math.floor(a.x), ty = Math.floor(a.y), wet = !g.world.inb(tx, ty) || isWater(g.world.terrain[g.world.idx(tx, ty)]);
      const onFeet = !wet && !def.reef && def.move !== 'swim' && !mo.slither && !mo.primate && !mo.canopyFeet && !st.swimming && !a.flying && !(a.alt > 0.05) && !(st.fly > 0.05) && !(st.lieF > 0) && !a.passing && !['nest', 'trunk'].includes(a.bird?.kind)
        && (def.move !== 'tree' || a.move === 'ground') && !(def.move === 'fly' && st.y > a.groundY) && !(a.hunt?.leap);
      if (!p || !onFeet || f < FPS) continue;
      const yaw = wrap(st.yaw - p.yaw), turn = Math.abs(yaw);
      if (turn * FPS < MIN_RATE) continue;
      // (a turn on the spot counts whole, by where its head was as it began: a startled grazer's first frame, its feet not
      // yet moving, went down as grazing and the steps that followed as standing)
      const spot = p.spot || (st.graze > 0.5 ? 'grazing' : 'standing');
      const doing = a.run > 1 || a.state === 'flee' ? 'running' : a.state === 'walk' || a.state === 'approach' ? (since < SET_OFF ? 'setting off' : 'walking') : spot;
      if (doing === spot) last.get(a.id).spot = spot;
      const row = ((out[walkerType(def, mo)] ||= {})[doing] ||= { turn: 0, still: 0, dragged: 0, slide: 0, fast: 0, by: {} });
      const carried = Math.min(1, stepShare(st, yaw)), drag = turn * (1 - carried);
      row.turn += turn; row.dragged += drag; row.slide += drag * 0.32; row.fast = Math.max(row.fast, turn * FPS);
      if (st.gait < STILL) { row.still += turn; row.by[a.key] = (row.by[a.key] || 0) + turn; }
    }
  }
  return out;
}

export function merge(runs) {
  const all = {};
  for (const r of runs) for (const [type, by] of Object.entries(r)) for (const [doing, v] of Object.entries(by)) {
    const t = (all[type] ||= {})[doing] ||= { turn: 0, still: 0, dragged: 0, slide: 0, fast: 0, by: {} };
    for (const k of ['turn', 'still', 'dragged', 'slide']) t[k] += v[k];
    t.fast = Math.max(t.fast, v.fast);
    for (const [k, n] of Object.entries(v.by)) t.by[k] = (t.by[k] || 0) + n;
  }
  return all;
}

// One animal driven by hand: a bird's wings must not count as its steps, and a pause or a doze must not snap or freeze its feet.
export async function handDriven() {
  const [{ Game }, { buildSpecies }, { gait }, { turnBody }] = await Promise.all(['game.js', 'render3d/fauna.js', 'render3d/actors-ground.js', 'render3d/actors-common.js'].map(p => import('../js/' + p)));
  const game = new Game(); game.newGame(1987, 'free', 'standard', 'pnw');
  const run = (key, frames, each) => {
    game.speed = 1;
    const def = game.catalog.animal[key], mo = buildSpecies(def).motion, a = { id: 1, state: 'idle', move: def.move === 'fly' ? 'fly' : 'ground', run: 0, phase: 0, x: 0, y: 0, heading: 0 }, st = { yaw: 0, gait: 0, fly: 0, px: 0, py: 0, wing: 0 };
    const c = { game, a, def, st, mo, sc: 0.02, k: 6 / FPS, frameDt: 1 / FPS, time: 0, flying: false, swimming: false, afloat: false, cling: null, perchSite: null, snagTop: null, moving: false };
    for (let f = 0; f < frames; f++) { each(f, a, st); a.phase += 0.05; turnBody(c); gait(c); }
    return st;
  };
  const wading = wing => run('heron', 90, (f, a, st) => { a.state = 'walk'; a.heading += 1 / FPS; a.x += 0.3 / FPS * Math.cos(a.heading); a.y += 0.3 / FPS * Math.sin(a.heading); st.wing += wing / FPS; }).turnQ;
  const slow = wading(3), quick = wading(18);
  assert.ok(Math.abs(slow) > 0.05 && Math.abs(slow - quick) < 0.02, `a walking heron's turning step goes by its feet, not its wingbeat (${slow.toFixed(2)}, ${quick.toFixed(2)})`);
  let jump = 0, was = 0;
  run('deer', 80, (f, a, st) => { a.heading = 1.6; if (f === 25) game.speed = 0; if (f > 25 && st.gait > 0.02) jump = Math.max(jump, Math.abs(st.turnQ - was)); was = st.turnQ; });
  assert.ok(Math.abs(was) > 0.5 && jump < 0.05, `paused mid-turn, a deer's feet stay where they were (turnQ jumped ${jump.toFixed(2)})`);
  // The head goes first, the way the body is turning, and is straight again once it has turned (animals/turn-bend.js).
  const leads = [];
  run('elk', 180, (f, a, st) => { a.heading = -1.6; leads.push([st.lead || 0, st.yaw]); });
  assert.ok(leads[8][0] > 0.15 && leads[8][1] < 0.1, `an elk's head leads its turn (${leads[8].map(v => v.toFixed(2))})`);
  assert.ok(Math.max(...leads.map(l => l[0])) < 0.6 && Math.abs(leads.at(-1)[0]) < 0.02, 'its head comes straight as its body arrives');
  const { packTurn } = await import('../js/render3d/animals/turn-bend.js');
  for (const lead of [-0.55, 0, 0.3]) for (const q of [-0.999, 0, 0.7]) { const w = Math.fround(packTurn(q, lead)), four = Math.floor(w / 4 + 0.5); assert.ok(Math.abs(w - 4 * four - q) < 1e-3 && Math.abs(four / 200 - lead) < 0.003, 'the lead and the turn share one number'); }
  const dozing = run('deer', 120, (f, a, st) => { a.heading = 1.6; if (f > 20) st.cock = 1; });
  assert.ok(dozing.gait < 0.05, `dozing off mid-turn, a deer puts its feet down (gait ${dozing.gait.toFixed(2)})`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), maps = args.filter(a => !a.startsWith('--')), report = args.includes('--report') || args.includes('--by'), bad = [];
  let judged = 0;
  for (const speed of [1, 4]) {
    const all = merge((maps.length ? maps : ['pnw', 'serengeti']).map(m => turning(m, { speed })));
    for (const [type, by] of Object.entries(all)) for (const [doing, v] of Object.entries(by)) {
      if (v.turn < LEAST * 2 * Math.PI) continue;
      judged++;
      const still = v.still / v.turn, dragged = v.dragged / v.turn;
      if (still > LIMITS.still || dragged > (doing === 'running' ? LIMITS.running : LIMITS.dragged)) bad.push(`${type}, ${doing}, ${speed === 4 ? 'watch pace' : 'normal speed'}: ${(100 * still).toFixed(0)}% on still legs, ${(100 * dragged).toFixed(0)}% uncarried (${Object.keys(v.by).slice(0, 5).join(', ')})`);
    }
    if (!report) continue;
    console.log(`\n${speed === 4 ? 'watch pace' : 'normal speed'}`.padEnd(25) + 'doing'.padEnd(13) + 'turned (circles)  on still legs  uncarried  slide/quarter turn  fastest deg/s');
    for (const [type, by] of Object.entries(all).sort()) for (const [doing, v] of Object.entries(by).sort())
      console.log(type.padEnd(24) + doing.padEnd(13) + (v.turn / 6.283).toFixed(1).padStart(10) + `${(100 * v.still / v.turn).toFixed(0)}%`.padStart(18) + `${(100 * v.dragged / v.turn).toFixed(0)}%`.padStart(11) + (v.slide / v.turn * Math.PI / 2).toFixed(2).padStart(15) + (v.fast * 57.3).toFixed(0).padStart(15)
        + (args.includes('--by') ? '  ' + Object.entries(v.by).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, n]) => `${k} ${(n / 6.283).toFixed(1)}`).join(', ') : ''));
  }
  for (const line of bad) console.log('FAIL ' + line);
  if (!report) {
    await handDriven();
    assert.ok(judged > 15, `enough turning to judge (${judged} rows)`);
    assert.equal(bad.length, 0, 'animals step round as they turn, rather than swivel on still legs');
    console.log(`turn-step: ${judged} kinds of turn, all stepped round`);
  }
}
