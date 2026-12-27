"""Blender relief passes, painted preview, antler stage collection and shape-key replay."""
import runpy,sys
from pathlib import Path
import bpy,numpy as np
here=Path(__file__).resolve().parent
globals().update({k:v for k,v in runpy.run_path(str(here/'lab.py')).items() if not k.startswith('_')})
sys.path.insert(0,str(here))
from pigment import colour
obj=bpy.context.active_object
name=obj.name
assert name in ['Doe','Buck'] and Path(bpy.data.filepath).stem==name+'Clay'
obj.shape_key_clear()
v=coords(obj)
x,y,z=v.T
Y=abs(y)
def g(a,b):return np.exp(-a*a-b*b)
u=(x-473)*.84-(Y-(49 if name=='Doe' else 53))*.54
h=z-711+.14*u
r=np.hypot(u/14,h/9)
mask=ramp(18,35,Y)*ramp(431,451,x)
relief=mask*(-5.2*g(u/24,h/16)+7*np.exp(-1.5*r*r)+3.6*np.exp(-((r-1.18)/.26)**2)+4*g(u/23,(h-16)/8))
# The leather and two wings grow out of the bridge. Sink nares and pinch the mouth.
nose=g((x-554)/15,(z-662)/12)
pit=g((x-556)/6,(z-662)/4)*ramp(7,16,Y)
mouth=g((x-535)/21,(z-646+.09*(x-535))/2.5)
v[:,0]+=.51*relief+2*nose-3*pit
v[:,1]+=np.sign(y)*(.86*relief+3*nose-5*pit-2*mouth+2.3*g((x-530)/15,(z-654)/8))
v[:,2]+=2*nose-2*g((x-531)/14,(z-634)/7)
v[:,2]=np.where(z<3,0,z)
obj.data.vertices.foreach_set('co',(v*unit).astype('f').ravel())
def paint(o,rack=None):
    layer=o.data.color_attributes.new(name='Coat',type='BYTE_COLOR',domain='POINT')
    c=colour(coords(o),name=='Buck',rack)
    layer.data.foreach_set('color_srgb',np.column_stack((c/255,np.ones(len(c)))).astype('f').ravel())
    mat=bpy.data.materials.new(o.name+' • coat')
    mat.use_nodes=True
    tree=mat.node_tree
    node=tree.nodes.new('ShaderNodeVertexColor')
    node.layer_name='Coat'
    tree.links.new(node.outputs[0],tree.nodes.get('Principled BSDF').inputs['Base Color'])
    o.data.materials.append(mat)
paint(obj)
audit(obj,name+'Clay')
if name=='Buck':
    for stage in ['bare','v1','v2','v3','hard']:
        data=np.load(out/(stage+'.npz'))
        m=bpy.data.meshes.new(stage)
        m.from_pydata(data['v']*unit,[],data['f'])
        o=bpy.data.objects.new(stage,m)
        scene.collection.objects.link(o)
        paint(o,stage)
        o.shape_key_add(name='Basis')
        pose,_=fit(obj)
        # A rigid transform from the evaluated skull carries each rack.
        skull=(x>455)&(z>650)
        a=v[skull]
        def follow(t):
            b=pose(t)[skull]
            u,_,vt=np.linalg.svd((a-a.mean(0)).T@(b-b.mean(0)))
            return (data['v']-a.mean(0))@u@vt+b.mean(0)
        animate(o,scene,follow,unit)
        o.hide_set(stage!='hard')
        o.hide_render=stage!='hard'
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.shading.color_type='VERTEX'
            area.spaces.active.region_3d.view_distance=2.6
            area.spaces.active.region_3d.view_location=(.1,0,.65)
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(out/(name+'01.blend')))
