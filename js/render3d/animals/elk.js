// The approved studio coordinates are in metres. Convert once to the model
// units used for picking, terrain, eye level, support and carcasses.
import * as THREE from 'three';
import models from '../../../assets/elk/models.js';
import { bakeSurface } from './animal-surface.js';
import { neckDip } from './neck-dip.js';

// Usual is synchronous for portraits and spawning. Other levels arrive
// independently, and a failed request leaves the usual herd visible.
const requests = new Map();
export function loadElkLevel(stage, level) {
  const key = stage + '-' + level;
  if (!requests.has(key)) requests.set(key,
    import('../../../assets/elk/' + key + '.js').then(m => { models[stage][level] = m.default; }));
  return requests.get(key);
}
export function elkReady(geo, level) {
  const stage = geo.userData.elkStage;
  if (models[stage][level]) return true;
  if (!requests.has(stage + '-' + level)) loadElkLevel(stage, level).catch(console.warn);
  return false;
}
// Headless geometry checks have no frame loop or idle queue.
if (typeof window === 'undefined') {
  await Promise.all(Object.keys(models).flatMap(s => ['Far','Elk'].map(l => loadElkLevel(s,l))));
}

const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const palettes = new Map();
function palette(sex, unit) {
  if (palettes.has(sex)) return palettes.get(sex);
  const rig = models[sex].rig;
  const data = Float32Array.from(new Int16Array(bytes(rig.frames).buffer), (v, i) => v / 10000 * (i % 4 < 2 ? 1 : unit));
  const texture = new THREE.DataTexture(data, 16, data.length / 64, THREE.RGBAFormat, THREE.FloatType);
  texture.needsUpdate = true;
  const value = { texture, bind: rig.bind.map(([x,y]) => [x*unit,y*unit]), unit };
  palettes.set(sex, value);
  return value;
}

export function elkStage(s) {
  if (!s.antlers) return 'cow';
  if (!s.velvet) return s.antlerGrow === 0 ? 'bare' : 'hard';
  return s.antlerGrow < .5 ? 'v1' : s.antlerGrow < 1 ? 'v2' : 'v3';
}

// Each record carries position, normal, fallback pigment, UV, part, four
// joint IDs and three weights (the fourth is implicit). See pack.py.
function geometry(stage, level, rig) {
  const [vertices, indices] = models[stage][level], raw = bytes(vertices), d = new DataView(raw.buffer);
  const geo = new THREE.BufferGeometry(), count = raw.length / 22;
  const attr = (name, size) => {
    const a = new THREE.BufferAttribute(new Float32Array(count * size), size);
    geo.setAttribute(name, a);
    return a;
  };
  const pos = attr('position',3), nor = attr('normal',3), color = attr('color',3), uv = attr('uv',2);
  const part = attr('aPart',1), piv = attr('aPivot',3), ext = attr('aExt',3), en = attr('aExtN',3);
  const skin = attr('aSkin',4), { bind, unit } = rig;
  const male = stage !== 'cow', q = unit * .002;
  const pigment = new THREE.Color(), axis = new THREE.Vector3();
  const hard = [], gloss = [], ears = [];
  function range(list, i, tag) {
    const last = list.at(-1);
    if (last && last[1] === i && last[2] === tag) last[1]++;
    else list.push(tag ? [i,i+1,tag] : [i,i+1]);
  }
  for (let i=0, j=0; i<count; i++, j+=22) {
    const x = d.getInt16(j,true)*unit/12000, y = d.getInt16(j+2,true)*unit/12000, z = d.getInt16(j+4,true)*unit/12000;
    pos.setXYZ(i,x,y,z);
    axis.set(d.getInt8(j+6),d.getInt8(j+7),d.getInt8(j+8)).normalize();
    nor.setXYZ(i,axis.x,axis.y,axis.z);
    pigment.setRGB(raw[j+9]/255, raw[j+10]/255, raw[j+11]/255, THREE.SRGBColorSpace);
    color.setXYZ(i,pigment.r,pigment.g,pigment.b);
    uv.setXY(i,d.getUint16(j+12,true)/65535,d.getUint16(j+14,true)/65535);
    const k=raw[j+16], a=raw[j+17], b=raw[j+18], w=raw[j+19], u=raw[j+20], v=raw[j+21];
    skin.setXYZW(i,(a>>4)*256+255-w-u-v,(a&15)*256+w,(b>>4)*256+u,(b&15)*256+v);
    part.setX(i,Math.min(k,8));
    ext.setXYZ(i,x,y,z);
    en.setXYZ(i,axis.x,axis.y,axis.z);
    const side=z<0?-1:1;
    if (k>=8) {
      piv.setXYZ(i,...bind[1],a>>4===1?0:1);
      if (k===10) {
        range(hard,i);
        if (stage==='hard') range(gloss,i,1);
      } else if (k===9) {
        range(ears,i);
        ext.setXYZ(i,(male?280:349)*q,(male?662:779)*q,(male?53:60)*q*side);
        axis.set(-.38,.8,side*.58).setLength(4);
        en.setXYZ(i,axis.x,axis.y,axis.z);
      } else if (Math.hypot(x/q- (male?361:430),y/q-(male?641:750))<13 && Math.abs(z)>q*29) range(gloss,i,2);
    } else if (k===5) piv.setXYZ(i,(male?-440:-454)*q,(male?525:567)*q,0);
    else if (k) piv.setXYZ(i,...bind[[0,9,12,3,6][k]],side*(male?65:73)*q);
  }
  geo.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(indices).buffer),1));
  Object.assign(geo.userData,{ hard, gloss, ears, elkStage:stage, level });
  geo.computeBoundingBox();
  bakeSurface(geo,{gloss});
  return geo;
}

