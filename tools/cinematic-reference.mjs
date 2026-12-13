// A staged study of the stock pond on the restored PNW farm. No gameplay or saves.
//   nice -n 15 node tools/cinematic-reference.mjs high original
//   nice -n 15 node tools/cinematic-reference.mjs fast trial eye,close --repeat
// Output: tools/release-output/cinematic/<tag>/<view>.{png,json}. CIN_DPR=2 for a Retina screen.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { openBrowser, projectRoot } from './browser-session.mjs';

const args = process.argv.slice(2);
const [quality = 'high', tag = quality, views = 'dawn,day,close,eye'] = args.filter(x => x !== '--repeat');
const pixelRatio = Number(process.env.CIN_DPR || 1);
assert.ok(['light', 'fast', 'balanced', 'high', 'cinematic'].includes(quality), 'Unknown detail level');
assert.match(tag, /^[a-z0-9][a-z0-9_-]*$/i, 'Choose a folder name under tools/release-output/cinematic');
assert.ok([1, 2].includes(pixelRatio), 'CIN_DPR must be 1 or 2');
const names = views.split(',');
for (const name of names) assert.ok(['dawn', 'day', 'close', 'eye', 'dusk', 'night', 'cloud'].includes(name), 'Unknown view ' + name);

// Run in a new blank page per picture. No previous scene's material, lighting, weather,
// shadow cache or animal pose, even if a single view is recaptured out of order.
async function picture(quality, name) {
  const map = document.createElement('script');
  map.type = 'importmap';
  map.textContent = JSON.stringify({ imports: { three: '/vendor/three/three.module.js', 'three/addons/': '/vendor/three/addons/' } });
  document.head.append(map);
  const { mulberry32 } = await import('/js/rng.js');
  const drawSeed = 20261011;
  Math.random = mulberry32(drawSeed);
  const { restoredGame } = await import('/tools/map-audit-fixtures.mjs');
  const { posing } = await import('/tools/website-moment-fixtures.mjs');
  const { isMaleVariant } = await import('/js/data/animals.js');
  const { T } = await import('/js/config.js');
  const { Renderer } = await import('/js/render3d/scene.js');
  const { windGust } = await import('/js/render3d/flora.js');
  const { mistEnvelope } = await import('/js/render3d/valley-mist.js');
  const g = restoredGame('pnw', 1987, 20261212), w = g.world, wl = g.wildlife;
  Object.assign(g, { day: 24, speed: 0, weather: name === 'cloud' ? 'cloud' : 'clear', snow: 0 });
  wl.agents = []; wl.flyovers = []; g.visitors.agents = []; g.residents = [];
  const placed = [], pose = posing(g, placed);
  while (isMaleVariant(g.catalog.animal.elk, { id: wl.nextId, age: 480 })) wl.nextId++;
  const cow = pose('elk', 96, 33, 'land', -2.49);
  wl.recount();
  const rng = [g.rng.state(), g.wildRng.state()];
  const canvas = document.createElement('canvas');
  canvas.id = 'view'; document.body.append(canvas);
  const r = new Renderer(canvas), gl = r.gl.getContext();
  r.gl.debug.checkShaderErrors = true;
  r.gl.debug.onShaderError = (gl, program, vs, fs) => {
    throw Error([gl.getProgramInfoLog(program), gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs)].join('\n'));
  };
  await r.applySettings({ quality, qualityChosen: true, shadows: true, wind: true, weather: true, dayCycle: true });
  if (quality === 'cinematic' && !r.cinematic?.full) throw Error('Cinematic did not load');
  r.autoRes = false; r.setRes(1);
  const close = name === 'close', eye = name === 'eye' || close;
  const hour = name === 'dawn' || name === 'eye' ? .012 : name === 'dusk' ? .79 : name === 'night' ? .91 : .4;
  r.time = 17; r.setTimeOfDay(hour); r.valleyMist.force = .72 * mistEnvelope(hour);
  r.az = r.azTarget = -.22; r.zoom = 1.95; r.centerOn(93.5, 36.5);
  if (eye) { r.setEyeLevel(cow); r.eyeLook.yaw = close ? 3.63 : 4.44; r.eyeLook.pitch = .014; }

  // With the world paused, ease the eye camera and light in fixed steps.
  // For the portrait switch from follow to walking and step forward for a quarter second.
  const ui = { clean: true, overlay: 'none' };
  for (let k = 0; k < 12; k++) {
    if (close && k === 2) {
      if (!r.walkEye()) throw Error('Eye camera did not engage');
      r.eyeMove = { fwd: 1, side: 0, turn: 0 }; r.eyeLook.pitch = -.22;
    } else if (close && k === 3) r.eyeMove = null;
    r.diagnosticTime = 1000 + k * 250; r.draw(g, ui, .25);
  }
  const photo = r.capture(g, ui, false);
  if (quality === 'cinematic' && (!r.cinematic?.full || !Object.values(r.cinematic.groups).every(Boolean))) throw Error('Cinematic fallback in reference');
  if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw Error('WebGL error');
  if (r.floraPending || r.flora.waitingRegions?.size) throw Error('Unfinished vegetation');
  if (g.rng.state() !== rng[0] || g.wildRng.state() !== rng[1]) throw Error('Drawing consumed simulation randomness');
  if (!!r.eyeOn !== eye || !!r.eyeWalk !== close) throw Error('Wrong camera');
  const camera = eye ? r.eye.camera : r.camera;
  const project = p => p.clone().project(camera);
  const inside = p => Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) < 1;
  const subject = r.actors.pose.get(cow.id);
  if (!subject?.visible || !inside(project(subject.center))) throw Error('Elk outside the frame');
  let pondTiles = 0;
  for (let i = 0; i < w.n; i++) if (w.terrain[i] === T.POND) {
    const x = i % w.w + .5, z = Math.floor(i / w.w) + .5, y = r.terrain.waterAt(x, z);
    if (Number.isFinite(y) && inside(project(r.v3.set(x, y, z)))) pondTiles++;
  }
  if (!pondTiles) throw Error('No drawn pond surface in the frame');
  const { render, programs } = r.gl.info;
  return {
    png: photo.toDataURL('image/png'), name, staged: true, map: g.map, seed: g.seed, runSeed: g.runSeed, drawSeed, rng,
    day: g.day, hour: r.todU, time: r.time, weather: g.weather, snow: g.snow, mist: r.valleyMist.lift,
    wind: r.windOn, gust: windGust.value, shadows: r.sun.castShadow, shadowSize: r.sun.shadow.mapSize.x,
    subjects: [{ ...placed[0], id: cow.id, x: cow.x, y: cow.y, age: cow.age, heading: cow.heading, state: cow.state }],
    elkCenter: subject.center.toArray(), elkNdc: project(subject.center).toArray(), pondTiles,
    camera: { eye, walking: !!r.eyeWalk, position: camera.position.toArray(), rotation: camera.quaternion.toArray(), projection: camera.projectionMatrix.toArray() },
    viewport: [innerWidth, innerHeight], dpr: devicePixelRatio, pixelRatio: r.dpr, buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
    quality: r.quality, groups: r.cinematic?.groups, gpu: r.gpuName(), calls: render.calls, triangles: render.triangles, programs: programs.length,
  };
}

