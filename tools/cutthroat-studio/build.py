# A fish built fresh from side/top/front/quarter/rear.png. blender -b -P build.py -- PACKET REV [voxel]
import bpy as b,numpy as np,math as m,os,sys
from mathutils.kdtree import KDTree
H=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,H);sys.dont_write_bytecode=True
from form import *
A=sys.argv[sys.argv.index('--')+1:];D,REV=A[0]+'/',A[1];VOX=float(A[2]) if len(A)>2 else 2.
b.ops.wm.read_factory_settings(use_empty=True)
V=[];F=[]
def smoothline(P,n=3,closed=False):
    for _ in range(n):
        if closed:Q=np.roll(P,-1,0);P=np.stack([.75*P+.25*Q,.25*P+.75*Q],1).reshape(-1,P.shape[1])
        else:P=np.vstack([P[:1],np.stack([.75*P[:-1]+.25*P[1:],.25*P[:-1]+.75*P[1:]],1).reshape(-1,P.shape[1]),P[-1:]])
    return P
def prism(P,side):
    # a flat plate: outline points on each face, joined round the edge
    n=len(P);k=len(V);V.extend(map(tuple,P-side));V.extend(map(tuple,P+side));F.append(tuple(range(k,k+n)));F.append(tuple(reversed(range(k+n,k+2*n))))
    F.extend((k+j,k+n+j,k+n+(j+1)%n,k+(j+1)%n) for j in range(n))
T=1.9*VOX+1.5    # half thickness while remeshing; thinned to a real fin afterwards
OUT={}
for name,P in MEDIAN.items():
    Q=OUT[name]=smoothline(P,3,True);prism(np.stack([Q[:,0],0*Q[:,0],Q[:,1]],1),np.array([0,T,0]))
PAIR={}
for name,(o0,u,v,P) in PAIRED.items():
    Q=smoothline(np.array(P,float),3,True);PAIR[name]=(np.array(o0,float),u,v,np.cross(u,v),Q)
    for s in (1,-1):f=np.array([1,s,1]);prism((np.array(o0)+np.outer(Q[:,0],u)+np.outer(Q[:,1],v))*f,np.cross(u,v)*T*f)
B=smoothline(np.array(BODY,float),3);N=64;k0=len(V)
for i,(x,t,o,w,q) in enumerate(B):
    a=np.arange(N)*2*m.pi/N;c,s=np.cos(a),np.sin(a);k=len(V)
    V.extend((x,w*np.sign(q1)*abs(q1)**q,640-(t+o)/2+(o-t)/2*np.sign(q2)*abs(q2)**q) for q1,q2 in zip(s,c))
    if i:F.extend((k-N+j,k-N+(j+1)%N,k+(j+1)%N,k+j) for j in range(N))
    else:F.append(tuple(reversed(range(k,k+N))))
F.append(tuple(range(k,k+N)))
me=b.data.meshes.new('Fish');me.from_pydata([((x-OX)/100,y/100,h/100) for x,y,h in V],[],F);me.update()
o=b.data.objects.new('Master',me);b.context.scene.collection.objects.link(o);b.context.view_layer.objects.active=o;o.select_set(True)
b.ops.object.mode_set(mode='EDIT');b.ops.mesh.select_all(action='SELECT');b.ops.mesh.normals_make_consistent();b.ops.object.mode_set(mode='OBJECT')
me.remesh_voxel_size=VOX/100;b.ops.object.voxel_remesh();me=o.data
def co():
    p=np.empty(len(me.vertices)*3,'f');me.vertices.foreach_get('co',p);p=p.reshape(-1,3)*100;return p[:,0]+OX,p[:,1],p[:,2]
def normals():
    n=np.empty(len(me.vertices)*3,'f');me.vertices.foreach_get('normal',n);return n.reshape(-1,3)
def put(x,y,z):me.vertices.foreach_set('co',(np.stack([x-OX,y,z],1)/100).astype('f').ravel());me.update()
x,y,z=co()
xs,top,bot,wid=B[:,0],640-B[:,1],640-B[:,2],B[:,3]
hh=(np.interp(x,xs,top)-np.interp(x,xs,bot))/2;hm=(np.interp(x,xs,top)+np.interp(x,xs,bot))/2;w=np.interp(x,xs,wid)
r=np.hypot(y/np.maximum(w,1),(z-hm)/np.maximum(hh,1))                       # 1 on the body's skin
def inside(P,x,h):
    c=np.zeros(len(x),bool)
    for a,q in zip(P,np.roll(P,-1,0)):
        k=(a[1]>h)!=(q[1]>h);c^=k&(x<(q[0]-a[0])*(h-a[1])/((q[1]-a[1]) or 1e-9)+a[0])
    return c
