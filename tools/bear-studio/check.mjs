import * as T from '../../vendor/three/three.module.js'
import {loadCougar} from '../cougar-studio/rig.js'
import {neckProbe} from '../wildlife-neck.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

// Texture decoding is covered by the browser review.
globalThis.createImageBitmap = async () => ({})
const necks={}
for (const [name,cap] of [['Bear',7818],['Usual',2926],['Far',2452]]) {
  const data=readFileSync('tools/release-output/bear-studio/'+name+'.glb')
  const scene=new T.Scene()
  const {rig,mixer,clips}=await loadCougar(T,data.buffer.slice(data.byteOffset,data.byteOffset+data.length),scene)
  scene.add(rig)
  const mesh=scene.children[0], g=mesh.geometry, p=g.attributes.position
  assert(g.index.count/3<=cap)
  // Rest-space shoulder through the base of the skull.
  const neck=neckProbe(mesh,v=>v.x>.18 && v.x<.54 && v.y>.52)
  const feet=[[],[],[],[]], muzzle=[]
  for(let i=0;i<p.count;i++){
    if(p.getY(i)<.035)feet[Number(p.getX(i)>-.2)+2*Number(p.getZ(i)>0)].push(i)
    if(p.getX(i)>.71)muzzle.push(i)
  }
  const v=new T.Vector3()
  const low=ids=>Math.min(...ids.map(i=>mesh.getVertexPosition(i,v).y))*1000
  for(const clip of clips){
    mixer.stopAllAction()
    const action=mixer.clipAction(clip).play()
    const ground=[],nose=[]
    for(let frame=0;frame<80;frame++){
      action.time=clip.duration*frame/80
      mixer.update(0)
      scene.updateMatrixWorld()
      neck.sample(clip.name,frame)
      ground.push(feet.map(low))
      nose.push(low(muzzle))
    }
    console.log(name,clip.name,'lowest soles and muzzle in mm',feet.map((_,i)=>Math.round(Math.min(...ground.map(row=>row[i])))),Math.round(Math.min(...nose)))
    assert(ground.flat().every(Number.isFinite))
    assert(ground.flat().every(y=>y>=-1))
    assert(feet.every((_,i)=>Math.min(...ground.map(row=>row[i]))<1))
    if(["Drink","Forage"].includes(clip.name)) assert(Math.min(...nose)>=0 && Math.min(...nose)<15)
  }
  necks[name]={edges:neck.edges,copies:neck.copies,...neck.worst,phase:neck.worst.frame/80}
}
writeFileSync('tools/release-output/bear-studio/neck.json', JSON.stringify(necks,null,2))
