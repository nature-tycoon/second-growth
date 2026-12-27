// Local planning and evidence only. Never modify a species or approve a candidate.
import {librarySnapshot} from './wildlife-library.mjs';
import {measure,animalUsage,reportUsage} from './animal-cost.mjs';
import {createHash} from 'node:crypto';
import {register} from 'node:module';
import {existsSync, mkdirSync, readFileSync, writeFileSync, statSync, openSync, closeSync} from 'node:fs';
import {join, resolve, relative, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync,spawnSync} from 'node:child_process';
import {isDeepStrictEqual} from 'node:util';
import {createAnimals, drawLooks} from '../js/data/animals.js';
import pnw from '../js/data/animals-pnw.js';
import {PASSAGE_SPECIES} from '../js/data/bird-passage.js';
import {KIND_TRAITS, TRAIT_BOOLEANS, trait} from '../js/data/animal-kinds.js';
import {DAYS_PER_YEAR} from '../js/config.js';

const roster = new Map(createAnimals(pnw,'pnw').animals.map(d=>[d.key,d]));
// Group by possible shared work, never use these groups for gameplay dispatch.
const batches = {
  cats:'cougar bobcat', deer:'deer elk', canids:'coyote', bears:'bear',
  small:'vole rabbit squirrel raccoon', river:'beaver otter',
  perched:'robin thrush meadowlark wren jay crow', hunting:'hawk eagle owl',
  ducks:'mallard woodduck', specialists:'woodpecker heron kingfisher dipper hummingbird bat',
  salmonids:'cutthroat coho', frogs:'treefrog redlegged', other:'newt turtle gartersnake'
};
export const queue = Object.entries(batches).flatMap(([batch,keys])=>keys.split(' ').map(key=>({batch,key})));
if(!isDeepStrictEqual(new Set(queue.map(x=>x.key)),new Set(roster.keys()))||queue.length!==roster.size)
  throw Error('PNW roster changed. Assign each current species once in batches.');
