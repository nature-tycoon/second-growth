// Run with nice -n 15. Isolated browser only. See docs/website-notes.md.
import { openBrowser, pause } from './browser-session.mjs';
import { writeFile, readFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { websiteFacts } from './website-discovery.mjs';
import { Game } from '../js/game.js';
import { encodeFarm } from '../js/share-file.js';

const dir = 'website/review-media/';
const manifest = dir + 'extras.json';
const entries = await readFile(manifest, 'utf8').then(JSON.parse).catch(() => ({}));
const revision = execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
async function save(file, bytes, source) {
  await writeFile(dir + file, bytes);
  entries[file] = { source, revision, sha256: createHash('sha256').update(bytes).digest('hex') };
  await writeFile(manifest, JSON.stringify(entries,null,2)+'\n');
  console.log(file, bytes.length);
}
const only = process.argv[2];
if (!only || only === 'farms') {
  await mkdir('website/examples',{recursive:true});
  for (const [id,name] of [['pnw','creek-later'],['weald','weald-rewild']]) {
    const g = new Game();
    if (!g.restoreSave(JSON.parse(await readFile('dist/website-capture-source/'+name+'.json','utf8'))) || g.map !== id) throw Error(name);
    console.log(id, g.dateString(),g.wildlife.agents.length);
    await writeFile('website/examples/'+id+'.sgfarm',await encodeFarm(g.saveData()));
  }
}
if (only === 'farms') process.exit(0);
const b = await openBrowser({label:'site-extras',width:1280,height:800,software:false});
const ev = b.evaluate;
try {
  if (!only || only === 'maps') {
    const maps = websiteFacts(await readFile('website/index.html','utf8')).maps;
    for (const {map} of maps) for (const phase of ['start','forest']) {
      await b.navigate('/tools/website-scenes.html?map='+map+'&study='+phase);
      await b.waitFor('window.websiteScene?.ready');
      const error = await ev('websiteScene.error');
      if (error) throw Error(error);
      const frame = await ev('websiteScene.frame');
      frame[2] = .79;
      const data = await ev('websiteScene.capture('+JSON.stringify(frame)+')');
      await save(map+'-'+phase+'.jpg',Buffer.from(data.split(',')[1],'base64'),{map,phase,frame});
    }
  }
  if (!only || only === 'creek') {
    await b.navigate('/tools/website-scenes.html?stage=before');
    await b.waitFor('window.websiteScene?.ready');
    const data = await ev(`(async()=>{
      const {ToolActions} = await import('/js/tool-actions.js');
      const {game:g, renderer:r, capture} = websiteScene;
      const stroke = new ToolActions(g).apply('demolish',[g.world.idx(54,75)],{random:g.rng});
      if (!stroke.count) throw Error('Culvert still in place');
      r.editDirty=true;
      return capture();
    })()`);
    await save('creek-open.jpg',Buffer.from(data.split(',')[1],'base64'),'Creek before save with the culvert removed through Demolish');
  }
  if (!only || only === 'opening') {
    await b.send('Page.enable');
    await b.send('Network.enable');
    await b.send('Network.setBlockedURLs',{urls:['*posthog.com*','*t.secondgrowth.earth*','*googletagmanager*']});
    await b.send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('second-growth-settings',JSON.stringify({analytics:false,autosave:false,music:false,nature:false,quality:'high',qualityChosen:true,dayCycle:false,v:2}))`});
    await b.navigate('/?intro=0');
    await b.waitFor('!!window.secondGrowth && !document.querySelector("#loading-screen:not(.done)") && !secondGrowth.renderer.fly');
    const shot = async () => (await b.send('Page.captureScreenshot',{format:'jpeg',quality:84})).data;
    const click = async label => {
      const button = `[...document.querySelectorAll('#toasts .toast-act')].find(x=>x.textContent.startsWith('${label}'))`;
      await b.waitFor('!!'+button,label,35000);
      await ev(button+'.click()');
    };
    await pause(500);
    await save('first-fence.jpg',Buffer.from(await shot(),'base64'),'First visit before opening the fence');
    const frames = [];
    for (let i=0;i<96;i++) {
      if (i===12) await click('Tear out the fence');
      frames.push(await shot());
      await pause(50);
    }
    await b.waitFor('secondGrowth.game.wildlife.agents.some(a=>a.key==="deer"&&!a.gate&&!a.leaving&&a.y>2)','deer arrive',30000);
    await save('first-deer.jpg',Buffer.from(await shot(),'base64'),'First visit after opening the fence');
    // Encode actual UI screenshots, including the game's own controls.
    await b.navigate('/__check-blank');
    await ev(`(async()=>{
      const {muxMp4}=await import('/tools/video-mux.mjs');
      const width=1280,height=800,fps=12,chunks=[];
      let description;
      const enc=new VideoEncoder({output(c,m){
        if(m.decoderConfig?.description)description=new Uint8Array(m.decoderConfig.description);
        const data=new Uint8Array(c.byteLength);c.copyTo(data);
        chunks.push({data,timestamp:c.timestamp,key:c.type==='key'});
      },error:e=>{throw e}});
      enc.configure({width,height,framerate:fps,codec:'avc1.640028',bitrate:2400000,avc:{format:'avc'}});
      window.addFrame=async(data,i)=>{
        const bitmap=await createImageBitmap(await (await fetch('data:image/jpeg;base64,'+data)).blob());
        const frame=new VideoFrame(bitmap,{timestamp:Math.round(i*1e6/fps)});
        enc.encode(frame,{keyFrame:i%24===0});frame.close();bitmap.close();
      };
      window.finish=async()=>{
        await enc.flush();enc.close();
        const file=muxMp4({width,height,fps,chunks,description});
        let s=''; for(let i=0;i<file.length;i+=32768)s+=String.fromCharCode(...file.subarray(i,i+32768));
        return btoa(s);
      };
    })()`);
    for(const [i,data] of frames.entries()) await ev(`addFrame('${data}',${i})`);
    await save('first-visit.mp4',Buffer.from(await ev('finish()'),'base64'),'First visit, fence tool and deer, 96 UI captures at 12 fps');
  }
} finally {await b.close();}
