# Three levels from the saved master. blender -b REV.blend -P reduce.py -- PACKET OUT.js
import bpy as b,json,os,sys
from mathutils.kdtree import KDTree
H=os.path.dirname(os.path.abspath(__file__));BIRD=os.environ.get('BIRD',H);sys.path[:0]=[BIRD,H];sys.dont_write_bytecode=True   # BIRD: the folder with this bird's form, face and coat
from form import *
from parts import plumage,legs
A=sys.argv[sys.argv.index('--')+1:]
o=b.data.objects['Master'];me=o.data;b.context.view_layer.objects.active=o
for s in b.context.selected_objects:s.select_set(False)
o.select_set(True)
q=np.load(A[0]+'/fields.npz');P,N,C,E=q['p'],q['n'],q['base'],q['eye']
sheets=[plumage(o,P,N,d) for d in range(3)];stems=[legs(d) for d in range(3)]
kd=KDTree(len(P))
for i,p in enumerate(P):kd.insert(p,i)
kd.balance()
x,y,h=P.T;Y=abs(y)
g=o.vertex_groups.new(name='Keep');w=np.full(len(P),.08)
KEEP(w,x,Y,h);w[np.linalg.norm(np.stack([x,Y,h],1)-E,axis=1)<30]=.6
# hold points along the edges between colours, or the zones turn jagged
step=np.array([np.ptp(C[[j for _,j,_ in kd.find_n(P[i],14)]].mean(1)) if i%3==0 else 0. for i in range(len(P))])
for i in np.where(step>.05)[0]:
    for _,j,_ in kd.find_n(P[i],8):w[j]=max(w[j],min(.55,2.6*step[i]))
for l in range(1,10):
    i=np.where(np.rint(w*10)==l)[0]
    if len(i):g.add(i.tolist(),l/10,'REPLACE')
pre=o.modifiers.new('Pre','DECIMATE');pre.ratio=60000/(2*len(me.polygons));pre.vertex_group='Keep';pre.vertex_group_factor=.3;pre.invert_vertex_group=True
b.ops.object.modifier_apply(modifier='Pre');me=o.data;total=sum(len(f.vertices)-2 for f in me.polygons)
mod=o.modifiers.new('LOD','DECIMATE');mod.use_collapse_triangulate=True;mod.vertex_group='Keep';mod.invert_vertex_group=True
CREST_AT=globals().get('CREST_AT')                       # a crest hanging lower than the neck's bend still goes with the head
NP,LP=(NECK[0],0,NECK[1]),THIGH_JOINT;t0,t1,t2,t3,t4,t5=THIGH_EASE
NECK_LINE=globals().get('NECK_LINE');NECK_FROM=globals().get('NECK_FROM')   # NECK_FROM: how much of the neck's motion the skin takes here, 0 to 1, for a thick neck: the back behind it stays with the body
def along(p):
    if SKULL(p[0],p[2]):return 1.                          # SKULL: what goes with the head whole, a long bill above all
    L=np.array(NECK_LINE);q=np.array([p[0],p[2]]);a,b=L[:-1],L[1:];l=np.linalg.norm(b-a,axis=1);t=np.clip(((q-a)*(b-a)).sum(1)/l**2,0,1);d=np.linalg.norm(a+(b-a)*t[:,None]-q,axis=1);i=int(np.argmin(d))
    return float((l[:i].sum()+t[i]*l[i])/l.sum())
def joint(p):
    # part, pivot, how much of its motion the skin takes: the head from the neck up, the thigh into its leg
    if NECK_LINE:                                         # NECK_LINE: a long neck bends all along its own middle line, so its skin is numbered by how far along that it lies (rig.sneck)
        s=along(p)*(float(NECK_FROM(p[0],p[2])) if NECK_FROM else 1.)
        if s>.004:return 8,NP,s
        w=0.
    x,y,h=p;w=0. if NECK_LINE else float(S(((x-NECK[0])*.45+(h-NECK[1])*.89+NECK_EASE[0])/NECK_EASE[1]))
    if CREST_AT:w=max(w,float(CREST_AT(x,h)))
    if w>0:return 8,NP,w
    w=float(S((t0-h)/t1)*S((abs(y)-t2)/t3)*S((x-t4)/t5))
    if w>0:return (1 if y>0 else 2),(LP[0],LP[1]*(1 if y>0 else -1),LP[2]),w
    return 0,(0,0,0),0.