// Birds that only fly over (data/bird-passage.js) can have a packet too. They stay out of the queue and its count.
for(const d of Object.values(PASSAGE_SPECIES))if(!roster.has(d.key))roster.set(d.key,d);
const focus = {
  cougar:'Preserve long tail, cream muzzle and chin, soft brow and rounded paws.',
  bear:'Round ear rims and full cheeks, a pale muzzle with a relaxed mouth and softly shaded eyes.',
  bobcat:'Short bobbed tail, cheek ruff, dark ear tips, high rump and distinctive spotting.',
  deer:'Check black tail, ear length and coat. Lock the reference sex and seasonal antler stage.',
  elk:'Keep heavy neck, pale rump, long legs and the correct rack for sex and season.',
  bat:'Preserve membrane attachments and long finger supports. Use a level gliding pose.',
  hummingbird:'Keep needle bill and compact body. Lock wing phase across views.',
  heron:'Preserve neck folds, backward hock, long toes and spear bill.',
  woodpecker:'Preserve crest, bill and stiff bracing tail.',
  kingfisher:'Preserve bill mass, crest and sex-specific breast banding.',
  dipper:'Preserve compact body, short tail and stout legs.',
  coho:'Specify life stage and season. Keep spots, fin spacing and tail shape distinct from trout.',
  cutthroat:'Preserve throat markings, spot distribution and fin positions.'
};
export const views = {
  side:'True orthographic profile, nose toward image right. This is the master for all other views.',
  rear:'Rear three-quarter, 45 degrees from directly behind on the same visible side. Show hind volume.',
  quarter:'Front three-quarter, 45 degrees from straight ahead on the same visible side. Show facial depth.',
  front:'True orthographic front along the body axis. Show symmetry, stance and width.'
};
const read = file=>readFileSync(file,'utf8');
const json = data=>JSON.stringify(data,null,2)+'\n';
const template = read(new URL('../docs/wildlife-art.md',import.meta.url));
export function prompt(d,view){
  return template.replaceAll('[SPECIES]',d.name+' ('+d.sci+')')
    .replace('[IDENTITY]',focus[d.key]||'Preserve field marks, proportions and appendages distinguishing this species from its nearest local lookalike.')
    .replace('[VIEW]',views[view]);
}
const traits = new Set([...TRAIT_BOOLEANS.split(' '),...Object.values(KIND_TRAITS).flatMap(Object.keys),'drinkPose','climb','flightBout','nestType']);
const metadata = d=>({
  species:d.name,scientific:d.sci,kind:d.sprite.kind,move:d.move,speed:d.speed,max:d.max,
  prey:d.prey,challengePrey:d.challengePrey,damBuilder:d.damBuilder,behavior:d.behavior,traits:Object.fromEntries([...traits].sort().map(k=>[k,trait(d,k)]).filter(([,v])=>v!=null)),
  sprite:d.sprite
});
let renderer;
async function inventory(d){
  if(!renderer){
    register('./three-loader.mjs',import.meta.url);
    renderer={Scene:(await import('three')).Scene,...await import('../js/render3d/fauna.js'),...await import('../js/render3d/animals/animal-lod.js')};
  }
  const {Fauna,Scene,triangleCount}=renderer;
  const looks=new Set(drawLooks(d));
  if(d.sprite.male?.antlers||d.sprite.winterCoat)
    for(let day=0;day<DAYS_PER_YEAR;day+=10)for(const look of drawLooks(d,day))looks.add(look);
  const variants=[];
  for(const look of looks){
    // Ask the same pool as the game. Some looks ship a fitted distant mesh.
    const pool=new Fauna(new Scene()).pool(look);
    const levels=[pool.distant(),pool,pool.closeUp()];
    const {geo,motion}=pool;
    variants.push({key:look.key,triangles:levels.map(p=>triangleCount(p.geo)),
      channels:Object.keys(motion).filter(k=>motion[k]).sort(),
      attributes:Object.keys(geo.attributes).filter(k=>!geo.attributes[k].isInstancedBufferAttribute).sort(),
      parts:[...new Set(geo.attributes.aPart.array)].sort((a,b)=>a-b)});
    for(const p of levels)p.mesh.dispose();
    for(const mat of new Set(levels.map(p=>p.mat)))mat.dispose();
    for(const g of new Set(levels.map(p=>p.geo)))g.dispose();
  }
  return JSON.parse(json({...metadata(d),variants}));
}
const base='tools/release-output/wildlife/pnw';
const stages=['references','baseline','shape','motion','game','review','approved'];
const evidence=['identity','silhouette','faceAndSeams','newSculpt','faceViews','expression','neckMotion','variants','transitions','contact','game','performance','regression'];
// A lead for the state audit, not an assertion that every possible state is reachable.
function required(b){
  const modes={ground:'walk,run',tree:'ground,climb',semi:'land,swim,entry-exit',swim:'swim,turn',fly:'flight,turn'};
  const tests=new Set([...evidence,'idle','turn','stateAudit','motionChannels',...modes[b.move].split(',')]);
  for(const [k,v] of Object.entries(b.traits))if(v)tests.add(k);
  const behavior=b.behavior||{}; // (a bird that only flies over has none)
  if(b.prey?.length||b.challengePrey?.length){
    tests.add('hunt.'+behavior.hunt);
    tests.add('feed');
    if(behavior.hunt==='stalk')for(const phase of ['creep','rush','leap','land'])tests.add(phase);
  }
  for(const name of ['climb','fishing','combat','dormancy','plays'])if(behavior[name])tests.add(name);
  if(behavior.forage?.length)tests.add('forage');
  if(b.damBuilder)tests.add('build');
  if(b.move==='fly'&&!b.traits.alwaysFlying)for(const phase of ['takeoff','land'])tests.add(phase);
  if(b.move==='swim')tests.add('depth');
  return [...tests];
}
// The thread binding is local, separate from the species handoff so a new
// thread may resume the same animal without bringing the old context along.
export function bindSession(root,thread,key){
  if(!thread)return;
  const dir=join(root,'.sessions');
  mkdirSync(dir,{recursive:true});
  const file=join(dir,createHash('sha256').update(thread).digest('hex'));
  if(!existsSync(file))writeFileSync(file,key,{flag:'wx'});
  if(read(file)!==key)throw Error('This session belongs to '+read(file)+'. Start a fresh session for '+key+'.');
}

