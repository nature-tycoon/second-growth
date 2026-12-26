// Test the exact indexed skins and joint pivots the game ships.
import { register } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { neckProbe } from '../wildlife-neck.mjs';
register('./three-loader.mjs',new URL('../',import.meta.url));
const {buildSpecies}=await import('../../js/render3d/animals/animal-model.js');
const {createAnimals}=await import('../../js/data/animals.js');
const def=createAnimals((await import('../../js/data/animals-pnw.js')).default,'pnw').animal.beaver;
const {caps}=JSON.parse(readFileSync('tools/release-output/wildlife/pnw/beaver/budget.json'));
const report={};
for(const [i,options] of [{far:true},{},{close:true}].entries()){
  const {geo,motion}=buildSpecies(def,options);
  const {position:p,aPart:id,aPivot:pivot,uv}=geo.attributes;
  const name=geo.userData.beaverLevel;
  assert(name&&uv&&uv.count===p.count&&geo.index.count/3<=caps[i]);
  const unit=motion.len/367;
  let angle=0;
  const model={geometry:geo,getVertexPosition(j,point){
    point.fromBufferAttribute(p,j);
    if(id.getX(j)!==8)return;
    const x=point.x-pivot.getX(j),y=point.y-pivot.getY(j);
    const a=angle*pivot.getZ(j);
    point.x=pivot.getX(j)+Math.cos(a)*x-Math.sin(a)*y;
    point.y=pivot.getY(j)+Math.sin(a)*x+Math.cos(a)*y;
  }};
  const neck=neckProbe(model,q=>q.x>12*unit&&q.x<144*unit&&q.y>64*unit);
  for(let j=-10;j<=50;j++){
    angle=-.9*j/50;
    neck.sample('nibble',j);
  }
  report[name]={...neck.worst,edges:neck.edges,copies:neck.copies,triangles:geo.index.count/3};
}
console.log(report);
writeFileSync('tools/release-output/beaver-studio/neck.json',JSON.stringify(report,null,2));
