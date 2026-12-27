// Before and after pictures of the birds' nests in the real game (Sussex map): a cup in a tree, a heron's platform, a ground
// nest, chicks begging, ducklings on land and on water, each close up and at eye level. Nests are staged with the sim paused;
// the old shapes (old-shapes.mjs) are swapped in on the same scene, so nothing but the models differs.
//   nice -n 15 node tools/nests-studio/shots.mjs [cup,platform,ground,land,water] (into tools/release-output/nests-studio)
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { openBrowser, projectRoot } from '../browser-session.mjs';
const out = join(projectRoot, 'tools/release-output/nests-studio'), only = process.argv[2]?.split(','), want = k => !only || only.includes(k);
await mkdir(out, { recursive: true });
const b = await openBrowser({ label: 'nests-studio', width: 1100, height: 720, software: false });
try {
  await b.send('Page.enable');
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `
    localStorage.setItem('second-growth-settings', JSON.stringify({analytics:false,autosave:false,music:false,nature:false,quality:'high',shadows:true,fps:'30',v:2}));
    sessionStorage.setItem('second-growth-pending', JSON.stringify({map:'weald',mode:'free',difficulty:'standard'}));` });
  await b.navigate('/');
  await b.waitFor('!!window.secondGrowth && document.getElementById("loading-screen").classList.contains("done")', 'Game boot');
  await b.evaluate(`(async () => {
    const S = window.secondGrowth, g = S.game, w = g.world, R = S.renderer, wl = g.wildlife;
    const THREE = await import('three');
    const { DAYS_PER_MONTH, DAYS_PER_YEAR, isWater, LEVEL } = await import('/js/config.js');
    const N = await import('/js/sim/bird-nests.js'), { isMale } = await import('/js/data/animals.js');
    const { treeTrunk } = await import('/js/sim/ground-obstacles.js'), D = await import('/js/render3d/bird-nests.js');
    const OLD = await import('/tools/nests-studio/old-shapes.mjs');
    if (S.ui.modalOpen) S.ui.closeModal();
    document.querySelectorAll('body > *').forEach(e => { if (!e.querySelector('canvas') && e.tagName !== 'CANVAS') e.style.visibility = 'hidden'; });
    const st = document.createElement('style'); st.textContent = 'body *:not(canvas) { visibility: hidden !important } #minimap, canvas[id*=mini], .minimap canvas { visibility: hidden !important }'; document.head.append(st);
    g.speed = 0; g.autosave = false; wl.agents = [];
    g.day = Math.floor(g.day / DAYS_PER_YEAR + 1) * DAYS_PER_YEAR + 2 * DAYS_PER_MONTH + 8; g.acc = 0.5; // (May, midday)
    const nests = R.actors.nests, now = { bowls: nests.bowls.mesh.geometry, platforms: nests.platforms.mesh.geometry, chicks: nests.chicks.mesh.geometry, ducklings: nests.ducklings.mesh.geometry };
    const was = { bowls: OLD.bowlGeometry(), platforms: OLD.bowlGeometry(), chicks: OLD.chickGeometry(), ducklings: OLD.ducklingGeometry() };
    const T = window.stage = { g, w, N, R, LEVEL, isWater, DAYS_PER_MONTH,
      // which: 'old', 'new', or 'one' (the new cup used for platforms too)
      wear(which) { for (const k in now) nests[k].mesh.geometry = which === 'old' ? was[k] : which === 'one' && k === 'platforms' ? now.bowls : now[k]; },
      female(key, x, y) { const def = g.catalog.animal[key]; for (;;) { const a = wl.spawn(def, Math.floor(x), Math.floor(y)); if (!isMale(def, a)) { a.x = x; a.y = y; return a; } wl.agents.pop(); } },
      async frames(n, each) { for (let k = 0; k < n; k++) { each?.(k); g.speed = 1; R.draw(g, S.ui.state, 0.05); g.speed = 0; await new Promise(r => setTimeout(r, 20)); } },
      // nest: a hen of this kind and her nest on tile (x, y); u: days into the chicks (negative: still sitting)
      nest(key, type, x, y, side, days, n, home) {
        const a = T.female(key, x + 0.5, y + 0.5), i = w.idx(x, y), tr = treeTrunk(w, x, y);
        const o = type === 'cup' ? tr[2] + 0.1 : type === 'platform' ? N.colonyOff(0) : 0, cx = type === 'ground' ? x + 0.5 : tr[0], cy = type === 'ground' ? y + 0.5 : tr[1];
        a.nest = { i, type, start: N.calendar(g) - N.SIT - days, x: cx + Math.cos(side) * o, y: cy + Math.sin(side) * o, side, n, k: 0 };
        const def = g.catalog.animals[a.sp]; T.at = D.nestSpot(R.flora, g, w, a.nest, def);
        a.x = a.nest.x; a.y = a.nest.y; a.flying = false; a.alt = 0; a.birdGoal = null; a.state = 'bird'; a.bird = { kind: 'nest', t: 9, nest: true, phase: 'chicks' };
        a.hideShot = !home; return T.a = a;
      },
      // our own camera at eye level's drawing: dist tiles from p, el degrees up, az round, wide: lens
      cam(p, dist, el, az, wide) {
        const E = R.eye, e = el * Math.PI / 180; R.setEyeLevel(T.far); // (riding with a bird far off, so the tracking lens stays out of the picture)
        E.update = (pose, id, aspect) => {
          E.pos.set(p.x + Math.cos(az) * Math.cos(e) * dist, p.y + Math.sin(e) * dist, p.z + Math.sin(az) * Math.cos(e) * dist); E.look.set(p.x, p.y, p.z);
          E.forward.set(-Math.cos(az), 0, -Math.sin(az)); E.size = 0.3; E.under = false; E.apply(aspect); E.camera.fov = wide; E.camera.updateProjectionMatrix(); return true;
        };
      },
      aim(p) { R.setEyeLevel(null); R.fly = null; R.zoomGoal = null; R.followGlide = null; R.target.set(p.x, p.y, p.z); R.zoom = 4.5; R.updateCamera(); },
      clear() { wl.agents = []; T.far = T.female('jay', 2.5, w.h - 2.5); R.followAgent = null; g.selectedAgent = null; },
    };
  })()`);
  const shot = async name => { const { data } = await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 88 }); await writeFile(join(out, name + '.jpg'), Buffer.from(data, 'base64')); };
  const views = async (name, p, list, looks = ['old', 'new']) => {
    for (const [view, dist, el, az, wide] of list) {
      await b.evaluate(`(async () => { const T = window.stage; T.cam(${p}, ${dist}, ${el}, ${az}, ${wide}); await T.frames(12); })()`);
      for (const look of looks) { await b.evaluate(`(async () => { window.stage.wear('${look}'); await window.stage.frames(4); })()`); await shot(`${name}-${view}-${look}`); }
      const calls = await b.evaluate(`(async () => { const T = window.stage, i = T.R.gl.info, was = i.autoReset, n = async () => { i.autoReset = false; i.reset(); T.g.speed = 1; T.R.draw(T.g, window.secondGrowth.ui.state, 0.001); T.g.speed = 0; const c = i.render.calls; i.autoReset = was; return c; };
        const P = T.R.actors.nests.platforms.mesh, both = await n(); return { calls: both, bowls: T.R.actors.nests.bowls.mesh.count, platforms: P.count, chicks: T.R.actors.nests.chicks.mesh.count, ducklings: T.R.actors.nests.ducklings.mesh.count }; })()`);
      console.log(name, view, JSON.stringify(calls));
    }
  };
  // a tree of a size standing in the open, or a dry open tile by the water
  const find = await b.evaluate(`(() => { const { w, isWater } = window.stage, open = (x, y) => { let n = 0; for (let a = -2; a <= 2; a++) for (let c = -2; c <= 2; c++) if ((a || c) && w.inb(x + a, y + c) && w.tree[w.idx(x + a, y + c)]) n++; return n; }, cover = (x, y) => { let n = 0; for (let a = -3; a <= 3; a++) for (let c = -3; c <= 3; c++) if (w.inb(x + a, y + c)) { const i = w.idx(x + a, y + c); n += (w.shrub[i] ? 1 : 0) + (w.struct[i] >= 0 ? 1 : 0) + (w.tree[i] ? 2 : 0); } return n; };
    let tree = null, tall = null, bare = null;
    for (let y = 5; y < w.h - 5; y++) for (let x = 5; x < w.w - 5; x++) { const i = w.idx(x, y), o = open(x, y);
      if (w.tree[i] && w.treeG[i] > .35 && (!tree || o + w.treeG[i] * 6 < tree[2])) tree = [x, y, o + w.treeG[i] * 6];
      if (w.tree[i] && w.treeG[i] > .85 && (!tall || o < tall[2])) tall = [x, y, o];
      if (!w.tree[i] && !w.shrub[i] && !isWater(w.terrain[i]) && w.struct[i] < 0 && w.distWater[i] > 1 && w.distWater[i] < 5 && (!bare || o + cover(x, y) < bare[2])) bare = [x, y, o + cover(x, y)]; }
    return { tree, tall, bare }; })()`);
  console.log(JSON.stringify(find));
  const at = 'window.stage.at', stage = (...a) => b.evaluate(`(async () => { const T = window.stage; T.clear(); T.nest(${a.map(v => JSON.stringify(v)).join(',')}); T.R.floraPending = true; T.aim(T.at); await T.frames(8); return JSON.stringify([T.at, T.g.catalog.animals[T.a.sp].name]); })()`);
  const away = `(() => { const T = window.stage; T.a.x += 2.5; T.a.y += 2.5; })()`;
  if (want('cup')) {
  console.log(await stage('jay', 'cup', find.tree[0], find.tree[1], 0.8, 2, 3));
  await b.evaluate(away);
  await views('cup', at, [['close', 0.9, 42, 0.8, 24], ['eye', 1.0, 6, 1.1, 24]]);
  }
  if (want('platform')) { // (in March, the trees still bare)
  await b.evaluate(`(() => { const T = window.stage; T.g.day -= 2 * T.DAYS_PER_MONTH; })()`);
  console.log(await stage('heron', 'platform', find.tall[0], find.tall[1], 0.8, -1, 3));
  await b.evaluate(away);
  await views('platform', at, [['close', 2.0, 40, 0.8, 24], ['eye', 2.0, 8, 1.1, 24]], ['old', 'one', 'new']);
  await b.evaluate(`(() => { const T = window.stage; T.g.day += 2 * T.DAYS_PER_MONTH; })()`);
  }
  if (want('ground')) {
  console.log(await stage('mallard', 'ground', find.bare[0], find.bare[1], 0.8, 0.2, 6));
  await b.evaluate(away);
  await views('ground', at, [['close', 1.0, 40, 0.8, 24], ['eye', 1.1, 10, 1.1, 24]]);
  }
  // the brood led off: over the bank, then on the water
  const water = await b.evaluate(`(() => { const { w, isWater } = window.stage; const [x0, y0] = ${JSON.stringify(find.bare)}; let best = null;
    for (let y = 3; y < w.h - 3; y++) for (let x = 3; x < w.w - 3; x++) { let ok = true; for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) if (!isWater(w.terrain[w.idx(x + a, y + c)])) ok = false; const d = Math.hypot(x - x0, y - y0); if (ok && (!best || d < best[2])) best = [x, y, d]; } return best; })()`);
  for (const [name, x, y] of [['land', find.bare[0], find.bare[1]], ['water', water[0], water[1]]]) {
    if (!want(name)) continue;
    await b.evaluate(`(async () => { const T = window.stage; T.clear(); const a = T.nest('mallard', 'ground', ${x}, ${y}, 0.8, 1.5, 6); a.state = 'bird'; a.bird = { kind: 'brood', t: 9 }; a.birdGround = true; T.R.actors.nests.bowls.mesh.material.visible = false; // (the brood has left it)
      T.aim({ x: a.x, y: T.w.heightAt(a.x, a.y) * T.LEVEL, z: a.y }); T.cam({ x: a.x, y: T.w.heightAt(a.x, a.y) * T.LEVEL, z: a.y }, 2, 30, 0.8, 30); const x0 = a.x; await T.frames(80, k => { a.x = x0 - 0.6 + Math.min(k, 60) * 0.01; }); })()`);
    const p = `(() => { const T = window.stage, q = [...T.R.actors.nests.broods.values()][0].pts, m = q.reduce((s, d) => [s[0] + d.x / q.length, s[1] + d.z / q.length], [0, 0]), g = T.w.heightAt(m[0], m[1]) * T.LEVEL, s = T.R.terrain.waterAt?.(m[0], m[1]); return { x: m[0], y: (Number.isFinite(s) ? Math.max(g, s) : g) + 0.04, z: m[1] }; })()`;
    await views('ducklings-' + name, p, [['close', 1.0, 36, 0.8, 24], ['eye', 1.0, 10, 1.4, 24]]);
  }
  b.assertHealthy?.();
} finally { await b.close(); }
