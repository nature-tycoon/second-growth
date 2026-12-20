"""Patch only the copied lab. Retain the elk path for all existing stages."""
from form import root,out
lab=out/'sculpt'
path='js/render3d/animals/elk.js'
s=(lab/path).read_text()
s=s.replace("if (!s.antlers) return 'cow';","if (!s.antlers) return s.blacktail?'btcow':'cow';").replace("if (!s.velvet) return s.antlerGrow === 0 ? 'bare' : 'hard';","const prefix=s.blacktail?'bt':''; if (!s.velvet) return prefix+(s.antlerGrow === 0 ? 'bare' : 'hard');").replace("return s.antlerGrow < .5 ? 'v1' : s.antlerGrow < 1 ? 'v2' : 'v3';","return prefix+(s.antlerGrow < .5 ? 'v1' : s.antlerGrow < 1 ? 'v2' : 'v3');").replace("stage=(deer?'bt':'')+elkStage","stage=elkStage")
s=s.replace('Object.assign(models,blacktail);',"""Object.assign(models,blacktail);
import doeFold from '../../../assets/elk/btcow-Usual-fold.js';
import buckFold from '../../../assets/elk/bthard-Usual-fold.js';
const folds=new Map([['btcow-Usual',doeFold],['bthard-Usual',buckFold]]);
const foldKey=(stage,level)=>(stage==='btcow'?'btcow':'bthard')+'-'+level;
function folded(stage,level,unit){
  const key=foldKey(stage,level), raw=folds.get(key);
  if(typeof raw!=='string')return raw;
  const values=new Int16Array(bytes(raw).buffer), count=values.length/18;
  const data=new Float32Array(Math.ceil(count/128)*128*24);
  for(let i=0;i<count;i++)for(let j=0;j<6;j++)for(let k=0;k<3;k++)
    data[i*24+j*4+k]=values[(j*count+i)*3+k]*unit/32;
  const texture=new THREE.DataTexture(data,768,data.length/3072,THREE.RGBAFormat,THREE.FloatType);
  texture.needsUpdate=true;
  const result={texture,count};
  folds.set(key,result);
  return result;
}""")
s=s.replace("import('../../../assets/elk/' + key + '.js').then(m => { models[stage][level] = m.default; })","""Promise.all([import('../../../assets/elk/' + key + '.js'),
      stage.startsWith('bt')?import('../../../assets/elk/'+foldKey(stage,level)+'-fold.js'):null])
      .then(([m,f]) => {
        if(f&&!folds.has(foldKey(stage,level)))folds.set(foldKey(stage,level),f.default);
        models[stage][level] = m.default;
      })""")
s=s.replace('geo.computeBoundingBox();',"""if(deer)geo.userData.foldUnit=q;
  geo.computeBoundingBox();""")
s=s.replace('return { elkCoat:',"""const unit=geo?.userData.foldUnit;
  const fold=unit?folded(elkStage,level,unit):null;
  return { btFold:{value:fold?.texture||rig.texture}, btParams:{value:new THREE.Vector4(unit||0,fold?.count||0,elkStage==='btcow'?-551.31:-545.34,0)}, elkCoat:""")
s=s.replace('uniform vec2 elkPoll;',"""uniform vec2 elkPoll;
  uniform vec4 btParams;
  uniform highp sampler2D btFold;
  vec3 foldOffset(int key){
    if(key==0)return vec3(0.);
    return texelFetch(btFold,ivec2((gl_VertexID%128)*6+key-1,gl_VertexID/128),0).xyz;
  }""")
s=s.replace('if (neck+skull>0.) {',"""if(btParams.x>0. && dipR()>0.){
      float u=btParams.x, t=min(1.,g), f=t*6.;
      int j=min(5,int(f));
      if(float(gl_VertexID)<btParams.y){
        p+=mix(foldOffset(j),foldOffset(j+1),f-float(j));
      }else{
        p=rotZ(p,vec3(415.,696.,0.)*u,-.8901179*t);
        p.xy+=u*vec2(32.*t+112.*sin(3.14159265*t),btParams.z*t);
      }
      p.y-=u*240.*max(0.,g-1.)*smoothstep(245.,510.,(rest.x+.57*rest.y)/u-268.);
      n=rotZ(n,vec3(0.),-t*(.175+.715*skull+1.53*neck));
      return;
    }
    if (neck+skull>0.) {""")
(lab/path).write_text(s)
path='js/render3d/animals/neck-dip.js'
s=(root/path).read_text().replace('  if (d.foldUnit) {',"""  if (d.blacktail) {
    const u=d.blacktail, t=Math.min(1,r), a=-.8901179*t, dx=x-415*u, dy=y-696*u;
    out[0]=(415+32*t+112*Math.sin(Math.PI*t))*u+dx*Math.cos(a)-dy*Math.sin(a);
    out[1]=(696+d.drop*t-240*Math.max(0,r-1))*u+dy*Math.cos(a)+dx*Math.sin(a);
    return out;
  }
  if (d.foldUnit) {""").replace('  if (geo.userData.bobcatLevel)',"""  if (geo.userData.foldUnit) {
    d.blacktail=geo.userData.foldUnit;
    d.drop=geo.userData.elkStage==='btcow'?-551.31:-545.34;
    done=true;
  } else if (geo.userData.bobcatLevel)""")
(lab/path).write_text(s)
