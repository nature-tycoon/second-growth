// The Cut hay tool in the real game on the Sussex Weald (sim/hay.js, decision 0062): it shows in the
// Remove panel, a July stroke through the game's own tool actions cuts the meadow and charges for it,
// and the cut tiles draw as stubble (shorter tufts, a straw-tinted ground) without errors.
// Screenshot: tools/release-output/hay-stubble.png
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { openBrowser, projectRoot } from './browser-session.mjs';

const out = join(projectRoot, 'tools/release-output');
await mkdir(out, { recursive: true });
const b = await openBrowser({ label: 'hay', width: 1100, height: 720 });
try {
  await b.send('Page.enable');
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `
    localStorage.setItem('second-growth-settings', JSON.stringify({analytics:false,autosave:false,music:false,nature:false,quality:'fast',shadows:false,fps:'30',v:2}));
    sessionStorage.setItem('second-growth-pending', JSON.stringify({map:'weald',mode:'free',difficulty:'standard'}));
  ` });
  await b.navigate('/');
  await b.waitFor('!!window.secondGrowth && document.getElementById("loading-screen").classList.contains("done")', 'Game boot');
  const r = await b.evaluate(`(async () => {
    const {game:g,ui,renderer}=window.secondGrowth;
    const {T,DAYS_PER_MONTH,DAYS_PER_YEAR}=await import('/js/config.js');
    const {stubble}=await import('/js/sim/hay.js');
    if(ui.modalOpen) ui.closeModal(); g.speed=0; g.autosave=false; g.money=1e6;
    g.day=Math.floor(g.day/DAYS_PER_YEAR+1)*DAYS_PER_YEAR+4*DAYS_PER_MONTH; // July
    const w=g.world, P=g.catalog.plant;
    // a 16x16 block of ley, its north half sown with the meadow mix; the west half is cut, so the four quarters
    // show cut and uncut ley and meadow side by side
    const ok=i=>w.ground[i]===P.ryegrass.id&&w.terrain[i]===T.PASTURE&&!w.shrub[i]&&!w.tree[i]&&w.struct[i]<0&&w.distWater[i]>3;
    let tiles=null,cx=0,cy=0;
    for(let y=6;y<w.h-22&&!tiles;y++)for(let x=6;x<w.w-22&&!tiles;x++){const t=[];for(let yy=0;yy<16;yy++)for(let xx=0;xx<16;xx++)t.push((y+yy)*w.w+x+xx);if(t.every(ok)){tiles=t;cx=x+8;cy=y+8;}}
    if(!tiles) throw Error('no open ley block');
    ui.actions.apply('mix_meadow', tiles.filter(i=>Math.floor(i/w.w)<cy)); // (the north half sown; west half cut)
    for(const i of tiles) w.groundG[i]=1;
    ui.openCategory('remove'); ui.renderToolPanel();
    const listed=ui.toolsFor('remove').some(t=>t.key==='hay') && ui.isOpen('hay');
    const card=[...document.querySelectorAll('.tool-card')].some(c=>c.textContent.includes('Cut hay'));
    const before=g.money;
    const cutTiles=tiles.filter(i=>(i%w.w)<cx); // the west half
    const s=ui.actions.apply('hay', cutTiles);
    renderer.fly=null; renderer.zoomGoal=null; renderer.followGlide=null;
    renderer.target.x=cx; renderer.target.z=cy; renderer.zoom=1.6; renderer.updateCamera();
    document.querySelectorAll('.toast,.notice').forEach(e=>e.remove());
    renderer.markTileDirty?.(cx,cy);
    renderer.terrain.updateSurface(g); renderer.floraPending=true;
    for(let k=0;k<30;k++){renderer.draw(g,ui.state,0.05);await new Promise(r=>setTimeout(r,80));}
    return {listed,card,count:s?.count,spent:before-g.money,cost:g.catalog.tools.hay.cost,cut:cutTiles.length,
      stub:cutTiles.every(i=>stubble(w,i,g.day)===1), short:cutTiles.every(i=>w.groundG[i]<=0.45), uncut:tiles.filter(i=>(i%w.w)>=cx).every(i=>w.groundG[i]===1)};
  })()`);
  assert.ok(r.listed && r.card, 'Cut hay shows in the Remove panel');
  assert.equal(r.count, r.cut, `every meadow tile in the stroke is cut (${r.count} of ${r.cut})`);
  assert.ok(Math.abs(r.spent - r.count * r.cost) < 1e-6, `charged ${r.spent} for ${r.count} tiles`);
  assert.ok(r.stub && r.short && r.uncut, 'cut tiles are short and stubbled, the rest untouched');
  await new Promise(res => setTimeout(res, 400));
  const { data } = await b.send('Page.captureScreenshot', { format: 'png' });
  await writeFile(join(out, 'hay-stubble.png'), Buffer.from(data, 'base64'));
  b.assertHealthy();
  console.log(`PASS hay: ${r.count} tiles cut for $${r.spent}, stubble drawn (tools/release-output/hay-stubble.png)`);
} finally { await b.close(); }
