// Fish on the live PNW map: a shoal from above, close up swimming, turning and holding, Watch, an eagle's catch, and drawn steps
// frame by frame, with the most drawn at each distance. A salmon also leaps, and a bear eats it on the bank instead of an eagle.
// node tools/cutthroat-studio/live.mjs OUTDIR [speciesKey] [old: the shared fish, for a before picture]
import { openBrowser, pause } from '../browser-session.mjs'; import { writeFileSync } from 'node:fs';
const out = process.argv[2] + '/', key = process.argv[3] || 'cutthroat', old = process.argv[4] === 'old', S = 'window.secondGrowth';
const b = await openBrowser({ label: 'fish-live', software: false, width: 1200, height: 750 });
const shot = async n => writeFileSync(out + n + (old ? '-old' : '') + '.png', Buffer.from((await b.send('Page.captureScreenshot', { format: 'png' }, b.sessionId)).data, 'base64'));
try {
  await b.evaluate(`localStorage.setItem('second-growth-settings', JSON.stringify({analytics:false,autosave:false,music:false,nature:false,quality:'high',qualityChosen:true,v:2})); sessionStorage.setItem('second-growth-pending', JSON.stringify({map:'pnw',mode:'free',fresh:true}))`);
  await b.navigate('/');
  await b.waitFor(`${S}?.game.map === 'pnw' && (!document.getElementById("loading-screen") || document.getElementById("loading-screen").classList.contains("done"))`, 'boot');
  console.log('setup', await b.evaluate(`(async () => { const {game:g,ui,renderer:r}=${S}, {ANIMAL}=await import('/js/data/animals.js'), {LEVEL}=await import('/js/config.js'), w=g.world; if(ui.modalOpen) ui.closeModal(); ui.setSpeed(1); window.V=[]; Object.defineProperty(g,'weather',{get:()=>'clear',set(){}}); if(${old}) for(const k of Object.keys(ANIMAL['${key}'].sprite)) if(k.endsWith('Sculpt')) delete ANIMAL['${key}'].sprite[k];
    let best=[-1]; for(let y=5;y<w.h-5;y++) for(let x=5;x<w.w-5;x++){ let n=0; for(let v=-3;v<=3;v++) for(let u=-3;u<=3;u++) { const q=r.actors.terrain?.waterAt?.(x+u+.5,y+v+.5); if(Number.isFinite(q) && q-w.heightAt(x+u+.5,y+v+.5)*LEVEL>.12) n++; } if(n>best[0]) best=[n,x,y]; }
    for(let k=0;k<16;k++){ const s=2.6, a=g.wildlife.spawn(ANIMAL['${key}'],best[1],best[2],{silent:true,age:800}); if(!a) continue; a.x=best[1]+.5+Math.cos(k*2.4)*s*((k%5)/5+.1); a.y=best[2]+.5+Math.sin(k*2.4)*s*((k%5)/5+.1); V.push(a); }
    if (ANIMAL['${key}'].special==='salmon') { for(const a of V.splice(0)) g.wildlife.remove(a,'natural'); for(let k=0;k<16;k++) g.wildlife.immigrateSalmon(ANIMAL['${key}']); V.push(...g.wildlife.agents.filter(a=>a.spawner)); if(V.length){ best[1]=V[0].x|0; best[2]=V[0].y|0; } } // (a real run, up from the river)
    window.W=best; r.target.x=best[1]+.5; r.target.z=best[2]+.5; r.zoom=5; r.updateCamera(); return {best,n:V.length}; })()`));
  const drawn = async name => console.log('drawn', name, '[far, usual, close]', JSON.stringify(await b.evaluate(`(() => { const g=${S}.game, F=${S}.renderer.actors.fauna, p=F.species.get(F.modelKey(g.catalog.animal['${key}'])); return p && [p.far?.count||0,p.count||p.mesh?.count||0,p.close?.count||0]; })()`)));
  const salmon = await b.evaluate(`import('/js/data/animals.js').then(m => m.ANIMAL['${key}'].special === 'salmon')`);
  await pause(2500); await shot('LiveWide'); await drawn('wide');
  // Fish show through the water only while followed or selected, so the close shots follow one until it does what is wanted.
  const near = async (name, want) => { console.log(name, await b.evaluate(`new Promise(done => { const {game:g,ui,renderer:r}=${S}, t0=performance.now(); let a=null, since=0; (function f(){ const now=performance.now();
    if(!a||now-since>2600){ a=V[Math.floor(Math.random()*V.length)]; since=now; g.selectedAgent=a; ui.follow=a; r.zoom=16; }
    const s=r.actors.pose.get(a.id); if(s&&now-since>1300&&(${want})||now-t0>9000) done(s?{state:a.state,gait:+(s.gait||0).toFixed(2),bend:+(s.bend||0).toFixed(2)}:null); else requestAnimationFrame(f); })(); })`, 15000)); await shot(name); };
  await near('LiveSwim', 's.gait>.7'); await near('LiveTurn', 's.bend===undefined||Math.abs(s.bend)>.3'); await near('LiveHold', 's.gait<.15'); await drawn('close');
  if (salmon) await near('LiveLeap', 's.jp>.12&&s.jp<.3');
  await b.evaluate(`(() => { const {game:g,ui}=${S}; g.selectedAgent=null; ui.follow=null; })()`);
  console.log('motion', await b.evaluate(`new Promise(done => { const r=${S}.renderer, last=new Map(); let turn=0, jump=0, slow=0, was=performance.now(), n=0, bad=0, gait=0, bend=0; const t0=performance.now();
    (function f(){ const now=performance.now(); slow=Math.max(slow,now-was); was=now; for(const a of V){ const s=r.actors.pose.get(a.id); if(!s?.visible){ last.delete(a.id); continue; } n++; gait=Math.max(gait,s.gait||0); bend=Math.max(bend,Math.abs(s.bend||0)); if(![s.x,s.y,s.z,s.yaw].every(Number.isFinite)) bad++; const p=last.get(a.id); if(p){ let d=Math.abs(s.yaw-p[0])%6.2832; d=Math.min(d,6.2832-d); turn=Math.max(turn,d); jump=Math.max(jump,Math.hypot(s.x-p[1],s.z-p[2])); } last.set(a.id,[s.yaw,s.x,s.z]); }
    if(performance.now()-t0<5000) requestAnimationFrame(f); else done({samples:n,bad,gait,bend,maxTurnPerFrame:+turn.toFixed(3),maxStepPerFrame:+jump.toFixed(3), slowestFrameMs:Math.round(slow)}); })(); })`, 20000));
  // An eagle (a bear for salmon) set down on the bank with a fish, as its own meal is drawn.
  console.log('catch', await b.evaluate(`(async () => { const {game:g,renderer:r}=${S}, {ANIMAL}=await import('/js/data/animals.js'), f=V[0]; let [bx,by]=[W[1]-6,W[2]], bd=1e9; const w=g.world; if(${salmon}) for(let i=0;i<w.n;i++){ const x=i%w.w,y=i/w.w|0,d=Math.hypot(x-W[1],y-W[2]); if(w.distWater[i]===2&&d<bd){ bd=d; bx=x; by=y; } } const e=g.wildlife.spawn(ANIMAL[${salmon}?'bear':'eagle'],bx,by,{silent:true,age:2000}); if(!e) return null;
    ${S}.ui.controls?.setFollow?.(null); window.E=e; window.hold=setInterval(()=>{ e.state='feed'; e.wait=9; e.alt=0; e.prey={id:f.id,sp:f.sp,age:800,fish:true}; },16); r.target.x=e.x; r.target.z=e.y; r.zoom=12; r.updateCamera(); return [e.x,e.y]; })()`));
  await pause(2500); await b.evaluate(`(() => { const r=${S}.renderer, s=r.actors.pose.get(E.id); if(s){ r.target.x=s.x; r.target.z=s.z; r.azTarget=s.yaw+.6; r.updateCamera(); } })()`); await pause(1500); await shot('LiveCatch'); await b.evaluate('clearInterval(hold)');
  await b.evaluate(`(() => { const {ui}=${S}; ui.watch.toggle(); ui.watch.setSpecies('${key}'); })()`); await pause(3500); await shot('LiveWatch'); await drawn('watch');
  console.log('errors', b.errors.length, b.errors.slice(0, 3).join(' | ').slice(0, 500));
} finally { await b.close(); }
