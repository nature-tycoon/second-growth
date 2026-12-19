import {openBrowser} from '../browser-session.mjs'
import {existsSync,writeFileSync} from 'node:fs'
const base='tools/release-output/cougar-studio/'
const b=await openBrowser({width:800,height:500,label:'cougar-neck'})
try{
  await b.navigate('/'+base+'Cougar-Motion.html')
  await b.waitFor('!!window.poseCougar','motion',10000)
  const sheet=await b.evaluate(`(()=>{
    const c=document.createElement('canvas'),ctx=c.getContext('2d')
    c.width=1200;c.height=640
    ctx.fillStyle='#938c8a';ctx.fillRect(0,0,c.width,c.height)
    const canvas=document.querySelector('canvas')
    showCougar('Detail')
    for(let row=0;row<2;row++){
      if(row)document.querySelector('nav button:last-child').click()
      ;[['Stand',0],['Walk',.18],['Run',.32],['Drink',.5]].forEach(([name,t],i)=>{
        poseCougar(name,t)
        ctx.drawImage(canvas,120,10,450,480,300*i,320*row,300,320)
      })
    }
    return c.toDataURL()
  })()`)
  writeFileSync(base+'Neck.png',Buffer.from(sheet.split(',')[1],'base64'))
  if(existsSync(base+'pre-neck/Neck.png')){
    const comparison=await b.evaluate(`(async()=>{
      const c=document.createElement('canvas'),ctx=c.getContext('2d')
      c.width=1200;c.height=640
      for(const [row,src] of ['pre-neck/Neck.png','Neck.png'].entries()){
        const im=new Image();im.src=src;await im.decode()
        ctx.drawImage(im,0,0,1200,320,0,row*320,1200,320)
      }
      return c.toDataURL()
    })()`)
    writeFileSync(base+'Neck-comparison.png',Buffer.from(comparison.split(',')[1],'base64'))
  }
  b.assertHealthy()
}finally{await b.close()}
