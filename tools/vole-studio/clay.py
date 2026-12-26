import bpy as b,sys,math as m,os
from mathutils import Vector
out=sys.argv[sys.argv.index('--')+1]; views=sys.argv[sys.argv.index('--')+2].split(',')
s=b.context.scene;s.render.engine='BLENDER_WORKBENCH';s.display.shading.light='STUDIO';s.display.shading.show_cavity=True;s.display.shading.color_type='VERTEX' if 'coat' in out else 'SINGLE'
s.display.shading.single_color=(.62,.55,.5);s.render.resolution_x=1536//2;s.render.resolution_y=1024//2;s.render.film_transparent=False
w=b.data.worlds.new('w');s.world=w;w.color=(.25,.23,.24)
c=b.data.cameras.new('c');c.type='ORTHO';c.ortho_scale=15.36;o=b.data.objects.new('c',c);s.collection.objects.link(o);s.camera=o
A={'side':(-90,3),'quarter':(-55,5),'front':(0,4),'rear':(-140,8)}
for v in views:
    head=v.startswith('head');k=v[4:] if head else v
    a,e=A[k];a=m.radians(a);e=m.radians(e);c.ortho_scale=5 if head else 15.36
    t=Vector((3.9,0,3.8)) if head else Vector((.08,0,2.68))
    d=Vector((m.cos(a)*m.cos(e),m.sin(a)*m.cos(e),m.sin(e)));o.location=t+d*30;o.rotation_euler=d.to_track_quat('Z','Y').to_euler()
    s.render.filepath=out+'-'+v+'.png';b.ops.render.render(write_still=True)
