// The measured fallback belongs to the optional renderer. It can't change a chosen level.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const { Renderer } = await import('../js/render3d/scene.js');
const { drawLookThrough, LOOK_LAYER } = await import('../js/render3d/look-through.js');
const T = await import('three');
const { sky } = await import('../js/render3d/atmosphere.js');
const doc = globalThis.document = { hidden:false };
let now = 0;
performance.now = () => now;
const r = Object.assign(Object.create(Renderer.prototype), {
  quality: 'cinematic', qualityChosen: true, autoRes: true, resScale: 1, baseDpr: 2, slowHinted: true,
  gl: { debug: { checkShaderErrors:false, onShaderError:null }, setPixelRatio(){}, shadowMap:{} },
  sun: new T.DirectionalLight(), tod: {}, cloudsOn: true, camera: new T.OrthographicCamera(),
  terrain: {}, flora: { plantShadows: { enabled: true, version: 0 } },
  cinematicSettings: {}, resize(){}, resStart:-6001,
});
r.sun.castShadow = true;
await r.startCinematic();
// Use neutral light to isolate the colour change from the map's seasonal palette.
{
  const sample = (elevation, night = 0, gloom = 1) => {
    const target = { sun: new T.Color(), sky: new T.Color(), ground: new T.Color(0, 0, 0) };
    const balance = { key: 1, fill: 1, haze: 0 };
    r.cinematic.balanceLight(target, balance, elevation, night, gloom);
    assert.equal(target.sky.getHex(), 0xffffff);
    return { ...target, ...balance };
  };
  const high = sample(54), low = sample(22), cloud = sample(22, 0, .95), moon = sample(6, 1);
  assert.ok(high.sun.equals(high.sky) && high.fill > 1 && high.ground.r > 0 && high.ground.r < 1);
  assert.ok(low.sun.r > low.sun.g && low.sun.g > low.sun.b && low.key > cloud.key);
  assert.ok(cloud.sun.r < low.sun.r && cloud.ground.r < low.ground.r);
  assert.ok(moon.sun.b > moon.sun.r && moon.fill < 1 && moon.haze > low.haze);
}
// Modulate only the receiver filter. Keep the fitted shadow camera and map.
const { shadow } = r.sun, base = shadow.radius, map = {};
shadow.map = map;
const radius = (span, elevation, cover) => {
  shadow.camera.right = span / 2; shadow.camera.left = -span / 2;
  r.tod.el = elevation; sky.uCloudCover.value = cover;
  r.cinematic.softenShadows();
  return shadow.radius;
};
const noon = radius(26, 52, 0);
assert.ok(r.shadowsStale());
const dawn = radius(26, 12, 0), rain = radius(26, 12, .68);
assert.equal(shadow.map, map);
assert.ok(!r.shadowsStale(), 'a different filter must not invalidate the depth map');
assert.ok(base < noon && noon < dawn && dawn < rain && rain <= base + .75);
r.cloudsOn = false;
assert.equal(radius(26, 12, .68), dawn);
r.cloudsOn = true;
r.sun.castShadow = false;
assert.equal(radius(26, 12, .68), base);
r.sun.castShadow = true;
assert.equal(radius(52, 12, .68), base);
assert.equal(radius(26, 12, .68), rain);
r.cinematic.resetWorld();
assert.equal(shadow.radius, base);
assert.equal(radius(26, 12, 0), dawn);
const play = (interval, n) => {
  for(let k=0;k<n;k++) { now+=interval; r.autoResolution(); }
};
assert.equal(r.cinematicStatus,'full');
assert.ok(r.gl.debug.checkShaderErrors);
play(1000/30,450);
assert.equal(r.cinematicSlow,0);
const slow = () => { if (!r.resWin) play(50,1); play(50,40); };
r.resWin=null;
slow(); assert.equal(r.cinematicSlow,1);
now+=2050; play(50,1); assert.equal(r.cinematicSlow,0); slow(); assert.equal(r.cinematicSlow,1); // a missing frame breaks the sequence
doc.hidden=true; play(50,140); doc.hidden=false;
slow(); assert.equal(r.cinematicStatus,'full');
slow(); assert.equal(r.cinematicStatus,'reduced');
assert.equal(shadow.radius, base);
assert.equal(radius(26, 12, .68), base);
assert.deepEqual(r.cinematic.groups,{plants:false,water:false,atmosphere:false,camera:true});
r.configureCinematic(r.cinematic.full); // a volume change
play(1000/60,900);
assert.equal(r.cinematicStatus,'reduced');
r.resWin=null;
slow(); slow();
assert.equal(r.cinematicStatus,'off');
assert.equal(r.quality,'cinematic');
assert.equal(r.resScale,1);
assert.equal(r.gl.debug.checkShaderErrors,false);
play(50,120); assert.ok(r.resScale<1, 'ordinary resolution fallback still works');
await r.startCinematic();
assert.equal(r.cinematicStatus,'off','late load cannot trap a reduced resolution');
r.resScale=1;
await r.startCinematic();
assert.ok(r.cinematic.full);
r.cinematicSettings.cinematicWater=false; r.configureCinematic(true);
assert.equal(r.cinematic.groups.water,false);
assert.equal(radius(26, 12, 0), dawn);
r.stopCinematic();
assert.equal(shadow.radius, base);
let resolve;
r.loadCinematic=()=>new Promise(done=>{ resolve=done; });
const pending=r.startCinematic();
r.stopCinematic('lost');
resolve({ Cinematic:class { constructor(){ throw Error('stale request ran'); } } });
await pending;
assert.equal(r.cinematicStatus,'lost');
assert.equal(r.cinematic,null);
const log=console.error;
try {
  console.error=()=>{};
  r.loadCinematic=async()=>{throw Error('offline');};
  await r.startCinematic();
  assert.equal(r.cinematicStatus,'failed');
} finally { console.error=log; }
delete r.loadCinematic;
await r.startCinematic();
r.gl.debug.onShaderError({getProgramInfoLog:()=>'bad shader',getShaderInfoLog:()=>''});
assert.match(r.cinematic.shaderError.message,/bad shader/);
r.stopCinematic();
// If compilation fails during the second lens pass, resume with the normal scene.
const cam=new T.PerspectiveCamera(), scene=new T.Scene(), light=new T.DirectionalLight();
scene.add(light);
const mat=new T.MeshBasicMaterial(), geo=new T.BoxGeometry(), mesh=new T.InstancedMesh(geo,mat,1);
const pool={mesh,mat,geo,scene,count:1};
let calls=0;
const gl={autoClear:true,shadowMap:{needsUpdate:true},render(){if(++calls===2) throw Error('lens');}};
assert.throws(()=>drawLookThrough(gl,scene,cam,{tracked:[{pool,k:0}]},1),/lens/);
assert.ok(gl.autoClear && gl.shadowMap.needsUpdate && mat.colorWrite && mat.depthWrite);
assert.equal(cam.layers.mask,1); assert.equal(light.layers.isEnabled(LOOK_LAYER),false);
assert.ok(!pool.lookGhost.mesh.visible && !mat.transparent);
console.log('PASS Cinematic shadow radius, draw windows, pauses, manual choices, lazy load, failure and lens recovery');

