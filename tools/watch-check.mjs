// node tools/watch-check.mjs
// Watch mode's eye level (render3d/eye-camera.js): the camera rides behind and above the animal,
// never under the ground, and what it can't see costs nothing: animals past the haze or behind it
// are culled, and distant ones draw their simple models. The sky at eye level (render3d/eye-sky.js)
// goes with the eye and carries the weather, and lightning (render3d/lightning.js) strikes in storms.
// A view starting in a herd opens where nobody is in the way, and the usual view comes close to small animals.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const THREE = await import('three');
const { EyeCamera, EYE_FAR, WATER_FAR } = await import('../js/render3d/eye-camera.js');
const { ActorView, perspectiveScale, pixelsPerUnit } = await import('../js/render3d/actor-view.js');
const { Fauna } = await import('../js/render3d/fauna.js');
const { ANIMALS, loadAnimals, drawDef } = await import('../js/data/animals.js');
const { adultAnimalScale } = await import('../js/render3d/animal-scale.js');
const { EyeSky, SKY_RADIUS } = await import('../js/render3d/eye-sky.js');
const { Lightning, boltPath, BOLT_TOP } = await import('../js/render3d/lightning.js');
const { moonTexture, moonAxes, MOON_SIZE } = await import('../js/render3d/moon.js');
const { Renderer } = await import('../js/render3d/scene.js');
const { sky } = await import('../js/render3d/atmosphere.js');
const MAPS = Object.fromEntries(await Promise.all(['serengeti', 'sumatra'].map(async (id) => [id, (await import(`../js/maps/${id}.js`)).default])));

let checks = 0;
const check = (name, fn) => { fn(); checks++; console.log(`PASS ${name}`); };
const pose = (x, y, z, yaw, h = 0.5) => ({ visible: true, center: new THREE.Vector3(x, y + h / 2, z), yaw, h, foot: h * 0.8, y });
const flat = () => 0;

check('The eye sits behind the animal, above it, and looks the way it faces', () => {
  const e = new EyeCamera();
  assert.ok(e.update(pose(10, 0, 10, 0), 1, 16 / 9, 1 / 60, flat));
  const p = e.camera.position, d = e.camera.getWorldDirection(new THREE.Vector3());
  assert.ok(p.x < 10 - 0.5, `behind (yaw 0 faces +x): x ${p.x.toFixed(2)}`);
  assert.ok(Math.abs(p.z - 10) < 1e-6);
  assert.ok(p.y > 0.25 + 0.3, `above the animal's middle: y ${p.y.toFixed(2)}`);
  assert.ok(d.x > 0.9, `looking ahead: ${d.toArray().map(v => v.toFixed(2))}`);
});

check('A new animal snaps the eye to it; the same one is followed smoothly', () => {
  const e = new EyeCamera();
  e.update(pose(10, 0, 10, 0), 1, 1.5, 1 / 60, flat);
  e.update(pose(20, 0, 10, 0), 1, 1.5, 1 / 60, flat);
  assert.ok(e.camera.position.x < 12, 'eases, rather than jumping 10 tiles in a frame');
  e.update(pose(20, 0, 10, 0), 2, 1.5, 1 / 60, flat);
  assert.ok(e.camera.position.x > 18, 'a different animal: straight there');
});

check('The eye never goes below the ground or down among the grass', () => {
  const e = new EyeCamera(), hill = (x, z) => Math.max(0, 12 - x) * 0.8; // rising steeply behind the animal
  for (let k = 0; k < 120; k++) e.update(pose(12, 0, 10, 0, 0.08), 1, 1.5, 1 / 30, hill);
  const p = e.camera.position;
  assert.ok(p.y >= hill(p.x, p.z) + 0.15, `y ${p.y.toFixed(2)} over ground ${hill(p.x, p.z).toFixed(2)}`);
  const t = new EyeCamera();
  t.update(pose(5, 0, 5, 1, 0.06), 1, 1.5, 1 / 60, flat);
  assert.ok(t.camera.position.y >= 0.3, 'a tortoise-sized animal still has the eye above the grass');
  for (const v of [...p.toArray(), ...e.camera.quaternion.toArray()]) assert.ok(Number.isFinite(v));
});

