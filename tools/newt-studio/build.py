# A standing newt, built fresh from its side/top/front/rear/quarter.png. blender -b -P build.py -- PACKET REV [voxel]
import bpy as b,numpy as np,math as m,os,sys
from mathutils.kdtree import KDTree
H=os.path.dirname(os.path.abspath(__file__));sys.dont_write_bytecode=True;sys.path.insert(0,H)
from form import *
A=sys.argv[sys.argv.index('--')+1:];D,REV=A[0]+'/',A[1];VOX=float(A[2]) if len(A)>2 else 3.
b.ops.wm.read_factory_settings(use_empty=True)
V=[];F=[];L=[]   # label: 0 trunk, head and tail, 1 foreleg, 2 hind leg
def refine(P,sub):
    for _ in range(sub):P=np.vstack([P[0],np.stack([.75*P[:-1]+.25*P[1:],.25*P[:-1]+.75*P[1:]],1).reshape(-1,P.shape[1]),P[-1]])
    return P
def rings(R,label):
    n=len(R[0])
    for i,r in enumerate(R):
        k=len(V);V.extend(map(tuple,r));L.extend([label]*n)
        if i:F.extend((k-n+j,k-n+(j+1)%n,k+(j+1)%n,k+j) for j in range(n))
        else:F.append(tuple(reversed(range(k,k+n))))
    F.append(tuple(range(k,k+n)))
def loft(rows,label,side,n=28,sub=3,fat=1):
    P=refine(np.array(rows,float),sub);R=[];T=np.gradient(P[:,:3],axis=0);T/=np.linalg.norm(T,axis=1)[:,None]+1e-9
    for p,t in zip(P,T):
        w=np.cross(t,[0,1,0]);w=w/np.linalg.norm(w) if np.linalg.norm(w)>.35 else np.array([0,0,1.])
        w=w if w[2]>0 else -w
        u=np.cross(w,t);a=np.arange(n)*2*m.pi/n
        q=p[:3]+np.outer(np.cos(a)*p[3]*fat,u)+np.outer(np.sin(a)*p[4]*fat,w);R.append([(X,Y*side,h) for X,h,Y in q])
    rings(R,label)
def ball(c,r,label,side):
    a=np.linspace(-1.45,1.45,14);loft([(c[0]+r[0]*m.sin(t),c[1],c[2],r[1]*m.cos(t),r[2]*m.cos(t)) for t in a],label,side,sub=1)
R=[]
for x,t,o,w,q in refine(np.array(BODY,float),3):
    a=np.arange(64)*2*m.pi/64;R.append([(x,w*np.sign(v)*abs(v)**.92*(1-q*u),(t+o)/2+(t-o)/2*u) for u,v in zip(np.cos(a),np.sin(a))])
rings(R,0)
def digit(root,tip,size,label,side):
    x0,h0,y0=root;x1,y1=tip;r=DIGIT*size
    loft([(x0+(x1-x0)*t,h0*(1-t)+9*t+4*m.sin(m.pi*t),y0+(y1-y0)*t,r*k,r*k*1.08) for t,k in [(0,1.35),(.25,1.22),(.5,1.08),(.75,1.),(.93,.92),(1.,.6)]],label,side,16,2)
for s in (-1,1):
    ball(EYE,(EYE_R,)*3,0,s);loft(ARM,1,s,fat=1.09);loft(LEG,2,s,fat=1.09)
    for x,y,k in FINGERS:digit(HAND,(x,y),k,1,s)
    for x,y,k in TOES:digit(FOOT,(x,y),k,2,s)
me=b.data.meshes.new('Newt');me.from_pydata([((x-CX)/100,y/100,h/100) for x,y,h in V],[],F);me.update()
o=b.data.objects.new('Master',me);b.context.scene.collection.objects.link(o);b.context.view_layer.objects.active=o;o.select_set(True)
b.ops.object.mode_set(mode='EDIT');b.ops.mesh.select_all(action='SELECT');b.ops.mesh.normals_make_consistent();b.ops.object.mode_set(mode='OBJECT')
kd=KDTree(len(V))
for i,v in enumerate(me.vertices):kd.insert(v.co,i)
kd.balance();L=np.array(L)
me.remesh_voxel_size=VOX/100;b.ops.object.voxel_remesh();me=o.data
def co():
    p=np.empty(len(me.vertices)*3,'f');me.vertices.foreach_get('co',p);p=p.reshape(-1,3)*100.;return p[:,0]+CX,p[:,1],p[:,2]
def normals():
    n=np.empty(len(me.vertices)*3,'f');me.vertices.foreach_get('normal',n);return n.reshape(-1,3)
