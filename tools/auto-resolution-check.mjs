// Renderer.autoResolution, the view's own resolution steps (scene.js): driven on a stub with a fake
// clock, so no WebGL is needed. Frames arrive in whole screen refreshes (60 Hz here, held to 30), so
// the measured rate jumps 30 -> 20 -> 15: one 15% step down often can't show a gain on its own. The
// descent is judged as a whole, down to the floor, before it is taken back
// (docs/posthog-review-2026-12.md: on slow laptops and Chromebooks the first step was undone and
// the resolution never moved again).
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const { Renderer } = await import('../js/render3d/scene.js');

let checks = 0;
function check(name, fn) { fn(); checks++; console.log('PASS ' + name); }

let clock = 0;
performance.now = () => clock;

function renderer({ baseDpr = 1 } = {}) {
  const r = Object.create(Renderer.prototype);
  Object.assign(r, {
    autoRes: true, baseDpr, resScale: 1, dpr: baseDpr, resWin: null, roomFor: 0, resStart: null, peakFps: 0,
    resTried: null, resNoGain: false, slowN: 0, resCeil: null, shadowsDropped: false,
    sun: { castShadow: true }, gl: { setPixelRatio() {} }, steps: [],
  });
  r.resize = () => r.steps.push(+r.resScale.toFixed(3));
  return r;
}
const REFRESH = 1000 / 60, CAP = 1000 / 30;
// plays `seconds` of frames: each takes `cpu` ms plus `gpu` ms scaled by the share of pixels drawn,
// rounded up to a whole refresh and never shorter than the cap; `hitch` ms more on the frame after
// a resolution change (buffers reallocated)
function play(r, seconds, { cpu, gpu, hitch = 0 }) {
  const end = clock + seconds * 1000;
  let seen = r.steps.length;
  while (clock < end) {
    const px = r.resScale ** 2;
    let ms = Math.max(CAP, Math.ceil((cpu + gpu * px) / REFRESH - 1e-9) * REFRESH);
    if (r.steps.length > seen) { ms += hitch; seen = r.steps.length; }
    clock += ms;
    r.autoResolution();
  }
}

// lowered, holding 30, and no longer changing (no cycling between a slow and a smooth scale)
function settled(r, load) {
  assert.ok(r.resScale < 0.9, `resolution ${r.resScale.toFixed(2)} should have stayed lowered (steps ${r.steps})`);
  assert.ok(load.cpu + load.gpu * r.resScale ** 2 <= CAP, `holds 30 at ${r.resScale.toFixed(2)}`);
  const n = r.steps.length;
  play(r, 60, load);
  assert.equal(r.steps.length, n, `still changing: ${r.steps}`);
}
check('pixel-bound chip whose first step crosses no refresh: keeps stepping down and stays there', () => {
  // 12 + 30 = 42 ms -> 50 (20 fps); 0.85: 33.7 -> 50 (no gain yet); 0.72: 27.6 -> 33 (30 fps)
  const r = renderer();
  play(r, 90, { cpu: 12, gpu: 30 });
  settled(r, { cpu: 12, gpu: 30 });
  assert.equal(r.resNoGain, false);
  assert.equal(r.sun.castShadow, true, 'shadows kept: fewer pixels was enough');
});
check('same, with a long frame right after each resize: not mistaken for no gain', () => {
  const r = renderer();
  play(r, 90, { cpu: 12, gpu: 30, hitch: 400 });
  settled(r, { cpu: 12, gpu: 30, hitch: 400 });
});
check('processor-bound computer: fewer pixels never helps, so it goes back to full and drops shadows', () => {
  const r = renderer();
  play(r, 120, { cpu: 60, gpu: 4 });
  assert.equal(r.resScale, 1, `back to full resolution (steps ${r.steps})`);
  assert.equal(r.resNoGain, true);
  assert.equal(r.sun.castShadow, false);
  assert.ok(Math.min(...r.steps) < 0.75, 'tried down to the floor before giving up');
});
check('a 1.5x laptop goes below one pixel a point only to its floor (0.7 / 1.5)', () => {
  const r = renderer({ baseDpr: 1.5 });
  play(r, 120, { cpu: 10, gpu: 60 });
  assert.ok(r.resScale >= 0.7 / 1.5 - 1e-6 && r.resScale < 0.7, `resolution ${r.resScale.toFixed(2)}`);
});
check('keeping up at 30: resolution untouched', () => {
  const r = renderer();
  play(r, 90, { cpu: 8, gpu: 12 });
  assert.deepEqual(r.steps, []);
});
check('after a slow spell ends, climbs back to full resolution', () => {
  const r = renderer();
  play(r, 60, { cpu: 12, gpu: 30 });
  assert.ok(r.resScale < 0.9);
  play(r, 120, { cpu: 6, gpu: 8 });
  assert.equal(r.resScale, 1, `climbed back (steps ${r.steps})`);
});
console.log(`auto-resolution-check: ${checks} passed`);
