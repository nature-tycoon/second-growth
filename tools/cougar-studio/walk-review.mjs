import {openBrowser} from '../browser-session.mjs'
import {existsSync,writeFileSync} from 'node:fs'
const base='tools/release-output/cougar-studio/'
const browser=await openBrowser({width:800,height:500,label:'cougar-walk'})
try{
  const compare=existsSync(base+'pre-walk/Walk.png')
  await browser.navigate('/'+base+'Cougar-Motion.html')
  await browser.waitFor('!!window.poseCougar && Number(document.querySelector("aside input").value)>30','walking',10000)
  const image=await browser.evaluate(`(async()=>{
    const canvas=document.querySelector('canvas')
    const c=document.createElement('canvas'),ctx=c.getContext('2d')
    c.width=1200;c.height=${compare?440:220}
    ctx.fillStyle='#918889';ctx.fillRect(0,0,c.width,c.height)
    if(c.height===440){
      const prior=new Image()
      prior.src='pre-walk/Walk.png'
      await prior.decode()
      ctx.drawImage(prior,0,220-prior.height)
    }
    showCougar('Profile')
    for(const [i,t] of [.38,.49,.64].entries()){
      poseCougar('Walk',t)
      ctx.drawImage(canvas,0,25,800,440,i*400,c.height-220,400,220)
    }
    return c.toDataURL()
  })()`)
  writeFileSync(base+'Walk.png',Buffer.from(image.split(',')[1],'base64'))
  browser.assertHealthy()
}finally{await browser.close()}
