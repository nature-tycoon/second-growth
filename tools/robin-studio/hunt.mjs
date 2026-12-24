// Film one bird of prey through a whole hunt on its live map, soaring, stooping, striking, carrying and eating: node tools/robin-studio/hunt.mjs map:key preyKey OUTDIR [seconds=24]
// The simulation does it all itself: the bird is only set down hungry over its prey. Saves Hunt.mp4 and a still of each part (Hunt-<part>.jpg).
import { openBrowser, pause } from '../browser-session.mjs'; import { writeFileSync } from 'node:fs';
const [map, key] = process.argv[2].split(':'), prey = process.argv[3], out = process.argv[4] + '/', secs = +(process.argv[5] || 24), S = 'window.secondGrowth';
const b = await openBrowser({ label: 'bird-hunt', software: false, width: 1280, height: 960, pixelRatio: 1.5 });
try {
  await b.evaluate(`localStorage.setItem('second-growth-settings', JSON.stringify({analytics:false,autosave:false,music:false,nature:false,quality:'high',qualityChosen:true,v:2})); sessionStorage.setItem('second-growth-pending', JSON.stringify({map:'${map}',mode:'free',fresh:true}))`);
  await b.navigate('/');
  await b.waitFor(`${S}?.game.map === '${map}' && (!document.getElementById("loading-screen") || document.getElementById("loading-screen").classList.contains("done"))`, 'boot');
  console.log('setup', await b.evaluate(`(async () => { const {game:g,ui,renderer:r}=${S}, {ANIMAL}=await import('/js/data/animals.js'), {soar}=await import('/js/sim/bird-behavior.js'), w=g.world; if(ui.modalOpen) ui.closeModal(); ui.setSpeed(1);
    for(const k of ['${key}','${prey}']){ const d=g.catalog.animal[k]; d.suit=()=>1; d.req=()=>1; g.wildlife.suit[d.index].fill(1); }
    const mid=[w.w>>1,w.h>>1]; let at=null, best=1e9; for(let i=0;i<w.n;i++) if(w.tree[i]&&w.treeG[i]>.55){ const d=Math.hypot(i%w.w-mid[0],(i/w.w|0)-mid[1]); if(d<best&&d>0){ best=d; at=[i%w.w,i/w.w|0]; } } at||=mid;
    for(let k=0;k<14;k++) g.wildlife.spawn(ANIMAL.${prey},at[0]-3+k%5*1.5,at[1]-3+(k/5|0)*2,{silent:true,age:400});
    window.ME=g.wildlife.spawn(ANIMAL.${key},at[0]+2,at[1]+2,{silent:true,age:3000}); ME.hunger=30; ME.alt=1.4; ME.flying=true; soar(g.wildlife,ME,ANIMAL.${key}); r.target.x=at[0]; r.target.z=at[1]; r.zoom=12; r.updateCamera(); return [at,Math.round(best),!!ME.bird]; })()`));
  await pause(1200);
  await b.evaluate(`(() => { const st=document.createElement('style'); st.textContent='#ui,#hud,.hud,[class*=toast],[class*=panel]{visibility:hidden!important}'; document.head.append(st); })()`);
  const res = await b.evaluate(`new Promise(done => { const {renderer:r,game:g}=${S}, src=[...document.querySelectorAll('canvas')].sort((a,b)=>b.width*b.height-a.width*a.height)[0], c=document.createElement('canvas'); c.width=960; c.height=720; const x=c.getContext('2d');
      const type=['video/mp4;codecs=avc1','video/webm;codecs=vp9'].find(q=>MediaRecorder.isTypeSupported(q)), rec=new MediaRecorder(c.captureStream(30),{mimeType:type,videoBitsPerSecond:9e6}), bits=[], stills={}, seen={}, log=[]; rec.ondataavailable=e=>bits.push(e.data);
      let t0=0, n=0, cx=null, cy=null, last='', maxStep=0, was=null; const v=r.target.clone(), begin=performance.now(); r.zoom=${+(process.env.ZOOM || 13)};
      rec.onstop=()=>{ const f=new FileReader(); f.onload=()=>done({type,data:f.result.split(',')[1],n,log,stills,maxStep}); f.readAsDataURL(new Blob(bits,{type})); };
      const part=()=>{ const a=ME; if(a.state==='hunt') return a.stoop>=0.9?'strike':a.stoop>0.25?'stoop':'chase'; if(a.state==='carry') return a.carry?.phase==='mantle'?'mantle':'carry'; if(a.state==='feed') return 'eat'; return a.bird?.kind||(a.flying?'fly':a.state); };
      (function f(){ const s=r.actors.pose.get(ME.id); if(!g.wildlife.agents.includes(ME)){ t0?rec.stop():done(null); return; }
        if(s){ r.camera.updateMatrixWorld(); v.set(s.x,s.y+.12,s.z).project(r.camera); const C=r.camera, e=C.matrixWorld.elements, hy=(C.top-C.bottom)/C.zoom/2, hx=(C.right-C.left)/C.zoom/2, up=Math.hypot(e[4],e[6])||1, gain=.35;
          r.target.x+=(e[0]*v.x*hx+e[4]/up*v.y*hy/up)*gain; r.target.z+=(e[2]*v.x*hx+e[6]/up*v.y*hy/up)*gain; r.updateCamera(); C.updateMatrixWorld(); v.set(s.x,s.y+.12,s.z).project(C);
          const w=src.width*${+(process.env.CROP || .45)}, h=w*.75, X=(v.x+1)/2*src.width, Y=(1-v.y)/2*src.height; cx=cx==null?X:cx+(X-cx)*.3; cy=cy==null?Y:cy+(Y-cy)*.3;
          x.drawImage(src,Math.max(0,Math.min(src.width-w,cx-w/2)),Math.max(0,Math.min(src.height-h,cy-h/2)),w,h,0,0,960,720); }
        const p=part(); seen[p]=(seen[p]||0)+1; if(seen[p]===({eat:40,mantle:16,soar:120,carry:30,stoop:4,strike:2}[p]||20)) stills[p]=c.toDataURL('image/jpeg',.92);
        if(p!==last){ log.push(p+'@'+((performance.now()-begin)/1000).toFixed(1)); last=p; }
        if(!t0&&performance.now()-begin>1500){ t0=performance.now(); rec.start(); } if(t0) n++;
        if(t0&&performance.now()-t0>${secs * 1000}) rec.stop(); else requestAnimationFrame(f); })(); })`, (secs + 20) * 1000);
  if (!res) console.log('the bird left the map');
  else { writeFileSync(out + `Hunt.${res.type.includes('mp4') ? 'mp4' : 'webm'}`, Buffer.from(res.data, 'base64')); for (const [k, u] of Object.entries(res.stills)) writeFileSync(out + `Hunt-${k}.jpg`, Buffer.from(u.split(',')[1], 'base64')); console.log(res.n, 'frames', res.log.join(' ')); }
  console.log('errors', b.errors.length, b.errors.slice(0, 2).join(' | ').slice(0, 300));
} finally { await b.close(); }
