# The bat's furry skin, one continuous mesh: body, head and ears. blender -b -P build.py -- PACKET REV [voxel]
import bpy as b,sys,os
H=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,H);sys.dont_write_bytecode=True
from form import *
A=sys.argv[sys.argv.index('--')+1:];D,REV=A[0]+'/',A[1];VOX=float(A[2]) if len(A)>2 else 2.
b.ops.wm.read_factory_settings(use_empty=True)
def ear(s,n=26,k=18):
    e=EAR;R=np.array(e['root'],float);T=np.array(e['tip'],float);ax=T-R;L=np.linalg.norm(ax);ax/=L;f=np.array(e['face'],float);f-=ax*(f@ax);f/=np.linalg.norm(f);w=np.cross(ax,f);w=w if w[1]>0 else -w
    rows=[]
    for l in np.linspace(-.18,1,n):
        half=e['wide']*np.interp(l,[-.18,0,.18,.42,.66,.84,.95,1],[.50,.68,.94,1,.90,.68,.44,.20]);c=R+ax*L*l;a=np.linspace(-1,1,k);curl=e['curl']*np.interp(l,[-.18,0,.5,1],[1.25,1.15,.8,.15])
        # (hollow: the rims stand forward of the middle; the outer rim lower and fuller)
        mid=c+np.outer(a*half,w)+np.outer(curl*np.abs(a)**1.8*(half/e['wide']),f);t=e['thick']*np.sqrt(np.clip(1-np.abs(a)**6,.05,1))/2
        r=np.concatenate([mid+f*t[:,None],(mid-f*t[:,None])[::-1]]);r[:,1]*=s;rows.append(r)
    return rows
M=Mesh();M.rings(loft(TRUNK,n=56),0)
for c,r in HEAD:M.rings(ball(c,(r[0],r[1],r[2])),1)
for s in(-1,1):
    M.rings(ear(s),2);a,c,r=TRAGUS;M.rings(loft([(a[0],a[2],a[1],r*1.3,r*1.5),((a[0]+c[0])/2,(a[2]+c[2])/2,(a[1]+c[1])/2,r,r*1.5),(c[0],c[2],c[1],r*.7,r)],s,14),2)
me=b.data.meshes.new('Bat');me.from_pydata([tuple(v/100 for v in p) for p in M.V],[],M.F);me.update()
o=b.data.objects.new('Master',me);b.context.scene.collection.objects.link(o);b.context.view_layer.objects.active=o;o.select_set(True)
b.ops.object.mode_set(mode='EDIT');b.ops.mesh.select_all(action='SELECT');b.ops.mesh.normals_make_consistent();b.ops.object.mode_set(mode='OBJECT')
me.remesh_voxel_size=VOX/100;b.ops.object.voxel_remesh();me=o.data
def get(k):
    p=np.empty(len(me.vertices)*3,'f');me.vertices.foreach_get(k,p);return p.reshape(-1,3).astype(float)
def put(p):me.vertices.foreach_set('co',(p/100).astype('f').ravel());me.update()
def smooth(name,w,f,n):
    g=o.vertex_groups.new(name=name);q=np.rint(np.clip(w,0,1)*10)
    for l in range(1,11):
        i=np.where(q==l)[0]
        if len(i):g.add(i.tolist(),l/10,'REPLACE')
    k=o.modifiers.new(name,'SMOOTH');k.vertex_group=name;k.factor=f;k.iterations=int(n);b.ops.object.modifier_apply(modifier=k.name)
exec(open(H+'/face.py').read())
p=p+n*d[:,None];put(p);smooth('last',np.where(np.linalg.norm(np.stack([p[:,0],abs(p[:,1]),p[:,2]],1)-E,axis=1)<18,.0,.6),.5,4);me=o.data;p=get('co')*100;n=get('normal')
for f in me.polygons:f.use_smooth=True
x,y,h=p.T;Y=abs(y);exec(open(H+'/coat.py').read())
a=me.color_attributes.new('Coat','FLOAT_COLOR','POINT');a.data.foreach_set('color_srgb',np.concatenate([np.clip(COL,0,1),np.ones((len(COL),1))],1).astype('f').ravel());me.color_attributes.active_color=a
np.savez(D+'fields.npz',p=p,n=n,c=COL,eye=E,ear=EARW)
# the wings beside it, so the saved master is the whole bat
from parts import wings
W=wings(2);k=b.data.meshes.new('Wings');k.from_pydata([tuple(v/100) for v in W['p']],[],[tuple(map(int,f)) for f in W['F']]);k.update()
for f in k.polygons:f.use_smooth=True
c=k.color_attributes.new('Coat','FLOAT_COLOR','POINT');c.data.foreach_set('color_srgb',np.concatenate([W['c'],np.ones((len(W['c']),1))],1).astype('f').ravel());k.color_attributes.active_color=c
b.context.scene.collection.objects.link(b.data.objects.new('Wings',k))
print('MASTER',len(me.vertices),len(me.polygons),'x',x.min().round(),x.max().round(),'w',Y.max().round(),'h',h.min().round(),h.max().round(),'EYE',E.round(1))
b.ops.wm.save_as_mainfile(filepath=D+REV+'.blend')
