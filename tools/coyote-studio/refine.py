import numpy as np,bpy
from pathlib import Path
out=Path(bpy.data.filepath).parent
assert out.name=='coyote' and bpy.data.filepath.endswith('v02.blend')
o=bpy.data.objects['Master']
m=o.data
v=np.empty(len(m.vertices)*3,'f')
m.vertices.foreach_get('co',v)
x,z,y=v.reshape(-1,3).T
x=x*1000+800
y=854-y*1000
# Thicken the brush normal to its centreline, leaving the hind hock free.
weight=np.clip((525-x)/57,0,1)*np.clip((63-abs(z)*1000)/21,0,1)*np.clip((y-320)/110,0,1)
x+=.43*weight*(x-420+.43*(y-575))
z*=1+.12*weight
x+=np.clip((y-778)/41,0,1)*np.clip((x-np.where(x>800,1010,470))/65,0,1)*13
z*=1-.12*np.exp(-((x-1215)/65)**2-((y-242)/45)**2)
v.reshape(-1,3)[:,0]=(x-800)*.001
m.vertices.foreach_set('co',v)
band=o.vertex_groups.new(name='Ruff')
w=np.clip((x-1110)/57,0,1)*np.clip((1295-x)/35,0,1)*np.clip((y-157)/48,0,1)*np.clip((349-y)/44,0,1)
for i in range(1,21):
    band.add(np.where(np.rint(w*20)==i)[0].tolist(),i/20,'REPLACE')
mod=o.modifiers.new('Ruff','SMOOTH')
mod.vertex_group=band.name
mod.factor=.9
mod.iterations=170
bpy.ops.object.modifier_apply(modifier=mod.name)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'v03.blend'))