// A packet-local lab has a copy of the code, but the Codex session and
// its usage log belong to the checkout that prepared the references.
export function costRoot(cwd,key){
  const root=resolve(cwd,...join(base,key,'lab').split(sep).map(()=>'..'));
  return ['lab','sculpt'].some(folder=>resolve(cwd)===join(root,base,key,folder)) ? root : resolve(cwd);
}

function recordCost(key,phase){
  const thread=process.env.CODEX_THREAD_ID;
  if(!thread)return;
  const root=costRoot(process.cwd(),key), packets=join(root,base);
  const file=join(packets,'.sessions',createHash('sha256').update(thread).digest('hex'));
  // A delayed usage log must not hide the outcome of a required check.
  try{
    if(!existsSync(file)||read(file)!==key)throw Error('Run prep '+key+' from the original checkout for this session');
    return measure(thread,'read','auto',join(packets,key),phase,root);
  }catch(e){console.warn('Cost unavailable · '+e.message.split('\n')[0]);}
}

// Run the repeated part of guides 3 and 6 without sending logs through chat.
// Callers select the pilot explicitly because movement alone cannot identify a quadruped.
export function batchPlan(key,stage,dir,pilot){
  if(!['baseline','verify'].includes(stage))throw Error('Use baseline or verify');
  const before=stage==='baseline', tag=before?'original':'candidate';
  const plan=[
    ['pools','perf-guard-check','pnw','--wildlife='+key],
    // The verification suite already includes motion-sweep.
    ...(before?[['motion','motion-sweep-check']]:[]),
    ['shots','animal-shots','pnw:'+key,dir,tag],
  ];
  if(pilot && !before)plan.push(['stride','ground-stride-browser-check']);
  if(pilot)plan.push(['pilot','animal-pilot','pnw:'+key,tag,...(before?[]:['original',pilot])]);
  if(!before)plan.push(['headless','check-release','--headless']);
  return plan;
}

export function runBatch(plan,dir,stage,run=spawnSync){
  const failed=[];
  for(const [name,tool,...args] of plan){
    const log=name+'-'+(stage==='baseline'?'before':'after')+'.log';
    const fd=openSync(join(dir,log),'w');
    try{
      const result=run(process.execPath,['tools/'+tool+'.mjs',...args],{stdio:['ignore',fd,fd]});
      if(result.error||result.status!==0)failed.push(log);
    }finally{closeSync(fd);}
  }
  return failed;
}

// Keep diagnostic output bounded even when the release suite is noisy.
export function batchSummary(dir,stage,failed,pilotFile){
  const lines=[];
  if(pilotFile && !failed.some(name=>name.startsWith('pilot-'))){
    const {models}=JSON.parse(read(pilotFile));
    for(const name of ['close','detail']){
      const feet=models[name].feet;
      const slip=feet.map(f=>f.slip).filter(Number.isFinite);
      const missing=feet.filter(f=>!f.contacts).map(f=>f.leg);
      lines.push(name+' · min contacts '+Math.min(...feet.map(f=>f.contacts))+
        ' · max slip '+(slip.length?Math.max(...slip)+'%':'unknown')+
        (missing.length?' · NO CONTACT '+missing.join('/'):''));
    }
  }
  if(stage==='verify'){
    const file=join(dir,'headless-after.log');
    const log=read(file);
    const names=[...log.matchAll(/^FAIL ([-\w.]+\.mjs)\b/gm)].map(m=>m[1]);
    const passed=log.match(/^PASS [-\w.]+\.mjs\b/gm)?.length||0;
    lines.push('Headless · '+passed+' passed · '+names.length+' named failures '+names.slice(0,6).join(', '));
  }
  return lines.join('\n');
}

