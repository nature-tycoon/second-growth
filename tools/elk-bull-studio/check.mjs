import * as T from '../../vendor/three/three.module.js'
import {loadCougar} from '../cougar-studio/rig.js'
import {neckProbe} from '../wildlife-neck.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import {ANTLER_LOOKS} from '../../js/data/antler-year.js'
import assert from 'node:assert/strict'

// Texture decoding is covered by the browser review.
globalThis.createImageBitmap = async () => ({})
const root='tools/release-output/elk-bull-studio/'
const stages=process.argv.includes('--hard')?['hard']:['hard','bare','v1','v2','v3']
for(const stage of stages){
  const dir=root+(stage==='hard'?'':stage+'/')
  const necks={}
  console.log(stage)
  for (const [name,cap] of [['Elk',14000],['Usual',5300],['Far',3990]]) {
    const data=readFileSync(dir+name+'.glb')
    const scene=new T.Scene()
    const {rig,mixer,clips}=await loadCougar(T,data.buffer.slice(data.byteOffset,data.byteOffset+data.length),scene)
    scene.add(rig)
    const mesh=scene.children[0], g=mesh.geometry, p=g.attributes.position
    assert(g.index.count/3<=(stage==='bare'?{Elk:11600,Usual:4400,Far:3300}[name]:cap))
    // Endpoints in the profile plate. Nearest reduced vertex must follow
    // the skull rigidly through the entire cycle, even at distant detail.
    const tips=[[860,158,204],[1277,140,67],[1165,47,104],[1089,36,136],[991,18,164],[910,37,178]]
    const growth=ANTLER_LOOKS[stage]?.antlerGrow??1
    const skull=rig.getObjectByName('Skull')
    scene.updateMatrixWorld()
    const rest=new T.Vector3(), markers=[]
    for(const side of [-1,1]){
      for(const [x,y,z] of tips.slice(0,growth===0?1:growth===.35?3:6)){
        // Endpoint heights include clearance over the ear on the growing rack.
        const level=207+(y-207)*growth
        const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
        const lift=({bare:0,v1:45,v2:35,v3:21,hard:15}[stage])*ease((207-level)/20)*ease((level-45)/75)
        const target=new T.Vector3(1174+(x-1174)*growth-850,898-level+lift,side*(32+(z-32)*growth)).multiplyScalar(.002)
        let id=-1,min=Infinity
        for(let i=0;i<p.count;i++){
          const d=rest.fromBufferAttribute(p,i).distanceTo(target)
          if(d<min){id=i;min=d}
        }
        assert(min<.034,stage+' '+name+' lost antler point '+x+' '+min)
        markers.push([id,skull.worldToLocal(new T.Vector3().fromBufferAttribute(p,id))])
      }
    }
    let clearance=Infinity,driftMax=0
    const expected=new T.Vector3()
    // Rest-space shoulder through the base of the skull.
    const neck=neckProbe(mesh,v=>v.x>-.07 && v.x<.75 && v.y>.67 && v.y<1.36)
    const feet=[[],[],[],[]], muzzle=[]
    for(let i=0;i<p.count;i++){
      if(p.getY(i)<.035)feet[Number(p.getX(i)>-.2)+2*Number(p.getZ(i)>0)].push(i)
      if(p.getX(i)>.86 && p.getY(i)<1.32)muzzle.push(i)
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
        for(const [id,local] of markers){
          mesh.getVertexPosition(id,v)
          clearance=Math.min(clearance,v.y)
          driftMax=Math.max(driftMax,v.distanceTo(expected.copy(local).applyMatrix4(skull.matrixWorld)))
        }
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
    assert(clearance>.04 && driftMax<.0001,name+' rack '+clearance+' '+driftMax)
    necks[name]={clearance,driftMax,edges:neck.edges,copies:neck.copies,...neck.worst,phase:neck.worst.frame/80}
  }
  writeFileSync(dir+'neck.json', JSON.stringify(necks,null,2))
}
