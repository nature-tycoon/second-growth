// Howlers roar at dawn (model-pass-2 s9, render3d/howler-roar.js), drawing only: the roaring hours by
// the drawn sun, the roar only while sitting on a branch with its grips, a cue from the howler
// recording, the head slot's packing (on a branch -1 says gripping, a roar rides below it: animal-pools.js),
// and the open mouth in the tongue slot on the howlers' close-up only, shrunk to its centre (aExt).
// node tools/howler-roar-check.mjs
import { register } from 'node:module';
import { readFileSync } from 'node:fs';
register('./three-loader.mjs', import.meta.url);
const { buildSpecies } = await import('../js/render3d/animals/animal-model.js');
const { createAnimals } = await import('../js/data/animals.js');
const { trait } = await import('../js/data/animal-kinds.js');
const { dawnRoarShare, roarPose, cueRoar } = await import('../js/render3d/howler-roar.js');

let fails = 0, n = 0;
const ok = (cond, msg) => { n++; if (!cond) { fails++; console.log('FAIL', msg); } };
const defs = async map => { const l = createAnimals((await import(`../js/data/animals-${map}.js`)).default, map); return l.animals || l; };
const amazon = await defs('amazon'), chin = await defs('chinandega'), sumatra = await defs('sumatra');
const howlers = [amazon.find(d => d.key === 'howler'), chin.find(d => d.key === 'congo')];
const others = [amazon.find(d => d.key === 'spider'), chin.find(d => d.key === 'capuchin'), sumatra.find(d => d.key === 'langur'), sumatra.find(d => d.key === 'macaque')];

// the hours: round sunrise (todU 0), never by day or night, nothing with the day cycle off
ok(dawnRoarShare(0.02) === 1 && dawnRoarShare(0.985) > 0.5, 'roars at and just after sunrise');
for (const u of [0.2, 0.5, 0.85, 0.92]) ok(dawnRoarShare(u) === 0, `no dawn roar at todU ${u}`);
ok(dawnRoarShare(null) === 0, 'no roar with the day cycle off');

// the trait: both howlers, no other monkey
for (const d of howlers) ok(trait(d, 'dawnRoar') === true, `${d.key} has dawnRoar`);
for (const d of others) ok(!trait(d, 'dawnRoar'), `${d.key} has no dawnRoar`);

// the pose: sitting on a branch it roars at dawn; walking, off its grips or by day it doesn't
const rec = (over = {}) => ({ a: { id: 3 }, def: howlers[0], st: { branch: {}, gait: 0 }, k: 1, grips: [1], moving: false, ...over });
const run = (c, u, frames = 40) => { for (let i = 0; i < frames; i++) roarPose(c, { todU: u }, 0); return c.roar || 0; };
ok(run(rec(), 0.02) > 0.9, 'sitting on a branch at sunrise: roars');
ok(run(rec(), 0.5) === 0, 'midday: silent');
ok(run(rec({ moving: true }), 0.02) === 0, 'walking: no roar');
ok(run(rec({ grips: null }), 0.02) === 0, 'not gripping a branch: no roar');
ok(run(rec({ def: others[0] }), 0.02) === 0, 'a spider monkey never roars');
cueRoar(8);
ok(run(rec(), 0.5) > 0.9, 'the howler recording plays: roars with it at any hour');

// the head slot's packing and the shader reading it
const pools = readFileSync(new URL('../js/render3d/animals/animal-pools.js', import.meta.url), 'utf8');
ok(/grips \? Math\.min\(-1, graze\) : graze/.test(pools), 'animal-pools packs a roar below the grip flag');
const mat = readFileSync(new URL('../js/render3d/animals/animal-material.js', import.meta.url), 'utf8');
ok(/float roar = clamp\(-g - 1\.0, 0\.0, 1\.0\);/.test(mat) && /p = aExt \+ \(p - aExt\) \* roar/.test(mat), 'the shader opens the mouth from aExt by the roar');

// the mouth: in the tongue slot, on the howlers' close-up only, every point's aExt at one centre
const TONGUE = 9;
const tongue = geo => { const p = geo.attributes.aPart, e = geo.attributes.aExt, out = []; for (let i = 0; i < p.count; i++) if (Math.round(p.getX(i)) === TONGUE) out.push([e.getX(i), e.getY(i), e.getZ(i)]); return out; };
for (const d of howlers) {
  const close = tongue(buildSpecies(d, { close: true }).geo), far = tongue(buildSpecies(d).geo);
  ok(close.length > 0, `${d.key} close-up has its roaring mouth`);
  ok(far.length === 0, `${d.key} usual model has no mouth (costs nothing)`);
  const spread = Math.max(...close.map(p => Math.hypot(p[0] - close[0][0], p[1] - close[0][1], p[2] - close[0][2])));
  ok(spread < 1e-3, `${d.key} mouth shrinks to one centre (spread ${spread.toExponential(1)})`);
}
for (const d of others) ok(tongue(buildSpecies(d, { close: true }).geo).length === 0, `${d.key} has no mouth part`);

console.log(fails ? `howler-roar-check: ${fails} of ${n} failed` : `howler-roar-check: ${n} passed`);
process.exit(fails ? 1 : 0);
