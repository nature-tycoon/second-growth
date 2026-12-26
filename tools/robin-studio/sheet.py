# blender -b -P sheet.py -- out.png cols cellw cellh img...
import bpy,sys,numpy as np
a=sys.argv[sys.argv.index('--')+1:];out,c,w,h=a[0],int(a[1]),int(a[2]),int(a[3]);im=a[4:]
r=-(-len(im)//c);S=np.ones((r*h,c*w,4),'f')
for i,f in enumerate(im):
    if f=='-':continue
    g=bpy.data.images.load(f);g.scale(w,h);p=np.empty(w*h*4,'f');g.pixels.foreach_get(p);y=(r-1-i//c)*h;S[y:y+h,(i%c)*w:(i%c+1)*w]=p.reshape(h,w,4)
g=bpy.data.images.new('s',c*w,r*h);g.pixels.foreach_set(S.ravel());g.filepath_raw=out;g.file_format='PNG';g.save()
