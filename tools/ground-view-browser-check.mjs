// Same frozen farm and camera, with and without ground selection. Optional
// GROUND_BENCH=1 times alternating synced draws on local hardware.
import assert from 'node:assert/strict';
import { openBrowser } from './browser-session.mjs';

const bench = process.env.GROUND_BENCH === '1';
const browser = await openBrowser({ label: 'ground-view', width: 844, height: 390, pixelRatio: 2, software: !bench });
try {
  await browser.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await browser.evaluate(`localStorage.setItem('second-growth-settings', JSON.stringify({ quality:'fast', qualityChosen:true, analytics:false, autosave:false, music:false, nature:false, v:2 }));
    sessionStorage.setItem('second-growth-pending',JSON.stringify({map:'pnw',mode:'free',runSeed:7}))`);
  await browser.navigate('/');
  await browser.waitFor('window.secondGrowth && !document.querySelector("#loading-screen:not(.done)")');
  await browser.evaluate(`(async () => {
    const {game,renderer:r,ui}=secondGrowth;
    const {releaseGame}=await import('/tools/release-fixtures.mjs');
    const fx=releaseGame('pnw','forest');
    game.restoreSave(fx.game.saveData());
    for (const f of ['tree','treeG','shrub','ground']) game.border[f].set(fx.game.border[f]);
    ui.afterNewGame(); game.speed=0;
    for(let d=0;d<${bench ? 360 : 0};d++){game.dailyTick(); for(let k=0;k<10;k++) game.wildlife.update(.1);}
    r.autoRes=false; r.setRes(1); r.valleyMist.force=0;
    r.draw(game,ui.state,0); r.centerOn(...fx.center);
  })()`, 300000);
  for (const zoom of [.7, 2, .25]) {
    const result = await browser.evaluate(`(() => {
      const {game,renderer:r,ui}=secondGrowth;
      r.fly=null; r.zoom=${zoom}; r.zoomGoal=null; r.updateCamera(); r.draw(game,ui.state,0);
      const mesh=r.terrain.mesh, g=mesh.geometry, select=mesh.onBeforeRender;
      const index=g.index, count=g.drawRange.count, full=g.attributes.position.count;
      const gl=r.gl.getContext(), w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
      function mode(cull) {
        mesh.onBeforeRender=cull?select:()=>{};
        g.setIndex(cull?index:null); g.setDrawRange(0,cull?count:full);
      }
      function draw(pixels) {
        r.gl.info.reset(); r.gl.render(r.scene,r.camera);
        gl.readPixels(0,0,pixels.length===4?1:w,pixels.length===4?1:h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      }
      const a=new Uint8Array(w*h*4), b=new Uint8Array(a.length);
      mode(false); draw(a); const before=r.gl.info.render.triangles;
      mode(true); draw(b); const after=r.gl.info.render.triangles;
      let diff=0;
      for(let i=0;i<a.length;i++) if(a[i]!==b[i]) diff++;
      const samples=[[],[]], px=new Uint8Array(4);
      for(let j=0;j<${bench ? 24 : 0};j++) for(const k of (j%2?[1,0]:[0,1])) {
        mode(k); draw(px);
        const t=performance.now();
        for(let i=0;i<5;i++) draw(px);
        samples[k].push((performance.now()-t)/5);
      }
      mode(true);
      return {zoom:r.zoom,w,h,full,count,before,after,diff,ms:samples.map(s=>s.sort((a,b)=>a-b)[s.length>>1])};
    })()`,120000);
    console.log(zoom, JSON.stringify(result));
    assert.equal(result.zoom, zoom);
    assert.equal(result.diff, 0);
    assert.ok(result.count > 0 && result.count <= result.full);
    assert.equal(result.before-result.after, (result.full-result.count)/3);
    if (zoom >= .7) assert.ok(result.count < result.full/2);
  }
  browser.assertHealthy();
} finally { await browser.close(); }
