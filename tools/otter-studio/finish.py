import sys,bpy,numpy as np
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from pose import D,fit
from wildlife_drink import animate
from whiskers import whiskers
scene=bpy.context.scene
assert scene['otter_lab'] and Path(bpy.data.filepath).parent==D
obj=bpy.data.objects['Master']
rgb=np.load(D/'color.npy')/255
obj.data.color_attributes['River coat'].data.foreach_set('color_srgb',np.c_[rgb,np.ones(len(rgb))].astype('f').ravel())
v,f=whiskers()
me=bpy.data.meshes.new('Vibrissae')
me.from_pydata((v*.001).tolist(),[],f.tolist())
o=bpy.data.objects.new('Whiskers',me)
scene.collection.objects.link(o)
col=me.color_attributes.new(name='River coat',type='BYTE_COLOR',domain='POINT')
for q in col.data: q.color_srgb=(.95,.82,.67,1)
me.materials.append(obj.data.materials[0])
o.shape_key_add(name='Rest')
data=np.load(D/'form.npz')
full=np.vstack([data['v'],v])
edges=np.vstack([data['f'][:,0:2],f[:,0:2]+len(data['v'])])
# The solver needs all edges and all vertices in the shared rest frame.
edges=np.vstack([edges,data['f'][:,1:],f[:,1:]+len(data['v'])])
sample=fit(full,edges)
animate(o,scene,lambda t:sample(t)[-len(v):],.001)
scene.frame_set(1)
target=D/'Ripple-v02.blend'
assert not target.exists()
bpy.ops.wm.save_as_mainfile(filepath=str(target))
