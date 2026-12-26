import bpy,sys,numpy as np
from pathlib import Path
root=Path(__file__).resolve().parent
sys.path.insert(0,str(root))
from pose import D,fit
from wildlife_drink import preview,animate
sc=bpy.context.scene
if bpy.data.filepath or bpy.data.is_dirty or set(bpy.data.objects.keys()) != {'Camera','Light','Cube'}:
    raise RuntimeError('Start a clean dedicated Blender Lab session')
sc['otter_lab']=True
for o in list(sc.objects): bpy.data.objects.remove(o,do_unlink=True)
data=np.load(D/'form.npz')
v,f=data['v'],data['f']
me=bpy.data.meshes.new('Lontra')
me.from_pydata((v*.001).tolist(),[],f.tolist())
ob=bpy.data.objects.new('Master',me)
sc.collection.objects.link(ob)
bpy.context.view_layer.objects.active=ob
ob.select_set(True)
bpy.ops.object.shade_smooth()
e=np.empty(len(me.edges)*2,'i')
me.edges.foreach_get('vertices',e)
pose=fit(v,e.reshape(-1,2))
ob.shape_key_add(name='Rest')
animate(ob,sc,pose,.001)
preview([pose(t) for t in (0,.5,1)],str(D/'lab.png'),0)
sc.frame_set(25)
rgb=np.load(D/'color.npy')/255
col=me.color_attributes.new(name='River coat',type='BYTE_COLOR',domain='POINT')
col.data.foreach_set('color_srgb',np.c_[rgb,np.ones(len(rgb))].astype('f').ravel())
mat=bpy.data.materials.new('Chestnut and buff')
mat.use_nodes=True
nt=mat.node_tree
node=nt.nodes.new('ShaderNodeVertexColor')
node.layer_name=col.name
nt.links.new(node.outputs[0],nt.nodes.get('Principled BSDF').inputs['Base Color'])
me.materials.append(mat)
sc.frame_set(1)
sc.display.shading.color_type='VERTEX'
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.shading.color_type='VERTEX'
        area.spaces.active.region_3d.view_location=(.85,0,.29)
        area.spaces.active.region_3d.view_distance=1.45
        area.spaces.active.overlay.show_overlays=False
bpy.ops.file.pack_all()
