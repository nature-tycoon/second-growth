// The beaver's tail slap in the real game (sim/tail-slap.js, decision 0083): a beaver pond on a PNW farm, a cougar on
// its bank, stills at chosen moments of the alarm.
//   nice -n 15 node tools/tail-slap-shots.mjs <outDir> [close|play|all] [camera turns, in degrees: 45,165,285] [close zoom: 4.5, the game's own limit; more for the skin]
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { openBrowser } from './browser-session.mjs';

const out = resolve(process.argv[2] || 'tail-slap-shots'), which = process.argv[3] || 'all', turns = (process.argv[4] || '45,165,285').split(',').map(Number), zoom = +process.argv[5] || 4.5;
const CLOSE = [['rest', 0], ['lift', 0.22], ['up', 0.46], ['strike', 0.55], ['splash', 0.7], ['spray', 0.85], ['dive', 1.05], ['under', 1.6], ['surface', 5.3]];
const PLAY = [['before', 0], ['up', 0.46], ['splash', 0.72], ['spray', 0.85], ['answer', 1.3], ['gone', 2.2]];
await mkdir(out, { recursive: true });
const b = await openBrowser({ label: 'tail-slap', width: 1280, height: 720, software: false });
try {
  await b.send('Page.enable');
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `
    localStorage.setItem('second-growth-settings', JSON.stringify({analytics:false,autosave:false,music:false,nature:false,quality:'high',shadows:true,fps:'30',v:2}));
    sessionStorage.setItem('second-growth-pending', JSON.stringify({map:'pnw',mode:'free',difficulty:'standard'}));` });
  await b.navigate('/');
  await b.waitFor('!!window.secondGrowth && document.getElementById("loading-screen")?.classList.contains("done") !== false', 'Game boot');
  console.log(JSON.stringify(await b.evaluate(`(async () => {
    const { stageSlap } = await import('/tools/beaver-studio/stage.js'), S = window.secondGrowth, g = S.game, r = S.renderer, P = await stageSlap(S);
    g.speed = 0;
    const step = n => { for (let k = 0; k < n; k++) { g.speed = 1; g.update(1 / 60); r.draw(g, S.ui.state, 1 / 60); g.speed = 0; } };
    window.stage = async (zoom, az) => {
      P.lay(); P.look(zoom, az);
      for (let k = 0; k < 90; k++) { step(1); if (k % 15 === 0) await new Promise(q => setTimeout(q, 20)); }
      P.alarm(); let n = 0; while (!P.beaver.slap && n++ < 40) step(1);
      window.t0 = P.beaver.age; return !!P.beaver.slap;
    };
    window.until = d => {
      let n = 0; while (P.beaver.age - window.t0 < d && n++ < 600) step(1);
      document.querySelectorAll('.toast,.notice,.toasts').forEach(e => e.remove());
      const v = r.camera.position.clone().set(P.at[0], r.target.y, P.at[1]).project(r.camera), q = r.canvas?.getBoundingClientRect?.() || { left: 0, top: 0, width: innerWidth, height: innerHeight }, s = P.beaver, st = r.actors.pose.get(s.id);
      return { x: q.left + (v.x + 1) / 2 * q.width, y: q.top + (1 - v.y) / 2 * q.height, phase: s.slap?.phase, bend: st?.drawFly < -8200 ? +(-st.drawFly - 8201).toFixed(2) : 0, drops: r.trailFx.length, rings: r.waterLife.rings.length, others: P.others.map(o => o.slap?.phase) };
    };
    return { at: P.at, bank: P.bank, depth: P.depth };
  })()`)));
  const run = async (name, zoom, az, list, clip) => {
    if (!await b.evaluate(`window.stage(${zoom}, ${az})`)) throw new Error(name + ': no slap');
    for (const [label, at] of list) {
      const s = await b.evaluate(`window.until(${at})`), cw = clip ? 420 : 1280, ch = clip ? 280 : 720;
      const { data } = await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 88, clip: { x: Math.max(0, s.x - cw / 2), y: Math.max(0, s.y - ch / 2), width: cw, height: ch, scale: clip ? 2 : 1 } });
      await writeFile(join(out, `${name}-${label}.jpg`), Buffer.from(data, 'base64'));
      console.log(name, label, JSON.stringify({ ...s, x: undefined, y: undefined }));
    }
  };
  if (which !== 'play') for (const t of turns) await run(`close-${t}`, zoom, t * Math.PI / 180, CLOSE, true);
  if (which !== 'close') { await run('play', 0.62, Math.PI / 4, PLAY, false); await run('near', 1.6, Math.PI / 4, PLAY, false); }
  b.assertHealthy();
} finally { await b.close(); }
