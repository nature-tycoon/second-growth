import {openBrowser} from '../browser-session.mjs'
import {writeFileSync} from 'node:fs'
const path='tools/release-output/cougar-studio/'
const browser=await openBrowser({width:800,height:500,label:'cougar-gallop'})
try{
  await browser.navigate('/'+path+'Cougar-Gallop.html')
  await browser.waitFor('!!window.poseCougar','rig',10000)
  await browser.waitFor('document.querySelector("aside .active").textContent==="Run" && Number(document.querySelector("aside input").value)>30','playing',5000)
  for(const rate of ['0.5×','0.25×','1×']){
    await browser.evaluate('document.querySelector("aside button[title]").click()')
    await browser.waitFor('document.querySelector("aside button[title]").textContent==='+JSON.stringify(rate),'speed',5000)
  }
  const data=await browser.evaluate(`(()=>{
    const c=document.createElement('canvas'),ctx=c.getContext('2d')
    c.width=1200;c.height=800
    const canvas=document.querySelector('canvas')
    showCougar('Profile')
    for(let i=0;i<12;i++){
      poseCougar('Run',i/12)
      const x=i%3*400,y=Math.floor(i/3)*200
      ctx.fillStyle='#938c8a';ctx.fillRect(x,y,400,200)
      ctx.fillStyle='#605550';ctx.fillRect(x,y+185,400,1)
      ctx.drawImage(canvas,0,48,800,400,x,y,400,200)
    }
    return c.toDataURL()
  })()`)
  writeFileSync(path+'Gallop.png',Buffer.from(data.split(',')[1],'base64'))
  browser.assertHealthy()
}finally{await browser.close()}
