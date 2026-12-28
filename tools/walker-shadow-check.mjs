// Shadows of walking animals (decision 0074): shaped like the body, lying on the ground they stand on.
// Node has no canvas for the atlas, so the silhouette is stubbed; the quads themselves are the real ones.
//   node tools/walker-shadow-check.mjs
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
import { restoredGame } from './map-audit-fixtures.mjs';
const THREE = await import('three');
const { Actors } = await import('../js/render3d/actors.js');
const { finishAnimal } = await import('../js/render3d/actors-common.js');
const { LEVEL } = await import('../js/config.js');

for (const map of ['pnw', 'serengeti', 'sumatra']) {
  const g = restoredGame(map, 11), w = g.world, wl = g.wildlife, actors = new Actors(new THREE.Scene()), sil = actors.silhouettes;
  // One stride of steady simulation travel must become a plant, a leap and another plant.
  if (map === 'pnw') for (const key of ['treefrog', 'redlegged']) {
    const def = Object.values(g.catalog.animals).find(d => d.key === key), mo = actors.fauna.motion(def);
    const sc = 0.01, stride = mo.stride * sc, yaw = Math.PI / 2, slope = 0.2;
    const F = { m: new THREE.Matrix4(), add() {}, height: () => 1 };
    let drawn;
    const capture = (...args) => { drawn = args; };
    const st = { yaw, slope, gait: 1, fly: 0 };
    function sample(u, shaped = true) {
      drawn = null;
      sil.shape = () => shaped ? {} : null;
      sil.add = (_, ...args) => capture(...args);
      finishAnimal(actors, { game: g, F, def, mo, st, sc, a: { x: 2, y: 3 }, k: 1, ax: 2, az: 3 - u * stride * Math.cos(slope),
        ground: u * stride * Math.sin(slope), y: 0, phase: u * 2 * Math.PI, branchYaw: 0, shadow: capture });
      return drawn;
    }
    for (const [u, travel] of [[0, .07], [.29, .07], [.57, .57], [.85, 1.07], [1, 1.07]]) {
      for (const shaped of [true, false]) {
        const [x, y, z] = sample(u, shaped);
        assert.ok(Math.abs(x - 2) < 1e-7 && Math.abs(y - travel * stride * Math.sin(slope)) < 1e-7 &&
          Math.abs(z - 3 + travel * stride * Math.cos(slope)) < 1e-7, key + ' shadow slipped at ' + u);
      }
    }
    st.turnQ = 0.8;
    assert.ok(sample(.29)[3] < yaw && sample(.85)[3] > yaw, key + ' shadow should turn with the leap');
    st.gait = 0;
    assert.deepEqual(sample(0).slice(0, 4), [2, 0, 3, yaw]);
  }
  const asked = new Set(), quads = [], cell = { rest: null, wings: false }, at = (x, y) => w.heightAt(x, y) * LEVEL;
  sil.shape = (F, def) => { asked.add(def.key); return cell; };
  sil.add = (c, x, y, z, yaw, sc, fly, beat, shade, slope = 0, cross = 0) => { if (!fly) quads.push([x, y, z, yaw, slope, cross]); };
  for (let k = 0; k < 400; k++) { wl.update(0.036); quads.length = 0; actors.update(g, new THREE.Vector3(1, 0, 0), k * 0.036); }
  const seen = new Set(), walkers = [];
  for (const a of wl.agents) {
    const def = g.catalog.animals[a.sp], st = actors.pose.get(a.id), mo = st && actors.fauna.motion(def);
    if (!st || st.visible === false || def.move !== 'ground') continue;
    seen.add(def.key);
    if (mo.slither || mo.primate) assert.ok(!asked.has(def.key), `${map} ${def.key}: a snake or primate keeps the disc`);
    else if (!st.swimming && !st.branch) { assert.ok(asked.has(def.key), `${map} ${def.key}: no body-shaped shadow`); walkers.push(st); }
  }
  assert.ok(walkers.length >= 10, `${map}: only ${walkers.length} walkers drawn`);
  // Across the slope, the tilt must follow the ground: compare each flank with the ground there.
  let flat = 0, tilted = 0;
  for (const st of walkers) {
    const r = st.foot * 0.16, x = Math.sin(st.yaw) * r, z = Math.cos(st.yaw) * r, rise = at(st.x + x, st.z + z) - at(st.x - x, st.z - z);
    flat += Math.abs(rise); tilted += Math.abs(rise - 2 * r * Math.tan(st.cross));
  }
  assert.ok(tilted < flat * 0.5, `${map}: shadows don't lean with the ground across them (${tilted.toFixed(3)} off, ${flat.toFixed(3)} untilted)`);
  console.log(`${map}: ${walkers.length} walkers of ${seen.size} kinds shaped; off the ground across the body ${(tilted / walkers.length).toFixed(4)} (level: ${(flat / walkers.length).toFixed(4)})`);
}
// The real quad: turned, then tilted nose up and right side up.
const { AnimalShadows } = await import('../js/render3d/animal-shadows.js');
const s = Object.create(AnimalShadows.prototype), m = new THREE.Matrix4();
Object.assign(s, { m: new THREE.Matrix4(), q: new THREE.Quaternion(), tilt: new THREE.Quaternion(), v: new THREE.Vector3(), s: new THREE.Vector3(), o: new THREE.Vector3(),
  xAxis: new THREE.Vector3(1, 0, 0), yAxis: new THREE.Vector3(0, 1, 0), zAxis: new THREE.Vector3(0, 0, 1), count: 0, cap: 9, cell: { array: new Float32Array(27) }, mesh: { setMatrixAt: (k, v) => m.copy(v) } });
s.add({ rest: { u: 0, v: 0, cx: 0, size: 1 }, wings: false }, 0, 0, 0, 0.7, 1, 0, 0, 1, 0.3, 0.2);
assert.ok(new THREE.Vector3(.5, 0, 0).applyMatrix4(m).y > 0.1, 'nose up with the slope');
assert.ok(new THREE.Vector3(0, 0, .5).applyMatrix4(m).y > 0.08, 'right side up with the cross slope');
console.log('walker shadow check passed');
process.exit(0);
