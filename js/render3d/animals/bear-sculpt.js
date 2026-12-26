// One sculpt shared by each instanced pool. The offline build stores UV seams
// as coincident vertices, so assign identical motion from rest coordinates.
import * as T from 'three';
import {P, EAR_FLAG} from './model-core.js';
import {bearGirth} from './bear-gait.js';
import Usual from '../../../assets/bear/Usual.js';

// Only the usual skin needs to block spawning or a cold start.
const levels={Usual},requests=new Map();
export function loadBearLevel(level){
  if(levels[level])return Promise.resolve();
  if(!requests.has(level))requests.set(level,import('../../../assets/bear/'+level+'.js')
    .then(({default:data})=>{levels[level]=data;}));
  return requests.get(level);
}
export function bearReady(level){
  if(levels[level])return true;
  if(!requests.has(level))loadBearLevel(level).catch(console.warn);
  return false;
}
if(typeof window==='undefined')await Promise.all(['Far','Close'].map(loadBearLevel));
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const coats=new Map();

// Invert the studio's profile transform to fit the game's joint and face
// landmarks in the same coordinates as tools/bear-studio/build.py.
export function bearSkin(m,s) {
  const wanted = s.far ? 'Far' : m.close ? 'Close' : 'Usual';
  const level = bearReady(wanted) ? wanted : 'Usual';
  const record = levels[level], data = new Int16Array(bytes(record.data).buffer);
  const g = new T.BufferGeometry(), count = data.length / 8;
  function attr(key, size = 3) {
    const a = new T.BufferAttribute(new Float32Array(count * size), size);
    g.setAttribute(key, a);
    return a;
  }
  const p = attr('position'), normal = attr('normal'), rgb = attr('color'), uv = attr('uv', 2);
  const parts = attr('aPart', 1), pivot = attr('aPivot'), mid = attr('aExt'), end = attr('aExtN');
  const ears = [], gloss = [], colour = new T.Color(), fallback = bytes(record.rgb);
  const scale = s.len / 300;
  // (z in the sculpt's own width, drawn slimmer: bearGirth)
  const point = (x,y,z) => [(x-255)*scale,(289-y)*scale,z*bearGirth(x).f*scale];
  const neck = point(292,119,0);
  for (let i = 0; i < count; i++) {
    const k = 8*i, x = 255+data[k]/100, y = 289-data[k+1]/100, z = data[k+2]/100;
    const side = Math.sign(z), lateral = Math.abs(z);
    p.setXYZ(i, ...point(x,y,z));
    const {f,slope} = bearGirth(x), nz = data[k+5]/32767/f;
    const nx = data[k+3]/32767-z*slope*nz, ny = data[k+4]/32767, size = Math.hypot(nx,ny,nz) || 1;
    normal.setXYZ(i, nx/size, ny/size, nz/size);
    uv.setXY(i, data[k+6]/32767, data[k+7]/32767);
    colour.setRGB(fallback[i*3]/255, fallback[i*3+1]/255, fallback[i*3+2]/255, T.SRGBColorSpace);
    rgb.setXYZ(i, colour.r, colour.g, colour.b);
    let id = P.BODY, at = [0,0,0];
    if (x > 280 && (y < 116 || x > 329)) {
      id = P.HEAD;
      at = [neck[0],neck[1],x >= 354 ? 1 : 0];
      if (y < 49 && x >= 354 && lateral > 18 && x < 388) {
        if (ears.at(-1)?.[1] === i) ears.at(-1)[1]++;
        else ears.push([i,i+1]);
        mid.setXYZ(i,...point(370,49,side*33));
        end.setXYZ(i,0,EAR_FLAG,0);
      }
      if (x > 420 && Math.hypot(lateral-16.5,y-74) < 5) gloss.push([i,i+1,2]);
    } else if (y >= (x < 222 ? 100 : 116) && (y > 180 || lateral > 12) && (x < Math.max(140,180 + (150-y)*0.45) || x > 222)) {
      const front = x > 222;
      id = front ? (side > 0 ? P.LEG_FL : P.LEG_FR) : (side > 0 ? P.LEG_BL : P.LEG_BR);
      at = point(front ? 292 : 102,116,side*(front ? 40 : 54));
    }
    parts.setX(i,id);
    pivot.setXYZ(i,...at);
  }
  g.setIndex(new T.BufferAttribute(new Uint16Array(bytes(record.index).buffer),1));
  g.userData.ears = ears; g.userData.hard = []; g.userData.gloss = gloss;
  g.userData.bearLevel = level;
  m.sculpt = g;
  m.eyeAt = point(429,74,16.5);
  m.eyePivot = neck;
  m.noseAt = point(458,98,0);
  m.earMarks = {base:point(370,49,33),tip:point(370,20,36)};
}

export function applyBearCoat(mat,g) {
  if(typeof document==='undefined')return;
  const level=g.userData.bearLevel;
  if(!coats.has(level))coats.set(level,new T.TextureLoader().loadAsync(
    new URL('../../../assets/bear/'+level+'.webp',import.meta.url).href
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
