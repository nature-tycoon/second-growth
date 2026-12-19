import {openBrowser,pause} from '../browser-session.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const dir='tools/release-output/cougar-studio/'
mkdirSync(dir,{recursive:true})
const b=await openBrowser({width:1100,height:660,label:'cougar-game',software:false})
const read=expression=>b.evaluate('(()=>{const w=document.querySelector("iframe").contentWindow,s=w.cougarPreview;return '+expression+'})()')
async function shot(name){
  const image=await b.send('Page.captureScreenshot',{format:'png'})
  writeFileSync(dir+name+'.png',Buffer.from(image.data,'base64'))
}
try{
  const path='/tools/cougar-studio/game.html'
  if(process.argv.includes('--local')){
    await b.send('Page.navigate',{url:'http://127.0.0.1:8359'+path})
    await b.waitFor('!!document.querySelector("iframe")','local preview')
  }else await b.navigate(path)
  for(let i=0;i<100;i++){
    if(await read('s?.root.visible'))break
    if(b.errors.length)break
    await pause(250)
  }
  for(const [id,file] of [['Walk','Game'],['Run','GameRun'],['swap','GameOriginal'],['swap'],['Wild','GameWild']]){
    await b.evaluate('document.getElementById("'+id+'").click()')
    const x=await read('s?.a.x')
    const fps=await b.evaluate(`new Promise(resolve=>{
      let n=0,start=performance.now()
      function tick(t){if(t-start>=1300)resolve(Math.round(1000*n/(t-start)));else{n++;requestAnimationFrame(tick)}}
      requestAnimationFrame(tick)
    })`)
    const info=await read('s&&[s.clip,s.root.visible,s.a.x,s.a.y,s.a.state,s.root.scale.x,s.root.children.reduce((n,m)=>n+(m.geometry?.index.count||0)/3,0),w.secondGrowth.game.speed]')
    console.log(id,fps,info?.join(' '))
    if(file)await shot(file)
    if(id==='Run'){
      let previous=info[2],turned=false
      for(let i=0;i<36;i++){
        await pause(250)
        const at=await read('s.a.x')
        if(at<previous-.2){turned=true;break}
        previous=at
      }
      assert.ok(turned,'run should turn back along the trail')
      await pause(1000)
      await shot('GameReturn')
    }
    assert.equal(info[1],file!=='GameOriginal')
    assert.equal(info[6],19704)
    if(['Walk','Run'].includes(id)){assert.equal(info[0],id);assert.notEqual(info[2],x)}
  }
  b.assertHealthy()
} catch(error){
  console.log(await read('[document.getElementById("loading").textContent,!!w.secondGrowth,w.document.title]'),b.errors.slice(0,2))
  await shot('GameError')
  throw error
} finally{await b.close()}
