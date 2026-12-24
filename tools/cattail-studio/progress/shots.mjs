// node shots.mjs <tag> [views]  -> <tag>-<view>.jpg
import { writeFile, mkdir } from 'node:fs/promises'; import { execFileSync } from 'node:child_process';
const W='/Users/cole/Desktop/Second Growth/.claude/worktrees/sculpted-cattail-9b7b58/';
const { openBrowser } = await import('file://'+encodeURI(W)+'tools/browser-session.mjs');
const tag=process.argv[2], only=process.argv[3]?.split(','), out='/private/tmp/claude-501/s/710689806203/scratchpad/shots'; await mkdir(out,{recursive:true});
const b = await openBrowser({ label:'cattail-shots', width:1200, height:750, software:false, pixelRatio:1.5 });
try {
  await b.send('Page.enable');
  await b.send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('second-growth-settings', JSON.stringify({analytics:false,autosave:false,music:false,nature:false,quality:'high',shadows:true,fps:'30',v:2}));sessionStorage.setItem('second-growth-pending', JSON.stringify({map:'pnw',mode:'free',difficulty:'standard'}));`});
  await b.navigate('/');
  await b.waitFor('!!window.secondGrowth && document.getElementById("loading-screen").classList.contains("done")','boot');
  console.log(await b.evaluate(`(async()=>{
    const S=window.secondGrowth,g=S.game,w=g.world,{T,isWater,LEVEL,DAYS_PER_MONTH}=await import('/js/config.js');
    if(S.ui.modalOpen)S.ui.closeModal(); g.speed=0; g.autosave=false; g.wildlife.agents=[];
    let best=null; for(let y=8;y<w.h-8;y++)for(let x=8;x<w.w-8;x++){let m=0,p=0,t=0;for(let v=-5;v<=5;v++)for(let u=-5;u<=5;u++){const i=w.idx(x+u,y+v),k=w.terrain[i];if(k===T.MARSH)m++;else if(k===T.POND)p++;else if(w.treeG[i]>.4)t++;}
      const s=Math.min(m,40)+Math.min(p,40)-t*.8;if(!best||s>best.s)best={s,x,y,m,p,t};}
    const cat=g.catalog.plants.find(p=>p?.key==='cattail');let n=0;
    for(let v=-9;v<=9;v++)for(let u=-9;u<=9;u++){const x=best.x+u,y=best.y+v;if(!w.inb(x,y))continue;const i=w.idx(x,y);
      const shore=[[1,0],[-1,0],[0,1],[0,-1]].some(([a,c])=>w.inb(x+a,y+c)&&!isWater(w.terrain[w.idx(x+a,y+c)]));
      if(w.terrain[i]===T.MARSH||w.terrain[i]===T.POND&&shore){w.setPlant(i,cat,1);w.groundG[i]=.9;n++;}
      else if(Math.abs(u)<7&&Math.abs(v)<7&&w.tree[i]){w.tree[i]=0;w.treeG[i]=0;}}
    window.st={S,g,w,T,LEVEL,DAYS_PER_MONTH,best};
    window.look=(x,y,z)=>{const r=S.renderer;r.eyeWalk=false;r.setEyeLevel(null);r.fly=null;r.zoomGoal=null;r.followGlide=null;r.target.x=x;r.target.z=y;r.target.y=w.heightAt(x,y)*LEVEL;r.zoom=z;r.updateCamera();};
    window.month=m=>{g.day=Math.floor(g.day/(12*DAYS_PER_MONTH))*12*DAYS_PER_MONTH+m*DAYS_PER_MONTH+DAYS_PER_MONTH/2;g.acc=0;S.renderer.flora.rebuild(g,true);};
    window.frames=async n=>{for(let k=0;k<n;k++){S.renderer.draw(g,S.ui.state,.03);await new Promise(r=>setTimeout(r,25));}};
    let ed=null;for(let v=-6;v<=6;v++)for(let u=-6;u<=6;u++){const x=best.x+u,y=best.y+v,i=w.idx(x,y);if(w.ground[i]===cat.id&&(ed===null||Math.hypot(u,v)<Math.hypot(ed[0]-best.x,ed[1]-best.y)))ed=[x,y];}
    window.st.ed=ed; return JSON.stringify({best,n,ed,wet:S.renderer.flora.wetStems,cine:S.renderer.cinematicStatus,months:DAYS_PER_MONTH});})()`));
  await b.send('Page.addStyleTag',{}).catch(()=>{});
  await b.evaluate(`document.head.insertAdjacentHTML('beforeend','<style>body>*:not(canvas):not(:has(canvas)){display:none!important}#hud,#ui,.hud,.toast,.notice{display:none!important}</style>')`);
  const views={ play:[6,'look(st.best.x,st.best.y,1)'], usual:[6,'look(st.ed[0]+.5,st.ed[1]+.5,1.6)'], close:[6,'look(st.ed[0]+.5,st.ed[1]+.5,4.2)'],
    eye:[6,'(()=>{const r=st.S.renderer,e=r.eye;look(st.ed[0],st.ed[1],2);e.agentId=null;e.pos.set(st.ed[0]+3.6,st.w.heightAt(st.ed[0]+3,st.ed[1]+3)*st.LEVEL+.6,st.ed[1]+3.2);e.forward.set(-.75,0,-.66).normalize();e.look.copy(e.pos).add(e.forward);r.eyeWalk=true;r.eyeOn=true;})()'],
    fall:[9,'look(st.ed[0]+.5,st.ed[1]+.5,1.6)'], winter:[10,'look(st.ed[0]+.5,st.ed[1]+.5,1.6)'], winterclose:[10,'look(st.ed[0]+.5,st.ed[1]+.5,4.2)'], spring:[1,'look(st.ed[0]+.5,st.ed[1]+.5,1.6)'] };
  let cur=null;
  for (const [name,[m,js]] of Object.entries(views)) { if(only&&!only.includes(name))continue;
    if(cur!==m){await b.evaluate(`month(${m})`);cur=m;}
    await b.evaluate(js+';0'); await b.evaluate('frames(12).then(()=>JSON.stringify({wet:st.S.renderer.flora.wetStems}))').then(console.log);
    const {data}=await b.send('Page.captureScreenshot',{format:'png'}); const f=`${out}/${tag}-${name}`; await writeFile(f+'.png',Buffer.from(data,'base64'));
    execFileSync('sips',['-Z','1500','-s','format','jpeg','-s','formatOptions','85',f+'.png','--out',f+'.jpg'],{stdio:'ignore'});execFileSync('rm',[f+'.png']); console.log('saved',f+'.jpg'); }
  console.log('errors',b.errors.slice(0,3));
} finally { await b.close(); }
