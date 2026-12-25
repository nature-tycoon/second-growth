// Film the bird on its live map, the camera following one bird at a time: [CROP=.42] node tools/robin-studio/film.mjs map:key[:male] OUTDIR [seconds=16] [takes=3] (a smaller CROP for a small bird)
import { openBrowser, pause } from '../browser-session.mjs'; import { writeFileSync } from 'node:fs'; import { SPOTS } from './spots.mjs';
const ALOFT = !!process.env.ALOFT; // ALOFT=1: every take follows a flying bird (an owl hardly walks, and the wait for one on foot times out)
const CLING = !!process.env.CLING; // CLING=1: the odd takes follow a bird working a trunk
const FLOAT = !!process.env.AFLOAT; // AFLOAT=1: the odd takes follow a bird on the water, not one on foot
const HOVER = !!process.env.HOVER; // HOVER=1: every take follows a bird hanging at a flower
const REST = !!process.env.REST; // REST=1: the odd takes follow a bird standing or perched, for one that never hops
const HOLD = !!process.env.HOLD; // HOLD=1: the camera stays on the middle of the patch, for a game speed too fast to follow a bird at
const SPEED = +(process.env.SPEED || 1); // SPEED=2, 3 the faster game speeds, 4 watch pace
const [map, key, sex] = process.argv[2].split(':'), out = process.argv[3] + '/', secs = +(process.argv[4] || 16), takes = +(process.argv[5] || 3), S = 'window.secondGrowth';
const b = await openBrowser({ label: 'bird-film', software: false, width: 1280, height: 960, pixelRatio: 1.5 });
try {
  await b.evaluate(`localStorage.setItem('second-growth-settings', JSON.stringify({analytics:false,autosave:false,music:false,nature:false,quality:'high',qualityChosen:true,v:2})); sessionStorage.setItem('second-growth-pending', JSON.stringify({map:'${map}',mode:'free',fresh:true}))`);
  await b.navigate('/');
  await b.waitFor(`${S}?.game.map === '${map}' && (!document.getElementById("loading-screen") || document.getElementById("loading-screen").classList.contains("done"))`, 'boot');
  await b.evaluate(`(async () => { const {game:g,ui,renderer:r}=${S}, {ANIMAL,maleLook}=await import('/js/data/animals.js'), w=g.world; window.DEF=ANIMAL.${key}; window.LOOK=${sex === 'male' ? '(DEF.sprite.maleShare=1,maleLook(DEF))' : '(DEF.sprite.male&&(DEF.sprite.maleShare=.25),DEF)'}; if(ui.modalOpen) ui.closeModal(); ui.setSpeed(1); { const d=g.catalog.animal[DEF.key]; d.suit=()=>1; d.req=()=>1; g.wildlife.suit[d.index].fill(1); } /* the starting map is bare: without this a forest bird only leaves */
    await ${SPOTS}; for(const [x,y] of window.SPOTS) g.wildlife.spawn(DEF,x,y,{silent:true,age:3000}); r.target.x=MID[0]; r.target.z=MID[1]; r.zoom=14; r.updateCamera(); })()`);
  await pause(1500);
  // take 1: a bird hopping; take 2: one flying; and so on
  for (let t = 1; t <= takes; t++) {
    await b.evaluate(`(() => { const r=${S}.renderer; TOPUP(); ${S}.ui.setSpeed(${SPEED}); r.target.x=MID[0]; r.target.z=MID[1]; r.zoom=4; r.updateCamera(); })()`); await pause(SPEED > 1 && SPEED < 4 ? 200 : 700);
    if (HOVER || t % 2 && !ALOFT) await b.waitFor(`(() => { const q=${S}.renderer.actors.fauna.pool(LOOK); return [q,q.far,q.close].filter(Boolean).some(p=>Array.from({length:p.count},(_,i)=>i).some(i=>${HOVER ? 'p.anim.getY(i)<-.5' : CLING ? 'p.anim.getY(i)<-1' : FLOAT ? 'p.anim.getZ(i)<-.8' : 'Math.abs(p.anim.getZ(i))<.05' + (REST ? '' : '&&p.anim.getY(i)>.5')})); })()`, 'a hopping bird', 30000); // back out, so every bird is drawn
    const res = await b.evaluate(`new Promise(done => { const {renderer:r}=${S}, p=r.actors.fauna.pool(LOOK);
      const list=()=>[p,p.far,p.close].filter(Boolean).flatMap(q=>Array.from({length:q.count},(_,i)=>({x:q.mesh.instanceMatrix.array[i*16+12],y:q.mesh.instanceMatrix.array[i*16+13],z:q.mesh.instanceMatrix.array[i*16+14],fly:q.anim.getZ(i),dip:q.anim.getW(i),gait:q.anim.getY(i)})));
      r.zoom=${HOLD ? 7 : 14}; const atBloom=o=>[...r.actors.flora?.blooms?.values()||[]].some(l=>l.some(b=>Math.hypot(b[0]-o.x,b[2]-o.z)<.3)); let me=list().filter(o=>${HOVER ? 'o.gait<-.9&&atBloom(o)' : t % 2 && !ALOFT ? CLING ? 'o.gait<-1' : FLOAT ? 'o.fly<-.8' : 'Math.abs(o.fly)<.05' + (REST ? '' : '&&o.gait>.4') : 'o.fly>.5'}).sort((a,b)=>a.y-b.y)[0]||list()[0]; if(!me) return done(null);
      const src=[...document.querySelectorAll('canvas')].sort((a,b)=>b.width*b.height-a.width*a.height)[0], c=document.createElement('canvas'); c.width=960; c.height=720; const x=c.getContext('2d');
      const type=['video/mp4;codecs=avc1','video/webm;codecs=vp9'].find(q=>MediaRecorder.isTypeSupported(q)), rec=new MediaRecorder(c.captureStream(30),{mimeType:type,videoBitsPerSecond:9e6}), bits=[]; rec.ondataavailable=e=>bits.push(e.data);
      const log=[]; let cx=null, cy=null, t0=0, n=0; r.target.x=me.x; r.target.z=me.z; r.updateCamera();
      rec.onstop=()=>{ const f=new FileReader(); f.onload=()=>done({type,data:f.result.split(',')[1],n,log:log.join('')}); f.readAsDataURL(new Blob(bits,{type})); };
      const v=r.target.clone(), begin=performance.now();
      (function f(now){ ${HOLD ? 'me={...me,x:MID[0],z:MID[1]}; const near=null;' : ''} const near${HOLD ? '2' : ''}=list().sort((a,b)=>Math.hypot(a.x-me.x,a.z-me.z,a.y-me.y)-Math.hypot(b.x-me.x,b.z-me.z,b.y-me.y))[0]; if(near&&Math.hypot(near.x-me.x,near.z-me.z)<1.5) me=near;${HOVER && !HOLD ? " else { const o=list().find(o=>o.gait<-.5); if(o){ me=o; r.target.x=me.x; r.target.z=me.z; r.updateCamera(); cx=null; } } // (at a fast game speed it darts off between two frames: go to another)\n" : ''}
        r.camera.updateMatrixWorld(); v.set(me.x,me.y+.12,me.z).project(r.camera);
        { const C=r.camera, e=C.matrixWorld.elements, hy=(C.top-C.bottom)/C.zoom/2, hx=(C.right-C.left)/C.zoom/2, up=Math.hypot(e[4],e[6])||1, gain=t0?.16:.4; // slide over the ground until the bird itself, however high, is mid-screen
          r.target.x+=(e[0]*v.x*hx+e[4]/up*v.y*hy/up)*gain; r.target.z+=(e[2]*v.x*hx+e[6]/up*v.y*hy/up)*gain; r.updateCamera(); C.updateMatrixWorld(); v.set(me.x,me.y+.12,me.z).project(C); }
        const w=src.width*${+(process.env.CROP || .42)}, h=w*.75, X=(v.x+1)/2*src.width, Y=(1-v.y)/2*src.height; cx=cx==null?X:cx+(X-cx)*.2; cy=cy==null?Y:cy+(Y-cy)*.2;
        x.drawImage(src,Math.max(0,Math.min(src.width-w,cx-w/2)),Math.max(0,Math.min(src.height-h,cy-h/2)),w,h,0,0,960,720);
        if(!t0&&performance.now()-begin>350){ t0=performance.now(); rec.start(); }
        if(t0&&n++%15===0) log.push(me.gait<-.02&&me.gait>=-1?'n':me.fly>4.4?'S':me.fly>2.4?'b':me.fly>1.02?'L':me.fly>.05?'F':me.fly<-.05?(me.dip>.5?'d':'w'):me.gait<-1?(me.dip>.5?'k':'c'):me.dip>.2?'p':me.gait>.2?'h':'.');
        if(t0&&performance.now()-t0>${secs * 1000}) rec.stop(); else requestAnimationFrame(f); })(); })`, (secs + 15) * 1000);
    if (!res) { console.log('take', t, 'no bird'); continue; }
    const name = `Film${t}.${res.type.includes('mp4') ? 'mp4' : 'webm'}`; writeFileSync(out + name, Buffer.from(res.data, 'base64'));
    console.log(name, res.n, 'frames', Math.round(res.data.length * .75 / 1024), 'KB', res.log); // (. still, h hop, p peck, F flap, b wings shut, L landing, S wings raised, w afloat, d tail up, c clinging, k its bill at the bark, n hanging at a flower)
  }
  console.log('errors', b.errors.length, b.errors.slice(0, 2).join(' | ').slice(0, 300));
} finally { await b.close(); }
