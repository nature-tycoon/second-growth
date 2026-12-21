// Reuse the studio's skeleton and clip reader without decoding the atlas in Node.
import {register} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import {loadCougar} from './rig.js';
register('../three-loader.mjs',import.meta.url);
const T=await import('three');
globalThis.createImageBitmap=async()=>null;
const root=new T.Group(),file=readFileSync(new URL('Cougar.glb',import.meta.url));
const {rig,mixer,clips}=await loadCougar(T,file.buffer.slice(file.byteOffset,file.byteOffset+file.length),root);
const skeleton=root.children[0].skeleton,rows=[],starts={};
function sample(lift=0){
  rig.updateMatrixWorld(true);
  skeleton.update();
  const m=skeleton.boneMatrices;
  for(let i=0;i<m.length;i+=16)for(let j=0;j<3;j++)
    rows.push(m[i+j],m[i+j+4],m[i+j+8],m[i+j+12]-(j===1?lift:0));
}
sample();
for(const clip of clips){
  starts[clip.name]=rows.length/(12*skeleton.bones.length);
  const action=mixer.clipAction(clip);
  action.setLoop(T.LoopOnce,1).play();
  action.clampWhenFinished=true;
  for(let i=0;i<=40;i++){
    mixer.setTime(i*clip.duration/40);
    // The simulation supplies the world-space leap arc.
    const u=Math.min(1,Math.max(0,(i/40-.29)/.42));
    sample(clip.name==='Leap'?.355*4*u*(1-u):0);
  }
  action.stop();
}
if(!rows.every(Number.isFinite))throw Error('Bad bone matrix');
const data=Buffer.from(Uint16Array.from(rows,T.DataUtils.toHalfFloat).buffer).toString('base64');
writeFileSync(new URL('../../assets/cougar/clips.js',import.meta.url),'export const starts='+JSON.stringify(starts)+', data="'+data+'";\n');
