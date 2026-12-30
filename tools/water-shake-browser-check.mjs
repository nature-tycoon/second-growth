// The shake read back from the production vertex shader, on all three skins of all four animals: paws planted, no seam
// opens, no skin stretched thin, nothing pushed into the ground, and nothing moves when it starts or ends.
// nice -n 15 node tools/water-shake-browser-check.mjs
import { openBrowser } from './browser-session.mjs';
import { shakeSlot } from '../js/render3d/animals/water-shake.js';
const fails = [], ok = (v, m) => { if (!v) fails.push(m); };
const browser = await openBrowser({ label: 'water-shake' });
try {
  await browser.navigate('/tools/water-shake.html?t=0');
  await browser.waitFor('document.body.dataset.ready === "1"', 'the four animals', 60000);
  const N = 96, slots = [0, ...Array.from({ length: N + 1 }, (_, k) => shakeSlot(k / N, 7, 1))], ends = [0, shakeSlot(0, 7, 1), shakeSlot(1, 7, 1)];
  for (const key of ['bear', 'coyote', 'otter', 'raccoon']) for (const model of ['usual', 'close', 'far']) {
    const r = await browser.evaluate(`measure('${key}', '${model}', ${JSON.stringify(slots)})`), still = await browser.evaluate(`measure('${key}', '${model}', ${JSON.stringify(ends)})`);
    console.log(`${key} ${model}`.padEnd(16), `${r.n} points, paws ${r.paws} slide ${r.slide.toFixed(4)}, farthest ${r.moved.toFixed(2)}, seams open ${r.seam.toFixed(5)}, stretch ${(r.stretch * 100).toFixed(0)}% at ${r.where}, lowest ${r.low.toFixed(4)}, ends ${still.moved.toFixed(4)} (body lengths)`);
    ok(r.paws > 20, `${key} ${model}: found its paws`);
    ok(r.moved > 0.08, `${key} ${model}: it shakes`);
    ok(r.slide < 0.004, `${key} ${model}: its paws stay planted`);
    ok(r.seam < 0.0005, `${key} ${model}: no seam opens`);
    ok(r.stretch < 0.35, `${key} ${model}: its skin isn't stretched`);
    ok(r.low > -0.012, `${key} ${model}: nothing goes into the ground`);
    ok(still.moved < 0.001, `${key} ${model}: it starts and ends at rest`);
  }
  browser.assertHealthy();
} finally { await browser.close(); }
if (fails.length) { console.log('FAIL\n  ' + fails.join('\n  ')); process.exit(1); }
console.log('water shake shader check passed');
