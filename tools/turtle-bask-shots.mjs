// Turtles basking in the real game (sim/turtle-bask.js, decision 0088): the PNW pond, a placed log and one on the bank.
//   nice -n 15 node tools/turtle-bask-shots.mjs <outDir> [pond|bank|all] [camera turns, degrees: 45,165,285] [close zoom: 4.5]
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { openBrowser } from './browser-session.mjs';

const out = resolve(process.argv[2] || 'turtle-bask-shots'), which = process.argv[3] || 'all', turns = (process.argv[4] || '45,165,285').split(',').map(Number), zoom = +process.argv[5] || 4.5;
await mkdir(out, { recursive: true });
const b = await openBrowser({ label: 'turtle-bask', width: 1280, height: 720, software: false });
try {
  await b.send('Page.enable');
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `
    localStorage.setItem('second-growth-settings', JSON.stringify({analytics:false,autosave:false,music:false,nature:false,quality:'high',shadows:true,fps:'30',v:2}));
    sessionStorage.setItem('second-growth-pending', JSON.stringify({map:'pnw',mode:'free',difficulty:'standard'}));` });
  await b.navigate('/');
  await b.waitFor('!!window.secondGrowth && document.getElementById("loading-screen")?.classList.contains("done") !== false', 'Game boot');
  console.log(JSON.stringify(await b.evaluate(`(async () => {
    const { stageBask } = await import('/tools/turtle-studio/bask-stage.js'), S = window.secondGrowth, g = S.game, r = S.renderer, P = window.P = await stageBask(S);
    g.speed = 0;
    window.step = async (until, most = 1500, draw = 1) => { let n = 0; while (n++ < most) { g.speed = 1; g.update(1 / 30); P.hold(); if (n % draw === 0) r.draw(g, S.ui.state, 1 / 30); g.speed = 0; if (until(n)) break; if (n % 20 === 0) await new Promise(q => setTimeout(q, 5)); } r.draw(g, S.ui.state, 1 / 60); document.querySelectorAll('.toast,.notice,.toasts').forEach(e => e.remove()); return P.turtles.map(a => (a.bask?.phase || a.state) + ' head ' + (r.actors.pose.get(a.id)?.graze || 0).toFixed(2)); };
    return { pond: P.inPond, bank: P.onBank, turtles: P.turtles.length };
  })()`)));
  const shot = async (name, close) => {
    const cw = close ? 640 : 1280, ch = close ? 400 : 720;
    const { data } = await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 88, clip: { x: (1280 - cw) / 2, y: (720 - ch) / 2, width: cw, height: ch, scale: close ? 1.6 : 1 } });
    await writeFile(join(out, name + '.jpg'), Buffer.from(data, 'base64'));
  };
  const ev = code => b.evaluate(`(async () => { ${code} })()`);
  for (const spot of ['pond', 'bank']) {
    if (which !== 'all' && which !== spot) continue;
    const at = (z, deg) => `P.look(${z}, ${deg * Math.PI / 180});`;
    await ev(`P.lay('${spot}'); ${at(zoom, turns[0])} await step(n => n > 60);`);
    console.log(spot, 'climb', JSON.stringify(await ev(`const s = await step(() => P.turtles.some(a => a.bask?.phase === 'climb' && a.bask.t > 0.55)); return s;`)));
    await shot(`${spot}-climb1`, true);
    await ev(`await step(n => n > 12);`); await shot(`${spot}-climb2`, true);
    console.log(spot, 'rest', JSON.stringify(await ev(`return step(() => P.turtles.every(a => a.bask?.phase === 'rest' && a.bask.t > 1.5), 1500, 2);`)));
    for (const t of turns) { await ev(`${at(zoom, t)} await step(n => n > 4);`); await shot(`${spot}-rest-${t}`, true); }
    for (const [name, z] of [['near', 1.6], ['play', 0.62]]) { await ev(`${at(z, 45)} await step(n => n > 6);`); await shot(`${spot}-${name}`, false); }
    await ev(`${at(zoom, turns[0])} await step(n => n > 4); P.scare();`); console.log(spot, 'deer', JSON.stringify(await ev(`const d = P.scarer, t = P.turtles[0]; return [d.key, d.x, d.y, t.x, t.y, d.state, d.juvenile, t.bask?.slipAt, t.age, P.turtles.map(a => a.bask?.log)];`)));
    console.log(spot, 'slip', JSON.stringify(await ev(`return step(() => P.turtles.some(a => a.bask?.phase === 'slip' && a.bask.t > 0.33), 90);`)));
    await shot(`${spot}-slip`, true);
    console.log(spot, 'splash', JSON.stringify(await ev(`return step(() => P.turtles.some(a => a.bask?.phase === 'under' && a.bask.t > 0.08), 90);`)));
    await shot(`${spot}-splash`, true);
    console.log(spot, 'gone', JSON.stringify(await ev(`return step(() => P.turtles.every(a => !['rest', 'climb', 'slip'].includes(a.bask?.phase)), 200);`)));
    await shot(`${spot}-gone`, true);
  }
  b.assertHealthy();
} finally { await b.close(); }
