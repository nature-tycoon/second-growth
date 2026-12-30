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
const dryIn = (w, i) => (i => [...Array(9)].every((_, k) => { const x = i % w.w + k % 3 - 1, y = (i / w.w | 0) + (k / 3 | 0) - 1; return x > 5 && y > 5 && x < w.w - 6 && y < w.h - 6 && [T.PASTURE, T.SOIL].includes(w.terrain[w.idx(x, y)]); }))(i), w = g.world, dry = i => dryIn(w, i);
g.money = 1e6; const tools = new ToolActions(g);
const at = [...Array(w.n).keys()].find(dry), count = () => t.water.geometry.attributes.position.count, before = count();
tools.apply('pond', [-1, 0, 1].flatMap(y => [-1, 0, 1].map(x => at + y * w.w + x)));
g.refreshEnvironment(); t.refreshWater?.(); t.buildWater();
assert.notEqual(count(), before, 'a pond dug'); layers();
t.wc = null; t.buildWater(); layers();
console.log('PASS two layers, one mesh, in order, after an edit and a whole rebuild');

// a new game or a loaded farm takes the last land's water away whole: its bed layer, left behind, stained the new
// land with the old one's shores (a dark, hard-edged shape beside PNW's creek)
const g2 = restoredGame('weald');
for (const at of [g2, g, g2, g]) { t.setWorld(at.world, at.border); layers(); }
console.log('PASS one land\'s water at a time');

// marsh water is marsh alone (aMarsh): not a pond, a creek, or the pasture a beaver's pond has flooded
{
  const g = restoredGame('pnw'), w = g.world, scene = new THREE.Scene(), t = new Terrain(scene, atlas), act = new ToolActions(g); g.money = 1e6;
  const spots = [...Array(w.n).keys()].filter(i => dryIn(w, i)), marsh = spots[0], pond = spots.find(i => Math.abs(i % w.w - marsh % w.w) > 8);
  const square = i => [-1, 0, 1].flatMap(y => [-1, 0, 1].map(x => i + y * w.w + x));
  act.apply('marsh', square(marsh)); act.apply('pond', square(pond)); // (a dug pond's outer corners are marsh: its middle isn't)
  const c = [...Array(w.n).keys()].filter(i => w.terrain[i] === T.CREEK && i % w.w > 9 && i % w.w < w.w - 9 && i / w.w > 9 && i / w.w < w.h - 9);
  g.wildlife.buildDam(c[c.length >> 1], 1); g.weather = 'rain'; for (let d = 0; d < 30; d++) g.water.step(g);
  g.refreshEnvironment(); w.hv++; t.setWorld(w, g.border);
  const { pos, m } = { pos: t.water.geometry.attributes.position, m: t.water.geometry.attributes.aMarsh };
  const over = i => { const x = i % w.w + 0.5, y = Math.floor(i / w.w) + 0.5, out = []; for (let v = 0; v < m.count; v++) if (Math.abs(pos.getX(v) - x) < 0.51 && Math.abs(pos.getZ(v) - y) < 0.51) out.push(m.getX(v)); return out; };
  const all = (i, want, what) => { const got = over(i); assert.ok(got.length && got.every(v => v === want), `${what}: aMarsh ${want} (${got.slice(0, 4)})`); };
  all(marsh, 1, 'marsh'); assert.ok(Math.max(...over(pond)) <= 0.25, 'pond'); all(c[2], 0, 'creek');
  const wet = i => t.wc.wet[(Math.floor(i / w.w) - t.Y0) * t.TW + i % w.w - t.X0]; // (land the water stands on, not the bank it is drawn up to)
  const flooded = [...Array(w.n).keys()].filter(i => wet(i) && ![T.CREEK, T.POND, T.MARSH, T.RIVER].includes(w.terrain[i]));
  assert.ok(flooded.length, 'the dam floods some land');
  const by = [-2, -1, 0, 1, 2], near = i => by.some(y => by.some(x => w.terrain[i + y * w.w + x] === T.MARSH));
  for (const i of flooded.filter(i => !near(i))) all(i, 0, 'flooded land');
  console.log(`PASS marsh water on marsh alone (${flooded.length} tiles of flooded land without it)`);
}

// the shaders, as three.js would be given them
const chunks = ['beginnormal_vertex', 'begin_vertex', 'project_vertex'], frag = ['color_fragment', 'normal_fragment_begin', 'lights_fragment_end', 'opaque_fragment'];
const inc = a => ['common', ...a].map(c => `#include <${c}>`).join('\n');
const sh = { uniforms: {}, vertexShader: inc(chunks), fragmentShader: inc(frag) };
t.waterMat.onBeforeCompile(sh, {});
for (const [name, src] of [['bed', t.bedMat.fragmentShader], ['surface', sh.fragmentShader]]) {
  const bank = src.match(/float shoreDepth\(\) \{[\s\S]*?return d;\s*\}/)?.[0];
  assert.ok(bank && bank.includes('texture2D(uNoiseW, vWXZ') && !bank.includes('uTime'), name + ': the bank stays fixed as ripples travel');
  assert.ok(bank.includes('min(d * 0.86, inset)'), name + ': the shallow fringe stays connected');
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
// Moonlight keeps the bed's depth tint and veil. Only the sunlight web goes dark.
const bed = t.bedMat.fragmentShader;
const sunGate = bed.indexOf('if (uSunny > 0.0)');
assert.ok(bed.indexOf('vec3 through = exp(') >= 0 && bed.indexOf('vec3 through = exp(') < sunGate);
assert.ok(sunGate < bed.indexOf('g = riding(') && sunGate < bed.indexOf('float c1 = texture2D(uRipple'));
assert.match(bed, /through \*= mix[^;]+;\s*}\s*#endif[^]*gl_FragColor =/, 'bed tint stays outside the sunlight branch');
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
