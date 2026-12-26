"""Read-only check against the approved Spring master."""
from pathlib import Path
import bpy, numpy as np
root = Path(__file__).resolve().parents[2]
exec(Path(__file__).with_name('pose.py').read_text())
mesh = bpy.data.objects['Spring'].data
keys = mesh.shape_keys.key_blocks
def coords(key):
    a = np.empty(len(key.data)*3, 'f')
    key.data.foreach_get('co', a)
    return a.reshape(-1,3).astype(float)

edges = np.empty(len(mesh.edges)*2, dtype=np.int32)
mesh.edges.foreach_get('vertices', edges)
edges = edges.reshape(-1,2)
v = coords(keys[0])
print(len(v), list(keys.keys()), flush=True)
pose = spring_pose(v*100, edges)
for i in range(1,7):
    error = abs(pose(i/6)*.01-coords(keys[i])).max()
    print('Key', i, 'max deviation (m)', error, flush=True)
    assert error < 1e-6
from wildlife_drink import review
x,y,z = v.T
masks = dict(skull=x>.32, lip=x>.32, chest=(abs(x-.1)<.035)&(abs(y)<.03)&(abs(z-.21)<.04),
             nape=(abs(x-.19)<.02)&(z>.38), throat=(abs(x-.24)<.02)&(abs(z-.29)<.03))
for side, sign in [('l',1),('r',-1)]:
    masks[side+'f'] = (z<.018)&(x>0)&(sign*y>0)
    masks[side+'h'] = (z<.018)&(x<0)&(sign*y>0)
    masks['left' if sign==1 else 'right'] = (abs(x-.11)<.025)&(abs(z-.21)<.025)&(sign*y>.035)
review(bpy.data.objects['Spring'], bpy.context.scene, masks,
       Path(bpy.data.filepath).parent, 'Spring-v03', create='--lock' in sys.argv,
       water=0, tolerance=.005, edge_limit=8, resolution=.00165)
