"""Replay Inspection.blend offline to package the close coat and editable studies."""
import bpy
from pathlib import Path
from mathutils import Vector
d=Path(bpy.data.filepath).parent
assert d.name=='coyote' and bpy.data.filepath.endswith('Inspection.blend')
s=bpy.context.scene
for o in list(s.objects):
    o.hide_set(True)
    o.hide_render=True
bpy.ops.import_scene.gltf(filepath=str(d/'Close.glb'))
skin=next(o for o in bpy.context.selected_objects if o.type=='MESH')
skin.name='Coyote • Autumn'
skin.location.x+=.01
assert len(skin.data.polygons)==12692
for p in skin.data.polygons:p.use_smooth=True
bpy.ops.file.pack_all()
for area in bpy.context.screen.areas:
    if area.type!='VIEW_3D':continue
    a=area.spaces.active
    a.overlay.show_overlays=False
    a.shading.type='SOLID'
    a.shading.color_type='TEXTURE'
    a.shading.light='STUDIO'
    r=a.region_3d
    r.view_perspective='ORTHO'
    r.view_rotation=Vector((-.55,1,-.12)).to_track_quat('-Z','Y')
    r.view_location=(.08,0,.41)
    r.view_distance=1.5
s.display.shading.color_type='TEXTURE'
s.display.shading.show_cavity=False
s.camera.hide_render=False
s.render.filepath=str(d/'packaged.png')
bpy.ops.render.render(write_still=True)
path=d/'Coyote.blend'
bpy.ops.wm.save_as_mainfile(filepath=str(path))
bpy.ops.wm.open_mainfile(filepath=str(path))
assert len(bpy.data.objects['Coyote • Autumn'].data.polygons)==12692
assert any(i.packed_file and i.size[0]==1536 for i in bpy.data.images)
print('Reopened coat, packed atlas and master',len(bpy.data.objects['Master'].data.vertices))
