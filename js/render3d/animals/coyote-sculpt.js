// One sculpt shared by each instanced pool. The offline build stores UV seams
// as coincident vertices, so assign identical motion from rest coordinates.
import * as T from 'three';
import {P, EAR_FLAG} from './model-core.js';
import {prowls} from './prowl.js';
import Usual from '../../../assets/coyote/Usual.js';

// Only the usual skin needs to block spawning or a cold start.
const levels={Usual},requests=new Map();
export function loadCoyoteLevel(level){
  if(levels[level])return Promise.resolve();
  if(!requests.has(level))requests.set(level,import('../../../assets/coyote/'+level+'.js')
    .then(({default:data})=>{levels[level]=data;}));
  return requests.get(level);
}
export function coyoteReady(level){
  if(levels[level])return true;
  if(!requests.has(level))loadCoyoteLevel(level).catch(console.warn);
  return false;
}
if(typeof window==='undefined')await Promise.all(['Far','Close'].map(loadCoyoteLevel));
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const coats=new Map();

export function coyoteSkin(m,s) {
  const wanted=s.far?'Far':m.close?'Close':'Usual';
  const level=coyoteReady(wanted)?wanted:'Usual';
  const record=levels[level], data=new Int16Array(bytes(record.data).buffer);
  const tailBits=bytes(record.brush);
  const g=new T.BufferGeometry(), count=data.length/8;
  function attr(key,size=3){
    const a=new T.BufferAttribute(new Float32Array(count*size),size);
    g.setAttribute(key,a);
    return a;
  }
  const p=attr('position'),normal=attr('normal'),rgb=attr('color'),uv=attr('uv',2);
  const parts=attr('aPart',1),pivot=attr('aPivot'),ext=attr('aExt'),en=attr('aExtN');
  const ears=[];
  const gloss=[],colour=new T.Color(),fallback=bytes(record.rgb);
  const unit=s.len/222, point=(x,y,z)=>[(x-270)*unit,(284.4-y)*unit,z*unit];
  const neck=point(335,118,0),tail=point(145,130,0);
  for(let i=0;i<count;i++){
    const k=8*i,x=data[k]/48,y=data[k+1]/48,z=data[k+2]/48,a=Math.abs(z),side=Math.sign(z);
    const xyz=point(x,y,z);
    p.setXYZ(i,...xyz);
    normal.setXYZ(i,data[k+3]/32767,data[k+4]/32767,data[k+5]/32767);
    uv.setXY(i,data[k+6]/32767,data[k+7]/32767);
    colour.setRGB(fallback[i*3]/255,fallback[i*3+1]/255,fallback[i*3+2]/255,T.SRGBColorSpace);
    rgb.setXYZ(i,colour.r,colour.g,colour.b);
    let id=P.BODY,at=[0,0,0];
    const front=x>265,root=front?338:197;
    const brush=tailBits[i>>3] & (1<<(i&7));
    if(brush){id=P.TAIL;at=tail;}
    else if(x<386 && Math.abs(x-root)<(front?47:71) &&
      y>Math.max(front?129:120,181-a*1.94+Math.abs(x-root)*.26)){
      id=front?(side>0?P.LEG_FL:P.LEG_FR):(side>0?P.LEG_BL:P.LEG_BR);
      at=point(root,front?143:133,side*(front?21:23));
    }else if(x>335){
      id=P.HEAD;at=[neck[0],neck[1],x>=428||y<57&&x>382?1:0];
    }
    parts.setX(i,id);
    pivot.setXYZ(i,...at);
    ext.setXYZ(i,...xyz);
    en.copyAt(i,normal,i);
    if(x>380&&x<423&&y<47&&a>9){
      // A continuous pinna needs progressively less travel at the root.
      const blend=T.MathUtils.smoothstep(47-y,0,17);
      const turn=Math.min(1,(50-y)/110);
      const base=point(T.MathUtils.lerp(x-(50-y)*10/39,400,turn),50,T.MathUtils.lerp(z-side*(50-y)*7/39,side*22,turn));
      ext.setXYZ(i,...xyz.map((q,j)=>q+(base[j]-q)*blend));
      const scale=EAR_FLAG/Math.hypot(10,39,7);
      en.setXYZ(i,10*scale,39*scale,side*7*scale);
      ears.push([i,i+1]);
      pivot.setZ(i,1);
    }
    if(x>433&&Math.hypot((a-13.3)/4.4,(y-66)/3)<1)gloss.push([i,i+1,2]);
  }
  g.setIndex(new T.BufferAttribute(new Uint16Array(bytes(record.index).buffer),1));
  g.userData.ears=ears;g.userData.hard=[];g.userData.gloss=gloss;
  g.userData.coyoteLevel=level;
  m.sculpt=g;
  m.eyeAt=point(441.7,66,13.3);
  m.eyePivot=neck;
  m.noseAt=point(472,87,0);
  m.earMarks={base:point(400,50,22),tip:point(410,11,29)};
  return {sink:146*unit,bob:3*unit,leg:.55,tail:.13,coyoteSkin:true,bakedEyes:true,...prowls('coyote')};
}

export function applyCoyoteCoat(mat,g) {
  if(typeof document==='undefined')return;
  const level=g.userData.coyoteLevel;
  if(!coats.has(level))coats.set(level,new T.TextureLoader().loadAsync(
    new URL('../../../assets/coyote/'+level+'.png',import.meta.url).href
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
