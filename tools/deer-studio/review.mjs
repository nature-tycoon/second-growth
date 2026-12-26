import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { openBrowser } from '../browser-session.mjs';
const out='tools/release-output/deer-studio/';
const lab='tools/release-output/wildlife/pnw/deer/';
const page='tools/deer-poses-local.html';
const source=readFileSync('tools/animal-closeup-review.html','utf8');
const save=(name,url)=>writeFileSync(out+name+'.jpg',Buffer.from(url.split(',')[1],'base64'));
for(const before of [true,false]){
  const root=before?resolve('../../../../../..'):process.cwd();
  if(!before)writeFileSync(page,source.replace('for(const c of Object.values(controls))',`
    const {headPose,reachPose}=await import('../js/render3d/actors-ground.js');
    const states=entries.map(e=>({graze:0,yaw:0,dipMode:'reach'}));
    window.record=(frame)=>{
      const active=frame>=4&&frame<57;
      for(let j=0;j<2;j++){
        const a={id:2,headUp:true,move:'ground',state:active&&j?'forage':'idle',drinkT:active&&!j?1:0,forage:j?{food:'grass'}:null};
        const e=entries[j];
        for(let step=0;step<4;step++){
          const c={def:e.def,mo:e.motion,st:states[j],a,y:0,k:.1,time:(4*frame+step)/60,sc:e.scale,
            w:{w:10,h:10,heightAt:()=>0,inb:()=>false},ax:4,az:4,posePitch:0};
          headPose({bout:()=>null},c);
          reachPose({},c);
          states[j].slot=c.headSlot;
        }
        if(frame===43 && !(j?states[j].slot>5.7:states[j].slot>3.8&&states[j].slot<4.3))
          throw Error('Wrong action '+j+' '+states[j].slot);
      }
      draw();
    };
    window.clay=()=>{for(const e of entries){
      const old=e.mesh.material, compile=old.onBeforeCompile;
      old.onBeforeCompile=function(shader,...args){compile.call(this,shader,...args);shader.fragmentShader=shader.fragmentShader.replace('#include <lights_lambert_fragment>','diffuseColor.rgb=vec3(.55);\\n#include <lights_lambert_fragment>')};
      old.customProgramCacheKey=()=> 'clay';old.needsUpdate=true;
    }};
    for(const c of Object.values(controls))`).replace('  e.mesh.setMatrixAt',`
      if(window.movie)e.anim.setW(0,states[entries.indexOf(e)].slot);
      if(window.crop)e.anim.setW(0,5+window.crop);
      e.anim.needsUpdate=true;
      e.mesh.setMatrixAt`));
  const browser=await openBrowser({label:'deer-studio',root,software:false,pixelRatio:1});
  try{
    const view=before?'tools/animal-closeup-review.html':page;
    await browser.navigate('/'+view+'?species=pnw:deer,pnw:deer:male&model=close&framing=fit&view=side&pose=rest');
    await browser.waitFor('document.body.dataset.ready==="1"','Deer review failed');
    async function capture(id,view,framing='fit',pose='rest',extra=''){
      const urls=await browser.evaluate(`(()=>{
        const set=(k,v)=>document.getElementById(k).value=v;
        set('pose','${pose}');set('view','${view}');set('framing','${framing}');
        ${extra||"document.getElementById('view').dispatchEvent(new Event('change'));"}
        return [...document.querySelectorAll('article canvas')].map(c=>c.toDataURL('image/jpeg',.96))
      })()`);
      urls.forEach((u,i)=>save(id+i,u));
    }
    for(const type of before?['original']:['coat','clay']){
      if(type==='clay')await browser.evaluate('window.clay()');
      for(const angle of ['side','quarter','rear','front']){
        await capture(type+angle,angle);
        if(angle!=='rear')await capture(type+'face'+angle,angle,'head');
      }
      if(before){
        await capture('originalDip','side','fit','drink');
        continue;
      }
      for(const angle of ['side','quarter']){
        await capture(type+angle+'Half',angle,'fit','drink',"set('reach',.5);document.getElementById('reach').dispatchEvent(new Event('input'))");
        await capture(type+angle+'Drink',angle,'fit','drink',"set('reach',1);document.getElementById('reach').dispatchEvent(new Event('input'))");
        await capture(type+angle+'Crop',angle,'fit','drink',"window.crop=1;document.getElementById('reach').dispatchEvent(new Event('input'));window.crop=0");
      }
      for(const [i,depth] of [0,.5,1].entries())await capture(type+'dip'+i,'side','fit','drink',
        "set('reach',"+depth+");document.getElementById('reach').dispatchEvent(new Event('input'));");
      if(type==='coat'){
        for(let i=0;i<79;i++)await capture('loop'+i+'-','side','fit','rest','window.movie=true;window.record('+i+');');
        await browser.evaluate('window.movie=false');
      }
    }
    browser.assertHealthy();
  }finally{await browser.close();if(!before)unlinkSync(page)}
}
execFileSync(process.env.SCULPT_PYTHON||'python3',['tools/deer-studio/boards.py'],{stdio:'inherit'});