export function elkModel(def, close, mo) {
  const stage=elkStage(def.sprite), male=stage!=='cow';
  const rig=palette(male?'hard':'cow',male?42.58:36.73);
  const geo=geometry(stage,close && models[stage].Elk?'Elk':'Usual',rig), q=rig.unit*.002;
  const eye=(male?[361,641,47]:[430,750,54]).map(x=>x*q);
  const nose=(male?[480,589,0]:[558,692,0]).map(x=>x*q);
  const eyePivot=[...rig.bind[1],0];
  Object.assign(mo,{ elk:rig, eye, eyeSpot:eye, eyePivot, ears:true, fur:1, head:1.15,
    faceMarks:{nose,eye}, sink:rig.bind[9][1], stride:.96*rig.unit, bob:0,
    center:geo.boundingBox.getCenter(new THREE.Vector3()), revealBounds:geo.boundingBox.clone() });
  mo.dip=close?null:neckDip(def,geo,eye,mo.len,mo.head);
  return {geo,motion:mo};
}

export function distantElk(geo,rig) {
  return geometry(geo.userData.elkStage,'Far',rig);
}

// Each UV layout belongs to one export. Keep vertex colours available for
// portraits, network failure and the first frame before the coat arrives.
const coats = new Map();
export function elkUniforms(rig, geo) {
  const { elkStage, level } = geo?.userData || {};
  const key = elkStage + '-' + level;
  let coat = coats.get(key);
  if (!coat) {
    coat = { elkCoat:{value:null}, elkReady:{value:false} };
    coats.set(key,coat);
    if (elkStage && typeof document !== 'undefined') {
      const url = new URL('../../../assets/elk/' + key + '.webp',import.meta.url);
      coat.ready = new THREE.TextureLoader().loadAsync(url.href).then(texture => {
        texture.flipY=false;
        texture.colorSpace=THREE.SRGBColorSpace;
        coat.elkCoat.value=texture;
        coat.elkReady.value=true;
      }).catch(() => {});
    }
  }
  return { elkCoat:coat.elkCoat, elkReady:coat.elkReady, elkFrames:{value:rig.texture}, elkPoll:{value:new THREE.Vector2(...rig.bind[2])} };
}

export function loadedCoats() {
  return Promise.all([...coats.values()].map(c => c.ready));
}