check('A drag or Q / E swings the eye round the animal, which it keeps following side-on as it turns', () => {
  const e = new EyeCamera(), quarter = { yaw: Math.PI / 2 / 30, pitch: 0 };
  e.update(pose(10, 0, 10, 0), 1, 1.5, 1 / 60, flat);
  for (let k = 0; k < 30; k++) e.update(pose(10, 0, 10, 0), 1, 1.5, 1 / 60, flat, null, quarter);
  for (let k = 0; k < 240; k++) e.update(pose(10, 0, 10, 0), 1, 1.5, 1 / 60, flat);
  let p = e.camera.position, d = e.camera.getWorldDirection(new THREE.Vector3());
  assert.ok(p.z < 10 - 0.5 && Math.abs(p.x - 10) < 0.05, `a quarter round, to its side: ${p.x.toFixed(2)}, ${p.z.toFixed(2)}`);
  assert.ok(d.z > 0.9 && e.forward.z > 0.99, 'looking across at it');
  // the animal turns a quarter (to face -z): the eye goes round with it
  for (let k = 0; k < 600; k++) e.update(pose(10, 0, 10, Math.PI / 2), 1, 1.5, 1 / 60, flat);
  p = e.camera.position;
  assert.ok(p.x < 10 - 0.5 && Math.abs(p.z - 10) < 0.05, `still side-on: ${p.x.toFixed(2)}, ${p.z.toFixed(2)}`);
  // dragging down lifts it to look down on the animal, but never under its level
  const y0 = p.y;
  for (let k = 0; k < 30; k++) e.update(pose(10, 0, 10, Math.PI / 2), 1, 1.5, 1 / 60, flat, null, { yaw: 0, pitch: -0.05 });
  for (let k = 0; k < 240; k++) e.update(pose(10, 0, 10, Math.PI / 2), 1, 1.5, 1 / 60, flat);
  assert.ok(e.camera.position.y > y0 + 0.3, `higher: ${y0.toFixed(2)} -> ${e.camera.position.y.toFixed(2)}`);
  for (let k = 0; k < 120; k++) e.update(pose(10, 0, 10, Math.PI / 2), 1, 1.5, 1 / 60, flat, null, { yaw: 0, pitch: 0.1 });
  assert.ok(e.rise >= -0.15);
  // a new animal starts behind again
  e.update(pose(20, 0, 20, 0), 2, 1.5, 1 / 60, flat);
  assert.ok(e.camera.position.x < 20 - 0.5 && Math.abs(e.camera.position.z - 20) < 1e-6, 'behind the new one');
});

check('Rapid turns leave the eye steady while the animal moves and manual orbit still works', () => {
  for (const fps of [15, 30, 60]) {
    const e = new EyeCamera();
    e.update(pose(10, 0, 10, 0), 1, 16 / 9, 1 / fps, flat);
    for (let k = 0; k < fps * 4; k++) {
      const yaw = Math.floor(k * 3 / fps) % 2 ? -Math.PI / 2 : Math.PI / 2;
      const a = pose(10, 0, 10 - Math.sin(yaw) * 0.15 * Math.sin(Math.PI * (k * 3 / fps % 1)), yaw);
      const drag = k === fps * 2 ? { yaw: Math.PI / 2, pitch: 0 } : null;
      e.update(a, 1, 16 / 9, 1 / fps, flat, null, drag);
      if (k < fps * 2) assert.ok(e.forward.x > 0.99999, 'no automatic swing during darting');
      else assert.ok(e.forward.z > 0.99999, 'manual turn takes effect even while darting');
      const screen = a.center.clone().project(e.camera);
      assert.ok(Math.abs(screen.x) < 0.5 && Math.abs(screen.y) < 0.75, 'subject stays in frame');
    }
  }
});

check('A sustained reversal eases around once, even when the heading straddles the angle wrap', () => {
  const e = new EyeCamera();
  e.update(pose(10, 0, 10, 0), 1, 1.5, 1 / 60, flat);
  for (let k = 0; k < 600; k++) {
    const prev = e.camera.quaternion.clone();
    const yaw = k % 2 ? -Math.PI + 0.01 : Math.PI;
    e.update(pose(10, 0, 10, yaw), 1, 1.5, 1 / 60, flat);
    assert.ok(prev.angleTo(e.camera.quaternion) < Math.PI / 360, 'under 30 degrees per second');
    assert.ok(e.forward.z <= 1e-6, 'consistent direction around the animal');
  }
  assert.ok(e.forward.x < -0.999 && e.pos.x > 11, 'behind again');
});

check('A small animal running back toward the eye stays in frame through the slow turn', () => {
  const e = new EyeCamera();
  for (let k = 0; k < 300; k++) {
    const a = pose(30 - 4 * k / 60, 0, 10, k ? Math.PI : 0, 0.12);
    e.update(a, 1, 16 / 9, 1 / 60, flat);
    const screen = a.center.clone().project(e.camera);
    assert.ok(Math.abs(screen.x) < 0.5 && Math.abs(screen.y) < 0.75 && screen.z < 1);
    assert.ok(e.pos.y >= 0.3);
  }
});

