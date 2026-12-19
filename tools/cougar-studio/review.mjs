// Capture the actual exported model and compare against the detailed master.
import { openBrowser } from '../browser-session.mjs'
import { existsSync, writeFileSync } from 'node:fs'

const root = 'tools/release-output/cougar-studio/'
const browser = await openBrowser({width:800,height:500,label:'cougar-studio'})
async function capture(name, script) {
  const data = await browser.evaluate(script)
  writeFileSync(root+name+'.png', Buffer.from(data.split(',')[1],'base64'))
}
try {
  await browser.navigate('/'+root+'Cougar.html')
  await browser.waitFor('!!window.showCougar','model',20000)
  for (const name of ['Profile','Quarter','Face','Rear','Front','Detail']) {
    await capture(name, `showCougar("${name}");document.querySelector("canvas").toDataURL()`)
  }
  await capture('Clay', `showCougar("Face")
    document.querySelector("nav button:last-child").click()
    document.querySelector("canvas").toDataURL()`)
  const comparison = existsSync(root+'master/Review.png')
  for (const compare of comparison ? [false,true] : [false]) {
    await capture(compare?'Comparison':'Review', `(async()=>{
      const c=document.createElement('canvas')
      const ctx=c.getContext('2d')
      const views=['Profile','Quarter','Rear','Face']
      const width=${compare ? 400 : 640}, height=width*5/8
      const columns=${compare ? 4 : 2}
      c.width=width*columns
      c.height=height*2
      for(const [row,folder] of (${compare} ? ['master/',''] : ['']).entries()){
        for(const [i,name] of views.entries()){
          const picture=new Image()
          picture.src=folder+name+'.png'
          await picture.decode()
          ctx.drawImage(picture,i%columns*width,(row+Math.floor(i/columns))*height,width,height)
        }
      }
      return c.toDataURL()
    })()`)
  }
  browser.assertHealthy()
} finally {
  await browser.close()
}
