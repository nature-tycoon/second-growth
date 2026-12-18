// Static art test. X points toward the nose, Y up. All patches share the
// underlying surface normals so the graphic coat has no raised edges.
import * as T from 'three';

export function cougarStudy() {
  const vertices = [], indices = [], colors = [];
  const honey = 0xe49a52, cream = 0xffe4b2, umber = 0x482932;
  function triangle(a,b,c,tint) {
    indices.push(a,b,c);
    const color = new T.Color(tint);
    for(let i=0;i<3;i++) colors.push(color.r,color.g,color.b);
  }

  // Each section gives centre, radius in the profile plane and half-width.
  // Rotate the section frame along the tail, or use horizontal cuts for legs.
  function loft(rows, angle=0, paint=()=>honey, n=12) {
    const start = vertices.length/3;
    rows.forEach(([x,y,r,w,z=0],i)=>{
      const t = typeof angle==='function' ? angle(i) : angle;
      for(let j=0;j<n;j++){
        const a = j*2*Math.PI/n, h = r*Math.cos(a);
        vertices.push(x-h*Math.sin(t),y+h*Math.cos(t),z+w*Math.sin(a));
        if(!i) continue;
        const b=start+i*n+j, c=start+i*n+(j+1)%n;
        const tint=paint(i,j,Math.cos(a+Math.PI/n),Math.sin(a+Math.PI/n));
        triangle(b-n,c-n,b,tint);
        triangle(b,c-n,c,tint);
      }
    });
    const end=start+(rows.length-1)*n;
    for(let j=1;j<n-1;j++){
      triangle(start,start+j+1,start+j,paint(0,j,0,0));
      triangle(end,end+j,end+j+1,paint(rows.length,j,0,0));
    }
  }

  loft([[-1.12,1.02,.08,.09],[-1.04,1,.28,.245],[-.85,.99,.37,.32],
    [-.6,.969,.363,.30],[-.33,.974,.315,.265],[.04,.937,.35,.293],
    [.39,.93,.402,.337],[.66,.945,.43,.35],[.83,1,.385,.313],
    [1,1.118,.31,.264],[1.16,1.23,.252,.246],[1.32,1.28,.15,.17]],
    0,(i,j,h)=>h< (i>=9?-.57:-.88) && i>2 ? cream : honey);

  const legStart=vertices.length/3;
  for(const s of [-1,1]){
    const z=.214*s;
    const foot=s*.085;
    loft([[.622,1.28,.093,.05,z*.68],[.62,1.15,.199,.125,z*.8],
      [.595,.93,.213,.155,z],[.55,.69,.164,.129,z],[.555,.54,.111,.104,z],
      [.607+foot*.45,.35,.088,.082,z],[.635+foot,.157,.078,.076,z],
      [.69+foot,.118,.12,.097,z],[.739+foot,.07,.16,.112,z],
      [.744+foot,.018,.15,.107,z],[.74+foot,0,.125,.086,z]],-Math.PI/2);
    loft([[-.81,1.29,.113,.062,z*.68],[-.806,1.12,.229,.145,z*.8],
      [-.78,.875,.265,.168,z*.93],[-.717,.645,.229,.139,z],
      [-.715,.554,.171,.119,z],[-.792-foot*.5,.416,.129,.089,z],
      [-.887-foot,.297,.095,.078,z],[-.858-foot,.148,.079,.07,z],
      [-.84-foot,.107,.12,.094,z],[-.795-foot,.06,.15,.103,z],
      [-.794-foot,.014,.142,.10,z],[-.795-foot,0,.119,.078,z]],-Math.PI/2);
  }

  const legEnd=vertices.length/3;
  const tail=[[-.99,1.124,.099],[-1.18,1.063,.093],[-1.31,.914,.084],
    [-1.401,.71,.078],[-1.49,.497,.075],[-1.61,.326,.073],
    [-1.766,.244,.074],[-1.94,.235,.076],[-2.078,.285,.078],
    [-2.155,.358,.07],[-2.176,.40,.045],[-2.18,.419,.016]];
  loft(tail.map(([x,y,r],i)=>[x,y,r,r,.012*i]),i=>{
    const a=tail[Math.max(0,i-1)], b=tail[Math.min(tail.length-1,i+1)];
    return Math.atan2(b[1]-a[1],b[0]-a[0]);
  },i=>i>=8?umber:honey,9);

  // Crown, cheeks, bridge and whisker pads in a single continuous surface.
  loft([[1.035,1.34,.137,.181],[1.145,1.36,.256,.278],
    [1.285,1.353,.282,.328],[1.426,1.335,.269,.324],
    [1.526,1.306,.227,.271],[1.597,1.257,.178,.218],
    [1.689,1.22,.123,.185],[1.739,1.224,.084,.133]],
    0,(i,j,h)=>i>=6 && h<.38 || i===5 && h<-.4 || h<-.68 ? cream : honey,16);
  loft([[1.702,1.293,.049,.095],[1.756,1.293,.048,.087],
    [1.783,1.292,.026,.051]],0,()=>umber,8);
  loft([[1.731,1.174,.014,.095],[1.746,1.177,.009,.083]],0,()=>umber,8);
  for(const s of [-1,1]){
    // Broad cupped ears with a dark reverse and warm recessed centre.
    loft([[1.074,1.56,.069,.062,s*.237],[1.122,1.573,.128,.10,s*.228],
      [1.18,1.573,.125,.096,s*.224],[1.211,1.572,.092,.067,s*.22],
      [1.178,1.57,.066,.05,s*.22],[1.16,1.58,.03,.025,s*.22]],
      0,i=>i<2?umber:i<4?honey:0x964f43,10);
    loft([[1.489,1.384,.045,.055,s*.202],[1.559,1.387,.046,.05,s*.19],
      [1.582,1.381,.039,.042,s*.172],[1.597,1.373,.018,.021,s*.152]],
      0,()=>0x261f28,8);
  }
  const indexed=new T.BufferGeometry();
  indexed.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  indexed.setIndex(indices);
  indexed.computeVertexNormals();
  // Blend upper-leg lighting into the broad flank.
  const normal=indexed.attributes.normal;
  const v=new T.Vector3(), flank=new T.Vector3();
  for(let i=legStart;i<legEnd;i++){
    const y=vertices[3*i+1], z=vertices[3*i+2];
    flank.set(0,(y-.99)*2.7,Math.sign(z)).normalize();
    v.fromBufferAttribute(normal,i).lerp(flank,.8*T.MathUtils.smoothstep(y,.55,.94)).normalize();
    normal.setXYZ(i,v.x,v.y,v.z);
  }
  const geo=indexed.toNonIndexed();
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true}));
}