// Blend precomposed joint transforms, not meshes. Using instance animation
// channels also keeps the through-cover pass in sync with the visible herd.
export const ELK_SKIN = `
  attribute vec4 aSkin;
  uniform highp sampler2D elkFrames;
  uniform vec2 elkPoll;
  varying vec2 elkUV;
  vec4 elkJoint(float code, int frame, float blend) {
    int joint = int(code) / 256;
    return mix(texelFetch(elkFrames, ivec2(joint,frame),0),
               texelFetch(elkFrames, ivec2(joint,frame+1),0),blend) * (mod(code,256.)/255.);
  }
  vec4 elkPose(float row) {
    int frame=int(row);
    float t=fract(row);
    vec4 m=elkJoint(aSkin.x,frame,t);
    if (aSkin.y>0.) m+=elkJoint(aSkin.y,frame,t);
    if (aSkin.z>0.) m+=elkJoint(aSkin.z,frame,t);
    if (aSkin.w>0.) m+=elkJoint(aSkin.w,frame,t);
    return m;
  }
  void elkMove(inout vec3 p, inout vec3 n) {
    earTurn(p,n);
    vec3 rest=p, normalRest=n;
    bool bugle=aAnim.w < -1.5;
    float phase=fract(animPhase() / 6.28318530718)*80.;
    float run=clamp((aAnim.y-1.)/.35,0.,1.);
    vec4 m;
    if (bugle) m=elkPose(162.+min(79.99,(-aAnim.w-2.)*80.));
    else {
      m=elkPose(phase+(run>=1.?81.:0.));
      if (run>0. && run<1.) m=mix(m,elkPose(phase+81.),run);
      m=mix(vec4(1.,0.,0.,0.),m,min(aAnim.y,1.));
    }
    mat2 turn=mat2(m.x,m.y,-m.y,m.x);
    p.xy=turn*p.xy+m.zw;
    n.xy=turn*n.xy;
    n=normalize(n);
    if (bugle) return;
    // Keep the same poll and rigid skull as the CPU terrain solver. The
    // continuous mane follows the studio neck joint, blended into the chest.
    float g=aAnim.w>1.5?aAnim.w-3.:aAnim.w;
    if (g==0.) return;
    vec4 ids=floor(aSkin/256.);
    vec4 w=mod(aSkin,256.)/255.;
    float neck=dot(w,vec4(equal(ids,vec4(1.))));
    float skull=dot(w,vec4(equal(ids,vec4(2.))))+dot(w,vec4(equal(ids,vec4(15.))));
    if (neck+skull>0.) {
      if (dipR()>0.) {
        vec2 o=uDipA.zw;
        neckBend(o,g,1.);
        float a=(uDipB.y-uDipB.x)*g;
        vec3 poll=vec3(elkPoll,0.);
        vec3 dest=rotZ(poll,vec3(uDipA.zw,0.),a)+vec3(o-uDipA.zw,0.);
        p=(1.-neck-skull)*p+(neck+skull)*dest
          +neck*rotZ(rest-poll,vec3(0.),-1.52*g)+skull*rotZ(rest-poll,vec3(0.),a);
        n=normalize((1.-neck-skull)*n+neck*rotZ(normalRest,vec3(0.),-1.52*g)+skull*rotZ(normalRest,vec3(0.),a));
      } else {
        float a=-min(g,1.)*uHead*(neck+skull);
        p=rotZ(p,vec3(uDipA.xy,0.),a);
        n=rotZ(n,vec3(0.),a);
      }
    }
    if (dipR()>0. && uDipC.w>0.) {
      float a=-uDipC.w*g;
      vec3 hip=vec3(uDipD.xy,0.);
      if (aPart>.5 && aPart<2.5) {
        vec3 shift=rotZ(aPivot,hip,a)-aPivot;
        dipFold(p,n,-shift.y);
        p+=shift;
      } else if (aPart<.5 || aPart>4.5) {
        p=rotZ(p,hip,a);
        n=rotZ(n,vec3(0.),a);
      }
    }
  }
`;
