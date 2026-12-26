// A passing flock on a live map, as a player sees it: stills at three distances, then clips.
//   node tools/canada_goose-studio/flock.mjs map[:key] OUTDIR [seconds=8] [clips: wide,follow,close, or none]   (TAG=before names the files; CLOSEUP_ROOT=<checkout> films another model)
import { openBrowser, pause } from '../browser-session.mjs'; import { writeFileSync } from 'node:fs';
const [map, key = 'canada_goose'] = process.argv[2].split(':'), out = process.argv[3] + '/', secs = +(process.argv[4] || 8), clips = (process.argv[5] || 'wide,follow,close').split(','), tag = process.env.TAG ? process.env.TAG + '-' : '', S = 'window.secondGrowth';
const b = await openBrowser({ label: 'flock-film', software: false, width: 1280, height: 960, pixelRatio: 1.5, ...(process.env.CLOSEUP_ROOT ? { root: process.env.CLOSEUP_ROOT } : {}) });
const save = (name, url) => writeFileSync(out + tag + map + '-' + name, Buffer.from(url.split(',')[1], 'base64'));
try {
  await b.evaluate(`localStorage.setItem('second-growth-settings', JSON.stringify({analytics:false,autosave:false,music:false,nature:false,quality:'high',qualityChosen:true,v:2})); sessionStorage.setItem('second-growth-pending', JSON.stringify({map:'${map}',mode:'free',fresh:true}))`);
  await b.navigate('/');
  await b.waitFor(`${S}?.game.map === '${map}' && (!document.getElementById("loading-screen") || document.getElementById("loading-screen").classList.contains("done"))`, 'boot');
  await b.evaluate(`(async () => { const {game:g,ui,renderer:r}=${S}; const {PASSAGE_SPECIES}=await import('/js/data/bird-passage.js'), {spawnPassage}=await import('/js/sim/bird-passage.js'); if(ui.modalOpen) ui.closeModal(); ui.setSpeed(1); g.wildlife.passageWait=1e9; Object.defineProperty(g,'weather',{get:()=>'clear',set(){},configurable:true}); // (a clear day all through)
     window.DEF=PASSAGE_SPECIES['${key}'];
    // FLOCK(ahead, angle): a flock of nine, its leader that many tiles short of the middle of the map
    window.FLOCK=(ahead=0,angle=0.5)=>{ g.wildlife.flyovers.length=0; const f=spawnPassage(g.wildlife,DEF,{n:9,angle}), ux=Math.cos(angle),uy=Math.sin(angle), dx=g.world.w/2-ux*ahead-f[0].x, dy=g.world.h/2-uy*ahead-f[0].y; for(const a of f){a.x+=dx;a.y+=dy;} window.LEAD=f[0]; window.MATE=f[3]; };
    // AIM(bird, zoom, gain): slide over the ground until that bird, however high, is mid-screen
    window.AIM=(a,zoom,gain=1)=>{ const p=r.actors.pose.get(a.id); if(!p) return; r.zoom=zoom; r.updateCamera(); r.camera.updateMatrixWorld(); const v=r.target.clone().set(p.x,p.y,p.z).project(r.camera), C=r.camera, e=C.matrixWorld.elements, hy=(C.top-C.bottom)/C.zoom/2, hx=(C.right-C.left)/C.zoom/2, up=Math.hypot(e[4],e[6])||1; r.target.x+=(e[0]*v.x*hx+e[4]/up*v.y*hy/up)*gain; r.target.z+=(e[2]*v.x*hx+e[6]/up*v.y*hy/up)*gain; r.updateCamera(); };
    window.AFTER=f=>requestAnimationFrame(()=>setTimeout(()=>requestAnimationFrame(f),0)); // (runs after the game has drawn each frame: before it, the canvas is blank)
    window.SRC=[...document.querySelectorAll('canvas')].sort((a,b)=>b.width*b.height-a.width*a.height)[0]; })()`);
  await b.evaluate(`(() => { const st=document.createElement('style'); st.textContent='#ui,#hud,.hud,[class*=toast],[class*=panel]{visibility:hidden!important}'; document.head.append(st); })()`);
  const still = async (name, zoom, who = 'LEAD') => {
    await b.evaluate(`new Promise(done => { FLOCK(0); let n=0; (function f(){ AIM(${who},${zoom}); if(++n<40) requestAnimationFrame(f); else { ${S}.ui.setSpeed(0); setTimeout(done,300); } })(); })`);
    writeFileSync(out + tag + map + '-' + name + '.jpg', Buffer.from((await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 92, clip: { x: 160, y: 120, width: 960, height: 720, scale: 1 } }, b.sessionId)).data, 'base64'));
    await b.evaluate(`${S}.ui.setSpeed(1)`);
  };
  await still('still-wide', 5); await still('still-flock', 10, 'MATE'); await still('still-close', 30);
  const levels = await b.evaluate(`(() => { const p=${S}.renderer.actors.fauna.pool(DEF); return [p.far,p,p.close].map(q=>q&&q.geo.index.count/3); })()`);
  console.log(map, 'triangles far/usual/close', levels.join('/'));
  for (const clip of clips.filter(c => c !== 'none')) {
    const [zoom, who, crop, hold] = { wide: [4.5, 'LEAD', 1, true], follow: [11, 'MATE', .8, false], close: [17, 'LEAD', .8, false] }[clip];
    const res = await b.evaluate(`new Promise(done => { FLOCK(${hold ? 0 : 1}, ${clip === 'close' ? -0.6 : 0.4}); const r=${S}.renderer, c=document.createElement('canvas'); c.width=960; c.height=720; const x=c.getContext('2d'), w=SRC.width*${crop}, h=w*.75;
      const type=['video/mp4;codecs=avc1','video/webm;codecs=vp9'].find(q=>MediaRecorder.isTypeSupported(q)), rec=new MediaRecorder(c.captureStream(30),{mimeType:type,videoBitsPerSecond:8e6}), bits=[]; rec.ondataavailable=e=>bits.push(e.data);
      rec.onstop=()=>{ const f=new FileReader(); f.onload=()=>done({type,data:f.result,n}); f.readAsDataURL(new Blob(bits,{type})); };
      let n=0, t0=0; const begin=performance.now(); { r.target.x=${S}.game.world.w/2; r.target.z=${S}.game.world.h/2; r.zoom=${hold ? zoom : 5}; r.updateCamera(); } // (wide first, so the bird is on screen and has a place to follow)
      let held=0; AFTER(function f(){ if(${hold}&&!t0) AIM(LEAD,${zoom}); if(${hold}&&t0&&!held){ held=1; const p=LEAD.passage; for(const a of ${S}.game.wildlife.flyovers){ a.x-=p.ux*5; a.y-=p.uy*5; a.passage.left+=5; } } /* (aimed at the flock's own height, then held while it comes from 5 tiles back) */ if(!${hold}) AIM(${who},performance.now()-begin<300?5:${zoom},${clip === 'close' ? 1 : 't0?.25:1'}); x.drawImage(SRC,(SRC.width-w)/2,Math.max(0,(SRC.height-h)/2),w,Math.min(h,SRC.height),0,0,960,720);
        if(!t0&&performance.now()-begin>600){ t0=performance.now(); rec.start(); } n++; if(t0&&performance.now()-t0>${secs * 1000}) rec.stop(); else requestAnimationFrame(f); }); })`, (secs + 20) * 1000);
    const name = `flock-${clip}.${res.type.includes('mp4') ? 'mp4' : 'webm'}`; save(name, res.data.replace(/^data:[^,]*,/, ',')); console.log(name, res.n, 'frames');
  }
  console.log('errors', b.errors.length, b.errors.slice(0, 2).join(' | ').slice(0, 300));
} finally { await b.close(); }
