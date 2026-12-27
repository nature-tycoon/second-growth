// Exercise the planning tool in isolation, including seasonal and shared looks.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {realpathSync,mkdirSync,copyFileSync,mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {BufferGeometry,Float32BufferAttribute,Mesh} from '../vendor/three/three.module.js';
import {stageTotals,ledgerTotal,summary,runway} from './animal-cost.mjs';
import {librarySnapshot} from './wildlife-library.mjs';
import {neckProbe} from './wildlife-neck.mjs';
import {board} from './wildlife-board.mjs';
import {checkNeckReport,guide,status,prepare,queue,views,gaps,bindSession,budgetFlags,costRoot,batchPlan,runBatch,batchSummary,sculptFlags} from './wildlife-workflow.mjs';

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
  checkNeckReport({close:probe.worst});
  assert.throws(()=>checkNeckReport({}),/Empty neck report/);
  for(const scale of [1/12,21,NaN,undefined]){
    assert.throws(()=>checkNeckReport({close:{scale,clip:'drink',frame:47}}),/close drink frame 47/);
  }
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
  ledger.a={prep:usage(1),studio:usage(5)};
  ledger.b={prep:usage(2)};
  assert.deepEqual(ledgerTotal(ledger),usage(7));
  assert.match(summary(usage(1300)),/trim optional/);
  assert.match(summary(usage(2000)),/over target/);
  const lab=join(root,'tools/release-output/wildlife/pnw/beaver/lab');
  assert.equal(costRoot(lab,'beaver'),root);
  assert.equal(costRoot(join(lab,'../sculpt'),'beaver'),root);
  assert.equal(costRoot(lab,'elk'),lab);
  assert.equal(costRoot(root,'beaver'),root);
  // Simulate an isolated lab without touching the actual session or packet.
  const packets=join(root,'tools/release-output/wildlife/pnw');
  const home=join(root,'fake-codex');
  mkdirSync(lab,{recursive:true});
  mkdirSync(join(home,'sessions'),{recursive:true});
  for(const tool of ['agent-usage.mjs','codex-usage.mjs'])
    copyFileSync(new URL(tool,import.meta.url),join(root,'tools',tool));
  const probeBudget=(thread='fixture',cmd='budget',...args)=>spawnSync(process.execPath,[fileURLToPath(new URL('wildlife-workflow.mjs',import.meta.url)),cmd,'beaver',...args],
    {cwd:lab,env:{...process.env,CODEX_HOME:home,CODEX_THREAD_ID:thread},encoding:'utf8'});
  assert.equal(probeBudget().status,2);
  bindSession(packets,'fixture','beaver');
  assert.match(probeBudget().stderr,/start <tag>/);
  const costs=join(root,'tools/release-output/animals/cost');
  writeFileSync(join(costs,'fixture-start.json'),JSON.stringify(usage(1)));
  const sample=(n,cached,thread='fixture',parent)=>{
    const rows=[{type:'session_meta',payload:{id:thread,cwd:realpathSync(root),source:parent?{subagent:{thread_spawn:{parent_thread_id:parent}}}:null}},
      {timestamp:new Date().toISOString(),type:'event_msg',payload:{type:'token_count',
        info:{total_token_usage:{input_tokens:n,cached_input_tokens:cached,output_tokens:100}}}}];
    writeFileSync(join(home,'sessions/'+thread+'.jsonl'),rows.map(row=>JSON.stringify(row)).join('\n'));
    return probeBudget(thread);
  };
  const cost=mode=>spawnSync(process.execPath,[fileURLToPath(new URL('animal-cost.mjs',import.meta.url)),mode,'first'],
    {cwd:root,env:{...process.env,CODEX_HOME:home,CODEX_THREAD_ID:'delayed'},encoding:'utf8'});
  assert.match(cost('start').stderr,/counters pending/);
  assert.notEqual(cost('read').status,0);
  const task={type:'event_msg',payload:{type:'task_started'}};
  const counter=(input_tokens,cached_input_tokens,output_tokens)=>({timestamp:new Date().toISOString(),type:'event_msg',
    payload:{type:'token_count',info:{total_token_usage:{input_tokens,cached_input_tokens,output_tokens}}}});
  writeFileSync(join(home,'sessions/delayed.jsonl'),[
    {type:'session_meta',payload:{id:'delayed',cwd:realpathSync(root)}},task,counter(100,0,10),counter(100,0,10),
    task,counter(100,0,10),counter(230,100,20),counter(380,230,25)
  ].map(row=>JSON.stringify(row)).join('\n'));
  const turns=cost('turns');
  assert.equal(turns.status,0,turns.stderr);
  assert.match(turns.stdout,/Request 1 · 110 fresh \/ 110 total .*1 calls.*110\/110/);
  assert.match(turns.stdout,/Request 2 · 65 fresh \/ 295 total .*2 calls.*140\/155/);
  assert.match(cost('read').stdout,/Full thread · 175 fresh \/ 405 total/);
  const firstSample=sample(20000,19000);
  assert.equal(firstSample.status,0,firstSample.stderr);
  assert.match(firstSample.stdout,/1100 fresh \/ 20100 total/);
  const warning=sample(410000,400000);
  assert.equal(warning.status,2);
  assert.doesNotMatch(warning.stdout,/HANDOFF/);
  assert.match(warning.stdout,/trim optional/);
  assert.equal(JSON.parse(readFileSync(join(packets,'beaver/cost-history.json'))).fixture.budget.total,410100);
  const reserve=()=>probeBudget('fixture','reserve','context exhausted');
  assert.equal(reserve().status,0);
  assert.equal(reserve().status,1);
  // A late final response must appear even from an unbound audit session.
  const fixtureLog=join(home,'sessions/fixture.jsonl');
  writeFileSync(fixtureLog,readFileSync(fixtureLog,'utf8').replace('410000','420000'));
  assert.match(probeBudget('audit','usage').stdout,/20100 fresh \/ 420100 total/);
  bindSession(packets,'receiver','beaver');
  writeFileSync(join(costs,'receiver-start.json'),JSON.stringify(usage(1)));
  const resumed=sample(20000,19000,'receiver');
  assert.equal(resumed.status,2,resumed.stderr);
  assert.match(resumed.stdout,/440200 total/);
  assert.doesNotMatch(resumed.stdout,/HANDOFF/);
  const child='12345678-1111-2222-3333-123456789abc', shared=child.replace('1111','4444');
  sample(3000,2000,child,'receiver');
  sample(7000,2000,'other','unrelated');
  assert.match(probeBudget('audit','usage').stdout,/current · 3 sessions · 22300 fresh \/ 443300 total/);
  sample(5000,4000,shared);
  for(const id of [child,child,shared]){
    const result=probeBudget('fixture','include',id===child?'delegated':'shared',id);
    assert.equal(result.status,0,result.stderr);
    assert.match(result.stdout,/current · 3 sessions · 22300 fresh \/ 443300 total/);
  }
  const archive=join(packets,'beaver-legacy-01');
  mkdirSync(archive);
  writeFileSync(join(archive,'cost-history.json'),JSON.stringify({fixture:{prep:usage(1)}}));
  const report=probeBudget('audit','usage');
  assert.match(report.stdout,/current · 2 sessions · 2200 fresh \/ 23200 total/);
  assert.match(report.stdout,/archived · 1 session · 20100 fresh \/ 420100 total/);
  assert.match(report.stdout,/shared · 1 session · 1100 fresh \/ 5100 total/);
  assert.match(report.stdout,/23400 fresh \/ 448400 total/);
  rmSync(fixtureLog);
  const incomplete=probeBudget('audit','usage');
  assert.equal(incomplete.status,2);
  assert.match(incomplete.stderr,/Incomplete/);
  const early={input:15000,output:1981,total:293836};
  assert.equal(runway(early,{total:39000,fresh:3000}).calls,2);
  assert.equal(runway(early,{total:39000,fresh:3000}).trim,true);
  assert.equal(runway(usage(1),{total:23500,fresh:1000}).trim,false);
  assert.equal(runway({input:0,output:0,total:375000}).trim,true);
  assert.equal(runway({input:18000,output:750,total:20000}).trim,true);
  assert.equal(runway({input:0,output:0,total:180000},{total:100000,fresh:1}).trim,true);
  assert.equal(runway(usage(2000),{total:1000,fresh:1}).calls,0);
  const plan=batchPlan('beaver','baseline',root,'original');
  assert.deepEqual(plan.map(row=>row[0]),['pools','motion','shots','pilot']);
  assert.deepEqual(batchPlan('beaver','verify',root,'approved').at(-2).slice(2),['pnw:beaver','candidate','original','approved']);
  const checks=batchPlan('coho','verify',root);
  assert.deepEqual(checks.map(row=>row[0]),['pools','shots','headless']);
  const ran=[];
  assert.deepEqual(runBatch(checks,root,'verify',(_,args,{stdio})=>{
    ran.push(args[0]);
    writeFileSync(stdio[1],'long local report');
    return {status:ran.length===2?1:0};
  }),['shots-after.log']);
  assert.equal(ran.at(-1),'tools/check-release.mjs');
  assert.equal(readFileSync(join(root,'shots-after.log'),'utf8'),'long local report');
  assert.equal(batchPlan('beaver','verify',root,'original')[2][1],'ground-stride-browser-check');
  const pilotFile=join(root,'sample.json');
  writeFileSync(pilotFile,JSON.stringify({models:{close:{feet:[{leg:'FL',contacts:0,slip:null}]},
    detail:{feet:[{leg:'FR',contacts:115,slip:.01},{leg:'BR',contacts:121,slip:.03}]}}}));
  writeFileSync(join(root,'headless-after.log'),'PASS good-check.mjs (1s)\nFAIL animal-body-check.mjs\nFAIL body detail\n');
  const details=batchSummary(root,'verify',['headless-after.log'],pilotFile);
  assert.match(details,/NO CONTACT FL/);
  assert.match(details,/min contacts 115 · max slip 0.03%/);
  assert.match(details,/1 passed · 1 named failures animal-body-check.mjs/);
  assert.doesNotMatch(batchSummary(root,'verify',['pilot-after.log'],pilotFile),/contacts/);
  const looks=[{triangles:[100,500,900]},{triangles:[90,600,800]}];
  const proofDir=join(root,'proof');
  mkdirSync(proofDir);
  const reviewViews={faceViews:'face.png'};
  assert.match(sculptFlags(proofDir,reviewViews,looks)[0],/missing sculpt/);
  const proof={master:'master.ply',atlas:'coat.png',eyes:'iris and lids',muzzle:'inset nostrils',reduction:'close kept the rim',triangles:[100,600,900]};
  const saveProof=()=>writeFileSync(join(proofDir,'sculpt.json'),JSON.stringify(proof));
  saveProof();
  assert.equal(sculptFlags(proofDir,reviewViews,looks).length,3);
  writeFileSync(join(proofDir,'master.ply'),'ply\nformat ascii 1.0\nelement face 10000\nend_header\n');
  const png=Buffer.alloc(40);
  png.writeUInt32BE(0x89504e47);
  writeFileSync(join(proofDir,'coat.png'),png);
  writeFileSync(join(proofDir,'face.png'),png);
  assert.match(sculptFlags(proofDir,reviewViews,looks)[0],/compare/);
  png[32]=1;
  writeFileSync(join(proofDir,'face.png'),png);
  assert.deepEqual(sculptFlags(proofDir,reviewViews,looks),[]);
  writeFileSync(join(proofDir,'side.png'),png);
  proof.triangles[0]=99;
  proof.eyes='';
  saveProof();
  assert.equal(sculptFlags(proofDir,reviewViews,looks).length,3);
  // Never write to the real library during checks.
  const snapshot=(save=false)=>librarySnapshot(proofDir,{root,save});
  assert.throws(()=>snapshot(true),/Blender master/);
  const blend=join(proofDir,'master.blend');
  writeFileSync(blend,'wrong file format');
  assert.throws(()=>snapshot(true),/Invalid Blender/);
  writeFileSync(blend,'BLENDER-v400 first');
  assert.throws(()=>snapshot(),/Missing or damaged/);
  assert.throws(()=>librarySnapshot(proofDir,{root:proofDir,save:true}),/outside/);
  const first=snapshot(true);
  assert.equal(snapshot(true),first);
  const copy=join(root,'Second Growth Wildlife','proof',JSON.parse(readFileSync(first))['master.blend'],'master.blend');
  writeFileSync(blend,'BLENDER-v400 second');
  assert.throws(()=>snapshot(),/Missing or damaged/);
  assert.notEqual(snapshot(true),first);
  assert.equal(readFileSync(copy,'utf8'),'BLENDER-v400 first');
  writeFileSync(blend,readFileSync(copy));
  assert.equal(snapshot(),first);
  const motion=join(proofDir,'clay-drink.npy');
  writeFileSync(motion,'invalid');
  assert.throws(()=>snapshot(true),/motion lock/);
  writeFileSync(motion,Buffer.from('934e554d5059010000000000','hex'));
  assert.throws(()=>snapshot(),/Missing or damaged/);
  assert.notEqual(snapshot(true),first);
  assert.ok(JSON.parse(readFileSync(snapshot()))['clay-drink.npy']);
  writeFileSync(copy,'corrupt');
  assert.throws(()=>snapshot(true),/damaged/);
  proof.master='other.ply';
  saveProof();
  assert.throws(()=>snapshot(),/same-name/);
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
      assert.match(status(key,dir),/Refresh usage/);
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
  // A bird that only flies over (data/bird-passage.js) can have a packet, and stays out of the queue.
  assert.equal(queue.length,36);
  assert.ok(!queue.some(x=>x.key==='canada_goose'));
  const passage=await prepare('canada_goose',join(root,'canada_goose'));
  assert.ok(passage.variants.length===1&&passage.variants[0].triangles.every(n=>n>0));
  console.log('Wildlife packets OK',queue.length,'species',variants,'looks');
}finally{rmSync(root,{recursive:true,force:true});}

{
  const sample=n=>({calls:n,input:2*n,output:n,cacheRead:7*n,total:10*n});
  const totals=stageTotals({a:{'stage/0/motion':sample(1),'stage/1/debug':sample(3),
    'stage/2/motion':sample(6),full:sample(7)},b:{delegated:sample(2)}});
  assert.deepEqual([...totals],[['unclassified',sample(1)],['motion',sample(3)],
    ['debug',sample(3)],['delegated',sample(2)]]);
}
