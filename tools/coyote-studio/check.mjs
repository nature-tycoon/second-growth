// Test the exact indexed skins and joint pivots from the isolated game.
import { register } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { neckProbe } from '../wildlife-neck.mjs';
register('./three-loader.mjs',new URL('../',import.meta.url));
const {buildSpecies}=await import('../release-output/wildlife/pnw/coyote/sculpt/js/render3d/animals/animal-model.js');
const {createAnimals}=await import('../release-output/wildlife/pnw/coyote/sculpt/js/data/animals.js');
const def=createAnimals((await import('../release-output/wildlife/pnw/coyote/sculpt/js/data/animals-pnw.js')).default,'pnw').animal.coyote;
const {caps}=JSON.parse(readFileSync('tools/release-output/wildlife/pnw/coyote/budget.json'));
const {dipPoint,DIP_ONE,dipRamp,foreDrop,dipFold,SPLAY,reachFor}=await import('../release-output/wildlife/pnw/coyote/sculpt/js/render3d/animals/neck-dip.js');
const dip=buildSpecies(def,{}).motion.dip;
assert(dip);
assert(Math.abs(dip.table[DIP_ONE][1]-dip.ground)<.001,'Level drink misses the water');
// A smooth-looking neck can still stretch the face. Check two landmarks
// in the design sheet against the same dip table used by the renderer.
const sheetUnit=dip.base[0]/(335-270);
const face=[[441.7,66],[472,87]].map(([x,y])=>[(x-270)*sheetUnit,(284.4-y)*sheetUnit]);
const span=([a,b])=>Math.hypot(a[0]-b[0],a[1]-b[1]);
for(let j=0;j<=50;j++){
  const posed=face.map(([x,y])=>dipPoint(dip,x,y,j/40,undefined,false,true));
  assert(Math.abs(span(posed)-span(face))<.001,'Eye to nose length changed at '+j);
}
// Test the actual bend at level water as well as the full reach table.
const drop=0; // Canid bends with planted forepaws.
const lap=reachFor(dip,drop,0);
// Exercise the live state selection. The old crop preview forced reach
// even when a hunter at a carcass actually used a short pivot nod.
const {headPose}=await import('../release-output/wildlife/pnw/coyote/sculpt/js/render3d/actors-ground.js');
const mo=buildSpecies(def,{}).motion;
const st={yaw:0,graze:0};
const feeding=[];
for(const [state,mode] of [['hunt','nod'],['feed','reach'],['idle','reach'],['hunt','nod']]){
  const a={id:1,state,move:'ground',drinkT:state==='idle'?2:0,hunt:{phase:'creep'}};
  for(let j=0;j<120;j++){
    headPose({bout:()=>null},{a,def,mo,st,k:.25,sc:1,time:j/30,y:0});
    if(state==='feed'&&st.dipMode==='reach')feeding.push(lap*dipRamp(st.graze));
  }
  assert.equal(st.dipMode,mode,state+' selected the wrong neck motion');
}
assert(Math.max(...feeding)>.97&&Math.min(...feeding)<.5,'Missing bite or release');
const report={};
for(const [i,options] of [{far:true},{},{close:true}].entries()){
  const {geo,motion}=buildSpecies(def,options);
  const {position:p,aPart:id,aPivot:pivot,uv}=geo.attributes;
  const name=geo.userData.coyoteLevel;
  assert(name&&uv&&uv.count===p.count&&geo.index.count/3<=caps[i]);
  const unit=motion.len/222;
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
    const t=Math.max(0,Math.min(1,x/(63*unit)));
    const dx=x-35*unit;
    const a=angle*t*t*(3-2*t);
    point.x=pivot.getX(j)+35*unit+Math.cos(a)*dx-Math.sin(a)*y;
    point.y=pivot.getY(j)+Math.sin(a)*dx+Math.cos(a)*y;
  }};
  r=lap;
  if(name==='Close'){
    const point=await import('three').then(t=>new t.Vector3());
    const rest=[],drink=[],faces=[];
    for(let j=0;j<p.count;j++){
      rest.push([p.getX(j),p.getY(j),p.getZ(j)]);
      model.getVertexPosition(j,point);
      drink.push(point.toArray());
    }
    for(let k=0;k<geo.index.count;k+=3)faces.push(Array.from(geo.index.array.slice(k,k+3)));
    writeFileSync('tools/release-output/coyote-studio/bend.json',JSON.stringify({rest,drink,faces,unit}));
  }
  let muzzle=Infinity;
  for(let j=0;j<p.count;j++){
    if(id.getX(j)!==8 || p.getX(j)<(441-270)*unit)continue;
    const [,y]=dipPoint(dip,p.getX(j),p.getY(j),lap,undefined,false,true);
    muzzle=Math.min(muzzle,y-dip.ground-drop);
  }
  assert(Math.abs(muzzle)<.5*unit,name+' bent muzzle misses level water');
  r=0;
  const neck=neckProbe(model,q=>q.x>58*unit&&q.x<155*unit&&q.y>120*unit);
  for(let j=-10;j<=50;j++){
    angle=-.9*j/50;
    neck.sample('nod',j);
  }
  const nod={...neck.worst};
  Object.assign(neck.worst,{ratio:1,clip:null});
  angle=0;
  feeding.forEach((reach,j)=>{ r=reach; neck.sample('feed',j); });
  const feed={...neck.worst};
  Object.assign(neck.worst,{ratio:1,clip:null});
  for(let j=1;j<=50;j++){
    r=j/40;
    neck.sample('drink',j);
  }
  const drink={...neck.worst};
  const worst=[nod,feed,drink].sort((a,b)=>b.ratio-a.ratio)[0];
  const phase=worst===nod?(worst.frame+10)/60:worst.frame/(worst===feed?feeding.length-1:50);
  report[name]={muzzleClearance:muzzle/unit,...worst,nod,feed,drink,phase,
    edges:neck.edges,copies:neck.copies,triangles:geo.index.count/3};
  assert(worst.ratio<5,name+' neck fold in '+worst.clip+' frame '+worst.frame);
}
console.log(report);
writeFileSync('tools/release-output/coyote-studio/neck.json',JSON.stringify(report,null,2));
