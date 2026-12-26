"""Repose the reviewed 02 masters without changing their neutral mesh or coat."""
import bpy, runpy, sys
from pathlib import Path
import numpy as np
lab=runpy.run_path(str(Path(__file__).with_name('lab.py')))
out=lab['out']
obj=bpy.context.active_object
name=obj.name
assert name in ('Doe','Buck') and Path(bpy.data.filepath)==out/(name+'02.blend')
scene=bpy.context.scene
scene.frame_set(1)
pose,masks=lab['fit'](obj)
v=lab['coords'](obj)
skull=v[masks['skull']]
for i in range(1,7):
    p=pose(i/6)
    face=p[masks['skull']]
    u,_,vt=np.linalg.svd((skull-skull.mean(0)).T@(face-face.mean(0)))
    for mesh in scene.objects:
        if mesh.type!='MESH':continue
        point=p if mesh==obj else (lab['coords'](mesh)-skull.mean(0))@u@vt+face.mean(0)
        mesh.data.shape_keys.key_blocks[i].data.foreach_set('co',(point*lab['unit']).astype('f').ravel())
        mesh.data.update()
save=sys.argv[-1]=='save'
lab['audit'](obj,name+'03' if save else None,save)
(out/'DrinkDiagnostic.png').replace(out/(name+'03-motion.png'))
if save:
    path=out/(name+'03.blend')
    assert not path.exists()
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(path))
