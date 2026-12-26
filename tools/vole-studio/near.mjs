// Close live pictures (a feeding hawk with its vole, voles beside it) and one-animal draw time against the simple model.
import { openBrowser, pause } from '../browser-session.mjs'; import { writeFileSync } from 'node:fs';
const out = 'tools/release-output/vole-studio/', S = 'window.secondGrowth', b = await openBrowser({ label: 'vole-near', software: false, width: 1200, height: 750, pixelRatio: 2 });
try {
  if (process.argv.includes('--bench')) for (const model of ['close', 'detail']) { const r = {}; for (const [n, q] of [['new', 'pnw:vole'], ['old', 'weald:vole'], ['new2', 'pnw:vole'], ['old2', 'weald:vole']]) { await b.navigate(`/tools/animal-closeup-review.html?bench=1&model=${model}&species=${q}`); await b.waitFor('!!document.body.dataset.bench', 'bench'); r[n] = await b.evaluate('Object.values(JSON.parse(document.body.dataset.bench))[0]'); } console.log('ms', model, JSON.stringify(r)); }
  await b.evaluate(`localStorage.setItem('second-growth-settings', JSON.stringify({analytics:false,autosave:false,music:false,nature:false,quality:'high',qualityChosen:true,v:2})); sessionStorage.setItem('second-growth-pending', JSON.stringify({map:'pnw',mode:'free',fresh:true}))`);
  await b.navigate('/'); await b.waitFor(`${S}?.game.map === 'pnw' && (!document.getElementById("loading-screen") || document.getElementById("loading-screen").classList.contains("done"))`, 'boot');
  await pause(1500);
  await b.evaluate(`(async () => { const {game:g,ui,renderer:r}=${S}, {ANIMAL}=await import('/js/data/animals.js'); if(ui.modalOpen) ui.closeModal(); ui.setSpeed(1); const h=g.wildlife.spawn(ANIMAL.hawk,40,30,{silent:true,age:600}); Object.assign(h,{x:40,y:30,state:'feed',feedT:60,feedAt:[40,30],flying:false,prey:{id:-5,sp:ANIMAL.vole.id ?? g.catalog.animals.indexOf(ANIMAL.vole),age:600}});
    window.V=[]; for (let k=0;k<5;k++) { const a=g.wildlife.spawn(ANIMAL.vole,41,31,{silent:true,age:600}); a.x=40.3+k*.28; a.y=30.7+(k%2)*.3; a.state='idle'; a.wait=99; V.push(a); } window.H=h; r.target.x=40.6; r.target.z=30.5; r.zoom=8; })()`);
  await pause(1800);
  await b.evaluate(`(() => { const r=${S}.renderer; r.target.x=40.6; r.target.z=30.5; r.zoom=8; r.updateCamera(); for (const id of ['hud','ui']) document.getElementById(id)?.style.setProperty('display','none'); })()`); await pause(500);
  const p = await b.evaluate(`(() => { const r=${S}.renderer, s=r.actors.pose.get(H.id), q=r.project(s.x,s.y,s.z); return {x:q.x,y:q.y,zoom:r.zoom,lod:V.map(a=>!!r.actors.pose.get(a.id)?.visible)}; })()`); console.log(JSON.stringify(p));
  writeFileSync(out + 'LiveNear.png', Buffer.from((await b.send('Page.captureScreenshot', { format: 'png', clip: { x: 250, y: 130, width: 700, height: 460, scale: 1 } }, b.sessionId)).data, 'base64'));
  console.log('errors', b.errors.length, b.errors.slice(0, 3).join('|').slice(0, 300));
} finally { await b.close(); }
