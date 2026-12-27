// In what order do the paws land? A walking mammal lands each hind foot, then the fore foot on the same
// side about a fifth of the cycle later (lateral sequence); at a trot diagonal pairs land together.
// Read from the production vertex shader for every ground species whose legs plant on the ground.
// node tools/footfall-order-browser-check.mjs [--print] [--json=file]
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register } from 'node:module';
import { openBrowser } from './browser-session.mjs';
import { readFeet, soles, vertexProbe } from './read-feet.mjs';
register('./three-loader.mjs', import.meta.url);
const { buildSpecies, faunaMaterial } = await import('../js/render3d/fauna.js');
const { createAnimals } = await import('../js/data/animals.js');

const print = process.argv.includes('--print'), json = process.argv.find(a => a.startsWith('--json='))?.slice(7);
const MAPS = ['amazon', 'atlanta', 'chinandega', 'pnw', 'serengeti', 'sumatra', 'weald'];
const STEPS = 200, GAITS = [];
for (let g = 0.6; g < 1.355; g += 0.025) GAITS.push(+g.toFixed(3));
const wrap = t => ((t % 1) + 1) % 1, near = t => wrap(t + 0.5) - 0.5; // (a part of the cycle; the short way round)

const browser = await openBrowser({ label: 'footfall-order' });
const rows = [];
try {
  const seen = new Set();
  for (const map of MAPS) for (const def of createAnimals((await import(`../js/data/animals-${map}.js`)).default, map).animals) {
    if (def.move !== 'ground' && def.move !== 'semi') continue;
    const { geo, motion: mo } = buildSpecies(def), shape = JSON.stringify(def.sprite);
    const parts = new Set(geo.attributes.aPart.array);
    if (seen.has(shape) || ![1, 2, 3, 4].every(p => parts.has(p)) || mo.bird || mo.primate) { geo.dispose(); continue; }
    seen.add(shape);
    // (legs with a movement of their own: listed, not held to the shared walk's order)
    const own = mo.elk ? 'elk rig' : mo.rabbitSkin ? 'hop' : mo.townsendSkin ? 'vole' : mo.frogSkin ? 'frog or newt' : mo.sprawl ? 'sprawl' : mo.otterReady ? 'otter' : !mo.stride ? 'old swing' : null;
    const row = { map, key: def.key, kind: def.sprite.kind, legs: own || (mo.cougarSkin ? 'prowl, run clip' : mo.coyoteSkin ? 'shared + coyote' : mo.raccoonSkin ? 'shared + raccoon' : mo.bearReady ? 'bear' : mo.prowl ? 'prowl' : mo.felineWalk ? 'shared + feline' : 'shared') };
    rows.push(row);
    if (own) { geo.dispose(); continue; }
    const { mat, source, uniforms } = vertexProbe(faunaMaterial(mo)), { feet, skin } = soles(geo), samples = [];
    for (const g of GAITS) for (let i = 0; i < STEPS; i++) for (const f of feet) samples.push([...f, 2 * Math.PI * i / STEPS, g, 0, 0, ...skin[f[0] - 1]]);
    const xy = await browser.evaluate('(' + readFeet + ')(' + JSON.stringify({ source, uniforms, samples }) + ')');
    // (a paw lands where it reaches farthest forward: from there it travels back with the ground)
    row.landings = GAITS.map((g, k) => feet.map((_, leg) => {
      let best = 0, at = i => xy[2 * ((k * STEPS + i) * 4 + leg)];
      for (let i = 1; i < STEPS; i++) if (at(i) > at(best)) best = i;
      return best / STEPS;
    }));
    // (how close a hind paw comes to the fore paw on its side, in body lengths, at a walk)
    const w = GAITS.indexOf(1);
    row.room = Math.min(...[0, 1].flatMap(s => Array.from({ length: STEPS }, (_, i) => xy[2 * ((w * STEPS + i) * 4 + s)] - xy[2 * ((w * STEPS + i) * 4 + s + 2)]))) / def.sprite.len;
    geo.dispose(); mat.dispose();
  }
} finally { await browser.close(); }

const wrong = [];
for (const r of rows) {
  if (!r.landings) continue;
  const lead = g => { const [fl, fr, bl, br] = r.landings[GAITS.indexOf(g)]; return [wrap(fl - bl), wrap(fr - br)]; }; // hind foot to the fore foot on its side
  const [fl, fr, bl, br] = r.landings[GAITS.indexOf(1)];
  r.order = [['LH', bl], ['LF', fl], ['RH', br], ['RF', fr]].map(([n, t]) => [n, wrap(t - bl + 0.02)]).sort((a, b) => a[1] - b[1]).map(a => a[0]).join(' ');
  r.slow = lead(0.6); r.walk = lead(1); r.fast = lead(1.35);
  r.jump = Math.max(...r.landings.slice(1).flatMap((l, k) => l.map((t, leg) => Math.abs(near(t - r.landings[k][leg])))));
  const bad = [];
  if (r.order !== 'LH LF RH RF') bad.push(`lands ${r.order}`);
  if (![...r.slow, ...r.walk].every(t => t > 0.15 && t < 0.3)) bad.push(`fore foot ${r.walk.map(t => t.toFixed(2))} after the hind`);
  if (r.legs !== 'shared + coyote' && r.legs !== 'prowl, run clip' && !r.fast.every(t => Math.abs(t - 0.5) < 0.03)) bad.push('no trot'); // (they gallop)
  if (r.legs !== 'bear' && r.room < 0) bad.push(`hind paw passes the fore paw on its side by ${(-r.room).toFixed(2)} of its length`); // (the sculpted bear oversteps, its returning paw swung round: approved)
  if (r.legs !== 'prowl, run clip' && r.jump > 0.12) bad.push(`landing jumps ${r.jump.toFixed(2)} of a cycle as it speeds up`);
  if (bad.length) wrong.push(`${r.map}/${r.key}: ${bad.join(', ')}`);
}
if (print) for (const r of rows) console.log(`${(r.map + '/' + r.key).padEnd(28)} ${r.kind.padEnd(12)} ${r.legs.padEnd(17)}${r.landings ? ` ${r.order}  hind to same-side fore: slow ${r.slow[0].toFixed(2)} walk ${r.walk[0].toFixed(2)} fast ${r.fast[0].toFixed(2)}  jump ${r.jump.toFixed(2)}  room ${r.room.toFixed(2)}` : ''}`);
if (json) fs.writeFileSync(json, JSON.stringify(rows));
const walkers = rows.filter(r => r.landings);
console.log(`${walkers.length} planted walkers, ${rows.length - walkers.length} with legs of their own`);
assert.ok(walkers.length > 25, 'the shared walk still reaches its species');
assert.deepEqual(wrong, [], 'each hind foot lands before the fore foot on its side');
