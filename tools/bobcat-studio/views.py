from pathlib import Path
import bpy
from mathutils import Vector
scene=bpy.context.scene
cam=scene.camera
root=Path(bpy.data.filepath).parent
for frame,angle,direction in [(1,'front',(1,0,0)),(1,'turn',(.78,-.66,.04)),(1,'side',(0,-1,0)),(13,'reach',(0,-1,0)),(25,'water',(0,-1,0)),(25,'bank',(.68,-1,.24))]:
    scene.frame_set(frame)
    face=frame==1
    scene.render.resolution_x=540 if face else 840
    scene.render.resolution_y=500
    point=(.298,0,.477) if face else (.025,0,.222 if angle=="bank" else .245)
    cam.location=Vector(point)+Vector(direction)*2
    cam.rotation_euler=(-Vector(direction)).to_track_quat('-Z','Y').to_euler()
    cam.data.ortho_scale=.25 if face else (1.08 if angle=="bank" else .98)
    scene.render.filepath=str(root/('lab-'+angle+'.png'))
    bpy.ops.render.render(write_still=True)
scene.render.resolution_x=720
scene.render.resolution_y=520
cam.data.ortho_scale=1.03
direction=Vector((.38,-1,.12))
cam.location=Vector((.022,0,.275))+direction*2
cam.rotation_euler=(-direction).to_track_quat('-Z','Y').to_euler()
for frame in range(1,26,2):
    scene.frame_set(frame)
    scene.render.filepath=str(root/('dip-%02d.png'%frame))
    bpy.ops.render.render(write_still=True)
