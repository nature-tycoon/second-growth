# blender -b REV.blend -P clay.py -- OUTPREFIX views [coat]
import bpy as b,sys,os,math as m
H=os.path.dirname(os.path.abspath(__file__));sys.path[:0]=[os.environ.get('BIRD',H),H];sys.dont_write_bytecode=True
from form import FRAME
import form;FACE=getattr(form,'FACE_AT',(160,475))   # a taller bird says where its face is
from mathutils import Vector,Matrix
A=sys.argv[sys.argv.index('--')+1:];out,views=A[0],A[1].split(',')
s=b.context.scene;s.render.engine='BLENDER_WORKBENCH';h=s.display.shading;h.light='STUDIO';h.show_cavity=True;h.color_type='VERTEX' if len(A)>2 else 'SINGLE'
h.single_color=(.6,.57,.5);s.render.resolution_x=672;s.render.resolution_y=378
w=b.data.worlds.new('w');s.world=w;w.color=(.25,.25,.25)
c=b.data.cameras.new('c');c.type='ORTHO';o=b.data.objects.new('c',c);s.collection.objects.link(o);s.camera=o
V={"side":(-90,0),"quarter":(-55,4),"front":(0,0),"rear":(-128,8),"top":(-90,89.9),"open":(-90,89.9),"openfront":(-20,14)}
for v in views:
    ZOOM=getattr(form,'VIEW',1)                              # VIEW: a tall bird drawn larger than its picture: stand back this much further
    head=v.startswith('head');opened=v.startswith('open');a,e=V[v[4:] if head else v];a=m.radians(a);e=m.radians(e);c.ortho_scale=(3.6 if head else 23 if opened else 13.44)*ZOOM
    t=Vector((FACE[0]/100,0,FACE[1]/100)) if head else Vector((-.18*ZOOM,0,2.9*ZOOM))
    d=Vector((m.cos(a)*m.cos(e),m.sin(a)*m.cos(e),m.sin(e)));o.location=t+d*40;o.rotation_euler=d.to_track_quat('Z','Y').to_euler()
    O=b.data.objects;O['Plumage'].hide_render=O['Legs'].hide_render=opened;O['PlumageOpen'].hide_render=not opened
    pv=((FRAME.pivot[0]-690)/100,0,FRAME.pivot[1]/100);O['Master'].matrix_world=(Matrix.Translation(pv)@Matrix.Rotation(FRAME.tilt,4,'Y')@Matrix.Translation([-v for v in pv])) if opened else Matrix()
    s.render.filepath=out+'-'+v+'.png';b.ops.render.render(write_still=True)
