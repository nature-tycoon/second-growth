// A trunk climber held on real trunks on its live map, seen from the side, from behind and three quarters. node tools/robin-studio/climb.mjs map:key OUT.jpg [trees=fir,cedar,alder,maple] [zoom=16]
// It is placed and held by hand, so this shows the drawing, not the behaviour (live.mjs and film.mjs let it act for itself).
import { openBrowser, pause } from '../browser-session.mjs'; import { writeFileSync } from 'node:fs';
const [map, key] = process.argv[2].split(':'), out = process.argv[3], trees = (process.argv[4] || 'fir,cedar,alder,maple').split(','), zoom = +(process.argv[5] || 16), S = 'window.secondGrowth';
const b = await openBrowser({ label: 'bird-climb', software: false, width: 1200, height: 900, pixelRatio: 2 }), pics = [];
try {
  await b.evaluate(`localStorage.setItem('second-growth-settings', JSON.stringify({analytics:false,autosave:false,music:false,nature:false,quality:'high',qualityChosen:true,v:2})); sessionStorage.setItem('second-growth-pending', JSON.stringify({map:'${map}',mode:'free',fresh:true}))`);
  await b.navigate('/');
  await b.waitFor(`${S}?.game.map === '${map}' && (!document.getElementById("loading-screen") || document.getElementById("loading-screen").classList.contains("done"))`, 'boot');
  await b.evaluate(`(async () => { const {game:g,ui,renderer:r}=${S}, {ANIMAL}=await import('/js/data/animals.js'), {isWater}=await import('/js/config.js'), w=g.world; if(ui.modalOpen) ui.closeModal(); ui.setSpeed(1);
    const st=document.createElement('style'); st.textContent='#ui,#hud,.hud,[class*=toast],[class*=panel]{visibility:hidden!important}'; document.head.append(st);
    const d=g.catalog.animal['${key}']; d.suit=()=>1; d.req=()=>1; g.wildlife.suit[d.index].fill(1);
    window.AT={}; let x=(w.w>>1)-6; const y=w.h>>1; for(const k of ${JSON.stringify(trees)}){ while(isWater(w.terrain[w.idx(x,y)])||w.feature[w.idx(x,y)]) x++; const i=w.idx(x,y); w.setPlant(i,g.catalog.plant[k],1); AT[k]=i; x+=4; }
    window.ME=g.wildlife.spawn(ANIMAL.${key},w.w/2+.5,y+.5,{silent:true,age:3000}); const wl=g.wildlife, up=wl.update.bind(wl); wl.update=(...z)=>{ up(...z); window.HOLD?.(ME); };
    window.POSE=(i,h,side)=>{ window.HOLD=a=>{ if(!wl.agents.includes(a)) wl.agents.push(a); Object.assign(a,{flying:false,alt:0,path:null,wait:9,carry:null,birdGoal:null,leaving:false,state:'bird',x:i%w.w+.5,y:(i/w.w|0)+.5,heading:Math.atan2(-Math.sin(side),-Math.cos(side))}); a.bird={kind:'trunk',t:9,h,side}; }; }; })()`);
  const right = await b.evaluate(`(() => { const e=${S}.renderer.camera.matrixWorld.elements; return Math.atan2(e[2],e[0]); })()`); // the side of a trunk that is the picture's right
  for (const tree of trees) for (const [name, turn, h] of [['side', 0, .14], ['quarter', .7, .24], ['back', 1.45, .3], ['high', 0, .42]]) {
    await b.evaluate(`(() => { const r=${S}.renderer, w=${S}.game.world, i=AT.${tree}; POSE(i,${h},${right + turn}); r.target.x=i%w.w+.5; r.target.z=(i/w.w|0)+.5; r.zoom=5; r.updateCamera(); })()`); await pause(name === 'side' ? 2200 : 1200); // (a bird out of the picture is not posed)
    for (let i = 0; i < 7; i++) { await b.evaluate(`(() => { const r=${S}.renderer, C=r.camera, s=r.actors.pose.get(ME.id); if(!s?.center) return; r.zoom=${zoom}; C.updateMatrixWorld(); const v=s.center.clone().project(C), e=C.matrixWorld.elements, hy=(C.top-C.bottom)/C.zoom/2, hx=(C.right-C.left)/C.zoom/2, up=Math.hypot(e[4],e[6])||1; r.target.x+=e[0]*v.x*hx+e[4]/up*v.y*hy/up; r.target.z+=e[2]*v.x*hx+e[6]/up*v.y*hy/up; r.updateCamera(); })()`); await pause(130); }
    const strike = name === 'side', s = await b.evaluate(`new Promise(d => { const r=${S}.renderer, t0=performance.now(); (function f(){ const s=r.actors.pose.get(ME.id); if(${strike ? '(s?.graze||0)<.1' : '(s?.graze||0)>.8'}||performance.now()-t0>3000){ ${S}.ui.setSpeed(0); d([s.graze,s.cling,s.pitch,s.y]); } else requestAnimationFrame(f); })(); })`);
    await pause(150); const w = 440, hh = 400;
    pics.push([`${tree} ${name} ${s.map(n => (+n).toFixed(2)).join(' ')}`, 'data:image/png;base64,' + (await b.send('Page.captureScreenshot', { format: 'png', clip: { x: 600 - w / 2, y: 450 - hh / 2, width: w, height: hh, scale: 1 } }, b.sessionId)).data]);
    await b.evaluate(`${S}.ui.setSpeed(1)`);
  }
  const url = await b.evaluate(`(async () => { const P=${JSON.stringify(pics)}, W=440,H=400,n=4,c=document.createElement('canvas'); c.width=W*n; c.height=H*Math.ceil(P.length/n); const x=c.getContext('2d'); x.font='15px sans-serif'; for(const [k,[l,u]] of P.entries()){ const im=new Image(); im.src=u; await im.decode(); x.drawImage(im,k%n*W,(k/n|0)*H,W,H); x.fillStyle='#fff'; x.fillText(l,k%n*W+8,(k/n|0)*H+20); } return c.toDataURL('image/jpeg',.92); })()`);
  writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
  console.log(out, 'errors', b.errors.length, b.errors.slice(0, 2).join(' | ').slice(0, 400));
} finally { await b.close(); }
