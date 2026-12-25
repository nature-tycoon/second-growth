# The generated references on the shared working canvas (1344x756, soles at row 668). blender -b -P fit.py -- PACKET [dx,dy,scale of a view: side=0,-40,1 ...]
import bpy as b,sys,numpy as np
A=sys.argv[sys.argv.index('--')+1:];D=A[0]+'/'
for t in A[1:]:
    v,q=t.split('=');dx,dy,s=map(float,q.split(','))
    i=b.data.images.load(D+'refs/'+v+'.jpeg');W,H=i.size;a=np.empty(W*H*4,'f');i.pixels.foreach_get(a);a=a.reshape(H,W,4)[::-1]
    r,c=np.meshgrid(np.arange(756),np.arange(1344),indexing='ij');y=(r-dy)/s*H/756;x=(c-dx)/s*W/1344
    out=a[np.clip(np.rint(y),0,H-1).astype(int),np.clip(np.rint(x),0,W-1).astype(int)]
    lum=out[...,:3].min(-1);sat=out[...,:3].max(-1)-lum;m=(lum<.42)|(sat>.25);m[:8]=0
    ys,xs=np.where(m);print(v,'box x',xs.min(),xs.max(),'rows',ys.min(),ys.max())
    if v=='side':
        for X in range(100,1140,40):
            k=np.where(m[:,X])[0]
            if len(k):print(X,'h',668-k.min(),668-k.max(),end=' | ')
        print()
    if v=='flight':
        for Y in range(20,380,24):
            k=np.where(m[Y])[0]
            if len(k):print('out',380-Y,'cols',k.min(),k.max(),end=' | ')
        print()
    n=b.data.images.new(v+'o',1344,756);n.pixels.foreach_set(out[::-1].astype('f').ravel());n.filepath_raw=D+v+'.png';n.file_format='PNG';n.save()