# label: 0 skin, 1 fin on the midline, 2 pectoral, 3 pelvic. FW: how far out along its fin, 0 at the root to 1 at the edge
L=np.zeros(len(x),int);FW=np.zeros(len(x));out=np.maximum(np.maximum(abs(y)-w,0),(abs(z-hm)-hh))
tail=S((272-x)/80);free=np.maximum(S((r-1.03)/.12)*(abs(y)<T*2.2),tail)
for name,Q in OUT.items():
    d,_=near(np.vstack([Q,Q[:1]]),x,z);on=(inside(Q,x,z)|(d<VOX*1.6))&(abs(y)<=T*1.6+w*(x<260))&(free>.02);on&=(x<300) if name=='tail' else (r>1.0)
    L[on]=1;f=free*on;FW=np.maximum(FW,f)
    y=np.where(on,y*(1-f)+np.sign(y)*np.minimum(abs(y),1.1+np.clip(d,0,46)/46*3.4)*f,y)     # lens section: thin edge, fuller root
for l,(name,(o0,u,v,n,Q)) in zip((2,3),PAIR.items()):
    P=np.stack([x,abs(y),z],1)-o0;a,c,e=P@u,P@v,P@n;d,_=near(np.vstack([Q,Q[:1]]),a,c)
    on=(inside(Q,a,c)|(d<VOX*1.6))&(abs(e)<T*1.7)&(r>1.0);f=np.where(on,S((r-1.02)/.2)*S((a+4)/30),0)
    L[on]=l;FW[on]=np.clip(a[on]/Q[:,0].max(),0,1)
    t=np.minimum(abs(e),1.1+np.clip(d,0,18)/18*3)*np.sign(e);dlt=((t-e)*f)[:,None]*n;x+=dlt[:,0];z+=dlt[:,2];y+=dlt[:,1]*np.where(y<0,-1,1)
put(x,y,z)
def smooth(name,w,f,n):
    g=o.vertex_groups.new(name=name);q=np.rint(w*10)
    for l in range(1,11):
        i=np.where(q==l)[0]
        if len(i):g.add(i.tolist(),l/10,'REPLACE')
    k=o.modifiers.new(name,'SMOOTH');k.vertex_group=name;k.factor=f;k.iterations=n;b.ops.object.modifier_apply(modifier=k.name)
root=S((1.28-r)/.2)*S((r-.9)/.1)
smooth('joints',np.where(L==0,.55+.45*root,.8*root*(L>0))*(x>262),.7,int(16*(2/VOX)**2)+2);smooth('all',np.where(L>0,.25,.6),.5,int(8*2/VOX)+1);me=o.data
# face, on the continuous skin along its own normals
x,y,z=co();Y=abs(y);nr=normals();g=lambda a:np.exp(-a*a);skin=L==0;side=S((Y-12)/22)
i=np.argmin((x-EYE[0])**2+(z-EYE[1])**2+1e6*((y<25)|~skin));E=np.array([x[i],y[i],z[i]])
e=np.hypot(x-EYE[0],z-EYE[1])/24.;ey=side*(Y>25)
d=ey*(-3.6*g((e-1.12)/.2)+np.where(e<1,5.2*np.sqrt(np.clip(1-e*e,0,1)),0)+2.6*g((e-1.5)/.26)*(1+.5*np.clip((z-EYE[1])/22,-1,1)))   # flat round eye in a soft socket
dm,_=near(MOUTH,x,z);fade=S((x-1141)/14);d-=5.*g(dm/3.4)*fade                                       # mouth, right round the snout
dj,sj=near(JAWBONE,x,z);mj,sm=near(MOUTH,x,z);bone=((sj>0)&(sm<0))*S((x-1134)/12)*S((1236-x)/34)
d+=side*(-2.6*g(dj/3.)*S((1226-x)/34)+3.*S(np.minimum(dj,mj)/7)*bone)                               # the upper jaw bone lies on the cheek
d+=side*2.2*g((mj-9)/6)*(sm>0)*S((x-1165)/20)                                                        # lower lip
dg,sg=near(GILL,x,z);dg*=sg;d+=side*(4.4*S((dg+4)/9)*S(1-dg/34)-3.*g((dg+6)/6))*S((1100-x)/25)            # the gill cover laps the body
dc,sc=near(CHEEK,x,z);dc*=sc;d+=side*(2.*S((dc+3)/7)*S(1-dc/22)-1.4*g((dc+4)/5))*S((1120-x)/20)
d-=side*2.6*g(np.hypot(x-NOSTRIL[0],z-NOSTRIL[1])/4.2)
d-=3.*g((Y-20)/5)*S((z-150)/12)*S((210-z)/10)*S((x-1085)/25)*S((1228-x)/20)                          # the two folds under the jaw that hold the slashes
d=np.where(skin&(x>990),d,0)
x+=nr[:,0]*d;y+=nr[:,1]*d;z+=nr[:,2]*d;put(x,y,z);fn=normals().copy()
for f in me.polygons:f.use_smooth=True
exec(open(H+'/coat.py').read())
np.savez(D+'fields.npz',flat=np.stack([x,y,z],1),fn=fn,label=L,along=FW,eye=E)
print('MASTER',len(me.vertices),len(me.polygons),'x',x.min(),x.max(),'w',abs(y[L==0]).max(),'h',z.min(),z.max(),'EYE',E,'fins',np.bincount(L))
b.ops.wm.save_as_mainfile(filepath=D+REV+'.blend')
