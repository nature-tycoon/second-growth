// Voles on the live PNW map: a crowd close up, turning, Watch's view, one carried by a hawk, and draw time old vs new.
import { openBrowser, pause } from '../browser-session.mjs'; import { writeFileSync, mkdirSync } from 'node:fs';
const old = process.argv.includes('--old'); // (the same scene with the simple model, for comparison)
const out = 'tools/release-output/vole-studio/'; mkdirSync(out, { recursive: true });
const b = await openBrowser({ label: 'vole-live', software: false, width: 1200, height: 750 }), S = 'window.secondGrowth';
const shot = async n => writeFileSync(out + n + '.png', Buffer.from((await b.send('Page.captureScreenshot', { format: 'png' }, b.sessionId)).data, 'base64'));
try {
  await b.evaluate(`localStorage.setItem('second-growth-settings', JSON.stringify({analytics:false,autosave:false,music:false,nature:false,quality:'high',qualityChosen:true,v:2})); sessionStorage.setItem('second-growth-pending', JSON.stringify({map:'pnw',mode:'free',fresh:true}))`);
  await b.navigate('/');
  await b.waitFor(`${S}?.game.map === 'pnw' && (!document.getElementById("loading-screen") || document.getElementById("loading-screen").classList.contains("done"))`, 'boot');
  console.log('setup', await b.evaluate(`(async () => { const {game:g,ui,renderer:r}=${S}, {ANIMAL}=await import('/js/data/animals.js'); if(ui.modalOpen) ui.closeModal(); ui.setSpeed(1); window.V=[]; if(${old}){ delete ANIMAL.vole.sprite.meadowSculpt; delete ANIMAL.vole.sprite.beat; }
    for (let k=0;k<30;k++) { const a=g.wildlife.spawn(ANIMAL.vole,30,30,{silent:true,age:600}); if(!a) continue; a.x=29+(k%6)*.55; a.y=29+(k/6|0)*.6; V.push(a); }
    r.target.x=30.4; r.target.z=30.2; r.zoom=5; return {n:V.length, maxZoom:r.maxZoom, keys:Object.getOwnPropertyNames(Object.getPrototypeOf(r)).filter(k=>/render|frame|draw/i.test(k))}; })()`));
  await pause(2500); if (!old) { await b.evaluate(`(() => { const r=${S}.renderer, s=V.map(a=>r.actors.pose.get(a.id)).filter(s=>s?.visible)[0]; r.target.x=s.x; r.target.z=s.z; r.zoom=14; r.updateCamera(); })()`); await pause(500); await shot('LiveCrowd'); }
  // heading and position, frame by frame, as drawn
  console.log('motion', await b.evaluate(`new Promise(done => { const r=${S}.renderer, last=new Map(); let turn=0, jump=0, n=0, bad=0; const t0=performance.now();
    (function f(){ for(const a of V){ const s=r.actors.pose.get(a.id); if(!s?.visible) continue; n++; if(![s.x,s.y,s.z,s.yaw].every(Number.isFinite)) bad++; const p=last.get(a.id); if(p){ let d=Math.abs(s.yaw-p[0])%6.2832; d=Math.min(d,6.2832-d); turn=Math.max(turn,d); jump=Math.max(jump,Math.hypot(s.x-p[1],s.z-p[2])); } last.set(a.id,[s.yaw,s.x,s.z]); }
    if(performance.now()-t0<15000) requestAnimationFrame(f); else done({samples:n,bad,maxTurnPerFrame:+turn.toFixed(3),maxStepPerFrame:+jump.toFixed(3),alive:V.filter(a=>!a.dead).length}); })(); })`, 25000));
  if (old) process.exitCode = 0; else {
  console.log('watch', await b.evaluate(`(() => { const {ui,game:g}=${S}; const v=V.find(a=>${S}.renderer.actors.pose.get(a.id)?.visible); ui.watch.toggle(); ui.watch.setSpecies('vole'); return {on:ui.watch.on, shot:ui.watch.shot?.agent?.def?.key||ui.watch.shot?.agent?.sp}; })()`));
  await pause(5000); await shot('LiveWatch');
  await b.evaluate(`(async () => { const {game:g,ui,renderer:r}=${S}, {ANIMAL}=await import('/js/data/animals.js'); ui.watch.toggle(); const h=g.wildlife.spawn(ANIMAL.hawk,31,31,{silent:true,age:600}); h.x=31;h.y=31;h.state='feed';h.feedT=60;h.feedAt=[31,31];h.flying=false;h.prey={id:V[0].id,sp:V[0].sp,age:600}; r.target.x=31;r.target.z=31;ui.setSpeed(1); window.H=h; })()`);
  await pause(1500); await b.evaluate(`(() => { const r=${S}.renderer; r.target.x=H.x; r.target.z=H.y; r.zoom=22; r.updateCamera(); })()`); await pause(400); await shot('LiveHawk'); console.log('hawk', await b.evaluate('({state:H.state,prey:H.prey?.sp})'));
  }
  console.log('errors', b.errors.length, b.errors.slice(0, 4).join(' | ').slice(0, 600));
} finally { await b.close(); }
