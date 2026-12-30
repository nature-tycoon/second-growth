// Each of the four animals walked out of the water and shaking in the real game, close up and at play zoom.
// nice -n 15 node tools/water-shake-game-shots.mjs <out folder>
import { mkdir, writeFile } from 'node:fs/promises';
import { openBrowser } from './browser-session.mjs';
const out = process.argv[2]; await mkdir(out, { recursive: true });
const browser = await openBrowser({ label: 'water-shake-game', software: false, width: 1280, height: 800 });
try {
  await browser.navigate('/');
  await browser.evaluate(`localStorage.setItem('second-growth-settings', JSON.stringify({ quality: 'high', qualityChosen: true, autosave: false, music: false, nature: false, analytics: false })); sessionStorage.setItem('second-growth-pending', JSON.stringify({map:'pnw',mode:'free',difficulty:'standard'}));`);
  await browser.navigate('/');
  await browser.waitFor('!!window.secondGrowth && (!document.getElementById("loading-screen") || document.getElementById("loading-screen").classList.contains("done"))', 'the game');
  for (const key of ['bear', 'coyote', 'otter', 'raccoon']) {
    const r = await browser.evaluate(`(async key => {
      const { game, renderer, ui } = window.secondGrowth, { isWater } = await import('/js/config.js'), { passable } = await import('/js/sim/animal-terrain.js'), { waterDepth, DEEP, SOAK } = await import('/js/sim/water-shake.js');
      if (ui.modalOpen) ui.closeModal();
      const wl = game.wildlife, w = game.world, d = game.catalog.animal[key]; game.speed = 0; game.weather = 'clear'; wl.agents = []; wl.ids.clear(); wl.recount(); wl.passageWait = 1e6; renderer.trailFx = [];
      const dry = (x, y) => w.inb(x, y) && !isWater(w.terrain[w.idx(x, y)]) && w.struct[w.idx(x, y)] < 0 && !w.tree[w.idx(x, y)] && !w.shrub[w.idx(x, y)], open = (x, y) => { let n = 0; for (let a = -2; a <= 3; a++) for (let b = -2; b <= 3; b++) if (w.inb(x + a, y + b) && w.tree[w.idx(x + a, y + b)]) n++; return n; };
      let best = null;
      const a = wl.spawn(d, 40, 30, { silent: true, age: Math.max(400, (d.mature || 0) * 156) });
      for (let j = 0; j < w.n; j++) { const x = j % w.w, y = j / w.w | 0; if (!isWater(w.terrain[j])) continue; a.x = x + .5; a.y = y + .5; if (waterDepth(w, a, d) <= d.shakesWater * DEEP) continue;
        for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const way = []; for (let k = 1; k <= 7; k++) way.push([x + dx * k, y + dy * k]); const o = way.findIndex(p => dry(...p)); if (o < 0 || o > 1 || !way.slice(o).every(p => dry(...p) && passable(w, w.idx(...p), a))) continue;
          const hs = way.slice(o, o + 4).map(p => w.heightAt(p[0] + .5, p[1] + .5)), rough = Math.max(...hs) - Math.min(...hs) + open(...way[o]) * .3; if (!best || rough < best.rough) best = { rough, x, y, way, h: Math.atan2(dy, dx) }; } }
      if (!best) return { error: 'no bank' };
      Object.assign(a, { x: best.x + .5, y: best.y + .5, heading: best.h, state: 'walk', path: best.way.map(p => w.idx(...p)).reverse(), soak: SOAK, wetAt: a.age, thirst: 0, drinkT: 0, alertT: 0, shakeAfter: 0 });
      const step = () => { game.speed = 1; game.update(1 / 60); renderer.draw(game, ui.state, 1 / 60); game.speed = 0; }, aim = zoom => { renderer.centerOn(a.x, a.y); renderer.zoom = zoom; renderer.updateCamera(); };
      aim(8); let n = 0; while (a.state !== 'shake' && n++ < 600) step();
      if (a.state !== 'shake') return { error: 'never shook: ' + a.state };
      const shots = [], status = ui.agentHTML(a).includes('Shaking off water');
      for (const [t, zoom] of [[.75, 8], [.9, 8], [1.05, 2.2]]) { aim(zoom); while (a.shake && a.shake.t < t) step(); step(); shots.push(renderer.gl.domElement.toDataURL('image/jpeg', .9)); }
      while (a.state === 'shake' && n++ < 900) step(); const after = a.state; for (let k = 0; k < 40; k++) step();
      return { shots, status, after, drops: renderer.trailFx.length, slot: renderer.actors.pose.get(a.id)?.drawFly };
    })('${key}')`, 180000);
    if (r.error) { console.log(key, r.error); continue; }
    console.log(key, `status line ${r.status ? 'right' : 'WRONG'}, afterwards ${r.after}, drawn back at rest ${!(r.slot < -1000)}`);
    for (const [i, s] of r.shots.entries()) await writeFile(`${out}/${key}-${['close1', 'close2', 'play'][i]}.jpg`, Buffer.from(s.split(',')[1], 'base64'));
  }
  browser.assertHealthy();
} finally { await browser.close(); }
