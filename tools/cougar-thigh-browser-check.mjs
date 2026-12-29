// Track the skin itself across each haunch. A fixed-length leg can still pull a crease across the flank (0077).
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { openBrowser } from './browser-session.mjs';
import { readFeet, vertexProbe } from './read-feet.mjs';
register('./three-loader.mjs', import.meta.url);
const { buildSpecies, faunaMaterial } = await import('../js/render3d/fauna.js');
const { createAnimals } = await import('../js/data/animals.js');
const def = createAnimals((await import('../js/data/animals-pnw.js')).default, 'pnw').animals.find(d => d.key === 'cougar');
const browser = await openBrowser({ label: 'cougar-thigh' });
try {
  for (const close of [true, false]) {
    const { geo, motion } = buildSpecies(def, { close }), mat = faunaMaterial(motion);
    const { position, aPart, aPivot, aExt } = geo.attributes;
    const points = Array.from({length: position.count}, (_, i) => [position.getX(i), position.getY(i), position.getZ(i)].map(v => v * 343 / motion.len));
    for (const side of [1, -1]) {
      const ids = points.flatMap(([x, y, z], i) => x > -112 && x < -22 && y > 115 && y < 190 && z * side > 28 ? [i] : []);
      const local = new Map(ids.map((id, k) => [id, k])), edges = [];
      for (let i = 0; i < geo.index.count; i++) {
        const a = geo.index.getX(i), b = geo.index.getX(i % 3 === 2 ? i - 2 : i + 1);
        if (a >= b || !local.has(a) || !local.has(b)) continue;
        const rest = Math.hypot(...points[a].map((v, k) => v - points[b][k]));
        if (rest > 1) edges.push([local.get(a), local.get(b), rest]);
      }
      const samples = Array.from({length: 24}, (_, t) => ids.map(i => [aPart.getX(i), ...[aPivot, position, aExt].flatMap(attr => [attr.getX(i), attr.getY(i), attr.getZ(i)]), t * Math.PI / 12, 1, 0, 0])).flat();
      const probe = async axes => {
        const { source, uniforms } = vertexProbe(mat, axes);
        return browser.evaluate('(' + readFeet + ')(' + JSON.stringify({ source, uniforms, samples }) + ')');
      };
      const xy = await probe('xy'), xz = await probe('xz');
      const spans = Array.from({length: 24}, (_, t) => edges.map(([a, b, rest]) => {
        const i = 2 * (t * ids.length + a), j = 2 * (t * ids.length + b);
        return Math.hypot(xy[i] - xy[j], xy[i + 1] - xy[j + 1], xz[i + 1] - xz[j + 1]) * 343 / motion.len / rest;
      }));
      // Bound widespread pulling and bunching, allowing isolated short edges at the fold.
      assert.ok(edges.length > 100 && spans.flat().every(Number.isFinite));
      const quantile = (fn, q) => edges.map((_, i) => fn(...spans.map(s => s[i])))
        .sort((a, b) => a - b)[Math.floor(q * edges.length)];
      const low = quantile(Math.min, 0.05), high = quantile(Math.max, 0.95);
      const label = [close ? 'close' : 'detail', side > 0 ? 'left' : 'right'].join(' ');
      console.log(label, edges.length, 'edges', low.toFixed(3), high.toFixed(3));
      assert.ok(low > 0.48 && high < 1.56, label + ' thigh skin folds or stretches excessively');
    }
    geo.dispose();
    mat.dispose();
  }
} finally { await browser.close(); }
