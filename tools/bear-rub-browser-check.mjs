// The black bear rubbing its back on a trunk (js/render3d/animals/bear-rub.js), read back from the production vertex
// shader on all three skins: its hind paws stay planted, its back meets the bark without going in, nothing sinks into
// the ground, and it rises without a jump. node tools/bear-rub-browser-check.mjs
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { openBrowser } from './browser-session.mjs';
import { readFeet, vertexProbe } from './read-feet.mjs';
register('./three-loader.mjs', import.meta.url);
const { buildSpecies, faunaMaterial } = await import('../js/render3d/fauna.js');
const { createAnimals } = await import('../js/data/animals.js');
const { adultAnimalScale } = await import('../js/render3d/animal-scale.js');
const { rearSlot, RUB_BACK } = await import('../js/render3d/animals/bear-rub.js');
const def = createAnimals((await import('../js/data/animals-pnw.js')).default, 'pnw').animals.find(d => d.key === 'bear');
const sc = adultAnimalScale(def.sprite), bark = -RUB_BACK * def.sprite.len, PHASES = 16, RISE = 24;
assert.equal(rearSlot(0), 0, 'on all fours the pose is off');
const browser = await openBrowser({ label: 'bear-rub' });
try {
  for (const [name, opts] of [['usual', {}], ['close', { close: true }], ['far', { far: true }]]) {
    const { geo, motion } = buildSpecies(def, opts), mat = faunaMaterial(motion), { source, uniforms } = vertexProbe(mat);
    const { position: p, aPart, aPivot, aExt } = geo.attributes, len = def.sprite.len;
    const all = []; for (let i = 0; i < p.count; i += opts.close ? 2 : 1) all.push(i);
    const run = async (ids, frames) => { // (frames: [up, phase]; back come [x, y] per frame per vertex, in tiles)
      const samples = frames.flatMap(([up, ph]) => ids.map(i => [aPart.getX(i), aPivot.getX(i), aPivot.getY(i), aPivot.getZ(i), p.getX(i), p.getY(i), p.getZ(i), aExt.getX(i), aExt.getY(i), aExt.getZ(i), ph, 0, rearSlot(up), 0]));
      const xy = await browser.evaluate('(' + readFeet + ')(' + JSON.stringify({ source, uniforms, samples }) + ')');
      return frames.map((_, f) => ids.map((_, k) => [xy[2 * (f * ids.length + k)] * sc, xy[2 * (f * ids.length + k) + 1] * sc]));
    };
    const rub = await run(all, Array.from({ length: PHASES }, (_, k) => [1, k / PHASES * 2 * Math.PI]));
    const reach = head => rub.map(f => Math.min(...f.filter((v, k) => v[1] > 0.35 && (aPart.getX(all[k]) === 8) === head).map(v => v[0])) - bark * sc);
    const gaps = reach(false), skull = reach(true); // (the back above the trunk's flare, and the head and ears: + short of the bark)
    const low = Math.min(...rub.flat().map(v => v[1])), tall = Math.max(...rub.flat().map(v => v[1]));
    const soles = all.filter(i => p.getY(i) < len * 0.03 && p.getX(i) < -len * 0.3);
    const rise = await run(soles, [[0, 0], ...Array.from({ length: RISE }, (_, k) => [(k + 1) / RISE, 1]), ...Array.from({ length: PHASES }, (_, k) => [1, k / PHASES * 2 * Math.PI])]);
    const slide = Math.max(...rise.flatMap(f => f.map((v, k) => Math.hypot(v[0] - rise[0][k][0], v[1] - rise[0][k][1]))));
    const up = await run(all, Array.from({ length: RISE + 1 }, (_, k) => [k / RISE, 0])); // (one phase: the rise alone)
    const jump = Math.max(...up.slice(1).flatMap((f, n) => f.map((v, k) => Math.hypot(v[0] - up[n][k][0], v[1] - up[n][k][1]))));
    console.log(name.padEnd(6), `back to bark ${Math.min(...gaps).toFixed(4)}..${Math.max(...gaps).toFixed(4)}  head ${Math.min(...skull).toFixed(4)}..${Math.max(...skull).toFixed(4)}  paws slide ${slide.toFixed(4)}  lowest ${low.toFixed(4)}  stands ${tall.toFixed(2)}  largest step in the rise ${jump.toFixed(3)} (tiles)`);
    assert.ok(Math.min(...gaps) > -0.02 && Math.max(...gaps) < 0.02, `${name}: its back stays within 0.02 tiles of the bark`);
    assert.ok(Math.min(...skull) > -0.02, `${name}: its head and ears stay out of the trunk`);
    assert.ok(slide < 0.02, `${name}: its hind paws stay planted`);
    assert.ok(low > -0.01, `${name}: nothing sinks into the ground`);
    assert.ok(jump < 0.08, `${name}: it rises smoothly`);
    geo.dispose(); mat.dispose();
  }
  browser.assertHealthy();
} finally { await browser.close(); }
console.log('bear rub check passed');
