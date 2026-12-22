"""b.sh sheet.py -- OUT.png img... : stack same-width pictures."""
import bpy, sys, numpy as np
out, *im = sys.argv[sys.argv.index('--')+1:]; A = []
for f in im:
    g = bpy.data.images.load(f); a = np.empty(g.size[0]*g.size[1]*4,'f'); g.pixels.foreach_get(a); A.insert(0, a.reshape(g.size[1], g.size[0], 4))
a = np.concatenate(A, 0); g = bpy.data.images.new('s', a.shape[1], a.shape[0]); g.pixels.foreach_set(a.ravel()); g.filepath_raw = out; g.file_format = 'PNG'; g.save()
