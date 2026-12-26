"""Offline preview of the reduced skins. Validate motion before rendering."""
import bpy
import numpy as np
from pathlib import Path
from mathutils import Vector
out=Path(bpy.data.filepath).parent
s=bpy.context.scene
s.frame_set(1)
master=bpy.data.objects['Spring']
master.hide_render=True
s.display.shading.color_type='TEXTURE'
s.render.resolution_x=640
s.render.resolution_y=460
s.display.render_aa='8'
s.display.shading.show_specular_highlight=False
s.display.shading.show_cavity=False

def coords(data):
    a=np.empty(len(data)*3,'f')
    data.foreach_get('co',a)
    return a.reshape(-1,3)

basis=coords(master.data.vertices)
keys=master.data.shape_keys.key_blocks
for level in ('Far','Usual','Close'):
    data=np.load(out/(level+'.npz'))
    v=data['v']
    idx,w=data['index'],data['weight']
    assert np.max(np.linalg.norm(v-basis[idx[:,0]],axis=1))<.009
    mesh=bpy.data.meshes.new(level)
    mesh.from_pydata(v.tolist(),[],data['mapping'].tolist())
    mesh.update()
    mesh.polygons.foreach_set('use_smooth',np.ones(len(mesh.polygons),dtype=bool))
    mesh.uv_layers.new().data.foreach_set('uv',data['loops'].astype('f').ravel())
    obj=bpy.data.objects.new(level,mesh)
    s.collection.objects.link(obj)
    mat=bpy.data.materials.new(level)
    mat.use_nodes=True
    tex=mat.node_tree.nodes.new('ShaderNodeTexImage')
    tex.image=bpy.data.images.load(str(out/(level+'.png')))
    mat.node_tree.nodes.active=tex
    mat.node_tree.links.new(tex.outputs['Color'],mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
    mesh.materials.append(mat)
    for key in keys:
        target=obj.shape_key_add(name=key.name)
        offset=coords(key.data)-basis
        posed=v+np.sum(offset[idx]*w[:,:,None],axis=1)
        target.data.foreach_set('co',posed.astype('f').ravel())
    mesh.shape_keys.animation_data_create()
    mesh.shape_keys.animation_data.action=master.data.shape_keys.animation_data.action
    mesh.shape_keys.animation_data.action_slot=master.data.shape_keys.animation_data.action_slot
    feet=v[:,2]<.018
    face=v[:,0]>.32
    drift=error=0
    clearance=1
    def radius(p):
        return np.linalg.norm(p[face]-p[face].mean(axis=0),axis=1)
    for frame in range(1,62):
        s.frame_set(frame)
        p=coords(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.vertices)
        drift=max(drift,np.max(abs(p[feet]-v[feet])))
        error=max(error,np.max(abs(radius(p)-radius(v))))
        clearance=min(clearance,p[face,2].min())
        if level=='Close' and frame<=25:
            for i,view in enumerate([(0,-2,.06),(1.48,-1.7,.64)]):
                c=s.camera
                c.data.ortho_scale=.846
                c.location=Vector((.037,0,.252))+Vector(view)
                c.rotation_euler=(-Vector(view)).to_track_quat('-Z','Y').to_euler()
                s.render.filepath=str(out/f'drink-{i}-{frame}.png')
                bpy.ops.render.render(write_still=True)
    print(f'{level} drift {drift*1000:.3f} mm, skull deviation {error*1000:.3f} mm, clearance {clearance*1000:.3f} mm',flush=True)
    assert drift<.0001 and error<.001 and 0<clearance<.005
    obj.hide_render=True
