// Capture the actual exported model and compare with the archived production and previous study.
import { openBrowser } from '../browser-session.mjs'
import {board} from '../wildlife-board.mjs'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const root = 'tools/release-output/elk-bull-studio/'
const browser = await openBrowser({width:800,height:500,label:'elk-bull-study'})
async function capture(name, script) {
  const data = await browser.evaluate(script)
  writeFileSync(root+name+'.png', Buffer.from(data.split(',')[1],'base64'))
}
try {
  await browser.navigate('/'+root+'Elk.html')
  await browser.waitFor('!!window.showElk','model',20000)
  for (const name of ['Profile','Quarter','Face','Rear','Front','Detail','Portrait']) {
    await capture(name, `showElk("${name}");document.querySelector("canvas").toDataURL()`)
  }
  await capture('Clay', `showElk("Face")
    document.querySelector("nav button:last-child").click()
    document.querySelector("canvas").toDataURL()`)
  const packet='tools/release-output/wildlife/pnw/elk/bull/'
  const angles=[['front','Face',305,171,470],['quarter','Portrait',935,120,310],['side','Detail',1064,112,310]]
  await capture('FaceReview',board([
    {label:'Reference',images:angles.map(([v,,x,y,w])=>({src:'../wildlife/pnw/elk/bull/'+v+'.png',crop:[x,y,w,w*.84]}))},
    {label:'Bull',images:angles.map(([,v])=>({src:v+'.png',crop:[138,0,524,440]}))}
  ],360,302))
  if(existsSync(packet+'elk-close-side-original.jpg')){
    await capture('Comparison', `(async()=>{
      const c=document.createElement('canvas')
      c.width=1440;c.height=900
      const ctx=c.getContext('2d')
      ctx.fillStyle='#989495';ctx.fillRect(0,0,c.width,c.height)
      ctx.font='500 17px system-ui'
      for(const [row,label] of ['Before','Last approved (same)','New sculpt'].entries()){
        ctx.fillStyle='#292628';ctx.fillRect(0,row*300,c.width,30)
        ctx.fillStyle='white';ctx.fillText(label,12,row*300+21)
        for(const [i,view] of ['side','quarter','rear','front'].entries()){
          const picture=new Image()
          picture.src=row===2 ? ['Profile','Quarter','Rear','Front'][i]+'.png'
            : '../wildlife/pnw/elk/bull/elk-close-'+view+'-'+'original'+'.jpg'
          await picture.decode()
          const w=picture.width*270/picture.height
          ctx.drawImage(picture,i*360,row*300+165-48600/w,360,97200/w)
        }
      }
      return c.toDataURL()
    })()`)
  }
  await browser.evaluate(`document.querySelector("nav button:last-child").click()`)
  for(const action of ["Walk","Run","Drink","Forage","Bugle"]) {
    await capture(action,`showElk("Profile");poseElk("${action}",.43);document.querySelector("canvas").toDataURL()`)
  }
  // Review the actual worst frame, even when it falls between the stock poses.
  const {Elk:{clip,phase}}=JSON.parse(readFileSync(root+'neck.json','utf8'))
  const poses=[['Rest','Stand',0],['Bend',clip,phase]]
  const neckColumns=[]
  for(const [label,action,t] of poses){
    const images=[]
    for(const material of ['Coat','Clay']){
      const file='Neck'+label+material
      await capture(file,`showElk("Quarter");poseElk(${JSON.stringify(action)},${t})
        document.querySelector("canvas").toDataURL()`)
      images.push({src:file+'.png'})
      await browser.evaluate('document.querySelector("nav button:last-child").click()')
    }
    neckColumns.push({label:label==='Rest'?'Rest':clip+' · '+Math.round(t*100)+'%',images})
  }
  await capture('NeckReview',board(neckColumns,480,300))
  const seasons=[]
  for(const [key,label] of [['bare','Cast'],['v1','Early velvet'],['v2','Growing velvet'],['v3','Full velvet'],['hard','Autumn']]){
    await browser.navigate('/'+root+(key==='hard'?'':key+'/')+'Elk.html')
    await browser.waitFor('!!window.showElk','seasonal model',20000)
    const images=[]
    for(const angle of ['Profile','Front']){
      const file=key+angle
      await capture(file,`showElk("${angle}");document.querySelector("canvas").toDataURL()`)
      images.push({src:file+'.png',crop:angle==='Front'?[245,26,310,270]:[343,26,310,270]})
    }
    seasons.push({label,images})
  }
  await capture('AntlerYear',board(seasons,285,248))
  browser.assertHealthy()
} finally {
  await browser.close()
}