const scenarios=['normal','dense','watch'];
const peak=looks=>[0,1,2].map(j=>Math.max(...looks.map(v=>v.triangles[j])));
export function budgetFlags(budget,looks,totals={}){
  const flags=[],worst=peak(looks);
  const valid=(a,min)=>Array.isArray(a)&&a.length===3&&a.every(n=>Number.isSafeInteger(n)&&n>=min);
  if(!valid(budget.caps,1))flags.push('set far/usual/close caps');
  else for(const look of looks){
    const caps=Object.hasOwn(budget.lookCaps||{},look.key)?budget.lookCaps[look.key]:budget.caps;
    if(!valid(caps,1)){flags.push('invalid caps for '+look.key);continue;}
    look.triangles.forEach((n,j)=>{
      if(n>caps[j])flags.push((look.key?look.key+' ':'')+['far','usual','close'][j]+' exceeds triangle cap');
    });
  }
  const byKey=new Map(looks.map(v=>[v.key,v.triangles]));
  for(const key of Object.keys(budget.lookCaps||{}))if(!byKey.has(key))flags.push('unknown look '+key);
  const rows=budget.scenes||{};
  for(const name of new Set([...scenarios,...Object.keys(rows)])){
    const {visible,limit,mix}=rows[name]||{};
    if(!valid(visible,0)||!visible.some(Boolean)||!Number.isSafeInteger(limit)||limit<=0){
      flags.push('measure '+name+' visibility and budget');
      continue;
    }
    if(mix!=null&&(typeof mix!=='object'||Array.isArray(mix))){flags.push(name+' invalid mix');continue;}
    const remaining=visible.slice();
    let total=0,invalid=false;
    for(const [key,counts] of Object.entries(mix||{})){
      if(!byKey.has(key)||!valid(counts,0)){flags.push(name+' invalid mix for '+key);invalid=true;continue;}
      counts.forEach((n,j)=>{remaining[j]-=n;total+=n*byKey.get(key)[j];});
    }
    if(invalid)continue;
    if(remaining.some(n=>n<0)){flags.push(name+' mix exceeds visibility');continue;}
    // Unknown individuals still cost the most expensive look at each level.
    total+=remaining.reduce((sum,n,j)=>sum+n*worst[j],0);
    totals[name]={total,limit};
    if(total>limit)flags.push(name+' over budget '+total+' > '+limit);
  }
  return [...new Set(flags)];
}

