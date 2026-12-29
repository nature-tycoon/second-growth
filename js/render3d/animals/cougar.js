import { wearCoat } from './coat.js';
import * as T from 'three';
import {P, EAR_FLAG} from './model-core.js';
import {prowls} from './prowl.js';
import { model } from '../models.js';

const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
let Close, pending, bones;
export function cougarReady() {
  if (Close) return true;
  pending ||= import('../../../assets/cougar/Close.js').then(m => { Close = m.default; }).catch(console.warn);
  return false;
}
export async function loadCougarClose() { cougarReady(); await pending; }
if (typeof window === 'undefined') await loadCougarClose();

// The preview scaled the 85 cm sculpt to the original adult's standing height.
const unit = 32.74 / .85;
const point = (x,y,z) => [x*unit,y*unit,z*unit];
export function cougarSkin(m,s) {
  const close = m.close && cougarReady(), record = close ? Close : model(s.far ? 'cougar-far' : 'cougar').default;
  const d = new Int16Array(bytes(record.data).buffer), stride = close ? 12 : 10;
  const g = m.sculpt = new T.BufferGeometry(), count = d.length/stride;
  function attr(name,size=3) {
    const a = new T.BufferAttribute(new Float32Array(count*size),size);
    g.setAttribute(name,a);
    return a;
  }
  const pos=attr('position'), n=attr('normal'), colour=attr('color'), uv=close && attr('uv',2);
  const part=attr('aPart',1), pivot=attr('aPivot'), ext=attr('aExt'), axis=attr('aExtN'), skin=attr('aBones',4);
  const rgb=bytes(record.rgb), tint=new T.Color(), ears=[], gloss=[];
  const neck=point(.41,.65,0);
  for (let i=0;i<count;i++) {
    const k=i*stride, x=d[k]/30000, y=d[k+1]/30000, z=d[k+2]/30000, side=Math.sign(z);
    pos.setXYZ(i,...point(x,y,z));
    n.setXYZ(i,d[k+3]/32767,d[k+4]/32767,d[k+5]/32767);
    if (close) uv.setXY(i,d[k+10]/32767,d[k+11]/32767);
    tint.setRGB(rgb[i*3]/255,rgb[i*3+1]/255,rgb[i*3+2]/255,T.SRGBColorSpace);
    colour.setXYZ(i,tint.r,tint.g,tint.b);
    skin.setXYZW(i,d[k+6],d[k+7],d[k+8],d[k+9]);
    let joint=0, weight=-1, hind=0, fore=0, total=0;
    for(let j=k+6;j<k+10;j++) {
      const bone=d[j]>>10, w=d[j]%1024;
      if(w>weight) { weight=w; joint=bone; }
      if((bone>=9 && bone<=12) || (bone>=17 && bone<=20)) hind+=w;
      if(bone>=5 && bone<=8) fore+=w;
      if(bone>=13 && bone<=16) fore-=w;
      total+=w;
    }
    // The clip rig separates the tail from the leg by mesh connectivity (animate.py).
    // Cache the leg's share for the walk. Only the ears use aExt elsewhere on this sculpt.
    if(x<0) ext.setX(i,hind/Math.max(1,total));
    // Where the front legs meet, their shared pull stays with the chest. Only the
    // excess on this side travels with the arm. The ear pivots below take precedence.
    else ext.setY(i,Math.max(0,side*fore)/Math.max(1,total));
    if (joint>=21) {
      part.setX(i,P.TAIL); pivot.setXYZ(i,...point(-.36,.59,0));
    } else if (joint>=5) {
      const front=(joint-5)%8<4;
      part.setX(i,(front?P.LEG_FL:P.LEG_BL)+(side<0?1:0));
      pivot.setXYZ(i,...point(front?.26:-.27,.55,.09*side));
    } else if (joint===4 || x>.41 && y>.58) {
      part.setX(i,P.HEAD); pivot.setXYZ(i,neck[0],neck[1],1);
      if (x<.565 && y>.775 && Math.abs(z)>.05) {
        const range=ears.at(-1);
        if (range && range[1]===i && Math.sign(ext.getZ(i-1))===side) range[1]++;
        else ears.push([i,i+1]);
        ext.setXYZ(i,...point(.51,.775,.082*side)); axis.setXYZ(i,0,EAR_FLAG,0);
      }
      if (x>.61 && Math.hypot(Math.abs(z)-.052,y-.718)<.015) gloss.push([i,i+1,2]);
    }
  }
  for(const [start,end] of ears) {
    const root=new T.Vector3().fromBufferAttribute(ext,start);
    const tip=new T.Vector3(), direction=new T.Vector3();
    for(let i=start;i<end;i++) {
      tip.fromBufferAttribute(pos,i).sub(root);
      if(tip.lengthSq()>direction.lengthSq()) direction.copy(tip);
    }
    direction.setLength(EAR_FLAG);
    for(let i=start;i<end;i++) axis.setXYZ(i,direction.x,direction.y,direction.z);
  }
  g.setIndex(new T.BufferAttribute(new Uint16Array(bytes(record.index).buffer),1));
  g.userData={ears,gloss,hard:[],cougarAtlas:close};
  m.eyeAt=point(.646,.718,.052); m.eyePivot=neck; m.noseAt=point(.725,.66,0);
  m.earMarks={base:point(.51,.775,.082),tip:point(.49,.85,.11)};
  return {cougarSkin:true,sink:23.2,bob:0,stride:s.len*.72,...prowls('cougar')};
}

