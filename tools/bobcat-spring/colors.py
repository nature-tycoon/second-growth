import bpy, numpy as np
from pathlib import Path
folder=Path(__file__).parent
exec((folder/'paint.py').read_text())
obj=bpy.data.objects['Spring']
mesh=obj.data
V=np.empty(len(mesh.vertices)*3,'f')
mesh.vertices.foreach_get('co',V)
rgb=paint(V.reshape(-1,3)*100)
attr=mesh.color_attributes.get('Autumn') or mesh.color_attributes.new(name='Autumn',type='FLOAT_COLOR',domain='POINT')
attr.data.foreach_set('color',np.column_stack((rgb**2.2,np.ones(len(rgb)))).astype('f').ravel())
mesh.color_attributes.active_color=attr
mesh.update()
s=bpy.context.scene
s.display.shading.color_type='VERTEX'
s.display.shading.show_cavity=False
s.display.shading.show_specular_highlight=False