const git = (...args) => execFileSync('git', args, { cwd: projectRoot, encoding: 'utf8' }).trim();
const revision = git('rev-parse', 'HEAD'), gameChanges = git('status', '--porcelain', '--', 'js', 'vendor');
const out = join(projectRoot, 'tools/release-output/cinematic', tag);
await mkdir(out, { recursive: true });
const browser = await openBrowser({ label: 'cinematic', software: false, width: 1440, height: 900, pixelRatio });
try {
  async function shot(name) {
    await browser.navigate('/__check-blank');
    const { png, ...meta } = await browser.evaluate(`(${picture})(${JSON.stringify(quality)}, ${JSON.stringify(name)})`);
    browser.assertHealthy();
    assert.equal(meta.quality, quality);
    assert.deepEqual(meta.viewport, [1440, 900]);
    assert.equal(meta.dpr, pixelRatio);
    assert.equal(meta.shadows, quality !== 'light');
    assert.equal(meta.wind, quality !== 'light');
    assert.deepEqual(meta.buffer, meta.viewport.map(d => d * meta.pixelRatio));
    const bytes = Buffer.from(png.split(',')[1], 'base64');
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    return { bytes, meta: { ...meta, revision, gameChanges, sha256 } };
  }
  for (const name of names) {
    const { bytes, meta } = await shot(name);
    if (args.includes('--repeat')) assert.deepEqual((await shot(name)).meta, meta, name + ' changed across fresh captures');
    await writeFile(join(out, name + '.png'), bytes);
    await writeFile(join(out, name + '.json'), JSON.stringify(meta, null, 2) + '\n');
    console.log(name, quality, meta.buffer.join('x'), meta.pondTiles, 'pond tiles in frame,', meta.calls, 'calls,', meta.sha256.slice(0, 12));
  }
} finally { await browser.close(); }