gm=lambda v:np.stack([v[:,0],v[:,2],-v[:,1]],1)          # Blender +y is the bird's left, which is -z in the game
at=lambda v:gm(np.asarray(v,float)-[X0,0,globals().get('SOLE',0)])*K          # SOLE: how high the ground stands in the picture, for a bird set lower on its legs
ints=lambda v:np.rint(v).astype(int).ravel().tolist()
out=[]
for lod,cap in enumerate(CAPS):
    sh,lg=sheets[lod],stems[lod];room=cap-len(sh[7])-len(lg[7]);mod.vertex_group_factor=(.35,.45,.6)[lod];ratio=(room-4)/total
    for _ in range(14):
        mod.ratio=ratio;b.context.view_layer.update();ev=o.evaluated_get(b.context.evaluated_depsgraph_get());me2=ev.to_mesh();me2.calc_loop_triangles();n=len(me2.loop_triangles)
        if n<=room:break
        ev.to_mesh_clear();ratio*=min(.97,(room-3)/n)
    p=np.array([v.co[:] for v in me2.vertices])*100;p[:,0]+=690;f=np.array([t.vertices[:] for t in me2.loop_triangles]);ev.to_mesh_clear()
    edges={}
    for t in f:
        for i in range(3):k=tuple(sorted((t[i],t[(i+1)%3])));edges[k]=edges.get(k,0)+1
    J=[joint(v) for v in p];near=[[i for _,i,_ in kd.find_n(v,16)] for v in p]
    nn=np.array([N[i].mean(0) for i in near]);cc=np.array([C[i[:6]].mean(0) for i in near])
    def beat(q):return float(S((abs(q[1])-BEAT[0])/BEAT[1]))       # how much of the wingbeat a point takes: none where it leaves the body
    def leg(part):return [part,(LP[0],LP[1]*(1 if part==1 else -1),LP[2]),1.]
    def fea(part):
        if part==5:return [5,tuple(FRAME.level(FRAME.world(np.array(TAIL_ROOT[0]),np.array(TAIL_ROOT[1]),0.))),1.]
        s=1 if part==6 else -1;v=open_wing(*ARM_ROOT);return [part,(v[0],v[1]*s,v[2]),1.]
    # in the game WING_L (6) and LEG_FL (1) sit at +z, the other side of Blender's +y
    flip={0:0,8:8,5:5,1:2,2:1,6:7,7:6}
    pos=np.concatenate([p,sh[0],lg[0]]);spread=np.concatenate([p,sh[1],lg[1]]);nor=np.concatenate([nn,sh[2],lg[2]]);snor=np.concatenate([nn,sh[3],lg[3]]);col=np.concatenate([cc,sh[4],lg[4]])
    uv=np.concatenate([np.zeros((len(p),3)),sh[5],lg[5]]);J+=[(lambda j:[j[0],j[1],beat(q) if k!=5 else 1.])(fea(k)) if k!=8 else [8,NP,float(sh.stay[i])] for i,(k,q) in enumerate(zip(sh[6],sh[1]))]+[leg(k) for k in lg[6]]
    F=np.concatenate([f,sh[7]+len(p),lg[7]+len(p)+len(sh[0])])
    print('LOD',cap,len(F),'skin',len(f),'feathers',len(sh[7]),'legs',len(lg[7]),'verts',len(pos),'open skin edges',sum(v!=2 for v in edges.values()),flush=True);assert len(F)<=cap
    unit=lambda v:v/(np.linalg.norm(v,axis=1)[:,None]+1e-9)
    piv=at(np.array([j[1] for j in J]));piv[[j[0]==0 for j in J]]=0
    a=len(p);z=a+len(sh[0])                              # only the feathers have a second pose
    out.append([ints(at(pos)*1000),ints(gm(unit(nor))*127),ints(np.clip(col,0,1)*255),[flip[int(j[0])] for j in J],ints(piv*100),[int(round(100*j[2])) for j in J],a,ints(at(spread[a:z])*1000),ints(gm(unit(snor[a:z]))*127),ints(uv[a:z]*100),F.ravel().tolist()])
open(A[1],'w').write('// Generated by tools/robin-studio/reduce.py: [xyz*1000, normal*127, sRGB, part, pivot*100, weight*100, first feather vertex, spread xyz*1000, spread normal*127, feather [along, across, kind]*100, triangles] for far, usual, close.\nexport default '+json.dumps(out,separators=(',',':'))+';\n')
