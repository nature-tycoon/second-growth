// Read the actual vertex shader via the same transform feedback setup as animal-pilot.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { openBrowser } from '../browser-session.mjs';
const folder='tools/release-output/deer-studio/';
mkdirSync(folder,{recursive:true});
const pilot=readFileSync('tools/animal-pilot.mjs','utf8');
const shader=pilot.slice(pilot.indexOf('  const shader ='),pilot.indexOf('  const { position, aPart }'))
  .replace('gl.bindTexture(gl.TEXTURE_2D', 'gl.activeTexture(gl.TEXTURE0+(name==="btFold"?1:0)); gl.bindTexture(gl.TEXTURE_2D')
  .replace('uniform1i(loc, 0)','uniform1i(loc,name==="btFold"?1:0)')
  .replace('faunaMaterial(motion)','faunaMaterial(motion,geo)')
  .replace('transformed.xy','transformed.xyz').replace('out vec2 marker','out vec3 marker')
  .replace('else if (value?.isVector4)', 'else if(value?.isVector2)gl.uniform2fv(loc,value.toArray()); else if (value?.isVector4)');
async function check(){
  const {buildSpecies,faunaMaterial}=await import('/js/render3d/fauna.js');
  const {distantElk,loadElkLevel,elkStage}=await import('/js/render3d/animals/elk.js');
  const {neckProbe}=await import('/tools/wildlife-neck.mjs');
  const {createAnimals,maleLook}=await import('/js/data/animals.js');
  const doe=createAnimals((await import('/js/data/animals-pnw.js')).default,'pnw').animals.find(d=>d.key==='deer');
  const report={};
  for(const def of [doe,maleLook(doe)])for(const level of ['Usual','Far','Elk']){
    const stage=elkStage(def.sprite);
    if(level!=='Usual')await loadElkLevel(stage,level);
    const {geo:base,motion}=buildSpecies(def);
    const geo=level==='Elk'?buildSpecies(def,{close:true}).geo:level==='Far'?distantElk(base,motion.elk):base;
    // SHADER
    const {position,aPart}=geo.attributes;
    for(const [name,attr] of Object.entries(geo.attributes)){
      const slot=gl.getAttribLocation(program,name);
      if(slot<0)continue;
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER,attr.array,gl.STATIC_DRAW);
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot,attr.itemSize,gl.FLOAT,false,0,0);
    }
    const slot=gl.getAttribLocation(program,'aAnim'), xyz=new Float32Array(position.count*3);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,gl.createBuffer());
    gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,xyz.byteLength,gl.STREAM_READ);
    gl.enable(gl.RASTERIZER_DISCARD);
    const unit=motion.elk.unit;
    const mesh={geometry:geo,getVertexPosition(i,v){return v.fromArray(xyz,3*i).divideScalar(unit)}};
    const metres=position.clone();
    for(let i=0;i<metres.array.length;i++)metres.array[i]/=unit;
    mesh.geometry={attributes:{position:metres},index:geo.index};
    const probe=neckProbe(mesh,v=>v.x>.18&&v.x<.69&&v.y>.48&&v.y<1.03);
    const lips=[],feet=[];
    for(let i=0;i<position.count;i++){
      if(metres.getX(i)>.709&&metres.getY(i)<.98)lips.push(i);
      if(metres.getY(i)<.002)feet.push(i);
    }
    const min=ids=>Math.min(...ids.map(i=>xyz[3*i+1]/unit));
    const result={};
    for(const clip of ['walk','run','drink','interrupt','slope','browse'])for(let i=0;i<=40;i++){
      const t=i/40;
      const aim={drink:3+t,interrupt:3+.77*Math.sin(t*Math.PI),slope:3+1.08*t,browse:-.45*t};
      gl.vertexAttrib4f(slot,6.283185*t,clip==='walk'?1:clip==='run'?1.35:0,0,aim[clip]??0);
      gl.beginTransformFeedback(gl.POINTS);
      gl.drawArrays(gl.POINTS,0,position.count);
      gl.endTransformFeedback();
      gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,xyz);
      if(gl.getError()||!xyz.every(Number.isFinite))throw Error('Invalid feedback');
      probe.sample(clip,i);
      if(i===40&&clip==='drink')Object.assign(result,{lip:min(lips),hoof:min(feet)});
    }
    report[stage+level]={...result,...probe.worst,phase:probe.worst.frame/40};
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  return report;
}
const b=await openBrowser({label:'deer-necks',software:false});
try{
  await b.navigate('/tools/animal-closeup-review.html?species=pnw:deer');
  const report=await b.evaluate('('+check.toString().replace('// SHADER',()=>shader)+')()');
  writeFileSync(folder+'neck.json',JSON.stringify(report,null,2));
  console.log(report);
}finally{await b.close()}
