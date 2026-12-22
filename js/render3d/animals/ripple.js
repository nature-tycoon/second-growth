// Ripple v02. Coordinates are in side-plate pixels, with Z up.
import * as T from 'three';
import {P,EAR_FLAG} from './model-core.js';
import Usual from '../../../assets/otter/Usual.js';

// Only the usual skin needs to block spawning or a cold start.
const levels={Usual},requests=new Map();
export function loadOtterLevel(level){
  if(levels[level])return Promise.resolve();
  if(!requests.has(level))requests.set(level,import('../../../assets/otter/'+level+'.js')
    .then(({default:data})=>{levels[level]=data;}));
  return requests.get(level);
}
export function otterReady(level){
  if(levels[level])return true;
  if(!requests.has(level))loadOtterLevel(level).catch(console.warn);
  return false;
}
if(typeof window==='undefined')await Promise.all(['Far','Close'].map(loadOtterLevel));
const raw=(data,Type=Float32Array)=>new Type(Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer);
export function ripple(m,s){
  const wanted=s.far?'Far':m.close?'Close':'Usual';
  const level=otterReady(wanted)?wanted:"Usual",record=levels[level];
  const g=m.sculpt=new T.BufferGeometry(),unit=s.len/960;
  const point=(x,y,z)=>[(x-980)*unit,z*unit,-y*unit];
  const v=raw(record.position),n=raw(record.normal),rgb=raw(record.color,Uint8Array),fold=raw(record.drink);
  const attr=(k,size=3)=>{const a=new T.BufferAttribute(new Float32Array(size*v.length/3),size);g.setAttribute(k,a);return a};
  const pos=attr('position'),normal=attr('normal'),color=attr('color'),parts=attr('aPart',1),pivot=attr('aPivot'),ext=attr('aExt'),en=attr('aExtN'),c=new T.Color();
  for(let i=0,j=0;j<v.length;i++,j+=3){
    const x=v[j],y=v[j+1],z=v[j+2],side=y>0?1:-1;
    pos.setXYZ(i,...point(x,y,z));
    normal.setXYZ(i,n[j],n[j+2],-n[j+1]);
    ext.setXYZ(i,...point(fold[j],fold[j+1],fold[j+2]));
    c.setRGB(rgb[j]/255,rgb[j+1]/255,rgb[j+2]/255,T.SRGBColorSpace);
    color.setXYZ(i,c.r,c.g,c.b);
    let id=P.BODY,at=[0,0,0];
    if(x<538){id=P.TAIL;at=point(538,0,255);}
    else if(z<203&&x<840&&x>555&&Math.abs(y)>40){id=side>0?P.LEG_BR:P.LEG_BL;at=point(670,side*99,200);}
    else if(z<202&&x>1010&&Math.abs(y)>27){id=side>0?P.LEG_FR:P.LEG_FL;at=point(1125,side*81,200);}
    else if(x>1150){id=P.HEAD;at=[170*unit,329*unit,T.MathUtils.smoothstep(x,1150,1350)];}
    parts.setX(i,id);pivot.setXYZ(i,...at);
  }
  g.setAttribute('uv',new T.BufferAttribute(raw(record.uv),2));
  g.setIndex(new T.BufferAttribute(raw(record.index,Uint16Array),1));
  // Reuse the alternate pose attributes to stay within the instancing limit.
  const lowered=new T.BufferGeometry();
  lowered.setIndex(g.index);
  lowered.setAttribute('position',ext);
  lowered.setAttribute('normal',en);
  lowered.computeVertexNormals();
  for(let i=0,j=0;j<v.length;i++,j+=3){
    const x=v[j],y=v[j+1],z=v[j+2];
    if(x>1325&&x<1368&&Math.abs(y)>91&&z>517&&z<565)
      en.setXYZ(i,0,EAR_FLAG,0);
  }
  g.userData.otterLevel=level;
  m.earMarks={base:point(1346,-88,515),tip:point(1346,-99,561)};
  m.eyeAt=point(1465,-54,532);m.eyePivot=point(1150,0,329);m.noseAt=point(1554,0,505);
  return {sink:302*unit,leg:.4,bob:4*unit,tail:.19,otterReady,bakedEyes:true};
}
export function rippleMap(mat,g){
  if(typeof document==='undefined')return;
  const url=new URL('../../../assets/otter/'+g.userData.otterLevel+'.png',import.meta.url);
  mat.userData.coatReady=new T.TextureLoader().loadAsync(url.href).then(t=>{
    t.flipY=false;t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
    mat.map=t;mat.vertexColors=false;mat.needsUpdate=true;
  }).catch(console.warn);
}