def put(x,y,z):me.vertices.foreach_set('co',(np.stack([x-CX,y,z],1)/100).astype('f').ravel());me.update()
T=L[[kd.find(v.co)[1] for v in me.vertices]]
ed=np.empty(len(me.edges)*2,'i');me.edges.foreach_get('vertices',ed);ed=ed.reshape(-1,2);deg=np.bincount(ed.ravel(),minlength=len(T))
def soften(f,n):                                 # spread a field over the skin
    f=f.astype(float).reshape(len(T),-1)
    for _ in range(int(n*(3/VOX)**2)+1):
        s=np.stack([np.bincount(ed[:,0],f[ed[:,1],j],len(T))+np.bincount(ed[:,1],f[ed[:,0],j],len(T)) for j in range(f.shape[1])],1);f=.4*f+.6*s/deg[:,None]
    return f
def smooth(name,w,f,n):
    g=o.vertex_groups.new(name=name);q=np.rint(w*10)
    for l in range(1,11):
        i=np.where(q==l)[0]
        if len(i):g.add(i.tolist(),l/10,'REPLACE')
    k=o.modifiers.new(name,'SMOOTH');k.vertex_group=name;k.factor=f;k.iterations=n;b.ops.object.modifier_apply(modifier=k.name)
x,y,z=co();Y=abs(y);eye=np.sqrt((x-EYE[0])**2+(z-EYE[1])**2+(Y-EYE[2])**2)
thin=S((x+10)/160)                                # (the tail's edge and tip would shrink away)
w=np.where(T==0,.15+.85*thin,np.clip((z-20)/40,.05,1.))*np.where(Y>EYE[2],np.clip((eye-25)/14,.12,1),1)
smooth('skin',w,.8,int(34*(3/VOX)**2));smooth('all',np.where((T>0)&(z<22),.5,.3+.7*thin),.5,max(1,int(5*(3/VOX)**2)));me=o.data
# face relief on the continuous skin, along its own normals; eye, nostril and lip line are drawn per pixel in the game
x,y,z=co();Y=abs(y);nr=normals();g=lambda a:np.exp(-a*a);head=(T==0)&(x>1060)
e2=np.hypot(x-EYE[0],z-EYE[1]);out=S((Y-50)/16)
d=-2.*g((e2-28)/5)*out+2.6*g((e2-33)/6)*S((z-EYE[1]+6)/16)*out+1.8*g((e2-33)/5)*S((EYE[1]-6-z)/12)*out   # a shallow socket, a low lid above and below
li=z-lip(x);mouth=S((x-1098)/22)
d+=mouth*(-3.2*g(li/4)+1.4*g((li-10)/9)+2.*g((li+20)/18)*S((1235-x)/50))                        # lip over the jaw
d-=2.6*g(np.sqrt((x-NOSTRIL[0])**2+(z-NOSTRIL[1])**2+(Y-NOSTRIL[2])**2)/5)
d+=4.*g((x-1088)/34)*g((z-118)/26)*S((Y-60)/20)                                   # the jaw's muscle, at the back of the head
d-=3.*g((x-1022)/22)*S((z-90)/30)                                                 # and the neck just behind it
d=np.where(head|(T==0)&(x>980),d,0);put(x+nr[:,0]*d,y+nr[:,1]*d,z+nr[:,2]*d)
# each point's share of its leg's swing (1 at the foot), and of the foot's own turn
x,y,z=co();Y=abs(y);z=z-z.min()
W=np.zeros((len(x),2))
for l,j,e in ((1,SHOULDER,WRIST),(2,HIP,ANKLE)):
    q=T==l;far=(Y-j[2]+8)/(e[2]-j[2]-14);low=(j[1]-z)/(j[1]-e[1]-10);W[q,0]=S(np.maximum(far,0)*.5+np.maximum(low,0)*.5)[q];W[q,1]=S((54-z)/22)[q]
W[:,:1]=soften(W[:,:1],14);W[:,1:]=soften(W[:,1:],4);W[(T>0)&(z<30),0]=1;W[(T>0)&(z<33),1]=1;W[W<.004]=0;W[W>.99]=1;W[T==0,1]=0
put(x,y,z);fn=normals().copy()
for f in me.polygons:f.use_smooth=True
exec(open(H+'/coat.py').read())
a=me.color_attributes.new('Coat','FLOAT_COLOR','POINT');a.data.foreach_set('color_srgb',np.clip(C,0,1).ravel());me.color_attributes.active_color=me.color_attributes['Coat']
a=me.attributes.new('Legs','FLOAT_VECTOR','POINT');a.data.foreach_set('vector',np.c_[W,T].astype('f').ravel())
np.savez(D+'fields.npz',p=np.stack([x,y,z],1),fn=fn,label=T,w=W,coat=C)
print('MASTER',len(me.vertices),'x',x.min(),x.max(),'w',Y[T==0].max(),Y.max(),'h',z.max(),'belly',z[T==0].min())
b.ops.wm.save_as_mainfile(filepath=D+REV+'.blend')
