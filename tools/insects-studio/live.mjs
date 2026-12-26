// The three flower visitors over flowers on the live map, today's models beside the ones they replaced (a sprite without its
// insectSculpt): node tools/insects-studio/live.mjs OUTDIR. Writes play, close and eye for each set, flying and resting.
import { openBrowser, pause } from '../browser-session.mjs'; import { mkdirSync, writeFileSync } from 'node:fs';
const out = process.argv[2], S = 'window.secondGrowth'; mkdirSync(out, { recursive: true });
const b = await openBrowser({ label: 'insects-live', software: false, width: 1280, height: 960, pixelRatio: 1.5 });
try {
  await b.evaluate(`localStorage.setItem('second-growth-settings', JSON.stringify({analytics:false,autosave:false,music:false,nature:false,quality:'high',qualityChosen:true,v:2})); sessionStorage.setItem('second-growth-pending', JSON.stringify({map:'pnw',mode:'free',fresh:true}))`);
  await b.navigate('/');
  await b.waitFor(`${S}?.game.map === 'pnw' && (!document.getElementById("loading-screen") || document.getElementById("loading-screen").classList.contains("done"))`, 'boot');
  console.log(await b.evaluate(`(() => { const {game:g,ui,renderer:r}=${S}, w=g.world; if(ui.modalOpen) ui.closeModal(); ui.setSpeed(1);
    let at=null,best=-1e9; for(let z=8;z<w.h-8;z++) for(let x=8;x<w.w-8;x++){ let n=0,trees=0; for(let a=-2;a<=2;a++) for(let c=-2;c<=2;c++){ const i=w.idx(x+a,z+c); n+=w.nectar[i]; trees+=w.tree?.[i]?1:0; } const s=n-trees*3-Math.hypot(x-w.w/2,z-w.h/2)*.02; if(s>best){best=s;at=[x+.5,z+.5];} }
    r.dayCycleOn=false; const p=r.pollinators, kinds=p.species(g), old=kinds.map((k,i)=>({...k,def:{...k.def,key:'before'+i,sprite:{...k.def.sprite,insectSculpt:undefined}}}));
    r.target.x=at[0]; r.target.z=at[1]; r.zoom=6; r.updateCamera(); await new Promise(y=>setTimeout(y,2500));
    const flora=r.actors.flora||r.flora, tiles=[...flora.blooms.values()].filter(l=>l.length>2).map(l=>({l,d:Math.hypot(l[0][0]-at[0],l[0][2]-at[1])})).sort((a,b)=>a.d-b.d), F=tiles[0].l;
    window.AT=[0,2,1].map(k=>F.reduce((s,q)=>s+q[k],0)/F.length); window.FLOWERS=F.map(q=>q.slice(0,3));
    // on the three blooms furthest apart across the picture, or in a row just over them
    const across=q=>q[0]*.707-q[2]*.707, row=[...FLOWERS].sort((a,b)=>across(a)-across(b)), mid=(across(row[0])+across(row.at(-1)))/2, pick=[row[0],[...row.slice(1,-1)].sort((a,b)=>Math.abs(across(a)-mid)-Math.abs(across(b)-mid))[0],row.at(-1)];
    ui.setSpeed(0); window.aim=()=>{ const C=r.camera, m=p.list.reduce((s,q)=>s.map((v,i)=>v+[q.x,q.y+.06,q.z][i]/3),[0,0,0]); window.MID=m; for(let k=0;k<5;k++){ C.updateMatrixWorld(); const v=r.target.clone().set(...m).project(C), e=C.matrixWorld.elements, hy=(C.top-C.bottom)/C.zoom/2, hx=(C.right-C.left)/C.zoom/2, up=Math.hypot(e[4],e[6])||1; r.target.x+=e[0]*v.x*hx+e[4]/up*v.y*hy/up; r.target.z+=e[2]*v.x*hx+e[6]/up*v.y*hy/up; r.updateCamera(); } };
    window.SETS={after:kinds,before:old}; window.show=(set,rest)=>{ p.list.length=0; for(let i=0;i<3;i++) for(let row=0;row<1;row++){ const u=(i-1)*.36, [x,y,z]=rest?pick[i]:[AT[0]+u*.707,Math.max(...FLOWERS.map(q=>q[1]))+.12,AT[1]-u*.707];
      p.list.push({kind:SETS[set][i],x,y,z,yaw:.35+row*1.3,ph:row*1.1+.2,rest:rest?1:0}); } };
    p.update=(game,dt)=>{ for(const q of p.list) if(q.rest===0||window.MOVE) q.ph+=dt*6*(window.MOVE||0); }; return JSON.stringify({AT,flowers:F.length}); })()`.replace('(() => {', `(async () => { window.LV=(await import('/js/config.js')).LEVEL;`)));
  const shot = async (name, k, w = 800) => { const j = await b.evaluate(`new Promise(done=>{ let n=0; (function f(){ if(++n<40) return requestAnimationFrame(f); const src=[...document.querySelectorAll('canvas')].sort((p,q)=>q.width*q.height-p.width*p.height)[0], c=document.createElement('canvas'); c.width=${w}; c.height=${w * .6}; const W=src.width*${k}, H=W*.6; c.getContext('2d').drawImage(src,(src.width-W)/2,(src.height-H)/2,W,H,0,0,c.width,c.height); done(c.toDataURL('image/jpeg',.93)); })(); })`); writeFileSync(`${out}/${name}.jpg`, Buffer.from(j.split(',')[1], 'base64')); };
  for (const [view, zoom, k] of [['play', 3.2, .3], ['close', 14, .5], ['eye', 0, .8]]) {
    await b.evaluate(`(()=>{ const r=${S}.renderer; r.target.x=AT[0]; r.target.z=AT[1]; if(${zoom}){ r.zoom=${zoom}; r.updateCamera(); } })()`);
    for (const pose of ['fly', 'rest']) for (const set of ['before', 'after']) {
      await b.evaluate(`show('${set}',${pose === 'rest'}); ${view === 'eye' ? 'window.MID=[0,1,2].map(i=>'+S+'.renderer.pollinators.list.reduce((s,q)=>s+[q.x,q.y+.05,q.z][i]/3,0))' : 'aim()'}`);
      if (view === 'eye') await b.evaluate(`(()=>{ const {renderer:r,game:g}=${S}, e=r.eye; const d=.95, x=MID[0]+d*.707, z=MID[2]+d*.707, y=MID[1]+.3, was=r.constructor.prototype.updateEye; r.updateEye=function(dt,game){ r.eyeWalk=true; e.pos.set(x,y,z); was.call(r,dt,game); const c=e.camera; e.pos.set(x,y,z); c.position.set(x,y,z); c.lookAt(...MID); c.updateMatrixWorld(); }; r.eyeOn=true; })()`);
      await pause(view === 'play' && set === 'before' ? 2500 : 1500); await shot(`${view}-${pose}-${set}`, k);
    }
  }
  console.log('errors', b.errors.length, b.errors.slice(0, 2).join(' | ').slice(0, 300));
} finally { await b.close(); }