export async function prepare(key,dir){
  const d=roster.get(key);
  if(!d)throw Error('Unknown PNW key. Use list.');
  mkdirSync(dir,{recursive:true});
  const put=(name,data)=>{const p=join(dir,name);if(!existsSync(p))writeFileSync(p,data,{flag:'wx'});};
  for(const v in views)put(v+'.md',prompt(d,v));
  const file=join(dir,'before.json');
  if(!existsSync(file))put('before.json',json({commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),...await inventory(d)}));
  const before=JSON.parse(read(file));
  put('budget.json',json({baselinePeak:peak(before.variants),caps:[null,null,null],
    scenes:Object.fromEntries(scenarios.map(name=>[name,{visible:[null,null,null],limit:null}]))}));
  put('review.json',json({checks:Object.fromEntries(required(before).map(k=>[k,''])),extra:{}}));
  put('sculpt.json',json({master:'',atlas:'',eyes:'',muzzle:'',reduction:'',triangles:[]}));
  put('handoff.json',json({stage:stages[0],revision:before.commit,reuse:[],open:[],next:'Check identity and reference images',cost:{}}));
  return before;
}
// Presence checks cannot judge likeness. Require the source and the close
// render as independent evidence, then leave the visual decision to Cole.
export function sculptFlags(dir,checks,looks){
  const file=join(dir,'sculpt.json');
  if(!existsSync(file))return ['missing sculpt.json · guide 4'];
  let proof;
  try{proof=JSON.parse(read(file));}catch{return ['invalid sculpt.json'];}
  const flags=[];
  const artifact=name=>{
    if(typeof name!=='string'||!name)return null;
    const path=resolve(dir,name);
    if(relative(resolve(dir),path).startsWith('..')||!existsSync(path)||!statSync(path).isFile())return null;
    return readFileSync(path);
  };
  const image=data=>data?.length>32&&(data.readUInt32BE(0)===0x89504e47||data.readUInt16BE(0)===0xffd8);
  const master=artifact(proof?.master);
  const header=master?.subarray(0,4096).toString('ascii');
  const faces=Number(header?.match(/^element face (\d+)/m)?.[1]);
  const peakClose=Math.max(...looks.map(l=>l.triangles[2]));
  if(!header?.startsWith('ply')||!header.includes('end_header')||!(faces>peakClose))
    flags.push('provide the high-resolution master PLY before reduction');
  const atlas=artifact(proof?.atlas), board=artifact(checks.faceViews);
  if(!image(atlas))flags.push('missing baked close coat atlas');
  if(!image(board)||board.equals(atlas||Buffer.alloc(0)))flags.push('compare reference, clay and baked face renders');
  for(const view of Object.keys(views)){
    const source=artifact(view+'.png');
    if(source&&(atlas?.equals(source)||board?.equals(source)))flags.push('raw reference used as coat or face board');
  }
  for(const item of ['eyes','muzzle','reduction']){
    if(typeof proof?.[item]!=='string'||!proof[item].trim())flags.push('record '+item+' findings in sculpt.json');
  }
  if(!isDeepStrictEqual(proof?.triangles,peak(looks)))flags.push('verify sculpt LOD counts against current pools');
  return flags;
}

