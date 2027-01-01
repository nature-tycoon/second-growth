// A herd in the real game, each animal alike and then each its own (decision 0092): the same place, animals and moment.
// nice -n 15 node tools/animal-variety-shots.mjs <out folder> [map:species] [zoom] [males]
import { mkdir, writeFile } from 'node:fs/promises';
import { openBrowser } from './browser-session.mjs';
const [out, item = 'pnw:elk', zoom = '6', males] = process.argv.slice(2), [map, key] = item.split(':'); await mkdir(out, { recursive: true });
const browser = await openBrowser({ label: 'animal-variety-shots', software: false, width: 1300, height: 760 });
try {
  await browser.navigate('/');
  await browser.evaluate(`localStorage.setItem('second-growth-settings', JSON.stringify({ quality: 'high', qualityChosen: true, autosave: false, music: false, nature: false, analytics: false })); sessionStorage.setItem('second-growth-pending', JSON.stringify({ map: '${map}', mode: 'free', difficulty: 'standard' }))`);
  await browser.navigate('/');
  await browser.waitFor('!!window.secondGrowth && (!document.getElementById("loading-screen") || document.getElementById("loading-screen").classList.contains("done"))', 'the game');
  const r = await browser.evaluate(`(async () => {
    const { isMaleVariant } = await import('/js/data/animals.js');
    const { game, renderer, ui } = window.secondGrowth; if (ui.modalOpen) ui.closeModal();
    const wl = game.wildlife, w = game.world, d = game.catalog.animal['${key}'], varies = d.varies; game.speed = 0; game.weather = 'clear';
    wl.agents = []; wl.ids.clear(); wl.recount(); wl.passageWait = 1e6;
    // the most open ground: no trees, shrubs, buildings or water for a few tiles about
    let best = [1e9]; for (let y = 8; y < w.h - 8; y++) for (let x = 8; x < w.w - 8; x++) { let n = 0; for (let q = -4; q <= 4; q++) for (let p = -5; p <= 5; p++) { const i = w.idx(x + p, y + q); n += (w.tree[i] ? 3 : 0) + (w.shrub[i] ? 2 : 0) + (w.struct[i] >= 0 ? 5 : 0) + (w.distWater[i] < 1 ? 5 : 0); } if (n < best[0]) best = [n, x, y]; }
    const [, X, Y] = best;
    for (let k = 0, tries = 0; k < ${males ? 6 : 10} && tries < 200; tries++) { const a = wl.spawn(d, X, Y, { silent: true, age: (d.mature || 1) * 1000 }); if (!a) continue; if (${!!males} && !isMaleVariant(d, a)) { wl.agents.splice(wl.agents.indexOf(a), 1); continue; } a.x = X + ${males ? '(k % 3 - 1) * 1.05' : '(k % 5 - 2) * 0.95 + (k > 4 ? 0.45 : 0)'}; a.y = Y + (k > ${males ? 2 : 4} ? 0.55 : -0.45); a.heading = ${males ? '0.9' : 'k % 3 === 1 ? 0.25 : -0.15'}; a.state = 'idle'; a.wait = 1e6; k++; }
    renderer.centerOn(X, Y); renderer.az = 0.25; renderer.zoom = ${Number(zoom)}; renderer.updateCamera();
    const shot = async () => { for (let k = 0; k < 90; k++) { renderer.draw(game, ui.state, 1 / 30); if (k % 30 === 0) await new Promise(r => setTimeout(r, 250)); } return renderer.gl.domElement.toDataURL('image/jpeg', .92); };
    const own = { ...varies }, looks = on => Object.assign(varies, on ? own : { size: 0, coat: false, rack: false }); // (one object, shared by every look of the species)
    await shot(); looks(false); const before = await shot(); looks(true); const after = await shot();
    return { before, after, n: wl.agents.length, at: [X, Y], err: renderer.gl.getContext().getError() };
  })()`);
  for (const k of ['before', 'after']) await writeFile(`${out}/${map}-${key}-${k}.jpg`, Buffer.from(r[k].split(',')[1], 'base64'));
  console.log(r.n, 'animals at', r.at.join(','), 'gl error', r.err);
} finally { await browser.close(); }
