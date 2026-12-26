// Production reservoir integration: node tools/hollis-water-check.mjs
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { World } from '../js/world.js';
import { HollisWater, tileWaterVolume, waterModel } from '../js/sim/hollis-water.js';
waterModel.enabled = true; // (on by default; a test may switch it off)
import { T, F } from '../js/config.js';
import { PLANT } from '../js/data/plants.js';
import { updatePlants, plantLimits } from '../js/sim/plants.js';
import { TOOLS } from '../js/tools.js';
import { Undo } from '../js/undo.js';
import { compactSave, saveChecksum, intact } from '../js/saves.js';
let checks = 0;
function check(name, fn) { fn(); checks++; console.log('PASS ' + name); }
const farm = () => { const g = new Game(); g.newGame(1987, 'free', 'standard', 'pnw'); g.autosave = false; return g; };
const rain = g => { g.weather = 'rain'; g.water.step(g); };
check('Triangle storage integrates only the submerged ground', () => {
  assert.equal(tileWaterVolume([0,0,0,0], .4), .4);
  assert.equal(tileWaterVolume([1,1,1,1], .4), 0);
  assert.ok(Math.abs(tileWaterVolume([0,1,1,0], .5) - .125) < 1e-12);
  assert.ok(Math.abs(tileWaterVolume([0,1,1,0], 2) - 1.5) < 1e-12);
});
check('Stock pond refills, overflows at its outlet, and draws down in summer', () => {
  const g = farm(), b = g.water.basins[0], initial = b.volume;
  assert.ok(b.cells.length < 150, 'pond retains its local basin');
  for(let k=0;k<20;k++) rain(g);
  assert.ok(b.volume > initial); assert.equal(b.volume,b.capacity); assert.ok(b.overflow > 0);
  const before=b.volume; g.day=50; g.weather='clear';
  for(let k=0;k<60;k++)g.water.step(g);
  assert.ok(b.volume < before*.4);
  assert.ok(b.cells.some(v=>g.world.terrain[v.i]===T.MUD), 'its shallow edges dry to mud');
  assert.ok(b.volume >= b.floor - 1e-9 && b.core.some(i=>g.world.terrain[i]===T.POND||g.world.terrain[i]===T.MARSH), 'its deep middle keeps water');
  for(let k=0;k<20;k++)rain(g);
  assert.ok(b.core.some(i=>g.world.terrain[i]===T.POND));
});
check('A dam fills connected uphill low ground without a circle or immediate clearing', () => {
  const g=farm(),w=g.world,site=w.idx(54,58),trees=w.tree.slice(),heights=w.vh.slice();
  g.wildlife.buildDam(site, 1); const b=g.water.basins.find(b=>b.kind==='dam');
  const ends=new Set(b.dam.flat()); for(let i=0;i<w.n;i++) if(!ends.has(i)) assert.equal(w.tree[i],trees[i],'no clearing beyond where the dam ends land (cut for the dam: beaver-dam-growth-check)');assert.deepEqual(w.vh,heights);
  assert.deepEqual(b.axis,[0,1]); const initial=b.volume;
  for(let k=0;k<10;k++)rain(g);
  assert.ok(b.volume>initial);assert.ok(b.cells.some(v=>g.water.base[v.i]!==T.CREEK&&w.waterDepth[v.i]>.04));
  assert.ok(b.cells.every(v=>Math.floor(v.i/w.w)<=58));
  for(const v of b.cells)assert.ok(v.threshold<=b.crest);
});
check('The reservoir budget has bounded loss and overflow', () => {
  const g=farm();g.wildlife.buildDam(g.world.idx(54,58), 1);
  for(let k=0;k<80;k++){
    g.day=k;g.weather=k%7<3?'rain':'clear';
    const before=g.water.basins.map(b=>b.volume);g.water.step(g);
    g.water.basins.forEach((b,i)=>{assert.ok(b.volume>=0&&b.volume<=b.capacity);assert.ok(Math.abs(before[i]+b.input-b.loss-b.overflow-b.volume)<1e-10);});
  }
});
check('A removed dam drains gradually and returns its underlying terrain', () => {
  const g=farm(),w=g.world,site=w.idx(54,58);g.wildlife.buildDam(site, 1);
  for(let k=0;k<8;k++)rain(g);
  const volume=g.water.basins.find(b=>b.kind==='dam').volume;
  w.feature[site]=0;g.refreshEnvironment();
  const b=g.water.basins.find(b=>b.kind==='receding');assert.equal(b.volume,volume);
  g.weather='clear';for(let k=0;k<80;k++)g.water.step(g);
  assert.ok(b.volume<volume*.01);
  for(const v of b.cells)if(g.water.base[v.i]!==T.CREEK)assert.equal(w.terrain[v.i],g.water.base[v.i]);
});
check('An isolated hollow behind a high sill stays dry', () => {
  const w=new World(9,9);w.vh.fill(3);w.terrain.fill(T.PASTURE);
  w.terrain[w.idx(4,4)]=T.POND;
  for(const [x,y]of[[4,4],[5,4],[4,5],[5,5]])w.setVert(x,y,0);
  for(const [x,y]of[[1,1],[2,1],[1,2],[2,2]])w.setVert(x,y,-1);
  const h=new HollisWater(w);assert.equal(w.waterManaged[w.idx(1,1)],0);
  assert.ok(h.basins[0].cells.every(v=>v.i!==w.idx(1,1)));
});
check('Terrain tools rebuild basin storage, and undo restores the basin', () => {
  const g=farm(),w=g.world,i=w.idx(93,37),undo=new Undo(g),tool=TOOLS.fill;
  const base=g.water.base.slice(),volume=g.water.basins[0].volume;
  undo.begin(tool);undo.touch(i);assert.equal(tool.apply(g,i),true);g.spend(tool.cost,tool.cat);g.refreshEnvironment();undo.end({count:1,cost:tool.cost});
  assert.equal(g.water.base[i],T.SOIL);
  assert.ok(undo.undo());assert.deepEqual(g.water.base,base);assert.ok(Math.abs(g.water.basins[0].volume-volume)<1e-10);
  const v=w.hv;assert.equal(TOOLS.lower.apply(g,w.idx(92,34)),true);g.refreshEnvironment();assert.ok(w.hv>v);assert.equal(g.water.hv,w.hv);
});
check('A pond dug into a hillside fills every tile, stays in its bank and lasts the summer', () => {
  // (Cole: "when you dig it the pond immediately empties out"; (19,6) slopes 1.4 levels over 3 tiles,
  // and (57,42) is one tile above a creek, where the water once ran out along the bank over 700 tiles)
  for (const [x0, y0, n] of [[19, 6, 3], [57, 42, 4]]) {
    const g=farm(),w=g.world,tiles=[];
    for(let dy=0;dy<n;dy++)for(let dx=0;dx<n;dx++)tiles.push(w.idx(x0+dx,y0+dy));
    for(const i of tiles)assert.equal(TOOLS.pond.apply(g,i),true);
    g.refreshEnvironment();
    assert.deepEqual(tiles.map(i=>w.terrain[i]),tiles.map(()=>T.POND),'every dug tile holds open water');
    const b=g.water.basins.find(b=>b.core.includes(tiles[0]));
    assert.ok(b.cells.length<=(n+2)*(n+2),`the water stays in the pond and its bank (${b.cells.length} tiles)`);
    g.day=50;g.weather='clear';for(let k=0;k<90;k++)g.water.step(g);
    assert.ok(tiles.every(i=>w.terrain[i]===T.POND||w.terrain[i]===T.MARSH),'a dry summer leaves it wet');
  }
});
check('Splitting or joining a pond does not duplicate its stored water', () => {
  const g=farm(),w=g.world,b=g.water.basins[0],before=b.volume;
  const strip=b.core.filter(i=>i%w.w===93);
  for(const i of strip)assert.equal(TOOLS.fill.apply(g,i),true);
  g.refreshEnvironment();const split=g.water.basins.filter(b=>b.kind==='pond');assert.equal(split.length,2);
  assert.ok(split.reduce((n,b)=>n+b.volume,0)<=before+1e-10);
  const sum=split.reduce((n,b)=>n+b.volume,0);
  for(const i of strip)assert.equal(TOOLS.pond.apply(g,i),true);
  g.refreshEnvironment();assert.equal(g.water.basins.filter(b=>b.kind==='pond').length,1);
  assert.ok(g.water.basins[0].volume<=sum+1e-10);
});
check('Standing water affects plant diagnostics and only sustained flooding makes snags', () => {
  const g=farm(),w=g.world;g.wildlife.buildDam(w.idx(54,58), 1);for(let k=0;k<8;k++)rain(g);g.refreshEnvironment();
  const b=g.water.basins.find(b=>b.kind==='dam'),i=b.cells.find(v=>g.water.base[v.i]!==T.CREEK&&w.waterDepth[v.i]>.15)?.i;
  assert.ok(i!=null);w.setPlant(i,PLANT.fir,1,1200);
  assert.ok(plantLimits(w,i,PLANT.fir).some(s=>s.includes('standing water')));
  assert.ok(w.moist[i]>.85);w.waterWetDays[i]=0;updatePlants(g);assert.equal(w.tree[i],PLANT.fir.id);
  // (it drowns over the following weeks, not on one day: drownOdds)
  let d=0;while(w.tree[i]&&d<120){w.waterWetDays[i]=30+d;updatePlants(g);d++;}assert.equal(w.tree[i],0,`still alive after ${d} flooded days`);assert.ok(w.feature[i]===F.SNAG||w.feature[i]===F.LOG,`left ${w.feature[i]}`); // (deadwood: a snag on 0.7 of the rolls, else a log, removeTree's SNAG_ODDS; which roll it gets moves with the map)
});
check('Binary and legacy saves preserve water, wet days, and future evolution', () => {
  const g=farm();g.wildlife.buildDam(g.world.idx(54,58), 1);for(let k=0;k<5;k++)rain(g);
  const saved=g.saveData(), checksum=saveChecksum(saved);assert.ok(intact({data:saved,checksum}));
  const r=new Game();assert.equal(r.restoreSave(compactSave(saved)),true);assert.deepEqual(r.water.serialize(),g.water.serialize());
  rain(g);rain(r);assert.deepEqual(r.water.serialize(),g.water.serialize());
  const legacy=structuredClone(saved);delete legacy.world.water;const l=new Game();assert.ok(l.restoreSave(legacy));assert.ok(l.water);assert.ok(l.water.basins.length>=2);
  const bad=structuredClone(saved);bad.world.water.basins[0].volume=-1;assert.throws(()=>new Game().restoreSave(bad),/reservoir/);
});
check('Sussex runs only its beaver ponds on the model: the ponds it was made with stay as they were', () => {
  const g=new Game();g.newGame(1987,'free','standard','weald');const w=g.world,was=w.terrain.slice();
  g.weather='clear';g.day=50;for(let k=0;k<90;k++)g.water.step(g);
  assert.equal(g.water.basins.length,0);assert.deepEqual(w.terrain,was);assert.ok(w.waterManaged.every(v=>!v));
  g.wildlife.buildDam(w.idx(66,70),1);for(let k=0;k<10;k++)rain(g);
  assert.deepEqual(g.water.basins.map(b=>b.kind),['dam']);
  const r=new Game();assert.equal(r.restoreSave(compactSave(g.saveData())),true);assert.deepEqual(r.water.serialize(),g.water.serialize());assert.deepEqual(r.world.terrain,w.terrain);
  // (a farm saved while the model briefly ran its ponds too, 0034: they go back to plain ponds)
  const old=structuredClone(g.saveData()),pond=was.indexOf(T.POND);old.world.water.basins.push({kind:'pond',site:pond,crest:1,axis:[0,1],volume:1});
  const o=new Game();assert.equal(o.restoreSave(old),true);assert.deepEqual(o.water.basins.map(b=>b.kind),['dam']);assert.equal(o.world.terrain[pond],T.POND);
});
check('Every other map has no reservoirs, and keeps its terrain and save schema', () => {
  for(const map of ['amazon','serengeti','atlanta','chinandega','sumatra','reef']){
    const g=new Game();g.newGame(1987,'free','standard',map);assert.equal(g.water,null);assert.equal(g.world.waterLevel,null);assert.equal(g.saveData().world.water,undefined);
  }
});
check('Switched off (?water=0), Hollis plays as before and saves made under the model load back to their ground', () => {
  const g=farm(),w=g.world;g.weather='clear';g.day=50;for(let k=0;k<60;k++)g.water.step(g);
  const base=g.water.base.slice(),data=g.saveData();assert.ok(data.world.water);
  assert.ok(base.some((t,i)=>t!==w.terrain[i]),'the summer drawdown changed the published terrain');
  waterModel.enabled=false;
  try{
    const off=new Game();off.newGame(1987,'free','standard','pnw');assert.equal(off.water,null);assert.equal(off.world.waterLevel,null);assert.equal(off.saveData().world.water,undefined);
    const back=new Game();assert.ok(back.restoreSave(structuredClone(data)));assert.equal(back.water,null);
    assert.ok(Array.from(back.world.terrain).every((t,i)=>t===base[i]),'ponds and wetlands return to their underlying ground');
  }finally{waterModel.enabled=true;}
});
check('A pond keeps its open water through a dry summer, and a year of weather changes few tiles (0034)', () => {
  // (it used to turn every pond tile to marsh each September and back each autumn: ~1,000 tile changes a month)
  const g=farm(),w=g.world,b=g.water.basins[0],pond=b.cells.filter(v=>w.terrain[v.i]===T.POND).map(v=>v.i);
  let prev=w.terrain.slice(),flips=0;
  for(let d=0;d<120;d++){g.day=d;g.weather=d%120<45&&d%4===0?'rain':'clear';g.water.step(g);for(let i=0;i<w.n;i++)if(w.terrain[i]!==prev[i])flips++;prev.set(w.terrain);
    if(d===80)assert.ok(pond.filter(i=>w.terrain[i]===T.POND).length>=pond.length*.6,'late summer: most of the pond is still pond');}
  assert.ok(flips<pond.length*2,`${flips} tile changes in a year`);
});
const g=farm();g.wildlife.buildDam(g.world.idx(54,58), 1);const start=performance.now();for(let k=0;k<120;k++)g.water.step(g);
console.log(`${checks} Hollis water checks passed. Water-only 120-day benchmark: ${(performance.now()-start).toFixed(1)} ms.`);
