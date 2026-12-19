// Capture the actual exported model and compare with the archived production and previous study.
import { openBrowser } from '../browser-session.mjs'
import {board} from '../wildlife-board.mjs'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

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
  const faceViews=[['front','Face',[570,37,400,380],[164,-5,472,448]],
                   ['quarter','Portrait',[948,44,400,380],[195,-5,472,448]],
                   ['side','Detail',[1080,32,440,418],[242,-5,520,494]]]
  const columns=[{label:'Reference',images:faceViews.map(([view,,crop])=>({
    src:'../wildlife/pnw/bear/'+view+'.png',crop
  }))}]
  for(const [label,folder] of [['Previous sculpt','pre-ears/'],['Candidate','']]){
    if(folder&&!existsSync(root+folder+'Face.png'))continue
    columns.push({label,images:faceViews.map(([,view,,crop])=>({src:folder+view+'.png',crop}))})
  }
  await capture('FaceReview',board(columns))
  if(existsSync(packet+'bear-close-side-original.jpg')){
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
  // Review the actual worst frame, even when it falls between the stock poses.
  const {Bear:{clip,phase}}=JSON.parse(readFileSync(root+'neck.json','utf8'))
  const poses=[['Rest','Stand',0],['Bend',clip,phase]]
  const neckColumns=[]
  for(const [label,action,t] of poses){
    const images=[]
    for(const material of ['Coat','Clay']){
      const file='Neck'+label+material
      await capture(file,`showBear("Quarter");poseBear(${JSON.stringify(action)},${t})
        document.querySelector("canvas").toDataURL()`)
      images.push({src:file+'.png'})
      await browser.evaluate('document.querySelector("nav button:last-child").click()')
    }
    neckColumns.push({label:label==='Rest'?'Rest':clip+' · '+Math.round(t*100)+'%',images})
  }
  await capture('NeckReview',board(neckColumns,480,300))
  browser.assertHealthy()
} finally {
  await browser.close()
}
