// A held eye turns in place. Compare each frame with the same view drawn without
// the map camera's haze. A sky opening or a glint can legitimately brighten a turn.
// --survey saves every heading for the longer visual audit, outside the CI run.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { openBrowser } from './browser-session.mjs';

async function setup(map, quality) {
  const imports = document.createElement('script');
  imports.type = 'importmap';
  imports.textContent = JSON.stringify({ imports: { three: '/vendor/three/three.module.js', 'three/addons/': '/vendor/three/addons/' } });
  document.head.append(imports);
  const { mulberry32 } = await import('/js/rng.js');
  Math.random = mulberry32(20261011);
  const { restoredGame } = await import('/tools/map-audit-fixtures.mjs');
  const { isWater } = await import('/js/config.js');
  const { Renderer } = await import('/js/render3d/scene.js');
  const { haze } = await import('/js/render3d/atmosphere.js');
  const g = restoredGame(map, 1987, 20261212), w = g.world;
  Object.assign(g, { day: 24, speed: 0, weather: 'clear', snow: 0 });
  const canvas = document.createElement('canvas');
  canvas.id = 'view';
  document.body.append(canvas);
  const r = new Renderer(canvas), ui = { clean: true, overlay: 'none' };
  await r.applySettings({ quality, qualityChosen: true, shadows: true, weather: true, dayCycle: true });
  await r.cinematicReady;
  r.autoRes = false;
  r.setRes(1);
  r.time = 17;
  r.zoom = 2;
  r.az = r.azTarget = Math.PI / 4;
  r.centerOn(w.w / 2, w.h / 2);
  r.draw(g, ui, .25);
  const sites = {};
  for (let i = 0; i < w.n; i++) {
    const x = i % w.w, z = Math.floor(i / w.w);
    if (Math.min(x, z, w.w - x, w.h - z) < 12 || isWater(w.terrain[i]) || w.tree[i] || w.shrub[i] || w.struct[i] >= 0) continue;
    let trees = 0, water = 0;
    for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) {
      const j = i + a * w.w + b;
      if (w.tree[j]) trees++;
      if (isWater(w.terrain[j])) water++;
    }
    const site = w.distWater[i] <= 1 ? 'bank' : trees > 15 ? 'wood' : 'open';
    const score = (site === 'bank' ? water - trees : site === 'wood' ? trees : -trees - water) - Math.hypot(x - w.w / 2, z - w.h / 2) / 20;
    if (!sites[site] || sites[site].score < score) sites[site] = { x: x + .5, z: z + .5, trees, water, score };
  }
  const sample = document.createElement('canvas');
  sample.width = 160; sample.height = 90;
  const ctx = sample.getContext('2d', { willReadFrequently: true });
  function measure(masked = false) {
    ctx.clearRect(0, 0, 160, 90);
    ctx.drawImage(canvas, 0, 0, 160, 90);
    const p = ctx.getImageData(0, 0, 160, 90).data;
    let n = 0, sum = 0, square = 0, color = 0;
    for (let i = 0; i < p.length; i += 4) {
      if (masked && p[i + 3] < 250) continue;
      n++;
      const a = p[i], b = p[i + 1], c = p[i + 2], y = .2126 * a + .7152 * b + .0722 * c;
      sum += y; square += y * y;
      color += Math.max(a, b, c) - Math.min(a, b, c);
    }
    if (!n) return [0, 0, 0, 0];
    const mean = sum / n;
    return [mean, Math.sqrt(square / n - mean * mean), color / n, ...(masked ? [n] : [])].map(v => +v.toFixed(3));
  }
  window.turn = (site, weather, step) => {
    const { x, z } = sites[site];
    r.eyeWalk = true;
    const eye = r.eye;
    eye.agentId = 'walk';
    // Start above the reef surface. A swimmer deliberately has no visible sky.
    eye.pos.set(x, Math.max(r.heightAtScene(x, z), r.seaY ?? -Infinity) + .6, z);
    eye.pitch = -.06;
    eye.yaw = 0;
    g.weather = weather === 'overcast' ? 'cloud' : 'clear';
    r.setTimeOfDay(({ dawn: 0, noon: .4, low: .845, overcast: .4, mist: .005 })[weather]);
    r.valleyMist.force = +(weather === 'mist');
    for (let i = 0; i < 4; i++) r.draw(g, ui, 4);
    const rows = [];
    for (let deg = 0; deg < 360; deg += step) {
      eye.yaw = deg * Math.PI / 180;
      r.draw(g, ui, 0);
      r.draw(g, ui, 0); // settle the shadow target and the previous camera origin
      const actual = measure(), veil = haze.uHazeAmount.value;
      haze.uHazeAmount.value = 0;
      r.gl.render(r.scene, eye.camera);
      const reference = measure();
      haze.uHazeAmount.value = veil;
      if (!r.eyeOn || !r.eyeSky.dome.visible || (quality === 'cinematic' && r.cinematicStatus !== 'full')) throw Error('Camera or detail fallback');
      rows.push([deg, ...actual, ...reference, veil]);
    }
    return rows;
  };
  // The foreground is where the second haze was strongest. Keep the actual
  // Watch camera and shadow map, then draw just the coat or the nearest plants
  // against transparency. Ignore antialiased edges and everything behind them.
  window.closeOrbit = async (weather, step) => {
    const { posing } = await import('/tools/website-moment-fixtures.mjs');
    const { loadElkLevel, loadedCoats } = await import('/js/render3d/animals/elk.js');
    const wl = g.wildlife;
    wl.agents = []; wl.flyovers = [];
    const { isMaleVariant } = await import('/js/data/animals.js');
    while (isMaleVariant(g.catalog.animal.elk, { id: wl.nextId, age: 480 })) wl.nextId++;
    const cow = posing(g)('elk', 52, 39, 'land', -1.3);
    wl.recount();
    g.weather = weather === 'overcast' ? 'cloud' : 'clear';
    r.setTimeOfDay(weather === 'low' ? .845 : .4);
    r.valleyMist.force = 0;
    r.setEyeLevel(cow);
    for (let i = 0; i < 4; i++) r.draw(g, ui, 4);
    const pool = [...r.actors.fauna.species.values()].find(p => p.motion.elk && (p.count || p.close?.count));
    await loadElkLevel(pool.geo.userData.elkStage, 'Elk');
    pool.closeUp();
    r.draw(g, ui, 0);
    await loadedCoats();
    const cam = r.eye.camera, rows = [];
    for (let deg = 0; deg < 360; deg += step) {
      r.eye.agentId = null;
      r.eyeLook.yaw = deg * Math.PI / 180 - Math.atan2(r.eye.heading.z, r.eye.heading.x);
      r.draw(g, ui, 0);
      r.draw(g, ui, 0);
      if (!r.eyeOn || !pool.close.count || (quality === 'cinematic' && r.cinematicStatus !== 'full')) throw Error('Expected close elk');
      const plants = new Set();
      for (const [key, p] of r.flora.pools) if (key !== 'contact') {
        for (const sub of p.subs.values()) if (sub.mesh) plants.add(sub.mesh);
      }
      for (const pool of r.flora.plantView.batches.keys()) for (const mesh of r.flora.plantView.meshes(pool)) if (mesh.material !== r.flora.contact) plants.add(mesh);
      const background = r.scene.background, far = cam.far;
      r.scene.background = null;
      for (const subject of ['elk', 'plants']) {
        const hidden = [];
        r.scene.traverseVisible(o => {
          if (o.isLight || !(o.isMesh || o.isPoints || o.isLine)) return;
          if (subject === 'elk' ? o !== pool.close.mesh : !plants.has(o)) hidden.push(o);
        });
        for (const o of hidden) o.visible = false;
        cam.far = subject === 'elk' ? far : 2;
        cam.updateProjectionMatrix();
        const veil = haze.uHazeAmount.value;
        const pair = [];
        for (const amount of [veil, 0]) {
          haze.uHazeAmount.value = amount;
          r.gl.render(r.scene, cam);
          pair.push(...measure(true));
        }
        rows.push([subject, deg, ...pair]);
        haze.uHazeAmount.value = veil;
        for (const o of hidden) o.visible = true;
      }
      r.scene.background = background;
      cam.far = far;
      cam.updateProjectionMatrix();
    }
    return rows;
  };
  return sites;
}

