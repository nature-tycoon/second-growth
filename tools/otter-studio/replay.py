"""Verify the evaluated Blender animation, including whiskers, against the approved fit."""
import sys
from pathlib import Path
import bpy
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parent))
from pose import D,fit
from stance import stance
from whiskers import whiskers
data=np.load(D/'form.npz')
v,f=data['v'],data['f']
wh,tri=whiskers()
all_v=np.vstack([v,wh])
all_f=np.vstack([f,len(v)+tri])
pose=fit(all_v,np.vstack([all_f[:,:2],all_f[:,1:]]))
scene=bpy.context.scene
assert scene.get('otter_lab')
for frame in range(1,62,4):
    scene.frame_set(frame)
    t=min(frame-1,61-frame,24)/24
    target=stance(all_v,pose(t),t)
    deps=bpy.context.evaluated_depsgraph_get()
    coords=[]
    for name in ['Master','Whiskers']:
        ob=scene.objects[name].evaluated_get(deps)
        a=np.empty(len(ob.data.vertices)*3,'f')
        ob.data.vertices.foreach_get('co',a)
        coords.append(a.reshape(-1,3)*1000)
    error=np.max(np.abs(np.vstack(coords)-target))
    assert error<.002,(frame,error)
print('All 16 evaluated samples match the fitted pose, including hold and recovery.')
