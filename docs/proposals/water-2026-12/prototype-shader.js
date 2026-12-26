(async()=>{
const THREE=await import('/vendor/three/three.module.js'),{withClouds}=await import('/js/render3d/atmosphere.js');
const r=secondGrowth.renderer,t=r.terrain;
// tileable ripple normal map (sum of whole-number waves) + caustic web (tileable worley), baked once
const N=256,D=new Uint8Array(N*N*4),H=new Float32Array(N*N);let s=7;const R=()=>(s=(s*16807)%2147483647)/2147483647;
const W=[];for(let i=0;i<46;i++){const k=2+Math.pow(R(),1.6)*15,a=(R()-.5)*2.4;W.push([Math.round(k*Math.cos(a)),Math.round(k*Math.sin(a)),R()*6.28,1/Math.pow(k,1.15)]);}
for(let y=0;y<N;y++)for(let x=0;x<N;x++){let h=0;for(const[a,b,p,m]of W)h+=m*Math.sin(6.28319*(a*x+b*y)/N+p);H[y*N+x]=h;}
const P=[];for(let i=0;i<30;i++)P.push([R(),R()]);
for(let y=0;y<N;y++)for(let x=0;x<N;x++){const o=(y*N+x)*4,dx=H[y*N+(x+1)%N]-H[y*N+(x+N-1)%N],dy=H[((y+1)%N)*N+x]-H[((y+N-1)%N)*N+x];
 D[o]=Math.max(0,Math.min(255,127.5+dx*230));D[o+1]=Math.max(0,Math.min(255,127.5+dy*230));
 let a=9,b=9;const u=x/N+.03*Math.sin(6.283*y/N*2),v=y/N+.03*Math.sin(6.283*x/N*2);for(const[p,q]of P){let i=Math.abs(u-p)%1,j=Math.abs(v-q)%1;i=Math.min(i,1-i);j=Math.min(j,1-j);const d=Math.hypot(i,j);if(d<a){b=a;a=d}else if(d<b)b=d;}
 D[o+2]=255*Math.pow(1-Math.min(1,(b-a)/.10),3.0);D[o+3]=255;}
const tex=new THREE.DataTexture(D,N,N);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.minFilter=THREE.LinearMipmapLinearFilter;tex.magFilter=THREE.LinearFilter;tex.generateMipmaps=true;tex.anisotropy=4;tex.needsUpdate=true;
const U={uTime:t.time,uRip:{value:tex},uNoiseW:{value:t.noise},uRain:t.rain,uSky:t.sky};
const VH='attribute float aDepth;attribute vec2 aFlow;attribute vec2 aCurrent;attribute float aQual;attribute float aRound;attribute float aRibbon;attribute float aWhite;varying float vD;varying vec2 vF;varying vec2 vC;varying float vQ;varying float vRd;varying float vRb;varying float vWh;varying vec2 vP;\n';
const VB='vD=aDepth;vF=aFlow;vC=aCurrent;vQ=aQual;vRd=aRound;vRb=aRibbon;vWh=aWhite;vP=position.xz;';
const FH='uniform float uTime;uniform sampler2D uRip;uniform sampler2D uNoiseW;uniform float uRain;uniform vec3 uSky;varying float vD;varying vec2 vF;varying vec2 vC;varying float vQ;varying float vRd;varying float vRb;varying float vWh;varying vec2 vP;\n'+`
vec2 rot(vec2 v,vec2 d){return vec2(v.x*d.x-v.y*d.y,v.x*d.y+v.y*d.x);} 
float shoreOf(){return min(max(min(vD,vRd),vD-0.07),vRb);}
// two-phase flow: two copies carried down the current, each hidden as it resets
vec3 flowRip(float sc,float sp,float depth){float f=length(vF);vec2 n0=texture2D(uNoiseW,vP*0.012).rg;
 if(f<0.02){vec3 a=texture2D(uRip,vP*sc+vec2(uTime*.011,uTime*.006)).xyz,b=texture2D(uRip,vP.yx*sc*1.37-vec2(uTime*.008,-uTime*.010)).xyz;return vec3((a.xy+b.yx-1.0)*0.75,max(0.0,a.z*b.z));}
 vec2 d=vF/f;float v=sp*(0.35+1.3*smoothstep(0.02,0.35,depth)); // faster in the deep middle, slower at the banks
 float t0=uTime*0.35+n0.r*.9,p0=fract(t0),p1=fract(t0+.5),w=abs(1.0-2.0*p0);
 vec2 q=vec2(vP.x*d.x+vP.y*d.y,-vP.x*d.y+vP.y*d.x); q=vC*vec2(0.62,1.0);
 vec3 a=texture2D(uRip,q*sc-vec2(p0*v,0.0)+floor(t0)*vec2(.37,.61)).xyz,b=texture2D(uRip,q*sc-vec2(p1*v,0.0)+floor(t0+.5)*vec2(.37,.61)+.43).xyz;
 vec3 m=mix(a,b,w);vec2 g=(m.xy*2.0-1.0)*1.25;return vec3(rot(g,d),m.z*0.7);}
`;
// 1: bed pass, multiplies what is under the water: per-colour absorption and caustics
const bed=new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,toneMapped:false,blending:THREE.CustomBlending,blendSrc:THREE.ZeroFactor,blendDst:THREE.SrcColorFactor,blendEquation:THREE.AddEquation,
 vertexShader:'uniform float uTime;\n'+VH+'void main(){'+VB+'gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
 fragmentShader:FH+`void main(){float d=shoreOf();if(d<=0.0)discard;float murk=1.0-smoothstep(.25,.66,vQ);
 vec3 T=exp(-d*(vec3(7.5,2.6,2.1)+murk*vec3(3.0,5.0,9.0)));
 vec2 g=flowRip(.33,.22,d).xy;float c1=texture2D(uRip,vP*.27+g*.05+vec2(uTime*.012,uTime*.007)).b,c2=texture2D(uRip,vP*.225-g*.05-vec2(uTime*.009,-uTime*.011)+.37).b;
 float ca=min(c1,c2)*2.2;float k=smoothstep(.0,.06,d)*exp(-d*3.0)*(1.0-murk*.8);
 vec3 m=T*mix(vec3(1.0),vec3(.70,.74,.76)+ca*.42,k);gl_FragColor=vec4(pow(clamp(m,0.0,1.0),vec3(.62)),1.0);}`});
