// Rabbits on the live PNW map: grazing, hopping and frozen close up, frame-by-frame motion, Watch, and (--bench) draw time against the simple rabbit.
import { openBrowser, pause } from '../browser-session.mjs'; import { writeFileSync, mkdirSync } from 'node:fs';
const out = 'tools/release-output/rabbit-studio/', S = 'window.secondGrowth'; mkdirSync(out, { recursive: true });
const b = await openBrowser({ label: 'rabbit-live', software: false, width: 1200, height: 750 });
const shot = async n => writeFileSync(out + n + '.png', Buffer.from((await b.send('Page.captureScreenshot', { format: 'png' }, b.sessionId)).data, 'base64'));
try {
  if (process.argv.includes('--bench')) {
    for (const model of ['close', 'detail']) { const r = {}; for (const [n, q] of [['new', 'pnw:rabbit'], ['old', 'atlanta:cottontail'], ['new2', 'pnw:rabbit'], ['old2', 'atlanta:cottontail']]) { await b.navigate(`/tools/animal-closeup-review.html?bench=1&model=${model}&species=${q}`); await b.waitFor('!!document.body.dataset.bench', 'bench'); r[n] = await b.evaluate('Object.values(JSON.parse(document.body.dataset.bench))[0]'); } console.log('ms', model, JSON.stringify(r)); }
  } else {
    await b.evaluate(`localStorage.setItem('second-growth-settings', JSON.stringify({analytics:false,autosave:false,music:false,nature:false,quality:'high',qualityChosen:true,v:2})); sessionStorage.setItem('second-growth-pending', JSON.stringify({map:'pnw',mode:'free',fresh:true}))`);
    await b.navigate('/');
    await b.waitFor(`${S}?.game.map === 'pnw' && (!document.getElementById("loading-screen") || document.getElementById("loading-screen").classList.contains("done"))`, 'boot');
    await b.evaluate(`(async () => { const {game:g,ui,renderer:r}=${S}, {ANIMAL}=await import('/js/data/animals.js'); if(ui.modalOpen) ui.closeModal(); ui.setSpeed(1); window.V=[];
      for (let k=0;k<14;k++) { const a=g.wildlife.spawn(ANIMAL.rabbit,30,30,{silent:true,age:600}); if(!a) continue; a.x=29+(k%5)*.6; a.y=29+(k/5|0)*.7; if(k%3===0){a.state='idle';a.wait=60;} V.push(a); }
      r.target.x=30.2; r.target.z=29.8; r.zoom=8; r.updateCamera(); document.getElementById('hud')?.style.setProperty('display','none'); })()`);
    await pause(2500); await b.evaluate(`(() => { const r=${S}.renderer, s=V.map(a=>r.actors.pose.get(a.id)).filter(s=>s?.visible)[0]; if(s){r.target.x=s.x; r.target.z=s.z;} r.zoom=r.maxZoom||20; r.updateCamera(); })()`); await pause(700); await shot('LiveCrowd');
    console.log('motion', await b.evaluate(`new Promise(done => { const r=${S}.renderer, last=new Map(); let turn=0, jump=0, n=0, bad=0; const seen={}, t0=performance.now();
      (function f(){ for(const a of V){ const s=r.actors.pose.get(a.id); if(!s?.visible) continue; n++; seen[a.state]=(seen[a.state]||0)+1; if(![s.x,s.y,s.z,s.yaw].every(Number.isFinite)) bad++; const p=last.get(a.id); if(p){ let d=Math.abs(s.yaw-p[0])%6.2832; d=Math.min(d,6.2832-d); turn=Math.max(turn,d); jump=Math.max(jump,Math.hypot(s.x-p[1],s.z-p[2])); } last.set(a.id,[s.yaw,s.x,s.z]); }
      if(performance.now()-t0<12000) requestAnimationFrame(f); else done({samples:n,bad,seen,maxTurnPerFrame:+turn.toFixed(3),maxStepPerFrame:+jump.toFixed(3)}); })(); })`, 25000));
    await b.evaluate(`(() => { const {ui}=${S}; ui.watch.toggle(); ui.watch.setSpecies('rabbit'); })()`); await pause(4500); await shot('LiveWatch');
  }
  console.log('errors', b.errors.length, b.errors.slice(0, 4).join(' | ').slice(0, 600));
} finally { await b.close(); }
