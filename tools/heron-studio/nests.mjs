// A heronry on the live map: node tools/heron-studio/nests.mjs map:key OUTDIR. Four pairs' platforms round two tall trees by water, one bird on each: two with chicks,
// two sitting. Staged by hand with the simulation paused, so it shows the drawing, not the behaviour (tools/bird-nest-check.mjs covers that). Saves Nests.jpg.
import { openBrowser, pause } from '../browser-session.mjs'; import { writeFileSync } from 'node:fs';
const [map, key] = process.argv[2].split(':'), out = process.argv[3] + '/', S = 'window.secondGrowth';
const b = await openBrowser({ label: 'heron-nests', software: false, width: 1280, height: 900, pixelRatio: 2 });
try {
  await b.evaluate(`localStorage.setItem('second-growth-settings', JSON.stringify({analytics:false,autosave:false,music:false,nature:false,quality:'high',qualityChosen:true,v:2})); sessionStorage.setItem('second-growth-pending', JSON.stringify({map:'${map}',mode:'free',fresh:true}))`);
  await b.navigate('/');
  await b.waitFor(`${S}?.game.map === '${map}' && (!document.getElementById("loading-screen") || document.getElementById("loading-screen").classList.contains("done"))`, 'boot');
  const made = await b.evaluate(`(async () => { const {game:g,ui,renderer:r}=${S}, w=g.world, N=await import('/js/sim/bird-nests.js'), {treeTrunk}=await import('/js/sim/ground-obstacles.js'), {T,DAYS_PER_MONTH,DAYS_PER_YEAR,isWater}=await import('/js/config.js'), {isMale}=await import('/js/data/animals.js');
    if(ui.modalOpen) ui.closeModal(); ui.setSpeed(0); const wl=g.wildlife, d=g.catalog.animal['${key}']; wl.agents=wl.agents.filter(a=>g.catalog.animals[a.sp].move!=='fly'); d.suit=()=>1; d.req=()=>1; wl.suit[d.index].fill(1);
    g.day=Math.floor(g.day/DAYS_PER_YEAR+1)*DAYS_PER_YEAR+d.breed[0]*DAYS_PER_MONTH+7; g.acc=0;
    const kinds=['alder','maple'].map(k=>g.catalog.plant[k]).filter(Boolean); let spot=null, best=1e9;
    for(let i=0;i<w.n;i++){ const x=i%w.w,y=i/w.w|0; if(x<9||y<9||x>w.w-10||y>w.h-10||isWater(w.terrain[i])||isWater(w.terrain[i+1])||w.feature[i]||w.feature[i+1]||w.distWater[i]<2||w.distWater[i]>4) continue; const q=Math.hypot(x-w.w/2,y-w.h/2); if(q<best){ best=q; spot=i; } }
    const pair=[spot,spot+1]; pair.forEach((i,n)=>w.setPlant(i,kinds[n%kinds.length],1)); r.floraPending=true;
    const t=N.calendar(g), made=[]; let n=0; for(const [i,k] of [[pair[0],0],[pair[0],1],[pair[1],0],[pair[1],2]]){ const x=i%w.w,y=i/w.w|0, side=(i*.7+k*2.4)%(Math.PI*2), tr=treeTrunk(w,x,y), o=N.colonyOff(k), chicks=n++%2===0; let a; do { a=wl.spawn(d,x+.5,y+.5,{silent:true,age:3000}); if(!a) throw Error('no bird'); if(isMale(d,a)) { wl.agents.pop(); a=null; } } while(!a);
      a.nest={i,type:'platform',start:chicks?t-N.SIT-1:t-1,x:Math.min(x+.92,Math.max(x+.08,tr[0]+Math.cos(side)*o)),y:Math.min(y+.92,Math.max(y+.08,tr[1]+Math.sin(side)*o)),side,n:3,k,stay:N.COLONY_STAY}; a.x=a.nest.x;a.y=a.nest.y;a.state='bird';a.bird={kind:'nest',t:99,nest:true,phase:chicks?'chicks':'sit'};a.birdGoal=null;a.flying=false;a.alt=0;a.wait=99; made.push(a); }
    window.STAGED=made; const at=[(pair[0]%w.w)+1,(pair[0]/w.w|0)+.5]; window.LOOKAT=at; r.target.x=at[0]; r.target.z=at[1]; r.zoom=5; r.updateCamera(); return made.length; })()`);
  // (the drawn world's clock runs only while the game does: on for each staged frame, off between, so the paused sim never steps)
  for (let z = 0; z < 2; z++) { await b.evaluate(`(async()=>{ const {game:g,ui,renderer:r}=${S}; for(let k=0;k<45;k++){ g.speed=1; r.draw(g,ui.state,.05); g.speed=0; await new Promise(y=>setTimeout(y,20)); const s=r.actors.pose.get(STAGED[0].id); if(s){ r.target.x=LOOKAT[0]; r.target.z=LOOKAT[1]; r.target.y=s.y; r.zoom=5; r.updateCamera(); } } })()`); await pause(300); }
  console.log('birds', made, await b.evaluate(`JSON.stringify(STAGED.map(a=>{ const s=${S}.renderer.actors.pose.get(a.id); return s&&[s.y,s.graze,s.drawFly].map(v=>+v.toFixed(2)); }))`));
  writeFileSync(out + 'Nests.jpg', Buffer.from((await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 85, clip: { x: 240, y: 100, width: 800, height: 700, scale: 1 } }, b.sessionId)).data, 'base64'));
  console.log('errors', b.errors.length, b.errors.slice(0, 2).join(' | ').slice(0, 400));
} finally { await b.close(); }