check('Under the sea the eye stays on the animal\'s side of the surface, and sees less far', () => {
  const sea = 1.8, bed = () => 0.6;
  const manta = new EyeCamera(); // (big, and swimming just under the surface)
  for (let k = 0; k < 60; k++) manta.update(pose(10, 1.45, 10, 0, 0.3), 1, 1.5, 1 / 30, bed, sea);
  assert.ok(manta.under && manta.camera.position.y < sea, `eye under water: y ${manta.camera.position.y.toFixed(2)}`);
  assert.equal(manta.camera.far, WATER_FAR);
  const booby = new EyeCamera(); // (resting on the water, its body mostly above it)
  for (let k = 0; k < 60; k++) booby.update(pose(10, sea - 0.02, 10, 0, 0.12), 2, 1.5, 1 / 30, bed, sea);
  assert.ok(!booby.under && booby.camera.position.y > sea, `eye above water: y ${booby.camera.position.y.toFixed(2)}`);
  assert.equal(booby.camera.far, EYE_FAR);
  const shallow = new EyeCamera(); // (water barely deeper than the clamp: the eye stays off the sand)
  shallow.update(pose(10, 1.62, 10, 0, 0.05), 3, 1.5, 1 / 30, () => 1.6, sea);
  assert.ok(shallow.camera.position.y > 1.6, 'above the seabed');
});

check('Walking on foot sets off the way the view looked, turns, follows the ground and stays on the map', () => {
  const e = new EyeCamera(), hill = (x, z) => x * 0.1, still = { yaw: 0, pitch: 0 }, inside = (x, z) => ({ x: Math.min(Math.max(x, 0.5), 30), z: Math.min(Math.max(z, 0.5), 30) });
  e.update(pose(10, 1, 10, 0), 1, 1.5, 1 / 60, hill);
  const x0 = e.camera.position.x;
  for (let k = 0; k < 60; k++) e.walk({ fwd: 1, side: 0, turn: 0, run: false }, still, 1.5, 1 / 60, hill, null, inside);
  let p = e.camera.position;
  assert.ok(p.x > x0 + 2.5 && Math.abs(p.z - 10) < 1e-6, `a second's walk along +x: ${p.x.toFixed(2)}, ${p.z.toFixed(2)}`);
  assert.ok(p.y > hill(p.x) + 0.3, `above the ground: y ${p.y.toFixed(2)}`);
  for (let k = 0; k < 60; k++) e.walk({ fwd: 0, side: 0, turn: 1, run: false }, still, 1.5, 1 / 60, hill, null, inside);
  assert.ok(e.forward.z > 0.9, `E turns right (from +x toward +z): ${e.forward.toArray().map(v => v.toFixed(2))}`);
  for (let k = 0; k < 600; k++) e.walk({ fwd: 1, side: 0, turn: 0, run: true }, still, 1.5, 1 / 60, hill, null, inside);
  assert.ok(e.camera.position.z <= 30, 'kept on the map');
  const s = new EyeCamera(), sea = 1.8, bed = () => 0.6;
  s.update(pose(10, 1.45, 10, 0, 0.3), 1, 1.5, 1 / 60, bed, sea);
  for (let k = 0; k < 120; k++) s.walk({ fwd: 1, side: 0, turn: 0, run: false }, still, 1.5, 1 / 60, bed, sea, inside);
  assert.ok(s.under && s.camera.position.y < sea && s.camera.position.y > 0.6, `swims under the reef's surface: y ${s.camera.position.y.toFixed(2)}`);
});

check('Drone climbs, hovers over a dip, looks down, lands and resets on following', () => {
  const e = new EyeCamera(), flat = () => 0, bounds = (x, z) => ({ x, z });
  const fly = (lift, frames, ground = flat, pitch = 0, fwd = 0) => {
    for (let i = 0; i < frames; i++)
      e.walk({ lift, fwd, side: 0, turn: 0 }, { yaw: 0, pitch }, 1.5, 1 / 60, ground, null, bounds);
  };
  e.update(pose(10, 0, 10, 0), 1, 1.5, 1 / 60, flat);
  fly(0, 120);
  const start = e.pitch;
  fly(1, 60);
  assert.ok(Math.abs(e.pos.y - 3.6) < 0.01 && e.pitch < start);
  const high = e.pos.y, x = e.pos.x;
  fly(0, 60, () => -1, 0, 1);
  assert.ok(e.pos.x > x + 2 && e.pos.y === high);
  fly(1, 600);
  assert.equal(e.pos.y, 12.6);
  fly(-1, 300);
  assert.ok(!e.flying && e.pos.y === 0.6 && e.pitch === start);
  fly(1, 60);
  fly(0, 1, flat, -2);
  assert.ok(e.pitch < -1.5 && e.pitch > -Math.PI / 2);
  fly(0, 1, () => 5);
  assert.ok(e.pos.y >= 5.6);
  fly(1, 60);
  e.update(pose(10, 0, 10, 0), 2, 1.5, 1 / 60, flat);
  fly(0, 120);
  assert.ok(!e.flying && Math.abs(e.pos.y - 0.6) < 0.01);
});

