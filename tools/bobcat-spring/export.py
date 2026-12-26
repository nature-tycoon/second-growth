"""Pack the approved Blender keys and indexed UV skins for the instanced renderer."""
import bpy, numpy as np, sys, subprocess
from pathlib import Path
p=Path(bpy.data.filepath)
assert p.name=='Spring-v03.blend'
keys=bpy.data.objects['Spring'].data.shape_keys.key_blocks
def coords(i):
    a=np.empty(len(keys[i].data)*3,'f')
    keys[i].data.foreach_get('co',a)
    return a.reshape(-1,3)
base=coords(0)
np.save(p.parent/'folds.npy',np.stack([coords(i)-base for i in [3,6]]))
subprocess.run([sys.argv[-1],'-B',str(Path(__file__).with_name('pack.py')),str(p.parent)],check=True)
