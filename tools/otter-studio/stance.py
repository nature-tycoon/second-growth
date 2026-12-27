"""Lengthen the lumbar region, lower the stance, and carry the paddle aft."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
import numpy as np
from pose import ramp
def stance(rest,posed,t=0):
    x,y,z=rest.T
    u,v,w=posed.T.copy()
    u-=.46*np.maximum(0,1100-x)-.19*np.maximum(0,600-x)
    # Smoothly lift the tail out behind the rump, preserving its taper.
    base=np.interp(x,[95,180,280,390,480,580,685],[46,47.5,56,90.5,155.5,259,313.5])
    tail=ramp(680,491,x)
    height=162+44*ramp(145,510,x)+15*ramp(235,95,x)+.76*(w-base)
    low=w*.83
    neck=ramp(1120,1330,x)*ramp(65,310,z)
    w=low+neck*(w-80-low)
    # A rigid head settles to the same waterline at full reach.
    w+=neck*80*t
    w+=tail*(height-w)
    v*=1+.23*tail
    return np.array([u,v,w]).T

if __name__=='__main__':
    import sys
    from pose import D
    if 'bpy' in sys.modules:
        import bpy
        scene=bpy.context.scene
        assert scene['otter_lab'] and Path(bpy.data.filepath).name=='Ripple-v02.blend'
        for ob in scene.objects:
            me=ob.data
            coords=np.empty(3*len(me.vertices),'f')
            me.vertices.foreach_get('co',coords)
            rest=coords.reshape(-1,3).copy()*1000
            me.vertices.foreach_set('co',(stance(rest,rest)*.001).astype('f').ravel())
            for i,key in enumerate(me.shape_keys.key_blocks):
                key.data.foreach_get('co',coords)
                value=stance(rest,coords.reshape(-1,3)*1000,i/6)
                key.data.foreach_set('co',(value*.001).astype('f').ravel())
            me.update()
        scene.frame_set(1)
        assert not (D/'Ripple-v03.blend').exists()
        bpy.ops.wm.save_as_mainfile(filepath=str(D/'Ripple-v03.blend'))
