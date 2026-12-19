// Exercise the planning tool in isolation, including seasonal and shared looks.
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {prepare,queue,views,gaps} from './wildlife-workflow.mjs';

const root=mkdtempSync(join(tmpdir(),'wildlife-workflow-'));
let variants=0;
try {
  for(const {key} of queue){
    const dir=join(root,key);
    const before=await prepare(key,dir);
    variants+=before.variants.length;
    assert.ok(before.variants.length && before.variants.every(v=>v.triangles.every(n=>Number.isInteger(n)&&n>0)),key);
    for(const view in views){
      const prompt=readFileSync(join(dir,view+'.md'),'utf8');
      assert.ok(prompt.includes(before.scientific)&&prompt.includes(views[view])&&!prompt.includes('[VIEW]'),key);
    }
    if(key==='cougar'){
      const file=join(dir,'review.json');
      const review=JSON.parse(readFileSync(file));
      for(const test of ['walk','creep','rush','leap','feed'])assert.ok(test in review.checks);
      delete review.checks.walk;
      review.checks.turn='evidence.txt';
      writeFileSync(join(dir,'evidence.txt'),'observations');
      writeFileSync(file,JSON.stringify(review));
      await prepare(key,dir);
      const missing=await gaps(key,dir);
      assert.ok(missing.includes('walk')&&!missing.includes('turn')&&missing.includes('side.png'));
      assert.deepEqual(JSON.parse(readFileSync(file)),review);
    }
  }
  console.log('Wildlife packets OK',queue.length,'species',variants,'looks');
}finally{rmSync(root,{recursive:true,force:true});}