export async function gaps(key,dir){
  const {commit,...before}=JSON.parse(read(join(dir,'before.json')));
  const now=await inventory(roster.get(key)),missing=[];
  for(const field of Object.keys(before))if(field!=='variants'&&!isDeepStrictEqual(before[field],now[field]))missing.push('inspect '+field+' change');
  if(before.variants.length!==now.variants.length)missing.push('look count changed');
  before.variants.forEach((v,i)=>{
    const next=v.key?now.variants.find(look=>look.key===v.key):now.variants[i];
    if(!next){missing.push('missing look '+(v.key||i));return;}
    for(const k of ['attributes','channels','parts'])for(const id of v[k])if(!next[k].includes(id))missing.push('look '+i+' lost '+k+' '+id);
    if(next.triangles.some((n,j)=>n>v.triangles[j]))missing.push('look '+i+' increased triangles, profile');
  });
  const budget=join(dir,'budget.json');
  if(!existsSync(budget))missing.push('rerun prep for budget.json');
  else missing.push(...budgetFlags(JSON.parse(read(budget)),now.variants));
  const report=JSON.parse(read(join(dir,'review.json')));
  const refs=new Set();
  for(const v in views){
    const file=join(dir,v+'.png');
    const data=existsSync(file)?readFileSync(file):null;
    if(!data||data.length<33||data.readUInt32BE(0)!==0x89504e47)missing.push(v+'.png');
    else {
      const digest=createHash('sha256').update(data).digest('hex');
      if(refs.has(digest))missing.push('duplicate view '+v);
      refs.add(digest);
    }
  }
  const checks={...report.extra,...report.checks};
  try{librarySnapshot(dir);}catch(error){missing.push(error.message);}
  missing.push(...sculptFlags(dir,checks,now.variants));
  for(const test of new Set([...required(before),...Object.keys(checks)])){
    const path=checks[test];
    const file=typeof path==='string'&&resolve(dir,path);
    if(!file||relative(resolve(dir),file).startsWith('..')||!existsSync(file)||!statSync(file).isFile()||!statSync(file).size)missing.push(test);
  }
  return missing;
}
// Read the small packet headers only. No renderer, roster builds or full transcripts.
export function status(key,dir,studioFile){
  const load=(name,fallback)=>existsSync(join(dir,name))?JSON.parse(read(join(dir,name))):fallback;
  const handoff=load('handoff.json',{}), before=load('before.json',null);
  if(!before)return key+' · run prep';
  const review=load('review.json',{}), budget=load('budget.json',{});
  const history=load('cost-history.json',null), last=load('measurement.json',null);
  const missing=required(before).filter(k=>!review.checks?.[k]&&!review.extra?.[k]);
  const refs=Object.keys(views).filter(v=>existsSync(join(dir,v+'.png')));
  const short=value=>String(value||'').replace(/\s+/g,' ').slice(0,180);
  const studio=studioFile&&existsSync(studioFile)?JSON.parse(read(studioFile)):null;
  const separate=studio&&studio.revision!==handoff.revision;
  return [
    ...(separate?['Separate studio · '+short(studio.revision).slice(0,12)+' · '+short(studio.next),
      'Different revisions. Keep evidence separate. Packet below:']:[]),
    key+' · '+short(handoff.stage)+' · '+short(handoff.revision).slice(0,12)+' · '+refs.length+'/4 views · caps '+(budget.caps||[]).map(v=>v??'?').join('/'),
    ...(history?['Refresh usage · node tools/wildlife-workflow.mjs usage '+key]:[]),
    ...(last?['Last measurement · '+last.flags.length+' budget flag'+(last.flags.length===1?'':'s')+' · rerun measure after changes']:[]),
    'Unlinked evidence '+missing.length+(missing.length?' · '+missing.slice(0,6).join(', '):' · run check to validate'),
    'Open · '+short(handoff.open?.join(' / ')||'none recorded'),
    'Next · '+short(handoff.next||'read handoff.json')
  ].join('\n');
}
// Stop gross folds before rendering. Individual studios can impose a tighter
// range after inspecting the fitted motion. A pass still needs a visual review.
export function checkNeckReport(report){
  if(!report || !Object.keys(report).length)throw Error('Empty neck report');
  for(const [lod,n] of Object.entries(report)){
    if(!Number.isFinite(n?.scale)||n.scale<1/8||n.scale>8)
      throw Error('Inspect neck deformation at '+lod+' '+n?.clip+' frame '+n?.frame+' (edge scale '+n?.scale+')');
  }
}

