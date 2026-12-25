# Shared by every bird: one continuous skin from form.py, its face.py and coat.py, and the feathers beside it. blender -b -P build.py -- PACKET REV [voxel]
import bpy as b,os,sys
from mathutils.kdtree import KDTree
H=os.path.dirname(os.path.abspath(__file__));BIRD=os.environ.get('BIRD',H);sys.path[:0]=[BIRD,H];sys.dont_write_bytecode=True   # BIRD: the folder with this bird's form, face and coat
from form import *
A=sys.argv[sys.argv.index('--')+1:];D,REV=A[0]+'/',A[1];VOX=float(A[2]) if len(A)>2 else 2.5
VOX*=globals().get('FINE',1)                      # FINE: a finer sculpt, for a bill or neck too thin for the usual one
b.ops.wm.read_factory_settings(use_empty=True)
M=Mesh()                                            # labels: 0 trunk, 1 head and bill, 2 thigh
M.rings(loft(TRUNK,n=56),0)
for c,r in HEAD:M.rings(ball(c,r),1)
M.rings(loft(BILL,n=24),1)
for s in(-1,1):M.rings(loft(THIGH,s,24),2)
for r in globals().get('CREST',[]):M.rings(loft(r,n=24),1)      # a crest: feather lobes that fuse into the head
me=b.data.meshes.new('Bird');me.from_pydata([((x-690)/100,y/100,h/100) for x,y,h in M.V],[],M.F);me.update()
o=b.data.objects.new('Master',me);b.context.scene.collection.objects.link(o);b.context.view_layer.objects.active=o;o.select_set(True)
b.ops.object.mode_set(mode='EDIT');b.ops.mesh.select_all(action='SELECT');b.ops.mesh.normals_make_consistent();b.ops.object.mode_set(mode='OBJECT')
me.remesh_voxel_size=VOX/100;b.ops.object.voxel_remesh();me=o.data
def co():
    p=np.empty(len(me.vertices)*3,'f');me.vertices.foreach_get('co',p);p=p.reshape(-1,3)*100;p[:,0]+=690;return p
def nrm():
    n=np.empty(len(me.vertices)*3,'f');me.vertices.foreach_get('normal',n);return n.reshape(-1,3)
def put(p):q=p.copy();q[:,0]-=690;me.vertices.foreach_set('co',(q/100).astype('f').ravel());me.update()
def smooth(name,w,f,n):
    g=o.vertex_groups.new(name=name);q=np.rint(w*10)
    for l in range(1,11):
        i=np.where(q==l)[0]
        if len(i):g.add(i.tolist(),l/10,'REPLACE')
    k=o.modifiers.new(name,'SMOOTH');k.vertex_group=name;k.factor=f;k.iterations=n;b.ops.object.modifier_apply(modifier=k.name)
exec(open(BIRD+'/face.py').read())
q=p+n*d[:,None];put(q)
p=co();n=nrm();x,y,h=p.T
for f in me.polygons:f.use_smooth=True
exec(open(BIRD+'/coat.py').read())
a=me.color_attributes.new('Coat','FLOAT_COLOR','POINT');a.data.foreach_set('color_srgb',np.concatenate([np.clip(COL,0,1),np.ones((len(COL),1))],1).astype('f').ravel());me.color_attributes.active_color=a
np.savez(D+'fields.npz',p=p,n=n,c=COL,base=BASE,eye=E)
# wings, tail and legs beside it, folded, so the saved master is the whole bird
from parts import plumage,legs
for name,arr in(('Plumage',plumage(o,p,n,2)),('Legs',legs(2))):
    P,Q,PN,QN,CC,UV,PART,F=arr
    for pose,pts in((name,P),)+(((name+'Open',Q),) if name=='Plumage' else ()):
        k=b.data.meshes.new(pose);k.from_pydata([((v[0]-690)/100,v[1]/100,v[2]/100) for v in pts],[],[tuple(map(int,f)) for f in F]);k.update()
        for f in k.polygons:f.use_smooth=True
        c=k.color_attributes.new('Coat','FLOAT_COLOR','POINT');c.data.foreach_set('color_srgb',np.concatenate([CC,np.ones((len(CC),1))],1).astype('f').ravel());k.color_attributes.active_color=c
        ob=b.data.objects.new(pose,k);b.context.scene.collection.objects.link(ob);ob.hide_render=pose.endswith('Open')
print('MASTER',len(me.vertices),len(me.polygons),'x',x.min(),x.max(),'w',abs(y).max(),'h',h.min(),h.max(),'EYE',E)
b.ops.wm.save_as_mainfile(filepath=D+REV+'.blend')
