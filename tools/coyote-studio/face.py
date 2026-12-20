"""Blender Lab pass on the smoothed neutral master."""
import bpy, numpy as np
from pathlib import Path
out=Path(bpy.data.filepath).parent
assert out.name=='coyote' and bpy.data.filepath.endswith('v04-loft.blend')
obj=bpy.data.objects['Master']
m=obj.data
v=np.empty(3*len(m.vertices),'f')
m.vertices.foreach_get('co',v)
x,b,y=v.reshape(-1,3).T
x=x*1000+800
z=abs(b)*1000
y=854-y*1000
def fall(*q):return np.exp(-sum(a*a for a in q))
# Oblique almond aperture, canthi and overlapping upper lid
u=.75*(z-40)-.66*(x-1325)
h=y-198+.21*u
gate=np.clip((x-1250)/35,0,1)
d=np.hypot(u/17,h/9)
offset=gate*(-8*fall(u/25,h/19)+4.6*fall((d-1.03)/.28)+5*fall(u/14,h/8)+6*fall(u/25,(h+16)/9))
x+=.75*offset
z+=.66*offset
# Inner pinna scooped back into the fleshy rim
ear=(y-103)/57
w=(z-79+.23*(y-88))/(29+.16*(y-88).clip(-60,60))
x-=np.clip((x-1188)/32,0,1)*np.clip((177-y)/25,0,1)*np.clip((z-28)/15,0,1)*28*np.maximum(0,1-w*w-ear*ear)**1.35
# Nasal wings, recessed nares and philtrum
x-=8*fall((x-1411)/10,(y-264)/3.7,(z-9)/4)+2*fall((x-1398)/11,(y-280)/8,z/2)
line=272+16*np.clip((x-1311)/51,0,1)
z-=np.minimum(z,3.8*fall((y-line)/2.7,(x-1355)/46))
y=np.minimum(y,853.2)
v.reshape(-1,3)[:]=np.column_stack((x-800,np.sign(b)*z,854-y))*.001
m.vertices.foreach_set('co',v)
m.update()
bpy.ops.wm.save_as_mainfile(filepath=str(out/'v04-face.blend'))
