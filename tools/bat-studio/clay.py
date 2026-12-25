# blender -b REV.blend -P clay.py -- OUTPREFIX views [coat]
import bpy as b,sys,math as m
from mathutils import Vector
A=sys.argv[sys.argv.index('--')+1:];out,views=A[0],A[1].split(',')
s=b.context.scene;s.render.engine='BLENDER_WORKBENCH';h=s.display.shading;h.light='STUDIO';h.show_cavity=True;h.color_type='VERTEX' if len(A)>2 else 'SINGLE';h.single_color=(.6,.57,.5);s.render.resolution_x=672;s.render.resolution_y=378
w=b.data.worlds.new('w');s.world=w;w.color=(.25,.25,.25);h.background_type='VIEWPORT';h.background_color=(.55,.58,.56)
c=b.data.cameras.new('c');c.type='ORTHO';o=b.data.objects.new('c',c);s.collection.objects.link(o);s.camera=o
V={'side':(-90,0),'quarter':(-50,14),'front':(0,0),'rear':(-140,22),'above':(-90,89.9),'below':(-90,-89.9)}
for v in views:
    head=v.startswith('head');a,e=V[v[4:] if head else v];a=m.radians(a);e=m.radians(e);c.ortho_scale=4.2 if head else 11 if v=='side' else 25
    t=Vector((2.1,0,.6)) if head else Vector((-1.4,0,0));d=Vector((m.cos(a)*m.cos(e),m.sin(a)*m.cos(e),m.sin(e)));o.location=t+d*40;o.rotation_euler=d.to_track_quat('Z','Y').to_euler();o.rotation_euler.z+=m.pi/2 if abs(d.z)>.99 else 0;c.clip_end=200
    s.render.filepath=out+'-'+v+'.png';b.ops.render.render(write_still=True)
