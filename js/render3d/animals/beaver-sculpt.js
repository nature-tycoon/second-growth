// One sculpt shared by each instanced pool. The offline build stores UV seams
// as coincident vertices, so assign identical motion from rest coordinates.
import * as T from 'three';
import {P, EAR_FLAG} from './model-core.js';
import Usual from '../../../assets/beaver/Usual.js';

// Only the usual skin needs to block spawning or a cold start.
const levels={Usual},requests=new Map();
export function loadBeaverLevel(level){
  if(levels[level])return Promise.resolve();
  if(!requests.has(level))requests.set(level,import('../../../assets/beaver/'+level+'.js')
    .then(({default:data})=>{levels[level]=data;}));
  return requests.get(level);
}
export function beaverReady(level){
  if(levels[level])return true;
  if(!requests.has(level))loadBeaverLevel(level).catch(console.warn);
  return false;
}
if(typeof window==='undefined')await Promise.all(['Far','Close'].map(loadBeaverLevel));
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const coats=new Map();

export function beaverSkin(m,s) {
  const wanted=s.far?'Far':m.close?'Close':'Usual';
  const level=beaverReady(wanted)?wanted:'Usual';
  const record=levels[level], data=new Int16Array(bytes(record.data).buffer);
  const g=new T.BufferGeometry(), count=data.length/8;
  function attr(key,size=3){
    const a=new T.BufferAttribute(new Float32Array(count*size),size);
    g.setAttribute(key,a);
    return a;
  }
  const p=attr('position'),normal=attr('normal'),rgb=attr('color'),uv=attr('uv',2);
  const parts=attr('aPart',1),pivot=attr('aPivot'),ext=attr('aExt'),en=attr('aExtN');
  const gloss=[],colour=new T.Color(),fallback=bytes(record.rgb);
  const unit=s.len/367, point=(x,y,z)=>[(x-319)*unit,(257-y)*unit,z*unit];
  function fade(start,end,x){
    const t=Math.max(0,Math.min(1,(x-start)/(end-start)));
    return t*t*(3-2*t);
  }
  const neck=point(394,167,0),tail=point(151,215,0);
  for(let i=0;i<count;i++){
    const k=8*i,x=data[k]/48,y=data[k+1]/48,z=data[k+2]/48,a=Math.abs(z),side=Math.sign(z);
    const xyz=point(x,y,z);
    p.setXYZ(i,...xyz);
    normal.setXYZ(i,data[k+3]/32767,data[k+4]/32767,data[k+5]/32767);
    uv.setXY(i,data[k+6]/32767,data[k+7]/32767);
    colour.setRGB(fallback[i*3]/255,fallback[i*3+1]/255,fallback[i*3+2]/255,T.SRGBColorSpace);
    rgb.setXYZ(i,colour.r,colour.g,colour.b);
    let id=P.BODY,at=[0,0,0];
    if(x<151){id=P.TAIL;at=tail;}
    else if(x>184&&x<316&&y>150&&a>Math.max(29,53-(y-173)*.34)){
      id=side>0?P.LEG_BL:P.LEG_BR;at=point(252,150,side*64);
    }else if(x>333&&y>179&&a>Math.max(7,37-(y-170)*.44)){
      // The toes extend past the throat. Below it, keep the full paw on its leg.
      id=side>0?P.LEG_FL:P.LEG_FR;at=point(385,179,side*38);
     }else if(x>304){
      // Fade the nod over the whole shoulder. An abrupt part change at
      // the foreleg pulls the continuous skin apart under the throat.
      const w=fade(304,424,x)*(1-fade(109,179,y)*(1-fade(412,446,x)));
      id=P.HEAD;at=[neck[0],neck[1],w];
    }
    parts.setX(i,id);
    pivot.setXYZ(i,...at);
    ext.setXYZ(i,...xyz);
    en.copyAt(i,normal,i);
    if(x>419&&x<442&&y<92&&a>36){
      ext.setXYZ(i,...point(430,94,side*38));
      en.setXYZ(i,0,EAR_FLAG,0);
      pivot.setZ(i,1);
    }
    const u=(x-484-a+25)*.71,d=(x-484+a-25)*.71,v=.57*d+.82*(y-106)-.13*u;
    if(Math.hypot(u/6.2,v/4.2)<1&&d*.82-(y-106)*.57>-3)gloss.push([i,i+1,2]);
  }
  g.setIndex(new T.BufferAttribute(new Uint16Array(bytes(record.index).buffer),1));
  g.userData.gloss=gloss;
  g.userData.beaverLevel=level;
  m.sculpt=g;
  m.eyeAt=point(485,105,26);
  m.eyePivot=neck;
  m.noseAt=point(520,120,0);
  m.earMarks={base:point(430,95,39),tip:point(430,77,38)};
  return {sink:124*unit,bob:3.2*unit,leg:.81,tail:.085,beaverSkin:true,bakedEyes:true};
}

export function applyBeaverCoat(mat,g) {
  if(typeof document==='undefined')return;
  const level=g.userData.beaverLevel;
  if(!coats.has(level))coats.set(level,new T.TextureLoader().loadAsync(
    new URL('../../../assets/beaver/'+level+'.png',import.meta.url).href
  ).then(t=>{
    t.flipY=false;t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
    return t;
  }));
  // Keep the baked vertex colours until the atlas arrives.
  mat.userData.coatReady=coats.get(level).then(texture=>{
    mat.map=texture;
    mat.vertexColors=false;
    mat.needsUpdate=true;
  }).catch(console.warn);
}
