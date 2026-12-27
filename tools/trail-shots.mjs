// Pictures of game trails for a before/after: light, medium and heavy wear side by side in open grass, under
// trees, beside water and on a slope, from normal zoom, close up and at eye level, plus wet, snowy and Fast views,
// in the real game on the release fixture's land. The wear is laid by the simulation's own recordTrailStep.
//   nice -n 15 node tools/trail-shots.mjs shoot <outDir> [maps=pnw,serengeti]   (SHOTS_ROOT=<checkout> shoots another checkout)
//   nice -n 15 node tools/trail-shots.mjs pair <beforeDir> <afterDir> <outDir>  (one before|after sheet per map and view)
//   nice -n 15 node tools/trail-shots.mjs cost [map=pnw]   (synced ms a frame over the staged trails at 1440x900, 2x; ~20 s; alternate checkouts)
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { openBrowser } from './browser-session.mjs';

const [mode, ...rest] = process.argv.slice(2);
const SITES = ['open', 'trees', 'water', 'slope'], VIEWS = ['normal', 'close', 'eye'];
if (mode === 'pair') await pair(...rest.map(p => resolve(p)));
else if (mode === 'shoot') await shoot(resolve(rest[0]), (rest[1] || 'pnw,serengeti').split(','));
else if (mode === 'cost') await cost(rest[0] || 'pnw');
else throw new Error('shoot <outDir> [maps] | pair <before> <after> <outDir>');

async function boot(b, map) {
  await b.evaluate(`localStorage.setItem('second-growth-settings', JSON.stringify({analytics:false,autosave:false,music:false,nature:false,quality:'high',shadows:true,fps:'30',v:2}));
    sessionStorage.setItem('second-growth-pending', JSON.stringify({map:'${map}',mode:'free',difficulty:'standard'}));`);
  await b.navigate('/');
  await b.waitFor('!!window.secondGrowth && document.getElementById("loading-screen").classList.contains("done")', 'Game boot');
  return b.evaluate(stage(map), 120000);
}

async function cost(map) {
  const b = await openBrowser({ label: 'trail-cost', width: 1440, height: 900, pixelRatio: 2, software: false, ...(process.env.SHOTS_ROOT ? { root: process.env.SHOTS_ROOT } : {}) });
  try {
    await boot(b, map);
    console.log(process.env.SHOTS_ROOT || '.', JSON.stringify(await b.evaluate(`(async () => {
      const S = window.secondGrowth, g = S.game, r = S.renderer, gl = r.gl.getContext(), px = new Uint8Array(4), out = {};
      r.setRes(1);
      // (interleaved bursts: the chip's clock wanders)
      const views = ['normal', 'close', 'eye'], times = { normal: [], close: [], eye: [] };
      for (let round = 0; round < 14; round++) for (const v of views) {
        window.shot.view('open', v);
        for (let k = 0; k < 9; k++) { const t = performance.now(); r.draw(g, S.ui.state, 0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (k > 2) times[v].push(performance.now() - t); }
        await new Promise(q => setTimeout(q, 30));
      }
      for (const v of views) { const a = times[v].sort((x, y) => x - y); out[v] = [a[a.length >> 2], a[a.length >> 1]].map(x => +x.toFixed(2)); }
      return out;
    })()`, 120000)));
  } finally { await b.close(); }
}

async function shoot(out, maps) {
  await mkdir(out, { recursive: true });
  const b = await openBrowser({ label: 'trail-shots', width: 960, height: 600, software: false, ...(process.env.SHOTS_ROOT ? { root: process.env.SHOTS_ROOT } : {}) });
  try {
    for (const map of maps) {
      console.log(map, JSON.stringify(await boot(b, map)));
      const shot = async (name, move, frames = 14) => {
        const data = await b.evaluate(`(async () => { ${move}; return window.shot.grab(${frames}); })()`, 60000);
        await writeFile(join(out, `${map}-${name}.jpg`), Buffer.from(data.split(',')[1], 'base64'));
      };
      for (const site of SITES) for (const view of VIEWS) await shot(`${site}-${view}`, `window.shot.view('${site}','${view}')`);
      await shot('light-eye', `window.shot.view('open','eye',0)`);
      await shot('medium-eye', `window.shot.view('open','eye',1)`);
      await shot('wet-close', `window.shot.wet(1);window.shot.view('open','close')`);
      await shot('snow-close', `window.shot.wet(0);window.shot.snow(.45);window.shot.view('open','close')`, 50);
      await shot('snowfull-close', `window.shot.snow(1)`, 50);
      await shot('wide', `window.shot.snow(0);window.shot.view('open','wide')`, 50);
      await shot('fast-close', `window.shot.fast();window.shot.view('open','close')`, 20);
      if (b.errors?.length) console.log('page errors', b.errors.slice(0, 5));
    }
    b.assertHealthy();
  } finally { await b.close(); }
}

