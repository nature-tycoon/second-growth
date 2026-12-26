# Brush rabbit, built fresh from side/quarter/front/rear.png. Side-view pixels: x forward, h = 778 - y, |y| half breadth.
import bpy as b, numpy as np, math as m, os, sys
D=os.path.dirname(os.path.abspath(__file__))+'/'
REV=sys.argv[sys.argv.index('--')+1]
X0=534;G=778
b.ops.wm.read_factory_settings(use_empty=True)
V=[];F=[]
def cut(P,sub):
    for _ in range(sub):
        P=np.vstack([P[0],np.stack([.75*P[:-1]+.25*P[1:],.25*P[:-1]+.75*P[1:]],1).reshape(-1,P.shape[1]),P[-1]])
    return P
def loft(rows,side=0,n=36,sub=3):
    # along a path: x, h, radius across the profile, half breadth, centre offset to the side
    P=cut(np.array([list(r)+[0]*(5-len(r)) for r in rows],float),sub)
    for i,(x,h,r,w,a) in enumerate(P):
        dx,dz=(P[min(i+1,len(P)-1)]-P[max(i-1,0)])[:2]; l=m.hypot(dx,dz) or 1; k=len(V)
        for j in range(n):
            t=j*2*m.pi/n; d=r*m.cos(t)
            V.append((x-dz*d/l,a*side+w*m.sin(t),h+dx*d/l))
            q=k+j;u=k+(j+1)%n
            if i:F.append((q-n,u-n,u,q))
        if i==0:F.append(tuple(reversed(range(k,k+n))))
    F.append(tuple(range(k,k+n)))
def trunk(rows,n=48,sub=4):
    # upright sections from the profile's top and bottom edges (image y), narrower above by q
    P=cut(np.array(rows,float),sub)
    for i,(x,t,o,w,q) in enumerate(P):
        k=len(V)
        for j in range(n):
            u=j*2*m.pi/n;c,s=m.cos(u),m.sin(u)
            V.append((x,w*s*(1-q*c),G-(t+o)/2+(o-t)/2*c))
            if i:F.append((k-n+j,k-n+(j+1)%n,k+(j+1)%n,k+j))
        if i==0:F.append(tuple(reversed(range(k,k+n))))
    F.append(tuple(range(k,k+n)))
# rump, back, belly and chest
trunk([(198,575,640,20,0),(206,520,672,72,0),(224,466,698,112,.05),(258,415,714,142,.1),(306,376,718,160,.12),(368,343,704,164,.14),(440,330,676,152,.15),(520,333,648,138,.15),(600,343,633,132,.15),(670,351,632,132,.14),(730,361,640,134,.12),(780,374,638,132,.1),(818,398,608,118,.06),(848,426,572,98,.02),(868,446,528,66,0),(876,462,500,34,0)])
# neck: up and forward out of the shoulders
loft([(650,320,100,116),(700,362,98,118),(742,402,92,112),(780,424,92,102),(822,420,84,90),(850,405,60,72)])
# skull, broad low in the cheeks and tapering to a deep muzzle
trunk([(728,335,392,38,0),(742,294,424,76,.05),(768,258,442,98,.14),(803,240,452,107,.2),(840,233,455,104,.26),(872,238,455,84,.3),(902,255,453,72,.26),(928,276,451,66,.17),(952,301,451,62,.08),(973,327,449,56,.04),(989,349,444,47,0),(999,367,431,31,0),(1004,383,412,10,0)])
# tail, a soft scoop held against the rump
loft([(278,92,24,30),(245,100,40,42),(212,118,42,44),(184,142,30,34),(164,158,15,18),(157,164,5,6)])
for s in (-1,1):
    # full haunch riding on the rump, folded shank, long flat foot
    loft([(396,316,30,22,118),(388,294,76,48,126),(372,244,120,66,134),(356,188,136,72,137),(350,138,124,66,140),(348,100,92,54,142),(345,72,40,36,143)],s)
    loft([(394,146,64,52,142),(356,98,54,48,143),(328,56,36,39,144),(320,34,28,31,144)],s)
    loft([(296,26,17,22,144),(318,32,30,32,144),(360,31,31,35,144),(420,26,26,37,144),(480,20,20,39,144),(516,15,15,38,144),(532,11,8,28,144)],s)
    # shoulder into a straight, slightly raked foreleg
    loft([(692,300,40,28,98),(692,250,74,48,100),(682,192,74,52,96),(680,144,54,45,84),(694,98,38,37,73),(712,62,29,32,67),(722,34,25,30,65)],s)
    loft([(700,20,16,24,65),(722,22,22,30,65),(756,19,19,36,65),(780,14,13,33,65),(790,10,8,24,65)],s)
    for j,e in zip((-1.5,-.5,.5,1.5),(-9,1,0,-8)):
        loft([(495,17,15,10,144+j*20),(518+e,16,15,11,144+j*21),(532+e,12,12,10,144+j*21),(541+e,8,5,5,144+j*21)],s,12,2)
        loft([(762,16,14,9,65+j*17),(784+e,15,14,10,65+j*18.5),(797+e,11,11,9.5,65+j*18.5),(806+e,7,5,5,65+j*18.5)],s,12,2)
    # leaf-shaped ear, its cup open forward and out
    R0=np.array([784.,48*s,506.]);T0=np.array([742.,121*s,682.])
    up=T0-R0;L=np.linalg.norm(up);up/=L
    ax=np.array([.5,.86*s,0]);ax-=up*ax.dot(up);ax/=np.linalg.norm(ax);rt=np.cross(up,ax)
    N=24;R=30;k=len(V)
    sw=np.array([0,.08,.2,.35,.5,.65,.78,.88,.95,.985,1]);ww=np.array([31,33,39,48,56,58,52,41,26,14,3])
    for shell in (0,1):
        for i in range(R+1):
            u=i/R;w=np.interp(u,sw,ww);cup=(1.05-.62*u)  # rolled into a tube at the root, opening to a dish
            for j in range(N+1):
                t=2*j/N-1;a=t*1.35*cup+0;rad=w/max(m.sin(min(1.35*cup,1.5)),.3)
                bow=-10*m.sin(m.pi*u)
                p=R0+up*(u*L)+rt*(rad*m.sin(a))+ax*(rad*(1-m.cos(a))-rad*(1-m.cos(1.35*cup))*.55+bow*.5)
                thick=6.5*(1-.4*abs(t)**3)*(1-.3*u)
                nn=ax*m.cos(a)-rt*m.sin(a)
                V.append(tuple(p+nn*(thick if shell else -thick)))
    W=N+1;B=k+(R+1)*W
    for i in range(R):
        for j in range(N):
            a=i*W+j;F.append((k+a,k+a+W,k+a+W+1,k+a+1));F.append((B+a,B+a+1,B+a+W+1,B+a+W))
        for j in (0,N):
            a=i*W+j;q=(k+a,B+a,B+a+W,k+a+W);F.append(q if j==0 else q[::-1])
    for i in (0,R):
        for j in range(N):
            a=i*W+j;q=(k+a,k+a+1,B+a+1,B+a);F.append(q if i==0 else q[::-1])
    loft([(812,462,46,34,38),(794,494,38,31,46),(776,532,26,24,56)],s,18,2)