check('Big animals are framed from further off: a giraffe and an elephant whole, not filling the view', () => {
  // (sizes as drawn: the sprite's own height leaves out a giraffe's neck, so pose.tall carries the model's)
  const away = (h, tall) => { const e = new EyeCamera(); e.update({ ...pose(10, 0, 10, 0, h), tall }, 1, 1.5, 1 / 60, flat); const p = e.camera.position; return Math.hypot(p.x - 10, p.z - 10); };
  const deer = away(0.42, 0.59), elephant = away(0.83, 0.92), giraffe = away(0.73, 1.42), ostrich = away(0.3, 0.76);
  assert.ok(Math.abs(deer - (0.55 + 0.42 * 2.4)) < 1e-6, `a deer as before: ${deer.toFixed(2)}`);
  assert.ok(elephant / 0.92 > deer / 0.59 * 1.2, `an elephant has more room than a deer: ${elephant.toFixed(2)}`);
  assert.ok(giraffe / 1.42 > 3 && ostrich / 0.76 >= 2.6 - 1e-6, `a giraffe ${giraffe.toFixed(2)}, an ostrich ${ostrich.toFixed(2)}`);
});

// --- a view starting in a herd (EyeCamera.clearStart): neighbours are boxes as Actors.bodiesNear gives them
const body = (x, z, yaw = 0, k = 1) => ({ x, y: 0, z, yaw, x0: -0.35 * k, x1: 0.35 * k, y0: 0, y1: 0.7 * k, half: 0.12 * k });
const start = (bodies, id = 1) => { const e = new EyeCamera(); e.update(pose(10, 0, 10, 0), id, 16 / 9, 1 / 60, flat, null, null, () => bodies); return e; };
// how near the sight line (eye to just short of the animal) comes to a body's middle, on the ground
const nearest = (e, b) => { let d = Infinity; for (let t = 0; t <= 0.85; t += 0.01) d = Math.min(d, Math.hypot(e.pos.x + (10 - e.pos.x) * t - b.x, e.pos.z + (10 - e.pos.z) * t - b.z)); return d; };

check('A clear eye-level start is straight behind, whoever stands to the side or ahead', () => {
  const plain = new EyeCamera(); plain.update(pose(10, 0, 10, 0), 1, 16 / 9, 1 / 60, flat);
  for (const bodies of [[], [body(10, 11.2), body(10, 8.8)], [body(11.2, 10)], [body(8.9, 11.5, 1)]]) {
    const e = start(bodies);
    assert.ok(Math.abs(e.orbit) < 1e-9 && e.pos.distanceTo(plain.pos) < 1e-9 && e.look.distanceTo(plain.look) < 1e-9, `moved ${e.orbit}`);
  }
});

check('A start inside a neighbour, or with one across the view, opens at the nearest clear angle', () => {
  const back = 10 - start([]).pos.x;
  for (const [what, b] of [['round the lens', body(10 - back, 10)], ['across the view', body(10 - back * 0.55, 10, Math.PI / 2)], ['just to one side', body(10 - back, 10.15)]]) {
    const e = start([b]), turn = Math.abs(e.orbit);
    assert.ok(turn > 0.2 && turn < Math.PI / 2, `${what}: ${(turn * 57.3).toFixed(0)} degrees round`);
    assert.ok(nearest(e, b) > 0.25, `${what}: the line of sight is clear by ${nearest(e, b).toFixed(2)}`);
    assert.ok(Math.abs(Math.hypot(e.pos.x - 10, e.pos.z - 10) - back) < 1e-6, 'as far off as ever');
    const seen = new THREE.Vector3(10, 0.25, 10).project(e.camera);
    assert.ok(Math.abs(seen.x) < 0.1 && Math.abs(seen.y) < 0.75, 'the animal still in the middle');
  }
  assert.ok(start([body(10 - back, 10.15)]).pos.z < 10, 'away from the one beside it, not past it');
  // one low enough to look over is no bother
  assert.equal(Math.abs(start([body(10 - back * 0.5, 10, 0, 0.2)]).orbit), 0);
});

