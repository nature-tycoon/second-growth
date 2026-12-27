// node tools/run-cadence-probe.mjs [species,...]   (no species: every ground mammal of 40 kg and up)
// How a large runner's gallop reads in real seconds, at normal speed and at watch pace: ground speed in
// body lengths a second, stride length, strides a second, beside a real animal's rate for its weight
// (Heglund & Taylor 1988: about 4.44 * kg^-0.156 strides a second at a gallop's preferred speed).
// Runs the drawing's own leg clock (actors-ground.js gait) over a straight, level track at 60 frames a
// second: a fresh flight (1.9 times the walk) and a tired one (1.3). Browser checks cover foot slide.
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const { buildSpecies } = await import('../js/render3d/fauna.js');
const { gait } = await import('../js/render3d/actors-ground.js');
const { adultAnimalScale } = await import('../js/render3d/animal-scale.js');
const { maleLook } = await import('../js/data/animals.js');
const { ANIMAL_SPEEDS } = await import('../js/config.js');
const { Game } = await import('../js/game.js');

export function runCadence(def, { speed = 1, run = 1.9, tired = false } = {}) {
  const { geo, motion: mo } = buildSpecies(def), sc = adultAnimalScale(def.sprite), fps = 60;
  geo.computeBoundingBox();
  const length = (geo.boundingBox.max.x - geo.boundingBox.min.x) * sc, game = { speed };
  const dt = ANIMAL_SPEEDS[speed] / fps, dx = def.speed * run * (tired ? 1.3 / run : 1) * dt;
  const a = { run, phase: 0, x: 0, y: 0, state: 'flee' }, st = { gait: 0, fly: 0, legClock: 0, legPhase: 0 };
  let from = 0;
  for (let f = 0; f < fps * 8; f++) {
    if (f === fps * 4) from = st.legPhase;
    a.phase += dt * 6 * Math.min(2.6, run) * (def.sprite.beat ?? 1); a.x += dx;
    gait({ a, st, game, def, mo, sc, dx, dz: 0, moving: true, k: 6 / fps, frameDt: 1 / fps });
  }
  geo.dispose();
  const strides = (st.legPhase - from) / (2 * Math.PI) / 4, tiles = dx * fps;
  return { length, speed: tiles / length, stride: tiles / strides / length, strides, gait: st.gait, real: 4.44 * (def.kg || 100) ** -0.156 };
}

if (import.meta.url === `file://${encodeURI(process.argv[1])}`) {
  const want = process.argv[2]?.split(','), seen = new Set();
  console.log('species          kg   real/s | pace    flight  bodies/s  stride(bodies)  strides/s  of real');
  for (const map of process.env.MAPS_ONLY?.split(',') || ['pnw', 'serengeti', 'sumatra', 'amazon', 'chinandega', 'atlanta', 'weald']) {
    let g;
    try { g = new Game(); g.newGame(1987, 'free', 'standard', map); } catch { continue; }
    for (const base of g.catalog.animals) {
      if (seen.has(base.key) || (want ? !want.includes(base.key) : base.move !== 'ground' || !((base.kg ?? 0) >= 40))) continue;
      seen.add(base.key);
      for (const def of want ? [base, maleLook(base)] : [base]) for (const [name, speed] of [['normal', 1], ['watch', 4]]) for (const tired of [false, true]) {
        const r = runCadence(def, { speed, tired });
        console.log(`${(base.key + (def === base ? '' : ' male')).padEnd(15)} ${String(base.kg ?? '?').padStart(4)}   ${r.real.toFixed(2)}  | ${name.padEnd(7)} ${tired ? 'tired' : 'fresh'}   ${r.speed.toFixed(2)}      ${r.stride.toFixed(2)}            ${r.strides.toFixed(2)}       ${(r.strides / r.real).toFixed(2)}`);
      }
    }
  }
}
