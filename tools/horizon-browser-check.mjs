// The horizon (decision 0058): the land's far edge melts into the sky behind the canvas, and the two
// must meet without a seam. The backdrop's colour is worked out in JS (backdrop.js screenColor: three's
// neutral tone mapping, the map's grade, sRGB); the land's comes out of the shaders. This melts the
// whole land for one frame (test only), reads the drawn pixel and holds it to the backdrop's colour,
// at midday, golden hour and night. Also: the backdrop shows in the usual view, the melt is off at eye
// level, and a session without the intro film opens at LATE_START.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { openBrowser, projectRoot } from './browser-session.mjs';

const b = await openBrowser({ label: 'horizon', width: 900, height: 600 });
try {
  await b.navigate('/');
  await b.evaluate(`localStorage.setItem('second-growth-settings', JSON.stringify({ analytics: false, autosave: false, quality: 'fast', qualityChosen: true, shadows: true, wind: true, weather: false, dayCycle: true, fps: '60', muted: true, music: false, nature: false })); sessionStorage.setItem('second-growth-pending', JSON.stringify({ map: 'pnw', mode: 'free', difficulty: 'standard' }));`);
  await b.navigate('/');
  await b.waitFor(`window.secondGrowth?.game.map === 'pnw' && window.secondGrowth.renderer.lightReady && (!document.getElementById("loading-screen") || document.getElementById("loading-screen").classList.contains("done"))`, 'the game loads');
  const start = await b.evaluate(`(() => { const { ui, renderer: r } = window.secondGrowth; return { intro: !!ui.intro, u: r.todClock / 360 }; })()`);
  const LATE_START = Number((await readFile(projectRoot + 'js/render3d/scene.js', 'utf8')).match(/export const LATE_START = ([\d.]+);/)?.[1]);
  assert.ok(LATE_START > 0, 'LATE_START is where this check expects it (scene.js)');
  if (!start.intro) assert.ok(Math.abs(start.u - LATE_START) < 0.02, `no intro film: the day opens at LATE_START (${start.u.toFixed(3)})`);

  // (a misty dawn too: the valley mist (0065) is mixed in under the melt, so the far edge still meets the backdrop)
  for (const [name, u, mist = null] of [['midday', 0.4], ['golden hour', 0.8], ['night', 0.91], ['misty dawn', 0.005, 1]]) {
    const r = await b.evaluate(`(async () => {
      const { game: g, ui, renderer: r } = window.secondGrowth;
      const { haze } = await import('/js/render3d/atmosphere.js');
      g.speed = 0; r.setEyeLevel?.(null); r.todClock = ${u} * 360; r.valleyMist.force = ${mist};
      // (the light eases toward the hour: a few long frames settle it)
      for (let i = 0; i < 40; i++) r.draw(g, ui.state, 0.5);
      const real = Object.getOwnPropertyDescriptor(haze.uMelt, 'value');
      Object.defineProperty(haze.uMelt, 'value', { get() { return 1e4; }, set() {}, configurable: true });
      try {
        r.draw(g, ui.state, 0);
        const gl = r.gl.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, px = new Uint8Array(4);
        const at = [[0.5, 0.5], [0.3, 0.6], [0.7, 0.4]].map(([fx, fy]) => { gl.readPixels(Math.round(W * fx), Math.round(H * fy), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return [...px]; });
        return { at, want: r.backStops[0], shown: getComputedStyle(r.backdrop.el).display !== 'none' && !!r.backdrop.el.style.background };
      } finally { delete haze.uMelt.value; Object.defineProperty(haze.uMelt, 'value', real); r.valleyMist.force = null; }
    })()`);
    assert.ok(r.shown, `${name}: the backdrop is shown in the usual view`);
    for (const p of r.at) {
      const d = Math.max(...[0, 1, 2].map(k => Math.abs(p[k] - r.want[k])));
      assert.ok(d <= 3, `${name}: a melted pixel ${p.slice(0, 3)} matches the backdrop ${r.want} (off by ${d}: screenColor no longer copies the tone mapping or grade)`);
    }
    console.log(`PASS ${name}: melted land ${r.at[0].slice(0, 3)} = backdrop ${r.want}`);
  }

  const eye = await b.evaluate(`(async () => {
    const { game: g, ui, renderer: r } = window.secondGrowth;
    const { haze } = await import('/js/render3d/atmosphere.js');
    const { spawnPassage } = await import('/js/sim/bird-passage.js');
    const { PASSAGE_SPECIES } = await import('/js/data/bird-passage.js');
    const [a] = spawnPassage(g.wildlife, PASSAGE_SPECIES.canada_goose, { angle: 0, n: 1, y: 30 });
    a.x = 32;
    g.weather = 'clear'; r.todClock = 0.4 * 360;
    r.setEyeLevel(a);
    // (the eye camera takes over within a frame or two, once the animal is posed)
    for (let i = 0; i < 4; i++) r.draw(g, ui.state, 0.05);
    if (!r.eyeOn) throw new Error('could not follow passing goose');
    r.draw(g, ui.state, 2); // settle both cameras’ weather from the misty dawn above
    const veil = haze.uHazeAmount.value, { near, far } = r.scene.fog;
    const melt = haze.uMelt.value, t = haze.uLightTint.value, tint = [t.r, t.g, t.b];
    // Look straight ahead at the dome alone. Just below the horizon its colour
    // is constant and the moon, clouds and stars cannot affect the sample.
    r.setTimeOfDay(.91);
    r.draw(g, ui.state, 2);
    const cam = r.eye.camera.clone();
    cam.quaternion.identity();
    r.gl.render(r.eyeSky.dome, cam);
    const gl = r.gl.getContext(), px = new Uint8Array(4);
    gl.readPixels(gl.drawingBufferWidth >> 1, (gl.drawingBufferHeight >> 1) - 2, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const fog = r.scene.fog.color.clone().convertLinearToSRGB().toArray().map(x => Math.round(x * 255));
    r.setTimeOfDay(.4);
    r.setEyeLevel(null); r.draw(g, ui.state, 0.05);
    return { melt, tint, veil, near, far, fog, sky: [...px], overhead: haze.uHazeAmount.value, back: haze.uMelt.value };
  })()`);
  assert.ok(eye.sky[3] === 255 && eye.fog.every((v, i) => Math.abs(v - eye.sky[i]) <= 3),
    `night fog ${eye.fog} meets the rendered eye-level sky ${eye.sky}`);
  assert.equal(eye.veil, 0, 'no overhead haze while following a goose');
  assert.deepEqual([eye.near, eye.far], [15, 34], 'clear air and a hidden far plane');
  assert.ok(eye.overhead > 0 && eye.overhead < .11, 'subtle overhead haze returns immediately');
  // (the light's wash, season, golden hour and night, is the usual view's alone: off at once at eye level)
  assert.ok(eye.tint.every(v => v === 1), `no light tint at eye level, even from night (${eye.tint.map(v => v.toFixed(3))})`);
  assert.equal(eye.melt, 0, 'no melt at eye level');
  assert.ok(eye.back > 0, 'the melt returns with the usual view');
  console.log('PASS goose tracking and return to overhead');
  b.assertHealthy();
} finally { await b.close(); }
