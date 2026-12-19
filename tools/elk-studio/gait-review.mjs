import {openBrowser} from '../browser-session.mjs'
import {writeFileSync} from 'node:fs'
const dir='tools/release-output/elk-studio/'
const browser=await openBrowser({width:800,height:500,label:'cow-gait'})
try {
  for(const [label,prefix] of [['Before','cow-v1/'],['After','']]){
    await browser.navigate('/'+dir+prefix+'Elk.html')
    await browser.waitFor('!!window.poseElk','elk',20000)
    const data=await browser.evaluate(`(()=>{
      showElk('Profile')
      const c=document.createElement('canvas'),ctx=c.getContext('2d')
      c.width=1280;c.height=800
      ctx.fillStyle='#989296';ctx.fillRect(0,0,1280,800)
      const view=document.querySelector('canvas')
      for(let i=0;i<16;i++){
        poseElk(i<8?'Walk':'Run',(i%8)/8)
        ctx.drawImage(view,320*(i%4),200*Math.floor(i/4),320,200)
      }
      return c.toDataURL()
    })()`)
    writeFileSync(dir+'Gaits'+label+'.png',Buffer.from(data.split(',')[1],'base64'))
  }
  browser.assertHealthy()
} finally {await browser.close()}