function stage(map) {
  return `(async () => {
    const S = window.secondGrowth, g = S.game, r = S.renderer;
    const { T, LEVEL, isWater } = await import('/js/config.js');
    const { recordTrailStep, trailSurface } = await import('/js/sim/animal-trails.js');
    const { releaseGame } = await import('/tools/release-fixtures.mjs');
    const fx = releaseGame('${map}', 'forest');
    if (!g.restoreSave(fx.game.saveData())) throw new Error('Restore failed');
    for (const f of ['tree','treeG','shrub','ground']) g.border[f].set(fx.game.border[f]);
    if (S.ui.modalOpen) S.ui.closeModal();
    S.ui.afterNewGame();
    // the page's own frame loop would draw over the staged view
    window.requestAnimationFrame = () => 0;
    const w = g.world;
    g.speed = 0; g.autosave = false; g.wildlife.agents = []; g.wildlife.flyovers = []; r.dayCycleOn = false; r.autoRes = false; g.weather = 'clear'; g.snow = 0;
    for (const k of ['trailE','trailS','trod','trailDensity']) w[k]?.fill(0);
    const W = 13, H = 8, score = {
      open: s => s.wet || s.tree > .06 || s.rise > .9 ? -1 : s.grass - s.shrub - s.rise * .2,
      trees: s => s.wet ? -1 : s.tree - s.shrub * .3 - s.rise * .1,
      water: s => s.wet < .12 || s.wet > .4 ? -1 : s.grass - s.tree,
      slope: s => s.wet || s.tree > .3 ? -1 : s.rise + s.grass * .3 };
    const sites = {}, taken = [];
    for (const site of ${JSON.stringify(SITES)}) {
      let best = -1e9, at = null;
      for (let y = 5; y < w.h - H - 5; y++) for (let x = 5; x < w.w - W - 5; x++) {
        if (taken.some(t => Math.abs(t.x - x) < W && Math.abs(t.y - y) < H)) continue;
        const s = { wet: 0, tree: 0, grass: 0, shrub: 0, rise: 0 }; let lo = 1e9, hi = -1e9, bad = false;
        for (let j = y; j < y + H && !bad; j++) for (let i = x; i < x + W; i++) {
          const k = w.idx(i, j), wet = isWater(w.terrain[k]), h = w.heightAt(i + .5, j + .5);
          if (!wet && !trailSurface(w, k)) { bad = true; break; }
          s.wet += wet; s.tree += w.tree[k] > 0 && w.treeG[k] > .4; s.shrub += w.shrub[k] > 0; s.grass += w.ground[k] > 0 && w.groundG[k] > .4;
          lo = Math.min(lo, h); hi = Math.max(hi, h);
        }
        if (bad) continue;
        for (const k of ['wet','tree','grass','shrub']) s[k] /= W * H;
        s.rise = hi - lo;
        const v = score[site](s); if (v > best) { best = v; at = { x, y, score: +v.toFixed(2) }; }
      }
      if (!at || best < 0) { sites[site] = null; continue; }
      taken.push(at); sites[site] = at;
    }
    const def = g.catalog.animal['${map}' === 'pnw' ? 'elk' : 'wildebeest'];
    const line = (x0, y0, t, k) => [x0 + .4 + t * (W - .8), y0 + 1.3 + k * 2.6 + Math.sin(t * 7 + k * 2) * .55 + Math.sin(t * 17 + k) * .16];
    // (wear in the middle of each trail: just showing, well used, and near the cap)
    const { trailSample } = await import('/js/sim/animal-trails.js'), goal = [.13, .2, .38];
    const middle = (s, k) => { const v = []; for (let n = 5; n < 126; n += 5) { const [x, y] = line(s.x, s.y, n / 130, k); if (trailSurface(w, w.idx(Math.floor(x), Math.floor(y)))) v.push(trailSample(w, x, y)); } return v.sort((a, b) => a - b)[v.length >> 1]; };
    for (const s of Object.values(sites)) if (s) for (let k = 0; k < 3; k++) for (let p = 0; p < 400 && middle(s, k) < goal[k]; p++) {
      const path = [], a = { id: p, state: 'walk', path, course: { pts: [0], path }, x: 0, y: 0 }, off = Math.sin(p * 2.4) * .05; let last = null;
      for (let n = 0; n <= 130; n++) { const [x, y] = line(s.x, s.y, n / 130, k); a.x = x; a.y = y + off; if (last) recordTrailStep(g.wildlife, a, def, last[0], last[1]); last = [a.x, a.y]; }
    }
    // (some light growth can stand right on the staged line; only the wear changes)
    r.terrain.setWorld(w, g.border); r.build?.(g); r.editDirty = true; r.flora.dirty = true; r.flora.rebuild(g, true); r.terrain.updateSurface(g);
    const clear = () => { r.eyeAgent = null; r.eyeWalk = false; r.eyeOn = false; r.eye.reset(); r.fly = null; r.zoomGoal = null; r.followGlide = null; };
    const look = (x, y, zoom, yaw) => { clear(); r.target.x = x; r.target.z = y; r.target.y = w.heightAt(x, y) * LEVEL; r.zoom = zoom; r.az = r.azTarget = yaw; r.updateCamera(); };
    window.shot = {
      wet: v => { g.weather = v ? 'rain' : 'clear'; r.terrain.tiles.wet.value = v; window.shot.wetness = v; },
      snow: v => { g.snow = v; },
      fast: () => { r.terrain.setFast(true); r.flora.setLight(true); r.flora.rebuild(g, true); },
      view(site, view, k = 2) {
        const s = sites[site]; if (!s) return;
        const t = .45, [hx, hy] = line(s.x, s.y, t, k), [mx, my] = line(s.x, s.y, .5, 1);
        if (view === 'normal') look(mx, my, 1, Math.PI / 4);
        else if (view === 'wide') look(mx, my, .35, Math.PI / 4);
        else if (view === 'close') look(hx, hy - .9, 3.4, Math.PI / 4);
        else {
          clear(); const [nx, ny] = line(s.x, s.y, t + .12, k), d = Math.hypot(nx - hx, ny - hy), X = (nx - hx) / d, Z = (ny - hy) / d, e = r.eye;
          r.eyeWalk = true; r.eyeOn = true;
          Object.assign(e.pos, { x: hx, z: hy, y: w.heightAt(hx, hy) * LEVEL + .5 }); e.forward.set(X, 0, Z); e.look.set(hx + X, e.pos.y - .42, hy + Z);
        }
      },
      async grab(n) {
        for (let k = 0; k < n; k++) {
          g.speed = 1; r.draw(g, S.ui.state, .05); g.speed = 0;
          if (window.shot.wetness != null) r.terrain.tiles.wet.value = window.shot.wetness;
          if (k < n - 1) await new Promise(q => setTimeout(q, 15));
        }
        const src = r.gl.domElement, c = document.createElement('canvas'); c.width = 960; c.height = 600;
        c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
        return c.toDataURL('image/jpeg', .9);
      },
    };
    return sites;
  })()`;
}

