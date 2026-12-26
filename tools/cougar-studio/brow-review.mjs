import {openBrowser} from '../browser-session.mjs'
import {writeFileSync,existsSync} from 'node:fs'
const base='tools/release-output/cougar-studio/'
const b=await openBrowser({width:800,height:500,label:'cougar-brow'})
try{
  for(const folder of ['bridge/','']){
    if(folder && existsSync(base+folder+'Brow.png'))continue
    await b.navigate('/'+base+folder+'Cougar-Motion.html')
    await b.waitFor('!!window.poseCougar','motion',10000)
    const data=await b.evaluate(`(()=>{
      const c=document.createElement('canvas'),ctx=c.getContext('2d')
      c.width=960;c.height=300
      poseCougar('Stand',0)
      const canvas=document.querySelector('canvas')
      for(const [i,v] of ['Detail','Quarter','Face'].entries()){
        showCougar(v)
        if(i===1){
          showCougar('Face')
          canvas.setPointerCapture=()=>{};canvas.onpointerdown({clientX:100,clientY:100,pointerId:1})
          canvas.dispatchEvent(new PointerEvent('pointermove',{clientX:184,clientY:100,pointerId:1}))
        }
        ctx.drawImage(canvas,i===0?222:200,7,420,394,i*320,0,320,300)
      }
      return c.toDataURL()
    })()`)
    writeFileSync(base+folder+'Brow.png',Buffer.from(data.split(',')[1],'base64'))
  }
  const sheet=await b.evaluate(`(async()=>{
    const c=document.createElement('canvas'),ctx=c.getContext('2d')
    c.width=960;c.height=900
    ctx.fillStyle='#918889';ctx.fillRect(0,0,960,900)
    for(const [i,src] of ['style-source.png','bridge/Brow.png','Brow.png'].entries()){
      const im=new Image();im.src=src;await im.decode()
      if(!i){
        for(const [k,x,y] of [[0,1432,10],[1,489,473],[2,1164,473]])
          ctx.drawImage(im,x,y,170,159,k*320,0,320,300)
      }else ctx.drawImage(im,0,i*300)
    }
    return c.toDataURL()
  })()`)
  writeFileSync(base+'Brow-review.png',Buffer.from(sheet.split(',')[1],'base64'))
  b.assertHealthy()
}finally{await b.close()}