// Run the species' own checks and renders. Never build or install a model here.
function studio(key){
  const tools=join('tools',key+'-studio'), out=join('tools/release-output',key+'-studio');
  const scripts=['check.mjs','review.mjs'].map(name=>join(tools,name));
  for(const file of scripts)if(!existsSync(file))throw Error('Missing '+file+'. Check the species build instructions in docs/wildlife-workflow.md before creating studio scripts.');
  mkdirSync(out,{recursive:true});
  for(const [i,script] of scripts.entries()){
    const log=join(out,i?'studio-render.log':'studio-check.log');
    const start=Date.now();
    const fd=openSync(log,'w');
    try{
      const result=spawnSync(process.execPath,[script],{stdio:['ignore',fd,fd]});
      if(result.error||result.status!==0)throw Error('Failed '+script+' · see '+log);
    }finally{closeSync(fd);}
    const files=i?['FaceReview.png','NeckReview.png']:['neck.json'];
    for(const file of files){
      const path=join(out,file);
      if(!existsSync(path)||!statSync(path).size||statSync(path).mtimeMs<start)
        throw Error('Missing studio output '+path);
    }
    if(!i)checkNeckReport(JSON.parse(read(join(out,'neck.json'))));
  }
  console.log(out+' · inspect FaceReview.png and NeckReview.png');
  for(const [lod,n] of Object.entries(JSON.parse(read(join(out,'neck.json'))))){
    console.log(lod,n.clip,'frame',n.frame,'edge scale',n.scale.toFixed(3));
  }
}
// Read just the relevant numbered runbook section, without a second summary to maintain.
export function guide(step){
  const sections=read(new URL('../docs/wildlife-workflow.md',import.meta.url)).split(/(?=^## [0-9]+\. )/m);
  if(!/^[1-6]$/.test(step)||!sections[step]?.startsWith('## '+step+'. '))throw Error('Use guide 1–6');
  return sections[step].trim();
}
async function main(){
  const [cmd,key]=process.argv.slice(2);
  if(cmd==='guide')return console.log(guide(key));
  if(!cmd||cmd==='list'){
    for(const [group,keys] of Object.entries(batches)){
      console.log(group,keys.split(' ').map(k=>{
        const file=join(base,k,'handoff.json');
        if(!existsSync(file))return k;
        const {stage}=JSON.parse(read(file));
        return k+'['+(stages.includes(stage)?stage:'unknown')+']';
      }).join(' '));
    }
    console.log(queue.length+' species. Local stages from handoff.json.');return;
  }
  if(cmd==='backup'&&key){
    const packet=roster.has(key)?join(base,key):resolve(key);
    console.log('Verified wildlife snapshot',librarySnapshot(packet,{save:true,requireMaster:false}));
    return;
  }
  if(!roster.has(key)||!['stage','usage','include','reserve','prep','status','measure','studio','check','budget','baseline','verify'].includes(cmd))throw Error('Use list | guide 1–6 | stage <key> <name> | usage <key> | include <key> delegated|shared <id> | reserve <key> <reason> | prep <key> | budget <key> | baseline|verify <key> [--pilot=original] | status <key> | measure <key> | backup <key-or-packet-folder> | studio <key> | check <key>');
  const dir=join(base,key);
  if(['stage','usage','include','reserve'].includes(cmd)){
    const root=costRoot(process.cwd(),key), packet=join(root,dir);
    if(cmd==='usage'){
      process.exitCode=reportUsage(root,packet);
      return;
    }
    const thread=process.env.CODEX_THREAD_ID;
    const binding=join(root,base,'.sessions',createHash('sha256').update(thread||'').digest('hex'));
    if(!thread||!existsSync(binding)||read(binding)!==key)throw Error('Run prep first in the primary session');
    if(cmd==='stage'){
      const stage=process.argv[4];
      if(!['references','baseline','sculpt','motion','coat','debug','export','verify'].includes(stage))
        throw Error('Choose references, baseline, sculpt, motion, coat, debug, export or verify');
      const {missing,total}=animalUsage(root,packet,thread,'stage/'+stage);
      if(missing.includes(thread))throw Error('Session counters unavailable, stage not recorded');
      console.log('Starting '+stage+' · '+total.total+' total so far');
      return;
    }
    if(cmd==='include'){
      const [role,id]=process.argv.slice(4);
      if(!['delegated','shared'].includes(role)||!id||!/^[a-f0-9-]{36}$/i.test(id)||thread===id)
        throw Error('Use include <key> delegated|shared <other thread UUID>');
      bindSession(join(root,base),id,key);
      animalUsage(root,packet,id,role);
      process.exitCode=reportUsage(root,packet);
      return;
    }
    const reason=process.argv[4]?.trim();
    if(!reason)throw Error('Describe the observed context problem');
    const {groups}=animalUsage(root,packet);
    const primary=Object.keys(groups.current).filter(id=>!groups.current[id].delegated);
    if(primary.length!==1||primary[0]!==thread)throw Error('No further automatic handoff. Ask Cole.');
    writeFileSync(join(packet,'handoff-reserved.json'),json({thread,reason}),{flag:'wx'});
    console.log('Reserved the only automatic handoff. Never retry an uncertain launch.');
    return;
  }
  if(cmd==='budget'){
    const result=recordCost(key,'budget');
    if(!process.env.CODEX_THREAD_ID)console.warn('Cost unavailable · no Codex thread');
    process.exitCode=result?.exitCode ?? 2;
    return;
  }
  if(cmd==='studio'||cmd==='verify')
    console.log('Verified wildlife snapshot',librarySnapshot(dir,{save:true}));
  if(cmd==='baseline'||cmd==='verify'){
    const option=process.argv[4];
    if(process.argv.length>5||(option&&!/^--pilot=[\w-]+$/.test(option)))throw Error('Optional --pilot=<approved tag>');
    if(!existsSync(join(dir,'before.json')))throw Error('Missing baseline packet in '+dir);
    const pilot=option?.slice(8);
    if(cmd==='verify'){
      const {variants}=await inventory(roster.get(key));
      const flags=budgetFlags(JSON.parse(read(join(dir,'budget.json'))),variants);
      if(flags.length)throw Error('Run measure and resolve triangle budgets first');
    }
    const plan=batchPlan(key,cmd,dir,pilot);
    let pilotFile;
    if(pilot){
      const captures='tools/release-output/animals/pnw-'+key;
      const tag=cmd==='baseline'?'original':'candidate';
      pilotFile=join(captures,tag+'.json');
      if(existsSync(pilotFile))throw Error('Reuse existing '+tag+' pilot or archive it first');
      if(cmd==='verify')for(const ref of ['original',pilot])
        if(!existsSync(join(captures,ref+'.json')))throw Error('Copy '+ref+'.json into '+captures+' first');
    }
    const failed=runBatch(plan,dir,cmd);
    recordCost(key,cmd);
    console.log(cmd+' · '+(plan.length-failed.length)+'/'+plan.length+' passed · '+dir,failed.join(' '));
    const details=batchSummary(dir,cmd,failed,pilotFile);
    if(details)console.log(details);
    if(failed.length)process.exitCode=1;
    return;
  }
  if(cmd==='status')return console.log(status(key,dir,join('tools/release-output',key+'-studio','handoff.json')));
  if(cmd==='studio'){studio(key);recordCost(key,'studio');return;}
  if(cmd==='measure'){
    const {variants}=await inventory(roster.get(key));
    recordCost(key,'measure');
    console.log('far/usual/close · '+variants.map(v=>v.key+' '+v.triangles.join('/')).join(' · '));
    const file=join(dir,'budget.json');
    if(!existsSync(file)){process.exitCode=1;return console.log('No budget yet · run prep');}
    const totals={},flags=budgetFlags(JSON.parse(read(file)),variants,totals);
    console.log(Object.entries(totals).map(([name,{total,limit}])=>name+' '+total+'/'+limit).join(' · '));
    writeFileSync(join(dir,'measurement.json'),json({variants,totals,flags}));
    console.log(flags.length+' budget flags',flags.slice(0,5).join(' · '));
    if(flags.length)process.exitCode=1;
    return;
  }
  if(cmd==='prep'){
    bindSession(base,process.env.CODEX_THREAD_ID,key);
    const b=await prepare(key,dir);
    recordCost(key,'prep');
    console.log(dir,b.species,b.move,b.variants.length+' looks','base far/usual/close',b.variants[0].triangles.join('/'));
  }else{
    const missing=await gaps(key,dir);
    writeFileSync(join(dir,'gaps.json'),json(missing));
    recordCost(key,'check');
    console.log(missing.length+' flags',missing.slice(0,6).join(', '),missing.length?'see gaps.json':'inspect evidence before review');
    if(missing.length)process.exitCode=1;
  }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
