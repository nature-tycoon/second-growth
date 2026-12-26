// Turtles on the live PNW map: on the bank, rowing in open water, Watch, and drawn steps frame by frame. node tools/turtle-studio/live.mjs OUTDIR
import { openBrowser, pause } from '../browser-session.mjs'; import { writeFileSync } from 'node:fs';
const out = process.argv[2] + '/', S = 'window.secondGrowth';
const b = await openBrowser({ label: 'turtle-live', software: false, width: 1200, height: 750 });
const shot = async n => writeFileSync(out + n + '.png', Buffer.from((await b.send('Page.captureScreenshot', { format: 'png' }, b.sessionId)).data, 'base64'));
try {
  await b.evaluate(`localStorage.setItem('second-growth-settings', JSON.stringify({analytics:false,autosave:false,music:false,nature:false,quality:'high',qualityChosen:true,v:2})); sessionStorage.setItem('second-growth-pending', JSON.stringify({map:'pnw',mode:'free',fresh:true}))`);
  await b.navigate('/');
  await b.waitFor(`${S}?.game.map === 'pnw' && (!document.getElementById("loading-screen") || document.getElementById("loading-screen").classList.contains("done"))`, 'boot');
  console.log('setup', await b.evaluate(`(async () => { const {game:g,ui,renderer:r}=${S}, {ANIMAL}=await import('/js/data/animals.js'), {LEVEL}=await import('/js/config.js'), w=g.world; if(ui.modalOpen) ui.closeModal(); ui.setSpeed(1); window.V=[];
    // the widest water: most water tiles within three
    let best=[-1]; for(let y=5;y<w.h-5;y++) for(let x=5;x<w.w-5;x++){ let n=0; for(let v=-3;v<=3;v++) for(let u=-3;u<=3;u++) { const q=r.actors.terrain?.waterAt?.(x+u+.5,y+v+.5); if(Number.isFinite(q) && q-w.heightAt(x+u+.5,y+v+.5)*LEVEL>.12) n++; } if(n>best[0]) best=[n,x,y]; }
    window.W=best; for(let k=0;k<24;k++){ const s=k<12?3.2:7, a=g.wildlife.spawn(ANIMAL.turtle,best[1],best[2],{silent:true,age:3000}); if(!a) continue; a.x=best[1]+.5+Math.cos(k*2.4)*s*((k%5)/5+.1); a.y=best[2]+.5+Math.sin(k*2.4)*s*((k%5)/5+.1); V.push(a); }
    r.target.x=best[1]+.5; r.target.z=best[2]+.5; r.zoom=5; r.updateCamera(); return {best,n:V.length}; })()`));
  await pause(1500); await shot('LiveWide');
  const near = async (name, water) => {
    const got = await b.evaluate(`(() => { const {game:g,renderer:r}=${S}; const c=V.map(a=>({a,s:r.actors.pose.get(a.id)})).filter(o=>o.s?.visible && (o.s.swimTuck>.5)===${water}); if(!c.length) return null; const {s}=c[0]; r.target.x=s.x; r.target.z=s.z; r.zoom=16; r.updateCamera(); return {of:c.length,tuck:s.swimTuck,y:s.y}; })()`);
    console.log(name, got); await pause(500); await shot(name); };
  await near('LiveSwim', true); // a few set down on open ground, walking off
  await b.evaluate(`(async () => { const {game:g,renderer:r}=${S}, {ANIMAL}=await import('/js/data/animals.js'), {LEVEL}=await import('/js/config.js'), w=g.world; let at=null;
    for(let d=4;d<16&&!at;d++) for(let k=0;k<16&&!at;k++){ const x=W[1]+Math.cos(k*.39)*d, y=W[2]+Math.sin(k*.39)*d, q=r.actors.terrain?.waterAt?.(x,y); if(!(Number.isFinite(q)&&q>w.heightAt(x,y)*LEVEL-.02)&&w.distWater[(y|0)*w.w+(x|0)]>=2) at=[x,y]; }
    window.LAND=[]; for(let k=0;k<4;k++){ const a=g.wildlife.spawn(ANIMAL.turtle,at[0]|0,at[1]|0,{silent:true,age:3000}); if(!a) continue; a.x=at[0]+(k%2)*.7; a.y=at[1]+(k>>1)*.6; LAND.push(a); V.push(a); } r.target.x=at[0]; r.target.z=at[1]; r.updateCamera(); })()`);
  await pause(1200); await near('LiveLand', false);
  console.log('motion', await b.evaluate(`new Promise(done => { const r=${S}.renderer, last=new Map(); let turn=0, jump=0, slow=0, was=performance.now(), n=0, bad=0, swam=0, gait=0; const t0=performance.now();
    (function f(){ const now=performance.now(); slow=Math.max(slow,now-was); was=now; for(const a of V){ const s=r.actors.pose.get(a.id); if(!s?.visible){ last.delete(a.id); continue; } n++; if(s.swimTuck>.5) swam++; gait=Math.max(gait,s.gait||0); if(![s.x,s.y,s.z,s.yaw].every(Number.isFinite)) bad++; const p=last.get(a.id); if(p){ let d=Math.abs(s.yaw-p[0])%6.2832; d=Math.min(d,6.2832-d); turn=Math.max(turn,d); jump=Math.max(jump,Math.hypot(s.x-p[1],s.z-p[2])); } last.set(a.id,[s.yaw,s.x,s.z]); }
    if(performance.now()-t0<8000) requestAnimationFrame(f); else done({samples:n,bad,swam,gait,maxTurnPerFrame:+turn.toFixed(3),maxStepPerFrame:+jump.toFixed(3), slowestFrameMs:Math.round(slow)}); })(); })`, 20000));
  await b.evaluate(`(() => { const {ui}=${S}; ui.watch.toggle(); ui.watch.setSpecies('turtle'); })()`); await pause(4000); await shot('LiveWatch');
  console.log('errors', b.errors.length, b.errors.slice(0, 3).join(' | ').slice(0, 500));
} finally { await b.close(); }
