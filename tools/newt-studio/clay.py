# blender -b REV.blend -P clay.py -- OUTPREFIX views [coat]
import bpy as b,sys,math as m
from mathutils import Vector
A=sys.argv[sys.argv.index('--')+1:];out,views=A[0],A[1].split(',')
s=b.context.scene;s.render.engine='BLENDER_WORKBENCH';h=s.display.shading;h.light='STUDIO';h.show_cavity=True;h.color_type='VERTEX' if len(A)>2 else 'SINGLE'
h.single_color=(.6,.57,.5);s.render.resolution_x=672;s.render.resolution_y=378
w=b.data.worlds.new('w');s.world=w;w.color=(.25,.25,.25)
c=b.data.cameras.new('c');c.type='ORTHO';o=b.data.objects.new('c',c);s.collection.objects.link(o);s.camera=o
V={'side':(-90,0),'quarter':(-50,16),'front':(0,2),'rear':(-135,26),'top':(-90,89.9),'low':(-60,-30)}
for v in views:
    head=v.startswith('head');a,e=V[v[4:] if head else v];a=m.radians(a);e=m.radians(e);c.ortho_scale=3.6 if head else 6.4 if v=='front' else 13.6
    t=Vector((5.4,0,1.3)) if head else Vector((0,0,1.1))
    d=Vector((m.cos(a)*m.cos(e),m.sin(a)*m.cos(e),m.sin(e)));o.location=t+d*40;o.rotation_euler=d.to_track_quat('Z','Y').to_euler()
    s.render.filepath=out+'-'+v+'.png';b.ops.render.render(write_still=True)
