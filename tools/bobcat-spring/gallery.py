"""Inspect the actual texture and UVs in the exported static GLBs offline."""
from pathlib import Path
import bpy
from mathutils import Vector
out=Path(bpy.data.filepath).parent
s=bpy.context.scene
c=s.camera
s.frame_set(1)
s.render.resolution_x=s.render.resolution_y=480
s.display.render_aa='8'
s.display.shading.show_specular_highlight=False
s.display.shading.show_cavity=False
original=bpy.data.objects['Spring']
for level in ('Clay','Master','Close','Usual','Far'):
    if level in ('Clay','Master'):
        obj=original
        s.display.shading.color_type='SINGLE' if level=='Clay' else 'VERTEX'
        obj.hide_render=False
    else:
        s.display.shading.color_type='TEXTURE'
        bpy.ops.object.select_all(action='DESELECT')
        bpy.ops.import_scene.gltf(filepath=str(out/(level+'.glb')))
        obj,=[o for o in bpy.context.selected_objects if o.type=='MESH']
        rotation=obj.matrix_world.copy()
        obj.matrix_world=rotation.Rotation(-1.57079632679,4,'X')@rotation
        mat=obj.data.materials[0]
        mat.node_tree.nodes.active=next(n for n in mat.node_tree.nodes if n.type=='TEX_IMAGE')
    for name,direction in [('Front',(2,0,.04)),('Oblique',(1.55,-1.25,.14)),('Profile',(0,-2,.04)),('Body',(1.15,-2,.37))]:
        full=name=='Body'
        target=Vector((.031,0,.255) if full else (.303,0,.426))
        c.data.ortho_scale=.82 if full else .235
        c.location=target+Vector(direction)
        c.rotation_euler=(-Vector(direction)).to_track_quat('-Z','Y').to_euler()
        s.render.filepath=str(out/(level+name+'.png'))
        bpy.ops.render.render(write_still=True)
    obj.hide_render=True
