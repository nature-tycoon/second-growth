// Bats on the live map by day, dusk and night: [CLOSEUP_ROOT=<checkout>] node tools/bat-studio/live.mjs OUTDIR NAME [stills|film|stills,film] [seconds=8]
// Stills: NAME-day/dusk/night at the closest and usual zoom. Film: NAME-dusk and NAME-day clips, following one bat. (Day: the day cycle switched off, when bats fly in daylight.)
import { openBrowser, pause } from '../browser-session.mjs'; import { writeFileSync } from 'node:fs';
const [out, name, what = 'stills', secs = '8'] = process.argv.slice(2), S = 'window.secondGrowth';
const b = await openBrowser({ label: 'bat-live', ...(process.env.CLOSEUP_ROOT && { root: process.env.CLOSEUP_ROOT }), software: false, width: 1280, height: 960, pixelRatio: 1.5 });
const save = (file, data) => { writeFileSync(`${out}/${name}-${file}`, Buffer.from(data, 'base64')); console.log(`${name}-${file}`); };
try {
  await b.evaluate(`localStorage.setItem('second-growth-settings', JSON.stringify({analytics:false,autosave:false,music:false,nature:false,quality:'high',qualityChosen:true,v:2})); sessionStorage.setItem('second-growth-pending', JSON.stringify({map:'pnw',mode:'free',fresh:true}))`);
  await b.navigate('/');
  await b.waitFor(`${S}?.game.map === 'pnw' && (!document.getElementById("loading-screen") || document.getElementById("loading-screen").classList.contains("done"))`, 'boot');
  const count = await b.evaluate(`(async () => { const {game:g,ui,renderer:r}=${S}, {ANIMAL}=await import('/js/data/animals.js'), w=g.world, D=window.DEF=ANIMAL.bat; if(ui.modalOpen) ui.closeModal(); ui.setSpeed(1);
    const d=g.catalog.animal.bat; d.suit=()=>1; d.req=()=>1; g.wildlife.suit[d.index].fill(1);
    let at=null, best=1e9; for(let y=12;y<w.h-12;y++) for(let x=12;x<w.w-12;x++){ const i=w.idx(x,y), s=Math.hypot(x-w.w/2,y-w.h/2)+(w.distWater[i]===3?0:60); if(s<best){best=s;at=[x+.5,y+.5];} }
    window.G=g; window.AT=at; window.ALL=[]; for(let k=0;k<14;k++){ const a=g.wildlife.spawn(D,at[0]+(k%4-1.5)*1.6,at[1]+((k>>2)-1.5)*1.6,{silent:true,age:900}); if(a) ALL.push(a); }
    window.LIT={day:null,dusk:.862,night:.91}; window.light=n=>{ const u=LIT[n]; r.dayCycleOn=u!=null; window.HOLD=u; }; const cycle=()=>{ if(window.HOLD!=null&&r.todU){ r.todClock=window.HOLD*(window.CYCLE||=r.todClock/r.todU); } requestAnimationFrame(cycle); }; r.dayCycleOn=true; await new Promise(y=>setTimeout(y,400)); window.CYCLE=r.todClock/r.todU; cycle();
    // the bat to follow, and the middle of the picture on it
    window.pick=()=>ALL.filter(a=>g.wildlife.agents.includes(a)&&r.actors.pose.get(a.id)?.center).sort((p,q)=>Math.hypot(p.x-AT[0],p.y-AT[1])-Math.hypot(q.x-AT[0],q.y-AT[1]))[0];
    window.aim=(a,gain)=>{ const c=r.actors.pose.get(a.id)?.center; if(!c) return; const C=r.camera; for(let k=0;k<(gain===1?4:1);k++){ C.updateMatrixWorld(); const v=c.clone().project(C), e=C.matrixWorld.elements, hy=(C.top-C.bottom)/C.zoom/2, hx=(C.right-C.left)/C.zoom/2, up=Math.hypot(e[4],e[6])||1; r.target.x+=(e[0]*v.x*hx+e[4]/up*v.y*hy/up)*gain; r.target.z+=(e[2]*v.x*hx+e[6]/up*v.y*hy/up)*gain; r.updateCamera(); } };
    r.target.x=at[0]; r.target.z=at[1]; r.zoom=4; r.updateCamera(); return ALL.length; })()`);
  console.log('bats', count);
  if (what.includes('stills')) for (const l of ['day', 'dusk', 'night']) for (const [z, zoom] of [['close', 14], ['usual', 3.2]]) {
    await b.evaluate(`(()=>{ light('${l}'); const r=${S}.renderer; r.target.x=AT[0]; r.target.z=AT[1]; r.zoom=3; r.updateCamera(); })()`); await pause(900);
    const jpg = await b.evaluate(`new Promise(done=>{ const r=${S}.renderer, a=pick(); if(!a) return done(null); r.zoom=${zoom}; r.updateCamera(); let n=0; (function f(){ aim(a,1); if(++n<30) return requestAnimationFrame(f);
      const src=[...document.querySelectorAll('canvas')].sort((p,q)=>q.width*q.height-p.width*p.height)[0], c=document.createElement('canvas'); c.width=960; c.height=720; const k=${zoom > 5 ? .3 : .6}, w=src.width*k, h=w*.75; c.getContext('2d').drawImage(src,(src.width-w)/2,(src.height-h)/2,w,h,0,0,960,720); done(c.toDataURL('image/jpeg',.92)); })(); })`);
    if (jpg) save(`${l}-${z}.jpg`, jpg.split(',')[1]); else console.log(l, z, 'no bat');
  }
  if (what.includes('film')) for (const [l, zoom, k] of [['dusk', 14, .42], ['day', 14, .42], ['flock', 5, .95]].filter(c => (process.env.CLIPS || c[0]).includes(c[0]))) {
    await b.evaluate(`(()=>{ light('${l === 'flock' ? 'dusk' : l}'); const r=${S}.renderer; r.target.x=AT[0]; r.target.z=AT[1]; r.zoom=3; r.updateCamera(); ${l === 'flock' ? 'const near=pick(); for(let k=0;near&&k<18;k++){ const a=G.wildlife.spawn(DEF,near.x+(k%4-1.5)*.9,near.y+((k>>2)-1)*.9,{silent:true,age:900}); if(a) ALL.push(a); }' : ''} })()`); await pause(900);
    const res = await b.evaluate(`new Promise(done=>{ const r=${S}.renderer, a=pick(); if(!a) return done(null); r.zoom=${zoom}; r.updateCamera(); aim(a,1);
      const src=[...document.querySelectorAll('canvas')].sort((p,q)=>q.width*q.height-p.width*p.height)[0], c=document.createElement('canvas'); c.width=960; c.height=720; const x=c.getContext('2d');
      const g_=a=>G.wildlife.agents.includes(a)?(r.actors.pose.get(a.id)?.center?'':'not drawn, '+a.state+' '+(a.activity||a.act||'')+(a.hidden?' hidden':'')):'left the map or died'; const type=['video/mp4;codecs=avc1','video/webm;codecs=vp9'].find(q=>MediaRecorder.isTypeSupported(q)), rec=new MediaRecorder(c.captureStream(60),{mimeType:type,videoBitsPerSecond:9e6}), bits=[]; rec.ondataavailable=e=>bits.push(e.data);
      rec.onstop=()=>{ const f=new FileReader(); f.onload=()=>done({type,n,gone:g_(a),data:f.result.split(',')[1]}); f.readAsDataURL(new Blob(bits,{type})); };
      let n=0, t0=0; const begin=performance.now(), w=src.width*${k}, h=w*.75; (function f(){ aim(a,.35); x.drawImage(src,(src.width-w)/2,(src.height-h)/2,w,h,0,0,960,720); if(!t0&&performance.now()-begin>600){t0=performance.now();rec.start();} n++; if(t0&&performance.now()-t0>${+secs * 1000}) rec.stop(); else requestAnimationFrame(f); })(); })`, (+secs + 20) * 1000);
    if (res) { save(`${l}.${res.type.includes('mp4') ? 'mp4' : 'webm'}`, res.data); console.log('  frames', res.n, res.gone ? 'BAT GONE: ' + res.gone : ''); } else console.log(l, 'no bat');
  }
  console.log('errors', b.errors.length, b.errors.slice(0, 2).join(' | ').slice(0, 300));
} finally { await b.close(); }
