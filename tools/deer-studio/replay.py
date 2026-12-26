import runpy
from pathlib import Path
import bpy
lab=runpy.run_path(str(Path(__file__).with_name('lab.py')))
obj=bpy.context.active_object
lab['audit'](obj,obj.name+('03' if Path(bpy.data.filepath).stem==obj.name+'03' else 'Clay'))
import numpy as np
def read(key):
    a=np.empty(len(key.data)*3,'f')
    key.data.foreach_get('co',a)
    return a.reshape(-1,3)/.0014
np.save(lab['out']/(obj.name+'Keys.npy'),np.stack([read(key) for key in obj.data.shape_keys.key_blocks]))
