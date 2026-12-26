// Pictures of birds nesting in a bank (nestType 'bank') on burrows the game places itself: kingfishers
// on creek, river and pond banks of the PNW and Sussex maps, seen from over the water. For each
// it prints how far the ground under the bird and at the burrow's mouth stands above the drawn water.
//   node tools/bank-nest-shots.mjs <outDir> [pnw|weald ...]
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { openBrowser, pause } from './browser-session.mjs';

const out = resolve(process.argv[2] || 'bank-nest-shots'), maps = process.argv.length > 3 ? process.argv.slice(3) : ['pnw', 'weald'];
await mkdir(out, { recursive: true });
for (const map of maps) {
  const b = await openBrowser({ label: 'bank-nest-shots', width: 1100, height: 720, software: false });
  try {
    await b.send('Page.enable');
    await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `
      localStorage.setItem('second-growth-settings', JSON.stringify({analytics:false,autosave:false,music:false,nature:false,quality:'high',shadows:true,fps:'30',v:2}));
      sessionStorage.setItem('second-growth-pending', JSON.stringify({map:'${map}',mode:'free',difficulty:'standard'}));` });
    await b.navigate('/');
    await b.waitFor('!!window.secondGrowth && document.getElementById("loading-screen").classList.contains("done")', 'Game boot');
    const sites = await b.evaluate(`(async () => {
      const S = window.secondGrowth, g = S.game, w = g.world, wl = g.wildlife;
      const { T, LEVEL, DAYS_PER_MONTH, DAYS_PER_YEAR, isWater } = await import('/js/config.js');
      const N = await import('/js/sim/bird-nests.js'), L = await import('/js/sim/waterline.js');
      const { isMale } = await import('/js/data/animals.js');
      if (S.ui.modalOpen) S.ui.closeModal();
      g.speed = 0; g.autosave = false; wl.agents.length = 0;
      const def = g.catalog.animals.find(a => N.nestType(a) === 'bank' && /kingfisher/.test(a.key));
      g.day = (Math.floor(g.day / DAYS_PER_YEAR) + 1) * DAYS_PER_YEAR; g.acc = 0;
      while (g.month !== N.nestMonth(def)) g.day += DAYS_PER_MONTH;
      // banks of each kind of water with some ground above the drawn water, open, well apart
      const picks = [], per = { [T.CREEK]: 2, [T.RIVER]: 2, [T.POND]: 1 };
      for (const kind of [T.CREEK, T.RIVER, T.POND]) for (let i = 0, n = 0; i < w.n && n < per[kind]; i++) {
        const x = i % w.w, y = i / w.w | 0;
        if (x < 6 || y < 6 || x > w.w - 7 || y > w.h - 7 || !N.nestSiteOk(w, i, 'bank', def) || w.feature[i]) continue;
        const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => isWater(w.terrain[w.idx(x + dx, y + dy)]));
        if (sides.length !== 1 || w.terrain[w.idx(x + sides[0][0], y + sides[0][1])] !== kind || picks.some(p => Math.hypot(p.x - x, p.y - y) < 6)) continue;
        const [dx, dy] = sides[0];
        if (w.tree[w.idx(x + dx, y + dy)] || L.groundAt(w, x + 0.5 - dx * 0.2, y + 0.5 - dy * 0.2) < L.visibleLevel(w, x, y) + 0.1) continue;
        picks.push({ i, x, y, dx, dy, kind: Object.keys(T).find(k => T[k] === kind).toLowerCase() }); n++;
      }
      for (const p of picks) {
        wl.suit[def.index][p.i] = 1;
        let a; for (;;) { a = wl.spawn(def, p.x, p.y, { silent: true }); if (!isMale(def, a)) break; wl.agents.pop(); }
        Object.assign(a, { juvenile: false, lag: 0, age: 20 * DAYS_PER_YEAR, hunger: 0, nestSite: p.i });
        for (let k = 0; k < 60 && !a.nest; k++) N.nestChoose(wl, a, def);
        a.x = a.nest.x; a.y = a.nest.y; a.flying = false; a.alt = 0; a.birdGoal = null;
        a.heading = Math.atan2(p.dy, p.dx) + 0.9;
        a.state = 'bird'; a.bird = { kind: 'nest', t: 99, T: 99, nest: true, phase: 'sit' }; a.birdGround = true;
        p.id = a.id;
      }
      g.day += 4;
      const { nestSpot } = await import('/js/render3d/bird-nests.js');
      const r = S.renderer, over = (x, z) => { const s = r.terrain.waterAt(x, z), h = w.heightAt(x, z) * LEVEL; return Number.isFinite(s) ? +(h - s).toFixed(3) : 'no water'; };
      window.shot = async p => {
        const a = wl.agents.find(b => b.id === p.id), m = nestSpot(r.flora, g, w, a.nest, def);
        r.fly = null; r.zoomGoal = null; r.followGlide = null;
        r.target.x = a.x; r.target.z = a.y; r.target.y = w.heightAt(a.x, a.y) * LEVEL + 0.05;
        // (over the water, a little to one side: the camera looks from the side it is turned to, tried both ways)
        const want = Math.atan2(p.dy, p.dx) + 0.35; let best = 0, off = 9;
        for (let k = 0; k < 72; k++) {
          r.zoom = 4.5; r.az = r.azTarget = k * Math.PI / 36; r.updateCamera();
          const c = Math.atan2(r.camera.position.z - r.target.z, r.camera.position.x - r.target.x), d = Math.abs(Math.atan2(Math.sin(c - want), Math.cos(c - want)));
          if (d < off) { off = d; best = r.az; }
        }
        r.az = r.azTarget = best; r.updateCamera();
        for (let k = 0; k < 12; k++) { g.speed = 1; r.draw(g, S.ui.state, 0.05); g.speed = 0; await new Promise(q => setTimeout(q, 30)); }
        const v = r.camera.position.clone().set(a.x, r.target.y, a.y).project(r.camera);
        document.querySelectorAll('.toast,.notice').forEach(e => e.remove());
        return { at: [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight], bird: over(a.x, a.y), mouth: over(m.x, m.z), foot: +(m.y - (w.heightAt(m.x, m.z) * LEVEL)).toFixed(3), onTile: N.atNest(a, w) };
      };
      return picks;
    })()`);
    for (const [k, p] of sites.entries()) {
      const s = await b.evaluate(`window.shot(${JSON.stringify(p)})`);
      await pause(200);
      const cw = 300, ch = 200, clip = { x: Math.max(0, Math.min(1100 - cw, s.at[0] - cw / 2)), y: Math.max(0, Math.min(720 - ch, s.at[1] - ch / 2)), width: cw, height: ch, scale: 2.5 };
      const { data } = await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 85, clip });
      await writeFile(join(out, `${map}-${k}-${p.kind}.jpg`), Buffer.from(data, 'base64'));
      console.log(`${map} ${p.kind} ${p.x},${p.y}: above the water, bird ${s.bird}, mouth ${s.mouth}; on its tile ${s.onTile}`);
    }
  } finally { await b.close(); }
}