check('Hemmed in all round, the start takes the least blocked angle', () => {
  const ring = (gap) => Array.from({ length: 16 }, (_, k) => k * Math.PI / 8).filter(h => h !== gap).map(h => body(10 - Math.cos(h) * 1.2, 10 - Math.sin(h) * 1.2, -h, 1.6));
  const e = start(ring(null));
  for (const v of [...e.pos.toArray(), ...e.camera.quaternion.toArray(), e.orbit]) assert.ok(Number.isFinite(v));
  // (a gap too narrow to be clear is still the best of them)
  const g = start(ring(Math.PI / 2));
  assert.ok(Math.abs(g.orbit - Math.PI / 2) < 0.3, `through the gap a quarter round: ${(g.orbit * 57.3).toFixed(0)}`);
});

check('Neighbours are looked at only as a view starts, and a drag still swings it from there', () => {
  const e = new EyeCamera(); let asked = 0;
  const near = () => { asked++; return [body(8.4, 10)]; };
  e.update(pose(10, 0, 10, 0), 1, 1.5, 1 / 60, flat, null, null, near);
  const from = e.orbit; assert.notEqual(from, 0);
  for (let k = 0; k < 60; k++) e.update(pose(10, 0, 10, 0), 1, 1.5, 1 / 60, flat, null, { yaw: 0.01, pitch: 0 }, near);
  assert.equal(asked, 1); assert.ok(Math.abs(e.orbit - from - 0.6) < 1e-9);
  e.update(pose(20, 0, 20, 0), 2, 1.5, 1 / 60, flat, null, null, near);
  assert.equal(asked, 2); assert.equal(Math.abs(e.orbit), 0, 'a new animal in the open starts behind');
});

check('Upright on a phone, the view widens rather than cropping the animal', () => {
  const e = new EyeCamera();
  e.update(pose(5, 0, 5, 0), 1, 16 / 9, 1 / 60, flat); const wide = e.camera.fov;
  e.update(pose(5, 0, 5, 0), 1, 0.46, 1 / 60, flat);
  assert.ok(e.camera.fov > wide + 15, `fov ${wide} -> ${e.camera.fov}`);
});

check('Animals past the haze or behind the eye are culled', () => {
  const e = new EyeCamera();
  e.update(pose(10, 0, 10, 0), 1, 1.5, 1 / 60, flat);
  const view = new ActorView();
  view.update(e.camera, 800);
  assert.ok(view.enabled, 'culling is on for the perspective camera');
  assert.ok(view.visible(14, 0, 0.5, 10, 0.4), 'ahead');
  assert.ok(!view.visible(10 + EYE_FAR + 4, 0, 0.5, 10, 0.4), 'past the far plane');
  assert.ok(!view.visible(2, 0, 0.5, 10, 0.4), 'behind');
  assert.equal(pixelsPerUnit(e.camera, 800), Infinity);
  assert.ok(perspectiveScale(e.camera, 800) > 0);
});

loadAnimals((await import('../js/data/animals-serengeti.js')).default);
check('At eye level, near animals draw in detail and distant ones simply', () => {
  const e = new EyeCamera();
  e.update(pose(0, 0, 0, 0), 1, 1.5, 1 / 60, flat);
  const def = ANIMALS.find(d => !d.move || d.move === 'walk') || ANIMALS[0], scale = adultAnimalScale(def.sprite);
  const fauna = new Fauna(new THREE.Scene()), c = e.camera.position;
  fauna.begin(pixelsPerUnit(e.camera, 800), { x: c.x, y: c.y, z: c.z, scale: perspectiveScale(e.camera, 800) });
  fauna.add(def, 1.5, 0, 0, 0, scale, 0, 0, 0, 0);
  fauna.add(def, EYE_FAR - 2, 0, 0, 0, scale, 0, 0, 0, 0);
  fauna.end();
  const p = fauna.species.get(fauna.modelKey(def));
  assert.equal(p.count, 1, `${def.key}: the one close by in detail`);
  assert.equal(p.far.count, 1, `${def.key}: the one by the haze as its distant model`);
});

check('The eye-level sky rides with the eye, inside its far plane, with the weather in it', () => {
  const scene = new THREE.Scene(), sky = new EyeSky(scene), e = new EyeCamera();
  e.update(pose(10, 0, 10, 0), 1, 1.5, 1 / 60, flat);
  assert.ok(SKY_RADIUS < EYE_FAR, 'the dome is never clipped by the far plane');
  const c = new THREE.Color(0.5, 0.6, 0.7);
  const v = { cam: e.camera, forward: e.forward, t: 1, dt: 1 / 60, horizon: c, zenith: c, sunDir: new THREE.Vector3(0, 1, 0), sunCol: c,
    sunLight: 1, sunUp: 1, night: 0, cover: 0, storm: 0, rain: 0, snow: 0, flash: 0, px: 800 };
  sky.update(v);
  assert.ok(sky.dome.visible && sky.dome.position.equals(e.camera.position), 'the dome is centred on the eye');
  assert.ok(!sky.rain.visible && !sky.snow.visible, 'nothing falls on a dry day');
  sky.update({ ...v, rain: 1, storm: 1, flash: 1 });
  assert.ok(sky.rain.visible && sky.u.uFlash.value === 1, 'a thunderstorm rains, and the clouds light up with a flash');
  sky.update({ ...v, snow: 1 });
  assert.ok(sky.snow.visible && !sky.rain.visible, 'snow falls');
  sky.hide();
  assert.ok(!sky.dome.visible && !sky.rain.visible && !sky.snow.visible && sky.flash === 0, 'all of it goes with the usual view');
});

