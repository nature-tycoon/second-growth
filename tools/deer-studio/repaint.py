"""Synchronize packed viewport colour with the final game palette."""
import bpy,sys,runpy,numpy as np
from pathlib import Path
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here))
from pigment import colour
lab=runpy.run_path(str(here/'lab.py'))
obj=bpy.context.active_object
assert Path(bpy.data.filepath).stem==obj.name+'01'
lab['audit'](obj,obj.name+'Clay')
c=colour(lab['coords'](obj),obj.name=='Buck')
obj.data.color_attributes['Coat'].data.foreach_set('color_srgb',np.column_stack((c/255,np.ones(len(c)))).astype('f').ravel())
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(lab['out']/(obj.name+'02.blend')))