// Scheduled landscapes stay bounded and give way to the ordinary director.
{
  globalThis.window = { addEventListener() {} };
  const { Watch } = await import('../js/ui/watch.js');
  const { Cinematic } = await import('../js/render3d/cinematic.js');
  const { T } = await import('../js/config.js');
  const w = { w: 40, h: 40, tree: new Uint8Array(1600), shrub: new Uint8Array(1600), terrain: new Uint8Array(1600) };
  const score = Cinematic.prototype.landscapeScore;
  assert.equal(score(w, 20, 20), 0);
  w.tree.fill(1);
  assert.equal(score(w, 20, 20), 0);
  for (let y = 0; y < 40; y++) for (let x = 20; x < 40; x++) {
    w.tree[y * 40 + x] = 0;
    w.terrain[y * 40 + x] = T.POND;
  }
  assert.ok(score(w, 20, 20) >= 21);
  let samples = 0, centre;
  const cinematic = { groups: { camera: true }, landscapeScore(...args) { samples++; return score(...args); } };
  const watch = new Watch({ world: w }, { cinematic, setEyeLevel() {}, flyTo(x) { centre = x; } }, { quietNow: () => false });
  watch.caption = () => {};
  const random = Math.random;
  try {
    let n = 0;
    Math.random = () => n++ < 2 ? 0 : .5;
    watch.wideShot(true);
    assert.equal(samples, 12);
    assert.ok(centre >= 20 && centre <= 27);
    assert.equal(n, 4); // two coordinates, zoom and turn
    assert.equal(watch.shot.len, 15);
    assert.equal(watch.shot.drift, 0);
    watch.wideShot(false);
    assert.equal(watch.shot.len, 11);
    watch.ui.opening = { running: true };
    watch.wideShot(true);
    watch.ui.opening.running = false;
    cinematic.groups.camera = false;
    watch.wideShot(true);
    assert.equal(samples, 12);
  } finally { Math.random = random; }
  console.log('PASS Watch landscape sampling, dwell, fallback, opening and opt-out');
}
