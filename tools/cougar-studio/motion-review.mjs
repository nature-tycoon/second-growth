import {openBrowser} from '../browser-session.mjs'
import {writeFileSync} from 'node:fs'
const path='tools/release-output/cougar-studio/'
const b=await openBrowser({width:720,height:450,label:'cougar-motion'})
try{
  await b.navigate('/'+path+'Cougar-Motion.html')
  await b.waitFor('!!window.poseCougar','motion',10000)
  await b.waitFor('Number(document.querySelector("aside input").value)>50','walking playback',5000)
  await b.evaluate('document.querySelector("aside button:nth-child(3)").click()')
  await b.waitFor('document.querySelector("aside .active").textContent==="Run" && Number(document.querySelector("aside input").value)>100','running playback',5000)
  await b.evaluate('document.querySelector("aside button:last-of-type").click()')
  await b.waitFor('document.querySelector("aside button:last-of-type").textContent==="Play"','pause',5000)
  const data=await b.evaluate(`(()=>{
    const c=document.createElement('canvas'), ctx=c.getContext('2d')
    c.width=1200;c.height=1000
    const poses=[['Walk',.14],['Walk',.43],['Stalk',.26],['Run',.08],['Run',.32],['Run',.61],['Drink',.5],['Eat',.42],['Leap',.15],['Leap',.49],['Leap',.74],['Stand',0]]
    poses.forEach(([name,t],i)=>{
      if(i===11)showCougar('Front')
      poseCougar(name,t)
      ctx.drawImage(document.querySelector('canvas'),400*(i%3),250*Math.floor(i/3),400,250)
    })
    return c.toDataURL()
  })()`)
  writeFileSync(path+'Motion.png',Buffer.from(data.split(',')[1],'base64'))
  b.assertHealthy()
}finally{console.log(b.errors.slice(0,2));await b.close()}
