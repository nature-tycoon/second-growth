// Local planning and evidence only. Never modify a species or approve a candidate.
import {createHash} from 'node:crypto';
import {register} from 'node:module';
import {existsSync, mkdirSync, readFileSync, writeFileSync, statSync, openSync, closeSync} from 'node:fs';
import {join, resolve, relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync,spawnSync} from 'node:child_process';
import {isDeepStrictEqual} from 'node:util';
import {createAnimals, drawLooks} from '../js/data/animals.js';
import pnw from '../js/data/animals-pnw.js';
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
    renderer={...await import('../js/render3d/fauna.js'),...await import('../js/render3d/animals/animal-lod.js')};
  }
  const {buildSpecies,simplifyAnimal,triangleCount}=renderer;
  const looks=new Set(drawLooks(d));
  if(d.sprite.male?.antlers||d.sprite.winterCoat)
    for(let day=0;day<DAYS_PER_YEAR;day+=10)for(const look of drawLooks(d,day))looks.add(look);
  const variants=[];
  for(const look of looks){
    const {geo,motion}=buildSpecies(look);
    const close=buildSpecies(look,{close:true}).geo,far=simplifyAnimal(geo,motion.len);
    variants.push({triangles:[far,geo,close].map(triangleCount),
      channels:Object.keys(motion).filter(k=>motion[k]).sort(),
      attributes:Object.keys(geo.attributes).sort(),parts:[...new Set(geo.attributes.aPart.array)].sort((a,b)=>a-b)});
    for(const g of new Set([far,geo,close]))g.dispose();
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
  const behavior=b.behavior;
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

const scenarios=['normal','dense','watch'];
const peak=looks=>[0,1,2].map(j=>Math.max(...looks.map(v=>v.triangles[j])));
export function budgetFlags(budget,looks){
  const flags=[],worst=peak(looks);
  const valid=(a,min)=>Array.isArray(a)&&a.length===3&&a.every(n=>Number.isSafeInteger(n)&&n>=min);
  if(!valid(budget.caps,1))flags.push('set far/usual/close caps');
  else worst.forEach((n,j)=>{if(n>budget.caps[j])flags.push(['far','usual','close'][j]+' exceeds triangle cap');});
  const rows=budget.scenes||{};
  for(const name of new Set([...scenarios,...Object.keys(rows)])){
    const {visible,limit}=rows[name]||{};
    if(!valid(visible,0)||!visible.some(Boolean)||!Number.isSafeInteger(limit)||limit<=0){
      flags.push('measure '+name+' visibility and budget');
      continue;
    }
    const total=visible.reduce((sum,n,j)=>sum+n*worst[j],0);
    if(total>limit)flags.push(name+' over budget '+total+' > '+limit);
  }
  return flags;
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
  put('handoff.json',json({stage:stages[0],revision:before.commit,reuse:[],open:[],next:'Check identity and reference images',cost:{}}));
  return before;
}
export async function gaps(key,dir){
  const {commit,...before}=JSON.parse(read(join(dir,'before.json')));
  const now=await inventory(roster.get(key)),missing=[];
  for(const field of Object.keys(before))if(field!=='variants'&&!isDeepStrictEqual(before[field],now[field]))missing.push('inspect '+field+' change');
  if(before.variants.length!==now.variants.length)missing.push('look count changed');
  before.variants.forEach((v,i)=>{
    const next=now.variants[i];if(!next)return;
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
  const missing=required(before).filter(k=>!review.checks?.[k]&&!review.extra?.[k]);
  const refs=Object.keys(views).filter(v=>existsSync(join(dir,v+'.png')));
  const short=value=>String(value||'').replace(/\s+/g,' ').slice(0,180);
  const studio=studioFile&&existsSync(studioFile)?JSON.parse(read(studioFile)):null;
  const separate=studio&&studio.revision!==handoff.revision;
  return [
    ...(separate?['Separate studio · '+short(studio.revision).slice(0,12)+' · '+short(studio.next),
      'Different revisions. Keep evidence separate. Packet below:']:[]),
    key+' · '+short(handoff.stage)+' · '+short(handoff.revision).slice(0,12)+' · '+refs.length+'/4 views · caps '+(budget.caps||[]).map(v=>v??'?').join('/'),
    'Unlinked evidence '+missing.length+(missing.length?' · '+missing.slice(0,6).join(', '):' · run check to validate'),
    'Open · '+short(handoff.open?.join(' / ')||'none recorded'),
    'Next · '+short(handoff.next||'read handoff.json')
  ].join('\n');
}
// Run the species' own checks and renders. Never build or install a model here.
function studio(key){
  const tools=join('tools',key+'-studio'), out=join('tools/release-output',key+'-studio');
  const scripts=['check.mjs','review.mjs'].map(name=>join(tools,name));
  for(const file of scripts)if(!existsSync(file))throw Error('Implement '+file+' for this studio first');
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
    console.log(roster.size+' species. Local stages from handoff.json.');return;
  }
  if(!roster.has(key)||!['prep','status','studio','check'].includes(cmd))throw Error('Use list | guide 1–6 | prep <key> | status <key> | studio <key> | check <key>');
  const dir=join(base,key);
  if(cmd==='status')return console.log(status(key,dir,join('tools/release-output',key+'-studio','handoff.json')));
  if(cmd==='studio')return studio(key);
  if(cmd==='prep'){
    bindSession(base,process.env.CODEX_THREAD_ID,key);
    const b=await prepare(key,dir);
    console.log(dir,b.species,b.move,b.variants.length+' looks','base far/usual/close',b.variants[0].triangles.join('/'));
  }else{
    const missing=await gaps(key,dir);
    writeFileSync(join(dir,'gaps.json'),json(missing));
    console.log(missing.length+' flags',missing.slice(0,6).join(', '),missing.length?'see gaps.json':'inspect evidence before review');
    if(missing.length)process.exitCode=1;
  }
}
if(resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