// 2: surface: scattered colour + reflection, on the game's lit material so tree and cloud shadows stay
const m=new THREE.MeshPhongMaterial({color:0xffffff,transparent:true,depthWrite:false,shininess:210,specular:0x9fb4bd,premultipliedAlpha:true});
m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
 sh.vertexShader=VH+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+VB);
 sh.fragmentShader=FH+sh.fragmentShader
 .replace('#include <color_fragment>',`float sd=shoreOf();if(sd<=0.0)discard;float murk=1.0-smoothstep(.25,.66,vQ);float fl=length(vF);
  float body=1.0-exp(-sd*mix(3.2,8.5,murk));vec3 deepC=mix(vec3(.010,.050,.052),vec3(.085,.075,.032),murk*.85);diffuseColor.rgb=deepC;`)
 .replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
  vec3 r1=flowRip(.30,.30,sd),r2=flowRip(.78,.55,sd);float gust=.55+.9*smoothstep(.3,.75,texture2D(uNoiseW,vP*.035+uTime*.006).r);
  vec2 sl=(r1.xy*.60+r2.xy*.40)*(.13+.16*fl+uRain*.1)*mix(gust,1.0,min(1.0,fl*2.0))*smoothstep(0.0,.08,sd);
  vec3 wn=normalize(vec3(-sl.x,1.0,-sl.y));normal=normalize((viewMatrix*vec4(wn,0.0)).xyz);`)
 .replace('#include <opaque_fragment>',`
  vec3 eyeV=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);vec3 up=viewMatrix[1].xyz;
  float ndv=clamp(dot(normal,eyeV),0.0,1.0);float fr=.02+.98*pow(1.0-ndv,5.0);
  vec3 rw=reflect(-eyeV,normal);float el=clamp(dot(rw,up),0.0,1.0);
  // sky by height: pale at the skyline, deep overhead; the dark bank and trees low down near the shore
  vec3 zen=uSky*vec3(.10,.19,.30),hor=uSky*vec3(.62,.74,.84);vec3 env=mix(hor,zen,smoothstep(.30,.80,el));
  float bank=(1.0-smoothstep(.05,.30,sd))*.55;env=mix(env,uSky*vec3(.13,.17,.10),bank*smoothstep(.95,.55,el));
  float F=clamp(fr*2.4+.26,0.0,.85);
  float shade=clamp(dot(reflectedLight.directDiffuse,vec3(.333))/max(.001,dot(diffuseColor.rgb,vec3(.333))*.9),0.0,1.0);
  vec3 scat=(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse)*body*2.0;
  vec3 col=scat*(1.0-F)+env*F*mix(.55,.9,shade)+min(reflectedLight.directSpecular,vec3(1.2))*.55;
  float a=clamp(body*.9*(1.0-F)+F,0.0,1.0);
  // riffles: broken white only where fast water runs thin, and a thin wet line at the bank
  float rf=smoothstep(.62,.95,r2.z+r1.z*.6)*smoothstep(.05,.5,fl)*(1.0-smoothstep(.06,.2,sd))*.18+vWh*smoothstep(.15,.6,r2.z+r1.z);
  col=mix(col,uSky*.95,clamp(rf,0.,1.));a=max(a,rf);
  float e=smoothstep(0.0,.03,sd);outgoingLight=col*e;diffuseColor.a=a*e;
  #include <opaque_fragment>`)
 .replace('#include <premultiplied_alpha_fragment>','');};
m.customProgramCacheKey=()=>'water-proto';
window.oldMat=t.waterMat;window.newMat=withClouds(m);
const pre=m.onBeforeCompile;
t.waterMat=newMat;t.water.material=newMat;
window.bedMesh=new THREE.Mesh(t.water.geometry,bed);bedMesh.renderOrder=1.9;bedMesh.frustumCulled=false;t.water.parent.add(bedMesh);
window.setProto=on=>{t.water.material=on?newMat:oldMat;t.waterMat=on?newMat:oldMat;bedMesh.visible=on;};
return 'proto in';})()
