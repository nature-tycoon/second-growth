# Reads the outline of a reference on the working canvas: blender -b -P trace.py -- IMG.png col|row STEP [x0 x1]
import bpy as b,sys,numpy as np
A=sys.argv[sys.argv.index('--')+1:];i=b.data.images.load(A[0]);W,H=i.size;a=np.empty(W*H*4,'f');i.pixels.foreach_get(a);a=a.reshape(H,W,4)[::-1,:,:3]
lum=a.min(-1);sat=a.max(-1)-lum;m=(lum<.5)|(sat>.16);n=int(A[2])
def runs(k):
    s=np.split(k,np.where(np.diff(k)>3)[0]+1);return ' '.join(f'{r[0]}-{r[-1]}' for r in s if len(r)>3)
for q in range(0,W if A[1]=='col' else H,n):
    k=np.where(m[:,q] if A[1]=='col' else m[q])[0]
    if len(k)>3:print(q,runs(k))
