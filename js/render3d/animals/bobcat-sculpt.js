// One sculpt shared by each instanced pool. The offline build stores UV seams
// as coincident vertices, so assign identical motion from rest coordinates.
import * as T from 'three';
import {P, EAR_FLAG} from './model-core.js';
import {prowls} from './prowl.js';
import Usual from '../../../assets/bobcat/Usual.js';

// Only the usual skin needs to block spawning or a cold start.
const levels={Usual},requests=new Map();
export function loadBobcatLevel(level){
  if(levels[level])return Promise.resolve();
  if(!requests.has(level))requests.set(level,import('../../../assets/bobcat/'+level+'.js')
    .then(({default:data})=>{levels[level]=data;}));
  return requests.get(level);
}
export function bobcatReady(level){
  if(levels[level])return true;
  if(!requests.has(level))loadBobcatLevel(level).catch(console.warn);
  return false;
}
if(typeof window==='undefined')await Promise.all(['Far','Close'].map(loadBobcatLevel));
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const coats=new Map();

// Spring-v03. Model units per centimetre, +X forward and +Y up.
// The coat, motion weights and both fold keys use identical rest coordinates
// on either side of each UV seam. No new instanced attributes are needed.
export function bobcatSkin(m, s) {
  const wanted = s.far ? 'Far' : m.close ? 'Close' : 'Usual';
  const level = bobcatReady(wanted) ? wanted : 'Usual';
  const record = levels[level], data = new Int16Array(bytes(record.data).buffer);
  const g = new T.BufferGeometry(), count = data.length / 14;
  function attr(key, size = 3) {
    const a = new T.BufferAttribute(new Float32Array(count * size), size);
    g.setAttribute(key, a);
    return a;
  }
  const p = attr('position'), normal = attr('normal'), rgb = attr('color'), uv = attr('uv', 2);
  const parts = attr('aPart', 1), pivot = attr('aPivot'), mid = attr('aExt'), end = attr('aExtN');
  const gloss = [], colour = new T.Color(), fallback = bytes(record.rgb);
  const unit = s.len / 52, point = (x,y,z) => [x*unit,y*unit,z*unit];
  const neck = point(20,36,0), tail = point(-21,34,0);
  for (let i = 0; i < count; i++) {
    const k = 14*i, x = data[k]/500, y = data[k+1]/500, z = data[k+2]/500;
    const side = Math.sign(z), lateral = Math.abs(z);
    p.setXYZ(i, ...point(x,y,z));
    normal.setXYZ(i, data[k+3]/32767, data[k+4]/32767, data[k+5]/32767);
    uv.setXY(i, data[k+6]/32767, data[k+7]/32767);
    colour.setRGB(fallback[i*3]/255, fallback[i*3+1]/255, fallback[i*3+2]/255, T.SRGBColorSpace);
    rgb.setXYZ(i, colour.r, colour.g, colour.b);
    // Offsets in body lengths leave the ear flag range free.
    mid.setXYZ(i,data[k+8]/26000,data[k+9]/26000,data[k+10]/26000);
    end.setXYZ(i,data[k+11]/26000,data[k+12]/26000,data[k+13]/26000);
    let id = P.BODY, at = [0,0,0];
    if (x < -22 && y > 29) { id = P.TAIL; at = tail; }
    else if (y < 20 || (y < 32 && lateral > 2 && Math.abs(x) > 6 && y < 21 + lateral*1.3)) {
      const front = x > 0;
      id = front ? (side > 0 ? P.LEG_FL : P.LEG_FR) : (side > 0 ? P.LEG_BL : P.LEG_BR);
      at = point(front ? 14 : -15, front ? 30 : 32, side*5);
    } else if (x > 20) {
      id = P.HEAD;
      at = [neck[0], neck[1], x >= 24 ? 1 : 0];
      if (y > 45 && lateral > 3 && x < 30) {
        mid.setXYZ(i,...point(27,45,side*5));
        end.setXYZ(i,0,EAR_FLAG,0);
      }
      if (x > 33 && Math.hypot(lateral-3.2,y-41.5) < 1) gloss.push([i,i+1,2]);
    }
    parts.setX(i,id);
    pivot.setXYZ(i,...at);
  }
  g.setIndex(new T.BufferAttribute(new Uint16Array(bytes(record.index).buffer),1));
  g.userData.hard = []; g.userData.gloss = gloss;
  g.userData.bobcatLevel = level;
  m.sculpt = g;
  m.eyeAt = point(35,41.5,3.2);
  m.eyePivot = neck;
  m.noseAt = point(40,38,0);
  m.earMarks = {base:point(27,45,5),tip:point(26,53,6.7)};
  return {sink:31*unit, bob:0.8*unit, leg:0.55, tail:0.24, bobcatSkin:true, ...prowls('bobcat')};
}

// Interpolate the two authored whole-body offsets through 0, 1/2 and 1.
// Rotate the face as one piece at every intermediate frame, including turns
// of the ears. Below a bank continue only the last part of the shoulder drop.
export const BOBCAT_DIP = `
  void springDip(inout vec3 p, inout vec3 n, float r) {
    float cm = uLength / 52.0, t = min(r, 1.0);
    float angle = -0.75049158 * t;
    float skull = smoothstep(21.0, 25.0, position.x / cm) * smoothstep(23.0, 30.0, position.y / cm);
    bool ear = dot(aExtN,aExtN) > 8.0;
    if (ear) earTurn(p,n);
    vec3 head = rotZ(p, vec3(28.0,40.0,0.0)*cm, angle);
    head.y -= 29.1 * cm * t;
    vec3 fold = uLength * (4.0*t*(1.0-t)*aExt + t*(2.0*t-1.0)*aExtN);
    p = ear ? head : mix(p+fold,head,skull);
    p.y -= max(0.0,r-1.0) * cm * 15.0 * smoothstep(8.0,30.0,position.y/cm);
    float turn = mix(-0.24435, -0.995, smoothstep(10.0,21.0,position.x/cm));
    n = rotZ(n, vec3(0.0), mix(turn*t,angle,skull)*smoothstep(5.0,23.0,position.y/cm));
  }
`;

export function applyBobcatCoat(mat,g) {
  if(typeof document==='undefined')return;
  const level=g.userData.bobcatLevel;
  if(!coats.has(level))coats.set(level,new T.TextureLoader().loadAsync(
    new URL('../../../assets/bobcat/'+level+'.webp',import.meta.url).href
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
