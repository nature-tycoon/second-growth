// Offline check for one continuous, indexed studio surface. Input units are metres.
// Weld rest positions for topology only. UV splits must still move together.
import {Vector3} from '../vendor/three/three.module.js';

export function neckProbe(mesh, inBand) {
  const {index,attributes:{position}}=mesh.geometry;
  if(!index)throw Error('Neck probe needs indexed geometry');
  const ids=new Map(), copies=[], edges=new Map(), rest=[], canonical=[], active=[];
  for(let i=0;i<position.count;i++){
    const p=new Vector3().fromBufferAttribute(position,i);
    rest.push(p);
    const key=p.toArray().join(',');
    if(!ids.has(key))ids.set(key,i);
    const id=ids.get(key);
    canonical.push(id);
    if(inBand(p)){
      active.push(i);
      if(id!==i)copies.push([id,i]);
    }
  }
  const selected=new Set(active);
  for(let i=0;i<index.count;i+=3){
    for(let j=0;j<3;j++){
      let a=canonical[index.getX(i+j)],b=canonical[index.getX(i+(j+1)%3)];
      if(!selected.has(a)||!selected.has(b)||a===b)continue;
      const sign=a<b?1:-1;
      if(a>b)[a,b]=[b,a];
      const key=a+':'+b;
      if(!edges.has(key))edges.set(key,{a,b,count:0,balance:0,length:rest[a].distanceTo(rest[b])});
      const edge=edges.get(key);
      edge.count++;
      edge.balance+=sign;
    }
  }
  if(!edges.size)throw Error('Empty neck band');
  for(const e of edges.values())if(e.count!==2||e.balance!==0)throw Error('Open or mismatched neck edge '+e.a+'-'+e.b);
  const posed=rest.map(()=>new Vector3());
  const worst={ratio:1,clip:null,frame:0};
  function sample(clip,frame){
    for(const i of active)mesh.getVertexPosition(i,posed[i]);
    for(const [a,b] of copies){
      if(!(posed[a].distanceTo(posed[b])<=.0001))throw Error('Split neck seam at '+clip+' frame '+frame);
    }
    for(const {a,b,length} of edges.values()){
      const scale=posed[a].distanceTo(posed[b])/length;
      if(!Number.isFinite(scale)||scale<=0)throw Error('Invalid neck deformation at '+clip+' frame '+frame);
      // Rank both compression and extension. A large ratio needs inspection,
      // not a universal rejection threshold across different anatomies.
      const ratio=Math.max(scale,1/scale);
      if(!worst.clip||ratio>worst.ratio)Object.assign(worst,{ratio,clip,frame,scale});
    }
  }
  return {sample,worst,edges:edges.size,copies:copies.length};
}
