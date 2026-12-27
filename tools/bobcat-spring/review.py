"""Render from an open Spring study, or replay offline with wildlife-blender.sh."""
import bpy
import numpy as np
from mathutils import Vector
from pathlib import Path
out=Path(bpy.data.filepath).parent
s=bpy.context.scene
o=bpy.data.objects['Spring']
def vertices(obj):
    a=np.empty(len(obj.data.vertices)*3,'f')
    obj.data.vertices.foreach_get('co',a)
    return a.reshape(-1,3)*100
s.frame_set(1)
base=vertices(o)
feet=base[:,2]<2
head=base[:,0]>32
drift=error=0
for f in range(1,62):
    s.frame_set(f)
    v=vertices(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    drift=max(drift,float(abs(v[feet]-base[feet]).max()))
    r=lambda p: np.linalg.norm(p[head]-p[head].mean(axis=0),axis=1)
    error=max(error,float(abs(r(v)-r(base)).max()))
    assert v[:,2].min()>-.01
    if f==25: clearance=float(v[head,2].min())
assert drift<.01 and error<.1 and 0<clearance<.5,(drift,error,clearance)
(out/'motion.txt').write_text(f'61 frames, cm. Foot drift {drift:.4f}, skull radial deviation {error:.4f}, muzzle clearance {clearance:.4f}\n')
for side,direction in enumerate([(0,-2,.055),(1.25,-1.8,.67)]):
    c=s.camera
    c.location=Vector((.045,0,.25))+Vector(direction)
    c.rotation_euler=(-Vector(direction)).to_track_quat('-Z','Y').to_euler()
    for f in range(1,26,2):
        s.frame_set(f)
        s.render.filepath=str(out/f'fold-{side}-{f}.png')
        bpy.ops.render.render(write_still=True)
