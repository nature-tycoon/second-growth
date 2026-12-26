"""Place the actual 36-frame game shader cycles beside the hidden editable master."""
import bpy,json,numpy as np
from pathlib import Path
from mathutils import Vector
d=Path(bpy.data.filepath).parent
assert d.name=='coyote' and bpy.data.filepath.endswith('v04.blend')
s=bpy.context.scene
master=bpy.data.objects['Master']
master.hide_set(True)
master.hide_render=True
data=json.loads((d/'Close.json').read_text())
v=np.array(data['verts'])[:,4:7]
def convert(p):
    return np.ascontiguousarray(p[..., [0,2,1]]*[.0222,-.0222,.0222]+[.01,0,0],dtype='f')
poses=convert(np.fromfile(d/'Close.bin',dtype='f').reshape(3,36,len(v),3))
mesh=bpy.data.meshes.new('Coyote Close')
indices=np.array(data['faces'])
mesh.from_pydata(convert(v).tolist(),[],indices.reshape(-1,3).tolist())
uv=mesh.uv_layers.new()
uv.data.foreach_set('uv',np.ascontiguousarray(np.array(data['uv']).reshape(-1,2)[indices]*[1,-1]+[0,1],dtype='f').ravel())
mat=bpy.data.materials.new('Autumn')
mat.use_nodes=True
nt=mat.node_tree
tex=nt.nodes.new('ShaderNodeTexImage')
tex.image=bpy.data.images.load(str(d/'Close.png'))
tex.image.pack()
nt.links.new(tex.outputs[0],nt.nodes.get('Principled BSDF').inputs['Base Color'])
nt.nodes.active=tex
mesh.materials.append(mat)
o=bpy.data.objects.new('Coyote • Walk and gallop',mesh)
s.collection.objects.link(o)
bpy.context.view_layer.objects.active=o
o.select_set(True)
bpy.ops.object.shade_smooth()
o.shape_key_add(name='Neutral')
for start,name,seq in [(1,'Walk',poses[0]),(37,'Gallop',poses[2])]:
    s.timeline_markers.new(name,frame=start)
    for i,xyz in enumerate(seq):
        key=o.shape_key_add(name=f'{name} {i+1:02}',from_mix=False)
        key.data.foreach_set('co',xyz.ravel())
        for offset,val in [(-1,0),(0,1),(1,0)]:
            key.value=val
            key.keyframe_insert('value',frame=start+i+offset)
bend=json.loads((d.parents[2]/'coyote-studio/bend.json').read_text())
assert len(bend['drink'])==len(v)
o.shape_key_add(name='Drink study',from_mix=False).data.foreach_set('co',convert(np.array(bend['drink'])).ravel())
o.data.shape_keys.key_blocks['Drink study'].value=0
s.frame_start,s.frame_end,s.render.fps=1,72,30
s.frame_set(1)
s.render.engine='BLENDER_WORKBENCH'
s.render.resolution_percentage=100
s.render.resolution_x,s.render.resolution_y=640,400
s.display.shading.color_type='TEXTURE'
cam=bpy.data.cameras.new('Profile')
c=bpy.data.objects.new('Profile',cam)
s.collection.objects.link(c)
s.camera=c
cam.type='ORTHO'
cam.ortho_scale=1.65
c.location=(0,-2,.43)
c.rotation_euler=Vector((0,1,0)).to_track_quat('-Z','Y').to_euler()
c.hide_set(True)
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        a=area.spaces.active
        a.overlay.show_overlays=False
        a.shading.type='SOLID'
        a.shading.color_type='TEXTURE'
        a.region_3d.view_rotation=c.rotation_euler.to_quaternion()
        a.region_3d.view_perspective='ORTHO'
        a.region_3d.view_location=(0,0,.42)
        a.region_3d.view_distance=1.58
bpy.ops.wm.save_as_mainfile(filepath=str(d/'Coyote-v04.blend'))
for i in [1,60]:
    s.frame_set(i)
    s.render.filepath=str(d/f'blender{i}.png')
    bpy.ops.render.render(write_still=True)
s.frame_set(1)
