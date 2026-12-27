// Do the sculpted meat-eaters' legs keep their length as they walk? Follows the middle of each leg's skin from the
// ankle to the elbow or knee through the production vertex shader: slid to the paw's place, as they once were, the
// legs ran from 0.68 to 1.25 of their length and looked like rubber (decision 0077).
// node tools/leg-length-browser-check.mjs
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { openBrowser } from './browser-session.mjs';
import { readFeet, vertexProbe } from './read-feet.mjs';
register('./three-loader.mjs', import.meta.url);
const { buildSpecies, faunaMaterial } = await import('../js/render3d/fauna.js');
const { createAnimals } = await import('../js/data/animals.js');

const TOP = { bear: 0.32, coyote: 0.5, bobcat: 0.42, cougar: 0.34 }; // (the elbow's height, of the body's length)
const BANDS = 5, STEPS = 24, LOW = 0.8, HIGH = 1.2;
const animals = createAnimals((await import('../js/data/animals-pnw.js')).default, 'pnw').animals, wrong = [];
const length = q => q.slice(1).reduce((s, v, i) => s + Math.hypot(v[0] - q[i][0], v[1] - q[i][1]), 0);
const browser = await openBrowser({ label: 'leg-length' });
try {
  for (const [key, high] of Object.entries(TOP)) {
    const def = animals.find(d => d.key === key), { geo, motion } = buildSpecies(def), mat = faunaMaterial(motion);
    const { source, uniforms } = vertexProbe(mat), { position: p, aPart, aPivot, aExt } = geo.attributes, top = high * def.sprite.len, row = [];
    for (const part of [1, 2, 3, 4]) {
      const bands = Array.from({ length: BANDS + 1 }, (_, k) => {
        const y = top * (0.12 + 0.88 * k / BANDS), near = [];
        for (let i = 0; i < p.count; i++) if (aPart.getX(i) === part && Math.abs(p.getY(i) - y) < top * 0.07) near.push(i);
        near.sort((a, b) => p.getX(a) - p.getX(b));
        return near.filter((_, i) => i % Math.ceil(near.length / 14) === 0);
      });
      assert.ok(bands.every(b => b.length > 2), `${key}: skin all the way up leg ${part}`);
      const samples = [];
      for (let t = 0; t < STEPS; t++) for (const i of bands.flat()) samples.push([part, aPivot.getX(i), aPivot.getY(i), aPivot.getZ(i),
        p.getX(i), p.getY(i), p.getZ(i), aExt.getX(i), aExt.getY(i), aExt.getZ(i), t / STEPS * 2 * Math.PI, 1, 0, 0]);
      const xy = await browser.evaluate('(' + readFeet + ')(' + JSON.stringify({ source, uniforms, samples }) + ')');
      const mean = (b, at) => [0, 1].map(axis => b.reduce((s, i, j) => s + at(i, j, axis), 0) / b.length);
      const rest = length(bands.map(b => mean(b, (i, _, axis) => axis ? p.getY(i) : p.getX(i))));
      let from = 0;
      const spans = Array.from({ length: STEPS }, () => length(bands.map(b => { const m = mean(b, (_, j, axis) => xy[2 * (from + j) + axis]); from += b.length; return m; })) / rest);
      row.push([Math.min(...spans), Math.max(...spans)]);
    }
    console.log(key.padEnd(8), row.map((r, i) => `${['FL', 'FR', 'BL', 'BR'][i]} ${r.map(v => v.toFixed(2)).join('..')}`).join('   '));
    if (!row.every(([a, b]) => a > LOW && b < HIGH)) wrong.push(key);
    geo.dispose(); mat.dispose();
  }
} finally { await browser.close(); }
assert.deepEqual(wrong, [], `legs stay between ${LOW} and ${HIGH} of their length`);
