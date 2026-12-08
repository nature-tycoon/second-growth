// Pictures of the nest work of idea batch cud-and-squirrels s4 in the real game on the Sussex map:
// a mallard leading her ducklings over the bank and onto a pond (in a line on the move, bunched
// round her when she stops), a heronry (grey herons and white storks on stick platforms round
// the crowns of two tall oaks by water), and the tracking lens showing a selected bird's nest
// through the leaves (with and without the lens). Staged directly (the sim is paused; the hen is
// walked by hand), so it shows the drawing, not the behaviour; bird-nest-check covers that.
//   node tools/nest-shots.mjs [outDir=docs/ideas/2026-12-07-cud-and-squirrels/shots]
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { openBrowser, projectRoot } from './browser-session.mjs';

const out = join(projectRoot, process.argv[2] || 'docs/ideas/2026-12-07-cud-and-squirrels/shots');
await mkdir(out, { recursive: true });
const b = await openBrowser({ label: 'nest-shots', width: 1100, height: 720, software: false });
// (at: a page expression giving a world point [x, y, z] to crop round, 2x, half the width across)
const shot = async (name, at = null) => {
  await new Promise(res => setTimeout(res, 300));
  let clip;
  if (at) {
    const [sx, sy] = await b.evaluate(`(() => { const p = ${at}, v = window.secondGrowth.renderer.camera.position.clone().set(p[0], p[1], p[2]).project(window.secondGrowth.renderer.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; })()`);
    const cw = 520, ch = 340;
    clip = { x: Math.max(0, Math.min(1100 - cw, sx - cw / 2)), y: Math.max(80, Math.min(720 - ch, sy - ch / 2)), width: cw, height: ch, scale: 2 };
  }
  const { data } = await b.send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip } : {}) });
  const png = join(out, name + '.png');
  await writeFile(png, Buffer.from(data, 'base64'));
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '80', png, '--out', join(out, name + '.jpg')], { stdio: 'ignore' });
  execFileSync('rm', [png]);
  console.log('saved', name + '.jpg');
};
try {
  await b.send('Page.enable');
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `
    localStorage.setItem('second-growth-settings', JSON.stringify({analytics:false,autosave:false,music:false,nature:false,quality:'fast',shadows:true,fps:'30',v:2}));
    sessionStorage.setItem('second-growth-pending', JSON.stringify({map:'weald',mode:'free',difficulty:'standard'}));
  ` });
  await b.navigate('/');
  await b.waitFor('!!window.secondGrowth && document.getElementById("loading-screen").classList.contains("done")', 'Game boot');
  // shared staging helpers in the page
  await b.evaluate(`(async () => {
    const S = window.secondGrowth, g = S.game, w = g.world;
    const { T, DAYS_PER_MONTH, DAYS_PER_YEAR, isWater, LEVEL } = await import('/js/config.js');
    const N = await import('/js/sim/bird-nests.js');
    const { isMale } = await import('/js/data/animals.js');
    if (S.ui.modalOpen) S.ui.closeModal();
    g.speed = 0; g.autosave = false;
    const wl = g.wildlife;
    wl.agents = wl.agents.filter(a => g.catalog.animals[a.sp].move !== 'fly'); // (only the staged birds)
    window.stage = {
      g, w, N, T, isWater, DAYS_PER_MONTH, DAYS_PER_YEAR,
      female(key, x, y) {
        const def = g.catalog.animal[key];
        for (;;) { const a = wl.spawn(def, Math.floor(x), Math.floor(y)); if (!isMale(def, a)) { a.x = x; a.y = y; return a; } wl.agents.pop(); }
      },
      // (the drawn world's clock runs only while the game does: on for each staged frame, off between, so the paused sim never steps)
      async frames(n, each) { for (let k = 0; k < n; k++) { each?.(k); g.speed = 1; S.renderer.draw(g, S.ui.state, 0.05); g.speed = 0; await new Promise(r => setTimeout(r, 30)); } },
      look(x, y, zoom, yaw, h = null) {
        const r = S.renderer; r.fly = null; r.zoomGoal = null; r.followGlide = null;
        r.target.x = x; r.target.z = y; r.target.y = h ?? w.heightAt(x, y) * LEVEL; r.zoom = Math.min(4.5, zoom); if (yaw != null) r.az = r.azTarget = yaw; r.updateCamera();
        document.querySelectorAll('.toast,.notice').forEach(e => e.remove());
      },
    };
  })()`);

  // 1. A hen and her brood: a pond with a dry bank; her nest two tiles up the bank, the brood led off.
  const duck = await b.evaluate(`(async () => {
    const { g, w, N, isWater, DAYS_PER_MONTH, DAYS_PER_YEAR } = window.stage;
    g.day = Math.floor(g.day / DAYS_PER_YEAR + 1) * DAYS_PER_YEAR + 2 * DAYS_PER_MONTH + 8; g.acc = 0; // (May)
    let best = null;
    for (let y = 4; y < w.h - 4 && !best; y++) for (let x = 4; x < w.w - 4 && !best; x++) {
      const i = w.idx(x, y);
      if (!isWater(w.terrain[i]) || w.distWater[i] !== 0) continue;
      // open water two tiles across, with dry treeless bank two tiles back
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const j1 = w.idx(x - dx, y - dy), j2 = w.idx(x - 2 * dx, y - 2 * dy), b1 = w.idx(x + dx, y + dy), b2 = w.idx(x + 2 * dx, y + 2 * dy), b3 = w.idx(x + 3 * dx, y + 3 * dy);
        if (isWater(w.terrain[j1]) && isWater(w.terrain[j2]) && w.terrain[i] === w.terrain[j2] && [b1, b2, b3].every(j => !isWater(w.terrain[j]) && !w.tree[j] && w.struct[j] < 0)) { best = { x, y, dx, dy }; break; }
      }
    }
    if (!best) throw Error('no pond bank');
    const { x, y, dx, dy } = best, nx = x + 2.5 * dx + 0.5, ny = y + 2.5 * dy + 0.5;
    const a = window.stage.female('mallard', nx, ny);
    const t = N.calendar(g);
    a.nest = { i: w.idx(Math.floor(nx), Math.floor(ny)), type: 'ground', start: t - N.SIT - N.LEAVE - 0.5, x: nx, y: ny, side: 0.4, n: 4 };
    a.state = 'walk'; a.birdGround = true; a.birdGoal = { kind: 'brood' }; a.flying = false; a.alt = 0; a.path = [w.idx(x, y)];
    window.stage.hen = { a, best };
    return { x, y, dx, dy };
  })()`);
  // walk her from the nest down the bank and out onto the water, the camera on the bank
  await b.evaluate(`(async () => {
    const { hen: { a, best: { x, y, dx, dy } } } = window.stage, steps = 220;
    const sx = a.x, sy = a.y, ex = x - 1.6 * dx + 0.5, ey = y - 1.6 * dy + 0.5;
    window.stage.look(x + 0.5 + dx * 0.6, y + 0.5 + dy * 0.6, 4.5, Math.atan2(dx, dy) + 0.9);
    await window.stage.frames(steps, k => { const u = Math.min(1, k / (steps * 0.95)); a.x = sx + (ex - sx) * u; a.y = sy + (ey - sy) * u; a.heading = Math.atan2(ey - sy, ex - sx); });
  })()`);
  console.log('brood', await b.evaluate(`JSON.stringify([...window.secondGrowth.renderer.actors.nests.broods.values()].map(b => b.pts.map(p => [p.x.toFixed(2), p.z.toFixed(2)])).concat([[window.stage.hen.a.x.toFixed(2), window.stage.hen.a.y.toFixed(2)]]))`));
  const henAt = `(() => { const a = window.stage.hen.a, w = window.stage.w; return [a.x, w.heightAt(a.x, a.y) * 2, a.y]; })()`;
  await shot('duckling-line-weald-mallard', henAt);
  await b.evaluate(`(async () => {
    const { hen: { a } } = window.stage;
    a.state = 'bird'; a.bird = { kind: 'brood', t: 9 }; a.birdGoal = null;
    await window.stage.frames(120);
  })()`);
  await shot('duckling-group-weald-mallard', henAt);

  // 2. A heronry: two tall trees side by side near water; three herons and two storks on platforms.
  const colony = await b.evaluate(`(async () => {
    const { g, w, N, DAYS_PER_MONTH, DAYS_PER_YEAR } = window.stage;
    window.secondGrowth.game.wildlife.agents = window.secondGrowth.game.wildlife.agents.filter(a => a !== window.stage.hen.a);
    g.day = Math.floor(g.day / DAYS_PER_YEAR + 1) * DAYS_PER_YEAR + 0 * DAYS_PER_MONTH + 7; g.acc = 0; // (March: the oaks still bare)
    const tall = i => w.tree[i] && w.treeG[i] > 0.85;
    let pair = null;
    for (let i = 0; i < w.n && !pair; i++) {
      if (!tall(i) || w.distWater[i] > 8) continue;
      const x = i % w.w, y = i / w.w | 0;
      for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [2, 0], [0, 2]]) if (w.inb(x + dx, y + dy) && tall(w.idx(x + dx, y + dy))) { pair = [i, w.idx(x + dx, y + dy)]; break; }
    }
    if (!pair) throw Error('no tall pair of trees');
    const t = N.calendar(g), start = t - N.SIT - 1;
    const birds = [['heron', pair[0], 0], ['heron', pair[0], 1], ['stork', pair[0], 2], ['heron', pair[1], 0], ['stork', pair[1], 1]];
    const made = [];
    for (const [key, i, k] of birds) {
      const side = (i * 0.7 + k * 2.4) % (Math.PI * 2), x = i % w.w, y = i / w.w | 0;
      const a = window.stage.female(key, x + 0.5, y + 0.5);
      const { treeTrunk } = await import('/js/sim/ground-obstacles.js');
      const tr = treeTrunk(w, x, y), o = N.colonyOff(k);
      a.nest = { i, type: 'platform', start, x: Math.min(x + 0.92, Math.max(x + 0.08, tr[0] + Math.cos(side) * o)), y: Math.min(y + 0.92, Math.max(y + 0.08, tr[1] + Math.sin(side) * o)), side, n: 3, k, stay: N.COLONY_STAY };
      a.x = a.nest.x; a.y = a.nest.y; a.state = 'bird'; a.bird = { kind: 'nest', t: 9, nest: true, phase: 'chicks' }; a.birdGoal = null; a.flying = false; a.alt = 0;
      made.push(a.id);
    }
    const cx = (pair[0] % w.w + pair[1] % w.w) / 2 + 0.5, cy = ((pair[0] / w.w | 0) + (pair[1] / w.w | 0)) / 2 + 0.5;
    window.stage.colony = { cx, cy, made, leafy: pair[1] };
    window.secondGrowth.renderer.floraPending = true;
    window.stage.look(cx, cy, 3.2, 0.7);
    await window.stage.frames(10);
    const top = window.secondGrowth.renderer.actors.pose.get(made[0])?.y;
    window.stage.colony.top = top;
    window.stage.look(cx, cy, 3.2, 0.7, top);
    await window.stage.frames(50);
    return { pair, made, top };
  })()`);
  const colonyAt = `(() => { const c = window.stage.colony, a = window.stage.g.wildlife.agents.find(b => b.id === c.made[0]), st = window.secondGrowth.renderer.actors.pose.get(a.id); return [st.x, st.y, st.z]; })()`;
  await shot('heronry-weald-herons-storks', colonyAt);

  // 3. The lens: the same stand in full leaf (June), a heron on the lowest platform of the leafy tree
  // (slot 3, out and down in the crown), selected: with the lens its platform shows through the leaves.
  await b.evaluate(`(async () => {
    const { g, w, N, DAYS_PER_MONTH, colony } = window.stage;
    const shift = 3 * DAYS_PER_MONTH; g.day += shift;
    for (const a of g.wildlife.agents) if (colony.made.includes(a.id)) a.nest = { ...a.nest, start: a.nest.start + shift };
    const { treeTrunk } = await import('/js/sim/ground-obstacles.js');
    const i = colony.leafy, x = i % w.w, y = i / w.w | 0, tr = treeTrunk(w, x, y), k = 3, side = (i * 0.7 + k * 2.4) % (Math.PI * 2), o = N.colonyOff(k);
    const a = window.stage.female('heron', x + 0.5, y + 0.5), t = N.calendar(g);
    a.nest = { i, type: 'platform', start: t - N.SIT - 1, x: Math.min(x + 0.92, Math.max(x + 0.08, tr[0] + Math.cos(side) * o)), y: Math.min(y + 0.92, Math.max(y + 0.08, tr[1] + Math.sin(side) * o)), side, n: 3, k, stay: N.COLONY_STAY };
    a.x = a.nest.x; a.y = a.nest.y; a.state = 'bird'; a.bird = { kind: 'nest', t: 9, nest: true, phase: 'chicks' }; a.birdGoal = null; a.flying = false; a.alt = 0;
    window.stage.sel = a;
    window.secondGrowth.renderer.floraPending = true;
    g.selectedAgent = null;
    await window.stage.frames(10);
    window.stage.look(x + 0.5, y + 0.5, 3.6, 0.7, window.secondGrowth.renderer.actors.pose.get(a.id)?.y);
    await window.stage.frames(50);
  })()`);
  const selAt = `(() => { const st = window.secondGrowth.renderer.actors.pose.get(window.stage.sel.id); return [st.x, st.y, st.z]; })()`;
  await shot('lens-off-weald-heron-nest', selAt);
  await b.evaluate(`(async () => {
    const { g } = window.stage;
    g.selectedAgent = window.stage.sel;
    await window.stage.frames(60);
  })()`);
  const look = await b.evaluate(`window.secondGrowth.renderer.actors.nests.lookMeshes().map(m => m.count)`);
  console.log('lens twins drawn:', JSON.stringify(look));
  await shot('lens-on-weald-heron-nest', selAt);
  console.log(JSON.stringify({ duck, colony }));
} finally { await b.close(); }
