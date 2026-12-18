// Static study. X points towards the nose, Y up. Keep a few large planes
// across the skull and shoulders while rounding the silhouette between cuts.
import * as T from 'three';

export function cougarStudy() {
  const vertices=[], indices=[], colors=[];
  const tawny=0xac8e70, cream=0xe4d5b8, umber=0x483124, ink=0x261d1c;
  const mix=(a,b,t)=>new T.Color(a).lerp(new T.Color(b),t);
  const smooth=T.MathUtils.smoothstep;

  // Profile rows are [x,y,radius,half width,z]. Interpolate halfway
  // between the artist's cuts, including the width and coat gradient.
  function loft(rows, angle=0, paint=()=>tawny, n=20, shape=null){
    const start=vertices.length/3, last=rows.length-1;
    for(let k=0;k<=2*last;k++){
      const i=k/2, a=Math.floor(i), b=Math.ceil(i);
      const [x,y,r,w,z=0]=rows[a].map((v,d)=>a===b?v:
        (9*(v+rows[b][d])-rows[Math.max(0,a-1)][d]-rows[Math.min(last,b+1)][d])/16);
      const t=typeof angle==='function'?angle(i):angle;
      for(let j=0;j<n;j++){
        const rad=2*Math.PI*j/n, h=Math.cos(rad), s=Math.sin(rad);
        const p=[x-r*h*Math.sin(t),y+r*h*Math.cos(t),z+w*s];
        if(shape) shape(p,h,s,i);
        vertices.push(...p);
        const c=new T.Color(paint(i,h,s,p));
        colors.push(c.r,c.g,c.b);
        if(!k) continue;
        const u=start+k*n+j, v=start+k*n+(j+1)%n;
        indices.push(u-n,v-n,u,u,v-n,v);
      }
    }
    const end=start+2*last*n;
    for(let j=1;j<n-1;j++) indices.push(start,start+j+1,start+j,end,end+j,end+j+1);
  }
  const down=-Math.PI/2;
  const coat=(i,h)=>mix(0xa48668,0xbda480,smooth(h,-.1,1))
    .lerp(new T.Color(cream),smooth(-h,.65,1));
  loft([[-1.12,1.19,.086,.113],[-1.042,1.16,.28,.234],[-.85,1.15,.373,.304],
    [-.59,1.149,.356,.284],[-.32,1.14,.332,.25],[.05,1.095,.376,.284],
    [.39,1.08,.427,.318],[.66,1.12,.445,.343],[.855,1.19,.41,.303],
    [.997,1.27,.303,.239],[1.05,1.34,.165,.19]],0,coat,28);
  loft([[1.257,1.87,.126,.143],[1.17,1.749,.225,.215],[1.075,1.607,.265,.23],
    [.958,1.446,.317,.264],[.831,1.271,.346,.281],[.788,1.073,.261,.25],
    [.795,.89,.11,.145]],down,(i,h)=>mix(0xac8c68,cream,smooth(h,.26,.9)),24);

  const legStart=vertices.length/3;
  for(const s of [-1,1]){
    const z=.205*s, f=s*.049;
    const leg=(i,h,q,p)=>mix(0xaa8867,0xc2a685,smooth(.6-p[1],0,.62))
      .lerp(new T.Color(cream),smooth(-q*s,.28,1)*.58);
    loft([[.64,1.5,.08,.048,z*.59],[.626,1.345,.192,.119,z*.8],
      [.619,1.093,.209,.151,z],[.59,.859,.171,.133,z],[.555,.712,.128,.106,z],
      [.604+f*.45,.498,.096,.085,z],[.648+f,.242,.073,.068,z],
      [.654+f,.147,.077,.074,z],[.707+f,.113,.119,.093,z],
      [.739+f,.066,.15,.105,z],[.747+f,.012,.141,.099,z],
      [.74+f,0,.121,.087,z]],down,leg,20);
    loft([[-.811,1.458,.112,.066,z*.64],[-.813,1.31,.215,.144,z*.8],
      [-.777,1.044,.255,.167,z*.94],[-.727,.84,.214,.142,z],
      [-.697,.734,.162,.119,z],[-.799-f,.569,.114,.093,z],
      [-.91-f,.409,.084,.076,z],[-.873-f,.27,.071,.065,z],
      [-.835-f,.143,.071,.068,z],[-.787-f,.096,.123,.091,z],
      [-.757-f,.051,.144,.099,z],[-.756-f,.01,.134,.093,z],
      [-.759-f,0,.11,.078,z]],down,leg,20);
  }
  const legEnd=vertices.length/3;
  const tail=[[-.984,1.289,.097],[-1.156,1.213,.09],[-1.283,1.055,.081],
    [-1.372,.831,.073],[-1.478,.596,.069],[-1.61,.414,.068],
    [-1.777,.324,.07],[-1.945,.32,.074],[-2.074,.375,.076],
    [-2.148,.47,.068],[-2.173,.519,.047],[-2.18,.539,.014]];
  loft(tail.map(([x,y,r],i)=>[x,y,r,r,.023*i]),i=>{
    const a=tail[Math.max(0,Math.floor(i)-1)], b=tail[Math.min(tail.length-1,Math.ceil(i)+1)];
    return Math.atan2(b[1]-a[1],b[0]-a[0]);
  },i=>mix(0xad8b67,umber,smooth(i,6.8,9)),16);

  const headStart=vertices.length/3;
  // Broad temples, recessed sockets and an unbroken plane down the bridge.
  loft([[1.252,2.064,.047,.066],[1.276,2.039,.15,.168],
    [1.29,1.982,.214,.229],[1.302,1.914,.247,.25],[1.295,1.858,.244,.255],
    [1.308,1.784,.243,.263],[1.336,1.709,.214,.231],[1.374,1.636,.184,.171],
    [1.399,1.596,.106,.106]],down,(i,h,s,p)=>{
      const eye=smooth(Math.abs(p[2]),.044,.12)*smooth(h,.49,.86);
      return mix(0xb39573,cream,smooth(i,5,7)).lerp(new T.Color(0x795539),
        eye*(1-smooth(Math.abs(i-4),0,1.2)));
    },36,(p,h,s,i)=>{
      const middle=1-smooth(Math.abs(s),.08,.63);
      p[0]+=smooth(h,.38,.84)*(middle*smooth(i,2,6)*.103-
        (1-middle)*.035*(1-smooth(Math.abs(i-4),0,1)));
    });
  loft([[1.408,1.643,.061,.127],[1.548,1.616,.066,.132],
    [1.622,1.611,.043,.093],[1.647,1.613,.02,.052]],0,()=>cream);
  const cheeksEnd=vertices.length/3, pads=[];
  for(const s of [-1,1]){
    loft([[1.076,1.988,.078,.056,s*.204],[1.117,2.008,.127,.094,s*.219],
      [1.16,2.011,.123,.088,s*.221],[1.191,2.007,.1,.069,s*.218],
      [1.167,2.002,.078,.054,s*.219],[1.142,1.984,.035,.025,s*.222]],
      0,i=>mix(i<1?umber:0xb9a07d,0x503632,smooth(i,2.7,4)),16,
      (p,h)=>{p[2]+=s*h*.039;p[0]-=.025*h;});

    // Almond eyes taper into the cheek at the outside corners.
    function eye(x,y,z,r,w,color){
      loft([[x-.032,y,r*.6,w*.7,s*z],[x-.013,y,r,w,s*z],
        [x,y,r*.78,w*.8,s*z],[x+.004,y,r*.32,w*.31,s*z]],
        0,()=>color,16,(p,h,q)=>{
          p[0]-=.66*(s*p[2]-.132);
          p[1]+=.19*(s*p[2]-.132)-.009*q*q;
        });
    }
    eye(1.513,1.862,.128,.029,.049,ink);
    eye(1.518,1.86,.128,.023,.031,0x79785b);
    eye(1.522,1.86,.127,.019,.014,ink);
    eye(1.527,1.87,.12,.004,.004,0xffefcf);
    const first=vertices.length/3;
    loft([[1.45,1.704,.071,.073,s*.084],[1.545,1.705,.074,.082,s*.081],
      [1.613,1.701,.061,.074,s*.069],[1.65,1.698,.042,.053,s*.043],
      [1.661,1.699,.026,.031,s*.038]],0,(i,h,q)=>
      mix(cream,umber,smooth(s*q,.35,.86)*.88*(1-smooth(i,1,2.65))).lerp(new T.Color(ink),smooth(-h,.88,1)));
    pads.push([first,vertices.length/3]);
  }
  loft([[1.573,1.786,.04,.068],[1.644,1.767,.039,.067],
    [1.675,1.767,.026,.047],[1.68,1.767,.014,.024]],0,
    (i,h)=>mix(ink,0x966356,smooth(h,-.45,.8)),16,(p,h,q)=>{p[1]+=.024*q*q;});
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const normal=geo.attributes.normal, v=new T.Vector3(), flank=new T.Vector3();
  for(let i=legStart;i<legEnd;i++){
    const y=vertices[3*i+1], z=vertices[3*i+2];
    flank.set(0,(y-1.14)*2.7,Math.sign(z)).normalize();
    v.fromBufferAttribute(normal,i).lerp(flank,.86*smooth(y,.68,1.13)).normalize();
    normal.setXYZ(i,v.x,v.y,v.z);
  }
  // Soften intersections between overlapping forms. Only the static study
  // pays this one-time cost. Leave opposing surfaces and facial detail alone.
  const position=geo.attributes.position, color=geo.attributes.color;
  const sourceN=normal.clone(), sourceC=color.clone();
  const p=new T.Vector3(), q=new T.Vector3(), other=new T.Vector3();
  const rgb=new T.Vector3(), sum=new T.Vector3();
  const blend=[];
  for(let i=0;i<cheeksEnd;i++) if(position.getY(i)>.58 && position.getX(i)>-1.22) blend.push(i);
  for(const [start,end] of pads) for(let i=start;i<end;i++) blend.push(i);
  for(const i of blend){
    p.fromBufferAttribute(position,i);
    const radiusSq=i<headStart ? .0324 : .0081;
    v.fromBufferAttribute(sourceN,i);
    sum.copy(v);
    rgb.fromBufferAttribute(sourceC,i);
    let weight=1;
    for(const j of blend){
      q.fromBufferAttribute(position,j);
      const d=q.distanceToSquared(p);
      if(d>radiusSq) continue;
      other.fromBufferAttribute(sourceN,j);
      const k=(1-d/radiusSq)**2*smooth(v.dot(other),-.6,.32);
      sum.addScaledVector(other,k);
      rgb.addScaledVector(q.fromBufferAttribute(sourceC,j),k);
      weight+=k;
    }
    sum.normalize();
    rgb.divideScalar(weight);
    normal.setXYZ(i,sum.x,sum.y,sum.z);
    if(i<cheeksEnd) color.setXYZ(i,rgb.x,rgb.y,rgb.z);
  }
  // Retain a trace of the planes in the reference under grazing light.
  const surface=geo.toNonIndexed(), faces=surface.clone();
  faces.computeVertexNormals();
  for(let i=0;i<surface.attributes.normal.count;i++){
    v.fromBufferAttribute(surface.attributes.normal,i);
    v.lerp(other.fromBufferAttribute(faces.attributes.normal,i),.14).normalize();
    surface.attributes.normal.setXYZ(i,v.x,v.y,v.z);
  }
  return new T.Mesh(surface,new T.MeshLambertMaterial({vertexColors:true}));
}
