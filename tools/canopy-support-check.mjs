// node tools/canopy-support-check.mjs
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const THREE = await import('three');
const { Flora, floraVersion } = await import('../js/render3d/flora.js');
const { Actors } = await import('../js/render3d/actors.js');
const { focus } = await import('../js/render3d/focus.js');
const { canopyTile } = await import('../js/render3d/canopy-support.js');
const { PLANTS, PLANT } = await import('../js/data/plants.js');
const { Renderer } = await import('../js/render3d/scene.js');
const { canopyFixture } = await import('./canopy-support-fixture.mjs');
const right = new THREE.Vector3(1, 0, 0);
let checks = 0;
function check(name, fn) { fn(); checks++; console.log(`PASS ${name}`); }
function setup(map = 'amazon', key = 'howler', growth = 1, fast = false) {
  const f = canopyFixture(map, key, growth), scene = new THREE.Scene();
  const flora = new Flora(scene); flora.setLight(fast); flora.setZoom(.8); flora.rebuild(f.game, true);
  const actors = new Actors(scene, flora); actors.update(f.game, right, 1);
  return { ...f, flora, actors };
}
function dispose({ flora, actors }) {
  for (const p of flora.pools.values()) for (const s of p.subs.values()) s.dispose();
  for (const p of flora.canopyPools.values()) p.dispose();
  const geos = new Set();
  for (const v of flora.geos.values()) for (const g of [v, ...Object.values(v), ...Object.values(v.lo || {}), ...Object.values(v.mid || {})]) if (g?.isBufferGeometry) geos.add(g);
  for (const geo of geos) geo.dispose();
  for (const m of [flora.foliage, flora.shrubs, flora.grass, flora.tallGrass, flora.bark, flora.small, flora.contact, flora.canopyBark, flora.canopyCrown]) m.dispose();
  for (const p of actors.fauna.species.values()) { p.geo.dispose(); p.mat.dispose(); p.mesh.dispose(); }
  actors.shadows.dispose(); actors.shadowGeo.dispose(); actors.shadowMat.dispose(); actors.ring.geometry.dispose(); actors.ring.material.dispose();
}
check('Squirrels approach on foot, climb the visible bark and descend headfirst', () => {
  for (const [map, key] of [['pnw', 'squirrel'], ['atlanta', 'graysquirrel']]) {
    const f = canopyFixture(map, key), { game, a } = f;
    const scene = new THREE.Scene(), flora = new Flora(scene);
    flora.setZoom(1.2); flora.rebuild(game, true);
    const actors = new Actors(scene, flora);
    game.speed = 1;
    let frame = 0;
    const draw = () => { actors.update(game, right, 1 + frame++ / 60); return actors.pose.get(a.id); };
    a.move = 'ground';
    const st = draw();
    for (const up of [true, false]) {
      a.move = up ? 'tree' : 'ground';
      let holds = 0;
      for (let i = 0; i < 500; i++) {
        const phase = st.drawPhase;
        draw();
        if (!st.trunkRun) break;
        const { from, to, r0, r1 } = st.trunkRun.anchor.site.trunks[0];
        const t = (st.y - from.y) / (to.y - from.y);
        if (t < .22 || t > .55) continue;
        const radius = (r0 + (r1 - r0) * t) / 1.25;
        assert.ok(Math.abs(Math.hypot(st.x - from.x, st.z - from.z) - radius) < .014, map + ' bark contact');
        assert.ok(actors.fauna.m.elements[1] * (up ? 1 : -1) > st.sc * .94, map + ' upright');
        assert.ok(st.drawPhase > phase && st.gait > .8, map + ' stepping while sim is still');
        if (++holds === 4) {
          const before = [st.x, st.y, st.z, st.yaw, st.drawPhase];
          game.speed = 0; draw(); game.speed = 1;
          assert.deepEqual([st.x, st.y, st.z, st.yaw, st.drawPhase], before);
        }
      }
      assert.ok(holds > 5 && !st.trunkRun, map + ' completed climb');
      if (up) assert.ok(st.branchPoint);
      else assert.ok(Math.abs(st.y) < .001);
    }
    dispose({ actors, flora });
  }
});
check('All canopy primates, sloths and squirrels acquire real wood footing across growth and graphics settings', () => {
  for (const [map, key] of [['amazon', 'howler'], ['amazon', 'spider'], ['amazon', 'sloth'], ['chinandega', 'congo'], ['chinandega', 'capuchin'], ['sumatra', 'orangutan'], ['sumatra', 'siamang'], ['sumatra', 'langur'], ['atlanta', 'graysquirrel'], ['atlanta', 'flyingsquirrel'], ['pnw', 'squirrel']])
    for (const growth of [.55, 1]) for (const fast of [false, true]) {
      const f = setup(map, key, growth, fast), { a, actors, flora, game } = f;
      const st = actors.pose.get(a.id), anchor = st.branch, motion = actors.fauna.species.values().next().value.motion;
      assert.ok(anchor, `${map}/${key}: real branch`);
      assert.ok(Math.hypot(st.x - a.x, st.z - a.y) < .9, `${map}/${key}: stays in its crown`);
      const hold = new THREE.Vector3(motion.gripX || 0, motion.supportY, motion.gripZ || 0).applyMatrix4(actors.fauna.m);
      assert.ok(hold.distanceTo(anchor.point) < 1e-6, `${map}/${key}: feet/hand stay attached while tilted`);
      assert.equal(flora.canopyVisible.size, 1);
      assert.equal([...flora.treeSites.values()].filter(s => s.matrix).length, 1, 'unoccupied trees defer support preparation');
      const site = flora.treeSites.get(game.world.idx(40, 32));
      assert.equal(anchor.site, site); assert.equal(flora.canopyPools.get(site.geo).geo, site.geo);
      assert.deepEqual([a.x, a.y, a.state], [40.68, 32.44, 'idle']);
      const before = new THREE.Vector3(st.x, st.y, st.z), version = floraVersion.n;
      for (let k = 0; k < 20; k++) actors.update(game, right, 1 + k / 60);
      assert.ok(before.distanceTo(new THREE.Vector3(st.x, st.y, st.z)) < 1e-6, `${map}/${key}: stable at rest`);
      assert.equal(floraVersion.n, version, 'unchanged occupied trees do not invalidate shadow caches');
      dispose(f);
    }
});
check('Occupied wood remains opaque through both global transparency and selected-animal reveal', () => {
  const f = setup(); f.flora.setFade(true); focus.uFocusAmt.value = 1;
  assert.equal(f.flora.foliage.opacity, .28); assert.equal(f.flora.canopyBark.opacity, 1);
  assert.equal(f.flora.canopyBark.transparent, false); assert.equal(f.flora.canopyBark.depthWrite, true);
  const shader = { uniforms: {}, vertexShader: '', fragmentShader: '' };
  f.flora.canopyBark.onBeforeCompile(shader);
  assert.equal(shader.uniforms.uFocus, undefined);
  f.flora.setFade(false); assert.equal(f.flora.foliage.opacity, 1); focus.uFocusAmt.value = 0; dispose(f);
});
check('Monkeys on palms retain a solid leafy crown through tree transparency and animal reveal', () => {
  for (const [map, key, plant] of [['amazon', 'howler', 'acai'], ['amazon', 'spider', 'buriti'], ['sumatra', 'langur', 'oilpalm']]) for (const fast of [false, true]) {
    const f = setup(map, key, 1, fast), { game, flora, actors, a } = f;
    for (const x of [40, 41]) game.world.setPlant(game.world.idx(x, 32), PLANT[plant], 1);
    flora.rebuild(game, true); actors.pose.clear(); actors.update(game, right, 1);
    const site = actors.pose.get(a.id).branch.site, crown = flora.canopyPools.get(site.crown.geo), wood = flora.canopyPools.get(site.geo);
    assert.equal(crown.mesh.count, 1, `${plant}: occupied crown is rendered`);
    assert.deepEqual([...crown.mesh.instanceMatrix.array.slice(0, 16)], [...wood.mesh.instanceMatrix.array.slice(0, 16)], 'leaves share the supporting trunk transform');
    flora.setFade(true); focus.uFocusAmt.value = 1;
    assert.equal(crown.mat.opacity, 1); assert.equal(crown.mat.transparent, false); assert.equal(crown.mat.depthWrite, true);
    const shader = { uniforms: {}, vertexShader: '#include <project_vertex>', fragmentShader: '#include <clipping_planes_fragment>\n#include <dithering_fragment>' };
    crown.mat.onBeforeCompile(shader);
    assert.equal(shader.uniforms.uFocusFoot, focus.uFocusFoot);
    assert.ok(shader.fragmentShader.includes('keep = vFocusW.y <= uFocusFoot + 0.02 && dot(fd, uCamUp) < uFocusBottom;'), 'reveal retains supporting leaves only below the animal on screen');
    assert.ok(shader.fragmentShader.includes('if (!keep && along > uFocusBack && rim < dither) discard'), 'higher leaves still reveal the animal');
    assert.notEqual(crown.mat.customProgramCacheKey(), flora.foliage.customProgramCacheKey(), 'support crown compiles its own reveal shader');
    focus.uFocusAmt.value = 0; dispose(f);
  }
});
check('Boundary hysteresis keeps the current tree until a climber reaches the next crown', () => {
  const f = setup(), { a, actors, game, flora } = f;
  const old = actors.pose.get(a.id).branch.site;
  a.x = 41.03; a.state = 'walk'; actors.update(game, right, 1.1);
  assert.equal(actors.pose.get(a.id).branch.site, old);
  a.x = 41.35; actors.update(game, right, 1.2);
  assert.equal(actors.pose.get(a.id).branch.site, flora.treeSites.get(game.world.idx(41, 32)));
  assert.ok(flora.canopyVisible.has(old), 'the paused contacts retain their original supporting tree');
  assert.ok(flora.canopyVisible.has(actors.pose.get(a.id).branch.site), 'the new destination scaffold is also visible'); dispose(f);
});
check('Small spacing nudges keep a resting monkey on the same limb', () => {
  const f = setup('amazon', 'spider'), { a, actors, game } = f;
  const limb = actors.pose.get(a.id).branch.index;
  game.speed = 1;
  for (let frame = 1; frame <= 180; frame++) {
    a.x = 40.68 + Math.sin(frame * 1.7) * .03; a.y = 32.44 + Math.cos(frame * 2.1) * .03;
    actors.update(game, right, 1 + frame / 60);
    assert.equal(actors.pose.get(a.id).branch.index, limb, 'spacing cannot trigger a fork crossing');
    assert.equal(actors.pose.get(a.id).branchRoute, null);
  }
  dispose(f);
});
check('Surrounding forest supplies solid branch attachments across the property boundary and cleans up after edits', () => {
  const f = setup(), { game, a, actors, flora } = f, w = game.world, border = game.border;
  const plant = PLANTS[w.tree[w.idx(40, 32)]], bi = border.bi(40, -1);
  w.setPlant(w.idx(40, 0), plant, 1); border.tree[bi] = plant.id; border.treeG[bi] = 1;
  flora.rebuild(game); a.x = 40.68; a.y = -.6;
  actors.pose.clear(); actors.update(game, right, 1);
  const key = canopyTile(w, border, 40, -1), st = actors.pose.get(a.id);
  assert.ok(key < 0 && st.branch.site === flora.treeSites.get(key), 'outside trees use their own support');
  assert.ok(flora.canopyVisible.has(st.branch.site), 'the actual outside scaffold stays visible');
  const mo = actors.fauna.species.values().next().value.motion;
  const hold = new THREE.Vector3(mo.gripX || 0, mo.supportY, mo.gripZ || 0).applyMatrix4(actors.fauna.m);
  assert.ok(hold.distanceTo(st.branchPoint) < 1e-6, 'outside feet attach to the wood');
  game.speed = 1; a.state = 'walk';
  for (let frame = 1; frame <= 600; frame++) {
    const before = st.center.clone(); a.y = Math.min(.5, a.y + .004);
    actors.update(game, right, 1 + frame / 60);
    assert.ok(st.center.distanceTo(before) < .15, 'crossing the boundary does not drop the body to the ground');
  }
  assert.equal(st.branch.site.tile, w.idx(40, 0));
  border.tree[bi] = 0; flora.rebuild(game);
  assert.equal(flora.treeSites.has(key), false, 'incremental border edits remove stale supports');
  dispose(f);
});
check('Cached plant replays preserve inside and border tree holds while paused', () => {
  for (const outside of [false, true]) {
    const f = setup('amazon', 'sloth'), { game, a, actors, flora } = f, w = game.world, border = game.border;
    const plant = PLANTS[w.tree[w.idx(40, 32)]], z = outside ? -1 : 32;
    if (outside) {
      const bi = border.bi(40, z); border.tree[bi] = plant.id; border.treeG[bi] = 1;
      flora.rebuild(game); a.y = -.6; actors.pose.clear(); actors.update(game, right, 1);
    }
    const key = canopyTile(w, border, 40, z), st = actors.pose.get(a.id), old = flora.treeSites.get(key);
    assert.ok(flora.tileCache.some(record => record?.site === old), 'support is recorded with its plant tile');
    const point = st.branchPoint.clone(), centre = st.center.clone(), pose = st.canopyQuaternion.clone();
    if (outside) {
      const bi = border.bi(45, z); border.tree[bi] = plant.id; border.treeG[bi] = 1;
    } else w.setPlant(w.idx(45, z), plant, 1);
    flora.rebuild(game);
    assert.ok(flora.lastRebuild.worked < flora.lastRebuild.tiles, 'unchanged tiles are replayed from cache');
    const live = flora.treeSites.get(key);
    assert.ok(live && live !== old && live.geo === old.geo, 'replay recreates the same supporting scaffold');
    assert.equal(live.crown, old.crown, 'cached rebuild retains the supporting leaves and seasonal color');
    assert.equal(live.tile, key); assert.deepEqual(live.cell, [40, z]);
    assert.deepEqual(live.transform, old.transform);
    actors.update(game, right, 1.1);
    assert.equal(st.branch.site, live, 'paused animal follows the replacement site');
    assert.ok(st.branchPoint.distanceTo(point) < 1e-8 && st.center.distanceTo(centre) < 1e-8, 'no hold or body jump during a cached rebuild');
    assert.ok(st.canopyQuaternion.angleTo(pose) < 1e-7, 'paused body orientation is preserved');
    dispose(f);
  }
});
check('Cut trees, culled animals and removed animals leave no stale solid scaffold', () => {
  const f = setup(), { game, a, actors, flora } = f;
  game.world.clearPlants(game.world.idx(40, 32)); flora.rebuild(game); actors.update(game, right, 1.1);
  assert.equal(actors.pose.get(a.id).branch, null); assert.equal(flora.canopyVisible.size, 0);
  assert.ok([...flora.canopyPools.values()].every(p => p.mesh.count === 0));
  a.x = 41.5; actors.update(game, right, 1.2); assert.equal(flora.canopyVisible.size, 1);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .01, 200);
  camera.position.set(90, 20, 90); camera.lookAt(90, 0, 90); camera.updateMatrixWorld();
  actors.update(game, right, 1.3, camera, 480); assert.equal(flora.canopyVisible.size, 0);
  actors.update(game, right, 1.4); assert.equal(flora.canopyVisible.size, 1);
  game.wildlife.agents = []; actors.update(game, right, 1.5); assert.equal(flora.canopyVisible.size, 0);
  dispose(f);
});
check('Moving follows branch routes smoothly and pausing freezes the current hold', () => {
  const f = setup(), { a, game, actors } = f; game.speed = 1; a.state = 'walk';
  let time = 1, jumps = 0;
  for (let k = 0; k < 80; k++) {
    const st = actors.pose.get(a.id), before = new THREE.Vector3(st.x, st.y, st.z);
    a.x += .009; time += 1 / 60; actors.update(game, right, time);
    assert.ok(before.distanceTo(new THREE.Vector3(st.x, st.y, st.z)) < .15, 'smooth rendered steps');
    if (st.branchRoute) jumps++;
  }
  assert.ok(jumps > 0, 'crossed a fork/crown');
  const point = actors.pose.get(a.id).branchPoint.clone();
  game.speed = 0; actors.update(game, right, time + 1 / 60);
  assert.ok(actors.pose.get(a.id).branchPoint.distanceTo(point) < 1e-6);
  dispose(f);
});
check('Locate, picking and reveal follow the branch-attached body rather than its simulation position', () => {
  const f = setup('sumatra', 'orangutan'), { actors, game, a } = f;
  const r = Object.create(Renderer.prototype);
  Object.assign(r, { world: game.world, actors, vw: 844, vh: 390, zoom: 2.2, az: Math.PI / 4, azTarget: Math.PI / 4,
    target: new THREE.Vector3(), frame: { x: .5, y: .5 }, v3: new THREE.Vector3(),
    camera: new THREE.OrthographicCamera(-1, 1, 1, -1, -300, 300), sun: new THREE.DirectionalLight() });
  r.centerOnAnimal(a); r.updateAnimalCamera(); r.updateFocus(game, 1);
  const st = actors.pose.get(a.id), p = r.project(st.center.x, st.center.y, st.center.z);
  assert.ok(Math.abs(p.x - 422) < 1e-6 && Math.abs(p.y - 195) < 1e-6);
  assert.equal(r.pickAgent(game, p.x, p.y), a);
  assert.ok(focus.uFocus.value.distanceTo(st.center) < 1e-6);
  focus.uFocusAmt.value = 0; dispose(f);
});
// (water writes no depth, so the lens showed a swimmer's whole body through the surface at eye
// level, as if it swam on top: 2026-11-14, 0040)
check('The lens leaves what is under the creek or pond to the water, while the eye is above it', () => {
  const f = setup('sumatra', 'orangutan'), { actors, game, a } = f;
  const r = Object.create(Renderer.prototype);
  Object.assign(r, { world: game.world, actors, catalog: game.catalog, vw: 844, vh: 390, zoom: 2.2, az: Math.PI / 4, azTarget: Math.PI / 4,
    target: new THREE.Vector3(), frame: { x: .5, y: .5 }, v3: new THREE.Vector3(),
    camera: new THREE.OrthographicCamera(-1, 1, 1, -1, -300, 300), sun: new THREE.DirectionalLight() });
  game.selectedAgent = a; r.centerOnAnimal(a); r.updateAnimalCamera();
  r.terrain = { waterAt: () => -0.1 }; r.camera.position.y = 20; r.updateFocus(game, 1);
  assert.equal(focus.uLookWater.value, -0.1, 'from above (watch mode follows a selected animal): the surface over it');
  r.eyeOn = true; r.eyeAgent = a; r.eye = { pos: new THREE.Vector3(a.x + 1, 0.4, a.y), camera: new THREE.PerspectiveCamera(), size: 0.3 }; r.updateFocus(game, 1);
  assert.equal(focus.uLookWater.value, -0.1, 'eye level: the surface over it, eye above');
  r.eye.pos.y = -0.5; r.updateFocus(game, 1);
  assert.ok(focus.uLookWater.value < -1e8, 'eye under the water: no limit');
  r.terrain = { waterAt: () => NaN }; r.eye.pos.y = 0.4; r.updateFocus(game, 1);
  assert.ok(focus.uLookWater.value < -1e8, 'off the water: no limit');
  const mat = [...actors.fauna.species.values()][0].mat, shader = { uniforms: {}, vertexShader: '#include <project_vertex>', fragmentShader: '#include <clipping_planes_fragment>\n#include <dithering_fragment>' };
  mat.onBeforeCompile(shader, {});
  assert.equal(shader.uniforms.uLookWater, focus.uLookWater);
  assert.ok(shader.fragmentShader.includes('if (uLookShift > 0.0 && vLookW.y < uLookWater && uLookUnder < 0.01) discard;'), 'the look-through pass skips what is under the water');
  // (but an animal wholly under the surface, a followed fish, shows through it, fainter with depth:
  // Cole, 2026-11-27. One that breaks the surface keeps the rule, and it never flickers at the edge)
  assert.equal(shader.uniforms.uLookUnder, focus.uLookUnder);
  assert.ok(shader.fragmentShader.includes('gl_FragColor.a *= uLookUnder'), 'under the water it fades with depth');
  const st = actors.pose.get(a.id), top = st.center.y + st.h, step = n => { for (let i = 0; i < n; i++) r.updateFocus(game, 0.03); };
  r.eyeOn = false; r.camera.position.y = 20;
  r.terrain = { waterAt: () => top + 1 }; r.lookUnderFor = null; step(1);
  assert.equal(focus.uLookUnder.value, 1, 'a newly followed animal wholly under: seen through the water at once');
  assert.equal(focus.uLookWater.value, top + 1, 'the surface still known, for the fade with depth');
  r.terrain = { waterAt: () => top - 0.2 }; step(1);
  assert.equal(focus.uLookUnder.value, 1, 'one frame breaking the surface does not flip it (no flicker)');
  step(10);
  assert.equal(focus.uLookUnder.value, 1, 'nor 0.3 s');
  step(8); const part = focus.uLookUnder.value;
  assert.ok(part > 0.1 && part < 0.95, `after the hold it eases out, not pops (${part.toFixed(2)})`);
  step(60);
  assert.ok(focus.uLookUnder.value < 0.01, 'breaking the surface for good: what is under it is left to the water');
  assert.equal(focus.uLookWater.value, top - 0.2);
  r.terrain = { waterAt: () => top + 1 }; step(20); const back = focus.uLookUnder.value;
  assert.ok(back > 0.05 && back < 0.95, `going under again it eases in (${back.toFixed(2)})`);
  step(60); assert.ok(focus.uLookUnder.value > 0.99, 'and stays seen through the water');
  game.selectedAgent = null; focus.uFocusAmt.value = 0; focus.uLookWater.value = -1e9; focus.uLookUnder.value = 0; dispose(f);
});
console.log(`${checks} canopy support checks passed.`);
