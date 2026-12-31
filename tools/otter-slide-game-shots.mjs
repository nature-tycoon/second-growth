// An otter sliding down a real bank in the real game, close up and at play zoom, on the starting map; and how it is drawn frame by frame.
// nice -n 15 node tools/otter-slide-game-shots.mjs <out folder>
import { mkdir, writeFile } from 'node:fs/promises';
import { openBrowser } from './browser-session.mjs';
const out = process.argv[2]; await mkdir(out, { recursive: true });
const browser = await openBrowser({ label: 'otter-slide-game', software: false, width: 1280, height: 800 });
try {
  await browser.navigate('/');
  await browser.evaluate(`localStorage.setItem('second-growth-settings', JSON.stringify({ quality: 'high', qualityChosen: true, autosave: false, music: false, nature: false, analytics: false })); sessionStorage.setItem('second-growth-pending', JSON.stringify({map:'pnw',mode:'free',difficulty:'standard'}));`);
  await browser.navigate('/');
  await browser.waitFor('!!window.secondGrowth && (!document.getElementById("loading-screen") || document.getElementById("loading-screen").classList.contains("done"))', 'the game');
  for (const [name, terrain, skip] of [['creek', 'CREEK', 0], ['river', 'RIVER', 0], ['river2', 'RIVER', 9]]) {
    const r = await browser.evaluate(`(async (kind, skip) => {
      const { game, renderer, ui } = window.secondGrowth, { T } = await import('/js/config.js'), { findSlide } = await import('/js/sim/otter-slide.js'), { passable } = await import('/js/sim/animal-terrain.js'), { groundAt } = await import('/js/sim/waterline.js');
      if (ui.modalOpen) ui.closeModal();
      const wl = game.wildlife, w = game.world, d = game.catalog.animal.otter; game.speed = 0; game.weather = 'clear'; wl.agents = []; wl.ids.clear(); wl.recount(); wl.passageWait = 1e6; renderer.trailFx = [];
      const a = wl.spawn(d, 40, 30, { silent: true, age: 500 }); let L = null;
      for (let j = 0; j < w.n && !L; j++) { const x = j % w.w, y = j / w.w | 0; if (x < 3 || y < 8 || x > w.w - 4 || y > w.h - 3 || w.distWater[j] !== 1 || !passable(w, j, a)) continue; a.x = x + .5; a.y = y + .5; const l = findSlide(w, a, d); if (!l || l.run < 1.3) continue; const e = w.idx(Math.floor(l.x + Math.cos(l.h) * (l.run + .5)), Math.floor(l.y + Math.sin(l.h) * (l.run + .5))); if (w.terrain[e] === T[kind] && skip-- <= 0) L = l; }
      if (!L) return { error: 'no bank' };
      Object.assign(a, { x: L.x, y: L.y, heading: L.h, state: 'slide', path: null, alertT: 0, drinkT: 0, slideAfter: 1e9, soak: 0, shakeAfter: 1e9 });
      a.slide = { phase: 'turn', x: L.x, y: L.y, h: L.h, run: L.run, out: L.out, v: 0, t: 0, more: 0, led: false };
      const { drawnDepth } = await import('/js/sim/drawn-water.js'); let apart = 0, looked = 0; // (the drawn waterline as the simulation has it, against the sheet itself)
      for (let j = 0; j < w.n; j++) if (w.distWater[j] <= 2) for (const u of [.2, .5, .8]) { const x = j % w.w + u, y = (j / w.w | 0) + .5, t = renderer.terrain.depthAt(x, y); looked++; if ((t > .004) !== (drawnDepth(w, x, y) > .004)) apart++; }
      const cx = L.x + Math.cos(L.h) * L.run * .8, cy = L.y + Math.sin(L.h) * L.run * .8, shots = [], rows = []; let status = false, drops = 0;
      const aim = (zoom, x = cx, y = cy) => { renderer.centerOn(x, y); renderer.zoom = zoom; renderer.updateCamera(); };
      const step = () => { game.speed = 1; game.update(1 / 60); renderer.draw(game, ui.state, 1 / 60); game.speed = 0; const st = renderer.actors.pose.get(a.id); drops = Math.max(drops, renderer.trailFx.length); status ||= a.state === 'slide' && ui.agentHTML(a).includes('Sliding down the bank'); rows.push([a.state, st.slide || 0, st.y, st.yaw, (a.x - L.x) * Math.cos(L.h) + (a.y - L.y) * Math.sin(L.h), groundAt(w, a.x, a.y) * .3, renderer.terrain.waterAt?.(a.x, a.y) ?? null]); return st; };
      const shot = label => shots.push([label, renderer.gl.domElement.toDataURL('image/jpeg', .9)]);
      aim(8); const marks = [['1-run', .25], ['2-belly', .85], ['3-bank', L.run - .15], ['4-in', L.run + .12], ['5-glide', L.run + .6]]; let n = 0;
      while (n++ < 400) { step(); const along = rows.at(-1)[4]; if (marks.length && along >= marks[0][1]) { const [label] = marks.shift(); aim(8, a.x, a.y); renderer.draw(game, ui.state, 1e-6); shot(label); if (label === '3-bank' || label === '4-in') { aim(2.2); renderer.draw(game, ui.state, 1e-6); shot(label + '-play'); } aim(8, a.x, a.y); } if (a.state !== 'slide' && !(renderer.actors.pose.get(a.id).slide)) break; }
      const last = a.state; for (let k = 0; k < 20; k++) step(); aim(8, a.x, a.y); renderer.draw(game, ui.state, 1e-6); shot('6-after');
      let dy = 0, dyaw = 0; for (let k = 1; k < rows.length; k++) if (rows[k][1] > 0) { dy = Math.max(dy, Math.abs(rows[k][2] - rows[k - 1][2])); dyaw = Math.max(dyaw, Math.abs(Math.sin(rows[k][3] - rows[k - 1][3]))); }
      return { apart, looked, shots, status, last, drops, dy, dyaw, rows: rows.filter((_, k) => k % 12 === 0).map(r => r.map(v => typeof v === 'number' ? +v.toFixed(3) : v)) };
    })('${terrain}', ${skip})`, 180000);
    if (r.error) { console.log(name, r.error); continue; }
    console.log(name, `status line ${r.status ? 'right' : 'WRONG'}, then ${r.last}, ${r.drops} drops, largest step in height ${r.dy.toFixed(4)}, facing ${r.dyaw.toFixed(4)}`);
    console.log(`   the simulation's drawn waterline and the sheet disagree at ${r.apart} of ${r.looked} points by the water`);
    if (process.env.ROWS) for (const row of r.rows) console.log('  ', row.join(' '));
    for (const [label, s] of r.shots) await writeFile(`${out}/${name}-${label}.jpg`, Buffer.from(s.split(',')[1], 'base64'));
  }
  browser.assertHealthy();
} finally { await browser.close(); }