check('The moon shows its real near side: dark seas, pale highlands, bright Tycho', () => {
  const { image: { data } } = moonTexture(), N = MOON_SIZE;
  // (a point on the face by latitude and longitude, east toward Crisium on the right)
  const at = (lat, lon) => {
    const r = Math.PI / 180, x = Math.cos(lat * r) * Math.sin(lon * r), y = Math.sin(lat * r);
    return data[(Math.floor((y + 1) / 2 * N) * N + Math.floor((x + 1) / 2 * N)) * 4];
  };
  const seas = [[33, -16], [28, 18], [17, 59], [8, 30]].map(([a, b]) => at(a, b)); // Imbrium, Serenitatis, Crisium, Tranquillitatis
  const land = [[-30, 20], [-55, -30], [10, 75], [-15, 5]].map(([a, b]) => at(a, b));
  assert.ok(Math.max(...seas) < 0.7 * Math.min(...land), `seas ${seas} darker than the highlands ${land}`);
  assert.ok(at(-43.3, -11.2) >= Math.max(...land), 'Tycho is the brightest');
  assert.equal(data[3], 0, 'outside the disc is clear');
});

check('The moon turns with the latitude: north up from the north, upside down from the south', () => {
  const up = new THREE.Vector3(), right = new THREE.Vector3(), south = new THREE.Vector3(0, 0.3, 1).normalize();
  moonAxes(south, 46.6, up, right); // the Cascades, the moon low in the south
  assert.ok(up.y > 0.9 && right.x < -0.9, 'from the north its north is up, its east (Crisium) toward the west');
  moonAxes(new THREE.Vector3(0, 0.3, -1).normalize(), -23.4, up, right); // the reef, the moon low in the north
  assert.ok(up.y < -0.9, 'from the south its north is down');
  moonAxes(new THREE.Vector3(1, 0.1, 0).normalize(), -2.3, up, right); // the Serengeti, the moon rising in the east
  assert.ok(Math.abs(up.y) < 0.2, 'near the equator a rising moon lies on its side');
  assert.ok(Math.abs(up.dot(south)) < 1 && Math.abs(up.length() - 1) < 1e-9 && Math.abs(right.length() - 1) < 1e-9);
});

check('A clear sky is deeper blue overhead than a cloudy one; humid maps hazier than dry ones', () => {
  // (the colours updateSky hands the dome: run it on a stub renderer)
  const zenith = (weather, mapId, u = 0.35) => {
    const r = Object.create(Renderer.prototype);
    Object.assign(r, { eyeWx: { storm: 0, snow: 0, near: 9, far: 34 }, tod: { sun: 1, el: 53, skyCol: new THREE.Color(1, 1, 1) }, night: 0, dawn: 0,
      scene: { fog: { color: new THREE.Color() }, background: null }, hemi: { color: new THREE.Color(0.8, 0.86, 0.95) }, sun: { color: new THREE.Color(1, 1, 1), intensity: 2.6 },
      sunOffset: new THREE.Vector3(0, 1, 0), eye: { camera: new THREE.PerspectiveCamera(), forward: new THREE.Vector3(1, 0, 0) },
      terrain: { rain: { value: 0 } }, lightning: { flash: 0 }, time: 0, vh: 600, dpr: 1, eyeSky: { update(v) { r.got = v; } } });
    sky.uCloudCover.value = weather === 'cloud' ? 0.55 : 0;
    r.updateSky(1 / 60, { weather, catalog: { definition: { ...MAPS[mapId], id: mapId } } });
    return r.got;
  };
  const clear = zenith('clear', 'serengeti'), cloudy = zenith('cloud', 'serengeti'), humid = zenith('clear', 'sumatra');
  const blue = (c) => c.b / (c.r + c.g + c.b);
  assert.ok(blue(clear.zenith) > blue(cloudy.zenith) + 0.15, 'clear overhead is a deep blue');
  assert.equal(cloudy.clear, 0, 'a cloudy day keeps the colours it had');
  assert.ok(blue(humid.zenith) < blue(clear.zenith), 'the humid tropics are milkier than the dry savanna');
  assert.ok(clear.zenith.b > clear.horizon.b * 0.6 && clear.horizon.r > clear.zenith.r * 2, 'paler at the horizon');
  sky.uCloudCover.value = 0.25;
});

