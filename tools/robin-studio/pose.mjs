// A bird of prey staged on its live map: eating on open ground, perched, sitting on its nest, walking. node tools/robin-studio/pose.mjs map:key preyKey OUTDIR [names]
// It is placed and held by hand, so this shows the drawing, not the behaviour (hunt.mjs lets it act for itself).
import { openBrowser, pause } from '../browser-session.mjs'; import { writeFileSync } from 'node:fs';
const [map, key] = process.argv[2].split(':'), prey = process.argv[3], out = process.argv[4] + '/', S = 'window.secondGrowth';
const b = await openBrowser({ label: 'bird-pose', software: false, width: 1200, height: 900, pixelRatio: 2 });
const shot = async (name, up = 0.12) => {
  for (let i = 0; i < 6; i++) { // bring the bird itself to the middle, however high it sits
    await b.evaluate(`(() => { const r=${S}.renderer, C=r.camera, s=r.actors.pose.get(ME.id); C.updateMatrixWorld(); const v=r.target.clone().set(s.x,s.y+${up},s.z).project(C), e=C.matrixWorld.elements, hy=(C.top-C.bottom)/C.zoom/2, hx=(C.right-C.left)/C.zoom/2, n=Math.hypot(e[4],e[6])||1; r.target.x+=e[0]*v.x*hx+e[4]/n*v.y*hy/n; r.target.z+=e[2]*v.x*hx+e[6]/n*v.y*hy/n; r.updateCamera(); })()`);
    await pause(150);
  }
  const c = await b.evaluate(`(() => { const r=${S}.renderer, s=r.actors.pose.get(ME.id); r.camera.updateMatrixWorld(); const v=r.target.clone().set(s.x,s.y+${up},s.z).project(r.camera); return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight,s.drawFly,s.graze]; })()`);
  const w = 520, h = 390, x = Math.max(0, Math.min(1200 - w, c[0] - w / 2)), y = Math.max(0, Math.min(900 - h, c[1] - h / 2));
  writeFileSync(out + name + '.png', Buffer.from((await b.send('Page.captureScreenshot', { format: 'png', clip: { x, y, width: w, height: h, scale: 1 } }, b.sessionId)).data, 'base64'));
  console.log(name, c.map(n => +(+n).toFixed(2)).join(' '));
};
try {
  await b.evaluate(`localStorage.setItem('second-growth-settings', JSON.stringify({analytics:false,autosave:false,music:false,nature:false,quality:'high',qualityChosen:true,v:2})); sessionStorage.setItem('second-growth-pending', JSON.stringify({map:'${map}',mode:'free',fresh:true}))`);
  await b.navigate('/');
  await b.waitFor(`${S}?.game.map === '${map}' && (!document.getElementById("loading-screen") || document.getElementById("loading-screen").classList.contains("done"))`, 'boot');
  console.log(await b.evaluate(`(async () => { const {game:g,ui,renderer:r}=${S}, {ANIMAL}=await import('/js/data/animals.js'), N=await import('/js/sim/bird-nests.js'), C=await import('/js/config.js'), w=g.world; if(ui.modalOpen) ui.closeModal(); ui.setSpeed(1);
    const st=document.createElement('style'); st.textContent='#ui,#hud,.hud,[class*=toast],[class*=panel]{visibility:hidden!important}'; document.head.append(st);
    const d=g.catalog.animal['${key}']; d.suit=()=>1; d.req=()=>1; g.wildlife.suit[d.index].fill(1); const mid=[w.w/2,w.h/2], dist=i=>Math.hypot(i%w.w-mid[0],(i/w.w|0)-mid[1]);
    const pick=f=>{ let b=-1,m=1e9; for(let i=0;i<w.n;i++) if(dist(i)<m&&f(i)){ m=dist(i); b=i; } return b; };
    const open=pick(i=>{ const x=i%w.w,y=i/w.w|0; for(let j=-2;j<4;j++) for(let k=-2;k<4;k++) if(!w.inb(x+k,y+j)||w.tree[w.idx(x+k,y+j)]||w.shrub?.[w.idx(x+k,y+j)]||C.isWater(w.terrain[w.idx(x+k,y+j)])||w.feature[w.idx(x+k,y+j)]) return false; return true; });
    const snag=pick(i=>w.feature[i]===C.F.SNAG), nest=pick(i=>N.nestSiteOk(w,i,N.nestType(d),d));
    window.ME=g.wildlife.spawn(ANIMAL.${key},open%w.w+.5,(open/w.w|0)+.5,{silent:true,age:3000}); const wl=g.wildlife, up=wl.update.bind(wl); let on=true; wl.update=(...z)=>{ if(on) up(...z); if(window.HOLD) window.HOLD(ME); }; 
    window.POSE=(i,hold)=>{ window.HOLD=a=>{ if(!wl.agents.includes(a)) wl.agents.push(a); a.flying=false; a.alt=0; a.path=null; a.wait=9; a.prey=null; a.bird=null; a.birdGoal=null; a.carry=null; a.state='idle'; a.x=i%w.w+.5; a.y=(i/w.w|0)+.5; a.leaving=false; a.heading=a.H??.6; hold(a); }; HOLD(ME); r.target.x=ME.x; r.target.z=ME.y; r.zoom=16; r.updateCamera(); };
    window.AT={open,snag,nest}; window.T=0; window.MAKE=()=>{ const n={i:nest,start:N.calendar(g)-5,type:N.nestType(d),x:nest%w.w+.5,y:(nest/w.w|0)+.5,k:null}; return n; }; return JSON.stringify([AT, Object.keys(wl.agents.find(a=>a.nest)?.nest||{})]); })()`));
  const only = process.argv[5]; // (just these pictures: Perch,Nest)
  const PREY = `{id:-5,sp:${S}.game.catalog.animal['${prey}'].index,age:400,juvenile:false,fish:${S}.game.catalog.animal['${prey}'].move==='swim',T:8}`;
  const eat = `a=>{ a.state='feed'; a.feedT=a.feedT>1&&a.feedT<8?a.feedT:7; a.prey=window.PR||=${PREY}; a.feedAt=[a.x,a.y]; }`;
  const go = async (name, js, wait = 1600, up) => { if (only && !only.split(',').includes(name)) return; await b.evaluate(js); await pause(wait); await shot(name, up); };
  await go('Eat1', `ME.H=.4; POSE(AT.open, ${eat})`, 2200); if (!only) { await pause(450); await shot('Eat2'); }
  await go('Eat3', `ME.H=2.4; POSE(AT.open, ${eat})`, 2000);
  if (await b.evaluate(`import('/js/data/animal-kinds.js').then(m => !!m.trait(${S}.game.catalog.animal['${key}'], 'gulps'))`)) { // (swallowing light prey whole, three moments of it: trait gulps)
    for (const [n, left] of [['Gulp1', 5.4], ['Gulp2', 3.3], ['Gulp3', 0.7]]) await go(n, `ME.H=.1; POSE(AT.open, a=>{ a.state='feed'; a.feedT=${left}; a.prey=window.PG||=Object.assign(${PREY},{gulp:true}); a.feedAt=[a.x,a.y]; })`, 1500);
  }
  await go('Stand', `ME.H=.4; POSE(AT.open, a=>{})`);
  await go('StandFar', `${S}.renderer.zoom=5; ${S}.renderer.updateCamera()`, 700);
  await go('Bathe', `ME.H=.4; POSE(AT.open, a=>{ a.state='bird'; a.bird={kind:'bathe',t:9}; a.birdGround=true; })`, 2200);
  if (await b.evaluate('AT.snag>=0')) await go('Perch', `ME.H=.5; POSE(AT.snag, a=>{ a.perchedAt=a.x+','+a.y; a.state='bird'; a.bird={kind:'perch',t:9}; })`, 1800, .02);
  if (await b.evaluate('AT.nest>=0')) await go('Nest', `ME.H=.5; window.NE=MAKE(); NE.side=0; NE.n=2; POSE(AT.nest, a=>{ a.nest=NE; a.state='bird'; a.bird={kind:'nest',t:9,nest:a.nest}; })`, 2000, .06);
  if (await b.evaluate('AT.snag>=0')) await go('Preen', `ME.H=.5; POSE(AT.snag, a=>{ a.perchedAt=a.x+','+a.y; a.state='bird'; a.bird={kind:'preen',t:9}; })`, 1800, .02);
  console.log('errors', b.errors.length, b.errors.slice(0, 2).join(' | ').slice(0, 400));
} finally { await b.close(); }
