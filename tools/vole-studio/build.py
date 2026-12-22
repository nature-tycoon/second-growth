# Townsend's vole, built fresh from side/quarter/front.png. Side-view pixels: x forward, h = 780 - y.
import bpy as b, numpy as np, math as m, os, sys
D=os.path.dirname(os.path.abspath(__file__))+'/'
REV=sys.argv[sys.argv.index('--')+1]
b.ops.wm.read_factory_settings(use_empty=True)
V=[];F=[]
def loft(rows,side=0,n=36,sub=3):
    # x, h, radius across the profile, half breadth, optional centre offset to the side
    P=np.array([list(r)+[0]*(5-len(r)) for r in rows],float)
    for _ in range(sub):
        P=np.vstack([P[0],np.stack([.75*P[:-1]+.25*P[1:],.25*P[:-1]+.75*P[1:]],1).reshape(-1,5),P[-1]])
    for i,(x,h,r,w,a) in enumerate(P):
        dx,dz=(P[min(i+1,len(P)-1)]-P[max(i-1,0)])[:2]; l=m.hypot(dx,dz) or 1; k=len(V)
        for j in range(n):
            t=j*2*m.pi/n; d=r*m.cos(t)
            V.append((x-dz*d/l,a*side+w*m.sin(t),h+dx*d/l))
            q=k+j;u=k+(j+1)%n
            if i:F.append((q-n,u-n,u,q))
        if i==0:F.append(tuple(reversed(range(k,k+n))))
    F.append(tuple(range(k,k+n)))
# trunk to nose: upright sections from the profile's top and bottom edges, widest low down like the front view
def trunk(rows,n=48,sub=4):
    P=np.array(rows,float)
    for _ in range(sub):
        P=np.vstack([P[0],np.stack([.75*P[:-1]+.25*P[1:],.25*P[:-1]+.75*P[1:]],1).reshape(-1,P.shape[1]),P[-1]])
    for i,(x,t,o,w,q) in enumerate(P):
        k=len(V)
        for j in range(n):
            u=j*2*m.pi/n;c,s=m.cos(u),m.sin(u)
            V.append((x,w*s*(1-q*c),780-(t+o)/2+(o-t)/2*c))
            if i:F.append((k-n+j,k-n+(j+1)%n,k+(j+1)%n,k+j))
        if i==0:F.append(tuple(reversed(range(k,k+n))))
    F.append(tuple(range(k,k+n)))
