# A sitting frog, built fresh from its side/top/front/rear/quarter.png. [FROG=redlegged] blender -b -P build.py -- PACKET REV [voxel]
import bpy as b,numpy as np,math as m,os,sys
from mathutils.kdtree import KDTree
H=os.path.dirname(os.path.abspath(__file__));sys.dont_write_bytecode=True
OWN=os.path.join(H,'..',os.environ.get('FROG','treefrog')+'-studio');sys.path.insert(0,H);sys.path.insert(0,OWN)
# (another frog's form.py may set these: how a digit swells along its length, its tip, and webbed toes: how far out the skin reaches)
KNOB=[(0,1.35),(.2,1.2),(.45,1.),(.66,1.02),(.95,.95)];PAD=(20,10.5);WEB=0
from form import *
A=sys.argv[sys.argv.index('--')+1:];D,REV=A[0]+'/',A[1];VOX=float(A[2]) if len(A)>2 else 3.
b.ops.wm.read_factory_settings(use_empty=True)
V=[];F=[];L=[]   # label: 0 trunk and head, 1 thigh, 2 shin, 3 hind foot, 4 foreleg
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
def loft(rows,label,side,n=28,sub=3):
    P=refine(np.array(rows,float),sub);R=[];T=np.gradient(P[:,:3],axis=0);T/=np.linalg.norm(T,axis=1)[:,None]+1e-9
    for p,t in zip(P,T):
        w=np.cross(t,[0,1,0]);w=w/np.linalg.norm(w) if np.linalg.norm(w)>.35 else np.array([0,0,1.])
        w=w if w[2]>0 else -w
        u=np.cross(w,t);a=np.arange(n)*2*m.pi/n
        q=p[:3]+np.outer(np.cos(a)*p[3],u)+np.outer(np.sin(a)*p[4],w)
        x,y=(unfold(q[:,0],q[:,2],label) if 1<=label<=3 else (q[:,0],q[:,2]))
        R.append([(X,Y*side,h) for X,Y,h in zip(x,y,q[:,1])])
    rings(R,label)
def ball(c,r,label,side):
    a=np.linspace(-1.45,1.45,14);loft([(c[0]+r[0]*m.sin(t),c[1],c[2],r[1]*m.cos(t),r[2]*m.cos(t)) for t in a],label,side,sub=1)
R=[]
for x,t,o,w,q in refine(np.array(BODY,float),3):
    a=np.arange(64)*2*m.pi/64;c,s=np.cos(a),np.sin(a);sq=.88
    R.append([(x,w*np.sign(v)*abs(v)**sq*(1-q*u),(t+o)/2+(t-o)/2*np.sign(u)*abs(u)**.94) for u,v in zip(c,s)])
rings(R,0)
def digit(root,tip,size,label,side):
    x0,h0,y0=root;x1,y1=tip;d=lambda t:(x0+(x1-x0)*t,y0+(y1-y0)*t);r=DIGIT*size
    loft([(d(t)[0],h0*(1-t)+10*t+5*m.sin(m.pi*t),d(t)[1],r*k,r*k*1.05) for t,k in KNOB],label,side,16,2)
    ball((d(.94)[0],9,d(.94)[1]),(PAD[0]*size,PAD[1],PAD[0]*size),label,side)
for s in (-1,1):
    ball(BROW[0],BROW[1],0,s);ball(EYE,(EYE_R,EYE_R,EYE_R),0,s)
    loft(THIGH,1,s);loft(SHIN,2,s);loft(TARSUS,3,s);loft(ARM,4,s)
    ball(KNEE,(41,42,39),1,s);ball(ANKLE,(35,37,32),2,s)
    for x,y,k in TOES:digit(FOOT,(x,y),k,3,s)
    for a,c in zip(TOES,TOES[1:]) if WEB else ():                                # a thin sheet from toe to toe
        at=lambda e,t:np.array([FOOT[0]+(e[0]-FOOT[0])*t,FOOT[2]+(e[1]-FOOT[2])*t]);loft([(*((at(a,t)+at(c,t))/2)[:1],14-5*t,((at(a,t)+at(c,t))/2)[1],7.5,np.linalg.norm(at(a,t)-at(c,t))/2+2) for t in np.linspace(.12,WEB,4)],3,s,16,1)
    for x,y,k in FINGERS:digit(HAND,(x,y),k,4,s)
