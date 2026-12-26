# Western pond turtle, built fresh from side/quarter/front/rear/top.png. blender -b -P build.py -- PACKET REV [voxel]
import bpy as b,numpy as np,math as m,os,sys
from mathutils.kdtree import KDTree
H=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,H);sys.dont_write_bytecode=True
from form import *
A=sys.argv[sys.argv.index('--')+1:];D,REV=A[0]+'/',A[1];VOX=float(A[2]) if len(A)>2 else 3.
b.ops.wm.read_factory_settings(use_empty=True)
V=[];F=[];L=[]   # label: 0 skin, 1 carapace, 2 plastron, 3 head and neck, 4 tail, 5 foreleg, 6 hind leg, 7 claw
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
def loft(rows,label,side=1,n=32,sub=3,sq=1.):
    # x, h, y centre; half height, half breadth. Sections stand across the path.
    P=refine(np.array(rows,float),sub);R=[]
    T=np.gradient(P[:,:3],axis=0);T/=np.linalg.norm(T,axis=1)[:,None]+1e-9
    for p,t in zip(P,T):
        w=np.cross(t,[0,1,0]);w=w/np.linalg.norm(w) if np.linalg.norm(w)>.35 else np.array([0,0,1.])
        w=w if w[2]>0 else -w
        u=np.cross(w,t)
        a=np.arange(n)*2*m.pi/n;c,s=np.cos(a),np.sin(a)
        c=np.sign(c)*abs(c)**sq;s=np.sign(s)*abs(s)**sq
        q=p[:3]+np.outer(c*p[3],u)+np.outer(s*p[4],w)
        R.append([(x,y*side,h) for x,h,y in q])
    rings(R,label)
def upright(rows,label,n=48,sub=3):
    # x, top, bottom, half breadth, how much narrower the top is
    R=[]
    for x,t,o,w,q in refine(np.array(rows,float),sub):
        a=np.arange(n)*2*m.pi/n
        R.append([(x,w*m.sin(u)*(1-q*m.cos(u)),(t+o)/2+(t-o)/2*m.cos(u)) for u in a])
    rings(R,label)
# carapace: low smooth dome on an oval plan, narrow flared rim
rimx=[250,300,430,530,620,780,860,940,985];rimh=[205,200,176,163,160,174,196,232,262]
N=160;R=[]
def ring(r,top):
    out=[]
    for j in range(N):
        a=j*2*m.pi/N;c,s=m.cos(a),m.sin(a);k=(abs(c)**2.4+abs(s)**2.4)**(-1/2.4)
        ex=CX+AX*c*k;x=CX+AX*c*k*r;y=AY*s*k*r;h=np.interp(ex,rimx,rimh)
        if top:
            f=.84*(1-r**2.3)**.62+.16*(1-r**1.7)
            z=h+(393-h)*f+9*m.exp(-((r-.97)/.05)**2)*(1-f)
            x+=22*(1-r)
        else:z=h-13*S((1-r)/.05)+34*S((.95-r)/.25)
        out.append((x,y,z))
    return out
rr=[.02,.08,.16,.24,.32,.4,.48,.56,.64,.7,.76,.8,.84,.88,.91,.94,.965,.985,1.]
R=[ring(r,1) for r in rr]+[ring(r,0) for r in (.995,.98,.95,.9,.84,.76,.68)]
rings(R,1)
# plastron, the bridge to the shell, and the soft body between
loft([(292,132,0,8,60),(335,120,0,13,128),(450,99,0,15,166),(620,92,0,15,182),(800,95,0,15,182),(900,108,0,15,168),(975,132,0,13,122),(1016,146,0,9,58)],2,n=64,sq=.8)
loft([(490,132,0,30,180),(550,132,0,46,240),(680,130,0,50,254),(790,140,0,46,236),(858,150,0,30,175)],2,n=64,sq=.75)
loft([(300,178,0,28,70),(360,178,0,48,150),(470,185,0,66,205),(640,195,0,70,215),(830,190,0,66,198),(930,196,0,64,140),(985,214,0,54,88)],0,n=48)
upright([(930,276,150,80,0),(985,288,158,74,0),(1022,299,168,66,0),(1052,314,186,62,0),(1080,332,206,65,.03),(1106,345,224,71,.08),(1136,353,238,74,.12),(1163,357,250,69,.16),(1188,357,264,58,.16),(1208,355,276,46,.12),(1223,350,284,34,.06),(1232,342,290,23,0),(1236,331,298,11,0)],3)
loft([(350,186,0,40,46),(300,178,0,37,41),(255,160,0,29,31),(205,133,0,20,21),(155,106,0,12,12),(118,92,0,7,7),(104,89,0,3,3)],4,n=24)
for s in (-1,1):
    loft([(872,152,112,40,54),(898,144,152,44,54),(924,120,188,48,50),(938,90,208,50,48),(934,50,214,45,45),(940,24,216,32,44)],5,s)
    loft([(906,24,215,24,40),(945,22,218,23,47),(982,16,222,17,50),(1004,10,225,10,44)],5,s)
    loft([(456,150,112,42,60),(432,142,164,46,60),(406,122,204,52,55),(384,94,228,52,51),(368,52,238,45,46),(374,24,241,32,46)],6,s)
    loft([(336,24,238,24,38),(372,22,242,23,48),(414,16,249,17,54),(440,10,253,10,48)],6,s)
    for j in range(5):
        q=j-2;x=1000-5*q*q;y=225+q*19
        loft([(x-34,15,y-q*3,12,9),(x-4,12,y,10,8.5),(x+10,9,y+q*1.5,7.5,7)],5,s,14,2)
        loft([(x+6,11,y+q,6,5.5),(x+20,9.5,y+q*2.2,4.6,4),(x+33,5,y+q*3.4,2.4,2)],7,s,10,2)
    for j in range(4):
        q=j-1.5;x=440-7*q*q;y=255+q*25
        loft([(x-40,16,y-q*3,13,11),(x-4,12,y,10,10),(x+11,9,y+q*2,7.5,8)],6,s,14,2)
        loft([(x+7,11,y+q,6.2,5.8),(x+23,9.5,y+q*3,4.8,4.2),(x+38,5,y+q*5,2.4,2)],7,s,10,2)
