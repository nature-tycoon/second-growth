// The bird on its live map: on the ground, flying, Watch, and drawn steps frame by frame. node tools/robin-studio/live.mjs map:key[:male] OUTDIR
import { openBrowser, pause } from '../browser-session.mjs'; import { writeFileSync } from 'node:fs'; import { SPOTS } from './spots.mjs';
const [map, key, sex] = process.argv[2].split(':'), out = process.argv[3] + '/', S = 'window.secondGrowth';
const b = await openBrowser({ label: 'bird-live', software: false, width: 1200, height: 1100, pixelRatio: 2, ...(process.env.CLOSEUP_ROOT ? { root: process.env.CLOSEUP_ROOT } : {}) });
const shot = async n => writeFileSync(out + n + '.png', Buffer.from((await b.send('Page.captureScreenshot', { format: 'png' }, b.sessionId)).data, 'base64'));
try {
  await b.evaluate(`localStorage.setItem('second-growth-settings', JSON.stringify({analytics:false,autosave:false,music:false,nature:false,quality:'high',qualityChosen:true,v:2})); sessionStorage.setItem('second-growth-pending', JSON.stringify({map:'${map}',mode:'free',fresh:true}))`);
  await b.navigate('/');
  await b.waitFor(`${S}?.game.map === '${map}' && (!document.getElementById("loading-screen") || document.getElementById("loading-screen").classList.contains("done"))`, 'boot');
  console.log('setup', await b.evaluate(`(async () => { const {game:g,ui,renderer:r}=${S}, {ANIMAL,maleLook}=await import('/js/data/animals.js'), w=g.world; window.DEF=ANIMAL.${key}; window.LOOK=${sex === 'male' ? '(DEF.sprite.maleShare=1,maleLook(DEF))' : '(DEF.sprite.male&&(DEF.sprite.maleShare=.25),DEF)'}; if(ui.modalOpen) ui.closeModal(); ui.setSpeed(1); { const d=g.catalog.animal[DEF.key]; d.suit=()=>1; d.req=()=>1; g.wildlife.suit[d.index].fill(1); } /* the starting map is bare: without this a forest bird only leaves */ window.V=[];
    await ${SPOTS}; const [cx,cy]=MID; for(const [x,y] of window.SPOTS){ const a=g.wildlife.spawn(ANIMAL.${key},x,y,{silent:true,age:3000}); if(a) V.push(a); }
    r.target.x=cx; r.target.z=cy; r.zoom=5; r.updateCamera(); return V.length; })()`));
  await pause(1500); await shot('LiveWide');
  const drawn = test => `(() => { const {ui,renderer:r}=${S}, p=r.actors.fauna.pool(LOOK); const hits=[p,p.far,p.close].filter(Boolean).flatMap(q=>Array.from({length:q.count},(_,i)=>({m:Array.from(q.mesh.instanceMatrix.array.slice(i*16,i*16+16)),fly:q.anim.getZ(i),dip:q.anim.getW(i),gait:q.anim.getY(i)}))).filter(o=>${test}); return hits; })()`;
  const near = async (name, test, tries = 50) => { // stop on the first bird drawn doing it, go to it, and cut the picture out around it
    await b.evaluate(`(() => { const r=${S}.renderer; TOPUP(); r.target.x=MID[0]; r.target.z=MID[1]; r.updateCamera(); })()`);
    for (let i = 0; i < tries; i++, await pause(200)) {
      if (!(await b.evaluate(drawn(test))).length) continue;
      const at = await b.evaluate(`(() => { const {ui,renderer:r}=${S}; const h=${drawn(test)}; if(!h.length) return null; ui.setSpeed(0); const m=h[0].m; r.target.x=m[12]; r.target.z=m[14]; r.zoom=16; r.updateCamera(); return h[0]; })()`);
      if (!at) continue;
      await pause(900);
      const c = await b.evaluate(`(() => { const r=${S}.renderer, h=${drawn('true')}; const [X,Z]=${JSON.stringify([at.m[12], at.m[14]])}; const o=h.sort((a,b)=>Math.hypot(a.m[12]-X,a.m[14]-Z)-Math.hypot(b.m[12]-X,b.m[14]-Z))[0]; if(!o) return null; r.camera.updateMatrixWorld(); const v=r.target.clone().set(o.m[12],o.m[13],o.m[14]).project(r.camera); return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight,o.fly,o.dip]; })()`);
      if (c && c[0] > 0 && c[0] < 1200 && c[1] > 200 && c[1] < 960) {
        const w = 460, h = 345, x = Math.max(0, Math.min(1200 - w, c[0] - w / 2)), y = Math.max(0, Math.min(1100 - h, c[1] - h * .6));
        writeFileSync(out + name + '.png', Buffer.from((await b.send('Page.captureScreenshot', { format: 'png', clip: { x, y, width: w, height: h, scale: 1 } }, b.sessionId)).data, 'base64'));
        console.log(name, c.map(n => +n.toFixed(2)).join(' '));
      } else { await b.evaluate(`(() => { const {ui,renderer:r}=${S}; r.zoom=5; r.updateCamera(); ui.setSpeed(1); })()`); continue; } // (it flew out of the picture: try another)
      await b.evaluate(`(() => { const {ui,renderer:r}=${S}; r.zoom=5; r.updateCamera(); ui.setSpeed(1); })()`); await pause(700); return;
    }
    console.log(name, 'not seen');
  };
  await b.evaluate(`(() => { const st=document.createElement('style'); st.textContent='#ui,#hud,.hud,[class*=toast],[class*=panel]{visibility:hidden!important}'; document.head.append(st); })()`);
  await near('LiveGround', 'Math.abs(o.fly)<.05 && o.dip<.1 && o.gait>=0');
  if (await b.evaluate(`import('/js/data/animal-kinds.js').then(m => !!m.trait(DEF, 'floats'))`)) { await near('LiveFloat', 'o.fly<-.9 && o.dip<.1'); await near('LivePaddle', 'o.fly<-.9 && o.gait>.5'); await near('LiveDabble', 'o.fly<0 && o.dip>.95', 90); }
  if (await b.evaluate(`import('/js/data/animal-kinds.js').then(m => !!m.trait(DEF, 'trunkFeed'))`)) { await near('LiveTrunk', '-o.gait%2>.98 && o.dip<.1'); await near('LiveStrike', '-o.gait%2>.98 && o.dip>.7', 90); }
  if (await b.evaluate(`!!window.FLOWERS`)) await near('LiveHover', 'o.gait<-.98 && o.gait>=-1 && o.fly>.9', 90);
  await near('LiveFly', 'o.fly>.9 && o.fly<1.02', 90);
  await near('LiveBound', 'o.fly>2.9 && o.fly<4.2', 90);
  await near('LiveLand', 'o.fly>1.3 && o.fly<2.1');
  await near('LiveFeed', 'Math.abs(o.fly)<.05 && o.dip>.4');
  await b.evaluate(`(() => { const r=${S}.renderer; r.zoom=2.5; r.updateCamera(); })()`); await pause(800);
  console.log('motion', await b.evaluate(`new Promise(done => { const r=${S}.renderer, last=new Map(); let turn=0, jump=0, slow=0, was=performance.now(), n=0, bad=0, flew=0, hop=0; const t0=performance.now();
    (function f(){ const now=performance.now(); slow=Math.max(slow,now-was); was=now; for(const a of V){ const s=r.actors.pose.get(a.id); if(!s?.visible){ last.delete(a.id); continue; } n++; if((s.fly||0)>.5) flew++; if((s.gait||0)>.3) hop++; if(![s.x,s.y,s.z,s.yaw].every(Number.isFinite)) bad++; const p=last.get(a.id); if(p){ let d=Math.abs(s.yaw-p[0])%6.2832; d=Math.min(d,6.2832-d); turn=Math.max(turn,d); jump=Math.max(jump,Math.hypot(s.x-p[1],s.z-p[2])); } last.set(a.id,[s.yaw,s.x,s.z]); }
    if(performance.now()-t0<12000) requestAnimationFrame(f); else done({samples:n,bad,flew,hop,maxTurnPerFrame:+turn.toFixed(3),maxStepPerFrame:+jump.toFixed(3),slowestFrameMs:Math.round(slow)}); })(); })`, 30000));
  await b.evaluate(`(() => { const {ui}=${S}; ui.watch.toggle(); ui.watch.setSpecies('${key}'); })()`); await pause(4000); await shot('LiveWatch');
  console.log('errors', b.errors.length, b.errors.slice(0, 3).join(' | ').slice(0, 500));
} finally { await b.close(); }
