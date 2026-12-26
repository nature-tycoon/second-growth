import * as T from '../../vendor/three/three.module.js'
import {loadCougar} from '../cougar-studio/rig.js'
import {neckProbe} from '../wildlife-neck.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

// Texture decoding is covered by the browser review.
globalThis.createImageBitmap = async () => ({})
const necks={}
for (const [name,cap] of [['Elk',10600],['Usual',4000],['Far',2800]]) {
  const data=readFileSync('tools/release-output/elk-studio/'+name+'.glb')
  const scene=new T.Scene()
  const {rig,mixer,clips}=await loadCougar(T,data.buffer.slice(data.byteOffset,data.byteOffset+data.length),scene)
  scene.add(rig)
  const mesh=scene.children[0], g=mesh.geometry, p=g.attributes.position
  assert(g.index.count/3<=cap)
  // Rest-space shoulder through the base of the skull.
  const neck=neckProbe(mesh,v=>v.x>.075 && v.x<.85 && v.y>.73)
  const feet=[[],[],[],[]], muzzle=[]
  for(let i=0;i<p.count;i++){
    if(p.getY(i)<.035)feet[Number(p.getX(i)>-.2)+2*Number(p.getZ(i)>0)].push(i)
    if(p.getX(i)>.93)muzzle.push(i)
  }
  const v=new T.Vector3()
  const low=ids=>Math.min(...ids.map(i=>mesh.getVertexPosition(i,v).y))*1000
  for(const clip of clips){
    mixer.stopAllAction()
    const action=mixer.clipAction(clip).play()
    const ground=[],nose=[],positions=[]
    for(let frame=0;frame<80;frame++){
      action.time=clip.duration*frame/80
      mixer.update(0)
      scene.updateMatrixWorld()
      neck.sample(clip.name,frame)
      ground.push(feet.map(low))
      nose.push(low(muzzle))
      positions.push(feet.map(ids=>mesh.getVertexPosition(ids[0],v).x))
    }
    console.log(name,clip.name,'lowest soles and muzzle in mm',feet.map((_,i)=>Math.round(Math.min(...ground.map(row=>row[i])))),Math.round(Math.min(...nose)))
    if(['Walk','Run'].includes(clip.name)){
      const run=clip.name==='Run'
      const step=(run ? .780/.30:.600/.625)/80
      let drift=0
      for(let frame=0;frame<80;frame++)for(let i=0;i<4;i++){
        const u=(1+frame/80-(i%2)*(run ? .375:.25)-(i>>1)*(run ? .1375:.5))%1
        if(u+.0125>(run ? .30:.625)+1e-6)continue
        const next=(frame+1)%80
        drift=Math.max(drift,Math.abs(positions[next][i]-positions[frame][i]+step))
        assert(Math.abs(ground[frame][i])<1)
      }
      const flight=ground.filter(row=>Math.min(...row)>1).length
      console.log('worst planted step error in mm',drift*1000,'airborne frames',flight)
      assert(drift<.001 && (run?flight>=9:flight===0))
    }
    assert(ground.flat().every(Number.isFinite))
    assert(ground.flat().every(y=>y>=-1))
    assert(feet.every((_,i)=>Math.min(...ground.map(row=>row[i]))<1))
    if(["Drink","Forage"].includes(clip.name)) assert(Math.min(...nose)>=0 && Math.min(...nose)<15)
  }
  necks[name]={edges:neck.edges,copies:neck.copies,...neck.worst,phase:neck.worst.frame/80}
}
writeFileSync('tools/release-output/elk-studio/neck.json', JSON.stringify(necks,null,2))