async function pair(before, after, out) {
  await mkdir(out, { recursive: true });
  const names = (await readdir(after)).filter(n => n.endsWith('.jpg')), maps = [...new Set(names.map(n => n.split('-')[0]))];
  const b = await openBrowser({ label: 'trail-pairs', width: 400, height: 300 });
  try {
    const url = async (dir, n) => 'data:image/jpeg;base64,' + (await readFile(join(dir, n))).toString('base64');
    const sheets = [];
    for (const map of maps) {
      for (const v of VIEWS) sheets.push([`${map}-${v}`, SITES.map(s => `${map}-${s}-${v}.jpg`)]);
      sheets.push([`${map}-conditions`, ['light-eye', 'medium-eye', 'wet-close', 'snow-close', 'snowfull-close', 'fast-close', 'wide'].map(s => `${map}-${s}.jpg`)]);
    }
    for (const [name, files] of sheets) {
      const rows = [];
      for (const f of files) if (names.includes(f)) rows.push([f.replace('.jpg', ''), await url(before, f), await url(after, f)]);
      const data = await b.evaluate(`(async () => {
        const rows = ${JSON.stringify(rows)}, w = 600, h = 375, c = document.createElement('canvas'); c.width = w * 2 + 6; c.height = rows.length * (h + 6);
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.font = '15px system-ui';
        const load = src => new Promise(q => { const i = new Image(); i.onload = () => q(i); i.src = src; });
        for (let r = 0; r < rows.length; r++) for (let k = 0; k < 2; k++) {
          x.drawImage(await load(rows[r][k + 1]), k * (w + 6), r * (h + 6), w, h);
          const t = (k ? 'after' : 'before') + '  ' + rows[r][0]; x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(k * (w + 6), r * (h + 6), x.measureText(t).width + 14, 23); x.fillStyle = '#fff'; x.fillText(t, k * (w + 6) + 7, r * (h + 6) + 16);
        }
        return c.toDataURL('image/webp', .62);
      })()`, 60000);
      await writeFile(join(out, `s12-${name}.webp`), Buffer.from(data.split(',')[1], 'base64'));
    }
  } finally { await b.close(); }
}
