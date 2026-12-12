// Exercise the real settings controls without changing the player's browser profile.
// LIGHT_BENCH=1 also times alternating draws of a single paused forest on the hardware GPU.
import assert from 'node:assert/strict';
import { openBrowser } from './browser-session.mjs';

const pixelRatio = Number(process.env.LIGHT_DPR || 2);
const bench = process.env.LIGHT_BENCH === '1';
const browser = await openBrowser({ label: 'light-detail', software: !bench, width: 1120, height: 700, pixelRatio });
try {
  await browser.evaluate(`localStorage.setItem('second-growth-settings', JSON.stringify({
    v:2, analytics:false, autosave:false, music:false, nature:false, quality:'fast',
    qualityChosen:true, shadows:true, wind:true, fps:'auto', moments:false
  }));
  sessionStorage.setItem('second-growth-pending', JSON.stringify({map:'pnw',mode:'free',runSeed:1234}));`);
  await browser.navigate('/');
  await browser.waitFor('window.secondGrowth && !document.querySelector("#loading-screen:not(.done)")', 'Game did not boot');
  const rows = await browser.evaluate(`(async () => {
    const {game, renderer:r, ui} = window.secondGrowth;
    if (ui.modalOpen) ui.closeModal();
    const {releaseGame} = await import('/tools/release-fixtures.mjs');
    const fx = releaseGame('pnw', 'forest');
    if (!game.restoreSave(fx.game.saveData())) throw Error('Forest failed to load');
    ui.afterNewGame();
    game.speed = 0;
    r.fly = r.zoomGoal = null;
    r.zoom = 0.7;
    r.centerOn(...fx.center);
    r.updateCamera();
    ui.openSettings('graphics');
    const detail = document.querySelector('[data-s=quality]');
    const gl = r.gl.getContext(), px = new Uint8Array(4);
    const samples = [];
    for (const quality of ${JSON.stringify(bench ? ['fast','light','fast','light','fast','light','fast'] : ['fast','light','fast'])}) {
      detail.value = quality;
      detail.dispatchEvent(new Event('change'));
      const ms = [];
      for (let i = 0; i < ${bench ? 12 : 2}; i++) {
        const t = performance.now();
        r.draw(game, ui.state, 0);
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
        if (i >= 4) ms.push(performance.now() - t);
      }
      const shadow = document.querySelector('[data-s=shadows]');
      samples.push({quality:r.quality, dpr:r.dpr, shadows:r.sun.castShadow, wind:r.windOn,
        checked:shadow.checked, disabled:shadow.disabled, cap:r.frameCap().target_fps,
        far:r.flora.view[0] === 3, grass:r.flora.view[1], triangles:r.gl.info.render.triangles, error:gl.getError(),
        median:ms.length ? +ms.sort((a,b)=>a-b)[ms.length >> 1].toFixed(2) : null});
    }
    return samples;
  })()`, 120000);
  console.table(rows);
  for (const [i, row] of rows.entries()) {
    const light = i % 2 === 1;
    assert.equal(row.quality, light ? 'light' : 'fast');
    assert.equal(row.error, 0);
    assert.equal(row.dpr, light ? 1 : Math.min(1.5, pixelRatio));
    assert.equal(row.far, light);
    assert.equal(row.grass, !light);
    assert.equal(row.disabled, light);
    for (const field of ['shadows', 'wind', 'checked']) assert.equal(row[field], !light);
    if (light) assert.equal(row.cap, 30);
  }
  browser.assertHealthy();
  console.log('PASS Light detail and restored Fast settings');
} finally { await browser.close(); }
