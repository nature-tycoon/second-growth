// Contact sheet of a clip, to check it: node tools/robin-studio/frames.mjs CLIP OUT.jpg [count=16] [from,to seconds]
import { openBrowser } from '../browser-session.mjs'; import { readFileSync, writeFileSync } from 'node:fs';
const [clip, out, count = '16', part = ''] = process.argv.slice(2), b = await openBrowser({ label: 'frames', software: false, width: 400, height: 300 });
try {
  const url = await b.evaluate(`(async () => { const v=document.createElement('video'); v.muted=true; v.src='data:video/${clip.endsWith('mp4') ? 'mp4' : 'webm'};base64,${readFileSync(clip).toString('base64')}'; await new Promise((y,n)=>{v.onloadeddata=y;v.onerror=()=>n(Error('clip will not play'));}); let d=v.duration; if(!isFinite(d)){ v.currentTime=1e5; await new Promise(y=>v.onseeked=y); d=v.currentTime; }
    const c=document.createElement('canvas'),n=${count}; c.width=1600; c.height=300*Math.ceil(n/4); const x=c.getContext('2d'); x.font='18px system-ui'; for(let i=0;i<n;i++){ const [A,B]=[${part}].length?[${part}]:[0,d], t=A+(B-A)*(i+.5)/n; v.currentTime=t; await new Promise(y=>v.onseeked=y); x.drawImage(v,i%4*400,(i/4|0)*300,400,300); x.fillText(t.toFixed(2)+' s',i%4*400+8,(i/4|0)*300+22); } return c.toDataURL('image/jpeg',.85); })()`);
  writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
} finally { await b.close(); }
