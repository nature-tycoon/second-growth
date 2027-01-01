// Animals drinking at a bank in the real game, from the side, close up (tools/drink-reach-check.mjs measures them).
// Each is stood by the game's own bankSpot and aimDrink on the bank tile given, so two checkouts give a before and after.
// nice -n 15 node tools/drink-reach-shots.mjs <out folder> <map:species[:x,y]>…   (no place: the first bank with open ground)
import { mkdir, writeFile } from 'node:fs/promises';
import { openBrowser } from './browser-session.mjs';
const [out, ...want] = process.argv.slice(2); await mkdir(out, { recursive: true });
const browser = await openBrowser({ label: 'drink-reach-shots', software: false, width: 1100, height: 700 });
try {
  for (const item of want) {
    const [map, key, at] = item.split(':');
    await browser.navigate('/');
    await browser.evaluate(`localStorage.setItem('second-growth-settings', JSON.stringify({ quality: 'high', qualityChosen: true, autosave: false, music: false, nature: false, analytics: false })); sessionStorage.setItem('second-growth-pending', JSON.stringify({ seed: 7, mode: 'free', difficulty: 'standard', map: '${map}' }))`);
    await browser.navigate('/');
    await browser.waitFor('!!window.secondGrowth && (!document.getElementById("loading-screen") || document.getElementById("loading-screen").classList.contains("done"))', 'the game');
    const r = await browser.evaluate(`(async () => {
      const { game, renderer, ui } = window.secondGrowth, { aimDrink } = await import('/js/sim/steering.js');
      if (ui.modalOpen) ui.closeModal();
      const wl = game.wildlife, w = game.world, d = game.catalog.animal['${key}']; game.speed = 0; game.weather = 'clear';
      wl.agents = []; wl.ids.clear(); wl.recount(); wl.passageWait = 1e6;
      const a = wl.spawn(d, 40, 30, { silent: true, age: (d.mature || 1) * 1000 }); wl.agents = [];
      const clear = j => { const x = j % w.w, y = j / w.w | 0; for (let q = -2; q <= 2; q++) for (let p = -2; p <= 2; p++) { const i = w.inb(x + p, y + q) ? w.idx(x + p, y + q) : -1; if (i < 0 || w.tree[i] || w.shrub[i] || w.struct[i] >= 0) return false; } return true; };
      const at = ${at ? `[${at}]` : 'null'}; let j = at ? w.idx(...at) : -1, spot = null;
      for (let i = 0; i < w.n && !spot; i++) { const k = at ? j : i; if (!at && (w.distWater[k] !== 1 || !clear(k))) continue; wl.spacingDirty = true; spot = wl.bankSpot(a, k); j = k; if (at) break; }
      if (!spot) return { error: 'no bank' };
      a.x = spot.x; a.y = spot.y; aimDrink(w, a, spot.water); a.drinkT = 1e6; a.wait = 1e6; a.state = 'idle'; wl.agents = [a];
      renderer.centerOn(a.x, a.y); renderer.az = -a.heading; renderer.zoom = 14; renderer.updateCamera();
      game.speed = 1;
      for (let k = 0; k < 150; k++) { renderer.draw(game, ui.state, 1 / 30); if (k % 30 === 0) await new Promise(r => setTimeout(r, 60)); }
      renderer.draw(game, ui.state, 1e-6); game.speed = 0;
      return { tile: [j % w.w, j / w.w | 0], url: renderer.gl.domElement.toDataURL('image/jpeg', .9) };
    })()`);
    if (r.error) { console.log(item, r.error); continue; }
    await writeFile(`${out}/${map}-${key}.jpg`, Buffer.from(r.url.split(',')[1], 'base64'));
    console.log(item, 'bank tile', r.tile.join(','));
  }
} finally { await browser.close(); }
