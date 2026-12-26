import {openBrowser} from '../browser-session.mjs'
import {existsSync,writeFileSync} from 'node:fs'
const path='tools/release-output/cougar-studio/'
const b=await openBrowser({width:900,height:560,label:'cougar-style'})
try{
  await b.navigate('/'+path+'Cougar-Motion.html')
  await b.waitFor('!!window.poseCougar','motion',10000)
  const data=await b.evaluate(`(()=>{
    const c=document.createElement('canvas'), ctx=c.getContext('2d')
    c.width=1240;c.height=736
    ctx.fillStyle='#918889';ctx.fillRect(0,0,c.width,c.height)
    poseCougar('Stand',0)
    const canvas=document.querySelector('canvas')
    for(const [i,v] of ['Rear','Profile','Quarter','Front'].entries()){
      showCougar(v)
      ctx.drawImage(canvas,130,112,640,380,i%2*620,Math.floor(i/2)*368,620,368)
    }
    return c.toDataURL()
  })()`)
  writeFileSync(path+'Style.png',Buffer.from(data.split(',')[1],'base64'))
  const close=await b.evaluate(`showCougar('Face');document.querySelector('canvas').toDataURL()`)
  writeFileSync(path+'Portrait.png',Buffer.from(close.split(',')[1],'base64'))
  if(existsSync(path+'slender/Style.png')){
    const comparison=await b.evaluate(`(async()=>{
      const c=document.createElement('canvas'), ctx=c.getContext('2d')
      c.width=1440;c.height=440
      for(const [row,file] of ['slender/Style.png','Style.png'].entries()){
        const pic=new Image()
        pic.src=file
        await pic.decode()
        for(const [i,tile] of [1,2,0,3].entries()){
          ctx.drawImage(pic,620*(tile%2),368*Math.floor(tile/2),620,368,i*360,row*220,360,214)
        }
      }
      return c.toDataURL()
    })()`)
    writeFileSync(path+'Rounder.png',Buffer.from(comparison.split(',')[1],'base64'))
  }
  b.assertHealthy()
}finally{await b.close()}
