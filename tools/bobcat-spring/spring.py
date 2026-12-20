"""Blender Lab study. Centimetres, +X forward, Z up. Run from the repo root."""
from pathlib import Path
import bpy, numpy as np, subprocess, os
from mathutils import Vector
root=Path(__file__).resolve().parents[2]
out=root/'tools/release-output/wildlife/pnw/bobcat'
scene=bpy.context.scene
assert not bpy.data.filepath and not bpy.data.is_dirty and set(bpy.data.objects.keys()) == {'Cube','Light','Camera'}
for obj in list(scene.objects):
    obj.hide_set(True); obj.hide_render=True
# Local signed fields. Limit each operation to the neighbourhood of its surface.
step=.22
origin=np.array([-40,-16,-2])
field=np.full((410,147,269),8,np.float32)
def oval(center,radii,k=1,angle=0,cut=False,yaw=0):
    c=np.array(center); r=np.array(radii)
    a,b=np.deg2rad([angle,yaw])
    C,S=np.cos(a),np.sin(a)
    u,v=np.cos(b),np.sin(b)
    R=np.array([[u*C,-v,-u*S],[v*C,u,-v*S],[S,0,C]])
    span=abs(R)@r*(1+(k+.35)/r.min())
    low=np.maximum(0,((c-span-origin)/step).astype(int))
    high=np.minimum(field.shape,((c+span-origin)/step).astype(int)+1)
    box=tuple(slice(i,j) for i,j in zip(low,high))
    xyz=[(np.arange(i,j,dtype='f')*step+o-x).reshape([(-1 if m==n else 1) for m in range(3)]) for n,(i,j,o,x) in enumerate(zip(low,high,origin,c))]
    dist=(np.sqrt(sum((sum(p*w for p,w in zip(xyz,col))/rad)**2 for col,rad in zip(R.T,r)))-1)*min(r)
    f=field[box]
    if cut: dist=-dist
    blend=np.maximum(k-abs(f-dist),0)**2/(4*k)
    f[:]=np.maximum(f,dist)+blend if cut else np.minimum(f,dist)-blend
def link(x,z,X,Z,y,width,depth,k):
    oval(((x+X)/2,y,(z+Z)/2),(np.hypot(X-x,Z-z)/2+depth*.68,width,depth),k,np.degrees(np.arctan2(Z-z,X-x)))
# Loin, deep ribs, pelvis, scapular girdle, nape and throat
oval((-5,0,32),(16,6.9,7.1),2,-6)
oval((7,0,30.7),(12,8.2,9.5),2.7,6)
oval((-14,0,33.4),(9,8.1,8.7),2.4)
oval((14,0,32.3),(8,7.7,10.2),2.6,-23)
link(15,34,24,39,0,6.2,6.8,2.7)
link(18,32,25,37,0,5,4.8,1.9)
link(-21,34,-27,33,0,2.5,2.6,1.2)
link(-26,33,-29,36.4,0,2.85,2.8,1.35)
for s in [-1,1]:
    # weight-bearing limbs, flexed stifle and separate heel
    y=s*5
    link(-16,34,-11,22,y,4.35,6.2,2)
    link(-11,22,-20.2,12,y,3.2,3.65,1.65)
    link(-20.4,13,-19,3,y,2.35,2.48,1.1)
    link(15,35,11,21,y,3.95,4.7,1.8)
    link(11.4,22,13.4,5,y,2.5,2.6,1.25)
    oval((12,y,17.8),(3,2.95,5.9),.95,8)
    for x in [-19,13.5]:
        oval((x,y,4),(2.31,2.3,3.3),.8,13)
        oval((x+1.25,y,2.1),(3.45,2.92,2.13),.75)
        for toe in range(4):
            h=toe-1.5
            oval((x+3.4-.43*h*h,y+h*1.38,1.6),(2,1.03,1.62),.23,-11)
# Zygoma and forehead
oval((28.1,0,40),(7.55,7,7.55),1.45,-12)
oval((30,0,38.3),(6.7,6.3,5.15),1)
oval((34.1,0,36.4),(4.3,3.8,2.45),.8,-9)
oval((36,0,39.4),(4.5,2,1.8),.65,-29)
for s in [-1,1]:
    for x,y,z,l in [(28,5.8,39,4.8),(27,6.3,37.6,4.2),(28.4,5.55,36,3.55)]:
        oval((x,y*s,z),(l,1.92,2.08),.77,36,False,-11*s)
    # tapering pinna with conchal bowl
    for t in np.linspace(0,1,17):
        oval((27.3-1.25*t,s*(4.6+1.98*t),45+6.5*t),(1.76-1.41*t,2.87-2.53*t,2-1.24*t),.24,0,False,s*24)
    oval((28.62,s*6.1,48),(1.26,1.89,3.36),.32,14,True,s*22)
    # orbit, raised brow and recessed eye surface surrounded by eyelids
    oval((34.72,s*3.36,41.68),(1.84,2.26,1.65),.38,0,True,s*30)
    oval((33.04,s*3.29,41.34),(1.14,1.72,1.05),.25,0,False,s*29)
    oval((33.18,s*3.35,43.36),(1.59,2.72,.84),.46,-11,False,s*29)
    oval((33.66,s*3.28,40.26),(1.32,2.08,.74),.39,0,False,s*29)
    oval((36.65,s*1.77,37.28),(2.66,2.11,1.77),.44,-8)
    oval((37.66,s*1.55,35.88),(1.82,2.3,.22),.12,3,True,s*21)
oval((39.24,0,38.43),(1,1.7,.95),.27,-22)
for s in [-1,1]:
    oval((40,s*.98,38.41),(.52,.46,.34),.12,19,True,s*18)
np.save(out/'surface.npy',field)
subprocess.run([os.environ.get('SPRING_PYTHON','/tmp/puma1218/bin/python'),'-c',
    """from skimage.measure import marching_cubes
import numpy as np
v,f,_,_=marching_cubes(np.load('surface.npy'),0,gradient_direction='ascent')
np.savez('shell.npz',v=v,f=f)"""],cwd=out,check=True)
data=np.load(out/'shell.npz')
V=data['v']*step+origin
V[:,2]=np.maximum(V[:,2],0)
# Brace the paws before the dip.
height=np.clip((22-V[:,2])/20,0,1)*(V[:,0]>0)
V[:,0]+=height*5
V[:,1]+=np.sign(V[:,1])*height*2
mesh=bpy.data.meshes.new('Lynx rufus')
mesh.from_pydata((V*.01).tolist(),[],data['f'].tolist())
mesh.update()
cat=bpy.data.objects.new('Spring',mesh)
scene.collection.objects.link(cat)
bpy.context.view_layer.objects.active=cat
cat.select_set(True)
bpy.ops.object.shade_smooth()
cat.shape_key_add(name='Stand')
exec((root/'tools/bobcat-spring/pose.py').read_text())

scene.camera.hide_render=False
scene.camera.data.type='ORTHO'
scene.camera.data.ortho_scale=.88
scene.render.engine='BLENDER_WORKBENCH'
scene.render.resolution_x=520
scene.render.resolution_y=390
scene.render.resolution_percentage=100
scene.display.shading.color_type='SINGLE'
scene.display.shading.single_color=(.77,.59,.4)
scene.display.shading.show_cavity=True
scene.display.shading.cavity_type='BOTH'
scene.world.color=(.07,.09,.105)
