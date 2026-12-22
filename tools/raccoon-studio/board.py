"""b.sh board.py OUT.png CELLW CELLH COLS IMAGE[@x,y,w,h] ... : fitted grid; @ crops by fractions of the picture (top-left origin)."""
import bpy, sys, numpy as np
out, w, h, cols, *im = sys.argv[sys.argv.index('--')+1:]; w, h, cols = int(w), int(h), int(cols); rows = -(-len(im)//cols); S = np.full((rows*h, cols*w, 4), .5, 'f'); S[...,3] = 1
for i, s in enumerate(im):
    if s == '-': continue
    f, _, c = s.partition('@'); g = bpy.data.images.load(f); a = np.empty(g.size[0]*g.size[1]*4,'f'); g.pixels.foreach_get(a); a = a.reshape(g.size[1], g.size[0], 4)[::-1]
    if c: x,y,cw,ch = (float(v) for v in c.split(',')); H, W = a.shape[:2]; a = a[int(y*H):int((y+ch)*H), int(x*W):int((x+cw)*W)]
    k = min(w/a.shape[1], h/a.shape[0]); nh, nw = int(a.shape[0]*k), int(a.shape[1]*k); q = max(1, int(round(1/k)))
    yy = ((np.arange(nh)+.5)/k).astype(int); xx = ((np.arange(nw)+.5)/k).astype(int); b = np.mean([a[np.clip(yy+dy,0,a.shape[0]-1)][:,np.clip(xx+dx,0,a.shape[1]-1)] for dy in range(q) for dx in range(q)], axis=0)
    r, cc = divmod(i, cols); y0, x0 = r*h+(h-nh)//2, cc*w+(w-nw)//2; S[y0:y0+nh, x0:x0+nw] = b
S = S[::-1]; g = bpy.data.images.new('b', cols*w, rows*h); g.pixels.foreach_set(S.ravel()); g.filepath_raw = out; g.file_format = 'PNG'; g.save()
