"""b.sh outline.py -- PACKET MASK.npy OUT.png : side silhouette of the form against side.png (mask rows x cols). Runs in seconds."""
import bpy, sys, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import form
P, M, out = sys.argv[sys.argv.index('--')+1:][:3]; S = 4
x = np.arange(80,1470,S)[:,None,None].astype('f'); h = np.arange(0,750,S)[None,:,None].astype('f'); y = np.arange(0,250,S*2)[None,None,:].astype('f')
F = np.concatenate([form.surface(*np.broadcast_arrays(x[i:i+60],h,y)).min(2) for i in range(0,len(x),60)])
m = np.load(M); T = lambda c: np.where(c)[0]
print('col: top/bottom error px (+ = form outside the reference)')
row = []
for i in range(0,len(x),7):
    c = int(x[i,0,0]); a = T(m[:,c]); b = T(F[i]<0)
    if len(a) and len(b): row.append(f'{c}:{b.max()*S-(873-a.min()):+.0f}/{(873-a.max())-b.min()*S:+.0f}')
print(' '.join(row))
g = bpy.data.images.load(f'{P}/side.png'); w,hh = g.size; a = np.empty(w*hh*4,'f'); g.pixels.foreach_get(a); a = a.reshape(hh,w,4)[::-1].copy()
for i in range(len(x)-1):
    for j in range(h.shape[1]-1):
        if (F[i,j]<0) != (F[i+1,j]<0) or (F[i,j]<0) != (F[i,j+1]<0):
            r,c = int(873-j*S), int(x[i,0,0]); a[max(r-3,0):r+1, c:c+4, :3] = (1,.1,.1)
a = a[::2,::2][::-1]; g = bpy.data.images.new('o',a.shape[1],a.shape[0]); g.pixels.foreach_set(a.ravel()); g.filepath_raw = out; g.file_format='PNG'; g.save()
