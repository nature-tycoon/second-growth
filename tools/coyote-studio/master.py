"""Run in fresh Blender Lab. Dimensions in millimetres on the profile sheet."""
import bpy
import numpy as np
from pathlib import Path
out=Path(__file__).resolve().parents[1]/'release-output/wildlife/pnw/coyote'
assert not bpy.data.filepath and set(bpy.data.objects.keys())=={'Camera','Cube','Light'}
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete()
verts,faces=[],[]
def loft(rows,vertical=False,side=1):
    # Cubic cross sections along profile X or down limbs.
    ring=40
    rows=np.array(rows,float)
    u=np.linspace(0,len(rows)-1,(len(rows)-1)*5+1)
    j=np.minimum(u.astype(int),len(rows)-2)
    t=(u-j)[:,None]
    a,b,c,d=[rows[np.clip(j+i,0,len(rows)-1)] for i in (-1,0,1,2)]
    path=b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
    start=len(verts)
    for i,(q,r,z,h,w) in enumerate(path):
        for k in range(ring):
            theta=k*2*np.pi/ring
            x,y=q,r+np.cos(theta)*max(1,h)
            if vertical:x,y=y,x
            verts.append(((x-800)*.001,-side*(z+max(1,w)*np.sin(theta))*.001,(854-y)*.001))
            if i:
                n=start+i*ring+k
                m=start+i*ring+(k+1)%ring
                faces.append((n,m,m-ring,n-ring))
    faces.extend([tuple(range(start,start+ring)),tuple(range(len(verts)-ring,len(verts)))])
def profile(rows):
    loft([(x,(a+b)/2,0,(b-a)/2,w) for x,a,b,w in rows])
profile([(488,391,408,12),(518,326,448,60),(570,282,478,95),(661,256,471,98),(718,256,476,88),(850,268,525,117),(946,256,536,124),(1010,253,530,111),(1090,219,499,98),(1158,139,417,91),(1205,114,340,85),(1250,120,289,87),(1298,149,288,66),(1324,177,294,53),(1347,211,300,42),(1376,230,296,32),(1397,244,279,20),(1410,255,269,7)])
# The dock leaves the spine above the thigh. Leave air between the
# brush and the flexing hocks before remeshing or they weld together.
loft([(245,707,0,5,4),(266,669,0,40,30),(322,557,0,99,65),(395,427,0,96,64),(459,348,0,65,50),(523,319,0,46,43),(620,311,0,34,30)])
for side in (-1,1):
    def leg(rows):loft(rows,True,side)
    leg([(274,1005,58,10,10),(331,1022,70,76,53),(405,1032,74,83,56),(495,1007,66,60,42),(533,1000,63,49,38),(680,1001,62,30,25),(751,1002,62,28,25),(799,1010,62,25,24),(836,1025,62,30,27),(847,1031,62,16,14)])
    leg([(271,623,49,7,8),(334,602,60,94,57),(424,589,67,99,61),(515,574,67,79,50),(582,532,66,57,37),(663,476,68,36,29),(718,469,68,28,24),(787,472,68,24,22),(838,485,68,28,22),(847,489,68,13,16)])
    for x,z in [(1040,62),(499,68)]:
        leg([(806,x-6,z,7,12),(820,x,z,39,30),(842,x,z,41,31),(853,x,z,35,28),(854,x,z,28,21)])
        for k in (-1,0,1):
            leg([(810,x+17,z+18*k,6,6),(827,x+24,z+18*k,24-4*abs(k),13),(849,x+24,z+18*k,20,12),(854,x+23,z+18*k,14,9)])
    leg([(32,1230,86,3,5),(44,1226,85,15,15),(78,1212,79,30,31),(130,1197,68,47,47),(166,1199,64,44,43),(204,1201,60,24,20)])
    leg([(163,1226,49,30,20),(226,1223,62,69,46),(260,1220,60,54,42),(285,1221,55,28,22)])
    leg([(247,1364,14,18,12),(267,1364,15,36,19),(286,1362,13,27,15),(289,1364,11,11,7)])
profile([(1380,252,266,10),(1396,247,278,17),(1410,250,272,14),(1417,255,264,7)])
mesh=bpy.data.meshes.new('Profile lofts')
mesh.from_pydata(verts,[],faces)
obj=bpy.data.objects.new('Master',mesh)
bpy.context.collection.objects.link(obj)
bpy.context.view_layer.objects.active=obj
obj.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.object.mode_set(mode='OBJECT')
mesh.remesh_voxel_size=.002
bpy.ops.object.voxel_remesh()
def soften(factor,n):
    mod=obj.modifiers.new('Blend','SMOOTH')
    mod.factor=factor
    mod.iterations=n
    bpy.ops.object.modifier_apply(modifier=mod.name)
soften(.88,32)
bpy.ops.object.shade_smooth()
bpy.ops.wm.save_as_mainfile(filepath=str(out/'v04-loft.blend'))