me=b.data.meshes.new('Turtle');me.from_pydata([((x-CX)/100,y/100,h/100) for x,y,h in V],[],F);me.update()
o=b.data.objects.new('Master',me);b.context.scene.collection.objects.link(o);b.context.view_layer.objects.active=o;o.select_set(True)
b.ops.object.mode_set(mode='EDIT');b.ops.mesh.select_all(action='SELECT');b.ops.mesh.normals_make_consistent();b.ops.object.mode_set(mode='OBJECT')
# labels by nearest original surface, sampled at face centres and corners
pts=[];lab=[]
for f in me.polygons:
    if len(f.vertices)==4:pts.append(f.center[:]);lab.append(L[f.vertices[0]])
pts+= [v.co[:] for v in me.vertices];lab+=L
kd=KDTree(len(pts))
for i,p in enumerate(pts):kd.insert(p,i)
kd.balance();lab=np.array(lab)
me.remesh_voxel_size=VOX/100;b.ops.object.voxel_remesh();me=o.data
def co():
    p=np.empty(len(me.vertices)*3,'f');me.vertices.foreach_get('co',p);p=p.reshape(-1,3)*100
    return p[:,0]+CX,p[:,1],p[:,2]
def normals():
    n=np.empty(len(me.vertices)*3,'f');me.vertices.foreach_get('normal',n);return n.reshape(-1,3)
def put(x,y,z):me.vertices.foreach_set('co',(np.stack([x-CX,y,z],1)/100).astype('f').ravel());me.update()
T=lab[[kd.find(v.co)[1] for v in me.vertices]]
x,y,z=co()
hard=np.isin(T,(1,2,7))
w=np.where(hard,.0,1.)*np.clip((z-26)/40,.12,1)*np.clip((1235-x)/70,.15,1)
def smooth(name,w,f,n):
    g=o.vertex_groups.new(name=name);q=np.rint(w*10)
    for l in range(1,11):
        i=np.where(q==l)[0]
        if len(i):g.add(i.tolist(),l/10,'REPLACE')
    k=o.modifiers.new(name,'SMOOTH');k.vertex_group=name;k.factor=f;k.iterations=n;b.ops.object.modifier_apply(modifier=k.name)
smooth('skin',w,.8,int(45*(3/VOX)**2));smooth('all',np.where(T==7,.3,1.),.5,int(14*3/VOX));me=o.data
# face, on the continuous skin along its own normals
x,y,z=co();Y=abs(y);nr=normals();g=lambda a:np.exp(-a*a);head=T==3
i=np.argmin((x-EYE[0])**2+(z-EYE[1])**2+1e6*((y<25)|~head));E=np.array([x[i],y[i],z[i]])
e=np.sqrt((x-E[0])**2+(Y-E[1])**2+(1.12*(z-E[2]))**2)/15
d=-5*g(e/2.)+np.where(e<1,11*np.sqrt(np.clip(1-e*e,0,1)),0)
d+=4.2*g((e-1.42)/.3)*(1+.6*np.clip((z-E[2])/18,-1,1))                       # lids, heavier above
front=S((x-1205)/20)
d-=front*5*g(np.hypot(Y-9.5,z-340)/4.2)                                       # nostrils
mouth=S((x-1150)/14);li=z-lip(x)
d-=4.5*g(li/3.2)*mouth
d+=2.5*g((li-9)/8)*mouth*S((x-1170)/30)                                       # beak edge over the jaw
d+=4*g((x-1128)/30)*g((z-292)/26)*S((Y-40)/15)                                # cheek
d+=np.where((x>985)&(x<1085),1.8*np.sin((x+.25*z)/6.2),0)*S((x-985)/20)*S((1085-x)/25)*.55 # loose neck folds
d=np.where(head,d,0)
x+=nr[:,0]*d;y+=nr[:,1]*d;z+=nr[:,2]*d
z=z-z.min();put(x,y,z)
flat=np.stack([x,y,z],1);fn=normals().copy()
seam,_,_,r=scutes(x,abs(y));top=(T==1)&(fn[:,2]>-.15)
d=np.where(top,-3.2*np.exp(-(seam/4.)**2)+1.6*S(seam/45),0)
mid=(T==2)&(fn[:,2]<-.4)
d-=np.where(mid,2.5*np.exp(-(y/4.)**2)+2.5*np.exp(-((abs((x-640)/118-np.round((x-640)/118)))*118/4)**2),0)
put(x+fn[:,0]*d,y+fn[:,1]*d,z+fn[:,2]*d)
for f in me.polygons:f.use_smooth=True
exec(open(H+'/coat.py').read())
np.savez(D+'fields.npz',flat=flat,fn=fn,label=T,eye=E)
print('MASTER',len(me.vertices),len(me.polygons),'x',x.min(),x.max(),'w',abs(y).max(),'h',z.max(),'EYE',E)
b.ops.wm.save_as_mainfile(filepath=D+REV+'.blend')
