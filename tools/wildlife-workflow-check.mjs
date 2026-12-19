// Exercise the planning tool in isolation, including seasonal and shared looks.
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {BufferGeometry,Float32BufferAttribute,Mesh} from '../vendor/three/three.module.js';
import {checkpoint,difference,summary} from './animal-cost.mjs';
import {neckProbe} from './wildlife-neck.mjs';
import {board} from './wildlife-board.mjs';
import {guide,status,prepare,queue,views,gaps,bindSession,budgetFlags} from './wildlife-workflow.mjs';

const root=mkdtempSync(join(tmpdir(),'wildlife-workflow-'));
let variants=0;
try {
  // A tetrahedron with one duplicated UV vertex and a simulated bad weight.
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute([0,0,0,1,0,0,0,1,0,0,0,1,0,0,0],3));
  geometry.setIndex([4,2,1,0,1,3,0,3,2,1,2,3]);
  const mesh=new Mesh(geometry);
  const probe=neckProbe(mesh,()=>true);
  assert.equal(probe.copies,1);
  assert.equal(probe.edges,6);
  probe.sample('rest',0);
  geometry.attributes.position.setX(1,2);
  probe.sample('bend',1);
  assert.equal(probe.worst.clip,'bend');
  assert.equal(probe.worst.ratio,2);
  geometry.attributes.position.setY(4,.001);
  assert.throws(()=>probe.sample('bend',2),/Split neck/);
  assert.throws(()=>neckProbe(mesh,()=>false),/Empty neck/);
  geometry.setIndex([0,1,2]);
  assert.throws(()=>neckProbe(mesh,()=>true),/Open or mismatched/);
  assert.throws(()=>board([{images:[{src:'a',crop:[0,0,-1,2]}]}]),/Invalid/);
  assert.throws(()=>board([{images:[{src:'a'}]},{images:[]}]),/matching/);
  assert.match(status('cougar',root),/run prep/);
  for(let step=1;step<=6;step++){
    const section=guide(String(step));
    assert.ok(section.startsWith('## '+step+'. ')&&!section.includes('\n## '));
  }
  assert.throws(()=>guide('7'),/guide/);
  bindSession(root,'first','cougar');
  bindSession(root,'first','cougar');
  assert.throws(()=>bindSession(root,'first','bobcat'),/fresh session/);
  bindSession(root,'second','bobcat');
  const ledger={};
  const usage=n=>({calls:n,input:10*n,output:5*n,cacheRead:100*n,total:115*n});
  assert.deepEqual(difference(usage(4),usage(1)),usage(3));
  assert.throws(()=>difference(usage(1),usage(4)),/reset/);
  checkpoint(ledger,'a','prep',usage(1));
  checkpoint(ledger,'a','studio',usage(4));
  checkpoint(ledger,'a','studio',usage(5));
  assert.deepEqual(checkpoint(ledger,'b','prep',usage(2)),usage(7));
  assert.match(summary(usage(1300)),/trim optional/);
  assert.match(summary(usage(2000)),/over target/);
  const looks=[{triangles:[100,500,900]},{triangles:[90,600,800]}];
  const budget={caps:[100,600,900],scenes:{
    normal:{visible:[1,1,0],limit:700},dense:{visible:[3,2,1],limit:2400},watch:{visible:[0,0,1],limit:900}
  }};
  assert.deepEqual(budgetFlags(budget,looks),[]);
  budget.scenes.dense.visible[1]++;
  budget.caps[2]=899;
  delete budget.scenes.normal;
  assert.deepEqual(budgetFlags(budget,looks),['close exceeds triangle cap','measure normal visibility and budget','dense over budget 3000 > 2400']);

  for(const {key} of queue){
    const dir=join(root,key);
    const before=await prepare(key,dir);
    variants+=before.variants.length;
    assert.equal(new Set(before.variants.map(v=>v.key)).size,before.variants.length);
    if(key==='elk'){
      const cow=before.variants.find(v=>v.key==='elk'),bull=before.variants.find(v=>v.key==='elk:male');
      assert.deepEqual(cow.triangles,[2770,3970,10570]);
      assert.deepEqual(bull.triangles,[3960,5270,13970]);
      const row={visible:[2,0,0],mix:{elk:[1,0,0]},limit:6730};
      const mixed={caps:cow.triangles,lookCaps:{[bull.key]:bull.triangles},scenes:{normal:row,dense:row,watch:row}};
      const totals={};
      assert.deepEqual(budgetFlags(mixed,[cow,bull],totals),[]);
      assert.deepEqual(totals.dense,{total:6730,limit:6730});
      row.limit--;
      assert.ok(budgetFlags(mixed,[cow,bull]).includes('dense over budget 6730 > 6729'));
      row.mix.elk[0]=3;
      assert.ok(budgetFlags(mixed,[cow,bull]).includes('watch mix exceeds visibility'));
      row.mix={absent:[1,0,0]};
      assert.ok(budgetFlags(mixed,[cow,bull]).includes('normal invalid mix for absent'));
    }
    assert.ok(before.variants.length && before.variants.every(v=>v.triangles.every(n=>Number.isInteger(n)&&n>0)),key);
    for(const view in views){
      const prompt=readFileSync(join(dir,view+'.md'),'utf8');
      assert.match(prompt,/from scratch/);
      assert.doesNotMatch(prompt,/Use the approved model/);
      assert.ok(prompt.includes(before.scientific)&&prompt.includes(views[view])&&!prompt.includes('[VIEW]'),key);
    }
    if(key==='cougar'){
      const file=join(dir,'review.json');
      const review=JSON.parse(readFileSync(file));
      const separate=join(root,'separate.json');
      writeFileSync(separate,JSON.stringify({revision:'other',next:'inspect portrait'}));
      assert.match(status(key,dir,separate),/Different revisions/);
      assert.match(status(key,dir),/0\/4 views/);
      writeFileSync(join(dir,'cost-history.json'),JSON.stringify(ledger));
      writeFileSync(join(dir,'measurement.json'),JSON.stringify({flags:['over']}));
      assert.match(status(key,dir),/105 fresh \/ 805 total/);
      assert.match(status(key,dir),/1 budget flag ·/);
      for(const test of ['newSculpt','faceViews','neckMotion','expression','walk','creep','rush','leap','feed'])assert.ok(test in review.checks);
      delete review.checks.walk;
      delete review.checks.neckMotion;
      review.checks.turn='evidence.txt';
      writeFileSync(join(dir,'evidence.txt'),'observations');
      writeFileSync(file,JSON.stringify(review));
      await prepare(key,dir);
      const missing=await gaps(key,dir);
      assert.ok(missing.includes('set far/usual/close caps'));
      assert.ok(missing.includes('neckMotion'));
      assert.ok(missing.includes('walk')&&!missing.includes('turn')&&missing.includes('side.png'));
      assert.deepEqual(JSON.parse(readFileSync(file)),review);
    }
  }
  console.log('Wildlife packets OK',queue.length,'species',variants,'looks');
}finally{rmSync(root,{recursive:true,force:true});}
