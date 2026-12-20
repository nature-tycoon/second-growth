// Keep editable sources outside release-output. Each snapshot names immutable
// copies by digest so a new pose doesn't duplicate every prior sculpt.
import {createHash} from 'node:crypto';
import {existsSync,lstatSync,mkdirSync,readFileSync,readdirSync,realpathSync,writeFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {basename,dirname,join,resolve,sep} from 'node:path';

const hash=data=>createHash('sha256').update(data).digest('hex');
const local=join(homedir(),'Library/Application Support');

export function librarySnapshot(dir,{save=false,root=process.env.WILDLIFE_LIBRARY,requireMaster=true}={}){
  const files=readdirSync(dir).filter(name=>/\.blend$/i.test(name)).sort();
  if(!files.length)throw Error('Save a Blender master in the packet first');
  files.push(...readdirSync(dir).filter(name=>name.endsWith('-drink.npy')).sort());
  if(requireMaster){
    const {master}=JSON.parse(readFileSync(join(dir,'sculpt.json')));
    if(!/^[^/]+\.ply$/.test(master)||!files.includes(master.slice(0,-4)+'.blend'))
      throw Error('Match the master PLY to a same-name .blend in the packet');
  }
  if(root===undefined)root=local;
  if(!existsSync(root))throw Error('Backup folder unavailable: '+root);
  const library=join(realpathSync(root),'Second Growth Wildlife',basename(dir));
  const checkout=realpathSync(resolve('.'));
  if(library.startsWith(checkout+sep)||library.startsWith(realpathSync(dir)+sep))
    throw Error('Choose a backup folder outside the checkout and packet');
  function store(path,data,digest){
    if(save&&!existsSync(path)){
      mkdirSync(dirname(path),{recursive:true});
      writeFileSync(path,data,{flag:'wx'});
    }
    if(!existsSync(path)||!lstatSync(path).isFile()||hash(readFileSync(path))!==digest)
      throw Error('Missing or damaged wildlife backup: '+path);
  }
  const entries={};
  for(const name of files){
    const source=join(dir,name);
    if(!lstatSync(source).isFile())throw Error('Expected a regular file: '+name);
    const data=readFileSync(source);
    // Blender writes raw, gzip or Zstandard scenes. Reopen in Blender for visual QA.
    if(name.endsWith('-drink.npy')){
      if(data.length<12||data.subarray(0,6).toString('hex')!=='934e554d5059')
        throw Error('Invalid motion lock: '+name);
    }else if(data.length<12||!(data.toString('ascii',0,7)==='BLENDER'||
      data.readUInt16BE(0)===0x1f8b||data.readUInt32BE(0)===0x28b52ffd))
      throw Error('Invalid Blender file: '+name);
    const digest=hash(data);
    store(join(library,digest,name),data,digest);
    entries[name]=digest;
  }
  const manifest=Buffer.from(JSON.stringify(entries,null,2)+'\n');
  const digest=hash(manifest);
  const path=join(library,'snapshot-'+digest+'.json');
  store(path,manifest,digest);
  return path;
}
