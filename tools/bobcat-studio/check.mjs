// Test the exact indexed skins and joint pivots from the isolated game.
import { register } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { neckProbe } from '../wildlife-neck.mjs';
register('./three-loader.mjs',new URL('../',import.meta.url));
const {buildSpecies}=await import('../release-output/wildlife/pnw/bobcat/sculpt/js/render3d/animals/animal-model.js');
const {createAnimals}=await import('../release-output/wildlife/pnw/bobcat/sculpt/js/data/animals.js');
const def=createAnimals((await import('../release-output/wildlife/pnw/bobcat/sculpt/js/data/animals-pnw.js')).default,'pnw').animal.bobcat;
const {caps}=JSON.parse(readFileSync('tools/release-output/wildlife/pnw/bobcat/budget.json'));
const {dipPoint,DIP_ONE,foreDrop,dipFold,SPLAY,reachFor}=await import('../release-output/wildlife/pnw/bobcat/sculpt/js/render3d/animals/neck-dip.js');
const dip=buildSpecies(def,{}).motion.dip;
assert(dip);
assert(Math.abs(dip.table[DIP_ONE][1]-dip.ground)<.001,'Level drink misses the water');
// A smooth-looking neck can still stretch the face. Check two landmarks
// in the design sheet against the same dip table used by the renderer.
const sheetUnit=dip.base[0]/(230-185);
const face=[[315.7,46.5],[330,59]].map(([x,y])=>[(x-185)*sheetUnit,(202.1-y)*sheetUnit]);
const span=([a,b])=>Math.hypot(a[0]-b[0],a[1]-b[1]);
for(let j=0;j<=50;j++){
  const posed=face.map(([x,y])=>dipPoint(dip,x,y,j/40,undefined,false,true));
  assert(Math.abs(span(posed)-span(face))<.001,'Eye to nose length changed at '+j);
}
// Test the actual crouch at level water as well as the full reach table.
const drop=.75*.30*def.sprite.leg;
const lap=reachFor(dip,drop,0);
const report={};
for(const [i,options] of [{far:true},{},{close:true}].entries()){
  const {geo,motion}=buildSpecies(def,options);
  const {position:p,aPart:id,aPivot:pivot,uv}=geo.attributes;
  const name=geo.userData.bobcatLevel;
  assert(name&&uv&&uv.count===p.count&&geo.index.count/3<=caps[i]);
  const unit=motion.len/184;
  let angle=0,r=0;
  const model={geometry:geo,getVertexPosition(j,point){
    point.fromBufferAttribute(p,j);
    const part=id.getX(j);
    if(r && (part===8||part===0)){
      const [x,y]=dipPoint(dip,point.x,point.y,r,undefined,part===0,pivot.getZ(j)>.5);
      point.x=x;point.y=y;return;
    }
    // The upper forelegs share the shoulder seam. Compare the bent
    // torso to their moving roots, not to the standing leg positions.
    if(r && (part===1||part===2)){
      const hip=[pivot.getX(j),pivot.getY(j)], side=pivot.getZ(j);
      const [dx,dy]=foreDrop(dip,hip,r);
      const [x,y]=dipFold(hip,point.x,point.y,-dy);
      const a=-Math.sign(side)*SPLAY*r,c=Math.cos(a),s=Math.sin(a);
      point.set(x+dx,hip[1]+dy+(y-hip[1])*c-(point.z-side)*s,
                side+(y-hip[1])*s+(point.z-side)*c);
      return;
    }
    if(part!==8)return;
    const x=point.x-pivot.getX(j),y=point.y-pivot.getY(j);
    const t=Math.max(0,Math.min(1,x/(52*unit)));
    const dx=x-29*unit;
    const a=angle*t*t*(3-2*t);
    point.x=pivot.getX(j)+29*unit+Math.cos(a)*dx-Math.sin(a)*y;
    point.y=pivot.getY(j)+Math.sin(a)*dx+Math.cos(a)*y;
  }};
  r=lap;
  let muzzle=Infinity;
  for(let j=0;j<p.count;j++){
    if(id.getX(j)!==8 || p.getX(j)<(315-185)*unit)continue;
    const [,y]=dipPoint(dip,p.getX(j),p.getY(j),lap,undefined,false,true);
    muzzle=Math.min(muzzle,y-dip.ground-drop);
  }
  assert(Math.abs(muzzle)<.5*unit,name+' crouched muzzle misses level water');
  r=0;
  const neck=neckProbe(model,q=>q.x>42*unit&&q.x<105*unit&&q.y>101*unit);
  for(let j=-10;j<=50;j++){
    angle=-.9*j/50;
    neck.sample('nod',j);
  }
  const nod={...neck.worst};
  Object.assign(neck.worst,{ratio:1,clip:null});
  for(let j=1;j<=50;j++){
    r=j/40;
    neck.sample('drink',j);
  }
  report[name]={muzzleClearance:muzzle/unit,...(nod.ratio>neck.worst.ratio?nod:neck.worst),nod,drink:{...neck.worst},edges:neck.edges,copies:neck.copies,triangles:geo.index.count/3};
}
console.log(report);
writeFileSync('tools/release-output/bobcat-studio/neck.json',JSON.stringify(report,null,2));