check('A lightning bolt runs from the cloud to the ground where it strikes, with forks', () => {
  for (let k = 0; k < 50; k++) {
    const segs = boltPath(3, 5 + BOLT_TOP, 4, 5, 5, 6);
    const last = segs.filter(s => s[6] === 9).at(-1), first = segs[0];
    assert.ok(Math.abs(first[1] - (5 + BOLT_TOP)) < 1e-9 && first[7] === 0, 'starts at the cloud');
    assert.deepEqual(last.slice(3, 6), [5, 5, 6], 'ends on the strike point');
    assert.ok(segs.some(s => s[6] < 9 && s[10] === 0), 'fork tips fade away');
    for (const s of segs) assert.ok(s[9] >= s[10] && s[10] >= 0 && s[9] <= 1);
    for (const s of segs) for (const x of s) assert.ok(Number.isFinite(x));
  }
});

check('Return strokes reuse one bolt and thunder cue, cloud flashes leave no bolt', () => {
  const L = new Lightning(new THREE.Scene());
  L.strike({ x: 2, y: 0, z: 3 });
  L.reflash = 0.15;
  const tick = dt => L.update(dt, false, null, 800, 600);
  const dim = tick(0.12), glow = L.u.uGlow.value;
  assert.ok(dim < 0.4 && L.mesh.visible);
  const second = tick(0.04);
  assert.ok(second > dim && second < 0.6 && L.u.uGlow.value > glow);
  assert.deepEqual(L.strikes, [{ x: 2, z: 3 }]);
  assert.ok(L.count * 4 <= L.attr.position.count);
  L.strike(null);
  assert.equal(tick(0), 1);
  assert.ok(!L.mesh.visible && L.count === 0);
  assert.deepEqual(L.strikes[1], {});
});

check('Lightning strikes only in a thunderstorm, every few seconds, in both views', () => {
  const L = new Lightning(new THREE.Scene()), at = () => ({ x: 4, y: 0, z: 4 });
  let seen = 0;
  for (let k = 0; k < 60 * 30; k++) seen = Math.max(seen, L.update(1 / 60, false, at, 800, 600));
  assert.equal(seen, 0, 'no lightning without a storm');
  assert.ok(!L.mesh.visible);
  let strikes = 0, bolts = 0, prev = 0;
  for (let k = 0; k < 60 * 120; k++) {
    const f = L.update(1 / 60, true, at, 800, 600);
    if (f === 1 && prev < 1) { strikes++; if (L.count) bolts++; }
    prev = f;
  }
  assert.ok(strikes >= 6 && strikes <= 45, `${strikes} flashes in two minutes`);
  assert.ok(bolts >= 3 && bolts < strikes + 1, `${bolts} of them with a bolt`);
  // (a bolt shows for a moment after its strike, then goes)
  L.strike(at()); L.update(0.01, false, at, 800, 600);
  assert.ok(L.mesh.visible && L.mesh.geometry.drawRange.count === L.count * 6);
  for (let k = 0; k < 60; k++) L.update(1 / 60, false, at, 800, 600);
  assert.ok(!L.mesh.visible);
});

