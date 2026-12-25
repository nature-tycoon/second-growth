// Film a sculpted wader fishing on its live map: node tools/heron-studio/wade.mjs map:key OUTDIR [seconds=14] [close=5]
// The bird is set down hungry in the shallows and kept hungry and waiting there; each strike is the simulation's own (fishing.js fishStrike). Saves Wade.mp4, a strip
// of one strike (Strike.jpg: the bill going down, the catch lifted, tossed and swallowed) and prints how near the bill's tip came to the water and the feet to the bottom.
import { openBrowser, pause } from '../browser-session.mjs'; import { writeFileSync } from 'node:fs';
const [map, key] = process.argv[2].split(':'), out = process.argv[3] + '/', secs = +(process.argv[4] || 14), zoom = +(process.argv[5] || 5), S = 'window.secondGrowth';
const b = await openBrowser({ label: 'heron-wade', software: false, width: 1280, height: 960, pixelRatio: 2 });
try {
  await b.evaluate(`localStorage.setItem('second-growth-settings', JSON.stringify({analytics:false,autosave:false,music:false,nature:false,quality:'high',qualityChosen:true,v:2})); sessionStorage.setItem('second-growth-pending', JSON.stringify({map:'${map}',mode:'free',fresh:true}))`);
  await b.navigate('/');
  await b.waitFor(`${S}?.game.map === '${map}' && (!document.getElementById("loading-screen") || document.getElementById("loading-screen").classList.contains("done"))`, 'boot');
  console.log('setup', await b.evaluate(`(async () => { const {game:g,ui,renderer:r}=${S}, {ANIMAL}=await import('/js/data/animals.js'), {shallowsFor}=await import('/js/sim/animal-terrain.js'), {isWater}=await import('/js/config.js'), w=g.world, d=g.catalog.animal['${key}'];
    if(ui.modalOpen) ui.closeModal(); ui.setSpeed(1); d.suit=()=>1; d.req=()=>1; g.wildlife.suit[d.index].fill(1);
    w.waterQ.fill(1); const ok=[]; for(let i=0;i<w.n;i++) if(shallowsFor(w,i,d)&&isWater(w.terrain[i])) ok.push([i%w.w+.5,(i/w.w|0)+.5,i]);
    const lone=c=>{ let n=0; for(let y=-2;y<3;y++) for(let x=-2;x<3;x++) if(w.inb(c[0]+x|0,c[1]+y|0)){ const j=w.idx(c[0]+x|0,c[1]+y|0); n+=(w.tree[j]?-3:0)+(shallowsFor(w,j,d)?1:0); } return n-Math.hypot(c[0]-w.w/2,c[1]-w.h/2)*.1; };
    const at=ok.reduce((a,c)=>lone(c)>lone(a)?c:a); window.D=d; window.AT=at; window.ALL=[]; window.MORE=()=>{ for(const c of ok.slice().sort((a,b)=>Math.hypot(a[0]-at[0],a[1]-at[1])-Math.hypot(b[0]-at[0],b[1]-at[1])).filter((_,i)=>i%5===0).slice(0,4)){ const a=g.wildlife.spawn(ANIMAL['${key}'],c[0],c[1],{silent:true,age:3000}); if(a) ALL.push(a); } window.ME=ALL.at(-1); }; MORE();
    r.target.x=at[0]; r.target.z=at[1]; r.zoom=${zoom}; r.updateCamera(); return [ok.length, at.join(' '), w.terrain[at[2]], !!ME].join(' | '); })()`));
  await pause(1200);
  const res = await b.evaluate(`(async () => { const {billAt}=await import('/js/render3d/animals/sculpted-bird.js'), {SWALLOW}=await import('/js/render3d/eating-pose.js'), {isWater}=await import('/js/config.js'), {fishStrike}=await import('/js/sim/fishing.js'), {game:g,renderer:r}=${S}; return new Promise(done => {
    const src=[...document.querySelectorAll('canvas')].sort((a,b)=>b.width*b.height-a.width*a.height)[0], c=document.createElement('canvas'); c.width=960; c.height=720; const x=c.getContext('2d'), strip=document.createElement('canvas'), sx=strip.getContext('2d'); strip.width=1920; strip.height=1080;
    const type=['video/mp4;codecs=avc1','video/webm;codecs=vp9'].find(q=>MediaRecorder.isTypeSupported(q)), rec=new MediaRecorder(c.captureStream(30),{mimeType:type,videoBitsPerSecond:9e6}), bits=[]; rec.ondataavailable=e=>bits.push(e.data);
    const cues=[-1,.06,.2,.5,.8,1.15,1.4,1.7,2.0,2.5]; let dbg=0, still=0, next=0, id=null, strikes=0, t0=0, log=[], minTip=9, feet=[9,-9], v=r.target.clone(), last='', mats=[];
    rec.onstop=()=>{ const f=new FileReader(); f.onload=()=>done({type,data:f.result.split(',')[1],strip:strip.toDataURL('image/jpeg',.9).split(',')[1],strikes,minTip,feet,log:log.join(' ')}); f.readAsDataURL(new Blob(bits,{type})); };
    const begin=performance.now();
    (function f(){ const here=a=>!a.dead&&!a.leaving&&!a.flying&&r.actors.pose.has(a.id); if(!r.actors.pose.has(ME.id)||ME.dead||ME.flying&&ALL.some(here)){ const to=ALL.find(here); log.push('('+ME.state+')'); if(to) ME=to; else MORE(); if(performance.now()-begin>${secs * 1000 + 8000}) return rec.state==='recording'?rec.stop():done({none:log.join(' ')}); if(!r.actors.pose.has(ME.id)) return requestAnimationFrame(f); }
      const s=r.actors.pose.get(ME.id), mo=r.actors.fauna.motion(D); for(const a of ALL) if(a.leaving) a.leaving=false;
      if(!ME.flying&&ME.state!=='feed'&&!(s.swallow&&s.swallow.t<SWALLOW.end)) { ME.fishFed=0; if(ME.wait>.8) ME.wait=.8; if(ME.state==='idle'){ if(ME.wait<1) ME.wait=1; if(!isWater(g.world.terrain[g.world.idx(ME.x|0,ME.y|0)])){ ME.x=AT[0]; ME.y=AT[1]; ME.path=null; } if((still++)>70&&still%12===0&&(ME.heading=Math.PI*.85,true)&&isWater(g.world.terrain[g.world.idx(ME.x|0,ME.y|0)])) fishStrike(g.wildlife,ME,D,ME.x+Math.cos(ME.heading)*.3,ME.y+Math.sin(ME.heading)*.3); } else still=0; } else still=0;
      const e=r.camera.matrixWorld.elements; r.camera.updateMatrixWorld(); const hh=s.tall||s.h; v.set(s.x,s.y+hh*.5,s.z).project(r.camera);
      const C=r.camera, hy=(C.top-C.bottom)/C.zoom/2, hx=(C.right-C.left)/C.zoom/2, up=Math.hypot(e[4],e[6])||1; r.target.x+=(e[0]*v.x*hx+e[4]/up*v.y*hy/up)*.2; r.target.z+=(e[2]*v.x*hx+e[6]/up*v.y*hy/up)*.2; r.updateCamera(); C.updateMatrixWorld(); v.set(s.x,s.y+hh*.5,s.z).project(C);
      const w=src.width*.5, h=w*.75, X=(v.x+1)/2*src.width, Y=(1-v.y)/2*src.height, draw=(q,dx,dy,dw,dh,k=1)=>q.drawImage(src,Math.max(0,X-w*k/2),Math.max(0,Y-h*k/2),w*k,h*k,dx,dy,dw,dh); draw(x,0,0,960,720);
      if(!t0&&performance.now()-begin>1500){ t0=performance.now(); rec.start(); }
      const q=s.swallow; if(q&&q.t<SWALLOW.end){ if(id!==q.of){ id=q.of; strikes++; } if(strikes===1||next<cues.length) while(next<cues.length&&q.t>=cues[next]){ draw(sx,next%4*480,(next/4|0)*360,480,360,.8); sx.fillStyle='#fff'; sx.font='18px system-ui'; sx.fillText((cues[next]<0?'the strike':cues[next].toFixed(2)+' s'),next%4*480+10,(next/4|0)*360+24); next++; }
        const p=billAt(mo.birdSkin.rig,s.drawFly,v.clone(),s.graze); if(q.t>.1&&q.t<.36) { const surf=r.actors.fauna&&g.world.heightAt(ME.x,ME.y); minTip=Math.min(minTip,s.y+p.y*s.sc); log.push((p.y).toFixed(1)); } }
      if(!ME.flying&&s.fly<.02){ const gy=s.y; feet=[Math.min(feet[0],gy),Math.max(feet[1],gy)]; }
      if(performance.now()-dbg>1500){ dbg=performance.now(); log.push('['+[ME.state,ME.wait?.toFixed(1),still,q?.t?.toFixed(2),s.graze.toFixed(2),g.world.terrain[g.world.idx(ME.x|0,ME.y|0)],ME.flying,g.speed].join()+']'); }
      if(ME.state!==last){ last=ME.state; log.push(last+'@'+((performance.now()-begin)/1000).toFixed(1)); }
      if(t0&&performance.now()-t0>${secs * 1000}) rec.stop(); else requestAnimationFrame(f); })(); }); })()`, (secs + 25) * 1000);
  if (!res || res.none) console.log('no bird', res?.none.slice(0, 300)); else {
    writeFileSync(out + 'Wade.' + (res.type.includes('mp4') ? 'mp4' : 'webm'), Buffer.from(res.data, 'base64')); writeFileSync(out + 'Strike.jpg', Buffer.from(res.strip, 'base64'));
    console.log('strikes', res.strikes, 'tip height', res.minTip.toFixed(3), 'feet', res.feet.map(v => v.toFixed(3)).join('..'), res.log.slice(0, 500));
  }
  console.log('errors', b.errors.length, b.errors.slice(0, 2).join(' | ').slice(0, 500));
} finally { await b.close(); }
