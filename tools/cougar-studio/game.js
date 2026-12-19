// Loaded only inside the local study's copy of the game.
import * as T from 'three'
import {restoredGame} from '../map-audit-fixtures.mjs'
import {passable} from '../../js/sim/animal-terrain.js'
import {isWater} from '../../js/config.js'
import {loadCougar} from './rig.js'

const panel=parent.document
const button=id=>panel.getElementById(id)

// Pick a gentle stretch of open ground without clearing any vegetation.
function trail(w,def){
  let best,score=Infinity
  for(let y=6;y<w.h-6;y++)for(let x=6;x<w.w-16;x++){
    let cost=.0005*((x-91)**2+(y-33)**2)
    for(let j=x;j<x+11;j++){
      const i=w.idx(j,y)
      if(isWater(w.terrain[i])||!passable(w,i,def)||w.struct[i]>=0||w.tree[i]||w.shrub[i]){cost=Infinity;break}
      cost+=Math.abs(w.heightAt(j+1,y+.5)-w.heightAt(j,y+.5))
      for(const d of [-2,-1,1,2])if(w.tree[w.idx(j,y+d)])cost+=.2
    }
    if(cost<score){best={x,y};score=cost}
  }
  if(!best)throw Error('No clear trail found')
  return best
}

async function preview(){
  const root=new T.Group()
  const response=await fetch('/tools/cougar-studio/Cougar.glb')
  if(!response.ok)throw Error('Cougar.glb missing')
  const {rig,mixer,clips}=await loadCougar(T,await response.arrayBuffer(),root)
  root.add(rig)
  for(const m of root.children)if(m.isMesh)m.castShadow=m.receiveShadow=true
  const actions=Object.fromEntries(clips.map(c=>[c.name,mixer.clipAction(c)]))
  const deadline=performance.now()+60000
  while(!window.secondGrowth||document.querySelector('#loading-screen:not(.done)')){
    if(performance.now()>deadline)throw Error('Game startup timed out')
    await new Promise(resolve=>setTimeout(resolve,100))
  }
  const {game:g,renderer:r,ui}=window.secondGrowth
  const habitat=restoredGame('pnw',1987,20261212)
  habitat.day=24
  habitat.weather='clear'
  habitat.snow=0
  if(!g.restoreSave(habitat.saveData()))throw Error('Cascadia setup failed')
  for(const f of ['tree','treeG','shrub','ground'])g.border[f].set(habitat.border[f])
  if(ui.modalOpen)ui.closeModal()
  ui.afterNewGame()
  ui.refreshTop(true)
  const w=g.world,def=g.catalog.animal.cougar,wl=g.wildlife
  const {x,y}=trail(w,def)
  const a=wl.spawn(def,x+.5,y+.5,{silent:true,age:600})
  Object.assign(a,{x:x+.5,y:y+.5,heading:0,wait:0,hunger:0,thirst:0,phase:0})
  wl.recount()
  const state=window.cougarPreview={a,root,mode:'Walk',original:false}
  // Give the normal walking controller waypoints. Wild releases it completely.
  let direction=1
  const update=wl.update
  wl.update=function(dt){
    if(state.mode!=='Wild'){
      if(!a.path?.length){
        direction=a.x<x+5?1:-1
        a.path=Array.from({length:10},(_,i)=>w.idx(x+(direction===1?10-i:i),y))
        a.state='walk'
      }
      // Match the distance covered by each clip at Watch pace.
      a.run=state.mode==='Run'?2.7:null
      a.pace=a.run?1:.31
    }
    return update.call(this,dt)
  }

  const F=r.actors.fauna,begin=F.begin,add=F.add
  root.visible=false
  r.scene.add(root)
  F.begin=function(){
    root.visible=false
    return begin.apply(this,arguments)
  }
  let lastX=a.x,lastZ=a.y,active
  const stride={Walk:.362/.62,Run:2.16,Stalk:.255/.73}
  F.add=function(species,x,y,z,yaw,scale,phase,gait,fly,graze,pitch=0,roll=0,grips,detail,remains){
    const pose=species===def&&r.actors.pose.get(a.id)
    if(!pose||state.original||remains||pose.swimming||a.restPose||Math.hypot(a.x-x,a.y-z)>.5)
      return add.apply(this,arguments)
    // The eye camera and attachments read the original model matrix after add.
    root.rotation.set(roll,yaw,pitch,'YZX')
    root.position.set(x,y,z)
    this.m.compose(root.position,root.quaternion,this.s.setScalar(scale))
    const unit=this.height(def)*scale/.85
    root.scale.setScalar(unit)
    const dt=r.actors.frameScratch.frameDt
    const distance=Math.hypot(x-lastX,z-lastZ)
    lastX=x;lastZ=z
    const name=pose.leapU>=0?'Leap':a.drinkT>0?'Drink':a.state==='feed'||a.feedT>0?'Eat':
      a.hunt?.phase==='creep'?'Stalk':a.run>1?'Run':gait>.05||distance>.0001?'Walk':'Stand'
    const next=actions[name]
    if(g.speed>0&&next!==active){
      active?.fadeOut(.14)
      active=next
      active?.reset().fadeIn(.14).play()
      state.clip=name
    }
    if(active&&stride[name]&&dt>0)
      active.timeScale=Math.min(4,distance*active.getClip().duration/(dt*unit*stride[name]))
    if(name==='Leap'&&active){
      const u=pose.leapU
      active.timeScale=0
      active.time=(.29+.42*u)*active.getClip().duration
      root.position.y-=unit*.355*4*u*(1-u)
    }
    mixer.update(g.speed>0?dt:0)
    root.visible=true
    root.updateMatrixWorld(true)
  }
  // Frame the paws above the watch controls. Keep terrain clearance and orbit.
  const apply=r.eye.apply
  r.eye.apply=function(aspect){
    const center=r.eyeAgent===a&&r.actors.pose.get(a.id)?.center
    if(center)this.look.copy(center)
    const fov=center?Math.min(70,35/Math.min(1,aspect/1.45)):50
    if(this.camera.fov!==fov){
      this.camera.fov=fov
      this.camera.updateProjectionMatrix()
    }
    apply.call(this,aspect)
  }
  function follow(){
    ui.watch.follow(a)
    r.eyeLook.yaw=-2.1
    r.eyeLook.pitch=.1
  }
  function choose(mode){
    if(state.mode==='Wild'&&mode!=='Wild'){
      parent.location.replace('?mode='+mode)
      return
    }
    state.mode=mode
    if(mode==='Wild')Object.assign(a,{state:'idle',path:null,wait:0,run:null,pace:1})
    for(const key of ['Walk','Run','Wild'])button(key).setAttribute('aria-pressed',key===mode)
  }
  for(const mode of ['Walk','Run','Wild'])button(mode).onclick=()=>choose(mode)
  button('swap').onclick=()=>{
    state.original=!state.original
    button('swap').textContent=state.original?'Show new':'Show original'
  }
  button('follow').onclick=follow
  panel.querySelector('nav').onclick=()=>window.focus()
  choose(parent.location.search==='?mode=Run'?'Run':'Walk')
  ui.setSpeed(1)
  follow()
  button('loading').hidden=true
  panel.querySelector('nav').hidden=false
}
preview().catch(error=>{button('loading').textContent=error.message;console.error(error)})
