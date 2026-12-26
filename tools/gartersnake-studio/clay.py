# blender -b REV.blend -P clay.py -- OUTPREFIX views [coat]     (head...: the head close up; top, side: the whole snake)
import bpy as b,sys,math as m
from mathutils import Vector
A=sys.argv[sys.argv.index('--')+1:];out,views=A[0],A[1].split(',')
s=b.context.scene;s.render.engine='BLENDER_WORKBENCH';h=s.display.shading;h.light='STUDIO';h.show_cavity=True;h.color_type='VERTEX' if len(A)>2 else 'SINGLE'
h.single_color=(.6,.57,.5);s.render.resolution_x=688;s.render.resolution_y=384
w=b.data.worlds.new('w');s.world=w;w.color=(.25,.25,.25)
c=b.data.cameras.new('c');c.type='ORTHO';o=b.data.objects.new('c',c);s.collection.objects.link(o);s.camera=o;c.clip_end=500
V={'side':(-90,0),'quarter':(-45,16),'front':(0,0),'rear':(-150,22),'top':(-90,89.9),'low':(-50,-25)}
for v in views:
    head=v.startswith('head');a,e=V[v[4:] if head else v];a=m.radians(a);e=m.radians(e);c.ortho_scale=(9 if v=='headfront' else 13.76) if head else 113
    t=Vector((55.2-(1.5 if v=='headfront' else 5.97),0,2.0)) if head else Vector((0,0,1.4))
    d=Vector((m.cos(a)*m.cos(e),m.sin(a)*m.cos(e),m.sin(e)));o.location=t+d*120;o.rotation_euler=d.to_track_quat('Z','Y').to_euler()
    s.render.filepath=out+'-'+v+'.png';b.ops.render.render(write_still=True)
