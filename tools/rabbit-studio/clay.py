import bpy as b,sys,math as m
from mathutils import Vector
out=sys.argv[sys.argv.index('--')+1]; views=sys.argv[sys.argv.index('--')+2].split(',')
s=b.context.scene;s.render.engine='BLENDER_WORKBENCH';s.display.shading.light='STUDIO';s.display.shading.show_cavity=True;s.display.shading.color_type='VERTEX' if 'coat' in out else 'SINGLE'
s.display.shading.single_color=(.62,.55,.5);s.render.resolution_x=576;s.render.resolution_y=432;s.render.film_transparent=False
s.view_settings.view_transform='Standard'
w=b.data.worlds.new('w');s.world=w;w.color=(.23,.21,.22)
c=b.data.cameras.new('c');c.type='ORTHO';o=b.data.objects.new('c',c);s.collection.objects.link(o);s.camera=o
A={'side':(-90,0),'quarter':(-58,4),'front':(0,3),'rear':(-118,4),'back':(180,6),'top':(-90,80)}
for v in views:
    head=v.startswith('head');k=v[4:] if head else v
    a,e=A[k];a=m.radians(a);e=m.radians(e);c.ortho_scale=5.2 if head else 11.52
    # the side camera frames exactly the plate's pixels
    t=Vector((3.4,0,4.4)) if head else Vector(((576-534)/100,0,(778-432)/100))
    d=Vector((m.cos(a)*m.cos(e),m.sin(a)*m.cos(e),m.sin(e)));o.location=t+d*30;o.rotation_euler=d.to_track_quat('Z','Y').to_euler()
    s.render.filepath=out+'-'+v+'.png';b.ops.render.render(write_still=True)
