// Run the studio against the isolated production loader and fixed game cameras.
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
const o=resolve('tools/release-output/coyote-studio');
const cwd=resolve('tools/release-output/wildlife/pnw/coyote/sculpt');
const capture=(tag,...args)=>execFileSync(process.execPath,['tools/animal-shots.mjs','pnw:coyote',o,tag,'--no-bench',...args],{cwd,stdio:'inherit'});
capture('review2','--models=close');
capture('review2','--models=close','--pose=rest','--views=front');
for(const tag of ['clay','skin']){
  capture(tag,'--models=close','--sheet=rest,drink,graze,crop,walk,run','--views=side,quarter,rear,headfront,head,headside','--q='+tag+'=1');
}
for(const tag of ['clay','usual','far']){
  capture(tag,'--models=detail','--sheet=rest,drink,graze,crop,walk','--views=side,quarter,front','--q='+tag+'=1');
}
execFileSync(process.env.SCULPT_PYTHON||'python3',['tools/coyote-studio/boards.py'],{stdio:'inherit'});