trunk([(378,548,582,14,0),(383,512,622,60,0),(396,470,662,112,.05),(424,424,698,158,.1),(468,374,726,198,.14),(535,320,745,228,.16),(622,276,749,242,.17),(715,260,742,238,.17),(800,268,734,223,.17),(870,278,728,206,.17),(930,266,722,190,.17),(985,242,708,178,.17),(1030,229,676,169,.17),(1068,226,628,160,.16),(1105,231,576,152,.16),(1140,244,534,141,.16),(1175,268,509,125,.18),(1207,298,499,106,.22),(1236,330,494,87,.2),(1260,360,484,67,.12),(1277,383,468,47,.05),(1287,398,444,27,0),(1291,408,428,10,0)])
loft([(540,112,38,38),(470,84,33,33),(410,64,30,30),(330,48,25,25),(260,38,21,21),(212,26,16,16),(186,18,7,7)])
for s in (-1,1):
    # haunch rides on the rump and closes low over a long flat foot
    loft([(470,215,60,30,130),(520,215,145,72,146),(610,208,176,100,154),(720,204,160,98,158),(805,208,104,66,156),(835,210,40,20,146)],s)
    loft([(690,150,80,60,152),(672,90,50,48,166),(660,50,32,34,172),(655,34,24,28,174)],s)
    loft([(622,24,22,24,174),(650,25,25,31,176),(700,22,21,36,178),(745,17,16,37,180),(764,12,11,30,181)],s)
    # shoulder cone running into a short forearm and hand
    loft([(985,330,50,30,96),(990,270,92,62,100),(1000,205,82,62,104),(1003,145,68,55,106),(1000,95,50,43,106),(998,58,35,33,105),(1000,30,24,26,104)],s)
    loft([(976,20,18,22,104),(1000,21,21,28,104),(1035,17,17,33,105),(1056,12,11,27,106)],s)
    for j,e in zip((-1.5,-.5,.5,1.5),(-8,2,0,-10)):
        loft([(735,15,13,9,180+j*18),(765+e,14,13,10,181+j*20),(785+e,11,11,10,181+j*21),(797+e,7,5,5,181+j*21)],s,12,2)
        loft([(1028,14,12,8,105+j*16),(1052+e,13,12,9,106+j*18),(1072+e,10,10,9,106+j*19),(1083+e,7,5,5,106+j*19)],s,12,2)
    # round ear: a cupped dish facing forward and out
    k=len(V); N=28;R=9
    ax=np.array([.72,.68*s,.08]);ax/=np.linalg.norm(ax)
    up=np.array([-.12,.22*s,1.]);up-=ax*up.dot(ax);up/=np.linalg.norm(up); rt=np.cross(up,ax)
    c=np.array([1096,138*s,470.])
    for shell in (0,1):
        for i in range(R+1):
            r=i/R
            for j in range(N):
                t=j*2*m.pi/N
                depth=(20*r*r-14) if shell else (24*r*r-30)*1.0
                q=c+rt*(44*r*m.cos(t))+up*(50*r*m.sin(t))+ax*(depth+(0 if shell==0 else 2))
                V.append(tuple(q))
    for shell in (0,1):
        for i in range(R):
            for j in range(N):
                a=k+shell*(R+1)*N+i*N; q=[a+j,a+(j+1)%N,a+N+(j+1)%N,a+N+j]
                F.append(q if shell else q[::-1])
    for j in range(N):
        a=k+R*N;c2=k+(2*R+1)*N;F.append((a+j,c2+j,c2+(j+1)%N,a+(j+1)%N))
    loft([(1052,430,30,24,100),(1072,446,30,22,112),(1086,452,20,14,122)],s,16,2)
me=b.data.meshes.new('Vole');me.from_pydata([((x-760)/100,y/100,h/100) for x,y,h in V],[],F);me.update()
o=b.data.objects.new('Master',me);b.context.scene.collection.objects.link(o);b.context.view_layer.objects.active=o;o.select_set(True)
b.ops.object.mode_set(mode='EDIT');b.ops.mesh.select_all(action='SELECT');b.ops.mesh.remove_doubles(threshold=.0005);b.ops.mesh.normals_make_consistent();b.ops.object.mode_set(mode='OBJECT')
me.remesh_voxel_size=.022;b.ops.object.voxel_remesh();me=o.data
def co():
    p=np.empty(len(me.vertices)*3,'f');me.vertices.foreach_get('co',p);p=p.reshape(-1,3)*100
    return p[:,0]+760,p[:,1],p[:,2]
x,y,z=co();Y=abs(y)
# blend joins hard on the trunk, lightly on toes, ears and nose
soft=np.clip((z-30)/50,0,1)*np.clip((np.hypot(np.hypot((x-1096),(z-474)),(Y-136))-52)/30,0,1)*np.clip((1262-x)/50,.15,1)
for name,w,f,n in (('body',soft,.85,170),('all',np.ones(len(x)),.5,9)):
    g=o.vertex_groups.new(name=name)
    for lvl in range(11):
        idx=np.where(np.rint(w*10)==lvl)[0]
        if lvl and len(idx):g.add(idx.tolist(),lvl/10,'REPLACE')
    mod=o.modifiers.new(name,'SMOOTH');mod.vertex_group=name;mod.factor=f;mod.iterations=n
    b.ops.object.modifier_apply(modifier=mod.name)
me=o.data
exec(open(D+'face.py').read()) if os.path.exists(D+'face.py') else None
x,y,z=co();z=z-z.min()
z=np.where(z<9,z*.55+0*z,z-4.05)   # flatten the soles onto the ground
me.vertices.foreach_set('co',(np.stack([x-760,y,z],1)/100).astype('f').ravel());me.update()
for f in me.polygons:f.use_smooth=True
exec(open(D+'coat.py').read())
print('MASTER',len(me.vertices),len(me.polygons),'x',x.min(),x.max(),'w',Y.max(),'h',z.max())
b.ops.wm.save_as_mainfile(filepath=D+REV+'.blend')
