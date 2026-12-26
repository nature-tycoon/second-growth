import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {openBrowser} from '../browser-session.mjs';
const dir=resolve('tools/release-output/wildlife/pnw/otter'),root=dir+'/lab',frames=dir+'/frames';
mkdirSync(frames,{recursive:true});
const src=readFileSync('tools/animal-closeup-review.html','utf8')
.replace('buildSpecies(def,{close})',"buildSpecies(def,{close,far:query.get('model')==='far'})")
.replace('const phase=', 'let phase=')
.replace('0x8a9a5a','0xb4afa7').replace('0x5f6e3c,1.25','0xe1c3ad,1.85')
.replace('new THREE.Vector3(-30,55','new THREE.Vector3(25,40')
.replace('function draw(){',`import {wadeOrSwim} from '../js/render3d/actors-ground.js';
let depthRatio=0;
let amount=0,azimuth=null,clay=false;
window.shot=(view,pose,head,angle,cycle,depth,grey,water=0)=>{
  controls.view.value=view;controls.pose.value=pose;controls.framing.value=head?'head':'fit';
  depthRatio=water;phase=cycle;amount=depth;azimuth=angle;clay=grey;draw();
  return entries[0].canvas.toDataURL('image/png').split(',')[1];
};
function draw(){`)
.replace('  e.mesh.setMatrixAt(0',`  const surf=depthRatio*e.motion.eye[1]*e.scale;
  const c={mo:e.motion,sc:e.scale,a:{x:0,y:0},surf,ground:0,y:0};
  wadeOrSwim({},c);
  ground.position.y=surf-c.y;
  ground.material.color.setHex(depthRatio>0?0x62949b:0xb4afa7);
  if(c.swimming&&Math.abs(ground.position.y-e.motion.eye[1]*e.scale*.85)>1e-6)throw Error('waterline');
  if(amount!==null)e.anim.setW(0,amount);
  e.mesh.setMatrixAt(0`)
.replace('const az={','const az=azimuth??({').replace('controls.view.value]??AZ,el','controls.view.value]??AZ),el')
.replace('scene.add(e.mesh);renderer.render(scene,camera);scene.remove(e.mesh);',`
 const original=e.mesh.material;
 if(clay){e.mesh.material=new THREE.MeshStandardMaterial({color:0xbeb5a7,roughness:.9});}
 scene.add(e.mesh);renderer.render(scene,camera);scene.remove(e.mesh);
 if(clay){e.mesh.material.dispose();e.mesh.material=original;}`);
writeFileSync(root+'/tools/river.html',src);
const browser=await openBrowser({label:'river',root,pixelRatio:2});
try{
  for(const model of ['close','detail','far']){
    await browser.navigate('/tools/river.html?species=pnw:otter&model='+model);
    await browser.waitFor('document.body.dataset.ready==="1"','Otter preview');
    async function shot(name,...args){
      const data=await browser.evaluate('shot(...'+JSON.stringify(args)+')');
      writeFileSync(frames+'/'+name+'.png',Buffer.from(data,'base64'));
    }
    for(const view of ['front','quarter','side','rear']){
      if(model==='close'){
        await shot(view,view,'rest',false,null,0,0,false);
        if(view!=='rear')for(const grey of [false,true])
          await shot(view+(grey?'Clay':'Face'),view,'rest',true,null,0,0,grey);
      }
      if(view==='quarter'||view==='side'){
        for(const depth of [0,.5,1])await shot(model+view+depth,view,'drink',false,null,0,depth,false);
      }
    }
    for(let i=0;i<25;i++){
      const water=1.15*Math.sin(Math.PI*i/24);
      await shot(model+'water'+i,'quarter',water<.85?'walk':'rest',false,.52+i*.025,i*.6,0,false,i===24?0:water);
    }
    for(const action of ['walk','run','drink','crop']){
      const count=model==='close'?24:6;
      for(let i=0;i<count;i++){
        const t=i/count*2*Math.PI;
        await shot(model+action+i,'quarter',action,false,.48,t,action==='drink'?(1-Math.cos(t))/2:action==='crop'?.45*(1-Math.cos(t)):0,false);
      }
    }
  }
  browser.assertHealthy();
}finally{await browser.close()}
