// How clear water is drawn (js/render3d/living-water.js, decision 0075): its two layers stay on one mesh and in
// order through land edits, its ripples run downstream, silt and each map's water colour reach the shader, and
// the quality settings switch what they should. The look itself: tools/water-review.html.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) }) };
const THREE = await import('three');
const { Terrain } = await import('../js/render3d/terrain.js');
const { rippleTexture } = await import('../js/render3d/living-water.js');
const { ToolActions } = await import('../js/tool-actions.js');
const { restoredGame } = await import('./map-audit-fixtures.mjs');
const { T } = await import('../js/config.js');

const atlas = { tex: null, uv: {}, slot: {} };
for (let s = 0; s < 4; s++) { atlas.uv[T.PASTURE + '|' + s + '|0'] = [0, 0, 1, 1]; atlas.slot[T.PASTURE + '|' + s + '|0'] = 0; }
const g = restoredGame('pnw'), scene = new THREE.Scene(), t = new Terrain(scene, atlas);
t.setWorld(g.world, g.border); t.updateSurface(g);

const layers = () => {
  const beds = scene.children.filter(m => m.material === t.bedMat), tops = scene.children.filter(m => m.material === t.waterMat);
  assert.equal(beds.length, 1, 'one bed layer'); assert.equal(tops.length, 1, 'one surface');
  assert.equal(beds[0].geometry, tops[0].geometry, 'both layers share the water\'s mesh');
  // the ground, then the bed layer, then everything that stands or swims in the water (order 0), then the surface
  assert.ok(t.mesh.renderOrder < beds[0].renderOrder && beds[0].renderOrder < 0 && tops[0].renderOrder > 0, 'drawn in order');
  assert.ok(!t.bedMat.transparent && t.waterMat.transparent, 'the bed layer is drawn among the solid things, before fish and lily pads');
};
layers();
const w = g.world, dry = i => [...Array(9)].every((_, k) => { const x = i % w.w + k % 3 - 1, y = (i / w.w | 0) + (k / 3 | 0) - 1; return x > 5 && y > 5 && x < w.w - 6 && y < w.h - 6 && [T.PASTURE, T.SOIL].includes(w.terrain[w.idx(x, y)]); });
g.money = 1e6; const tools = new ToolActions(g);
const at = [...Array(w.n).keys()].find(dry), count = () => t.water.geometry.attributes.position.count, before = count();
tools.apply('pond', [-1, 0, 1].flatMap(y => [-1, 0, 1].map(x => at + y * w.w + x)));
g.refreshEnvironment(); t.refreshWater?.(); t.buildWater();
assert.notEqual(count(), before, 'a pond dug'); layers();
t.wc = null; t.buildWater(); layers();
console.log('PASS two layers, one mesh, in order, after an edit and a whole rebuild');

// the shaders, as three.js would be given them
const chunks = ['beginnormal_vertex', 'begin_vertex', 'project_vertex'], frag = ['color_fragment', 'normal_fragment_begin', 'lights_fragment_end', 'opaque_fragment'];
const inc = a => ['common', ...a].map(c => `#include <${c}>`).join('\n');
const sh = { uniforms: {}, vertexShader: inc(chunks), fragmentShader: inc(frag) };
t.waterMat.onBeforeCompile(sh, {});
for (const [name, src] of [['bed', t.bedMat.fragmentShader], ['surface', sh.fragmentShader]]) {
  // a ripple read at p - move * (time in its cycle) travels along +move, downstream
  assert.ok(/\(p - move \* \(a - 0\.5\)\)/.test(src) && /\(p - move \* \(b - 0\.5\)\)/.test(src), `${name}: ripples run downstream`);
  // the current times the clock grows without end, and a current that differs from place to place then shears the
  // pattern to threads after some minutes of play: only cycles may carry it
  assert.ok(!/(vFlow|move|speed)\s*\*\s*uTime|uTime\s*\*\s*(vFlow|move|speed)/.test(src), `${name}: no pattern sheared by time played`);
  assert.ok(/murkOf\(\)/.test(src) && /vQual/.test(src), `${name}: silt hides the bed and clears with the banks`);
  for (const [open, close] of ['{}', '()']) assert.equal(src.split(open).length, src.split(close).length, `${name}: ${open}${close} balanced`);
}
assert.ok(/color\.rgb/.test(t.bedMat.vertexShader) && /vColor/.test(sh.fragmentShader), 'each map\'s own water colour tints both layers');
for (const u of ['uTime', 'uRipple', 'uNoiseW', 'uRain']) assert.ok(sh.uniforms[u], `surface has ${u}`);
for (const u of ['uTime', 'uRipple', 'uNoiseW', 'uSunny', 'uMelt', 'uMistOn']) assert.ok(t.bedMat.uniforms[u], `bed layer has ${u}`);
assert.equal(t.bedMat.uniforms.uTime, t.time); assert.equal(t.bedMat.uniforms.uSunny, t.sunny);
console.log('PASS current, silt and map colour reach both layers');

const flags = () => [t.waterMat, t.bedMat].map(m => [!!m.defines?.WATER_FAST, !!m.defines?.LIGHT_DETAIL]);
t.setFast(true); assert.deepEqual(flags(), [[true, false], [true, false]], 'Fast');
t.setFast(true, true); assert.deepEqual(flags(), [[true, true], [true, true]], 'Light');
t.setFast(false); assert.deepEqual(flags(), [[false, false], [false, false]], 'High');
console.log('PASS Fast and Light draw simpler water, and High comes back');

// the ripples tile without a seam and lean no way on average (a lean would tint the whole sheet)
const { data, width: N } = rippleTexture().image; let sx = 0, sy = 0, seam = 0, inside = 0;
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  const o = (y * N + x) * 4; sx += data[o] - 127.5; sy += data[o + 1] - 127.5;
  const step = Math.abs(data[o] - data[(y * N + (x + 1) % N) * 4]); if (x === N - 1) seam += step / N; else inside += step / (N * (N - 1));
}
assert.ok(Math.abs(sx) / N / N < 2 && Math.abs(sy) / N / N < 2, 'ripples lean no way'); assert.ok(seam < inside * 1.6, `no seam (${seam.toFixed(1)} against ${inside.toFixed(1)})`);
console.log('PASS ripple texture tiles');
