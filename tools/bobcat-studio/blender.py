"""Run via Blender Lab in a fresh window, with packet set to the packet path."""
from pathlib import Path
import bpy
import numpy as np
from mathutils import Vector

root=Path(packet)
scene=bpy.context.scene
if bpy.data.filepath or set(scene.objects.keys())!={'Cube','Camera','Light'}:
    raise RuntimeError('Start a fresh Blender Lab window')
for item in scene.objects:
    item.hide_set(True)
    item.hide_render=True
data=np.load(root/'portrait.npz')
mesh=bpy.data.meshes.new('Lynx rufus')
mesh.vertices.add(len(data['face']))
mesh.vertices.foreach_set('co',data['face'].ravel())
faces=data['faces']
mesh.loops.add(faces.size)
mesh.loops.foreach_set('vertex_index',faces.ravel())
mesh.polygons.add(len(faces))
mesh.polygons.foreach_set('loop_start',np.arange(0,faces.size,3,dtype='i'))
mesh.polygons.foreach_set('use_smooth',np.ones(len(faces),bool))
mesh.update(calc_edges=True)
obj=bpy.data.objects.new('Master',mesh)
scene.collection.objects.link(obj)
bpy.context.view_layer.objects.active=obj
obj.select_set(True)
obj.shape_key_add(name='Portrait')
for name,key in [('Original sculpt','original'),('Reach','pose13'),('Drink','pose25')]:
    shape=obj.shape_key_add(name=name,from_mix=False)
    shape.value=0.0
    shape.data.foreach_set('co',data[key].ravel())
    if key!='original':
        for frame,values in [(1,(0,0)),(13,(1,0)),(25,(0,1)),(37,(0,1)),(49,(1,0)),(61,(0,0))]:
            shape.value=values[key=='pose25']
            shape.keyframe_insert('value',frame=frame)
for name in ['previous','coat']:
    attr=mesh.color_attributes.new(name=name,type='BYTE_COLOR',domain='POINT')
    rgba=np.ones((len(mesh.vertices),4),'f')
    rgba[:,:3]=data[name]
    attr.data.foreach_set('color_srgb',rgba.ravel())
mesh.color_attributes.active_color_index=1
mesh.color_attributes.render_color_index=1
mat=bpy.data.materials.new('Spotted winter coat')
mat.use_nodes=True
nodes=mat.node_tree.nodes
paint=nodes.new('ShaderNodeVertexColor')
paint.layer_name='coat'
paint.location=(-550,300)
bsdf=nodes.get('Principled BSDF')
mat.node_tree.links.new(paint.outputs[0],bsdf.inputs['Base Color'])
bsdf.inputs['Roughness'].default_value=.78
mesh.materials.append(mat)
scene.frame_end=61
for f,n in [(1,'Portrait'),(13,'Reach'),(25,'Drink'),(37,'Lift'),(61,'Rest')]:
    scene.timeline_markers.new(n,frame=f)
scene.frame_set(1)
scene.render.engine='BLENDER_WORKBENCH'
scene.view_settings.view_transform='Standard'
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        space=area.spaces.active
        space.overlay.show_overlays=False
        space.shading.color_type='VERTEX'
        rv=space.region_3d
        rv.view_location=(0,0,.29)
        rv.view_distance=1.18
        rv.view_perspective='ORTHO'
        rv.view_rotation=Vector((-.54,1,-.12)).to_track_quat('-Z','Y')
scene.display.shading.color_type='VERTEX'
scene.display.shading.show_specular_highlight=False
scene.display.shading.show_cavity=True
scene.display.shading.cavity_type='WORLD'
scene.display.shading.curvature_ridge_factor=.4
scene.display.shading.cavity_valley_factor=.6
scene.display.matcap_ssao_distance=.016
scene.display.render_aa='8'
scene.render.resolution_percentage=100
scene.render.film_transparent=True
cam=scene.camera
cam.data.type='ORTHO'
def view(direction,point,width):
    cam.location=Vector(point)+Vector(direction)*2
    cam.rotation_euler=(-Vector(direction)).to_track_quat('-Z','Y').to_euler()
    cam.data.ortho_scale=width
view((.55,-1,.15),(0,0,.29),1.04)
obj.active_shape_key_index=0
