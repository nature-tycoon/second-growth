"""Run in the dedicated Blender Lab scene. Authored in side-view pixels."""
from pathlib import Path
import bpy, numpy as np, sys
root=Path(__file__).resolve().parents[2]
out=root/'tools/release-output/wildlife/pnw/deer'
sys.path.insert(0,str(root/'tools'))
from wildlife_drink import animate, review, ramp, crouch
unit=.0014
scene=bpy.context.scene
def coords(obj):
    v=np.empty(3*len(obj.data.vertices),'f')
    obj.data.vertices.foreach_get('co',v)
    return v.reshape(-1,3).astype(float)/unit

def fit(obj):
    v=coords(obj)
    x,y,z=v.T
    e=np.empty(len(obj.data.edges)*2,'i')
    obj.data.edges.foreach_get('vertices',e)
    # Withers drop as the forefeet hold. Carpus bends forward and elbow folds back.
    arcs=dict(body=(-209,441,0,0,-10),neck=(238,494,-6,-84,-103),
        head=(415,696,-18,-520,-51),foot=(-270,0,0,0,0),
        shin=(-307,240,0,0,0),thigh=(-218,440,0,0,-9),
        forearm=(210,30,0,0,-23),upper=(192,354,-45,-53,32))
    s=x+.57*(z-470)
    weights=dict(neck=ramp(182,403,s),head=ramp(405,495,s),
        hock=ramp(160,250,z),knee=ramp(245,455,z),elbow=ramp(190,365,z),
        front=ramp(-56,60,x),lift=ramp(32,115,z),
        limb=ramp(492,327,z)*ramp(17,60,abs(y)+ramp(385,315,z)*55)*ramp(70,146,abs(x)),
        smooth=ramp(90,190,z)*ramp(620,492,z)*ramp(490,371,s))
    lip=(x>510)&(z<686)
    pitch=np.radians(-51)
    dz=-np.min(696+(x[lip]-415)*np.sin(pitch)+(z[lip]-696)*np.cos(pitch))
    arcs['head']=(415,696,90,dz,-51)
    # Keep the entire cranium rigid, including the backs of the ears.
    weights['head']=np.maximum(weights['head'],ramp(603,681,z)*ramp(292,347,x))
    pose=crouch(v,e.reshape(-1,2),arcs,weights,ramp(40,240,z)*ramp(0,150,x)*38,iterations=10)
    masks=dict(lip=lip,skull=(x>453)&(z>643),chest=(abs(x-235)<24)&(abs(y)<23)&(z<400),
               nape=(abs(x-306)<22)&(abs(z-625)<25),throat=(abs(x-418)<15)&(abs(z-614)<16))
    for sign,k in [(1,'l'),(-1,'r')]:
        masks[k+'f']=(z<22)&(x>0)&(y*sign>0)
        masks[k+'h']=(z<22)&(x<0)&(y*sign>0)
        masks['left' if sign==1 else 'right']=(abs(x-172)<23)&(abs(z-354)<16)&(sign*y>52)
    # Along and across the neutral neck. Carry each cross section from the
    # withers to the poll, keeping its depth as it swings below the chest.
    along=.55*(x-285)+.835*(z-500)
    across=.835*(x-285)-.55*(z-500)
    blend=ramp(-55,85,along)*ramp(141,279,x)*(1-ramp(148,230,along))*(1-ramp(394,453,x))
    def swing(t):
        p=pose(t)
        swing=np.sin(t*np.pi)*112
        p[:,0]+=swing*ramp(215,490,s)
        base=np.array([285-20*t,500-84*t])
        axis=np.array([415+90*t+swing,696+dz*t])-base
        normal=np.array([axis[1],-axis[0]])/np.linalg.norm(axis)
        line=base+along[:,None]*axis/235+across[:,None]*normal
        p[:,[0,2]]+=(line-p[:,[0,2]])*blend[:,None]*ramp(0,.65,t)
        return p
    return swing,masks

def audit(obj,revision=None,create=False):
    pose,masks=fit(obj)
    if not obj.data.shape_keys:
        obj.shape_key_add(name='Basis')
        animate(obj,scene,pose,unit)
    review(obj,scene,masks,out,revision,create=create,water=0,tolerance=.005,edge_limit=8,resolution=.001)
    scene.frame_set(1)

if 'mode' in globals():
    assert not bpy.data.filepath or Path(bpy.data.filepath).parent==out
    if mode=='preview':
        if set(bpy.data.objects.keys())=={'Cube','Camera','Light'}:
            bpy.ops.object.select_all(action='SELECT')
            bpy.ops.object.delete()
        for old in list(scene.objects):
            assert old.name in ['Doe','Buck']
            bpy.data.objects.remove(old,do_unlink=True)
        data=np.load(out/(name+'.npz'))
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(data['v']*unit,[],data['f'])
        obj=bpy.data.objects.new(name,mesh)
        scene.collection.objects.link(obj)
        bpy.context.view_layer.objects.active=obj
        obj.select_set(True)
        bpy.ops.object.shade_smooth()
        mod=obj.modifiers.new('Soften stations','SMOOTH')
        mod.iterations=6
        bpy.ops.object.modifier_apply(modifier=mod.name)
        audit(obj)
    elif mode=='lock':
        obj=scene.objects[name]
        audit(obj,name+'Clay',True)
        bpy.ops.file.pack_all()
        bpy.ops.wm.save_as_mainfile(filepath=str(out/(name+'Clay.blend')))
    report=dict(name=name,vertices=len(obj.data.vertices))