export function cougarMaterial(mat,geo) {
  if (geo?.userData.cougarAtlas && typeof document !== 'undefined') {
    wearCoat(mat,new URL('../../../assets/cougar/Close.webp',import.meta.url).href);
  }
  if(!bones) {
    const rows=new Uint16Array(bytes(model('cougar-clips').data).buffer), width=29*3;
    bones=new T.DataTexture(rows,width,rows.length/(4*width),T.RGBAFormat,T.HalfFloatType);
    bones.minFilter=bones.magFilter=T.LinearFilter;
    bones.needsUpdate=true;
  }
  return {value:bones};
}

// One shared palette. Positive fly values select a fractional row. Zero keeps
// the regular idle, alert, remains and portrait poses. Advance by actual travel.
export function cougarStep(c,travel) {
  const {a,st,sc,mo}=c;
  // (walking, the shader's own stride, prowl.js, which narrows with the gait; the clips' strides are fixed)
  const stride=a.hunt?.phase==='creep' ? .408/.68*unit : a.run>1 ? 2.16*unit : mo.stride*Math.max(.3,Math.min(1,st.gait));
  st.legPhase=(st.legPhase??0)+travel*2*Math.PI/(sc*stride);
}
// The resting waterline of the animated lower lip, in model units. Correct
// only the neck for bank height and torso pitch, leaving paw contacts intact.
export const lipReach = 22.2;
export function bankLift(height, pitch) {
  return Math.max(-3.4, Math.min(8, (height - lipReach * Math.sin(pitch)) / Math.cos(pitch)));
}

export function cougarPose(c) {
  const {a,st,time,phase}=c;
  const creep=a.state==='hunt' && a.hunt?.phase==='creep';
  const feed=a.state==='feed'||a.feedT>0;
  const meal=!c.swimming && !c.moving && !(c.turning && Math.cos(st.yaw+a.heading)<.95) && (feed?'Eat':a.drinkT>0?'Drink':null);
  let lift=0;
  if(!meal && (st.graze<.01 || creep || c.moving || c.swimming)) st.mealClip=null;
  let name, t, weight=1;
  if(st.leapU>=0) { name='Leap'; t=.29+.42*st.leapU; }
  else if(meal || st.mealClip) {
    if(meal && st.mealClip!==meal) {
      st.mealClip=meal;
      st.mealStart=time;
    }
    name=st.mealClip;
    const elapsed=Math.max(0,time-st.mealStart)/(name==='Eat'?3.2:3.6);
    // Hold the lowered portion during a long meal, without repeated stand-ups.
    t=elapsed<=.6 ? elapsed : .4+(elapsed-.6)%.2;
    if(name==='Drink') lift=(st.bankLift || 0)*Math.min(1,t/.3);
    weight=Math.min(1,Math.max(0,st.graze*2));
  } else {
    st.mealClip=null;
    // Into a stalk and out of it: the walk settles onto its paws, then the body sinks into the Stalk clip,
    // rather than swapping one pose for the other in a frame. A rush breaks straight out of it.
    const dt=Math.min(.1,Math.max(0,time-(st.lowAt??time)));
    st.lowAt=time;
    st.low=a.run>1 ? -1 : Math.max(-1,Math.min(1,(st.low??-1)+(creep?dt:-dt)*5)); // (-1 walking, 0 standing square, 1 low)
    if(st.low>0) return {row:model('cougar-clips').starts.Stalk+40*((phase/(2*Math.PI))%1),weight:st.low*st.low*(3-2*st.low)};
    if(creep && a.run<=1 || st.low>-1 && a.run<=1) return {row:0,weight:Math.min(1,st.gait)*-st.low};
    if(st.gait<.01) return null;
    name=a.run>1?'Run':'Walk';
    // Row 0 is no clip: on land it walks as the bear does, in the shader (prowl.js). Walk is for swimming.
    if(name==='Walk' && !c.swimming) return {row:0,weight:Math.min(1,st.gait)};
    t=(phase/(2*Math.PI))%1;
    weight=Math.min(1,st.gait);
  }
  return {row:model('cougar-clips').starts[name]+40*t,weight,lift:lift*weight};
}

export const COUGAR_SKIN = `
  uniform sampler2D uCougar;
  attribute vec4 aBones;
  void cougarMove(inout vec3 p, inout vec3 n) {
    vec2 size = vec2(textureSize(uCougar,0));
    vec4 weights = mod(aBones,1024.0);
    weights /= dot(weights,vec4(1.0));
    vec4 X=vec4(0.), Y=vec4(0.), Z=vec4(0.);
    for(int i=0;i<4;i++) {
      if(weights[i]==0.) continue;
      vec2 at=vec2(floor(aBones[i]/1024.)*3.+.5,aAnim.z+.5);
      X+=weights[i]*texture2D(uCougar,at/size);
      Y+=weights[i]*texture2D(uCougar,(at+vec2(1.,0.))/size);
      Z+=weights[i]*texture2D(uCougar,(at+vec2(2.,0.))/size);
    }
    vec4 v=vec4(p,${unit.toFixed(6)});
    p=mix(p,vec3(dot(X,v),dot(Y,v),dot(Z,v)),aAnim.y);
    p.y+=aAnim.w*smoothstep(10.0,19.0,position.x)*smoothstep(13.0,22.0,position.y);
    n=normalize(mix(n,vec3(dot(X.xyz,n),dot(Y.xyz,n),dot(Z.xyz,n)),aAnim.y));
  }
`;
