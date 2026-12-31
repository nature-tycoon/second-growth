// Crows and jays mobbing a hawk or owl in the real game (sim/mobbing.js, decision 0089): stills through one mob.
//   nice -n 15 node tools/mobbing-shots.mjs <outDir> [hawk|owl|eagle] [crow|jay] [zoom=2.2] [turn=45] [seconds, comma separated] [soar]
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { openBrowser } from './browser-session.mjs';

const [dir = 'mobbing-shots', kind = 'hawk', key = 'crow', zoom = '2.2', turn = '45', at = 'dives', soar] = process.argv.slice(2), out = resolve(dir);
await mkdir(out, { recursive: true });
const b = await openBrowser({ label: 'mobbing', width: 1280, height: 720, software: false });
try {
  await b.send('Page.enable');
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `
    localStorage.setItem('second-growth-settings', JSON.stringify({analytics:false,autosave:false,music:false,nature:false,quality:'high',shadows:true,fps:'30',v:2}));
    sessionStorage.setItem('second-growth-pending', JSON.stringify({map:'pnw',mode:'free',difficulty:'standard'}));` });
  await b.navigate('/');
  await b.waitFor('!!window.secondGrowth && document.getElementById("loading-screen")?.classList.contains("done") !== false', 'Game boot');
  console.log(JSON.stringify(await b.evaluate(`(async () => {
    const { stageMob } = await import('/tools/mobbing-review/stage.js'), S = window.secondGrowth, g = S.game, r = S.renderer, P = window.P = await stageMob(S);
    g.speed = 0; let t = 0;
    window.step = n => { for (let k = 0; k < n; k++) { g.speed = 1; g.update(1 / 30); r.draw(g, S.ui.state, 1 / 30); g.speed = 0; t += 1 / 30; } };
    P.lay('${kind}', '${key}', 5, ${!!soar}); P.look(${zoom}, ${turn} * Math.PI / 180);
    for (let k = 0; k < 40; k++) { step(1); await new Promise(q => setTimeout(q, 40)); }
    P.begin(); t = 0;
    window.now = () => { document.querySelectorAll('.toast,.notice,.toasts').forEach(e => e.remove()); return { t: +t.toFixed(1), mob: P.phase(), birds: P.birds.map(a => a.mob?.phase || a.state).join() }; };
    window.until = s => { let n = 0; while (t < s && n++ < 900) step(1); return now(); };
    window.toDive = () => { let n = 0; const d = () => P.birds.find(a => a.mob?.phase === 'dive'); while (d()?.mob.s > -1.2 && n++ < 200) step(1); while (!(d()?.mob.s > -0.35) && n++ < 500) step(1); return now(); };
    return { at: P.at };
  })()`)));
  const list = at === 'dives' ? ['toDive()', 'toDive()', 'toDive()'] : at.split(',').map(s => `until(${s})`);
  for (const [k, how] of list.entries()) {
    const s = await b.evaluate(`window.${how}`), { data } = await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 88 });
    await writeFile(join(out, `${kind}-${key}-z${zoom}-${k}.jpg`), Buffer.from(data, 'base64'));
    console.log(k, JSON.stringify(s));
  }
  b.assertHealthy();
} finally { await b.close(); }
