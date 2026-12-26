import {openBrowser} from './browser-session.mjs';
import {writeFile,mkdir} from 'node:fs/promises';
const b=await openBrowser({label:'coyote',software:false});
try{
  await mkdir('../frames',{recursive:true});
  await b.navigate('/tools/coyote-motion.html?species=pnw:coyote&model=close&framing=fit');
  await b.waitFor('window.frameAt && document.body.dataset.ready==="1"','render');
  for(const [pose,angle,n] of [['walk','side',36],['run','side',36],['rear','rear',36],['sprint','quarter',36]]){
    for(let i=0;i<n;i++){
      const u=await b.evaluate('window.frameAt('+[2*Math.PI*i/n,JSON.stringify(pose==='rear'?'walk':pose==='sprint'?'run':pose),JSON.stringify(angle)].join(',')+')');
      await writeFile('../frames/'+pose+i+'.jpg',Buffer.from(u.split(',')[1],'base64'));
    }
  }
}finally{await b.close()}