me=b.data.meshes.new('Frog');me.from_pydata([((x-CX)/100,y/100,h/100) for x,y,h in V],[],F);me.update()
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
        s=np.stack([np.bincount(ed[:,0],f[ed[:,1],j],len(T))+np.bincount(ed[:,1],f[ed[:,0],j],len(T)) for j in range(f.shape[1])],1)
        f=.4*f+.6*s/deg[:,None]
    return f
def smooth(name,w,f,n):
    g=o.vertex_groups.new(name=name);q=np.rint(w*10)
    for l in range(1,11):
        i=np.where(q==l)[0]
        if len(i):g.add(i.tolist(),l/10,'REPLACE')
    k=o.modifiers.new(name,'SMOOTH');k.vertex_group=name;k.factor=f;k.iterations=n;b.ops.object.modifier_apply(modifier=k.name)
x,y,z=co();eye=np.sqrt((x-EYE[0])**2+(z-EYE[1])**2+(abs(y)-EYE[2])**2)
w=np.where(T==0,1.,np.clip((z-24)/40,.06,1.))*np.where(abs(y)>EYE[2]+4,np.clip((eye-46)/16,.12,1),1)
smooth('skin',w,.8,int(38*(3/VOX)**2));smooth('all',np.where((eye<49)&(abs(y)>EYE[2]+4),.3,np.where((T>0)&(z<24),.6,1.)),.5,max(1,int(6*(3/VOX)**2)));me=o.data
exec(open((OWN if os.path.exists(OWN+'/face.py') else H)+'/face.py').read())
# each point's share of the hip, knee and ankle, or of the shoulder
x,y,z=co();Y=abs(y);side=np.where(y<0,-1.,1.)
def along(a,c):                                  # distance along a segment from joint a toward joint c, seen from above
    d=np.array([c[0]-a[0],c[2]-a[2]]);n=np.linalg.norm(d);d/=n;return (x-a[0])*d[0]+(Y-a[2])*d[1]
hind=(T>=1)&(T<=3);toe=moved((700.,10.,278.),3)
W=np.zeros((len(x),4))
W[:,0]=np.where(hind,np.where(T==1,S((along(HIP,KNEE_O)-10)/80),1),0)
W[:,1]=np.where(T==1,S((along(KNEE_O,HIP)*-1+46)/92),np.where(T==2,S((along(KNEE_O,ANKLE_O)+46)/92),(T==3)*1.))
W[:,2]=np.where(T==2,S((along(ANKLE_O,KNEE_O)*-1+36)/72),np.where(T==3,S((along(ANKLE_O,toe)+36)/72),0))
W[:,3]=np.where(T==4,S(np.hypot(x-SHOULDER[0],np.hypot(z-SHOULDER[1],Y-SHOULDER[2]))/90-.25),0)
W[:,[0,3]]=soften(W[:,[0,3]],16);W[:,[1,2]]=soften(W[:,[1,2]],26);W[W<.004]=0;W[W>.996]=1
opened=np.stack([x,y,z],1);X,Yf=fold(x,Y,W);y=Yf*side;x=X;z=z-z.min();opened[:,2]-=opened[:,2].min()
# (shading from the open pose, turned with the skin: the folded knees would pinch it)
n0=normals().copy();turn=-(W[:,:3]@np.array(OPEN));nx,ny=n0[:,0],n0[:,1]*side;fn=np.stack([nx*np.cos(turn)-ny*np.sin(turn),(nx*np.sin(turn)+ny*np.cos(turn))*side,n0[:,2]],1)
put(x,y,z)
for f in me.polygons:f.use_smooth=True
exec(open(OWN+'/coat.py').read())
a=me.color_attributes.new('Coat','FLOAT_COLOR','POINT');a.data.foreach_set('color_srgb',np.clip(C,0,1).ravel());me.color_attributes.active_color=me.color_attributes['Coat']
for n,q in (('Open',(opened-[CX,0,0])/100),('Joints',W[:,:3])):a=me.attributes.new(n,'FLOAT_VECTOR','POINT');a.data.foreach_set('vector',q.astype('f').ravel())
np.savez(D+'fields.npz',sit=np.stack([x,y,z],1),open=opened,fn=fn,label=T,w=W,coat=C)
print('MASTER',len(me.vertices),len(me.polygons),'x',x.min(),x.max(),'w',abs(y).max(),'h',z.max(),'knee',KNEE_O,'ankle',ANKLE_O)
b.ops.wm.save_as_mainfile(filepath=D+REV+'.blend')
