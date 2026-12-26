// Film one bird of prey through a whole hunt on its live map, soaring, stooping, striking, carrying and eating: node tools/robin-studio/hunt.mjs map:key preyKey OUTDIR [seconds=24] (GRIP=1 prints where the catch is held, frame by frame; FOLLOW=1: selected, as when a player clicks it, which draws the bough it perches on)
// A swimming prey (pnw:eagle cutthroat) films a fishing trip instead, over open water: go, watch, snatch, carry, eat.
// The simulation does it all itself: the bird is only set down hungry over its prey. Saves Hunt.mp4 and a still of each part (Hunt-<part>.jpg).
import { openBrowser, pause } from '../browser-session.mjs'; import { writeFileSync } from 'node:fs';
const [map, key] = process.argv[2].split(':'), prey = process.argv[3], out = process.argv[4] + '/', secs = +(process.argv[5] || 24), S = 'window.secondGrowth';
const b = await openBrowser({ label: 'bird-hunt', software: false, width: 1280, height: 960, pixelRatio: 1.5 });
try {
  await b.evaluate(`localStorage.setItem('second-growth-settings', JSON.stringify({analytics:false,autosave:false,music:false,nature:false,quality:'high',qualityChosen:true,v:2})); sessionStorage.setItem('second-growth-pending', JSON.stringify({map:'${map}',mode:'free',fresh:true}))`);
  await b.navigate('/');
  await b.waitFor(`${S}?.game.map === '${map}' && (!document.getElementById("loading-screen") || document.getElementById("loading-screen").classList.contains("done"))`, 'boot');
  console.log('setup', await b.evaluate(`(async () => { const {game:g,ui,renderer:r}=${S}, {ANIMAL}=await import('/js/data/animals.js'), {soar}=await import('/js/sim/bird-behavior.js'), {isWater,isDeepWater}=await import('/js/config.js'), w=g.world, fishy=g.catalog.animal['${prey}'].move==='swim'; if(ui.modalOpen) ui.closeModal(); ui.setSpeed(1);
    for(const k of ['${key}','${prey}']){ const d=g.catalog.animal[k]; d.suit=()=>1; d.req=()=>1; g.wildlife.suit[d.index].fill(1); }
    const mid=[w.w>>1,w.h>>1]; let at=null, best=1e9; const near=(x,y,n)=>{ let c=0; for(let j=-n;j<=n;j++) for(let k=-n;k<=n;k++) if(w.inb(x+k,y+j)&&w.tree[w.idx(x+k,y+j)]) c++; return c; };
    for(let i=0;i<w.n;i++){ const x=i%w.w, y=i/w.w|0; if(x<9||y<9||x>w.w-10||y>w.h-10||(fishy?!isDeepWater(w.terrain[i])||!isDeepWater(w.terrain[i+1])||!isDeepWater(w.terrain[i-1]):w.terrain[i]>9)||near(x,y,1)) continue; const few=near(x,y,8), d=Math.hypot(x-mid[0],y-mid[1])*.3+(few?few*2:1e3); if(d<best){ best=d; at=[x,y]; } } at||=mid; // (open ground with a tree or two to carry the catch to)
    for(let k=0;k<14;k++) g.wildlife.spawn(ANIMAL.${prey},fishy?at[0]+.5+k%3-1:at[0]-3+k%5*1.5,fishy?at[1]+.5:at[1]-3+(k/5|0)*2,{silent:true,age:400});
    const d0=g.catalog.animal['${key}']; window.ME=g.wildlife.spawn(ANIMAL.${key},at[0]+2,at[1]+2,{silent:true,age:3000}); if(${!!process.env.FOLLOW}) g.selectedAgent=ME; ME.hunger=30; ME.alt=1.4; ME.flying=true; if(fishy){ const {fishChoose}=await import('/js/sim/fishing.js'); ME.x-=5; ME.fishFed=0; for(let k=0;k<60&&!fishChoose(g.wildlife,ME,ANIMAL.${key});k++); } else soar(g.wildlife,ME,ANIMAL.${key}); r.target.x=at[0]; r.target.z=at[1]; r.zoom=12; r.updateCamera(); { const {waterSurfaceY}=await import('/js/render3d/terrain.js'), {gripAt}=await import('/js/render3d/animals/sculpted-bird.js'), V=r.target.clone(); window.DEPTH=s=>{ const mo=r.actors.fauna.pool(d0).motion, sc=s.sc; gripAt(mo.birdSkin.rig,s.drawFly,V); return s.y+V.y*sc-(waterSurfaceY(w,ME.x,ME.y)??NaN); }; } return [at,Math.round(best),!!ME.bird,ME.fishing?.phase]; })()`));
  await pause(1200);
  await b.evaluate(`(() => { const st=document.createElement('style'); st.textContent='#ui,#hud,.hud,[class*=toast],[class*=panel]{visibility:hidden!important}'; document.head.append(st); })()`);
  const res = await b.evaluate(`new Promise(done => { const {renderer:r,game:g}=${S}, src=[...document.querySelectorAll('canvas')].sort((a,b)=>b.width*b.height-a.width*a.height)[0], c=document.createElement('canvas'); c.width=960; c.height=720; const x=c.getContext('2d');
      const type=['video/mp4;codecs=avc1','video/webm;codecs=vp9'].find(q=>MediaRecorder.isTypeSupported(q)), rec=new MediaRecorder(c.captureStream(30),{mimeType:type,videoBitsPerSecond:9e6}), bits=[], stills={}, seen={}, log=[]; rec.ondataavailable=e=>bits.push(e.data);
      let t0=0, n=0, cx=null, cy=null, last='', maxStep=0, was=null; const v=r.target.clone(), begin=performance.now(); r.zoom=${+(process.env.ZOOM || 13)};
      rec.onstop=()=>{ const f=new FileReader(); f.onload=()=>done({type,data:f.result.split(',')[1],n,log,stills,maxStep}); f.readAsDataURL(new Blob(bits,{type})); };
      const part=()=>{ const a=ME; if(a.state==='fish') return a.fishing?.phase==='dive'?(a.stoop>.6?'strike':'stoop'):'fish-'+a.fishing?.phase; if(a.state==='hunt') return a.stoop>=0.9?'strike':a.stoop>0.25?'stoop':'chase'; if(a.state==='carry') return a.carry?.phase==='mantle'?'mantle':'carry'; if(a.state==='feed') return 'eat'; return a.bird?.kind||(a.flying?'fly':a.state); };
      (function f(){ const s=r.actors.pose.get(ME.id); if(!g.wildlife.agents.includes(ME)){ t0?rec.stop():done(null); return; }
        if(!s){ r.target.x=ME.x; r.target.z=ME.y; r.updateCamera(); } // (nothing is drawn of a bird out of view, so there was nothing to follow: a black film)
        if(s){ r.camera.updateMatrixWorld(); v.set(s.x,s.y+.12,s.z).project(r.camera); const C=r.camera, e=C.matrixWorld.elements, hy=(C.top-C.bottom)/C.zoom/2, hx=(C.right-C.left)/C.zoom/2, up=Math.hypot(e[4],e[6])||1, gain=.35;
          r.target.x+=(e[0]*v.x*hx+e[4]/up*v.y*hy/up)*gain; r.target.z+=(e[2]*v.x*hx+e[6]/up*v.y*hy/up)*gain; r.updateCamera(); C.updateMatrixWorld(); v.set(s.x,s.y+.12,s.z).project(C);
          const w=src.width*${+(process.env.CROP || .45)}, h=w*.75, X=(v.x+1)/2*src.width, Y=(1-v.y)/2*src.height; cx=cx==null?X:cx+(X-cx)*.3; cy=cy==null?Y:cy+(Y-cy)*.3;
          x.drawImage(src,Math.max(0,Math.min(src.width-w,cx-w/2)),Math.max(0,Math.min(src.height-h,cy-h/2)),w,h,0,0,960,720); }
        const p=part(); if(s&&window.DEPTH&&(ME.fishing?.phase==='dive'||p==='carry'&&(seen.carry||0)<12)) (window.DIVE||=[]).push(p[0]+'/'+(ME.stoop||0).toFixed(2)+'/'+(s.drawFly||0).toFixed(2)+'/'+DEPTH(s).toFixed(3)); if(s&&ME.prey&&s.meal&&n%8===0) (window.GRIP||=[]).push([p[0],+(s.drawFly||0).toFixed(2),+(s.laid||0).toFixed(2),+Math.hypot(s.meal.x-s.x,s.meal.z-s.z).toFixed(3),+(s.meal.y-s.y).toFixed(3)].join('/')); seen[p]=(seen[p]||0)+1; for(const [j,at] of ({eat:[60,150,240],mantle:[8,24,40],soar:[120,400],carry:[2,12,30,60],stoop:[2,8],strike:[1,3]}[p]||[20]).entries()) if(seen[p]===at) stills[p+(j||'')]=c.toDataURL('image/jpeg',.92);
        if(p!==last){ log.push(p+'@'+((performance.now()-begin)/1000).toFixed(1)); last=p; }
        if(!t0&&performance.now()-begin>1500){ t0=performance.now(); rec.start(); } if(t0) n++;
        if(t0&&performance.now()-t0>${secs * 1000}) rec.stop(); else requestAnimationFrame(f); })(); })`, (secs + 60) * 1000);
  if (!res) console.log('the bird left the map');
  else { writeFileSync(out + `Hunt.${res.type.includes('mp4') ? 'mp4' : 'webm'}`, Buffer.from(res.data, 'base64')); for (const [k, u] of Object.entries(res.stills)) writeFileSync(out + `Hunt-${k}.jpg`, Buffer.from(u.split(',')[1], 'base64')); console.log(res.n, 'frames', res.log.join(' ')); }
  if (process.env.GRIP) console.log('catch (part/fly slot/laid out/ahead/height)', await b.evaluate(`(window.GRIP||[]).join(' ')`));
  if (process.env.GRIP) console.log('dive (part/stoop/fly slot/foot above water)', await b.evaluate(`(window.DIVE||[]).join(' ')`));
  console.log('errors', b.errors.length, b.errors.slice(0, 2).join(' | ').slice(0, 300));
} finally { await b.close(); }