// --- the usual view's zoom, and the real neighbours round an animal (real game, real models)
{
  globalThis.localStorage ||= { getItem() { return null; }, setItem() {}, removeItem() {} };
  globalThis.window ||= { addEventListener() {} };
  const { Watch } = await import('../js/ui/watch.js');
  const { Actors } = await import('../js/render3d/actors.js');
  const { BASE_PPU } = await import('../js/render3d/actor-view.js');
  const { Game } = await import('../js/game.js');
  const { ANIMAL } = await import('../js/data/animals.js');
  const { T } = await import('../js/config.js');
  const g = new Game(); g.newGame(1987, 'free', 'standard', 'pnw');
  const w = g.world, wl = g.wildlife;
  wl.agents = []; wl.recount(); w.vh.fill(0); w.tree.fill(0); w.ground.fill(0); w.shrub.fill(0); w.terrain.fill(T.SOIL); w.feature.fill(0);
  const actors = new Actors(new THREE.Scene()), right = new THREE.Vector3(1, 0, 0);
  const spawn = (key, x, y) => { const a = wl.spawn(ANIMAL[key], x, y, { silent: true, age: 2000 }); a.x = x; a.y = y; a.wait = 100; a.heading = 0; return a; };
  // a renderer with the real glide, follow and zoom, and no graphics
  const r = Object.assign(Object.create(Renderer.prototype), { actors, zoom: 1.1, az: 0, azTarget: 0, target: new THREE.Vector3(30, 0, 30), world: w,
    eye: new EyeCamera(), groundCamera() {}, clampCam() {}, updateCamera() {}, centerOn(x, z) { this.target.set(x, 0, z); } });
  const glide = () => { if (r.fly) { r.zoom = r.fly.zoom1; r.fly = null; } };
  const ui = { state: {}, closeInfo() {}, setSpeed() {}, quietNow: () => false };
  const watch = new Watch(g, r, ui); watch.caption = () => {};
  const random = Math.random, later = globalThis.setTimeout;
  const framed = (key) => { const a = spawn(key, 30, 30); watch.frameAnimal(a); glide(); return a; };
  const pixels = (a) => { const d = g.catalog.animals[a.sp]; return actors.fauna.extent(drawDef(d, a, g.month, g.day)) * adultAnimalScale(d.sprite) * r.zoom * BASE_PPU; };

  Math.random = () => 0.4; // (the shot's own variation at its middle: × 1)
  let follow = null; globalThis.setTimeout = (fn) => { follow = fn; return 0; };
  try {
    check('Small animals are zoomed in on: a vole about 100 pixels long; bigger ones framed as ever', () => {
      const vole = framed('vole'), px = pixels(vole);
      assert.ok(px > 90 && px < 115, `vole ${px.toFixed(0)} pixels`);
      for (const key of ['deer', 'elk']) { const p = pixels(framed(key)); assert.ok(Math.abs(p - 3.3 * BASE_PPU) < 1 || r.zoom === 2.3, `${key} ${p.toFixed(0)} pixels at ${r.zoom}`); }
    });
    check('Following on after the glide keeps the close zoom, and leaving puts the old one back', () => {
      r.zoom = 1.1; r.fly = null;
      watch.prev = { x: 30, z: 30, zoom: r.zoom, az: 0 };
      const vole = framed('vole'), close = r.zoom;
      assert.ok(close > 8);
      actors.update(g, right, 1); follow();
      assert.equal(ui.follow, vole);
      r.followAgent = vole;
      for (let k = 0; k < 90; k++) r.updateAnimalCamera(1 / 60);
      assert.equal(r.zoom, close, 'the same zoom once it follows');
      globalThis.document = { body: { classList: { add() {}, remove() {}, toggle() {} } } };
      watch.el = { classList: { add() {}, remove() {}, toggle() {} } }; watch.on = true; watch.closeMenu = () => {};
      watch.stop();
      assert.equal(r.fly.zoom1, 1.1, 'back out to where it was');
      // watching again before that glide is over still goes back to the first view, not one on the way
      r.zoom = 6;
      for (const f of ['build', 'showSpecies', 'showShuffle', 'showDate', 'showPace', 'showControls']) watch[f] = () => {};
      watch.el.querySelector = () => ({ classList: { toggle() {} } });
      globalThis.requestAnimationFrame = () => {};
      watch.start(); assert.equal(watch.prev.zoom, 1.1);
      watch.stop(); glide(); r.zoom = 0.7;
      watch.start(); assert.equal(watch.prev.zoom, 0.7, 'but a view since then is the new one');
    });
    check('An eye-level start sees the real neighbours, antlers and all, even out of the last view', () => {
      wl.agents = []; wl.recount();
      const a = spawn('elk', 60, 60), b = spawn('elk', 58, 60), far = spawn('elk', 90, 60);
      const camera = new THREE.OrthographicCamera(-3, 3, 2, -2, 0.01, 300); // (looking at the far side of the map)
      camera.position.set(10, 50, 10); camera.lookAt(10, 0, 10); camera.updateMatrixWorld();
      actors.followAgent = a; actors.gather = null; actors.update(g, right, 2, camera, 600);
      assert.equal(actors.bodiesNear(a.id, 60, 60, 4).length, 0, 'culled from the last view');
      actors.gather = a; actors.update(g, right, 2.1, camera, 600);
      const near = actors.bodiesNear(a.id, 60, 60, 4);
      assert.equal(near.length, 1); assert.ok(Math.abs(near[0].x - 58) < 0.3);
      const st = actors.pose.get(b.id);
      assert.ok(Math.abs(near[0].y1 - near[0].y0 - st.tall) < 1e-9, 'as tall as it is drawn');
      assert.ok(!actors.pose.get(far.id)?.visible, 'the rest of the map stays culled');
      const e = new EyeCamera();
      e.update(actors.pose.get(a.id), a.id, 1.78, 1 / 60, flat, null, null, (x, z, d) => actors.bodiesNear(a.id, x, z, d));
      assert.ok(Math.abs(e.orbit) > 0.2, 'so the view starts round from the one behind');
    });
  } finally { Math.random = random; globalThis.setTimeout = later; }
}

console.log(`${checks} watch checks passed`);