me=b.data.meshes.new('Rabbit');me.from_pydata([((x-X0)/100,y/100,h/100) for x,y,h in V],[],F);me.update()
o=b.data.objects.new('Master',me);b.context.scene.collection.objects.link(o);b.context.view_layer.objects.active=o;o.select_set(True)
b.ops.object.mode_set(mode='EDIT');b.ops.mesh.select_all(action='SELECT');b.ops.mesh.remove_doubles(threshold=.0005);b.ops.mesh.normals_make_consistent();b.ops.object.mode_set(mode='OBJECT')
me.remesh_voxel_size=.024;b.ops.object.voxel_remesh();me=o.data
def co():
    p=np.empty(len(me.vertices)*3,'f');me.vertices.foreach_get('co',p);p=p.reshape(-1,3)*100
    return p[:,0]+X0,p[:,1],p[:,2]
def put(x,y,z):
    me.vertices.foreach_set('co',(np.stack([x-X0,y,z],1)/100).astype('f').ravel());me.update()
x,y,z=co();Y=abs(y)
# blend joins hard on the trunk, lightly on toes, ears, face and the haunch's front edge
S=lambda t:np.clip(t,0,1)**2*(3-2*np.clip(t,0,1))
earness=S((z-528)/22)
soft=S((z-34)/60)*(1-earness)*(1-.72*S((x-880)/70)*S((z-318)/20))
soft*=1-.6*np.exp(-((x-792)/45)**2)*S((z-470)/45)
soft*=1-.75*S((Y-112)/30)*S((x-440)/30)*S((520-x)/20)*S((z-90)/40)
for name,w,f,n in (('body',soft,.85,150),('all',np.ones(len(x)),.5,7)):
    g=o.vertex_groups.new(name=name)
    for lvl in range(11):
        idx=np.where(np.rint(w*10)==lvl)[0]
        if lvl and len(idx):g.add(idx.tolist(),lvl/10,'REPLACE')
    mod=o.modifiers.new(name,'SMOOTH');mod.vertex_group=name;mod.factor=f;mod.iterations=n
    b.ops.object.modifier_apply(modifier=mod.name)
me=o.data
if os.path.exists(D+'face.py'):exec(open(D+'face.py').read())
x,y,z=co();z=z-z.min()
z=np.where(z<9,z*.55,z-4.05)   # flatten the soles onto the ground
put(x,y,z)
for f in me.polygons:f.use_smooth=True
Y=abs(y)
if os.path.exists(D+'coat.py'):exec(open(D+'coat.py').read())
print('MASTER',len(me.vertices),len(me.polygons),'x',x.min(),x.max(),'w',Y.max(),'h',z.max())
b.ops.file.pack_all();b.ops.wm.save_as_mainfile(filepath=D+REV+'.blend')