const survey = process.argv.includes('--survey');
const output = process.env.EYE_OUT || 'tools/release-output';
if (survey) await mkdir(output, { recursive: true });
const browser = await openBrowser({ label: 'eye-angle', root: process.env.EYE_ROOT, software: false, width: 480, height: 270 });
try {
  const maps = survey ? process.env.EYE_MAPS?.split(',') ?? ['pnw', 'weald', 'atlanta', 'serengeti', 'amazon', 'sumatra', 'chinandega', 'reef'] : ['pnw'];
  for (const map of maps) for (const quality of ['high', 'cinematic']) {
    await browser.navigate('/__check-blank');
    const sites = await browser.evaluate(`(${setup})('${map}', '${quality}')`);
    if (map === 'pnw') for (const site of ['open', 'wood', 'bank']) assert.ok(sites[site], site);
    const data = [];
    for (const site of Object.keys(sites)) {
      for (const weather of survey ? ['dawn', 'noon', 'low', 'overcast', 'mist'] : ['overcast']) {
        const rows = await browser.evaluate(`turn('${site}', '${weather}', 10)`);
        for (const row of rows) {
          data.push([site, weather, ...row]);
          if (!survey) {
            const [deg, y, contrast, color, refY, refContrast, refColor] = row;
            assert.ok(y - refY < 1 && refContrast - contrast < 1 && refColor - color < 1, `${quality} washout at ${deg}°: ${row}`);
            // Also catch a new veil outside the haze uniform. Even the darkest
            // overcast woods in this fixture retain ~32 RMS and ~42 RGB range.
            assert.ok(contrast > 23 && color > 32, `${quality} ${site} lost depth or color at ${deg}°: ${row}`);
          }
        }
      }
    }
    const close = [];
    if (map === 'pnw') for (const weather of survey ? ['overcast', 'low', 'noon'] : ['overcast']) {
      const rows = await browser.evaluate(`closeOrbit('${weather}', 10)`);
      for (const row of rows) {
        close.push([weather, ...row]);
        const [subject, deg, y, contrast, color, count, refY, refContrast, refColor] = row;
        const label = `${quality} ${subject} ${weather} ${deg}°`;
        assert.ok(count >= 50, `${label}: too few opaque samples (${count})`);
        if (!survey) {
          assert.ok(Math.abs(y - refY) < 1 && Math.abs(contrast - refContrast) < 1 && Math.abs(color - refColor) < 1,
            `${label}: haze changed foreground pixels (${row})`);
        }
      }
    }
    browser.assertHealthy();
    if (survey) await writeFile(`${output}/${map}-${quality}.json`, JSON.stringify({ sites, data, close }));
    console.log(map, quality, data.length, 'views,', close.length, 'foreground samples');
  }
} finally { await browser.close(); }
