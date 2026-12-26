// Pictures of the things people build (fence, nest box, blind, boardwalk, culvert, visitor center) staged together
// in the real game on the Northwest map: play zoom, close up from two sides, eye level and snow. Run it before and
// after a change to their models (tools/built-studio/build.py). Drawing only: the sim is paused.
//   nice -n 15 node tools/built-shots.mjs <outDir> [map=pnw]
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { openBrowser } from './browser-session.mjs';

const out = resolve(process.argv[2] || 'tools/release-output/built-shots'), map = process.argv[3] || 'pnw';
await mkdir(out, { recursive: true });
const b = await openBrowser({ label: 'built-shots', width: 1100, height: 720, software: false });
try {
  await b.send('Page.enable');
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `
    localStorage.setItem('second-growth-settings', JSON.stringify({analytics:false,autosave:false,music:false,nature:false,quality:'high',shadows:true,fps:'30',v:2}));
    sessionStorage.setItem('second-growth-pending', JSON.stringify({map:'${map}',mode:'free',difficulty:'standard'}));` });
  await b.navigate('/');
  await b.waitFor('!!window.secondGrowth && document.getElementById("loading-screen").classList.contains("done")', 'Game boot');
  const at = await b.evaluate(`(async () => {
    const S = window.secondGrowth, g = S.game, w = g.world, r = S.renderer;
    const { T, F, LEVEL, isWater } = await import('/js/config.js');
    if (S.ui.modalOpen) S.ui.closeModal();
    g.speed = 0; g.autosave = false; g.wildlife.agents = []; r.dayCycleOn = false;
    document.head.insertAdjacentHTML('beforeend', '<style>body>*:not(canvas){visibility:hidden!important}canvas#fx{visibility:hidden}</style>');
    // the first dry, building-free 14 x 10 patch, cleared and levelled
    let x0 = -1, y0 = -1;
    for (let y = 6; y < w.h - 18 && x0 < 0; y++) for (let x = 6; x < w.w - 22 && x0 < 0; x++) {
      let ok = true;
      for (let j = y - 1; j < y + 11 && ok; j++) for (let i = x - 1; i < x + 15 && ok; i++) { const k = w.idx(i, j); if (isWater(w.terrain[k]) || w.struct[k] >= 0 || w.terrain[k] === T.ROAD || w.feature[k]) ok = false; }
      if (ok) { x0 = x; y0 = y; }
    }
    w.flattenRect(x0, y0, 14, 10);
    for (let j = y0 - 3; j < y0 + 14; j++) for (let i = x0 - 3; i < x0 + 18; i++) if (w.inb(i, j)) w.clearPlants(w.idx(i, j));
    const put = (x, y, f) => { w.feature[w.idx(x0 + x, y0 + y)] = f; };
    if (g.catalog.structures.center) w.addStructure('center', x0 + 1, y0 + 1, null, false);
    put(6, 2, F.NESTBOX); put(8, 2, F.BLIND); put(9, 2, F.BLIND); put(8, 0, F.BLIND); put(6, 0, F.NESTBOX);
    for (let x = 0; x < 13; x++) put(x, 9, F.FENCE); for (let y = 0; y < 9; y++) put(12, y, F.FENCE);
    for (let x = 1; x < 7; x++) put(x, 6, F.BOARDWALK); for (let y = 4; y < 6; y++) put(6, y, F.BOARDWALK); for (let x = 8; x < 11; x++) for (let y = 5; y < 7; y++) put(x, y, F.BOARDWALK);
    r.build?.(g); r.editDirty = true; r.flora.dirty = true;
    const cul = w.feature.indexOf(F.CULVERT);
    window.shot = {
      async frames(n) { for (let k = 0; k < n; k++) { g.speed = 1; r.draw(g, S.ui.state, 0.05); g.speed = 0; await new Promise(q => setTimeout(q, 20)); } },
      look(x, y, zoom, yaw) { r.eyeWalk = false; r.eyeOn = false; r.eye.reset(); r.fly = null; r.zoomGoal = null; r.followGlide = null; r.target.x = x; r.target.z = y; r.target.y = w.heightAt(x, y) * LEVEL; r.zoom = zoom; r.az = r.azTarget = yaw; r.updateCamera(); },
      eye(x, y, yaw, pitch = 0) { r.eyeAgent = null; r.eyeWalk = true; r.eyeOn = true; const X = Math.cos(yaw), Z = Math.sin(yaw), e = r.eye; e.reset(); Object.assign(e.pos, { x, z: y, y: w.heightAt(x, y) * LEVEL + 0.5 }); e.forward.set(X, 0, Z); e.look.set(x + X, e.pos.y + pitch, y + Z); },
    };
    return { x0, y0, cul: cul < 0 ? null : [cul % w.w + .5, Math.floor(cul / w.w) + .5], h: w.h };
  })()`);
  console.log(JSON.stringify(at));
  const { x0, y0, cul } = at, q = Math.PI / 4;
  const shot = async (name, move) => {
    await b.evaluate(`(async () => { ${move}; await window.shot.frames(30); })()`);
    const { data } = await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 88 });
    await writeFile(join(out, name + '.jpg'), Buffer.from(data, 'base64'));
  };
  const look = (x, y, z, a) => `window.shot.look(${x},${y},${z},${a})`, eye = (x, y, a, p) => `window.shot.eye(${x},${y},${a},${p || 0})`;
  await shot('play', look(x0 + 6.5, y0 + 5, 1, q));
  await shot('mid', look(x0 + 6.5, y0 + 5, 2, q));
  await shot('center', look(x0 + 2.5, y0 + 2, 4.5, q));
  await shot('center-left', look(x0 + 2.5, y0 + 2, 4.5, -q));
  await shot('center-back', look(x0 + 2.5, y0 + 2, 4.5, q + Math.PI));
  await shot('small', look(x0 + 8, y0 + 1.7, 4.5, q));
  await shot('small-back', look(x0 + 8, y0 + 1.7, 4.5, q + Math.PI));
  await shot('walk', look(x0 + 6, y0 + 6.2, 4.2, q));
  await shot('fence', look(x0 + 10, y0 + 8.5, 4.5, q));
  if (cul) { await shot('culvert', look(cul[0], cul[1], 4.5, q)); await shot('culvert-other', look(cul[0], cul[1], 4.5, -q)); await shot('culvert-back', look(cul[0], cul[1], 4.5, q + Math.PI)); }
  await shot('eye-center', eye(x0 + 4.6, y0 + 5.2, -2.1));
  await shot('eye-fence', eye(x0 + 11.2, y0 + 7.8, 2.6, -.1));
  await shot('snow', `window.secondGrowth.game.snow = 1; ${look(x0 + 6.5, y0 + 3.5, 2.6, q)}; await window.shot.frames(60)`);
  await shot('snow-center', look(x0 + 2.5, y0 + 2, 4.5, q));
  console.log('calls', await b.evaluate('window.secondGrowth.renderer.gl?.info.render.calls ?? window.secondGrowth.renderer.renderer?.info.render.calls'));
  if (b.errors?.length) console.log('page errors', b.errors.slice(0, 5));
} finally { await b.close(); }
