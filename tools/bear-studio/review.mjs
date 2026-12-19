// Capture the actual exported model and compare with the archived production and previous study.
import { openBrowser } from '../browser-session.mjs'
import { existsSync, writeFileSync } from 'node:fs'

const root = 'tools/release-output/bear-studio/'
const browser = await openBrowser({width:800,height:500,label:'bear-study'})
async function capture(name, script) {
  const data = await browser.evaluate(script)
  writeFileSync(root+name+'.png', Buffer.from(data.split(',')[1],'base64'))
}
try {
  await browser.navigate('/'+root+'Bear.html')
  await browser.waitFor('!!window.showBear','model',20000)
  for (const name of ['Profile','Quarter','Face','Rear','Front','Detail','Portrait']) {
    await capture(name, `showBear("${name}");document.querySelector("canvas").toDataURL()`)
  }
  await capture('Clay', `showBear("Face")
    document.querySelector("nav button:last-child").click()
    document.querySelector("canvas").toDataURL()`)
  const packet='tools/release-output/wildlife/pnw/bear/'
  if(existsSync(packet+'bear-close-side-original.jpg')){
    if(existsSync(root+'pre-full/Face.png')) {
      await capture('Fullness', `(async()=>{
        const canvas=document.createElement('canvas')
        canvas.width=1200;canvas.height=800
        const ctx=canvas.getContext('2d')
        ctx.fillStyle='#898183';ctx.fillRect(0,0,1200,800)
        ctx.font='500 18px system-ui'
        for(const [i,label] of ['Reference','Previous sculpt','New sculpt'].entries()){
          ctx.fillStyle='#302b2c';ctx.fillRect(400*i,0,400,40)
          ctx.fillStyle='#fff';ctx.fillText(label,400*i+16,26)
          for(const [j,view] of ['Face','Portrait'].entries()){
            const img=new Image()
            img.src=i===0?'../wildlife/pnw/bear/'+(j?'quarter':'front')+'.png':(i===1?'pre-full/':'')+view+'.png'
            await img.decode()
            const crop=i===0?(j?[948,44,400,380]:[570,37,400,380]):
              [j?195:164, -5,472,448.4]
            ctx.drawImage(img,...crop,i*400,40+j*380,400,380)
          }
        }
        return canvas.toDataURL()
      })()`)
    }
    await capture('Comparison', `(async()=>{
      const c=document.createElement('canvas')
      c.width=1440;c.height=900
      const ctx=c.getContext('2d')
      ctx.fillStyle='#989495';ctx.fillRect(0,0,c.width,c.height)
      ctx.font='500 17px system-ui'
      for(const [row,label] of ['Current game · last approved','Earlier study','New sculpt'].entries()){
        ctx.fillStyle='#292628';ctx.fillRect(0,row*300,c.width,30)
        ctx.fillStyle='white';ctx.fillText(label,12,row*300+21)
        for(const [i,view] of ['side','quarter','rear','front'].entries()){
          const picture=new Image()
          picture.src=row===2 ? ['Profile','Quarter','Rear','Face'][i]+'.png'
            : '../wildlife/pnw/bear/bear-close-'+view+'-'+(row?'candidate':'original')+'.jpg'
          await picture.decode()
          const w=picture.width*270/picture.height
          ctx.drawImage(picture,i*360+(360-w)/2,row*300+30,w,270)
        }
      }
      return c.toDataURL()
    })()`)
  }
  await browser.evaluate(`document.querySelector("nav button:last-child").click()`)
  for(const action of ["Walk","Run","Drink","Forage"]) {
    await capture(action,`showBear("Profile");poseBear("${action}",.43);document.querySelector("canvas").toDataURL()`)
  }
  browser.assertHealthy()
} finally {
  await browser.close()
}
